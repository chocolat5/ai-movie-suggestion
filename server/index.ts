import Anthropic from "@anthropic-ai/sdk";
import { Hono } from "hono";
import { cors } from "hono/cors";

import {
  RECOMMEND_MAX_NUM,
  RECOMMEND_MIN_NUM,
  recommendationsTool,
} from "./tools/recommendations";
import type { AIRecommendation, Bindings, ChatRequest } from "./types";
import { excludeMovies } from "./utils/excludeMovies";
import { enrichRecommendations } from "./utils/helpers";
import { createRunLog, emitRunLog, toClaudeCallLog } from "./utils/runLog";
import { getMovieDetails, searchMovies } from "./utils/tmdb";

// const model = "claude-sonnet-4-5";
// const model = "claude-sonnet-4-0";
const model = "claude-haiku-4-5";
const maxTokens = 1500;
const MAX_MOVIES = 5;
const SECOND_CALL_TIMEOUT_MS = 15_000;

const app = new Hono<{ Bindings: Bindings }>();

app.get("/", (c) => c.text("Hello Hono 🔥"));

app.use(
  "/api/*",
  cors({
    origin: "http://localhost:5173",
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  })
);

app.get("/api/msg", async (c) => {
  const ai = new Anthropic({
    apiKey: c.env.ANTHROPIC_API_KEY,
  });

  const res = await ai.messages.create({
    model,
    max_tokens: maxTokens,
    messages: [{ role: "user", content: "Hello, Claude" }],
  });

  return c.json(
    {
      status: "ok",
      message: res,
    },
    200
  );
});

app.get("/api/movies", async (c) => {
  const query = c.req.query("query");

  if (!query) return c.json({ status: "ok", movies: [] }, 200);

  const res = await searchMovies(query, c.env.TMDB_ACCESS_TOKEN);

  if (res.ok === false) {
    return c.json({ error: "Failed to fetch TMDb API" }, 502);
  }

  return c.json(
    {
      status: "ok",
      movies: res.movies,
    },
    200
  );
});

app.post("/api/chat", async (c) => {
  const ai = new Anthropic({
    apiKey: c.env.ANTHROPIC_API_KEY,
  });

  const input = await c.req.json<ChatRequest>();
  const { movieIds, browserLang } = input;
  if (
    !Array.isArray(movieIds) ||
    movieIds.length < 1 ||
    movieIds.length > MAX_MOVIES ||
    !movieIds.every(Number.isInteger)
  ) {
    return c.json({ error: `Select 1 to ${MAX_MOVIES} movies` }, 400);
  }

  const recommendPrompt = `You are a movie recommendation expert.
        Today is ${new Date().toISOString().split("T")[0]}

        Based on the movies and details, provide ${RECOMMEND_MIN_NUM} - ${RECOMMEND_MAX_NUM} personalized recommendations.

        OUTPUT LANGUAGE:
        - Respond in ${browserLang}
        
        Your goal: Provide personalized movie recommendations based on movie data.

        IMPORTANT: Do NOT include any movies that the user selected. Only recommend NEW movies they haven't seen or mentioned.`;

  // the empty record
  const runLog = createRunLog(input, {
    model,
    maxTokens,
    prompt: recommendPrompt,
    tools: [recommendationsTool],
  });

  const startTime = Date.now();

  const callClaude = async (
    messages: Anthropic.MessageParam[],
    options?: Anthropic.RequestOptions
  ) => {
    const callStart = Date.now();
    const response = await ai.messages.create(
      {
        model,
        max_tokens: maxTokens,
        tools: [recommendationsTool],
        tool_choice: { type: "tool", name: "movie_recommendations" },
        system: [{ type: "text", text: recommendPrompt }],
        messages,
      },
      options
    );
    runLog.claudeCalls.push(toClaudeCallLog(response, Date.now() - callStart));

    return response.content.find((block) => block.type === "tool_use");
  };

  const addMoreMovies = async (
    first: ReturnType<typeof excludeMovies>,
    messages: Anthropic.MessageParam[],
    recommended: AIRecommendation[]
  ) => {
    const titles = new Set(
      [...runLog.movies, ...recommended].map((movie) => movie.title)
    );

    try {
      const toolUse = await callClaude(
        [
          ...messages,
          {
            role: "user",
            content: `Do not recommend any of these movies: ${[...titles].join(", ")}`,
          },
        ],
        // the first movies are ready, so do not keep the user waiting
        { timeout: SECOND_CALL_TIMEOUT_MS, maxRetries: 0 }
      );
      const aiData = toolUse?.input as { recommendations: AIRecommendation[] };
      const more = await enrichRecommendations(
        aiData.recommendations,
        c.env.TMDB_ACCESS_TOKEN
      );
      runLog.searches.push(...more.searches);

      // the first cards come first, so they are the ones that stay
      const merged = excludeMovies([...first.cards, ...more.cards], movieIds);
      return {
        cards: merged.cards.slice(0, RECOMMEND_MAX_NUM),
        excluded: [...first.excluded, ...merged.excluded],
      };
    } catch (err) {
      // go on with the movies left from the first call
      console.error("The second Claude call failed:", err);
      return first;
    }
  };

  try {
    const results = await Promise.all(
      movieIds.map((id) => getMovieDetails(id, c.env.TMDB_ACCESS_TOKEN))
    );
    runLog.movies = results.flatMap((result) => result.detail ?? []);

    if (results.some((result) => result.ok === false)) {
      runLog.error = "Failed to load the selected movies from TMDb";
      return c.json({ error: "Failed to load the selected movies" }, 502);
    }

    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: JSON.stringify(runLog.movies) },
    ];

    // extract the tool input as structured JSON
    const toolUse = await callClaude(messages);
    if (toolUse) {
      // output before format
      runLog.claudeOutput = toolUse.input;
      const aiData = toolUse.input as {
        introText: string;
        recommendations: AIRecommendation[];
      };

      // Safety check
      if (!aiData.recommendations || !Array.isArray(aiData.recommendations)) {
        console.error(
          "ERROR: recommendations is not an array:",
          aiData.recommendations
        );
        runLog.error = "Invalid AI response format";
        return c.json(
          {
            error: "Invalid AI response format",
            details: "recommendations field is missing or invalid",
          },
          500
        );
      }

      const recommendations = await enrichRecommendations(
        aiData.recommendations,
        c.env.TMDB_ACCESS_TOKEN
      );
      runLog.searches.push(...recommendations.searches);

      let result = excludeMovies(recommendations.cards, movieIds);
      if (result.cards.length < RECOMMEND_MIN_NUM) {
        result = await addMoreMovies(result, messages, aiData.recommendations);
      }

      const { cards, excluded } = result;
      runLog.cards = cards;
      runLog.excluded = excluded;

      if (cards.length === 0) {
        runLog.error = "No movies left to recommend";
        return c.json({ error: "Failed to generate recommendations" }, 500);
      }

      return c.json({
        introText: aiData.introText,
        recommendations: cards,
      });
    }

    runLog.error = "No tool_use in the response";
    return c.json({ error: "Failed to generate recommendations" }, 500);
  } catch (err) {
    // ① Claude API failed (or any other error we did not expect)
    runLog.error = err instanceof Error ? err.message : String(err);
    return c.json({ error: "Failed to generate recommendations" }, 500);
  } finally {
    // runs after every `return` above, so failed runs are recorded too
    runLog.durationMs = Date.now() - startTime;
    emitRunLog(runLog);
  }
});

export default app;
