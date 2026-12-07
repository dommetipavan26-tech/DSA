import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { TOPICS } from "../data/syllabus";
import {
  createDefaultPrefill,
  sanitizeAnalysisResponse,
  validateTopicPrefill,
  type AnalyzableTopicId,
  type AnalyzeResponse,
  type TopicPrefill,
} from "../lib/analyzerSchema";
import { prepareQuestionImage, type PreparedImage } from "../lib/imagePrep";
import { StudioBtn, StudioInput, StudioSelect, StudioTextarea } from "./ui/input-helpers";

interface QuestionAnalyzerModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchTopic: (prefill: TopicPrefill) => void;
  onOpenTopicDefault: (topicId: AnalyzableTopicId) => void;
}

const TOPIC_BY_ID = new Map(TOPICS.map((t) => [t.id, t]));

function adaptPrefillToTopic(current: TopicPrefill, nextId: AnalyzableTopicId): TopicPrefill {
  if (current.topicId === nextId) return current;
  const base = createDefaultPrefill(nextId);

  if (
    "valuesText" in current &&
    "valuesText" in base &&
    current.topicId !== "hashing" &&
    nextId !== "hashing"
  ) {
    return { ...base, valuesText: current.valuesText } as TopicPrefill;
  }

  if (
    (current.topicId === "graph-basics" ||
      current.topicId === "bfs" ||
      current.topicId === "dfs" ||
      current.topicId === "mst" ||
      current.topicId === "dijkstra") &&
    (base.topicId === "graph-basics" ||
      base.topicId === "bfs" ||
      base.topicId === "dfs" ||
      base.topicId === "mst" ||
      base.topicId === "dijkstra")
  ) {
    return {
      ...base,
      directed: base.topicId === "mst" ? false : current.directed,
      edgesText: current.edgesText,
      startVertex: current.startVertex,
      mstAlgo: current.mstAlgo,
    };
  }

  return base;
}

function PrefillEditor({
  prefill,
  onChange,
}: {
  prefill: TopicPrefill;
  onChange: (next: TopicPrefill) => void;
}) {
  switch (prefill.topicId) {
    case "asymptotic":
      return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">Input size (n, 2–64)</label>
            <StudioInput
              type="number"
              min={2}
              max={64}
              value={prefill.nVal}
              onChange={(e) =>
                onChange({ ...prefill, nVal: Number(e.target.value) || 2 })
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">Bound notation</label>
            <StudioSelect
              value={prefill.notation}
              onChange={(e) =>
                onChange({
                  ...prefill,
                  notation: e.target.value as typeof prefill.notation,
                })
              }
            >
              <option value="bigO">Big-O (Upper bound)</option>
              <option value="omega">Omega (Lower bound)</option>
              <option value="theta">Theta (Tight bound)</option>
              <option value="littleO">little-o (Strict upper)</option>
            </StudioSelect>
          </div>
        </div>
      );

    case "recursion":
      return (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">Recursion mode</label>
            <StudioSelect
              value={prefill.recursionMode}
              onChange={(e) =>
                onChange({
                  ...prefill,
                  recursionMode: e.target.value as "factorial" | "transpose",
                })
              }
            >
              <option value="factorial">Factorial (Call Stack vs Iterative)</option>
              <option value="transpose">2D Matrix Transpose</option>
            </StudioSelect>
          </div>
          {prefill.recursionMode === "factorial" ? (
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">n (0–8)</label>
              <StudioInput
                type="number"
                min={0}
                max={8}
                value={prefill.factN}
                onChange={(e) =>
                  onChange({ ...prefill, factN: Number(e.target.value) || 0 })
                }
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">Matrix rows (space-separated)</label>
              <StudioTextarea
                rows={3}
                value={prefill.matrixText}
                onChange={(e) => onChange({ ...prefill, matrixText: e.target.value })}
              />
            </div>
          )}
        </div>
      );

    case "list":
    case "singly":
    case "doubly":
    case "circular":
    case "queue":
    case "deque":
      return (
        <div>
          <label className="mb-1 block text-xs text-[#a1a1a6]">
            Elements (comma-separated, max 12)
          </label>
          <StudioInput
            value={prefill.valuesText}
            onChange={(e) => onChange({ ...prefill, valuesText: e.target.value })}
          />
        </div>
      );

    case "stack":
      return (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">Stack view</label>
            <StudioSelect
              value={prefill.stackTab}
              onChange={(e) =>
                onChange({ ...prefill, stackTab: e.target.value as "ops" | "postfix" })
              }
            >
              <option value="ops">Stack Push / Pop Values</option>
              <option value="postfix">Postfix Expression Evaluator</option>
            </StudioSelect>
          </div>
          {prefill.stackTab === "postfix" ? (
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">
                Space-separated postfix expression
              </label>
              <StudioInput
                value={prefill.exprText}
                onChange={(e) => onChange({ ...prefill, exprText: e.target.value })}
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">
                Stack values bottom-to-top (comma-separated)
              </label>
              <StudioInput
                value={prefill.valuesText}
                onChange={(e) => onChange({ ...prefill, valuesText: e.target.value })}
              />
            </div>
          )}
        </div>
      );

    case "pqueue":
      return (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">Heap order</label>
            <StudioSelect
              value={prefill.pqMode}
              onChange={(e) =>
                onChange({ ...prefill, pqMode: e.target.value as "min" | "max" })
              }
            >
              <option value="min">Min-Priority (smaller number first)</option>
              <option value="max">Max-Priority (larger number first)</option>
            </StudioSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">
              Items (Label:Priority, comma-separated)
            </label>
            <StudioInput
              value={prefill.pqBulk}
              onChange={(e) => onChange({ ...prefill, pqBulk: e.target.value })}
            />
          </div>
        </div>
      );

    case "tree-basics":
      return (
        <div>
          <label className="mb-1 block text-xs text-[#a1a1a6]">
            Level-order nodes (use &ldquo;null&rdquo; for gaps, max 15)
          </label>
          <StudioInput
            value={prefill.levelOrderText}
            onChange={(e) => onChange({ ...prefill, levelOrderText: e.target.value })}
          />
        </div>
      );

    case "binary-tree":
      return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-[#a1a1a6]">
              BST keys (insertion order, max 15)
            </label>
            <StudioInput
              value={prefill.valuesText}
              onChange={(e) => onChange({ ...prefill, valuesText: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">Traversal</label>
            <StudioSelect
              value={prefill.traversalMode}
              onChange={(e) =>
                onChange({
                  ...prefill,
                  traversalMode: e.target.value as typeof prefill.traversalMode,
                })
              }
            >
              <option value="inorder">In-order</option>
              <option value="preorder">Pre-order</option>
              <option value="postorder">Post-order</option>
            </StudioSelect>
          </div>
        </div>
      );

    case "avl":
      return (
        <div>
          <label className="mb-1 block text-xs text-[#a1a1a6]">
            AVL insertion keys in order (comma-separated, max 15)
          </label>
          <StudioInput
            value={prefill.valuesText}
            onChange={(e) => onChange({ ...prefill, valuesText: e.target.value })}
          />
        </div>
      );

    case "expression-tree":
      return (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">Mode</label>
            <StudioSelect
              value={prefill.treeMode}
              onChange={(e) =>
                onChange({ ...prefill, treeMode: e.target.value as "expr" | "reconstruct" })
              }
            >
              <option value="expr">Expression Tree (Infix / Prefix / Postfix)</option>
              <option value="reconstruct">Reconstruct from Traversals</option>
            </StudioSelect>
          </div>
          {prefill.treeMode === "expr" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[#a1a1a6]">Format</label>
                <StudioSelect
                  value={prefill.exprFormat}
                  onChange={(e) =>
                    onChange({
                      ...prefill,
                      exprFormat: e.target.value as "infix" | "postfix" | "prefix",
                    })
                  }
                >
                  <option value="infix">Infix</option>
                  <option value="postfix">Postfix (space-sep)</option>
                  <option value="prefix">Prefix (space-sep)</option>
                </StudioSelect>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-[#a1a1a6]">Expression</label>
                <StudioInput
                  value={prefill.exprText}
                  onChange={(e) => onChange({ ...prefill, exprText: e.target.value })}
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[#a1a1a6]">In-order</label>
                <StudioInput
                  value={prefill.inOrderStr}
                  onChange={(e) => onChange({ ...prefill, inOrderStr: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#a1a1a6]">Second order</label>
                <StudioSelect
                  value={prefill.otherType}
                  onChange={(e) =>
                    onChange({ ...prefill, otherType: e.target.value as "pre" | "post" })
                  }
                >
                  <option value="pre">Pre-order</option>
                  <option value="post">Post-order</option>
                </StudioSelect>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#a1a1a6]">
                  {prefill.otherType === "pre" ? "Pre-order" : "Post-order"}
                </label>
                <StudioInput
                  value={prefill.otherStr}
                  onChange={(e) => onChange({ ...prefill, otherStr: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>
      );

    case "selection-sort":
    case "insertion-sort":
    case "quick-sort":
    case "merge-sort":
    case "heap-sort":
      return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className={prefill.topicId === "quick-sort" || prefill.topicId === "heap-sort" || prefill.topicId === "merge-sort" ? "sm:col-span-2" : "sm:col-span-3"}>
            <label className="mb-1 block text-xs text-[#a1a1a6]">
              Array numbers (2–12 values in [-999, 999])
            </label>
            <StudioInput
              value={prefill.valuesText}
              onChange={(e) => onChange({ ...prefill, valuesText: e.target.value })}
            />
          </div>
          {prefill.topicId === "quick-sort" && (
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">Pivot strategy</label>
              <StudioSelect
                value={prefill.pivotMode}
                onChange={(e) =>
                  onChange({
                    ...prefill,
                    pivotMode: e.target.value as typeof prefill.pivotMode,
                  })
                }
              >
                <option value="last">Last</option>
                <option value="first">First</option>
                <option value="middle">Middle</option>
                <option value="random">Random</option>
              </StudioSelect>
            </div>
          )}
          {prefill.topicId === "heap-sort" && (
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">Heap type</label>
              <StudioSelect
                value={prefill.heapType}
                onChange={(e) =>
                  onChange({ ...prefill, heapType: e.target.value as "max" | "min" })
                }
              >
                <option value="max">Max-Heap (ascending)</option>
                <option value="min">Min-Heap (descending)</option>
              </StudioSelect>
            </div>
          )}
          {prefill.topicId === "merge-sort" && (
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">View</label>
              <StudioSelect
                value={prefill.mergeView}
                onChange={(e) =>
                  onChange({ ...prefill, mergeView: e.target.value as "tree" | "bars" })
                }
              >
                <option value="tree">Divide & Merge Tree</option>
                <option value="bars">Bar Chart</option>
              </StudioSelect>
            </div>
          )}
        </div>
      );

    case "linear-search":
    case "binary-search":
      return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-[#a1a1a6]">
              Numbers (comma-separated, max 14)
            </label>
            <StudioInput
              value={prefill.valuesText}
              onChange={(e) => onChange({ ...prefill, valuesText: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">Target key</label>
            <StudioInput
              type="number"
              value={Number.isFinite(prefill.target) ? prefill.target : 0}
              onChange={(e) =>
                onChange({ ...prefill, target: Number(e.target.value) })
              }
            />
          </div>
        </div>
      );

    case "hashing":
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">Collision method</label>
              <StudioSelect
                value={prefill.hashMode}
                onChange={(e) =>
                  onChange({
                    ...prefill,
                    hashMode: e.target.value as typeof prefill.hashMode,
                  })
                }
              >
                <option value="chaining">Separate Chaining</option>
                <option value="linear">Linear Probing</option>
                <option value="quadratic">Quadratic Probing</option>
                <option value="double">Double Hashing</option>
                <option value="rehashing">Rehashing</option>
                <option value="extendible">Extendible Hashing</option>
              </StudioSelect>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">Hash function</label>
              <StudioSelect
                value={prefill.hashFn}
                onChange={(e) =>
                  onChange({
                    ...prefill,
                    hashFn: e.target.value as typeof prefill.hashFn,
                  })
                }
              >
                <option value="division">Division (k mod m)</option>
                <option value="midsquare">Mid-Square</option>
                <option value="multiplication">Multiplication</option>
              </StudioSelect>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#a1a1a6]">Table size (m)</label>
              <StudioInput
                type="number"
                min={3}
                max={23}
                value={prefill.tableSize}
                onChange={(e) =>
                  onChange({ ...prefill, tableSize: Number(e.target.value) || 7 })
                }
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">
              Integer keys (comma-separated, max 14)
            </label>
            <StudioInput
              value={prefill.valuesText}
              onChange={(e) => onChange({ ...prefill, valuesText: e.target.value })}
            />
          </div>
        </div>
      );

    case "graph-basics":
    case "bfs":
    case "dfs":
    case "mst":
    case "dijkstra":
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {prefill.topicId !== "mst" ? (
              <div>
                <label className="mb-1 block text-xs text-[#a1a1a6]">Graph direction</label>
                <StudioSelect
                  value={prefill.directed ? "directed" : "undirected"}
                  onChange={(e) =>
                    onChange({ ...prefill, directed: e.target.value === "directed" })
                  }
                >
                  <option value="undirected">Undirected (A-B:w)</option>
                  <option value="directed">Directed (A-&gt;B:w)</option>
                </StudioSelect>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs text-[#a1a1a6]">MST algorithm</label>
                <StudioSelect
                  value={prefill.mstAlgo}
                  onChange={(e) =>
                    onChange({ ...prefill, mstAlgo: e.target.value as "prim" | "kruskal" })
                  }
                >
                  <option value="prim">Prim&apos;s Algorithm</option>
                  <option value="kruskal">Kruskal&apos;s Algorithm</option>
                </StudioSelect>
              </div>
            )}
            {(prefill.topicId === "bfs" ||
              prefill.topicId === "dfs" ||
              prefill.topicId === "dijkstra") && (
              <div>
                <label className="mb-1 block text-xs text-[#a1a1a6]">Start vertex</label>
                <StudioInput
                  value={prefill.startVertex}
                  onChange={(e) =>
                    onChange({ ...prefill, startVertex: e.target.value.toUpperCase() })
                  }
                />
              </div>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a6]">
              Edges (e.g. A-B:4, B-C:2 or A-&gt;B:4)
            </label>
            <StudioTextarea
              rows={2}
              value={prefill.edgesText}
              onChange={(e) => onChange({ ...prefill, edgesText: e.target.value })}
            />
          </div>
        </div>
      );

    case "floyd": {
      const labels = ["A", "B", "C", "D", "E"].slice(0, prefill.size);
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#a1a1a6]">Distance matrix (numbers or INF)</span>
            <StudioSelect
              className="w-24"
              value={prefill.size}
              onChange={(e) => {
                const n = Number(e.target.value);
                const nextGrid = Array.from({ length: n }, (_, i) =>
                  Array.from({ length: n }, (_, j) =>
                    i === j ? "0" : prefill.grid[i]?.[j] ?? "INF"
                  )
                );
                onChange({ ...prefill, size: n, grid: nextGrid });
              }}
            >
              <option value={3}>3 × 3</option>
              <option value={4}>4 × 4</option>
              <option value={5}>5 × 5</option>
            </StudioSelect>
          </div>
          <div className="overflow-x-auto space-y-1">
            {Array.from({ length: prefill.size }, (_, i) => (
              <div key={i} className="flex items-center gap-1">
                <span className="w-4 font-mono text-xs text-[#93939a]">{labels[i]}</span>
                {Array.from({ length: prefill.size }, (_, j) => (
                  <input
                    key={j}
                    disabled={i === j}
                    value={i === j ? "0" : prefill.grid[i]?.[j] ?? "INF"}
                    onChange={(e) => {
                      const val = e.target.value;
                      onChange({
                        ...prefill,
                        grid: prefill.grid.map((row, ri) =>
                          ri === i ? row.map((c, ci) => (ci === j ? val : c)) : row
                        ),
                      });
                    }}
                    className="w-14 rounded border border-[#ededed]/[0.1] bg-[#0f0f10] px-1.5 py-1 text-center font-mono text-xs text-[#ededed] disabled:opacity-45"
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "warshall": {
      const labels = ["1", "2", "3", "4", "5"].slice(0, prefill.size);
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#a1a1a6]">Reachability matrix (click to toggle 0/1)</span>
            <StudioSelect
              className="w-24"
              value={prefill.size}
              onChange={(e) => {
                const n = Number(e.target.value);
                const nextMat = Array.from({ length: n }, (_, i) =>
                  Array.from({ length: n }, (_, j) => prefill.mat[i]?.[j] ?? 0)
                );
                onChange({ ...prefill, size: n, mat: nextMat });
              }}
            >
              <option value={3}>3 × 3</option>
              <option value={4}>4 × 4</option>
              <option value={5}>5 × 5</option>
            </StudioSelect>
          </div>
          <div className="space-y-1">
            {Array.from({ length: prefill.size }, (_, i) => (
              <div key={i} className="flex items-center gap-1">
                <span className="w-4 font-mono text-xs text-[#93939a]">{labels[i]}</span>
                {Array.from({ length: prefill.size }, (_, j) => {
                  const val = prefill.mat[i]?.[j] ?? 0;
                  return (
                    <button
                      key={j}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...prefill,
                          mat: prefill.mat.map((row, ri) =>
                            ri === i ? row.map((c, ci) => (ci === j ? (c ? 0 : 1) : c)) : row
                          ),
                        })
                      }
                      className={`h-8 w-10 rounded border font-mono text-xs font-medium cursor-pointer ${
                        val
                          ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                          : "border-[#ededed]/[0.08] bg-[#0f0f10] text-[#93939a]"
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      );
    }
  }
}

export function QuestionAnalyzerModal({
  open,
  onClose,
  onLaunchTopic,
  onOpenTopicDefault,
}: QuestionAnalyzerModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [image, setImage] = useState<PreparedImage | null>(null);
  const [extraPrompt, setExtraPrompt] = useState("");

  const [isDragging, setIsDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [editedPrefill, setEditedPrefill] = useState<TopicPrefill | null>(null);

  const handleSelectBlob = useCallback(async (blob: Blob) => {
    setPreparing(true);
    setErrorMsg(null);
    setResult(null);
    setEditedPrefill(null);
    try {
      const prepared = await prepareQuestionImage(blob);
      setImage(prepared);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      setPreparing(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleSelectBlob(blob);
            return;
          }
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("paste", onPaste);
    };
  }, [open, onClose, handleSelectBlob]);

  const prefillValidation = useMemo(() => {
    if (!editedPrefill) return { valid: true };
    return validateTopicPrefill(editedPrefill);
  }, [editedPrefill]);

  const runAnalysis = async () => {
    if (!image) {
      setErrorMsg("Upload, drop, or paste a question photo first.");
      return;
    }

    setAnalyzing(true);
    setErrorMsg(null);
    setResult(null);
    setEditedPrefill(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
          extraPrompt: extraPrompt.trim(),
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        if (res.status === 404) {
          throw new Error(
            "The /api/analyze endpoint is unavailable on this static build. Please use the hosted Vercel deployment."
          );
        }
        throw new Error(`Unexpected server response (${res.status}).`);
      }

      const payload = (await res.json()) as AnalyzeResponse & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || `Analysis failed (${res.status}).`);
      }

      const data = sanitizeAnalysisResponse(payload);
      setResult(data);
      setEditedPrefill(data.prefill);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to analyze question.";
      if (msg.toLowerCase().includes("failed to fetch")) {
        setErrorMsg(
          "Could not reach /api/analyze. Check your connection or try again in a moment."
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const resetAll = () => {
    setImage(null);
    setExtraPrompt("");
    setErrorMsg(null);
    setResult(null);
    setEditedPrefill(null);
  };

  if (!open) return null;

  const relatedMeta = result?.relatedTopicId ? TOPIC_BY_ID.get(result.relatedTopicId) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qa-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#ededed]/[0.14] bg-[#141415] shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#ededed]/[0.08] bg-[#19191b] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/12 text-amber-400">
              <Sparkles className="h-4 w-4" strokeWidth={1.7} />
            </span>
            <div>
              <h2 id="qa-modal-title" className="text-sm font-semibold text-[#ededed]">
                Scan Question Photo
              </h2>
              <p className="text-xs text-[#93939a]">
                Upload or paste a problem screenshot &rarr; auto-load its visualizer
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close analyzer modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ededed]/[0.1] bg-[#232325] text-[#a1a1a6] transition-colors hover:text-[#ededed] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Upload / Drop / Paste Area */}
          {!image ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleSelectBlob(file);
              }}
              className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? "border-amber-400 bg-amber-500/10"
                  : "border-[#ededed]/[0.14] bg-[#0f0f10] hover:border-[#ededed]/[0.24]"
              }`}
            >
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#ededed]/[0.1] bg-[#19191b] text-amber-400">
                {preparing ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ImagePlus className="h-5 w-5" strokeWidth={1.6} />
                )}
              </div>
              <p className="mt-3 text-sm font-medium text-[#ededed]">
                Drop a question photo or press{" "}
                <kbd className="rounded border border-[#ededed]/[0.18] bg-[#232325] px-1.5 py-0.5 font-mono text-xs text-amber-300">
                  Ctrl+V
                </kbd>{" "}
                to paste
              </p>
              <p className="mt-1 text-xs text-[#93939a]">
                Works on typed screenshots, drawn graphs/trees, hash tables, and handwritten notes
              </p>

              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <StudioBtn
                  variant="primary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={preparing}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Choose Image
                </StudioBtn>
                <StudioBtn
                  variant="secondary"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={preparing}
                >
                  <Camera className="h-3.5 w-3.5" />
                  Take Photo
                </StudioBtn>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#ededed]/[0.1] bg-[#0f0f10] p-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <img
                  src={image.previewUrl}
                  alt="Uploaded question preview"
                  className="max-h-44 w-full rounded-lg border border-[#ededed]/[0.08] bg-white object-contain sm:w-52"
                />
                <div className="flex flex-1 flex-col justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs text-[#a1a1a6]">
                      Ready ({image.width} &times; {image.height}px &middot;{" "}
                      {Math.max(1, Math.round(image.bytes / 1024))} KB)
                    </div>
                    <label className="mt-2.5 mb-1 block text-xs text-[#a1a1a6]">
                      Optional note (only if you want to specify algorithm or start node)
                    </label>
                    <StudioInput
                      placeholder="e.g. Use Kruskal's, start from B, or first pivot"
                      value={extraPrompt}
                      onChange={(e) => setExtraPrompt(e.target.value)}
                      disabled={analyzing}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <StudioBtn
                      variant="primary"
                      onClick={() => void runAnalysis()}
                      disabled={analyzing}
                      className="bg-[#f59e0b] text-[#141415] hover:bg-[#fbbf24]"
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          {result ? "Re-analyze Photo" : "Analyze Question"}
                        </>
                      )}
                    </StudioBtn>
                    <StudioBtn
                      variant="secondary"
                      onClick={resetAll}
                      disabled={analyzing}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Change Image
                    </StudioBtn>
                  </div>
                </div>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleSelectBlob(f);
              e.target.value = "";
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleSelectBlob(f);
              e.target.value = "";
            }}
          />

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#e5484d]/35 bg-[#e5484d]/10 px-3.5 py-2.5 text-xs text-[#fca5a5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#f87171]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Result: Supported Preview & Editable Inputs */}
          {result && result.status === "supported" && editedPrefill && (
            <div className="space-y-3 rounded-xl border border-amber-500/35 bg-[#19191b] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#4cc38a]" />
                  <span className="text-xs font-semibold text-[#ededed]">
                    Detected Problem — Review &amp; Launch
                  </span>
                </div>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] uppercase ${
                    result.confidence === "high"
                      ? "border-[#4cc38a]/35 bg-[#4cc38a]/12 text-[#4cc38a]"
                      : result.confidence === "medium"
                      ? "border-amber-500/35 bg-amber-500/12 text-amber-300"
                      : "border-[#ededed]/[0.15] bg-[#232325] text-[#a1a1a6]"
                  }`}
                >
                  {result.confidence} match
                </span>
              </div>

              <p className="rounded-lg border border-[#ededed]/[0.07] bg-[#141415] px-3 py-2 text-xs leading-relaxed text-[#a1a1a6]">
                <span className="font-medium text-[#ededed]">Read from photo: </span>
                {result.extractedQuestion}
              </p>

              <div>
                <label className="mb-1 block text-xs text-[#a1a1a6]">
                  Target visualizer (switch if needed)
                </label>
                <StudioSelect
                  value={editedPrefill.topicId}
                  onChange={(e) =>
                    setEditedPrefill((prev) =>
                      prev
                        ? adaptPrefillToTopic(prev, e.target.value as AnalyzableTopicId)
                        : createDefaultPrefill(e.target.value as AnalyzableTopicId)
                    )
                  }
                >
                  {TOPICS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.moduleTag} — {t.title}
                    </option>
                  ))}
                </StudioSelect>
              </div>

              <PrefillEditor prefill={editedPrefill} onChange={setEditedPrefill} />

              {!prefillValidation.valid && prefillValidation.error && (
                <p className="text-xs text-[#f87171]">{prefillValidation.error}</p>
              )}

              {result.hint && (
                <p className="text-xs leading-relaxed text-[#93939a]">
                  <span className="font-medium text-amber-300">Note: </span>
                  {result.hint}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <StudioBtn
                  variant="primary"
                  disabled={!prefillValidation.valid}
                  onClick={() => onLaunchTopic(editedPrefill)}
                  className="bg-[#f59e0b] px-4 py-2 text-[#141415] hover:bg-[#fbbf24]"
                >
                  Open &amp; Visualize
                  <ArrowRight className="h-3.5 w-3.5" />
                </StudioBtn>
              </div>
            </div>
          )}

          {/* Result: Unsupported Topic -> Gemini Hint */}
          {result && result.status === "unsupported" && (
            <div className="space-y-3 rounded-xl border border-amber-500/30 bg-[#19191b] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span className="text-xs font-semibold text-[#ededed]">
                    No Dedicated Visualizer — Gemini Hint
                  </span>
                </div>
                <span className="rounded-md border border-[#ededed]/[0.12] bg-[#232325] px-2 py-0.5 font-mono text-[11px] text-[#a1a1a6]">
                  Outside 29 built-in tools
                </span>
              </div>

              <p className="rounded-lg border border-[#ededed]/[0.07] bg-[#141415] px-3 py-2 text-xs leading-relaxed text-[#a1a1a6]">
                <span className="font-medium text-[#ededed]">Question: </span>
                {result.extractedQuestion}
              </p>

              <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-3 text-xs leading-relaxed text-[#ededed]">
                {result.hint}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {relatedMeta ? (
                  <StudioBtn
                    variant="secondary"
                    onClick={() => onOpenTopicDefault(relatedMeta.id as AnalyzableTopicId)}
                  >
                    Open related: {relatedMeta.title}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </StudioBtn>
                ) : (
                  <span />
                )}
                <StudioBtn variant="secondary" onClick={resetAll}>
                  Scan Another Photo
                </StudioBtn>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
