import React, { useState } from "react";
import { motion } from "motion/react";
import { useCodeLanguage } from "../../hooks/useCodeLanguage";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Code2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { SlidingNumber } from "./motion-primitives";

const EASE_INSTRUMENT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  badge?: string;
}

export function MorphingPillTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId = "pill-tabs",
  surface = "studio",
  className,
}: {
  options: TabOption<T>[];
  value: T;
  onChange: (val: T) => void;
  layoutId?: string;
  surface?: "studio" | "shell";
  className?: string;
}) {
  const isShell = surface === "shell";
  return (
    <div
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl border p-1",
        isShell
          ? "border-[var(--border-hairline)] bg-[var(--surface-card)]"
          : "border-[#ededed]/[0.08] bg-[#19191b]",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              "relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150 cursor-pointer",
              isShell
                ? active
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                : active
                ? "text-[#ededed]"
                : "text-[#93939a] hover:text-[#ededed]"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ duration: 0.18, ease: EASE_INSTRUMENT }}
                className={cn(
                  "absolute inset-0 rounded-lg border",
                  isShell
                    ? "border-[var(--border-strong)] bg-[var(--surface-raised)]"
                    : "border-[#ededed]/[0.14] bg-[#232325] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                )}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {active && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
              {opt.label}
              {opt.badge && (
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-xs",
                    isShell
                      ? "bg-[var(--surface-deep)] text-[var(--text-secondary)]"
                      : "bg-[#141415] text-[#a1a1a6]"
                  )}
                >
                  {opt.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface LegendEntry {
  label: string;
  colorClass: string;
}

export function PlaybackDock({
  isPlaying,
  onTogglePlay,
  onReset,
  onStepBack,
  onStepForward,
  canStepBack = true,
  canStepForward = true,
  speed,
  onSpeedChange,
  step,
  totalSteps,
  onSeek,
  legend,
}: {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  canStepBack?: boolean;
  canStepForward?: boolean;
  speed: number;
  onSpeedChange: (val: number) => void;
  step?: number;
  totalSteps?: number;
  onSeek?: (idx: number) => void;
  legend?: LegendEntry[];
}) {
  const showScrubber =
    typeof onSeek === "function" &&
    typeof step === "number" &&
    typeof totalSteps === "number" &&
    totalSteps > 0;

  return (
    <div className="space-y-3 pt-1">
      {showScrubber && (
        <div className="flex items-center gap-3 rounded-lg border border-[#ededed]/[0.07] bg-[#141415]/80 px-3 py-2">
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#a1a1a6]">
            Step {step} / {totalSteps}
          </span>
          <input
            type="range"
            min={0}
            max={totalSteps}
            value={Math.min(step, totalSteps)}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Timeline step scrubber"
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-amber-500"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            title="Reset (R)"
            aria-label="Reset"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#ededed]/[0.1] bg-[#232325] text-[#a1a1a6] transition-colors duration-150 hover:border-[#ededed]/[0.2] hover:text-[#ededed] active:scale-[0.98] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onStepBack}
            disabled={!canStepBack}
            title="Step Back (Left Arrow)"
            aria-label="Step Back"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#ededed]/[0.1] bg-[#232325] text-[#a1a1a6] transition-colors duration-150 hover:border-[#ededed]/[0.2] hover:text-[#ededed] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            className="inline-flex h-9 min-w-24 items-center justify-center gap-1.5 rounded-lg bg-[#f59e0b] px-4 text-sm font-medium text-[#141415] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#fbbf24] active:scale-[0.98] cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4" strokeWidth={1.75} />
                Pause
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" strokeWidth={1.75} />
                Play
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onStepForward}
            disabled={!canStepForward}
            title="Step Forward (Right Arrow)"
            aria-label="Step Forward"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#ededed]/[0.1] bg-[#232325] text-[#a1a1a6] transition-colors duration-150 hover:border-[#ededed]/[0.2] hover:text-[#ededed] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="hidden items-center gap-1.5 text-[11px] text-[#93939a] sm:flex">
            <kbd className="rounded border border-[#ededed]/[0.1] bg-[#141415] px-1.5 py-0.5 font-mono">
              Space
            </kbd>
            <kbd className="rounded border border-[#ededed]/[0.1] bg-[#141415] px-1.5 py-0.5 font-mono">
              ←/→
            </kbd>
            <kbd className="rounded border border-[#ededed]/[0.1] bg-[#141415] px-1.5 py-0.5 font-mono">
              R
            </kbd>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-[#a1a1a6]">
            <span>Speed</span>
            <input
              type="range"
              min={1}
              max={10}
              value={speed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              aria-label="Playback speed"
              className="h-1.5 w-28 cursor-pointer accent-amber-500"
            />
            <span className="w-7 text-right font-mono tabular-nums text-[#ededed]">{speed}x</span>
          </div>
        </div>
      </div>

      {legend && legend.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#ededed]/[0.06] pt-3 text-xs text-[#a1a1a6]">
          {legend.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-2">
              <span className={cn("h-2.5 w-2.5 rounded-[3px]", item.colorClass)} />
              {item.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function VisualizerWorkspace({
  step,
  totalSteps,
  statusText,
  statusTone = "default",
  notice,
  badge,
  isPlaying,
  stage,
  controls,
  inspector,
  footerNotes,
}: {
  step?: number;
  totalSteps?: number;
  statusText: string;
  statusTone?: "default" | "error" | "success";
  notice?: string;
  badge: string;
  isPlaying?: boolean;
  stage: React.ReactNode;
  controls?: React.ReactNode;
  inspector: React.ReactNode;
  footerNotes?: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Left: Recessed Visual Canvas + Playback */}
        <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[#ededed]/[0.08] bg-[#19191b] p-4 sm:p-5">
          {/* Header Bar */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              {typeof step === "number" && typeof totalSteps === "number" && (
                <div className="flex items-center gap-1.5 text-xs text-[#93939a]">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full transition-colors duration-150",
                      isPlaying ? "bg-amber-500" : "bg-[#93939a]/60"
                    )}
                  />
                  <span>Step</span>
                  <span className="font-mono font-medium tabular-nums text-[#ededed]">
                    <SlidingNumber value={step} />
                  </span>
                  <span>/</span>
                  <span className="font-mono tabular-nums text-[#a1a1a6]">{totalSteps}</span>
                </div>
              )}
              <div
                className={cn(
                  "min-h-6 text-sm font-medium leading-6",
                  statusTone === "error"
                    ? "text-[#f87171]"
                    : statusTone === "success"
                    ? "text-[#4cc38a]"
                    : "text-[#ededed]"
                )}
              >
                {statusText}
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md border border-[#ededed]/[0.08] bg-[#232325] px-2.5 py-1 font-mono text-xs text-[#a1a1a6]">
              {badge}
            </span>
          </div>

          {notice && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" strokeWidth={1.75} />
              <span>{notice}</span>
            </div>
          )}

          {/* Inner Stage — fills available vertical space cleanly without leaving dead gap */}
          <div className="flex min-h-[320px] min-w-0 flex-1 flex-col justify-center overflow-hidden rounded-xl border border-[#ededed]/[0.07] bg-[#0f0f10] p-3 sm:p-4">
            <div className="w-full min-w-0">{stage}</div>
          </div>

          {/* Controls */}
          {controls && <div>{controls}</div>}
        </div>

        {/* Right: User Input Inspector */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#ededed]/[0.08] bg-[#19191b] p-5">
          <div className="flex items-center justify-between border-b border-[#ededed]/[0.07] pb-3">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-[#ededed]">
              <SlidersHorizontal className="h-4 w-4 text-[#93939a]" strokeWidth={1.5} />
              Input &amp; controls
            </span>
          </div>
          <div className="flex flex-col gap-3">{inspector}</div>
        </div>
      </div>

      {footerNotes}
    </div>
  );
}

export function ConceptNotesGrid({
  intuition,
  keyPoints,
  complexities,
  javaCode,
  cCode,
}: {
  intuition: string;
  keyPoints: string[];
  complexities?: { op: string; best: string; avg: string; worst: string; space?: string }[];
  javaCode?: string;
  cCode?: string;
}) {
  const [showCode, setShowCode] = useState(false);
  const { lang, setLang } = useCodeLanguage();
  const hasC = Boolean(cCode);
  const showingC = hasC && lang === "c";
  const activeCode = showingC && cCode ? cCode : javaCode;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="min-w-0 rounded-2xl border border-[#ededed]/[0.08] bg-[#19191b] p-4 sm:p-5">
        <h3 className="text-sm font-medium text-[#ededed]">Concept &amp; intuition</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#a1a1a6]">{intuition}</p>
        <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[#a1a1a6]">
          {keyPoints.map((pt, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#93939a]" />
              <span>{pt}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#ededed]/[0.08] bg-[#19191b] p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-[#ededed]">
              {complexities && complexities.length > 0
                ? "Time & space complexity"
                : "Reference implementation"}
            </h3>
            {activeCode && (
              <div className="flex items-center gap-2">
                {hasC && (
                  <div
                    className="inline-flex rounded-lg border border-[#ededed]/[0.1] bg-[#141415] p-0.5 font-mono text-[11px]"
                    role="group"
                    aria-label="Reference code language"
                  >
                    <button
                      type="button"
                      onClick={() => setLang("java")}
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                        !showingC
                          ? "bg-amber-500/20 font-semibold text-amber-300"
                          : "text-[#93939a] hover:text-[#ededed]"
                      }`}
                    >
                      Java
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang("c")}
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                        showingC
                          ? "bg-amber-500/20 font-semibold text-amber-300"
                          : "text-[#93939a] hover:text-[#ededed]"
                      }`}
                    >
                      C
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#ededed]/[0.1] bg-[#232325] px-2.5 py-1 text-xs font-medium text-[#a1a1a6] transition-colors duration-150 hover:border-[#ededed]/[0.2] hover:text-[#ededed] cursor-pointer"
                >
                  <Code2 className="h-4 w-4 text-[#93939a]" strokeWidth={1.5} />
                  {showCode
                    ? `Hide ${showingC ? "C" : "Java"} code`
                    : `View ${showingC ? "C" : "Java"} code`}
                </button>
              </div>
            )}
          </div>

          {complexities && complexities.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ededed]/[0.08] text-xs font-medium text-[#93939a]">
                    <th className="py-2 pr-3 font-medium">Operation</th>
                    <th className="py-2 pr-3 font-medium">Best</th>
                    <th className="py-2 pr-3 font-medium">Average</th>
                    <th className="py-2 pr-3 font-medium">Worst</th>
                    {complexities[0]?.space && <th className="py-2 font-medium">Space</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ededed]/[0.06] font-mono tabular-nums">
                  {complexities.map((row) => (
                    <tr key={row.op}>
                      <td className="py-2.5 pr-3 font-sans font-medium text-[#ededed]">{row.op}</td>
                      <td className="py-2.5 pr-3 text-[#4cc38a]">{row.best}</td>
                      <td className="py-2.5 pr-3 text-amber-400">{row.avg}</td>
                      <td className="py-2.5 pr-3 text-[#e5484d]">{row.worst}</td>
                      {row.space && <td className="py-2.5 text-[#a1a1a6]">{row.space}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(!complexities || complexities.length === 0) && activeCode && !showCode && (
            <p className="mt-3 text-xs leading-relaxed text-[#93939a]">
              Click &ldquo;View {showingC ? "C" : "Java"} code&rdquo; above to inspect the reference implementation for this structure.
            </p>
          )}
        </div>

        {showCode && activeCode && (
          <pre className="mt-4 overflow-x-auto rounded-lg border border-[#ededed]/[0.08] bg-[#0f0f10] p-4 font-mono text-xs leading-relaxed text-[#ededed]">
            <code>{activeCode}</code>
          </pre>
        )}
      </div>
    </div>
  );
}
