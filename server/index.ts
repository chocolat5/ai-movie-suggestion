import Anthropic from "@anthropic-ai/sdk";
import type { Context } from "hono";
import { Hono } from "hono";
import { cors } from "hono/cors";

import {
  MAX_RECOMMENDATIONS,
  MIN_RECOMMENDATIONS,
  recommendationsTool,
} from "./tools/recommendations";
import type {
  AIRecommendation,
  Bindings,
  ChatRequest,
  RunLog,
} from "./types/types";
import { enrichRecommendations } from "./utils/helpers";
import { createRunLog, emitRunLog } from "./utils/runLog";
import { getMovieDetails, searchMovies } from "./utils/tmdb";

// const model = "claude-sonnet-4-5";
// const model = "claude-sonnet-4-0";
const model = "claude-haiku-4-5";
const maxTokens = 1500;
// keep in sync with MAX_MOVIES in src/components/models/MoviePicker.tsx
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
  const query = c.req.query("query")?.trim();
  if (!query) return c.json({ movies: [] });

  const { ok, movies } = await searchMovies(query, c.env.TMDB_ACCESS_TOKEN);
  if (!ok) return c.json({ error: "Could not search movies" }, 502);
  return c.json({ movies });
});

app.post("/api/chat", async (c) => {
  const input = await c.req.json<ChatRequest>();
  if (!isValidMovieIds(input.movieIds)) {
    return c.json({ error: `Select 1 to ${MAX_MOVIES} movies` }, 400);
  }

  const expectation =
    typeof input.expectation === "string" ? input.expectation.trim() : "";
  const log = createRunLog({ ...input, expectation }, {
    model,
    maxTokens,
    prompt: buildPrompt(input.browserLang),
    tools: [recommendationsTool],
  });
  const startTime = Date.now();

  try {
    const res = await recommendMovies(c, log);
    if (!res.ok) log.error = await res.clone().text();
    return res;
  } catch (err) {
    log.error = String(err);
    throw err;
  } finally {
    log.durationMs = Date.now() - startTime;
    emitRunLog(log);
  }
});

function isValidMovieIds(movieIds: unknown) {
  return (
    Array.isArray(movieIds) &&
    movieIds.length >= 1 &&
    movieIds.length <= MAX_MOVIES &&
    movieIds.every(Number.isInteger)
  );
}

function buildPrompt(browserLang: string) {
  return `You are a movie recommendation expert.
Today is ${new Date().toISOString().split("T")[0]}

Analyze user's taste from the movies they selected, and provide ${MIN_RECOMMENDATIONS} - ${MAX_RECOMMENDATIONS} personalized recommendations.

OUTPUT LANGUAGE:
Respond in ${browserLang.startsWith("ja") ? "Japanese" : "English"}.

IMPORTANT: Do NOT include any movies that the user selected. Only recommend NEW movies they haven't seen or mentioned.`;
}

async function recommendMovies(
  c: Context<{ Bindings: Bindings }>,
  log: RunLog
) {
  try {
    log.movies = await Promise.all(
      log.input.movieIds.map((id) =>
        getMovieDetails(id, c.env.TMDB_ACCESS_TOKEN)
      )
    );
  } catch (err) {
    console.error(err);
    return c.json({ error: "Could not load the selected movies" }, 502);
  }

  const ai = new Anthropic({
    apiKey: c.env.ANTHROPIC_API_KEY,
  });
  const startTime = Date.now();
  const response = await ai.messages.create({
    model,
    max_tokens: maxTokens,
    tools: [recommendationsTool],
    tool_choice: { type: "tool", name: "movie_recommendations" },
    system: log.config.prompt,
    messages: [{ role: "user", content: JSON.stringify(log.movies) }],
  });
  log.claudeCalls.push({
    stopReason: response.stop_reason,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    durationMs: Date.now() - startTime,
  });

  // extract the tool input as structured JSON
  const toolUse = response.content.find((block) => block.type === "tool_use");
  if (toolUse && toolUse.type === "tool_use") {
    log.claudeOutput = toolUse.input;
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
      return c.json(
        {
          error: "Invalid AI response format",
          details: "recommendations field is missing or invalid",
        },
        500
      );
    }

    const { cards, searches } = await enrichRecommendations(
      aiData.recommendations,
      c.env.TMDB_ACCESS_TOKEN
    );
    log.searches.push(...searches);
    log.cards = cards;
    return c.json({
      introText: aiData.introText,
      recommendations: cards,
    });
  }

  return c.json({ error: "Failed to generate recommendations" }, 500);
}

export default app;
