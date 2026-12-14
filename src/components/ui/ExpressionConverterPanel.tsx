import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BookOpen, CheckCircle2, X, XCircle } from "lucide-react";
import {
  CONVERSION_MODES,
  PRECEDENCE_TABLE,
  generateConversionSteps,
  validateExpression,
  type ConversionMode,
} from "../../lib/expressionConversions";
import { usePlayback } from "../../hooks/usePlayback";
import { PlaybackDock, VisualizerWorkspace } from "./primitives-21st";
import { InspectorBlock, PresetRow, StudioBtn, StudioInput } from "./input-helpers";

export function ExpressionConverterPanel() {
  const [mode, setMode] = useState<ConversionMode>("infix-to-postfix");
  const modeMeta = useMemo(
    () => CONVERSION_MODES.find((m) => m.id === mode) ?? CONVERSION_MODES[0],
    [mode]
  );

  const [exprInput, setExprInput] = useState(modeMeta.defaultExpr);
  const [committedExpr, setCommittedExpr] = useState(modeMeta.defaultExpr);
  const [showCheatSheet, setShowCheatSheet] = useState(false);

  // Close Precedence & Traps modal on Escape
  useEffect(() => {
    if (!showCheatSheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowCheatSheet(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCheatSheet]);

  const liveValidation = useMemo(
    () => validateExpression(exprInput, mode),
    [exprInput, mode]
  );

  const result = useMemo(
    () => generateConversionSteps(committedExpr, mode),
    [committedExpr, mode]
  );

  const pb = usePlayback({
    totalSteps: Math.max(0, result.steps.length - 1),
    resetKey: `${mode}-${committedExpr}`,
    enableKeyboard: !showCheatSheet,
  });

  const cur = result.steps[pb.stepIdx] ?? result.steps[0];

  const handleModeChange = (nextMode: ConversionMode) => {
    const nextMeta = CONVERSION_MODES.find((m) => m.id === nextMode) ?? CONVERSION_MODES[0];
    setMode(nextMode);
    setExprInput(nextMeta.defaultExpr);
    setCommittedExpr(nextMeta.defaultExpr);
  };

  const applyExpression = (raw = exprInput) => {
    setExprInput(raw);
    setCommittedExpr(raw);
  };

  return (
    <div className="space-y-4">
      {/* Mode selector + Cheat Sheet trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ededed]/[0.08] bg-[#19191b] p-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Expression conversion mode">
          {CONVERSION_MODES.map((m) => {
            const active = m.id === mode;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleModeChange(m.id)}
                className={`rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                  active
                    ? "border border-amber-500/45 bg-amber-500/15 font-semibold text-amber-300"
                    : "border border-transparent text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed]"
                }`}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowCheatSheet(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 transition-colors hover:bg-amber-500/20 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Precedence &amp; Traps
        </button>
      </div>

      <VisualizerWorkspace
        badge={modeMeta.label}
        step={pb.stepIdx}
        totalSteps={result.steps.length}
        statusText={cur.rule}
        isPlaying={pb.playing}
        stage={
          <div className="space-y-4">
            {/* 3-Step Reverse Pipeline Banner for Infix -> Prefix */}
            {mode === "infix-to-prefix" && result.prefixPipeline && (
              <div className="grid gap-2 rounded-xl border border-[#ededed]/[0.08] bg-[#141415] p-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg border border-[#ededed]/[0.06] bg-[#19191b] px-2.5 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#93939a]">
                    1. Reverse &amp; Swap ( )
                  </div>
                  <div className="mt-1 break-all font-mono text-amber-200">
                    {result.prefixPipeline.reversedInfix}
                  </div>
                </div>
                <div className="rounded-lg border border-[#ededed]/[0.06] bg-[#19191b] px-2.5 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#93939a]">
                    2. Modified Postfix
                  </div>
                  <div className="mt-1 break-all font-mono text-sky-300">
                    {result.prefixPipeline.intermediatePostfix}
                  </div>
                </div>
                <div className="rounded-lg border border-[#4cc38a]/25 bg-[#4cc38a]/8 px-2.5 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#4cc38a]">
                    3. Reverse → Prefix
                  </div>
                  <div className="mt-1 break-all font-mono font-semibold text-[#4cc38a]">
                    {result.prefixPipeline.finalPrefix}
                  </div>
                </div>
              </div>
            )}

            {/* Token Stream */}
            <div className="rounded-xl border border-[#ededed]/[0.08] bg-[#141415] p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#93939a]">
                <span className="font-medium uppercase tracking-wider">
                  {mode === "infix-to-prefix" ? "Reversed Token Stream" : "Input Token Stream"}
                </span>
                <span className="rounded border border-[#ededed]/[0.1] bg-[#19191b] px-2 py-0.5 font-mono text-[10px] text-amber-300">
                  Scan: {modeMeta.scanDirection}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.tokens.map((tok, i) => {
                  const isActive = i === cur.tokenIdx;
                  return (
                    <span
                      key={`${tok}-${i}`}
                      className={`inline-flex min-w-8 items-center justify-center rounded-md border px-2 py-1 font-mono text-xs font-semibold transition-colors ${
                        isActive
                          ? "border-amber-500/60 bg-amber-500/20 text-amber-200"
                          : "border-[#ededed]/[0.08] bg-[#19191b] text-[#a1a1a6]"
                      }`}
                    >
                      {tok}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Exam Trap Callout */}
            {cur.examTrap && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="mr-1.5 rounded bg-amber-500/25 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Exam Trap
                  </span>
                  <span className="leading-relaxed">{cur.examTrap}</span>
                </div>
              </div>
            )}

            {/* Live Stack + Output */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#ededed]/[0.08] bg-[#141415] p-3">
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="font-medium uppercase tracking-wider text-[#93939a]">
                    Stack (Bottom → Top)
                  </span>
                  <span className="font-mono text-[#a1a1a6]">Size: {cur.stack.length}</span>
                </div>
                {cur.stack.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#ededed]/[0.08] py-4 text-center font-mono text-xs text-[#93939a]">
                    [ empty ]
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cur.stack.map((item, i) => {
                      const isTop = i === cur.stack.length - 1;
                      return (
                        <span
                          key={`${item}-${i}`}
                          className={`rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${
                            isTop
                              ? "border-amber-500/50 bg-amber-500/18 text-amber-200"
                              : "border-[#ededed]/[0.1] bg-[#19191b] text-[#d4d4d8]"
                          }`}
                        >
                          {item}
                          {isTop && (
                            <span className="ml-1.5 text-[9px] uppercase text-amber-400">TOP</span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#ededed]/[0.08] bg-[#141415] p-3">
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="font-medium uppercase tracking-wider text-[#93939a]">
                    {mode.startsWith("infix-") ? "Output So Far" : "Top Expression"}
                  </span>
                  {result.valid && pb.stepIdx === result.steps.length - 1 && (
                    <span className="rounded border border-[#4cc38a]/35 bg-[#4cc38a]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#4cc38a]">
                      FINAL
                    </span>
                  )}
                </div>
                <div className="min-h-[38px] break-all rounded-lg border border-[#ededed]/[0.08] bg-[#19191b] px-3 py-2 font-mono text-sm font-semibold text-[#4cc38a]">
                  {cur.output || <span className="font-normal text-[#93939a]">—</span>}
                </div>
              </div>
            </div>
          </div>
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
            />

            {/* Exam-Style Step Trace Table */}
            <div className="overflow-hidden rounded-xl border border-[#ededed]/[0.08] bg-[#141415]">
              <div className="flex items-center justify-between border-b border-[#ededed]/[0.07] bg-[#19191b] px-3.5 py-2">
                <span className="text-xs font-semibold text-[#ededed]">
                  Exam-Style Trace Table
                </span>
                <span className="font-mono text-[11px] text-[#93939a]">
                  Click any row to jump
                </span>
              </div>
              <div className="max-h-[280px] overflow-auto">
                <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-[#19191b] text-[10px] uppercase tracking-wider text-[#93939a]">
                    <tr className="border-b border-[#ededed]/[0.08]">
                      <th className="px-3 py-2 font-mono">#</th>
                      <th className="px-3 py-2 font-mono">Symbol</th>
                      <th className="px-3 py-2 font-mono">Stack</th>
                      <th className="px-3 py-2 font-mono">Output</th>
                      <th className="px-3 py-2">Rule Applied</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.steps.map((s, idx) => {
                      const active = idx === pb.stepIdx;
                      return (
                        <tr
                          key={s.stepNum}
                          onClick={() => pb.jumpTo(idx, false)}
                          className={`cursor-pointer border-b border-[#ededed]/[0.05] transition-colors ${
                            active
                              ? "bg-amber-500/15 text-[#ededed]"
                              : "text-[#a1a1a6] hover:bg-[#ededed]/[0.03]"
                          }`}
                        >
                          <td className="px-3 py-2 font-mono tabular-nums text-[#93939a]">
                            {s.stepNum}
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold text-amber-300">
                            {s.symbol}
                          </td>
                          <td className="px-3 py-2 font-mono text-[#d4d4d8]">
                            {s.stack.length ? s.stack.join(" ") : "∅"}
                          </td>
                          <td className="px-3 py-2 font-mono text-[#4cc38a]">
                            {s.output || "—"}
                          </td>
                          <td className="px-3 py-2 leading-snug">
                            <span>{s.rule}</span>
                            {s.examTrap && (
                              <span className="ml-1.5 inline-block rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-300">
                                Trap
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        }
        inspector={
          <>
            <InspectorBlock
              highlight
              title={`${modeMeta.shortLabel} Expression`}
              description="Supports single letters (A–Z), numbers, + − * / ^"
            >
              <StudioInput
                value={exprInput}
                onChange={(e) => setExprInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyExpression();
                }}
                placeholder={modeMeta.defaultExpr}
              />

              {/* Live Validation Badges */}
              <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 ${
                    liveValidation.countFormulaOk
                      ? "border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]"
                      : "border-[#e5484d]/30 bg-[#e5484d]/10 text-[#e5484d]"
                  }`}
                >
                  {liveValidation.countFormulaOk ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <XCircle className="h-3 w-3" />
                  )}
                  Operands − Ops = 1 ({liveValidation.operandCount}−{liveValidation.operatorCount})
                </span>
                {modeMeta.expectsParens && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 ${
                      liveValidation.balancedParens
                        ? "border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]"
                        : "border-[#e5484d]/30 bg-[#e5484d]/10 text-[#e5484d]"
                    }`}
                  >
                    {liveValidation.balancedParens ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    Balanced ()
                  </span>
                )}
              </div>

              {!liveValidation.valid && liveValidation.error && (
                <p className="mt-2 text-xs text-[#e5484d]">{liveValidation.error}</p>
              )}

              <StudioBtn
                variant="primary"
                className="mt-2.5 w-full"
                onClick={() => applyExpression()}
              >
                Trace Conversion
              </StudioBtn>
            </InspectorBlock>

            <InspectorBlock title="Exam Presets">
              <PresetRow
                presets={modeMeta.presets.map((p, idx) => ({
                  id: String(idx),
                  label: p.label,
                }))}
                onSelect={(id) => {
                  const chosen = modeMeta.presets[Number(id)];
                  if (chosen) applyExpression(chosen.expr);
                }}
              />
            </InspectorBlock>

            <InspectorBlock title="Quick Exam Reminder">
              <p className="text-xs leading-relaxed text-[#a1a1a6]">
                <strong className="text-[#ededed]">Right-associative ^</strong> is the #1 exam
                mistake: <code className="text-amber-300">A^B^C</code> evaluates as{" "}
                <code className="text-amber-300">A^(B^C)</code>, never{" "}
                <code className="text-[#93939a]">(A^B)^C</code>. Click{" "}
                <strong className="text-amber-300">Precedence &amp; Traps</strong> above for the
                full cheat sheet.
              </p>
            </InspectorBlock>
          </>
        }
      />

      {/* Precedence & Traps Cheat Sheet Modal */}
      {showCheatSheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="precedence-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowCheatSheet(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-[#ededed]/[0.12] bg-[#19191b] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 id="precedence-modal-title" className="text-base font-semibold text-[#ededed]">
                  Operator Precedence &amp; Exam Traps
                </h3>
                <p className="text-xs text-[#93939a]">
                  Press Esc or click outside to close
                </p>
              </div>
              <button
                type="button"
                aria-label="Close cheat sheet"
                onClick={() => setShowCheatSheet(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ededed]/[0.1] bg-[#232325] text-[#a1a1a6] transition-colors hover:text-[#ededed] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#ededed]/[0.08] bg-[#141415]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ededed]/[0.08] bg-[#19191b] text-[10px] uppercase tracking-wider text-[#93939a]">
                    <th className="px-3 py-2 font-mono">Operator</th>
                    <th className="px-3 py-2 font-mono">Prec</th>
                    <th className="px-3 py-2">Associativity</th>
                    <th className="px-3 py-2">Exam Trap</th>
                  </tr>
                </thead>
                <tbody>
                  {PRECEDENCE_TABLE.map((row) => (
                    <tr
                      key={row.op}
                      className="border-b border-[#ededed]/[0.05] last:border-none"
                    >
                      <td className="px-3 py-2.5 font-mono font-bold text-amber-300">
                        {row.op}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-[#ededed]">
                        {row.prec}
                      </td>
                      <td className="px-3 py-2.5 text-[#d4d4d8]">{row.assoc}</td>
                      <td className="px-3 py-2.5 leading-snug text-[#a1a1a6]">{row.trap}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
