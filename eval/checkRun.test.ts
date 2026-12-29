import type Anthropic from "@anthropic-ai/sdk";
import assert from "node:assert/strict";
import { test } from "node:test";

import type {
  MovieDetails,
  MovieNames,
  Recommendation,
  RunLog,
} from "../server/types/index.ts";
import { createRunLog } from "../server/utils/runLog.ts";
import { checkRun } from "./checkRun.ts";

const SELECTED = { id: 100, title: "Frozen" };

function makeCard(id: number, title: string): Recommendation {
  return {
    id,
    title,
    year: 2000,
    posterPath: "",
    genres: [],
    reason: `Reason for ${title} (ID ${id})`,
    matchPercentage: 90,
    trailerKey: "",
  };
}

const FOUR_CARDS = [
  makeCard(1, "Movie A"),
  makeCard(2, "Movie B"),
  makeCard(3, "Movie C"),
  makeCard(4, "Movie D"),
];

/** a run in which Claude named exactly the movies on the cards */
function makeRun(cards: Recommendation[]): RunLog {
  const run = createRunLog(
    { movieIds: [SELECTED.id], browserLang: "en", expectation: "" },
    { model: "test", maxTokens: 0, prompt: "", tools: [] }
  );
  // checkRun reads only the title of the selected movies
  run.movies = [SELECTED as MovieDetails];
  run.claudeCalls = [
    {
      stopReason: "tool_use",
      inputTokens: 0,
      outputTokens: 0,
      durationMs: 0,
      content: [
        {
          type: "tool_use",
          input: { recommendations: cards },
        } as Anthropic.ToolUseBlock,
      ],
    },
  ];
  run.cards = cards;
  return run;
}

/** what TMDb says when every card is the right movie */
function makeNames(cards: Recommendation[]): Map<number, MovieNames | null> {
  return new Map(
    cards.map(({ id, title, year }) => [id, { titles: [title], years: [year] }])
  );
}

function getTypes(cards: Recommendation[]): string[] {
  return checkRun(makeRun(cards), makeNames(cards)).map(({ type }) => type);
}

test("finds nothing in a good run", () => {
  assert.deepEqual(getTypes(FOUR_CARDS), []);
});

test("finds too few and too many movies", () => {
  const sevenCards = [
    ...FOUR_CARDS,
    makeCard(5, "Movie E"),
    makeCard(6, "Movie F"),
    makeCard(7, "Movie G"),
  ];

  assert.deepEqual(getTypes(FOUR_CARDS.slice(0, 3)), ["count"]);
  assert.deepEqual(getTypes(sevenCards.slice(0, 6)), []);
  assert.deepEqual(getTypes(sevenCards), ["count"]);
});

test("finds a movie the user selected", () => {
  const withId = [...FOUR_CARDS, makeCard(SELECTED.id, SELECTED.title)];
  const withoutId = [...FOUR_CARDS, makeCard(0, "FROZEN!")];

  assert.deepEqual(getTypes(withId), ["selected"]);
  assert.deepEqual(getTypes(withoutId), ["notFound", "selected"]);
});

test("finds the same movie twice", () => {
  const withId = [...FOUR_CARDS, makeCard(1, "Movie A")];
  const withoutId = [
    ...FOUR_CARDS,
    makeCard(0, "Ramppage"),
    makeCard(0, "ramppage"),
  ];
  const twoNotFound = [
    ...FOUR_CARDS,
    makeCard(0, "Ramppage"),
    makeCard(0, "The Box Trolls"),
  ];

  assert.deepEqual(getTypes(withId), ["duplicate"]);
  assert.deepEqual(getTypes(withoutId), ["notFound", "notFound", "duplicate"]);
  // both have ID 0, but they are not the same movie
  assert.deepEqual(getTypes(twoNotFound), ["notFound", "notFound"]);
});

test("reports only the error of a failed run", () => {
  const run = makeRun([]);
  run.cards = null;
  run.error = "No tool_use in the response";

  assert.deepEqual(checkRun(run, new Map()), [
    { type: "failed", detail: "No tool_use in the response" },
  ]);
});

test("reports a movie that TMDb did not return", () => {
  const names = makeNames(FOUR_CARDS);
  names.set(2, null);

  const types = checkRun(makeRun(FOUR_CARDS), names).map(({ type }) => type);
  assert.deepEqual(types, ["notLoaded"]);
});
