import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildMergeTreeData,
  computeMergeTreeLayout,
  generateSortSteps,
} from "./sorting.ts";
import { buildSeparateChaining, computeHash } from "./hashing.ts";
import {
  avlBF,
  buildAVLSequence,
  buildLevelOrderTree,
  cloneAVL,
  deleteRawNoBalance,
  insertRawNoBalance,
  rebalanceWithSteps,
} from "./trees.ts";
import {
  buildPostfixEvalSteps,
  evaluateExprTree,
  infixToPostfixChecked,
  buildExprTreeFromPostfix,
  parseEdgeListTextChecked,
  parsePriorityBatchChecked,
} from "../parsers.ts";

describe("Merge Sort invariants and layout", () => {
  it("preserves exact input multiset at every Bar Chart step (no vanished/duplicate values)", () => {
    const input = [38, 27, 43, 3, 9, 82, 10];
    const expectedMultiset = [...input].sort((a, b) => a - b);
    const steps = generateSortSteps(input, "merge-sort", "last", "max", 42);
    assert.ok(steps.length > 5);
    for (const step of steps) {
      assert.deepEqual([...step.arr].sort((a, b) => a - b), expectedMultiset);
    }
    assert.deepEqual(steps[steps.length - 1].arr, expectedMultiset);
  });

  it("starts with only the root array (blank below) and constructs progressively with zero overlaps", () => {
    const arr = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
    const { nodes, steps } = buildMergeTreeData(arr);
    const { cellW, svgWidth } = computeMergeTreeLayout(arr);
    assert.ok(svgWidth >= 760, `Expected spacious SVG width >= 760, got ${svgWidth}`);

    // Step 0: only root array visible, no edges or pre-divided nodes
    assert.equal(steps[0].visibleNodes.length, 1);
    assert.equal(steps[0].visibleEdges.length, 0);

    // Step 1: divide reveals two children and two divide edges
    assert.equal(steps[1].visibleNodes.length, 3);
    assert.equal(steps[1].visibleEdges.length, 2);

    const byDepth = new Map<number, typeof nodes>();
    for (const n of nodes) {
      if (!byDepth.has(n.depth)) byDepth.set(n.depth, []);
      byDepth.get(n.depth)!.push(n);
    }
    for (const list of byDepth.values()) {
      list.sort((a, b) => a.x - b.x);
      for (let i = 1; i < list.length; i++) {
        const prevRight = list[i - 1].x * svgWidth + (list[i - 1].vals.length * cellW) / 2;
        const curLeft = list[i].x * svgWidth - (list[i].vals.length * cellW) / 2;
        assert.ok(prevRight <= curLeft, `Nodes overlap: ${list[i - 1].id} vs ${list[i].id}`);
      }
    }

    const last = steps[steps.length - 1];
    assert.equal(last.visibleNodes.length, nodes.length);
    assert.ok(nodes.every((n) => last.nodeStates[n.id] === "done"));
  });

  it("expands Divide Tree cell width for 4-char negatives and decimals", () => {
    const negLayout = computeMergeTreeLayout([-999, -500, 100, 999]);
    const decLayout = computeMergeTreeLayout([1.234, 5.678, 0.123, 9.876]);
    assert.ok(negLayout.cellW >= 46);
    assert.ok(decLayout.cellW >= 54);
  });
});

describe("Hashing safety against float and huge keys", () => {
  it("always produces integer indices in [0, size - 1] even for floats and huge keys", () => {
    for (const fn of ["division", "midsquare", "multiplication"] as const) {
      for (const key of [12.34, -45.67, 100000000000, 99999999999, 0, -999999]) {
        const idx = computeHash(key, 7, fn);
        assert.ok(Number.isInteger(idx) && idx >= 0 && idx < 7, `Invalid index ${idx} for ${fn}(${key})`);
      }
    }
    const res = buildSeparateChaining([12.34, 100000000000, 23], 7, "midsquare");
    assert.equal(res.buckets.flat().length, 3);
  });
});

describe("Queue level-order tree and AVL validity", () => {
  it("parses LeetCode-style level-order trees without dropping nodes after null", () => {
    const root = buildLevelOrderTree(["1", null, "3", "4", "5", "6", "7"]);
    assert.equal(root?.label, "1");
    assert.equal(root?.left, null);
    assert.equal(root?.right?.label, "3");
    assert.equal(root?.right?.left?.label, "4");
    assert.equal(root?.right?.right?.label, "5");
    assert.equal(root?.right?.left?.left?.label, "6");
    assert.equal(root?.right?.left?.right?.label, "7");
  });

  it("maintains AVL balance factor invariants across insertions and deletions", () => {
    let root = null;
    for (const v of [10, 20, 30, 40, 50, 25, 5, 15]) {
      const raw = insertRawNoBalance(cloneAVL(root), v);
      root = rebalanceWithSteps(raw, `Ins ${v}`).finalRoot;
      assert.ok(Math.abs(avlBF(root)) <= 1);
    }
    for (const v of [30, 20, 10]) {
      const raw = deleteRawNoBalance(cloneAVL(root), v);
      root = rebalanceWithSteps(raw, `Del ${v}`).finalRoot;
      assert.ok(Math.abs(avlBF(root)) <= 1);
    }
    const seq = buildAVLSequence([10, 20, 30]);
    assert.ok(seq.some((s) => s.msg.includes("RR case")));
  });
});

describe("Parser validation hardening", () => {
  it("rejects malformed infix expressions such as prefix/postfix strings", () => {
    assert.ok(infixToPostfixChecked("3 4 * + 5").error);
    assert.ok(infixToPostfixChecked("+ 3 4").error);
    assert.ok(infixToPostfixChecked("(3 + 4) (5 + 6)").error);
    assert.ok(infixToPostfixChecked("-5 + 3").error);
    const valid = infixToPostfixChecked("(5 + 3) * 2");
    assert.equal(valid.error, undefined);
    const tree = buildExprTreeFromPostfix(valid.tokens);
    assert.equal(evaluateExprTree(tree).value, 16);
  });

  it("catches numeric overflow in expression trees and postfix evaluator", () => {
    const overInfix = buildExprTreeFromPostfix(infixToPostfixChecked("2 ^ 10000").tokens);
    assert.match(evaluateExprTree(overInfix).error ?? "", /overflow/i);

    const overPostfix = buildPostfixEvalSteps("10 1000 ^ 0 *");
    assert.equal(overPostfix[overPostfix.length - 1].isError, true);
  });

  it("reports defaulted priorities, invalid edge tokens, and decimal edge weights", () => {
    const pri = parsePriorityBatchChecked("TaskA:0, TaskB:abc, TaskC");
    assert.equal(pri.defaultedCount, 1);
    assert.equal(pri.items[0].pri, 0);
    assert.equal(pri.items[1].pri, 1);

    const g = parseEdgeListTextChecked("A-B:2.5, A->, C-C:1, B-D:0", false);
    assert.ok(g.graph);
    assert.equal(g.invalidTokens.length, 1);
    assert.equal(g.selfLoops, 1);
    assert.equal(g.graph.edges[0].w, 2.5);
    assert.equal(g.graph.edges[1].w, 0);
  });
});
