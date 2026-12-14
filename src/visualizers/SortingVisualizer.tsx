import { useEffect, useMemo, useRef, useState } from "react";
import {
  ConceptNotesGrid,
  MorphingPillTabs,
  PlaybackDock,
  VisualizerWorkspace,
} from "../components/ui/primitives-21st";
import { SyncedCodePanel } from "../components/ui/SyncedCodePanel";
import {
  InspectorBlock,
  PresetRow,
  StudioBtn,
  StudioSelect,
  StudioTextarea,
} from "../components/ui/input-helpers";
import { usePlayback } from "../hooks/usePlayback";
import {
  buildMergeTreeData,
  computeMergeTreeLayout,
  generateSortSteps,
  type BarState,
  type SortAlgoId,
} from "../lib/algorithms/sorting";
import { parseNumberList } from "../lib/parsers";
import type { TopicId } from "../data/syllabus";
import type { TopicPrefill } from "../lib/analyzerSchema";

const SORT_INFO: Record<
  SortAlgoId,
  {
    name: string;
    about: string;
    intuition: string;
    points: string[];
    complexities: { op: string; best: string; avg: string; worst: string; space: string }[];
    javaCode: string;
    cCode: string;
  }
> = {
  "selection-sort": {
    name: "Selection Sort",
    about: "Scans the unsorted slice to find the minimum element and swaps it into place.",
    intuition: "Like organizing test papers by scanning the pile for the lowest score each round.",
    points: [
      "Performs at most O(n) swaps — useful when writes are expensive.",
      "Always makes O(n^2) comparisons regardless of input order.",
      "Not stable by default.",
    ],
    complexities: [
      { op: "Selection Sort", best: "O(n^2)", avg: "O(n^2)", worst: "O(n^2)", space: "O(1)" },
    ],
    javaCode: `static void selectionSort(int[] a) {
  for (int i = 0; i < a.length - 1; i++) {
    int min = i;
    for (int j = i + 1; j < a.length; j++)
      if (a[j] < a[min]) min = j;
    int tmp = a[i]; a[i] = a[min]; a[min] = tmp;
  }
}`,
    cCode: `void selectionSort(int a[], int n) {
  for (int i = 0; i < n - 1; i++) {
    int min = i;
    for (int j = i + 1; j < n; j++)
      if (a[j] < a[min]) min = j;
    int tmp = a[i]; a[i] = a[min]; a[min] = tmp;
  }
}`,
  },
  "insertion-sort": {
    name: "Insertion Sort",
    about: "Inserts each element into its proper spot within the already-sorted left subarray.",
    intuition: "How most people sort a hand of playing cards one card at a time.",
    points: [
      "Adaptive: runs in O(n) on already-sorted or nearly-sorted arrays.",
      "Stable sort and in-place O(1) memory.",
    ],
    complexities: [
      { op: "Insertion Sort", best: "O(n)", avg: "O(n^2)", worst: "O(n^2)", space: "O(1)" },
    ],
    javaCode: `static void insertionSort(int[] a) {
  for (int i = 1; i < a.length; i++) {
    int key = a[i], j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
}`,
    cCode: `void insertionSort(int a[], int n) {
  for (int i = 1; i < n; i++) {
    int key = a[i], j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
}`,
  },
  "quick-sort": {
    name: "Quick Sort",
    about:
      "Partitions around a chosen pivot, then recursively sorts left and right partitions. You can choose which element acts as pivot.",
    intuition:
      "Pick a pivot; smaller items move left, larger items move right, then recurse on each half.",
    points: [
      "Pivot choice dramatically affects performance on sorted inputs.",
      "In-place partitioning with O(log n) average recursion stack.",
    ],
    complexities: [
      {
        op: "Quick Sort",
        best: "O(n log n)",
        avg: "O(n log n)",
        worst: "O(n^2)",
        space: "O(log n)",
      },
    ],
    javaCode: `static void quickSort(int[] a, int lo, int hi) {
  if (lo >= hi) return;
  int p = partition(a, lo, hi);
  quickSort(a, lo, p - 1);
  quickSort(a, p + 1, hi);
}
static int partition(int[] a, int lo, int hi) {
  int pivot = a[hi], i = lo - 1;
  for (int j = lo; j < hi; j++)
    if (a[j] <= pivot) { int t = a[++i]; a[i] = a[j]; a[j] = t; }
  int t = a[i + 1]; a[i + 1] = a[hi]; a[hi] = t;
  return i + 1;
}`,
    cCode: `void quickSort(int a[], int lo, int hi) {
  if (lo >= hi) return;
  int p = partition(a, lo, hi);
  quickSort(a, lo, p - 1);
  quickSort(a, p + 1, hi);
}
int partition(int a[], int lo, int hi) {
  int pivot = a[hi], i = lo - 1;
  for (int j = lo; j < hi; j++)
    if (a[j] <= pivot) { int t = a[++i]; a[i] = a[j]; a[j] = t; }
  int t = a[i + 1]; a[i + 1] = a[hi]; a[hi] = t;
  return i + 1;
}`,
  },
  "merge-sort": {
    name: "Merge Sort",
    about:
      "Divides the array into halves, recursively sorts, then merges sorted halves. Stable O(n log n). The tree view shows divide and merge phases for all elements.",
    intuition: "Split down to 1-element sorted arrays, then zip pairs together in sorted order.",
    points: [
      "Guaranteed O(n log n) worst-case time.",
      "Stable sort; needs O(n) temporary merge buffer.",
    ],
    complexities: [
      {
        op: "Merge Sort",
        best: "O(n log n)",
        avg: "O(n log n)",
        worst: "O(n log n)",
        space: "O(n)",
      },
    ],
    javaCode: `static void mergeSort(int[] a, int lo, int hi) {
  if (lo >= hi) return;
  int mid = lo + (hi - lo) / 2;
  mergeSort(a, lo, mid);
  mergeSort(a, mid + 1, hi);
  merge(a, lo, mid, hi);
}`,
    cCode: `void mergeSort(int a[], int lo, int hi) {
  if (lo >= hi) return;
  int mid = lo + (hi - lo) / 2;
  mergeSort(a, lo, mid);
  mergeSort(a, mid + 1, hi);
  merge(a, lo, mid, hi);
}`,
  },
  "heap-sort": {
    name: "Heap Sort",
    about:
      "Builds a Binary Heap (Max-Heap for ascending, Min-Heap for descending) and repeatedly extracts the root.",
    intuition:
      "Turn the array into a tournament tree so the extreme element always floats to index 0.",
    points: [
      "Max-Heap produces ascending order; Min-Heap produces descending order.",
      "Guaranteed O(n log n) time AND O(1) auxiliary space.",
    ],
    complexities: [
      {
        op: "Heap Sort",
        best: "O(n log n)",
        avg: "O(n log n)",
        worst: "O(n log n)",
        space: "O(1)",
      },
    ],
    javaCode: `static void heapSort(int[] a) {
  int n = a.length;
  for (int i = n / 2 - 1; i >= 0; i--) heapify(a, n, i);
  for (int end = n - 1; end > 0; end--) {
    int t = a[0]; a[0] = a[end]; a[end] = t;
    heapify(a, end, 0);
  }
}`,
    cCode: `void heapSort(int a[], int n) {
  /* build max-heap in place */
  for (int i = n / 2 - 1; i >= 0; i--) heapify(a, n, i);
  for (int end = n - 1; end > 0; end--) {
    int t = a[0]; a[0] = a[end]; a[end] = t;
    heapify(a, end, 0);
  }
}`,
  },
};

export function SortingVisualizer({
  topicId,
  onSelectTopic,
  prefill,
}: {
  topicId: TopicId;
  onSelectTopic: (id: TopicId) => void;
  prefill?: TopicPrefill;
}) {
  const algo: SortAlgoId =
    topicId === "selection-sort" ||
    topicId === "insertion-sort" ||
    topicId === "quick-sort" ||
    topicId === "merge-sort" ||
    topicId === "heap-sort"
      ? topicId
      : "quick-sort";

  const activePrefill =
    prefill &&
    (prefill.topicId === "selection-sort" ||
      prefill.topicId === "insertion-sort" ||
      prefill.topicId === "quick-sort" ||
      prefill.topicId === "merge-sort" ||
      prefill.topicId === "heap-sort")
      ? prefill
      : undefined;

  const initialArr = useMemo(() => {
    const parsed = activePrefill
      ? parseNumberList(activePrefill.valuesText, { min: -999, max: 999, maxCount: 12 }).values
      : [];
    return parsed.length >= 2 ? parsed : [6, 3, 9, 1, 5, 4, 7, 2];
  }, [activePrefill]);

  const [arrText, setArrText] = useState(() => initialArr.join(", "));
  const [arr, setArr] = useState<number[]>(initialArr);
  const [inputNotice, setInputNotice] = useState<string | undefined>(undefined);
  const [pivotMode, setPivotMode] = useState<"last" | "first" | "middle" | "random">(
    activePrefill?.pivotMode ?? "last"
  );
  const [randomSeed, setRandomSeed] = useState(42);
  const [heapType, setHeapType] = useState<"max" | "min">(activePrefill?.heapType ?? "max");
  const [mergeView, setMergeView] = useState<"tree" | "bars">(
    activePrefill?.mergeView ?? "tree"
  );
  const [mergeFitAll, setMergeFitAll] = useState(false);
  const mergeScrollRef = useRef<HTMLDivElement>(null);

  const barSteps = useMemo(
    () => generateSortSteps(arr, algo, pivotMode, heapType, randomSeed),
    [arr, algo, pivotMode, heapType, randomSeed]
  );
  const mergeTreeData = useMemo(() => buildMergeTreeData(arr), [arr]);

  const isMergeTree = algo === "merge-sort" && mergeView === "tree";
  const totalSteps = isMergeTree
    ? Math.max(0, mergeTreeData.steps.length - 1)
    : Math.max(0, barSteps.length - 1);

  const pb = usePlayback({
    totalSteps,
    resetKey: `${algo}-${arr.join(",")}-${pivotMode}-${randomSeed}-${heapType}-${mergeView}`,
    baseDelayMs: 1050,
    stepDelayMs: 90,
  });

  const applyInput = (raw = arrText) => {
    const parsed = parseNumberList(raw, { min: -999, max: 999, maxCount: 12 });
    if (parsed.values.length < 2) {
      setInputNotice("Enter at least 2 valid numbers separated by commas or spaces.");
      return;
    }
    const notes: string[] = [];
    if (parsed.truncated > 0) notes.push(`capped to first 12 values (${parsed.truncated} omitted)`);
    if (parsed.invalidTokens > 0) notes.push(`ignored ${parsed.invalidTokens} non-numeric token(s)`);
    if (parsed.droppedOutOfRange > 0) notes.push(`ignored values outside [-999, 999]`);
    setInputNotice(notes.length ? `Input adjusted: ${notes.join("; ")}.` : undefined);
    setArr(parsed.values);
    setArrText(parsed.values.join(", "));
  };

  const info = SORT_INFO[algo];
  const curBarStep = barSteps[pb.stepIdx] ?? barSteps[0];
  const curMergeStep = mergeTreeData.steps[pb.stepIdx] ?? mergeTreeData.steps[0];
  const statusMsg = isMergeTree ? curMergeStep.msg : curBarStep.msg;

  // Normalize bar heights cleanly even when negative numbers are entered
  const minVal = Math.min(...curBarStep.arr);
  const maxVal = Math.max(...curBarStep.arr);
  const shift = minVal < 0 ? -minVal + 1 : 0;
  const maxShifted = Math.max(1, maxVal + shift);

  const barColors: Record<BarState, string> = {
    unsorted: "bg-[#2e2e34] border-t border-[#ededed]/15",
    active: "bg-[#60a5fa] border-t border-sky-200/35",
    comparing: "bg-[#f59e0b] border-t border-amber-200/40",
    swap: "bg-[#e5484d] border-t border-rose-200/40",
    sorted: "bg-[#4cc38a] border-t border-emerald-200/40",
    pivot: "bg-[#ededed] border-t border-white",
  };

  const mergeMaxDepth = Math.max(1, ...mergeTreeData.nodes.map((n) => n.depth));
  const { cellW, svgWidth: mergeSvgW, rowGap, nodeH } = useMemo(
    () => computeMergeTreeLayout(arr),
    [arr]
  );
  const mergeSvgH = Math.max(360, (mergeMaxDepth + 1) * rowGap + 24);
  const visibleNodeSet = useMemo(
    () => new Set(curMergeStep.visibleNodes),
    [curMergeStep.visibleNodes]
  );
  const visibleEdgeSet = useMemo(
    () => new Set(curMergeStep.visibleEdges),
    [curMergeStep.visibleEdges]
  );
  const visibleEdgeItems = useMemo(() => {
    const nodeById = new Map(mergeTreeData.nodes.map((n) => [n.id, n]));
    const activeEdgeSet = new Set(curMergeStep.activeEdges);
    const items: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      mx: number;
      my: number;
      isActive: boolean;
      edgeLabel: string;
    }> = [];
    for (const node of mergeTreeData.nodes) {
      if (!visibleNodeSet.has(node.id)) continue;
      for (const pid of node.parentIds) {
        const edgeKey = `${pid}->${node.id}`;
        if (!visibleEdgeSet.has(edgeKey) || !visibleNodeSet.has(pid)) continue;
        const parent = nodeById.get(pid);
        if (!parent) continue;
        const x1 = parent.x * mergeSvgW;
        const y1 = 30 + parent.depth * rowGap + nodeH / 2 + 2;
        const x2 = node.x * mergeSvgW;
        const y2 = 30 + node.depth * rowGap - nodeH / 2 - 3;
        // Stagger pill offsets on narrow 2-element sibling branches so labels never overlap
        const t = Math.abs(x2 - x1) < 100 ? (x2 < x1 ? 0.25 : 0.75) : 0.5;
        items.push({
          key: edgeKey,
          x1,
          y1,
          x2,
          y2,
          mx: x1 + (x2 - x1) * t,
          my: y1 + (y2 - y1) * t,
          isActive: activeEdgeSet.has(edgeKey),
          edgeLabel: node.edgeLabel,
        });
      }
    }
    return items;
  }, [mergeTreeData.nodes, visibleNodeSet, visibleEdgeSet, curMergeStep.activeEdges, mergeSvgW, rowGap, nodeH]);

  useEffect(() => {
    const el = mergeScrollRef.current;
    if (!el || !isMergeTree || mergeFitAll) return;
    if (el.scrollWidth <= el.clientWidth + 4) return;
    const activeNode =
      mergeTreeData.nodes.find(
        (n) =>
          visibleNodeSet.has(n.id) &&
          (curMergeStep.nodeStates[n.id] === "active" || n.id in curMergeStep.activeChildSlots)
      ) ?? mergeTreeData.nodes[0];
    const targetX = activeNode ? activeNode.x : 0.5;
    el.scrollTo({
      left: Math.max(0, targetX * el.scrollWidth - el.clientWidth / 2),
      behavior: pb.stepIdx === 0 ? "auto" : "smooth",
    });
  }, [isMergeTree, mergeFitAll, pb.stepIdx, mergeTreeData.nodes, visibleNodeSet, curMergeStep]);

  const maxBarLabelChars = Math.max(2, ...curBarStep.arr.map((v) => String(v).length));
  const barMinWidthPx = maxBarLabelChars >= 4 ? 26 : 16;

  const barLegend = useMemo(() => {
    const base = [
      { label: "Unsorted", colorClass: "bg-[#2e2e34]" },
      { label: "Active", colorClass: "bg-[#60a5fa]" },
      { label: "Comparing", colorClass: "bg-[#f59e0b]" },
      { label: algo === "merge-sort" ? "Write Buffer" : "Swap / Write", colorClass: "bg-[#e5484d]" },
      { label: "Sorted", colorClass: "bg-[#4cc38a]" },
    ];
    if (algo === "quick-sort" || algo === "heap-sort") {
      base.push({ label: algo === "quick-sort" ? "Pivot" : "Heap Root", colorClass: "bg-[#ededed]" });
    }
    return base;
  }, [algo]);

  return (
    <div className="space-y-4">
      <MorphingPillTabs
        layoutId="sort-algo-tabs"
        value={algo}
        onChange={(id) => onSelectTopic(id)}
        options={[
          { id: "selection-sort", label: "Selection Sort" },
          { id: "insertion-sort", label: "Insertion Sort" },
          { id: "quick-sort", label: "Quick Sort" },
          { id: "merge-sort", label: "Merge Sort" },
          { id: "heap-sort", label: "Heap Sort" },
        ]}
      />

      <VisualizerWorkspace
        step={pb.stepIdx}
        totalSteps={totalSteps}
        statusText={statusMsg}
        notice={inputNotice}
        badge={info.name}
        isPlaying={pb.playing}
        stage={
          isMergeTree ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] text-[#93939a]">
                <span className="font-mono">
                  {pb.stepIdx === 0
                    ? "Step 0 · Waiting to start (tree constructs dynamically)"
                    : `Nodes constructed: ${curMergeStep.visibleNodes.length} / ${mergeTreeData.nodes.length}`}
                </span>
                <button
                  type="button"
                  onClick={() => setMergeFitAll((v) => !v)}
                  className="rounded-md border border-[#ededed]/[0.1] bg-[#19191b] px-2 py-0.5 font-mono text-[11px] text-[#a1a1a6] transition-colors hover:border-[#ededed]/[0.2] hover:text-[#ededed] cursor-pointer md:hidden"
                >
                  {mergeFitAll ? "Zoom 1:1 (Pan)" : "Fit All"}
                </button>
              </div>
              <div ref={mergeScrollRef} className="overflow-x-auto pb-1">
                <svg
                  viewBox={`0 0 ${mergeSvgW} ${mergeSvgH}`}
                  className="mx-auto block w-full"
                  style={mergeFitAll ? undefined : { minWidth: `${Math.min(mergeSvgW, 680)}px` }}
                >
                  <defs>
                    <marker id="m-arr-slate" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                      <path d="M0,0 L0,6 L6,3 z" fill="#52525b" />
                    </marker>
                    <marker id="m-arr-amber" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                      <path d="M0,0 L0,6 L6,3 z" fill="#f59e0b" />
                    </marker>
                  </defs>

                  {pb.stepIdx === 0 && (
                    <g>
                      <rect
                        x={mergeSvgW / 2 - 124}
                        y={mergeSvgH / 2 - 14}
                        width={248}
                        height={36}
                        rx={8}
                        fill="none"
                        stroke="rgba(237,237,237,0.12)"
                        strokeDasharray="5 4"
                      />
                      <text
                        x={mergeSvgW / 2}
                        y={mergeSvgH / 2 + 4}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#85858b"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        Press Play or Step to build
                      </text>
                    </g>
                  )}

                  {visibleEdgeItems.map((e) => (
                    <line
                      key={e.key}
                      x1={e.x1}
                      y1={e.y1}
                      x2={e.x2}
                      y2={e.y2}
                      stroke={e.isActive ? "#f59e0b" : "rgba(237,237,237,0.2)"}
                      strokeWidth={e.isActive ? 2 : 1.3}
                      markerEnd={e.isActive ? "url(#m-arr-amber)" : "url(#m-arr-slate)"}
                    />
                  ))}

                  {visibleEdgeItems
                    .filter((e) => e.isActive)
                    .map((e) => (
                      <g key={`${e.key}-pill`}>
                        <rect
                          x={e.mx - 20}
                          y={e.my - 7}
                          width={40}
                          height={14}
                          rx={4}
                          fill="#0f0f10"
                          stroke="rgba(245,158,11,0.45)"
                          strokeWidth={1}
                        />
                        <text
                          x={e.mx}
                          y={e.my}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#fbbf24"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {e.edgeLabel}
                        </text>
                      </g>
                    ))}

                  {mergeTreeData.nodes.map((node) => {
                    if (!visibleNodeSet.has(node.id)) return null;
                    const vals = curMergeStep.nodeValues[node.id] ?? node.vals;
                    const state = curMergeStep.nodeStates[node.id] ?? "pending";
                    const activeSlot = curMergeStep.activeChildSlots[node.id];
                    const totalW = vals.length * cellW;
                    const x0 = node.x * mergeSvgW - totalW / 2;
                    const y0 = 30 + node.depth * rowGap - nodeH / 2;
                    const stroke =
                      state === "active"
                        ? "#f59e0b"
                        : state === "done"
                        ? "#4cc38a"
                        : state === "divided"
                        ? "rgba(96,165,250,0.5)"
                        : "rgba(237,237,237,0.22)";
                    const fill =
                      state === "active"
                        ? "#261c0b"
                        : state === "done"
                        ? "#11281d"
                        : state === "divided"
                        ? "#131b26"
                        : "#19191b";

                    return (
                      <g key={node.id}>
                        <rect
                          x={x0}
                          y={y0}
                          width={totalW}
                          height={nodeH}
                          rx={6}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={state === "pending" ? 1.3 : 1.8}
                        />
                        {vals.map((v, idx) => {
                          const isComparedSlot = activeSlot === idx;
                          return (
                            <g key={idx}>
                              {isComparedSlot && (
                                <rect
                                  x={x0 + idx * cellW + 1}
                                  y={y0 + 1}
                                  width={cellW - 2}
                                  height={nodeH - 2}
                                  rx={4}
                                  fill="rgba(245,158,11,0.3)"
                                />
                              )}
                              {idx > 0 && (
                                <line
                                  x1={x0 + idx * cellW}
                                  y1={y0}
                                  x2={x0 + idx * cellW}
                                  y2={y0 + nodeH}
                                  stroke={stroke}
                                  strokeOpacity={0.45}
                                />
                              )}
                              <text
                                x={x0 + idx * cellW + cellW / 2}
                                y={y0 + nodeH / 2}
                                textAnchor="middle"
                                dominantBaseline="central"
                                fill={isComparedSlot ? "#fde68a" : v === null ? "#93939a" : "#ededed"}
                                fontSize="12"
                                fontWeight={isComparedSlot ? "600" : "500"}
                                fontFamily="JetBrains Mono, monospace"
                              >
                                {v === null ? "·" : v}
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                </svg>
              </div>
              {!mergeFitAll && (
                <div className="text-center font-mono text-[11px] text-[#93939a] md:hidden">
                  Auto-centers active subarray · swipe or tap &ldquo;Fit All&rdquo;
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {algo === "heap-sort" &&
                (curBarStep.heapSize ?? 0) > 0 &&
                (() => {
                  const hs = curBarStep.heapSize ?? 0;
                  const maxLevel = Math.floor(Math.log2(hs));
                  const svgH = Math.max(120, 26 + maxLevel * 44 + 26);
                  return (
                    <div className="border-b border-[#ededed]/[0.07] pb-3">
                      <div className="mb-1 text-center font-mono text-xs text-[#93939a]">
                        Active {heapType === "max" ? "Max-Heap" : "Min-Heap"} tree (size {hs})
                      </div>
                      <svg viewBox={`0 0 640 ${svgH}`} className="mx-auto w-full max-w-xl">
                        {curBarStep.arr.slice(0, hs).map((_, i) => {
                          const level = Math.floor(Math.log2(i + 1));
                          const posInLevel = i - (Math.pow(2, level) - 1);
                          const countInLevel = Math.pow(2, level);
                          const x = ((posInLevel + 0.5) / countInLevel) * 640;
                          const y = 24 + level * 44;
                          const li = 2 * i + 1;
                          const ri = 2 * i + 2;

                          const childCoords = (ci: number) => {
                            const cl = Math.floor(Math.log2(ci + 1));
                            const cp = ci - (Math.pow(2, cl) - 1);
                            const cc = Math.pow(2, cl);
                            return { x: ((cp + 0.5) / cc) * 640, y: 24 + cl * 44 };
                          };

                          return (
                            <g key={`e-${i}`}>
                              {li < hs && (
                                <line
                                  x1={x}
                                  y1={y}
                                  x2={childCoords(li).x}
                                  y2={childCoords(li).y}
                                  stroke="rgba(237,237,237,0.18)"
                                  strokeWidth="1.5"
                                />
                              )}
                              {ri < hs && (
                                <line
                                  x1={x}
                                  y1={y}
                                  x2={childCoords(ri).x}
                                  y2={childCoords(ri).y}
                                  stroke="rgba(237,237,237,0.18)"
                                  strokeWidth="1.5"
                                />
                              )}
                            </g>
                          );
                        })}
                        {curBarStep.arr.slice(0, hs).map((val, i) => {
                          const level = Math.floor(Math.log2(i + 1));
                          const posInLevel = i - (Math.pow(2, level) - 1);
                          const countInLevel = Math.pow(2, level);
                          const x = ((posInLevel + 0.5) / countInLevel) * 640;
                          const y = 24 + level * 44;
                          const st = curBarStep.states[i];
                          const fill =
                            st === "swap"
                              ? "#3a191b"
                              : st === "comparing"
                              ? "#33240d"
                              : st === "pivot"
                              ? "#2c2c30"
                              : "#19191b";
                          const stroke =
                            st === "swap"
                              ? "#e5484d"
                              : st === "comparing"
                              ? "#f59e0b"
                              : st === "pivot"
                              ? "#ededed"
                              : "#48484f";
                          return (
                            <g key={`n-${i}`}>
                              <circle cx={x} cy={y} r={16} fill={fill} stroke={stroke} strokeWidth="1.8" />
                              <text
                                x={x}
                                y={y}
                                textAnchor="middle"
                                dominantBaseline="central"
                                fill="#ededed"
                                fontSize="11"
                                fontWeight="500"
                                fontFamily="JetBrains Mono, monospace"
                              >
                                {val}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  );
                })()}

              <div className="overflow-x-auto pb-1">
                <div className="flex h-[240px] min-w-full items-end justify-center gap-1 px-1 pt-7 pb-1 sm:gap-2.5 sm:px-2">
                  {curBarStep.arr.map((val, i) => {
                    const st = curBarStep.states[i] ?? "unsorted";
                    const hPx = Math.max(18, Math.round(((val + shift) / maxShifted) * 182));
                    return (
                      <div
                        key={i}
                        style={{ minWidth: `${barMinWidthPx}px` }}
                        className="flex h-full flex-1 max-w-16 flex-col items-center justify-end gap-1.5"
                      >
                        <span className="font-mono text-[11px] font-medium tabular-nums text-[#a1a1a6] sm:text-xs">
                          {val}
                        </span>
                        <div
                          style={{ height: `${hPx}px` }}
                          className={`w-full rounded-t-md transition-[height,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${barColors[st]}`}
                        />
                        <span className="font-mono text-[10px] tabular-nums text-[#93939a] sm:text-xs">
                          [{i}]
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {algo === "merge-sort" && curBarStep.mergeAux && (
                <div className="rounded-xl border border-[#ededed]/[0.08] bg-[#141415] p-3 font-mono text-xs">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[#93939a]">
                    <span>
                      Auxiliary Merge Buffer [{curBarStep.mergeAux.lo}..{curBarStep.mergeAux.hi}]
                    </span>
                    <span className="text-amber-400">O(n) temp space</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {curBarStep.mergeAux.buffer.map((val, idx) => (
                      <span
                        key={idx}
                        className={`inline-flex min-w-8 items-center justify-center rounded-md border px-2 py-1 tabular-nums ${
                          curBarStep.mergeAux?.committed
                            ? "border-[#4cc38a]/50 bg-[#4cc38a]/15 text-[#4cc38a]"
                            : val !== null
                            ? "border-amber-500/50 bg-amber-500/12 text-amber-200"
                            : "border-[#ededed]/[0.08] bg-[#19191b] text-[#93939a]"
                        }`}
                      >
                        {val === null ? "·" : val}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        }
        controls={
          <div className="space-y-4">
            <PlaybackDock
              isPlaying={pb.playing}
              onTogglePlay={pb.togglePlay}
              onReset={pb.reset}
              onStepBack={pb.stepBack}
              onStepForward={pb.stepForward}
              canStepBack={pb.canStepBack}
              canStepForward={pb.canStepForward}
              speed={pb.speed}
              onSpeedChange={pb.setSpeed}
              step={pb.stepIdx}
              totalSteps={pb.totalSteps}
              onSeek={(idx) => pb.jumpTo(idx, false)}
              legend={
                isMergeTree
                  ? [
                      { label: "Pending", colorClass: "bg-[#48484f]" },
                      { label: "Divided", colorClass: "bg-[#60a5fa]" },
                      { label: "Active", colorClass: "bg-[#f59e0b]" },
                      { label: "Sorted", colorClass: "bg-[#4cc38a]" },
                    ]
                  : barLegend
              }
            />
            <SyncedCodePanel
              filename={`${info.name.replace(/\s+/g, "")}.java`}
              cFilename={`${info.name.replace(/\s+/g, "").toLowerCase()}.c`}
              methodTag={isMergeTree ? "divide & merge" : "live trace"}
              code={info.javaCode}
              cCode={info.cCode}
              activeLine={
                isMergeTree
                  ? pb.stepIdx === 0
                    ? undefined
                    : pb.stepIdx >= totalSteps - 1
                    ? 2
                    : curMergeStep.msg.toLowerCase().includes("merge")
                    ? 6
                    : 3
                  : curBarStep.codeLine
              }
              variables={
                isMergeTree
                  ? {
                      phase:
                        pb.stepIdx === 0
                          ? "ready"
                          : pb.stepIdx >= totalSteps - 1
                          ? "sorted"
                          : curMergeStep.msg.toLowerCase().includes("merge")
                          ? "merge"
                          : "divide",
                      nodes: `${curMergeStep.visibleNodes.length}/${mergeTreeData.nodes.length}`,
                    }
                  : curBarStep.vars
              }
              callStack={isMergeTree ? undefined : curBarStep.callStack}
            />
          </div>
        }
        inspector={
          <>
            {algo === "quick-sort" && (
              <InspectorBlock
                highlight
                title="Choose Pivot Element"
                description="Quick Sort partitions around the selected pivot. Re-roll random pivots to compare partition trees."
              >
                <StudioSelect
                  value={pivotMode}
                  onChange={(e) => {
                    const next = e.target.value as "last" | "first" | "middle" | "random";
                    setPivotMode(next);
                    if (next === "random") setRandomSeed(Math.floor(Math.random() * 1e9) + 1);
                  }}
                >
                  <option value="last">Last element</option>
                  <option value="first">First element</option>
                  <option value="middle">Middle element</option>
                  <option value="random">Random element</option>
                </StudioSelect>
                {pivotMode === "random" && (
                  <StudioBtn
                    variant="secondary"
                    className="mt-2 w-full"
                    onClick={() => setRandomSeed(Math.floor(Math.random() * 1e9) + 1)}
                  >
                    Re-roll Random Pivots
                  </StudioBtn>
                )}
              </InspectorBlock>
            )}

            {algo === "merge-sort" && (
              <InspectorBlock highlight title="Merge Sort Visualization View">
                <div className="grid grid-cols-2 gap-1.5">
                  <StudioBtn
                    variant={mergeView === "tree" ? "primary" : "secondary"}
                    onClick={() => setMergeView("tree")}
                  >
                    Divide Tree
                  </StudioBtn>
                  <StudioBtn
                    variant={mergeView === "bars" ? "primary" : "secondary"}
                    onClick={() => setMergeView("bars")}
                  >
                    Bar Chart
                  </StudioBtn>
                </div>
              </InspectorBlock>
            )}

            {algo === "heap-sort" && (
              <InspectorBlock
                highlight
                title="Heap Type"
                description="Max-Heap sorts ascending; Min-Heap extracts minimums for descending order."
              >
                <div className="grid grid-cols-2 gap-1.5">
                  <StudioBtn
                    variant={heapType === "max" ? "primary" : "secondary"}
                    onClick={() => setHeapType("max")}
                  >
                    Max-Heap (Asc)
                  </StudioBtn>
                  <StudioBtn
                    variant={heapType === "min" ? "primary" : "secondary"}
                    onClick={() => setHeapType("min")}
                  >
                    Min-Heap (Desc)
                  </StudioBtn>
                </div>
              </InspectorBlock>
            )}

            <InspectorBlock
              highlight={algo === "selection-sort" || algo === "insertion-sort"}
              title="Array (comma separated, 2-12 values)"
            >
              <StudioTextarea
                rows={2}
                value={arrText}
                onChange={(e) => setArrText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    applyInput();
                  }
                }}
                placeholder="6, 3, 9, 1, 5, 4, 7, 2"
              />
              <div className="mt-2 flex gap-2">
                <StudioBtn variant="primary" className="flex-1" onClick={() => applyInput()}>
                  Apply
                </StudioBtn>
                <StudioBtn
                  variant="secondary"
                  className="flex-1"
                  onClick={() => {
                    const rand = Array.from({ length: 8 }, () => Math.floor(Math.random() * 18) + 1);
                    setArr(rand);
                    setArrText(rand.join(", "));
                    setInputNotice(undefined);
                  }}
                >
                  Random
                </StudioBtn>
              </div>
            </InspectorBlock>

            <InspectorBlock title="Presets">
              <PresetRow
                presets={[
                  { id: "def", label: "Default" },
                  { id: "near", label: "Nearly Sorted" },
                  { id: "rev", label: "Reversed" },
                  { id: "merge", label: algo === "merge-sort" ? "Merge Example" : "Classic (7)" },
                ]}
                onSelect={(id) => {
                  const map: Record<string, number[]> = {
                    def: [6, 3, 9, 1, 5, 4, 7, 2],
                    near: [1, 2, 4, 3, 5, 7, 6, 8],
                    rev: [9, 8, 7, 6, 5, 4, 3, 2],
                    merge: [38, 27, 43, 3, 9, 82, 10],
                  };
                  const chosen = map[id];
                  setArr(chosen);
                  setArrText(chosen.join(", "));
                  setInputNotice(undefined);
                }}
              />
            </InspectorBlock>

            <InspectorBlock title={`About ${info.name}`}>
              <p className="text-xs leading-relaxed text-[#a1a1a6]">{info.about}</p>
            </InspectorBlock>
          </>
        }
        footerNotes={
          <ConceptNotesGrid
            intuition={info.intuition}
            keyPoints={info.points}
            complexities={info.complexities}
            javaCode={info.javaCode}
            cCode={info.cCode}
          />
        }
      />
    </div>
  );
}
