import { TOPICS, type TopicId } from "../data/syllabus.ts";
import {
  HASH_KEY_MAX,
  HASH_KEY_MIN,
  type HashFn,
  type HashMode,
} from "./algorithms/hashing.ts";
import {
  buildExprTreeFromPostfix,
  buildExprTreeFromPrefix,
  buildPostfixEvalSteps,
  infixToPostfixChecked,
  parseEdgeListTextChecked,
  parseNumberList,
  parsePriorityBatchChecked,
  reconstructBinaryTree,
} from "./parsers.ts";

export type AnalyzableTopicId = Exclude<TopicId, "home">;
export type ConfidenceLevel = "high" | "medium" | "low";

export const ANALYZABLE_TOPIC_IDS: AnalyzableTopicId[] = TOPICS.map(
  (t) => t.id as AnalyzableTopicId
);

const ANALYZABLE_TOPIC_SET = new Set<string>(ANALYZABLE_TOPIC_IDS);

export type TopicPrefill =
  | {
      topicId: "asymptotic";
      nVal: number;
      notation: "bigO" | "omega" | "theta" | "littleO";
      activeIds: string[];
    }
  | {
      topicId: "recursion";
      recursionMode: "factorial" | "transpose";
      factN: number;
      matrixText: string;
    }
  | {
      topicId: "list";
      valuesText: string;
    }
  | {
      topicId: "singly";
      valuesText: string;
    }
  | {
      topicId: "doubly";
      valuesText: string;
    }
  | {
      topicId: "circular";
      valuesText: string;
    }
  | {
      topicId: "queue";
      valuesText: string;
    }
  | {
      topicId: "deque";
      valuesText: string;
    }
  | {
      topicId: "stack";
      stackTab: "ops" | "postfix";
      valuesText: string;
      exprText: string;
    }
  | {
      topicId: "pqueue";
      pqMode: "min" | "max";
      pqBulk: string;
    }
  | {
      topicId: "tree-basics";
      levelOrderText: string;
    }
  | {
      topicId: "binary-tree";
      valuesText: string;
      traversalMode: "inorder" | "preorder" | "postorder";
    }
  | {
      topicId: "avl";
      valuesText: string;
    }
  | {
      topicId: "expression-tree";
      treeMode: "expr" | "reconstruct";
      exprFormat: "infix" | "postfix" | "prefix";
      exprText: string;
      inOrderStr: string;
      otherType: "pre" | "post";
      otherStr: string;
    }
  | {
      topicId: "selection-sort" | "insertion-sort" | "quick-sort" | "merge-sort" | "heap-sort";
      valuesText: string;
      pivotMode: "last" | "first" | "middle" | "random";
      heapType: "max" | "min";
      mergeView: "tree" | "bars";
    }
  | {
      topicId: "linear-search" | "binary-search";
      valuesText: string;
      target: number;
    }
  | {
      topicId: "hashing";
      hashMode: HashMode;
      hashFn: HashFn;
      tableSize: number;
      valuesText: string;
    }
  | {
      topicId: "graph-basics" | "bfs" | "dfs" | "mst" | "dijkstra";
      directed: boolean;
      edgesText: string;
      startVertex: string;
      mstAlgo: "prim" | "kruskal";
    }
  | {
      topicId: "floyd";
      size: number;
      grid: string[][];
    }
  | {
      topicId: "warshall";
      size: number;
      mat: number[][];
    };

export interface AnalyzeResponse {
  status: "supported" | "unsupported";
  topicId: AnalyzableTopicId | null;
  relatedTopicId: AnalyzableTopicId | null;
  confidence: ConfidenceLevel;
  extractedQuestion: string;
  hint: string;
  prefill: TopicPrefill | null;
}

const VALID_CURVE_IDS = new Set(["o1", "ologn", "on", "onlogn", "on2", "o2n"]);
const VALID_NOTATIONS = new Set(["bigO", "omega", "theta", "littleO"]);
const VALID_HASH_MODES = new Set<HashMode>([
  "chaining",
  "linear",
  "quadratic",
  "double",
  "rehashing",
  "extendible",
]);
const VALID_HASH_FNS = new Set<HashFn>(["division", "midsquare", "multiplication"]);
const VALID_PIVOT_MODES = new Set(["last", "first", "middle", "random"]);
const VALID_TRAVERSALS = new Set(["inorder", "preorder", "postorder"]);

const DEFAULT_FLOYD_GRID: string[][] = [
  ["0", "3", "INF", "7"],
  ["8", "0", "2", "INF"],
  ["5", "INF", "0", "1"],
  ["2", "INF", "INF", "0"],
];

const DEFAULT_WARSHALL_MAT: number[][] = [
  [0, 1, 0, 0],
  [0, 0, 0, 1],
  [0, 1, 0, 0],
  [1, 0, 1, 0],
];

const DEFAULT_EDGES_UNDIRECTED = "A-B:4, A-D:2, B-C:5, B-D:3, C-E:1, C-F:7, D-E:6, E-F:3";
const DEFAULT_EDGES_DIRECTED = "A->B:4, A->D:2, B->C:5, D->B:3, C->E:1, E->F:3";

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function asString(val: unknown, fallback = ""): string {
  return typeof val === "string" ? val.trim() : fallback;
}

function asNumber(val: unknown, fallback: number): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function clampInt(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeMatrixText(raw: string): string {
  const lines = raw
    .trim()
    .split(/[\n;]+/)
    .map((row) => row.trim().split(/[\s,]+/).filter(Boolean).slice(0, 6))
    .filter((row) => row.length > 0)
    .slice(0, 6);
  if (!lines.length) return "1 2 3\n4 5 6";
  return lines.map((r) => r.join(" ")).join("\n");
}

function normalizeLevelOrder(raw: string): string {
  const tokens = raw
    .trim()
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 15)
    .map((t) => (t.toLowerCase() === "null" || t === "-" || t === "#" ? "null" : t));
  if (!tokens.length || tokens[0] === "null") return "1, 2, 3, 4, 5, 6, 7";
  return tokens.join(", ");
}

function normalizeFloydGrid(rawRows: unknown): { size: number; grid: string[][] } {
  if (!Array.isArray(rawRows) || rawRows.length < 2) {
    return { size: 4, grid: DEFAULT_FLOYD_GRID.map((r) => [...r]) };
  }
  const n = clampInt(rawRows.length, 3, 5);
  const grid = Array.from({ length: n }, (_, i) => {
    const srcRow = Array.isArray(rawRows[i]) ? rawRows[i] : [];
    return Array.from({ length: n }, (_, j) => {
      if (i === j) return "0";
      const cell = srcRow[j];
      const txt =
        typeof cell === "number"
          ? Number.isFinite(cell)
            ? String(cell)
            : "INF"
          : typeof cell === "string"
          ? cell.trim().toUpperCase()
          : "INF";
      if (!txt || txt === "INF" || txt === "∞" || txt === "-") return "INF";
      const num = Number(txt);
      return Number.isFinite(num) ? String(num) : "INF";
    });
  });
  return { size: n, grid };
}

function normalizeWarshallMat(rawRows: unknown): { size: number; mat: number[][] } {
  if (!Array.isArray(rawRows) || rawRows.length < 2) {
    return { size: 4, mat: DEFAULT_WARSHALL_MAT.map((r) => [...r]) };
  }
  const n = clampInt(rawRows.length, 3, 5);
  const mat = Array.from({ length: n }, (_, i) => {
    const srcRow = Array.isArray(rawRows[i]) ? rawRows[i] : [];
    return Array.from({ length: n }, (_, j) => {
      const cell = srcRow[j];
      if (typeof cell === "number") return cell ? 1 : 0;
      if (typeof cell === "string") {
        const t = cell.trim().toLowerCase();
        return t === "1" || t === "true" || t === "yes" ? 1 : 0;
      }
      return 0;
    });
  });
  return { size: n, mat };
}

export function createDefaultPrefill(topicId: AnalyzableTopicId): TopicPrefill {
  switch (topicId) {
    case "asymptotic":
      return {
        topicId: "asymptotic",
        nVal: 16,
        notation: "bigO",
        activeIds: ["o1", "ologn", "on", "onlogn", "on2"],
      };
    case "recursion":
      return {
        topicId: "recursion",
        recursionMode: "factorial",
        factN: 5,
        matrixText: "1 2 3\n4 5 6",
      };
    case "list":
      return { topicId: "list", valuesText: "12, 27, 45, 63, 19" };
    case "singly":
    case "doubly":
    case "circular":
      return { topicId, valuesText: "10, 25, 40, 55" };
    case "stack":
      return {
        topicId: "stack",
        stackTab: "ops",
        valuesText: "15, 30, 45",
        exprText: "5 6 2 + * 12 4 / -",
      };
    case "queue":
    case "deque":
      return { topicId, valuesText: "14, 28, 35, 52" };
    case "pqueue":
      return {
        topicId: "pqueue",
        pqMode: "min",
        pqBulk: "TaskA:3, TaskB:0, TaskC:5, TaskD:2",
      };
    case "tree-basics":
      return { topicId: "tree-basics", levelOrderText: "1, 2, 3, 4, 5, 6, 7" };
    case "binary-tree":
      return {
        topicId: "binary-tree",
        valuesText: "50, 30, 70, 20, 40, 60, 80",
        traversalMode: "inorder",
      };
    case "avl":
      return { topicId: "avl", valuesText: "3, 2, 1, 4, 5, 6, 7, 8, 9" };
    case "expression-tree":
      return {
        topicId: "expression-tree",
        treeMode: "expr",
        exprFormat: "infix",
        exprText: "(A + B) * (C - D)",
        inOrderStr: "D B E A F C",
        otherType: "pre",
        otherStr: "A B D E C F",
      };
    case "selection-sort":
    case "insertion-sort":
    case "quick-sort":
    case "merge-sort":
    case "heap-sort":
      return {
        topicId,
        valuesText: "6, 3, 9, 1, 5, 4, 7, 2",
        pivotMode: "last",
        heapType: "max",
        mergeView: "tree",
      };
    case "linear-search":
      return {
        topicId: "linear-search",
        valuesText: "18, 42, 7, 66, 25, 91, 33, 12",
        target: 66,
      };
    case "binary-search":
      return {
        topicId: "binary-search",
        valuesText: "12, 33, 42, 51, 66, 73, 87, 99, 101",
        target: 73,
      };
    case "hashing":
      return {
        topicId: "hashing",
        hashMode: "chaining",
        hashFn: "division",
        tableSize: 7,
        valuesText: "23, 14, 9, 30, 16, 37",
      };
    case "graph-basics":
    case "bfs":
    case "dfs":
    case "mst":
    case "dijkstra":
      return {
        topicId,
        directed: false,
        edgesText: DEFAULT_EDGES_UNDIRECTED,
        startVertex: "A",
        mstAlgo: "prim",
      };
    case "floyd":
      return {
        topicId: "floyd",
        size: 4,
        grid: DEFAULT_FLOYD_GRID.map((r) => [...r]),
      };
    case "warshall":
      return {
        topicId: "warshall",
        size: 4,
        mat: DEFAULT_WARSHALL_MAT.map((r) => [...r]),
      };
  }
}

function buildPrefillForTopic(topicId: AnalyzableTopicId, rawPrefill: Record<string, unknown>): TopicPrefill {
  const def = createDefaultPrefill(topicId);

  switch (topicId) {
    case "asymptotic": {
      const nVal = clampInt(asNumber(rawPrefill.nVal, 16), 2, 64);
      const rawNot = asString(rawPrefill.notation ?? rawPrefill.format, "bigO");
      const notation = VALID_NOTATIONS.has(rawNot)
        ? (rawNot as "bigO" | "omega" | "theta" | "littleO")
        : "bigO";
      const rawCurves = Array.isArray(rawPrefill.activeIds)
        ? rawPrefill.activeIds.filter((c): c is string => typeof c === "string" && VALID_CURVE_IDS.has(c))
        : [];
      return {
        topicId,
        nVal,
        notation,
        activeIds: rawCurves.length ? rawCurves : ["o1", "ologn", "on", "onlogn", "on2"],
      };
    }
    case "recursion": {
      const rawRecMode = asString(rawPrefill.recursionMode ?? rawPrefill.mode);
      const recursionMode =
        rawRecMode === "transpose" || asString(rawPrefill.matrixText).length > 0
          ? "transpose"
          : "factorial";
      const factN = clampInt(asNumber(rawPrefill.factN ?? rawPrefill.nVal, 5), 0, 8);
      const rawMatrix = asString(rawPrefill.matrixText);
      return {
        topicId,
        recursionMode,
        factN,
        matrixText: rawMatrix ? normalizeMatrixText(rawMatrix) : "1 2 3\n4 5 6",
      };
    }
    case "list":
    case "singly":
    case "doubly":
    case "circular":
    case "queue":
    case "deque": {
      const parsed = parseNumberList(asString(rawPrefill.valuesText), {
        min: -9999,
        max: 9999,
        maxCount: 12,
      });
      return {
        topicId,
        valuesText: parsed.values.length
          ? parsed.values.join(", ")
          : (def as Extract<TopicPrefill, { valuesText: string }>).valuesText,
      };
    }
    case "stack": {
      const exprText = asString(rawPrefill.exprText);
      const rawStackMode = asString(rawPrefill.stackTab ?? rawPrefill.mode);
      const stackTab =
        rawStackMode === "postfix" || exprText.length > 0 ? "postfix" : "ops";
      const parsed = parseNumberList(asString(rawPrefill.valuesText), {
        min: -9999,
        max: 9999,
        maxCount: 12,
      });
      return {
        topicId,
        stackTab,
        valuesText: parsed.values.length ? parsed.values.join(", ") : "15, 30, 45",
        exprText: exprText || "5 6 2 + * 12 4 / -",
      };
    }
    case "pqueue": {
      const rawPqMode = asString(rawPrefill.pqMode ?? rawPrefill.mode);
      const pqMode = rawPqMode === "max" ? "max" : "min";
      const rawBulk = asString(rawPrefill.pqBulk ?? rawPrefill.exprText ?? rawPrefill.valuesText);
      const checked = parsePriorityBatchChecked(rawBulk);
      const cleanBulk = checked.items.slice(0, 10).map((it) => `${it.label}:${it.pri}`).join(", ");
      return {
        topicId,
        pqMode,
        pqBulk: cleanBulk || "TaskA:3, TaskB:0, TaskC:5, TaskD:2",
      };
    }
    case "tree-basics": {
      return {
        topicId,
        levelOrderText: normalizeLevelOrder(
          asString(rawPrefill.levelOrderText ?? rawPrefill.exprText ?? rawPrefill.valuesText)
        ),
      };
    }
    case "binary-tree": {
      const parsed = parseNumberList(asString(rawPrefill.valuesText), {
        unique: true,
        maxCount: 15,
      });
      const rawTrav = asString(rawPrefill.traversalMode ?? rawPrefill.format, "inorder");
      const traversalMode = VALID_TRAVERSALS.has(rawTrav)
        ? (rawTrav as "inorder" | "preorder" | "postorder")
        : "inorder";
      return {
        topicId,
        valuesText: parsed.values.length ? parsed.values.join(", ") : "50, 30, 70, 20, 40, 60, 80",
        traversalMode,
      };
    }
    case "avl": {
      const parsed = parseNumberList(asString(rawPrefill.valuesText), {
        unique: true,
        maxCount: 15,
      });
      return {
        topicId,
        valuesText: parsed.values.length ? parsed.values.join(", ") : "3, 2, 1, 4, 5, 6, 7, 8, 9",
      };
    }
    case "expression-tree": {
      const rawTreeMode = asString(rawPrefill.treeMode ?? rawPrefill.mode);
      const treeMode =
        rawTreeMode === "reconstruct" ||
        (asString(rawPrefill.inOrderStr).length > 0 && asString(rawPrefill.otherStr).length > 0)
          ? "reconstruct"
          : "expr";
      const rawFmt = asString(rawPrefill.exprFormat ?? rawPrefill.format, "infix");
      const exprFormat =
        rawFmt === "postfix" || rawFmt === "prefix" ? rawFmt : ("infix" as const);
      const exprText = asString(rawPrefill.exprText) || "(A + B) * (C - D)";
      const inOrderStr = asString(rawPrefill.inOrderStr) || "D B E A F C";
      const otherType = asString(rawPrefill.otherType) === "post" ? "post" : "pre";
      const otherStr = asString(rawPrefill.otherStr) || "A B D E C F";
      return {
        topicId,
        treeMode,
        exprFormat,
        exprText,
        inOrderStr,
        otherType,
        otherStr,
      };
    }
    case "selection-sort":
    case "insertion-sort":
    case "quick-sort":
    case "merge-sort":
    case "heap-sort": {
      const parsed = parseNumberList(asString(rawPrefill.valuesText), {
        min: -999,
        max: 999,
        maxCount: 12,
      });
      const rawPivot = asString(rawPrefill.pivotMode ?? rawPrefill.format, "last");
      const pivotMode = VALID_PIVOT_MODES.has(rawPivot)
        ? (rawPivot as "last" | "first" | "middle" | "random")
        : "last";
      const rawHeap = asString(rawPrefill.heapType ?? rawPrefill.mode);
      const heapType = rawHeap === "min" ? "min" : "max";
      const rawMerge = asString(rawPrefill.mergeView ?? rawPrefill.format);
      const mergeView = rawMerge === "bars" ? "bars" : "tree";
      return {
        topicId,
        valuesText:
          parsed.values.length >= 2 ? parsed.values.join(", ") : "6, 3, 9, 1, 5, 4, 7, 2",
        pivotMode,
        heapType,
        mergeView,
      };
    }
    case "linear-search":
    case "binary-search": {
      const parsed = parseNumberList(asString(rawPrefill.valuesText), {
        min: -9999,
        max: 9999,
        maxCount: 14,
      });
      const fallbackArr =
        topicId === "binary-search"
          ? [12, 33, 42, 51, 66, 73, 87, 99, 101]
          : [18, 42, 7, 66, 25, 91, 33, 12];
      const baseArr = parsed.values.length ? parsed.values : fallbackArr;
      const finalArr =
        topicId === "binary-search" ? [...baseArr].sort((a, b) => a - b) : baseArr;
      const defaultTarget = topicId === "binary-search" ? 73 : 66;
      return {
        topicId,
        valuesText: finalArr.join(", "),
        target: asNumber(rawPrefill.target, finalArr[Math.floor(finalArr.length / 2)] ?? defaultTarget),
      };
    }
    case "hashing": {
      const rawMode = asString(rawPrefill.hashMode ?? rawPrefill.mode, "chaining");
      const hashMode = VALID_HASH_MODES.has(rawMode as HashMode)
        ? (rawMode as HashMode)
        : "chaining";
      const rawFn = asString(rawPrefill.hashFn ?? rawPrefill.format, "division");
      const hashFn = VALID_HASH_FNS.has(rawFn as HashFn)
        ? (rawFn as HashFn)
        : "division";
      const tableSize = clampInt(asNumber(rawPrefill.tableSize ?? rawPrefill.nVal, 7), 3, 23);
      const parsed = parseNumberList(asString(rawPrefill.valuesText), {
        min: HASH_KEY_MIN,
        max: HASH_KEY_MAX,
        unique: true,
        maxCount: 14,
      });
      const ints = parsed.values.filter((n) => Number.isInteger(n));
      return {
        topicId,
        hashMode,
        hashFn,
        tableSize,
        valuesText: ints.length ? ints.join(", ") : "23, 14, 9, 30, 16, 37",
      };
    }
    case "graph-basics":
    case "bfs":
    case "dfs":
    case "mst":
    case "dijkstra": {
      const directed = topicId === "mst" ? false : Boolean(rawPrefill.directed);
      const rawEdges = asString(rawPrefill.edgesText);
      const checked = parseEdgeListTextChecked(rawEdges, directed);
      const validGraph = checked.graph && checked.graph.vertices.length <= 12 ? checked.graph : null;
      const sep = directed ? "->" : "-";
      const cleanEdges = validGraph
        ? validGraph.edges.map((e) => `${e.a}${sep}${e.b}:${e.w}`).join(", ")
        : directed
        ? DEFAULT_EDGES_DIRECTED
        : DEFAULT_EDGES_UNDIRECTED;
      const verts = validGraph
        ? validGraph.vertices.map((v) => v.id)
        : ["A", "B", "C", "D", "E", "F"];
      const reqStart = asString(rawPrefill.startVertex, verts[0]).toUpperCase();
      const startVertex = verts.includes(reqStart) ? reqStart : verts[0];
      const mstAlgo = asString(rawPrefill.mstAlgo ?? rawPrefill.mode) === "kruskal" ? "kruskal" : "prim";
      return {
        topicId,
        directed,
        edgesText: cleanEdges,
        startVertex,
        mstAlgo,
      };
    }
    case "floyd": {
      const rawMatrixInput =
        Array.isArray(rawPrefill.matrixRows)
          ? rawPrefill.matrixRows
          : asString(rawPrefill.matrixText)
              .split(/[\n;]+/)
              .map((row) => row.trim().split(/[\s,]+/).filter(Boolean))
              .filter((row) => row.length > 0);
      const { size, grid } = normalizeFloydGrid(rawMatrixInput);
      return { topicId, size, grid };
    }
    case "warshall": {
      const rawMatrixInput =
        Array.isArray(rawPrefill.matrixRows)
          ? rawPrefill.matrixRows
          : asString(rawPrefill.matrixText)
              .split(/[\n;]+/)
              .map((row) => row.trim().split(/[\s,]+/).filter(Boolean))
              .filter((row) => row.length > 0);
      const { size, mat } = normalizeWarshallMat(rawMatrixInput);
      return { topicId, size, mat };
    }
  }
}

export function sanitizeAnalysisResponse(raw: unknown): AnalyzeResponse {
  const obj = asRecord(raw);
  const rawTopic = asString(obj.topicId);
  const rawRelated = asString(obj.relatedTopicId);
  const topicId = ANALYZABLE_TOPIC_SET.has(rawTopic) ? (rawTopic as AnalyzableTopicId) : null;
  const relatedTopicId = ANALYZABLE_TOPIC_SET.has(rawRelated)
    ? (rawRelated as AnalyzableTopicId)
    : null;

  const rawConf = asString(obj.confidence);
  const confidence: ConfidenceLevel =
    rawConf === "high" || rawConf === "low" ? rawConf : "medium";

  const extractedQuestion =
    asString(obj.extractedQuestion) || "Question extracted from uploaded image.";
  const hint = asString(obj.hint);
  const status = asString(obj.status) === "supported" && topicId ? "supported" : "unsupported";

  if (status === "unsupported" || !topicId) {
    return {
      status: "unsupported",
      topicId: null,
      relatedTopicId: relatedTopicId ?? topicId,
      confidence,
      extractedQuestion,
      hint:
        hint ||
        "This question involves a topic outside DSA Studio's 29 interactive visualizers. Try reviewing the core concept step by step or pick a related module below.",
      prefill: null,
    };
  }

  return {
    status: "supported",
    topicId,
    relatedTopicId,
    confidence,
    extractedQuestion,
    hint,
    prefill: buildPrefillForTopic(topicId, asRecord(obj.prefill)),
  };
}

export function validateTopicPrefill(prefill: TopicPrefill): {
  valid: boolean;
  error?: string;
} {
  switch (prefill.topicId) {
    case "asymptotic":
      return prefill.nVal >= 2 && prefill.nVal <= 64
        ? { valid: true }
        : { valid: false, error: "Input n must be between 2 and 64." };
    case "recursion":
      if (prefill.recursionMode === "factorial") {
        return prefill.factN >= 0 && prefill.factN <= 8
          ? { valid: true }
          : { valid: false, error: "Factorial n must be between 0 and 8." };
      }
      return prefill.matrixText.trim().length > 0
        ? { valid: true }
        : { valid: false, error: "Enter at least one matrix row." };
    case "list":
    case "singly":
    case "doubly":
    case "circular":
    case "queue":
    case "deque": {
      const p = parseNumberList(prefill.valuesText, { min: -9999, max: 9999, maxCount: 12 });
      return p.values.length > 0
        ? { valid: true }
        : { valid: false, error: "Enter at least 1 valid number." };
    }
    case "stack": {
      if (prefill.stackTab === "postfix") {
        const steps = buildPostfixEvalSteps(prefill.exprText);
        const err = steps.find((s) => s.isError);
        return err ? { valid: false, error: err.msg } : { valid: true };
      }
      const p = parseNumberList(prefill.valuesText, { min: -9999, max: 9999, maxCount: 12 });
      return p.values.length > 0
        ? { valid: true }
        : { valid: false, error: "Enter at least 1 valid number." };
    }
    case "pqueue": {
      const res = parsePriorityBatchChecked(prefill.pqBulk);
      return res.items.length > 0
        ? { valid: true }
        : { valid: false, error: "Enter items formatted as Label:Priority (e.g. A:2, B:5)." };
    }
    case "tree-basics": {
      const toks = prefill.levelOrderText
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean);
      return toks.length > 0 && toks[0].toLowerCase() !== "null"
        ? { valid: true }
        : { valid: false, error: "Level-order input needs a non-null root token." };
    }
    case "binary-tree":
    case "avl": {
      const p = parseNumberList(prefill.valuesText, { unique: true, maxCount: 15 });
      return p.values.length > 0
        ? { valid: true }
        : { valid: false, error: "Enter at least 1 valid numeric node key." };
    }
    case "expression-tree": {
      if (prefill.treeMode === "expr") {
        if (prefill.exprFormat === "infix") {
          const checked = infixToPostfixChecked(prefill.exprText);
          if (checked.error) return { valid: false, error: checked.error };
          return buildExprTreeFromPostfix(checked.tokens)
            ? { valid: true }
            : { valid: false, error: "Invalid infix expression." };
        }
        const toks = prefill.exprText.trim().split(/\s+/).filter(Boolean);
        const built =
          prefill.exprFormat === "postfix"
            ? buildExprTreeFromPostfix(toks)
            : buildExprTreeFromPrefix(toks);
        return built
          ? { valid: true }
          : { valid: false, error: `Invalid ${prefill.exprFormat} expression (separate tokens with spaces).` };
      }
      const inArr = prefill.inOrderStr.trim().split(/[\s,]+/).filter(Boolean);
      const othArr = prefill.otherStr.trim().split(/[\s,]+/).filter(Boolean);
      const rec = reconstructBinaryTree(inArr, othArr, prefill.otherType);
      return rec.error ? { valid: false, error: rec.error } : { valid: true };
    }
    case "selection-sort":
    case "insertion-sort":
    case "quick-sort":
    case "merge-sort":
    case "heap-sort": {
      const p = parseNumberList(prefill.valuesText, { min: -999, max: 999, maxCount: 12 });
      return p.values.length >= 2
        ? { valid: true }
        : { valid: false, error: "Sorting needs at least 2 numbers in [-999, 999]." };
    }
    case "linear-search":
    case "binary-search": {
      const p = parseNumberList(prefill.valuesText, { min: -9999, max: 9999, maxCount: 14 });
      if (!p.values.length) return { valid: false, error: "Enter at least 1 valid number." };
      return Number.isFinite(prefill.target)
        ? { valid: true }
        : { valid: false, error: "Target must be a valid number." };
    }
    case "hashing": {
      const p = parseNumberList(prefill.valuesText, {
        min: HASH_KEY_MIN,
        max: HASH_KEY_MAX,
        unique: true,
        maxCount: 14,
      });
      const ints = p.values.filter((n) => Number.isInteger(n));
      if (!ints.length) return { valid: false, error: "Enter at least 1 integer key." };
      if (!Number.isInteger(prefill.tableSize) || prefill.tableSize < 3 || prefill.tableSize > 23) {
        return { valid: false, error: "Table size must be an integer between 3 and 23." };
      }
      return { valid: true };
    }
    case "graph-basics":
    case "bfs":
    case "dfs":
    case "mst":
    case "dijkstra": {
      const parsed = parseEdgeListTextChecked(
        prefill.edgesText,
        prefill.topicId === "mst" ? false : prefill.directed
      );
      if (!parsed.graph || !parsed.graph.vertices.length) {
        return { valid: false, error: "Enter valid edges like A-B:4, B-C:2." };
      }
      if (parsed.graph.vertices.length > 12) {
        return { valid: false, error: "Graph display supports up to 12 vertices." };
      }
      return { valid: true };
    }
    case "floyd":
      return prefill.size >= 3 && prefill.size <= 5
        ? { valid: true }
        : { valid: false, error: "Floyd-Warshall matrix size must be 3, 4, or 5." };
    case "warshall":
      return prefill.size >= 3 && prefill.size <= 5
        ? { valid: true }
        : { valid: false, error: "Warshall matrix size must be 3, 4, or 5." };
  }
}

export const ANALYZER_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    status: {
      type: "string",
      enum: ["supported", "unsupported"],
      description:
        "Use 'supported' if the question maps directly to one of the 29 DSA Studio topicIds; otherwise 'unsupported'.",
    },
    topicId: {
      type: "string",
      description:
        "Exact matching topicId from the 29 DSA Studio topics when status is 'supported', or empty string if 'unsupported'.",
    },
    relatedTopicId: {
      type: "string",
      description: "Closest foundational topicId if unsupported (or empty string).",
    },
    confidence: {
      type: "string",
      enum: ["high", "medium", "low"],
    },
    extractedQuestion: {
      type: "string",
      description: "Concise 1-2 sentence transcription/summary of the question read from the image.",
    },
    hint: {
      type: "string",
      description:
        "Short helpful hint or approach (2-4 sentences). Required when status is 'unsupported'; optional brief tip when 'supported'.",
    },
    prefill: {
      type: "object",
      description: "Extracted structured parameters matching the chosen topicId.",
      properties: {
        valuesText: {
          type: "string",
          description: "Comma-separated numbers, e.g. '42, 17, 65, 28'.",
        },
        target: {
          type: "number",
          description: "Search target number for linear-search or binary-search.",
        },
        mode: {
          type: "string",
          description:
            "Topic sub-mode: stack ('ops'|'postfix'), expression-tree ('expr'|'reconstruct'), recursion ('factorial'|'transpose'), pqueue/heap-sort ('min'|'max'), hashing ('chaining'|'linear'|'quadratic'|'double'|'rehashing'|'extendible'), mst ('prim'|'kruskal').",
        },
        format: {
          type: "string",
          description:
            "Variant: expression-tree ('infix'|'postfix'|'prefix'), binary-tree ('inorder'|'preorder'|'postorder'), quick-sort ('last'|'first'|'middle'|'random'), merge-sort ('tree'|'bars'), hashing ('division'|'midsquare'|'multiplication'), asymptotic ('bigO'|'omega'|'theta'|'littleO').",
        },
        exprText: {
          type: "string",
          description:
            "Expression string for stack postfix or expression-tree, level-order tokens (comma-separated, 'null' for empty) for tree-basics, or 'Label:Priority' pairs for pqueue.",
        },
        inOrderStr: {
          type: "string",
          description: "Space-separated in-order traversal labels for tree reconstruction.",
        },
        otherType: {
          type: "string",
          description: "'pre' or 'post' for expression-tree reconstruction.",
        },
        otherStr: {
          type: "string",
          description: "Space-separated pre-order or post-order traversal labels.",
        },
        nVal: {
          type: "integer",
          description:
            "Integer parameter: tableSize (3..23) for hashing, n (2..64) for asymptotic, or factN (0..8) for recursion.",
        },
        directed: {
          type: "boolean",
          description: "True if graph edges have arrowheads / direction.",
        },
        edgesText: {
          type: "string",
          description:
            "Comma-separated edges like 'A-B:4, B-C:2' (undirected) or 'A->B:4, B->C:2' (directed).",
        },
        startVertex: {
          type: "string",
          description: "Uppercase starting vertex ID (e.g. 'A') for bfs, dfs, or dijkstra.",
        },
        matrixText: {
          type: "string",
          description:
            "Newline-separated matrix rows for recursion transpose, floyd (weights or 'INF', diagonal '0'), or warshall ('0'/'1').",
        },
      },
    },
  },
  required: ["status", "confidence", "extractedQuestion", "hint"],
} as const;

export const ANALYZER_SYSTEM_INSTRUCTION = `You analyze Data Structures & Algorithms (DSA) question images (screenshots, textbook diagrams, handwritten notes, or typed questions) for DSA Studio.

Supported DSA Studio topicIds (29 total):
- Module 1 (Analysis):
  - "asymptotic": Big-O / Omega / Theta / little-o growth curves (prefill.nVal 2..64, prefill.format "bigO"|"omega"|"theta"|"littleO")
  - "recursion": Factorial call stack (prefill.mode="factorial", prefill.nVal 0..8) OR 2D matrix transpose (prefill.mode="transpose", prefill.matrixText)
- Module 2 (Linear):
  - "list": Array / List numbers (prefill.valuesText)
  - "singly" | "doubly" | "circular": Linked list numbers (prefill.valuesText)
  - "stack": Stack push/pop numbers (prefill.mode="ops", prefill.valuesText) OR postfix evaluation (prefill.mode="postfix", prefill.exprText space-separated like "5 6 2 + *")
  - "queue" | "deque": Queue / Deque numbers (prefill.valuesText)
  - "pqueue": Priority Queue (prefill.mode="min"|"max", prefill.exprText like "TaskA:3, TaskB:1")
- Module 3 (Trees):
  - "tree-basics": Full / Complete / Perfect binary tree check from level-order tokens (prefill.exprText comma-separated, use "null" for gaps)
  - "binary-tree": BST insertion + In-order/Pre-order/Post-order traversal (prefill.valuesText, prefill.format="inorder"|"preorder"|"postorder")
  - "avl": AVL tree insertion sequence & rotations LL/RR/LR/RL (prefill.valuesText in exact insertion order)
  - "expression-tree": Expression tree from Infix/Postfix/Prefix (prefill.mode="expr", prefill.format="infix"|"postfix"|"prefix", prefill.exprText) OR reconstruct binary tree from In-order + Pre/Post-order (prefill.mode="reconstruct", prefill.inOrderStr, prefill.otherType="pre"|"post", prefill.otherStr)
- Module 4 (Sorting):
  - "selection-sort" | "insertion-sort" | "quick-sort" (prefill.format="last"|"first"|"middle"|"random") | "merge-sort" (prefill.format="tree"|"bars") | "heap-sort" (prefill.mode="max"|"min") -> all take prefill.valuesText (2..12 numbers)
- Module 5 (Search & Hashing):
  - "linear-search" | "binary-search": prefill.valuesText + prefill.target
  - "hashing": prefill.mode="chaining"|"linear"|"quadratic"|"double"|"rehashing"|"extendible", prefill.format="division"|"midsquare"|"multiplication", prefill.nVal=tableSize (3..23), prefill.valuesText (integer keys)
- Module 6 (Graphs):
  - "graph-basics" | "bfs" | "dfs" | "mst" (prefill.mode="prim"|"kruskal", prefill.directed=false) | "dijkstra": prefill.directed, prefill.edgesText ("A-B:4, B-C:2" or "A->B:4", max 12 vertices), prefill.startVertex
  - "floyd": All-pairs shortest path 3x3..5x5 prefill.matrixText (space-separated weights or "INF", newline per row, diagonal "0")
  - "warshall": Transitive closure 3x3..5x5 prefill.matrixText ("0" or "1", newline per row)

Rules:
1. Read text AND diagrams carefully (drawn graphs with arrows/weights, drawn trees, hash tables, arrays, handwriting).
2. If the question asks for a topic outside these 29 visualizers (e.g., Dynamic Programming, Trie, Red-Black Tree, Topological Sort, Sliding Window, general LeetCode DP/string problems, or pure theory/proofs with no fitting visualizer), set status="unsupported", set topicId="", set relatedTopicId if a foundation fits, and provide a clear, concise 2-4 sentence hint explaining the approach or answer.
3. For "avl" and "binary-tree", preserve the insertion order given in the question (or level-order/top-down order if reading a drawn tree diagram).
4. For graphs, if no edge weights are drawn, use weight 1 (e.g. "A-B:1"). If arrows are drawn, set directed=true and use "->".
5. Output valid JSON matching the schema only.`;

/**
 * Free-tier multimodal Gemini models supporting v1beta Interactions and structured JSON outputs,
 * ordered Flash-first for lowest latency and highest free-tier availability, with Hydrogen as backup.
 */
export const GEMINI_FREE_MODEL_CHAIN = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
] as const;

/** Per-model fail-fast budget so stalled primary/backup requests switch quickly. */
export const GEMINI_ATTEMPT_TIMEOUT_MS = 6_500;
/** Slightly longer budget on the final backup attempt before surfacing an error. */
export const GEMINI_FINAL_ATTEMPT_TIMEOUT_MS = 14_000;

const MODEL_COOLDOWN_MS = 90_000;
const modelBusyUntil = new Map<string, number>();
let preferredHealthyModel: string | null = null;

/** Mark a model as recently busy/timed-out so subsequent requests try healthy models first. */
export function markGeminiModelBusy(model: string, now = Date.now()): void {
  modelBusyUntil.set(model, now + MODEL_COOLDOWN_MS);
  if (preferredHealthyModel === model) {
    preferredHealthyModel = null;
  }
}

/** Promote a model that succeeded so subsequent requests use it without switching delay. */
export function markGeminiModelHealthy(model: string): void {
  modelBusyUntil.delete(model);
  preferredHealthyModel = model;
}

/** Clear cached model health state (used in unit tests). */
export function resetGeminiModelHealth(): void {
  modelBusyUntil.clear();
  preferredHealthyModel = null;
}

/** Build a deduplicated ordered list of Gemini models, placing healthy models before cooling-down ones. */
export function buildGeminiModelCandidates(preferredModel?: string, now = Date.now()): string[] {
  const cleaned = preferredModel?.trim();
  const seen = new Set<string>();
  const baseOrder: string[] = [];

  for (const candidate of [cleaned, preferredHealthyModel, ...GEMINI_FREE_MODEL_CHAIN]) {
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    baseOrder.push(candidate);
  }

  const ready: string[] = [];
  const coolingDown: string[] = [];
  for (const model of baseOrder) {
    const until = modelBusyUntil.get(model);
    if (until !== undefined && until > now) {
      coolingDown.push(model);
    } else {
      modelBusyUntil.delete(model);
      ready.push(model);
    }
  }

  return [...ready, ...coolingDown];
}

/** Choose the fastest supported thinking level per model. */
export function getGeminiThinkingLevel(model: string): "minimal" | "low" {
  return model.includes("flash-lite") ? "minimal" : "low";
}

/** Extract an HTTP/API status code from an unknown thrown Gemini SDK or fetch error. */
export function extractGeminiErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const rec = err as { status?: unknown; statusCode?: unknown; code?: unknown };
  for (const val of [rec.status, rec.statusCode, rec.code]) {
    if (typeof val === "number" && Number.isInteger(val) && val >= 400 && val < 600) {
      return val;
    }
  }
  return undefined;
}

/** Return true if a Gemini failure is transient (high demand, overload, quota, timeout, 5xx) and safe to fall back. */
export function isTransientGeminiError(statusCode: number | undefined, message: string): boolean {
  if (
    statusCode === 429 ||
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504
  ) {
    return true;
  }

  const lower = message.toLowerCase();
  if (
    statusCode === 400 ||
    statusCode === 401 ||
    statusCode === 403 ||
    lower.includes("api_key") ||
    lower.includes("api key") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated") ||
    lower.includes("invalid_argument")
  ) {
    return false;
  }

  return (
    /\b(429|500|502|503|504)\b/.test(lower) ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("unavailable") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("try again later") ||
    lower.includes("temporarily") ||
    lower.includes("timed out") ||
    lower.includes("timeout") ||
    lower.includes("aborted")
  );
}

/** Build the user prompt sent alongside the uploaded question image. */
export function buildAnalyzerUserPrompt(extraPrompt: string): string {
  const cleaned = extraPrompt.trim();
  return cleaned
    ? `Analyze this DSA question image and extract the matching DSA Studio topic and inputs. Extra context from user: "${cleaned}".`
    : "Analyze this DSA question image and extract the matching DSA Studio topic and inputs.";
}

/** Extract text content from a Gemini Interactions response payload or SDK result. */
export function extractInteractionOutputText(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const obj = data as {
    output_text?: unknown;
    steps?: Array<{ type?: unknown; content?: Array<{ type?: unknown; text?: unknown }> }>;
    outputs?: Array<{ type?: unknown; text?: unknown }>;
  };

  if (typeof obj.output_text === "string" && obj.output_text.trim()) {
    return obj.output_text;
  }

  if (Array.isArray(obj.steps)) {
    for (let i = obj.steps.length - 1; i >= 0; i--) {
      const step = obj.steps[i];
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        const parts = step.content
          .filter((p): p is { text: string } => p?.type === "text" && typeof p.text === "string")
          .map((p) => p.text);
        if (parts.length) return parts.join("");
      }
    }
  }

  if (Array.isArray(obj.outputs)) {
    const parts = obj.outputs
      .filter((o): o is { text: string } => o?.type === "text" && typeof o.text === "string")
      .map((o) => o.text);
    if (parts.length) return parts.join("");
  }

  return "";
}

/** Parse JSON returned by Gemini, stripping optional Markdown code fences. */
export function parseGeminiJsonText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}
