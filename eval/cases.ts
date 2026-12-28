// The eval set: the same questions every time, to compare versions of the app.
// Newest first, the same order as the run viewer (/eval/).
//
// To add a question, make a run in the app, then copy its `id`, `movies`
// (id, title, year) and `expectation` from logs/runs.jsonl to the top.
import type { EvalCase } from "./types";

export const EVAL_CASES: EvalCase[] = [
  {
    id: "acb27dc5",
    movies: [
      { id: 37799, title: "The Social Network", year: 2010 },
      { id: 321697, title: "Steve Jobs", year: 2015 },
      { id: 872585, title: "Oppenheimer", year: 2023 },
      { id: 266856, title: "The Theory of Everything", year: 2014 },
    ],
    expectation:
      "biographical film about someone who changed society or history",
  },
  {
    id: "89629b25",
    movies: [
      { id: 103731, title: "Mud", year: 2013 },
      { id: 157847, title: "Joe", year: 2014 },
    ],
    expectation: "human drama about the bond between a man and a child",
  },
  {
    id: "a069c79a",
    movies: [
      { id: 530915, title: "1917", year: 2019 },
      { id: 374720, title: "Dunkirk", year: 2017 },
      { id: 853, title: "Enemy at the Gates", year: 2001 },
    ],
    expectation: "realistic Hollywood war movie",
  },
  {
    id: "113876ce",
    movies: [
      { id: 10515, title: "Castle in the Sky", year: 1986 },
      { id: 8392, title: "My Neighbor Totoro", year: 1988 },
      { id: 11621, title: "Porco Rosso", year: 1992 },
      { id: 4935, title: "Howl's Moving Castle", year: 2004 },
      { id: 16859, title: "Kiki's Delivery Service", year: 1989 },
    ],
    expectation: "Ghibli movie directed by Hayao Miyazaki",
  },
  {
    id: "c5448cc2",
    movies: [
      { id: 11423, title: "Memories of Murder", year: 2003 },
      { id: 10775, title: "Infernal Affairs", year: 2002 },
      { id: 49797, title: "I Saw the Devil", year: 2010 },
      { id: 13855, title: "The Chaser", year: 2008 },
      { id: 51608, title: "The Man from Nowhere", year: 2010 },
    ],
    expectation: "dark, heavy Asian noir crime movie",
  },
  {
    id: "804fa0ca",
    movies: [
      { id: 694, title: "The Shining", year: 1980 },
      { id: 571, title: "The Birds", year: 1963 },
      { id: 653, title: "Nosferatu", year: 1922 },
      { id: 539, title: "Psycho", year: 1960 },
      { id: 9552, title: "The Exorcist", year: 1973 },
    ],
    expectation: "classic horror movie",
  },
  {
    id: "057127eb",
    movies: [
      { id: 1423191, title: "Resident Evil", year: 2026 },
      { id: 1480387, title: "undertone", year: 2026 },
      { id: 1083381, title: "Backrooms", year: 2026 },
      { id: 1124620, title: "The Monkey", year: 2025 },
      { id: 1151031, title: "Bring Her Back", year: 2025 },
    ],
    expectation: "家族との関係や過去の心の傷が、背景に描かれるホラー映画",
  },
  {
    id: "1f3f07a5",
    movies: [
      { id: 1284016, title: "Power Ballad", year: 2026 },
      { id: 614945, title: "Voicemails for Isabelle", year: 2026 },
      { id: 454639, title: "Masters of the Universe", year: 2026 },
      { id: 687163, title: "Project Hail Mary", year: 2026 },
      { id: 1122099, title: "The Ballad of Wallis Island", year: 2025 },
    ],
    expectation: "主人公が新しい環境やパートナーと出会い、前向きになる",
  },
  {
    id: "03b1a5e8",
    movies: [
      { id: 1726, title: "Iron Man", year: 2008 },
      { id: 271110, title: "Captain America: Civil War", year: 2016 },
      { id: 24428, title: "The Avengers", year: 2012 },
      { id: 315635, title: "Spider-Man: Homecoming", year: 2017 },
      { id: 102899, title: "Ant-Man", year: 2015 },
    ],
    expectation: "Marvel action movie",
  },
  {
    id: "12c78b64",
    movies: [
      { id: 23044, title: "The September Issue", year: 2009 },
      { id: 384573, title: "The First Monday in May", year: 2016 },
      { id: 55244, title: "Bill Cunningham New York", year: 2011 },
    ],
    expectation: "documentary about the fashion world",
  },
  {
    id: "ca43766d",
    movies: [
      { id: 7973, title: "Caramel", year: 2007 },
      { id: 336804, title: "Mustang", year: 2015 },
      { id: 5951, title: "The Jane Austen Book Club", year: 2007 },
    ],
    expectation: "悩みを抱える女性たちの映画",
  },
  {
    id: "c6f7317f",
    movies: [
      { id: 582, title: "The Lives of Others", year: 2006 },
      { id: 88284, title: "Barbara", year: 2012 },
      { id: 254578, title: "Phoenix", year: 2014 },
    ],
    expectation:
      "ドイツを舞台に、戦争や秘密警察により引き裂かれた関係性を描いた映画",
  },
  {
    id: "cd967fce",
    movies: [
      { id: 805, title: "Rosemary's Baby", year: 1968 },
      { id: 539, title: "Psycho", year: 1960 },
      { id: 11906, title: "Suspiria", year: 1977 },
    ],
    expectation: "horror or thriller with a female lead",
  },
  {
    id: "7bde29a4",
    movies: [
      { id: 1368166, title: "The Housemaid", year: 2025 },
      { id: 1283515, title: "Verity", year: 2026 },
      { id: 1083782, title: "Seven Veils", year: 2025 },
    ],
    expectation: "suspense thriller with a mystery to solve",
  },
  {
    id: "5501a781",
    movies: [
      { id: 1473148, title: "Gentle Monster", year: 2026 },
      { id: 1248832, title: "Digger", year: 2026 },
      { id: 1375441, title: "Primetime", year: 2026 },
    ],
    expectation: "社会問題を物語の中心に置き、批判的に描く映画",
  },
  {
    id: "a83add4a",
    movies: [
      { id: 11036, title: "The Notebook", year: 2004 },
      { id: 6023, title: "P.S. I Love You", year: 2007 },
      { id: 72570, title: "The Vow", year: 2012 },
    ],
    expectation: "typical love story",
  },
  {
    id: "disney-princess",
    movies: [
      { id: 38757, title: "Tangled", year: 2010 },
      { id: 277834, title: "Moana", year: 2016 },
    ],
    expectation: "disney princess movie",
  },
  {
    id: "30a9e0c1",
    movies: [
      { id: 8374, title: "The Boondock Saints", year: 1999 },
      { id: 7516, title: "Smokin' Aces", year: 2006 },
    ],
    expectation: "crime action thriller with gunfights",
  },
  {
    id: "8387bd9a",
    movies: [
      { id: 336026, title: "Little Forest: Winter/Spring", year: 2015 },
      { id: 448491, title: "Little Forest", year: 2018 },
    ],
    expectation: "静かな日常を淡々と映すドラマ映画",
  },
  {
    id: "e497caa5",
    movies: [
      { id: 1714, title: "Fahrenheit 451", year: 1966 },
      { id: 68, title: "Brazil", year: 1985 },
    ],
    expectation: "情報統制された近未来映画",
  },
  {
    id: "bdadd57c",
    movies: [
      { id: 1259102, title: "Eternity", year: 2025 },
      { id: 1136867, title: "Materialists", year: 2025 },
    ],
    expectation: "romance movie about a love triangle",
  },
  {
    id: "485ac474",
    movies: [
      { id: 350, title: "The Devil Wears Prada", year: 2006 },
      { id: 402900, title: "Ocean's Eight", year: 2018 },
    ],
    expectation: "movie with a female lead",
  },
  {
    id: "bbca3077",
    movies: [
      { id: 954, title: "Mission: Impossible", year: 1996 },
      { id: 75780, title: "Jack Reacher", year: 2012 },
    ],
    expectation: "Hollywood blockbuster action movie",
  },
  {
    id: "e4254ac7",
    movies: [{ id: 6077, title: "13 Tzameti", year: 2006 }],
    expectation:
      "psychological crime thriller about a character in a desperate situation",
  },
  {
    id: "dcfc9ea0",
    movies: [{ id: 194, title: "Amélie", year: 2001 }],
    expectation:
      "色や小物まで作り込まれたインテリアやファッションが特徴のラブコメディ",
  },
  {
    id: "6ef2e758",
    movies: [{ id: 313297, title: "Kubo and the Two Strings", year: 2016 }],
    expectation: "重いテーマを描き、独自の絵のスタイルがある冒険アニメ",
  },
  {
    id: "d8111ec7",
    movies: [{ id: 804, title: "Roman Holiday", year: 1953 }],
    expectation: "romantic comedy set in a famous tourist destination",
  },
  {
    id: "05ed2d84",
    movies: [{ id: 860508, title: "The Whisper Man", year: 2026 }],
    expectation: "suspenseful detective movie about solving a mystery",
  },
  {
    id: "70c92e73",
    movies: [{ id: 396535, title: "Train to Busan", year: 2016 }],
    expectation: "zombie action movie",
  },
  {
    id: "cb245805",
    movies: [{ id: 773, title: "Little Miss Sunshine", year: 2006 }],
    expectation: "touching human drama with some comedy",
  },
];
