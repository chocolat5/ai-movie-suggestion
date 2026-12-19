import Anthropic from "@anthropic-ai/sdk";
import { Hono } from "hono";
import { cors } from "hono/cors";

import { recommendationsTool } from "./tools/recommendations";
import { searchMovieTool } from "./tools/searchMovie";
import type { AIRecommendation, Bindings, ChatRequest } from "./types";
import { enrichRecommendations } from "./utils/helpers";
import { createRunLog, emitRunLog, toClaudeCallLog } from "./utils/runLog";
import { getMovieDetails, searchMovies } from "./utils/tmdb";

// const model = "claude-sonnet-4-5";
// const model = "claude-sonnet-4-0";
const model = "claude-haiku-4-5";
const maxTokens = 700;
const MAX_MOVIES = 5;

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

  const validatePrompt = `You are a movie recommendation expert.
          Today is ${new Date().toISOString().split("T")[0]}

          WORKFLOW:
          1. Validate movie titles with search_movie tool (supports any language)
            - Check original_language field in results
            - If multiple matches, use context to pick the right one
          2. Analyze user's taste
          3. Provide personalized recommendations

          OUTPUT LANGUAGE:
          - Respond in Japanese if:
            - User input contains input contains Japanese punctuation (、・), OR
            - Searched movies have original_language: "ja" OR
            - ${browserLang === "ja" || browserLang === "ja-JP"}
          - Otherwise: Match the user's input language

          Your goal: Provide personalized movie recommendations based on validated movie data.
          `;
  const recommendPrompt = `Based on the validated movies, provide 5 - 8 personalized recommendations in the same language as the user.

        IMPORTANT: Do NOT include any movies that the user already mentioned in their input. Only recommend NEW movies they haven't seen or mentioned.`;

  // the empty record
  const runLog = createRunLog(input, {
    model,
    maxTokens,
    prompts: { validate: validatePrompt, recommend: recommendPrompt },
    tools: [searchMovieTool, recommendationsTool],
  });

  const startTime = Date.now();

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

    let iteration = 0;
    while (true) {
      iteration++;

      /**
       * response の中身
       *   {
       *     "stop_reason": "tool_use" or "end_turn",
       *       "content": [
       *         { "type": "text", "text": "Let me search for those movies..." },
       *         { "type": "tool_use", "id": "toolu_123", "name": "search_movie", "input": { "query": "Interstellar" } }
       *       ]
       *     }
       */
      // the time before call Ai
      const callStart = Date.now();
      const response = await ai.messages.create({
        model,
        max_tokens: maxTokens,
        tools: [searchMovieTool],
        system: [{ type: "text", text: validatePrompt }],
        messages: messages,
      });
      runLog.claudeCalls.push(
        // phase name: validate
        toClaudeCallLog("validate", response, Date.now() - callStart)
      );

      // get movies information using tool
      if (response.stop_reason === "tool_use") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const toolResults: any[] = await Promise.all(
          response.content
            .filter((block) => block.type === "tool_use")
            .map(async (block) => {
              const { query, year } = block.input as {
                query: string;
                year?: number;
              };
              const movieResults = await searchMovies(
                query,
                c.env.TMDB_ACCESS_TOKEN,
                year
              );
              runLog.searches.push({
                phase: "validate",
                query,
                year,
                ok: movieResults.ok,
                count: movieResults.movies.length,
              });
              return {
                type: "tool_result",
                tool_use_id: block.id,
                content: JSON.stringify(movieResults.movies),
              };
            })
        );

        // add assistant's response to messages
        messages.push({ role: "assistant", content: response.content });

        // add tool result to messages
        messages.push({
          role: "user",
          content: toolResults,
        });
      } else {
        console.log("Getting structured recommendations...");
        break;
      }

      if (iteration > 10) {
        runLog.error = "Too many iterations";
        return c.json({ error: "Too many iterations" }, 500);
      }
    }

    // create response
    const finalCallStart = Date.now();
    const finalResponse = await ai.messages.create({
      model,
      max_tokens: maxTokens,
      tools: [recommendationsTool],
      tool_choice: { type: "tool", name: "movie_recommendations" },
      system: [{ type: "text", text: recommendPrompt }],
      messages,
    });
    runLog.claudeCalls.push(
      // phase name: recommend
      toClaudeCallLog("recommend", finalResponse, Date.now() - finalCallStart)
    );

    // extract the tool input as structured JSON
    const toolUse = finalResponse.content.find(
      (block) => block.type === "tool_use"
    );
    if (toolUse && toolUse.type === "tool_use") {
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
      runLog.cards = recommendations.cards;
      runLog.searches.push(...recommendations.searches);
      return c.json({
        introText: aiData.introText,
        recommendations: recommendations.cards,
      });
    }

    runLog.error = "No tool_use in the final response";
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
