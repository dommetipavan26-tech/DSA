export type SortAlgoId =
  | "selection-sort"
  | "insertion-sort"
  | "quick-sort"
  | "merge-sort"
  | "heap-sort";

export type BarState = "unsorted" | "active" | "comparing" | "swap" | "sorted" | "pivot";

export interface MergeAuxState {
  lo: number;
  mid: number;
  hi: number;
  left: number[];
  right: number[];
  buffer: (number | null)[];
  i: number;
  j: number;
  committed?: boolean;
}

export interface SortStep {
  arr: number[];
  states: BarState[];
  heapSize?: number;
  mergeAux?: MergeAuxState;
  msg: string;
}

export interface MergeTreeNode {
  id: string;
  depth: number;
  vals: number[];
  kind: "divide" | "leaf" | "merge";
  x: number; // normalized 0..1
  parentIds: string[];
  edgeLabel: "divide" | "merge";
}

export type MergeNodeVisualState = "pending" | "divided" | "active" | "done";

export interface MergeTreeStep {
  nodeStates: Record<string, MergeNodeVisualState>;
  nodeValues: Record<string, (number | null)[]>;
  visibleNodes: string[];
  visibleEdges: string[];
  activeEdges: string[];
  activeChildSlots: Record<string, number>;
  msg: string;
}

export function buildMergeTreeData(input: number[]) {
  const arr = input.slice(0, 12);
  const nodes: MergeTreeNode[] = [];
  const steps: MergeTreeStep[] = [];
  const initValues: Record<string, (number | null)[]> = {};
  const initStates: Record<string, MergeNodeVisualState> = {};
  let uid = 0;

  const divideToMerge = new Map<string, string>();
  const divideChildren = new Map<string, [string, string]>();

  function buildPaired(
    lo: number,
    hi: number,
    depth: number,
    parentId?: string
  ): { leafOrMergedId: string; maxDepth: number; sortedSlice: number[] } {
    const id = `d-${uid++}`;
    const slice = arr.slice(lo, hi + 1);
    const center = (lo + hi + 1) / (2 * arr.length);
    const x = 0.04 + center * 0.92;
    initValues[id] = slice;
    initStates[id] = "pending";

    if (lo === hi) {
      nodes.push({
        id,
        depth,
        vals: slice,
        kind: "leaf",
        x,
        parentIds: parentId ? [parentId] : [],
        edgeLabel: "divide",
      });
      return { leafOrMergedId: id, maxDepth: depth, sortedSlice: slice };
    }

    nodes.push({
      id,
      depth,
      vals: slice,
      kind: "divide",
      x,
      parentIds: parentId ? [parentId] : [],
      edgeLabel: "divide",
    });

    const mid = Math.floor((lo + hi) / 2);
    const left = buildPaired(lo, mid, depth + 1, id);
    const right = buildPaired(mid + 1, hi, depth + 1, id);

    const mergeId = `m-${uid++}`;
    divideToMerge.set(id, mergeId);
    divideChildren.set(id, [left.leafOrMergedId, right.leafOrMergedId]);

    const merged: number[] = [];
    let i = 0;
    let j = 0;
    while (i < left.sortedSlice.length && j < right.sortedSlice.length) {
      if (left.sortedSlice[i] <= right.sortedSlice[j]) merged.push(left.sortedSlice[i++]);
      else merged.push(right.sortedSlice[j++]);
    }
    while (i < left.sortedSlice.length) merged.push(left.sortedSlice[i++]);
    while (j < right.sortedSlice.length) merged.push(right.sortedSlice[j++]);

    const mergeDepth = Math.max(left.maxDepth, right.maxDepth) + 1;
    initValues[mergeId] = slice.map(() => null);
    initStates[mergeId] = "pending";
    nodes.push({
      id: mergeId,
      depth: mergeDepth,
      vals: merged,
      kind: "merge",
      x,
      parentIds: [left.leafOrMergedId, right.leafOrMergedId],
      edgeLabel: "merge",
    });

    return { leafOrMergedId: mergeId, maxDepth: mergeDepth, sortedSlice: merged };
  }

  if (arr.length > 0) {
    buildPaired(0, arr.length - 1, 0);
  }

  const divideMax = Math.max(0, ...nodes.filter((n) => n.kind !== "merge").map((n) => n.depth));
  const levelMap: Record<string, number> = {};
  nodes.forEach((n) => {
    if (n.kind !== "merge") levelMap[n.id] = n.depth;
  });
  nodes
    .filter((n) => n.kind === "merge")
    .forEach((n) => {
      const pMax = Math.max(...n.parentIds.map((pid) => levelMap[pid] ?? divideMax));
      levelMap[n.id] = pMax + 1;
      n.depth = levelMap[n.id];
    });

  const curStates: Record<string, MergeNodeVisualState> = { ...initStates };
  const curValues = Object.fromEntries(Object.entries(initValues).map(([k, v]) => [k, [...v]]));
  const visibleNodeSet = new Set<string>(nodes[0] ? [nodes[0].id] : []);
  const visibleEdgeSet = new Set<string>();
  const snapValues = () =>
    Object.fromEntries(Object.entries(curValues).map(([k, v]) => [k, [...v]]));

  steps.push({
    nodeStates: { ...curStates },
    nodeValues: snapValues(),
    visibleNodes: Array.from(visibleNodeSet),
    visibleEdges: [],
    activeEdges: [],
    activeChildSlots: {},
    msg: `Initial array (${arr.length} values) ready. Press Play or Step to begin dividing and merging.`,
  });

  function animateNode(divideNode: MergeTreeNode | undefined) {
    if (!divideNode) return;
    visibleNodeSet.add(divideNode.id);

    if (divideNode.kind === "leaf") {
      curStates[divideNode.id] = "active";
      steps.push({
        nodeStates: { ...curStates },
        nodeValues: snapValues(),
        visibleNodes: Array.from(visibleNodeSet),
        visibleEdges: Array.from(visibleEdgeSet),
        activeEdges: [],
        activeChildSlots: {},
        msg: `Base case [${divideNode.vals[0]}] — single element is sorted.`,
      });
      curStates[divideNode.id] = "done";
      return;
    }

    const directChildren = nodes.filter(
      (n) => n.kind !== "merge" && n.parentIds.includes(divideNode.id)
    );
    const divideEdgeKeys = directChildren.map((c) => `${divideNode.id}->${c.id}`);
    directChildren.forEach((c) => visibleNodeSet.add(c.id));
    divideEdgeKeys.forEach((ek) => visibleEdgeSet.add(ek));

    curStates[divideNode.id] = "active";
    directChildren.forEach((c) => {
      curStates[c.id] = "active";
    });
    steps.push({
      nodeStates: { ...curStates },
      nodeValues: snapValues(),
      visibleNodes: Array.from(visibleNodeSet),
      visibleEdges: Array.from(visibleEdgeSet),
      activeEdges: divideEdgeKeys,
      activeChildSlots: {},
      msg: `Divide [${divideNode.vals.join(", ")}] into ${directChildren
        .map((c) => `[${c.vals.join(", ")}]`)
        .join(" and ")}.`,
    });

    curStates[divideNode.id] = "divided";
    directChildren.forEach((c) => {
      if (curStates[c.id] === "active") curStates[c.id] = "pending";
    });

    directChildren.forEach((c) => animateNode(c));

    const mergeId = divideToMerge.get(divideNode.id);
    const mergeNode = mergeId ? nodes.find((n) => n.id === mergeId) : undefined;
    const pairIds = divideChildren.get(divideNode.id);
    if (mergeNode && pairIds) {
      const [leftSourceId, rightSourceId] = pairIds;
      const leftNode = nodes.find((n) => n.id === leftSourceId);
      const rightNode = nodes.find((n) => n.id === rightSourceId);
      const leftVals = leftNode?.vals ?? [];
      const rightVals = rightNode?.vals ?? [];
      const mergeEdgeKeys = [`${leftSourceId}->${mergeNode.id}`, `${rightSourceId}->${mergeNode.id}`];

      visibleNodeSet.add(mergeNode.id);
      mergeEdgeKeys.forEach((ek) => visibleEdgeSet.add(ek));

      curStates[mergeNode.id] = "active";
      curValues[mergeNode.id] = mergeNode.vals.map(() => null);

      let i = 0;
      let j = 0;
      let k = 0;
      while (i < leftVals.length && j < rightVals.length) {
        const takeLeft = leftVals[i] <= rightVals[j];
        const chosen = takeLeft ? leftVals[i] : rightVals[j];
        curValues[mergeNode.id][k] = chosen;
        steps.push({
          nodeStates: { ...curStates },
          nodeValues: snapValues(),
          visibleNodes: Array.from(visibleNodeSet),
          visibleEdges: Array.from(visibleEdgeSet),
          activeEdges: mergeEdgeKeys,
          activeChildSlots: { [leftSourceId]: i, [rightSourceId]: j },
          msg: `Merge: compare ${leftVals[i]} & ${rightVals[j]} -> place ${chosen} at slot ${k}.`,
        });
        if (takeLeft) i++;
        else j++;
        k++;
      }
      while (i < leftVals.length) {
        curValues[mergeNode.id][k] = leftVals[i];
        steps.push({
          nodeStates: { ...curStates },
          nodeValues: snapValues(),
          visibleNodes: Array.from(visibleNodeSet),
          visibleEdges: Array.from(visibleEdgeSet),
          activeEdges: [`${leftSourceId}->${mergeNode.id}`],
          activeChildSlots: { [leftSourceId]: i },
          msg: `Merge: copy remaining ${leftVals[i]} from left into slot ${k}.`,
        });
        i++;
        k++;
      }
      while (j < rightVals.length) {
        curValues[mergeNode.id][k] = rightVals[j];
        steps.push({
          nodeStates: { ...curStates },
          nodeValues: snapValues(),
          visibleNodes: Array.from(visibleNodeSet),
          visibleEdges: Array.from(visibleEdgeSet),
          activeEdges: [`${rightSourceId}->${mergeNode.id}`],
          activeChildSlots: { [rightSourceId]: j },
          msg: `Merge: copy remaining ${rightVals[j]} from right into slot ${k}.`,
        });
        j++;
        k++;
      }

      curStates[mergeNode.id] = "done";
      curStates[divideNode.id] = "done";
      steps.push({
        nodeStates: { ...curStates },
        nodeValues: snapValues(),
        visibleNodes: Array.from(visibleNodeSet),
        visibleEdges: Array.from(visibleEdgeSet),
        activeEdges: [],
        activeChildSlots: {},
        msg: `Merged sorted subarray [${mergeNode.vals.join(", ")}].`,
      });
    }
  }

  animateNode(nodes[0]);
  return { nodes, steps };
}

export function computeMergeTreeLayout(arr: number[]) {
  const maxLabelChars = Math.max(2, ...arr.map((v) => String(v).length));
  const cellW = Math.max(32, Math.round(maxLabelChars * 8.5 + 12));
  const leafPitch = cellW + 28;
  const svgWidth = Math.max(760, arr.length * leafPitch + 72);
  const rowGap = 72;
  const nodeH = 30;
  return { cellW, svgWidth, rowGap, nodeH };
}

export function generateSortSteps(
  input: number[],
  algo: SortAlgoId,
  pivotMode: "last" | "first" | "middle" | "random",
  heapType: "max" | "min",
  randomSeed: number
): SortStep[] {
  const a = [...input];
  const n = a.length;
  const steps: SortStep[] = [
    {
      arr: [...a],
      states: a.map(() => "unsorted"),
      heapSize: n,
      msg: "Initial array. Press Play or Step to start.",
    },
  ];

  // Seeded PRNG for genuine but deterministic-within-run random pivot selection
  let prng = (randomSeed >>> 0) || 1337;
  const nextRand = () => {
    prng = (prng * 1664525 + 1013904223) >>> 0;
    return prng;
  };

  if (algo === "selection-sort") {
    for (let i = 0; i < n; i++) {
      let minIdx = i;
      for (let j = i + 1; j < n; j++) {
        steps.push({
          arr: [...a],
          states: a.map((_, k) =>
            k < i ? "sorted" : k === minIdx ? "active" : k === j ? "comparing" : "unsorted"
          ),
          msg: `Pass ${i + 1}: compare arr[${j}]=${a[j]} with current min arr[${minIdx}]=${a[minIdx]}.`,
        });
        if (a[j] < a[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [a[i], a[minIdx]] = [a[minIdx], a[i]];
        steps.push({
          arr: [...a],
          states: a.map((_, k) => (k < i ? "sorted" : k === i || k === minIdx ? "swap" : "unsorted")),
          msg: `Swap minimum ${a[i]} into sorted position ${i}.`,
        });
      }
      steps.push({
        arr: [...a],
        states: a.map((_, k) => (k <= i ? "sorted" : "unsorted")),
        msg: `Position ${i} locked with value ${a[i]}.`,
      });
    }
  } else if (algo === "insertion-sort") {
    for (let i = 1; i < n; i++) {
      const key = a[i];
      let j = i - 1;
      steps.push({
        arr: [...a],
        states: a.map((_, k) => (k < i ? "sorted" : k === i ? "active" : "unsorted")),
        msg: `Pick key = ${key} at index ${i} to insert into sorted prefix [0..${i - 1}].`,
      });
      while (j >= 0 && a[j] > key) {
        steps.push({
          arr: [...a],
          states: a.map((_, k) =>
            k === j || k === j + 1 ? "comparing" : k <= i ? "sorted" : "unsorted"
          ),
          msg: `${a[j]} > ${key} — swap ${key} left past ${a[j]} (index ${j + 1} -> ${j}).`,
        });
        a[j + 1] = a[j];
        a[j] = key;
        steps.push({
          arr: [...a],
          states: a.map((_, k) => (k === j ? "swap" : k <= i ? "sorted" : "unsorted")),
          msg: `Shifted ${a[j + 1]} right; key ${key} is now at index ${j}.`,
        });
        j--;
      }
      steps.push({
        arr: [...a],
        states: a.map((_, k) => (k <= i ? "sorted" : "unsorted")),
        msg: `Key ${key} settled at index ${j + 1}; prefix [0..${i}] is sorted.`,
      });
    }
    steps.push({
      arr: [...a],
      states: a.map(() => "sorted"),
      msg: "Insertion Sort complete!",
    });
  } else if (algo === "quick-sort") {
    const sortedSet = new Set<number>();
    function qs(lo: number, hi: number) {
      if (lo > hi) return;
      if (lo === hi) {
        sortedSet.add(lo);
        return;
      }
      const pIdx =
        pivotMode === "first"
          ? lo
          : pivotMode === "middle"
          ? Math.floor((lo + hi) / 2)
          : pivotMode === "random"
          ? lo + (nextRand() % (hi - lo + 1))
          : hi;
      if (pIdx !== hi) {
        [a[pIdx], a[hi]] = [a[hi], a[pIdx]];
        steps.push({
          arr: [...a],
          states: a.map((_, k) =>
            sortedSet.has(k) ? "sorted" : k === hi ? "pivot" : k === pIdx ? "swap" : "unsorted"
          ),
          msg: `Move chosen ${pivotMode} pivot (${a[hi]} from [${pIdx}]) to end [${hi}] of [${lo}..${hi}].`,
        });
      }
      const pivot = a[hi];
      let i = lo - 1;
      steps.push({
        arr: [...a],
        states: a.map((_, k) =>
          sortedSet.has(k)
            ? "sorted"
            : k === hi
            ? "pivot"
            : k >= lo && k < hi
            ? "active"
            : "unsorted"
        ),
        msg: `Partition [${lo}..${hi}] around pivot = ${pivot}.`,
      });
      for (let j = lo; j < hi; j++) {
        steps.push({
          arr: [...a],
          states: a.map((_, k) =>
            sortedSet.has(k) ? "sorted" : k === hi ? "pivot" : k === j ? "comparing" : "unsorted"
          ),
          msg: `Compare arr[${j}]=${a[j]} with pivot ${pivot}.`,
        });
        if (a[j] <= pivot) {
          i++;
          if (i !== j) {
            [a[i], a[j]] = [a[j], a[i]];
            steps.push({
              arr: [...a],
              states: a.map((_, k) =>
                sortedSet.has(k)
                  ? "sorted"
                  : k === hi
                  ? "pivot"
                  : k === i || k === j
                  ? "swap"
                  : "unsorted"
              ),
              msg: `${a[i]} <= ${pivot}: swap index ${i} and ${j}.`,
            });
          }
        }
      }
      [a[i + 1], a[hi]] = [a[hi], a[i + 1]];
      sortedSet.add(i + 1);
      steps.push({
        arr: [...a],
        states: a.map((_, k) => (sortedSet.has(k) ? "sorted" : "unsorted")),
        msg: `Pivot ${pivot} settled at final index ${i + 1}.`,
      });
      qs(lo, i);
      qs(i + 2, hi);
    }
    qs(0, n - 1);
    steps.push({
      arr: [...a],
      states: a.map(() => "sorted"),
      msg: "Quick Sort complete!",
    });
  } else if (algo === "merge-sort") {
    function ms(lo: number, hi: number) {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      steps.push({
        arr: [...a],
        states: a.map((_, k) => (k >= lo && k <= hi ? "active" : "unsorted")),
        msg: `Divide range [${lo}..${hi}] at mid=${mid}.`,
      });
      ms(lo, mid);
      ms(mid + 1, hi);

      const left = a.slice(lo, mid + 1);
      const right = a.slice(mid + 1, hi + 1);
      const buffer: (number | null)[] = Array(hi - lo + 1).fill(null);
      let i = 0;
      let j = 0;
      let bufIdx = 0;

      while (i < left.length && j < right.length) {
        const leftBarIdx = lo + i;
        const rightBarIdx = mid + 1 + j;
        const takeLeft = left[i] <= right[j];
        const chosen = takeLeft ? left[i] : right[j];
        buffer[bufIdx] = chosen;
        steps.push({
          arr: [...a],
          states: a.map((_, x) =>
            x === leftBarIdx || x === rightBarIdx
              ? "comparing"
              : x >= lo && x <= hi
              ? "active"
              : "unsorted"
          ),
          mergeAux: {
            lo,
            mid,
            hi,
            left,
            right,
            buffer: [...buffer],
            i,
            j,
          },
          msg: `Compare ${left[i]} and ${right[j]} -> buffer[${bufIdx}] = ${chosen}.`,
        });
        if (takeLeft) i++;
        else j++;
        bufIdx++;
      }

      while (i < left.length) {
        const leftBarIdx = lo + i;
        buffer[bufIdx] = left[i];
        steps.push({
          arr: [...a],
          states: a.map((_, x) =>
            x === leftBarIdx ? "comparing" : x >= lo && x <= hi ? "active" : "unsorted"
          ),
          mergeAux: {
            lo,
            mid,
            hi,
            left,
            right,
            buffer: [...buffer],
            i,
            j,
          },
          msg: `Copy remaining ${left[i]} from left into buffer[${bufIdx}].`,
        });
        i++;
        bufIdx++;
      }

      while (j < right.length) {
        const rightBarIdx = mid + 1 + j;
        buffer[bufIdx] = right[j];
        steps.push({
          arr: [...a],
          states: a.map((_, x) =>
            x === rightBarIdx ? "comparing" : x >= lo && x <= hi ? "active" : "unsorted"
          ),
          mergeAux: {
            lo,
            mid,
            hi,
            left,
            right,
            buffer: [...buffer],
            i,
            j,
          },
          msg: `Copy remaining ${right[j]} from right into buffer[${bufIdx}].`,
        });
        j++;
        bufIdx++;
      }

      const sortedSlice = buffer.map((v) => v ?? 0);
      for (let t = 0; t < sortedSlice.length; t++) {
        a[lo + t] = sortedSlice[t];
      }
      steps.push({
        arr: [...a],
        states: a.map((_, x) => (x >= lo && x <= hi ? "swap" : "unsorted")),
        mergeAux: {
          lo,
          mid,
          hi,
          left,
          right,
          buffer: [...sortedSlice],
          i: left.length,
          j: right.length,
          committed: true,
        },
        msg: `Write sorted buffer [${sortedSlice.join(", ")}] back to [${lo}..${hi}].`,
      });
    }
    ms(0, n - 1);
    steps.push({ arr: [...a], states: a.map(() => "sorted"), msg: "Merge Sort complete!" });
  } else if (algo === "heap-sort") {
    const isBetter = (x: number, y: number) => (heapType === "max" ? x > y : x < y);
    const heapLabel = heapType === "max" ? "Max-Heap" : "Min-Heap";

    function heapify(size: number, i: number) {
      let best = i;
      const l = 2 * i + 1;
      const r = 2 * i + 2;
      steps.push({
        arr: [...a],
        heapSize: size,
        states: a.map((_, k) =>
          k >= size ? "sorted" : k === i || k === l || k === r ? "comparing" : "unsorted"
        ),
        msg: `Heapify at index ${i} (${a[i]}) within ${heapLabel} size ${size}.`,
      });
      if (l < size && isBetter(a[l], a[best])) best = l;
      if (r < size && isBetter(a[r], a[best])) best = r;
      if (best !== i) {
        [a[i], a[best]] = [a[best], a[i]];
        steps.push({
          arr: [...a],
          heapSize: size,
          states: a.map((_, k) =>
            k >= size ? "sorted" : k === i || k === best ? "swap" : "unsorted"
          ),
          msg: `Swap parent arr[${i}] and child arr[${best}] to restore ${heapLabel} property.`,
        });
        heapify(size, best);
      }
    }

    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) heapify(n, i);
    steps.push({
      arr: [...a],
      heapSize: n,
      states: a.map((_, k) => (k === 0 ? "pivot" : "active")),
      msg: `${heapLabel} built! Root = ${a[0]} (${heapType === "max" ? "largest" : "smallest"}).`,
    });

    for (let end = n - 1; end > 0; end--) {
      [a[0], a[end]] = [a[end], a[0]];
      steps.push({
        arr: [...a],
        heapSize: end,
        states: a.map((_, k) => (k >= end ? "sorted" : k === 0 ? "swap" : "unsorted")),
        msg: `Extract root ${a[end]} -> place at index ${end} (${heapType === "max" ? "ascending" : "descending"} order).`,
      });
      heapify(end, 0);
    }
    steps.push({
      arr: [...a],
      heapSize: 0,
      states: a.map(() => "sorted"),
      msg: `Heap Sort (${heapLabel}) complete!`,
    });
  }

  return steps;
}
