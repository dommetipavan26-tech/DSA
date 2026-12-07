import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ANALYZABLE_TOPIC_IDS,
  GEMINI_FREE_MODEL_CHAIN,
  buildGeminiModelCandidates,
  createDefaultPrefill,
  extractGeminiErrorStatus,
  extractInteractionOutputText,
  getGeminiThinkingLevel,
  isTransientGeminiError,
  markGeminiModelBusy,
  markGeminiModelHealthy,
  parseGeminiJsonText,
  resetGeminiModelHealth,
  sanitizeAnalysisResponse,
  validateTopicPrefill,
} from "./analyzerSchema.ts";

describe("analyzerSchema", () => {
  it("covers all 29 syllabus topics with valid default prefills", () => {
    assert.equal(ANALYZABLE_TOPIC_IDS.length, 29);
    for (const id of ANALYZABLE_TOPIC_IDS) {
      const def = createDefaultPrefill(id);
      assert.equal(def.topicId, id);
      const check = validateTopicPrefill(def);
      assert.equal(check.valid, true, `Default prefill for ${id} should be valid: ${check.error}`);
    }
  });

  it("sanitizes sorting inputs and clamps out-of-range numbers", () => {
    const res = sanitizeAnalysisResponse({
      status: "supported",
      topicId: "quick-sort",
      confidence: "high",
      extractedQuestion: "Sort [38, 27, 43, 3, 9, 82, 10] using Quick Sort with first element pivot.",
      prefill: {
        valuesText: "38, 27, 43, 3, 9, 82, 10, 5000",
        pivotMode: "first",
      },
    });
    assert.equal(res.status, "supported");
    assert.equal(res.topicId, "quick-sort");
    assert.ok(res.prefill && res.prefill.topicId === "quick-sort");
    assert.equal(res.prefill.valuesText, "38, 27, 43, 3, 9, 82, 10");
    assert.equal(res.prefill.pivotMode, "first");
  });

  it("auto-sorts arrays for binary-search and preserves target", () => {
    const res = sanitizeAnalysisResponse({
      status: "supported",
      topicId: "binary-search",
      confidence: "medium",
      extractedQuestion: "Search 42 in [50, 10, 42, 7, 99]",
      prefill: {
        valuesText: "50, 10, 42, 7, 99",
        target: 42,
      },
    });
    assert.equal(res.status, "supported");
    assert.ok(res.prefill && res.prefill.topicId === "binary-search");
    assert.equal(res.prefill.valuesText, "7, 10, 42, 50, 99");
    assert.equal(res.prefill.target, 42);
  });

  it("normalizes directed graph edges and startVertex for dijkstra", () => {
    const res = sanitizeAnalysisResponse({
      status: "supported",
      topicId: "dijkstra",
      confidence: "high",
      extractedQuestion: "Shortest paths from node B",
      prefill: {
        directed: true,
        edgesText: "a->b:4, b->c:2, c->d:5",
        startVertex: "b",
      },
    });
    assert.equal(res.status, "supported");
    assert.ok(res.prefill && res.prefill.topicId === "dijkstra");
    assert.equal(res.prefill.directed, true);
    assert.equal(res.prefill.startVertex, "B");
    assert.equal(res.prefill.edgesText, "A->B:4, B->C:2, C->D:5");
  });

  it("forces undirected mode for MST and keeps Kruskal selection", () => {
    const res = sanitizeAnalysisResponse({
      status: "supported",
      topicId: "mst",
      confidence: "high",
      extractedQuestion: "Find MST using Kruskal's algorithm",
      prefill: {
        directed: true,
        edgesText: "A->B:3, B->C:1, A->C:4",
        mstAlgo: "kruskal",
      },
    });
    assert.ok(res.prefill && res.prefill.topicId === "mst");
    assert.equal(res.prefill.directed, false);
    assert.equal(res.prefill.mstAlgo, "kruskal");
  });

  it("normalizes hashing parameters including non-prime table sizes", () => {
    const res = sanitizeAnalysisResponse({
      status: "supported",
      topicId: "hashing",
      confidence: "high",
      extractedQuestion: "Insert 12, 22, 32 using linear probing mod 10",
      prefill: {
        hashMode: "linear",
        hashFn: "division",
        tableSize: 10,
        valuesText: "12, 22, 32, 22",
      },
    });
    assert.ok(res.prefill && res.prefill.topicId === "hashing");
    assert.equal(res.prefill.hashMode, "linear");
    assert.equal(res.prefill.tableSize, 10);
    assert.equal(res.prefill.valuesText, "12, 22, 32");
  });

  it("handles unsupported topics cleanly with Gemini hint", () => {
    const res = sanitizeAnalysisResponse({
      status: "unsupported",
      relatedTopicId: "recursion",
      confidence: "high",
      extractedQuestion: "Solve 0/1 Knapsack with DP table",
      hint: "Use 2D Dynamic Programming dp[i][w] = max(dp[i-1][w], val[i] + dp[i-1][w-wt[i]]).",
    });
    assert.equal(res.status, "unsupported");
    assert.equal(res.topicId, null);
    assert.equal(res.relatedTopicId, "recursion");
    assert.equal(res.prefill, null);
    assert.ok(res.hint.includes("Dynamic Programming"));
  });

  it("supports compact unified prefill fields (mode, format, nVal, matrixText)", () => {
    const hashRes = sanitizeAnalysisResponse({
      status: "supported",
      topicId: "hashing",
      confidence: "high",
      extractedQuestion: "Linear probing mod 10",
      hint: "",
      prefill: {
        mode: "linear",
        format: "division",
        nVal: 10,
        valuesText: "12, 22, 32",
      },
    });
    assert.ok(hashRes.prefill && hashRes.prefill.topicId === "hashing");
    assert.equal(hashRes.prefill.hashMode, "linear");
    assert.equal(hashRes.prefill.tableSize, 10);

    const floydRes = sanitizeAnalysisResponse({
      status: "supported",
      topicId: "floyd",
      confidence: "high",
      extractedQuestion: "Run Floyd-Warshall",
      hint: "",
      prefill: {
        matrixText: "0 3 INF\n8 0 2\n5 INF 0",
      },
    });
    assert.ok(floydRes.prefill && floydRes.prefill.topicId === "floyd");
    assert.equal(floydRes.prefill.size, 3);
    assert.deepEqual(floydRes.prefill.grid[0], ["0", "3", "INF"]);
  });

  it("falls back safely on malformed payloads", () => {
    const res = sanitizeAnalysisResponse(null);
    assert.equal(res.status, "unsupported");
    assert.equal(res.topicId, null);
    assert.equal(res.prefill, null);
    assert.ok(res.hint.length > 0);
  });

  it("builds deduplicated free-tier model fallback candidates and skips busy models", () => {
    resetGeminiModelHealth();
    try {
      assert.deepEqual(buildGeminiModelCandidates(undefined, 1_000), [...GEMINI_FREE_MODEL_CHAIN]);
      assert.deepEqual(buildGeminiModelCandidates("  gemini-4-hydrogen ", 1_000), [
        "gemini-4-hydrogen",
        "gemini-3.8-flash",
        "gemini-3.6-flash",
        "gemini-3.5-flash-lite",
      ]);

      // When primary fails and backup succeeds, backup is promoted and busy model moves to tail.
      markGeminiModelBusy("gemini-3.8-flash", 1_000);
      markGeminiModelHealthy("gemini-3.6-flash");
      assert.deepEqual(buildGeminiModelCandidates(undefined, 5_000), [
        "gemini-3.6-flash",
        "gemini-3.5-flash-lite",
        "gemini-4-hydrogen",
        "gemini-3.8-flash",
      ]);

      // After cooldown expires (> 90s), gemini-3.8-flash is ready again (after sticky healthy model).
      assert.deepEqual(buildGeminiModelCandidates(undefined, 100_000), [
        "gemini-3.6-flash",
        "gemini-3.8-flash",
        "gemini-3.5-flash-lite",
        "gemini-4-hydrogen",
      ]);
    } finally {
      resetGeminiModelHealth();
    }
  });

  it("picks fastest supported thinking level per model", () => {
    assert.equal(getGeminiThinkingLevel("gemini-3.5-flash-lite"), "minimal");
    assert.equal(getGeminiThinkingLevel("gemini-3.8-flash"), "low");
    assert.equal(getGeminiThinkingLevel("gemini-3.6-flash"), "low");
    assert.equal(getGeminiThinkingLevel("gemini-4-hydrogen"), "low");
  });

  it("distinguishes transient 503/429/timeout errors from fatal auth/400 errors", () => {
    assert.equal(
      isTransientGeminiError(
        503,
        "gemini-4-hydrogen is currently experiencing high demand, spikes in demand are usually temporary."
      ),
      true
    );
    assert.equal(isTransientGeminiError(429, "RESOURCE_EXHAUSTED"), true);
    assert.equal(isTransientGeminiError(504, "Request timed out"), true);
    assert.equal(isTransientGeminiError(undefined, "Model overloaded, try again later"), true);
    assert.equal(isTransientGeminiError(undefined, "The operation was aborted due to timeout"), true);
    assert.equal(isTransientGeminiError(401, "API key not valid"), false);
    assert.equal(isTransientGeminiError(400, "INVALID_ARGUMENT"), false);
    assert.equal(extractGeminiErrorStatus({ status: 503 }), 503);
    assert.equal(extractGeminiErrorStatus(new Error("boom")), undefined);
  });

  it("extracts text and parses fenced JSON from Interactions responses", () => {
    assert.equal(extractInteractionOutputText({ output_text: '{"status":"supported"}' }), '{"status":"supported"}');
    assert.equal(
      extractInteractionOutputText({
        steps: [{ type: "model_output", content: [{ type: "text", text: "```json\n{\"ok\":true}\n```" }] }],
      }),
      "```json\n{\"ok\":true}\n```"
    );
    assert.deepEqual(parseGeminiJsonText("```json\n{\"ok\":true}\n```"), { ok: true });
  });
});
