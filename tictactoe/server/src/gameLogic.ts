import { CellState, GameState, Symbol, Tier, Scores, SubBoardResult } from "./types";

export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
  [0, 4, 8], [2, 4, 6]             // Diagonals
];

export const DARES = {
  mild: [
    "Tell me your most embarrassing moment 😳",
    "Do your best impression of me",
    "Tell me something you've never told anyone",
    "Show me the last photo on your camera roll",
    "Sing the first song that comes to mind",
  ],
  spicy: [
    "Send a voice note saying something you've never said out loud 🎤",
    "Show me something on your phone you'd normally hide 👀",
    "Describe your ideal night in exactly three words",
    "Tell me what you were really thinking the first time we met",
    "Read your last 5 search history items out loud 😏",
  ],
  nasty: [
    "Your dare goes here 😈",
    "Write your own here...",
    "You know what to put 🔥",
  ]
};

export const calcWinner = (cells: CellState[]): SubBoardResult | null => {
  for (const pattern of LINES) {
    const [a, b, c] = pattern;
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
      return { player: cells[a] as Symbol, line: pattern };
    }
  }

  if (cells.every(cell => cell !== null)) {
    return { player: "DRAW", line: null };
  }

  return null;
};

export const calcOverallWinner = (subResults: (SubBoardResult | null)[]): { player: Symbol | "draw", line: number[] | null } | null => {
  const flat = subResults.map((r) => (r && r.player !== "DRAW" ? r.player : r ? "DRAW" : null));
  for (const pattern of LINES) {
    const [a, b, c] = pattern;
    if (flat[a] && flat[a] !== "DRAW" && flat[a] === flat[b] && flat[a] === flat[c]) {
      return { player: flat[a] as Symbol, line: pattern };
    }
  }
  if (flat.every((v) => v !== null)) {
    return { player: "draw" as const, line: null };
  }
  return null;
};

export const getOpenBoards = (activeBoard: number | null, subResults: (SubBoardResult | null)[]): Set<number> => {
  const allOpen = subResults
    .map((r, i) => (r ? null : i))
    .filter((i) => i !== null) as number[];

  if (activeBoard === null) return new Set(allOpen);
  if (!subResults[activeBoard]) return new Set([activeBoard]); // must play there
  return new Set(allOpen); // target was already decided -> free move
};

export const getRandomDare = (tier: Tier): string => {
  if (!tier || !DARES[tier]) return "";
  const pool = DARES[tier];
  return pool[Math.floor(Math.random() * pool.length)];
};

export const createInitialGameState = (tier: Tier = null, scores?: Scores): GameState => ({
  boards: Array.from({ length: 9 }, () => Array(9).fill(null)),
  subResults: Array(9).fill(null),
  activeBoard: null,
  currentTurn: "X",
  winner: null,
  winningIndices: null,
  tier,
  currentDare: "",
  dareFor: null,
  dareStatus: null,
  scores: scores || { X: 0, O: 0, Xchicken: 0, Ochicken: 0 },
  dareSent: false,
  history: [],
  lastMove: null
});
