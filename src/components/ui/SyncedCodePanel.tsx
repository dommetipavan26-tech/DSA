import { Code2, Layers, Terminal } from "lucide-react";
import { useCodeLanguage } from "../../hooks/useCodeLanguage";

export interface SyncedCodePanelProps {
  filename: string;
  cFilename?: string;
  methodTag?: string;
  code: string;
  /** Optional C-language equivalent with matching 1-based line numbers. */
  cCode?: string;
  /** 1-based line number currently executing. */
  activeLine?: number;
  /** Live scalar variables & counters (e.g. i, j, key, comparisons, swaps). */
  variables?: Record<string, string | number>;
  /** Active recursion call-stack frames (top-of-stack last). */
  callStack?: string[];
  /** Optional subtitle shown in the right state pane when no call stack is present. */
  stateNote?: string;
}

/**
 * Clean, student-friendly synchronized code + live variables/call-stack panel.
 * Scrolls horizontally instead of clipping long lines and highlights the executing line in amber.
 */
export function SyncedCodePanel({
  filename,
  cFilename,
  methodTag,
  code,
  cCode,
  activeLine,
  variables,
  callStack,
  stateNote,
}: SyncedCodePanelProps) {
  const { lang, setLang } = useCodeLanguage();
  const hasC = Boolean(cCode);
  const showingC = hasC && lang === "c";
  const displayCode = showingC && cCode ? cCode : code;
  const displayFilename = showingC
    ? (cFilename ?? filename.replace(/\.(java|pseudo)$/i, ".c"))
    : filename;

  const lines = displayCode.split("\n");
  const varEntries = variables ? Object.entries(variables) : [];
  const hasStatePane = varEntries.length > 0 || (callStack && callStack.length > 0) || Boolean(stateNote);

  return (
    <div
      className={`grid grid-cols-1 gap-3 ${
        hasStatePane ? "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]" : ""
      }`}
    >
      {/* Synced Code Pane */}
      <div className="overflow-hidden rounded-xl border border-[#ededed]/[0.08] bg-[#141415]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ededed]/[0.07] bg-[#19191b] px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#ededed]">
            <Code2 className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.75} />
            <span className="font-mono">{displayFilename}</span>
          </div>
          <div className="flex items-center gap-2">
            {hasC && (
              <div
                className="inline-flex rounded-md border border-[#ededed]/[0.1] bg-[#141415] p-0.5 font-mono text-[10px]"
                role="group"
                aria-label="Code language"
              >
                <button
                  type="button"
                  onClick={() => setLang("java")}
                  className={`rounded px-2 py-0.5 transition-colors cursor-pointer ${
                    !showingC
                      ? "bg-amber-500/20 font-semibold text-amber-300"
                      : "text-[#93939a] hover:text-[#ededed]"
                  }`}
                >
                  {filename.endsWith(".pseudo") ? "Pseudo" : "Java"}
                </button>
                <button
                  type="button"
                  onClick={() => setLang("c")}
                  className={`rounded px-2 py-0.5 transition-colors cursor-pointer ${
                    showingC
                      ? "bg-amber-500/20 font-semibold text-amber-300"
                      : "text-[#93939a] hover:text-[#ededed]"
                  }`}
                >
                  C
                </button>
              </div>
            )}
            {methodTag && (
              <span className="rounded-md border border-amber-500/30 bg-amber-500/12 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                {methodTag}
              </span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto py-2 font-mono text-xs leading-relaxed">
          {lines.map((line, idx) => {
            const lineNum = idx + 1;
            const isActive = activeLine === lineNum;
            return (
              <div
                key={lineNum}
                className={`flex min-w-max items-baseline px-3 py-0.5 transition-colors duration-150 ${
                  isActive
                    ? "border-l-2 border-amber-400 bg-amber-500/15 text-[#ededed]"
                    : "border-l-2 border-transparent text-[#a1a1a6]"
                }`}
              >
                <span
                  className={`mr-3 inline-block w-5 shrink-0 select-none text-right tabular-nums ${
                    isActive ? "font-semibold text-amber-400" : "text-[#63636c]"
                  }`}
                >
                  {lineNum}
                </span>
                <span className="whitespace-pre pr-3">{line || " "}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Variables & Call Stack Pane */}
      {hasStatePane && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#ededed]/[0.08] bg-[#141415] p-3.5">
          {varEntries.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#93939a]">
                <Terminal className="h-3 w-3 text-amber-400" strokeWidth={1.75} />
                Live Variables
              </div>
              <div className="flex flex-wrap gap-1.5">
                {varEntries.map(([k, v]) => (
                  <div
                    key={k}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ededed]/[0.08] bg-[#19191b] px-2.5 py-1 font-mono text-xs"
                  >
                    <span className="text-[#93939a]">{k}</span>
                    <span className="text-[#63636c]">=</span>
                    <span className="font-semibold tabular-nums text-amber-300">{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {callStack && callStack.length > 0 && (
            <div className={varEntries.length > 0 ? "border-t border-[#ededed]/[0.06] pt-2.5" : ""}>
              <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[#93939a]">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-3 w-3 text-amber-400" strokeWidth={1.75} />
                  Call Stack
                </span>
                <span className="tabular-nums text-[#63636c]">{callStack.length} active</span>
              </div>
              <div className="flex flex-col-reverse gap-1.5">
                {callStack.map((frame, idx) => {
                  const isTop = idx === callStack.length - 1;
                  return (
                    <div
                      key={`${frame}-${idx}`}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                        isTop
                          ? "border-amber-500/40 bg-amber-500/12 text-amber-200"
                          : "border-[#ededed]/[0.07] bg-[#19191b] text-[#a1a1a6]"
                      }`}
                    >
                      <span className="truncate">{frame}</span>
                      {isTop && (
                        <span className="ml-2 shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                          ACTIVE
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {stateNote && (
            <p className="mt-auto text-xs leading-relaxed text-[#93939a]">{stateNote}</p>
          )}
        </div>
      )}
    </div>
  );
}
