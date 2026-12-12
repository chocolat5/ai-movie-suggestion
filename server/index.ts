import Anthropic from "@anthropic-ai/sdk";
import type { Context } from "hono";
import { Hono } from "hono";
import { cors } from "hono/cors";

import { recommendationsTool } from "./tools/recommendations";
import { searchMovieTool } from "./tools/searchMovie";
import type {
  AIRecommendation,
  Bindings,
  ChatRequest,
  ClaudeCallLog,
  RunLog,
} from "./types/types";
import { enrichRecommendations } from "./utils/helpers";
import { createRunLog, emitRunLog } from "./utils/runLog";
import { searchMovies } from "./utils/tmdb";

// const model = "claude-sonnet-4-5";
// const model = "claude-sonnet-4-0";
const model = "claude-haiku-4-5";
const maxTokens = 700;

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

app.post("/api/chat", async (c) => {
  const input = await c.req.json<ChatRequest>();
  const log = createRunLog(input, {
    model,
    maxTokens,
    prompts: buildPrompts(input.browserLang),
    tools: [searchMovieTool, recommendationsTool],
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

function buildPrompts(browserLang: string): RunLog["config"]["prompts"] {
  return {
    validate: `You are a movie recommendation expert.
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
          `,
    recommend: `Based on the validated movies, provide 5 - 8 personalized recommendations in the same language as the user.

        IMPORTANT: Do NOT include any movies that the user already mentioned in their input. Only recommend NEW movies they haven't seen or mentioned.`,
  };
}

async function callClaude(
  ai: Anthropic,
  log: RunLog,
  phase: ClaudeCallLog["phase"],
  params: Anthropic.MessageCreateParamsNonStreaming
) {
  const startTime = Date.now();
  const response = await ai.messages.create(params);
  log.claudeCalls.push({
    phase,
    stopReason: response.stop_reason,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    durationMs: Date.now() - startTime,
  });
  return response;
}

async function recommendMovies(
  c: Context<{ Bindings: Bindings }>,
  log: RunLog
) {
  const ai = new Anthropic({
    apiKey: c.env.ANTHROPIC_API_KEY,
  });

  const { prompts } = log.config;
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: log.input.text },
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
    const response = await callClaude(ai, log, "validate", {
      model,
      max_tokens: maxTokens,
      tools: [searchMovieTool],
      system: [
        {
          type: "text",
          text: prompts.validate,
        },
      ],
      messages: messages,
    });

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
            const { ok, movies } = await searchMovies(
              query,
              c.env.TMDB_ACCESS_TOKEN,
              year
            );
            log.searches.push({
              phase: "validate",
              query,
              year,
              ok,
              count: movies.length,
            });
            return {
              type: "tool_result",
              tool_use_id: block.id,
              content: JSON.stringify(movies),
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
      return c.json({ error: "Too many iterations" }, 500);
    }
  }

  // create response
  const finalResponse = await callClaude(ai, log, "recommend", {
    model,
    max_tokens: maxTokens,
    tools: [recommendationsTool],
    tool_choice: { type: "tool", name: "movie_recommendations" },
    system: [
      {
        type: "text",
        text: prompts.recommend,
      },
    ],
    messages,
  });

  // extract the tool input as structured JSON
  const toolUse = finalResponse.content.find(
    (block) => block.type === "tool_use"
  );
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
