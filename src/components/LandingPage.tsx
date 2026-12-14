import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CategoryId } from "../data/syllabus";
import "./LandingPage.css";

interface LandingPageProps {
  onOpenWorkbench: (category?: CategoryId) => void;
  onOpenScanner: () => void;
}

interface DemoFrame {
  heights: number[];
  pivot: number;
  sorted: number[];
}

const QUICK_SORT_FRAMES: DemoFrame[] = [
  { heights: [48, 64, 78, 56, 40, 70, 86, 52, 66, 44, 82, 100], pivot: 11, sorted: [] },
  { heights: [48, 64, 78, 56, 40, 70, 86, 52, 66, 44, 82, 100], pivot: 9, sorted: [11] },
  { heights: [48, 40, 44, 56, 64, 70, 86, 52, 66, 78, 82, 100], pivot: 2, sorted: [11] },
  { heights: [40, 44, 48, 56, 64, 70, 86, 52, 66, 78, 82, 100], pivot: 7, sorted: [0, 1, 2, 11] },
  { heights: [40, 44, 48, 52, 56, 70, 86, 64, 66, 78, 82, 100], pivot: 4, sorted: [0, 1, 2, 3, 11] },
  { heights: [40, 44, 48, 52, 56, 64, 66, 70, 86, 78, 82, 100], pivot: 7, sorted: [0, 1, 2, 3, 4, 11] },
  { heights: [40, 44, 48, 52, 56, 64, 66, 70, 78, 82, 86, 100], pivot: 8, sorted: [0, 1, 2, 3, 4, 5, 6, 7, 11] },
  { heights: [40, 44, 48, 52, 56, 64, 66, 70, 78, 82, 86, 100], pivot: 9, sorted: [0, 1, 2, 3, 4, 5, 6, 7, 8, 11] },
  { heights: [40, 44, 48, 52, 56, 64, 66, 70, 78, 82, 86, 100], pivot: 10, sorted: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11] },
  { heights: [40, 44, 48, 52, 56, 64, 66, 70, 78, 82, 86, 100], pivot: -1, sorted: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];

function BrandGridIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="2" y="4" width="24" height="5" rx="1.5" fill="#f59e0b" />
      <rect x="2" y="11.5" width="8" height="5" rx="1.5" fill="#f59e0b" />
      <rect x="12" y="11.5" width="14" height="5" rx="1.5" fill="#2d2d33" />
      <rect x="2" y="19" width="8" height="5" rx="1.5" fill="#f59e0b" />
      <rect x="12" y="19" width="14" height="5" rx="1.5" fill="#2d2d33" />
    </svg>
  );
}

function CameraIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

/**
 * Landing experience for DSA Studio (Vistruct): introduces interactive visualizers,
 * the AI Scan Question workflow, 6 syllabus modules, and launches into the Workbench or Scanner.
 */
export function LandingPage({ onOpenWorkbench, onOpenScanner }: LandingPageProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const colRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [motionReady] = useState(() => {
    if (typeof window === "undefined") return false;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [loaded, setLoaded] = useState(false);

  const [currentStep, setCurrentStep] = useState(0);
  const [visualPivotOverride, setVisualPivotOverride] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [fastSpeed, setFastSpeed] = useState(false);
  const [pointerOffset, setPointerOffset] = useState(0);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  // Entrance & scroll intersection reveals (respecting prefers-reduced-motion)
  useEffect(() => {
    if (!motionReady) return;

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => setLoaded(true));
    });

    const container = rootRef.current;
    if (!container) {
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    const revealEls = container.querySelectorAll(
      ".lp-reveal-flow, .lp-reveal-module, .lp-scanner-reveal, .lp-cta-reveal"
    );

    if (!("IntersectionObserver" in window)) {
      revealEls.forEach((el) => el.classList.add("is-visible"));
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14 }
    );
    revealEls.forEach((el) => observer.observe(el));

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      observer.disconnect();
    };
  }, [motionReady]);

  // Signature hero pointer step once demo card lands
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = window.setTimeout(() => {
      if (currentStep === 0 && !isPlaying) {
        setVisualPivotOverride(9);
      }
    }, 950);
    return () => window.clearTimeout(timer);
  }, [currentStep, isPlaying]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = fastSpeed ? 450 : 900;
    const timer = window.setInterval(() => {
      setCurrentStep((prev) => {
        if (prev >= QUICK_SORT_FRAMES.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, fastSpeed]);

  const frame = QUICK_SORT_FRAMES[currentStep];
  const activePivot =
    currentStep === 0 && !isPlaying && visualPivotOverride !== null
      ? visualPivotOverride
      : frame.pivot;

  const updatePointer = useCallback(() => {
    const targetIdx = activePivot >= 0 ? activePivot : 11;
    const col = colRefs.current[targetIdx];
    if (col) {
      setPointerOffset(col.offsetLeft + col.offsetWidth / 2);
    }
  }, [activePivot]);

  useLayoutEffect(() => {
    updatePointer();
  }, [updatePointer]);

  useEffect(() => {
    window.addEventListener("resize", updatePointer);
    return () => window.removeEventListener("resize", updatePointer);
  }, [updatePointer]);

  const goToStep = (next: number) => {
    setIsPlaying(false);
    setVisualPivotOverride(null);
    setCurrentStep(Math.max(0, Math.min(QUICK_SORT_FRAMES.length - 1, next)));
  };

  const togglePlay = () => {
    setVisualPivotOverride(null);
    if (!isPlaying && currentStep >= QUICK_SORT_FRAMES.length - 1) {
      setCurrentStep(0);
    }
    setIsPlaying((p) => !p);
  };

  return (
    <div
      ref={rootRef}
      className={`landing-page ${motionReady ? "lp-motion" : ""} ${loaded ? "is-loaded" : ""}`}
    >
      {/* Navigation */}
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="lp-brand"
            aria-label="DSA Studio Home"
          >
            <BrandGridIcon size={28} />
            <span className="lp-brand-name">DSA Studio</span>
            <span className="lp-brand-sub lp-mono">29 Visualizers</span>
          </a>

          <nav className="lp-nav-links" aria-label="Primary">
            <button type="button" onClick={() => scrollToSection("features")}>
              Features
            </button>
            <button type="button" onClick={() => scrollToSection("scanner")}>
              AI Scanner
            </button>
            <button type="button" onClick={() => scrollToSection("modules")}>
              6 Modules
            </button>
          </nav>

          <div className="lp-nav-actions">
            <button type="button" onClick={onOpenScanner} className="lp-btn lp-btn-ghost">
              <CameraIcon size={15} />
              Scan Question
            </button>
            <button type="button" onClick={() => onOpenWorkbench()} className="lp-btn lp-btn-primary">
              Open Workbench <span className="lp-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="lp-hero">
          <div className="lp-container lp-hero-grid">
            <div className="lp-hero-copy">
              <div className="lp-hero-badge">
                <span className="lp-badge-dot" aria-hidden="true" />
                <span>Free for Students &middot; Zero Login &middot; 29 Visualizers</span>
              </div>

              <h1 className="lp-hero-title">
                <span className="lp-line-mask">
                  <span className="lp-line-inner">See algorithms move.</span>
                </span>
                <span className="lp-line-mask">
                  <span className="lp-line-inner">Snap questions straight into the visualizer.</span>
                </span>
              </h1>

              <div className="lp-hero-sub-group">
                <p className="lp-hero-lead">
                  Enter your own arrays, trees, graphs, or expressions &mdash; or upload an exam
                  photo &mdash; and step through pointers, AVL rotations, and shortest paths frame by
                  frame.
                </p>

                <div className="lp-hero-actions">
                  <button
                    type="button"
                    onClick={() => onOpenWorkbench()}
                    className="lp-btn lp-btn-primary"
                  >
                    Open Workbench <span className="lp-arrow" aria-hidden="true">&rarr;</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenScanner}
                    className="lp-btn lp-btn-ghost"
                  >
                    <CameraIcon size={15} />
                    Scan Question Photo
                  </button>
                </div>

                <div className="lp-trust-row">
                  <span className="lp-trust-item">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="2" y="3" width="20" height="14" rx="2" />
                      <line x1="8" y1="21" x2="16" y2="21" />
                      <line x1="12" y1="17" x2="12" y2="21" />
                    </svg>
                    Runs in browser
                  </span>
                  <span className="lp-trust-item">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <polyline points="9 12 11 14 15 10" />
                    </svg>
                    In-memory photo scan
                  </span>
                  <span className="lp-trust-item">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <rect x="14" y="14" width="7" height="7" rx="1" />
                    </svg>
                    6 CS syllabus modules
                  </span>
                </div>
              </div>
            </div>

            {/* Live Quick Sort Demo Card */}
            <div className="lp-hero-visual">
              <div
                className="lp-demo-card"
                role="region"
                aria-label="Interactive Quick Sort Visualizer Preview"
              >
                <div className="lp-demo-header">
                  <div className="lp-demo-chip-left lp-mono">
                    <span className="lp-demo-chip-square" aria-hidden="true">
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="4" y1="20" x2="4" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="20" y1="20" x2="20" y2="14" />
                      </svg>
                    </span>
                    <span>Quick Sort</span>
                  </div>
                  <div className="lp-demo-step-chip lp-mono">
                    Step {String(currentStep + 1).padStart(2, "0")} /{" "}
                    {String(QUICK_SORT_FRAMES.length).padStart(2, "0")}
                  </div>
                </div>

                <div className="lp-demo-stage">
                  <div
                    className="lp-bars-area"
                    role="img"
                    aria-label="Quick Sort array visualization with active pivot bar"
                  >
                    <div
                      className="lp-pivot-pointer"
                      aria-hidden="true"
                      style={{
                        transform: `translateX(calc(${pointerOffset}px - 50%))`,
                        opacity: activePivot >= 0 ? 1 : 0,
                      }}
                    >
                      <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
                        <path d="M6 10L0.8 1H11.2L6 10Z" fill="#f59e0b" />
                      </svg>
                    </div>

                    {frame.heights.map((heightPct, idx) => {
                      const isPivot = idx === activePivot;
                      const isSorted = frame.sorted.includes(idx);
                      return (
                        <div
                          key={idx}
                          ref={(el) => {
                            colRefs.current[idx] = el;
                          }}
                          className="lp-bar-col"
                        >
                          <div
                            className={`lp-bar ${isPivot ? "is-pivot" : ""} ${
                              isSorted ? "is-sorted" : ""
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div className="lp-bar-axis lp-mono" aria-hidden="true">
                    <span>0</span>
                    <span>2</span>
                    <span>4</span>
                    <span>6</span>
                    <span>8</span>
                    <span>10</span>
                    <span>12</span>
                  </div>

                  <div className="lp-demo-transport" aria-label="Playback controls">
                    <button
                      type="button"
                      className="lp-transport-btn lp-mono"
                      onClick={() => goToStep(currentStep - 1)}
                      aria-label="Step back"
                    >
                      &lsaquo;
                    </button>
                    <button
                      type="button"
                      className={`lp-transport-btn lp-mono ${isPlaying ? "is-active" : ""}`}
                      onClick={togglePlay}
                      aria-label={isPlaying ? "Pause demo" : "Play demo"}
                    >
                      {isPlaying ? (
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
                          <rect x="1.5" y="1.5" width="2.5" height="7" rx="0.5" />
                          <rect x="6" y="1.5" width="2.5" height="7" rx="0.5" />
                        </svg>
                      ) : (
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
                          <polygon points="2,1 9,5 2,9" />
                        </svg>
                      )}
                    </button>
                    <button
                      type="button"
                      className="lp-transport-btn lp-mono"
                      onClick={() => goToStep(currentStep + 1)}
                      aria-label="Step forward"
                    >
                      &rsaquo;
                    </button>
                    <button
                      type="button"
                      className="lp-transport-btn is-dark lp-mono"
                      onClick={() => goToStep(0)}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      className={`lp-transport-btn is-dark lp-mono ${fastSpeed ? "is-active" : ""}`}
                      onClick={() => setFastSpeed((s) => !s)}
                    >
                      {fastSpeed ? "2\u00d7" : "1\u00d7"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Statement */}
        <section className="lp-statement-section">
          <div className="lp-container">
            <div className="lp-header-center">
              <div className="lp-eyebrow lp-mono">
                <span className="lp-eyebrow-sq" aria-hidden="true" />
                AI-POWERED WORKFLOW
              </div>
              <h2 className="lp-section-heading">
                Type your own inputs or scan a question photo &mdash; then watch every pointer,
                swap, and rotation execute step by step.
              </h2>
              <p className="lp-section-lead">
                DSA Studio turns static definitions into interactive traces across arrays, linked
                lists, trees, sorting, searching, and graphs.
              </p>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section className="lp-workflow-section">
          <div className="lp-container">
            <div>
              <div className="lp-eyebrow lp-mono">
                <span className="lp-eyebrow-sq" aria-hidden="true" />
                HOW IT WORKS
              </div>
              <h2 className="lp-section-heading">From exam screenshot to live trace in seconds</h2>
              <p className="lp-section-lead">
                Three steps between a photographed question and a runnable visualization.
              </p>
            </div>

            <div className="lp-workflow-grid">
              <article className="lp-flow-card lp-reveal-flow" style={{ transitionDelay: "0ms" }}>
                <div>
                  <div className="lp-flow-num lp-mono">01</div>
                  <h3 className="lp-flow-title">Upload / Ctrl+V Paste</h3>
                </div>
                <div className="lp-flow-art" aria-hidden="true">
                  <svg viewBox="0 0 320 156" fill="none">
                    <path
                      d="M52 24 H212 L236 48 V142 H52 V24 Z"
                      fill="#19191b"
                      stroke="#a1a1a6"
                      strokeWidth="1.1"
                    />
                    <path d="M212 24 V48 H236" stroke="#a1a1a6" strokeWidth="1.1" />
                    <text
                      x="72"
                      y="54"
                      fill="#ededed"
                      fontFamily="Inter, sans-serif"
                      fontSize="11"
                      fontWeight="500"
                    >
                      Merge Sort
                    </text>
                    <rect x="72" y="68" width="54" height="6" rx="2" fill="#f59e0b" />
                    <rect x="72" y="84" width="128" height="6" rx="2" fill="#2d2d33" />
                    <rect x="72" y="98" width="102" height="6" rx="2" fill="#2d2d33" />
                    <rect x="72" y="112" width="84" height="6" rx="2" fill="#2d2d33" />
                    <circle
                      cx="236"
                      cy="112"
                      r="24"
                      fill="#19191b"
                      stroke="#f59e0b"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M229 109 h14 a2 2 0 0 1 2 2 v6 a2 2 0 0 1 -2 2 h-14 a2 2 0 0 1 -2 -2 v-6 a2 2 0 0 1 2 -2 z"
                      stroke="#ededed"
                      strokeWidth="1.2"
                    />
                    <circle cx="236" cy="114" r="2.6" stroke="#f59e0b" strokeWidth="1.2" />
                  </svg>
                </div>
              </article>

              <article
                className="lp-flow-card lp-reveal-flow"
                style={{ transitionDelay: "90ms" }}
              >
                <div>
                  <div className="lp-flow-num lp-mono">02</div>
                  <h3 className="lp-flow-title">Review &amp; Fix Any Digit</h3>
                </div>
                <div className="lp-flow-art" aria-hidden="true">
                  <svg viewBox="0 0 320 156" fill="none">
                    <g transform="rotate(-3 160 88)">
                      <rect
                        x="46"
                        y="28"
                        width="228"
                        height="114"
                        rx="8"
                        fill="#19191b"
                        stroke="#a1a1a6"
                        strokeWidth="1.1"
                      />
                      <line
                        x1="46"
                        y1="50"
                        x2="274"
                        y2="50"
                        stroke="#a1a1a6"
                        strokeWidth="0.9"
                        strokeOpacity="0.45"
                      />
                      <circle cx="62" cy="39" r="2.5" fill="#93939a" />
                      <circle cx="72" cy="39" r="2.5" fill="#93939a" />
                      <rect x="64" y="66" width="116" height="6" rx="2" fill="#2d2d33" />
                      <rect x="64" y="84" width="66" height="6" rx="2" fill="#2d2d33" />
                      <rect x="138" y="79" width="44" height="16" rx="8" fill="#f59e0b" />
                      <text
                        x="160"
                        y="90"
                        textAnchor="middle"
                        fill="#0f0f10"
                        fontFamily="JetBrains Mono, monospace"
                        fontSize="9"
                        fontWeight="600"
                      >
                        65
                      </text>
                      <rect x="64" y="106" width="142" height="6" rx="2" fill="#2d2d33" />
                      <rect
                        x="218"
                        y="100"
                        width="40"
                        height="20"
                        rx="4"
                        fill="#26262a"
                        stroke="#a1a1a6"
                        strokeWidth="0.9"
                      />
                      <text
                        x="238"
                        y="113"
                        textAnchor="middle"
                        fill="#ededed"
                        fontFamily="JetBrains Mono, monospace"
                        fontSize="9"
                      >
                        Fix
                      </text>
                    </g>
                  </svg>
                </div>
              </article>

              <article
                className="lp-flow-card lp-reveal-flow"
                style={{ transitionDelay: "180ms" }}
              >
                <div>
                  <div className="lp-flow-num lp-mono">03</div>
                  <h3 className="lp-flow-title">Launch Preloaded Visualizer</h3>
                </div>
                <div className="lp-flow-art" aria-hidden="true">
                  <svg viewBox="0 0 320 156" fill="none">
                    <rect
                      x="76"
                      y="70"
                      width="24"
                      height="52"
                      rx="3"
                      fill="#2d2d33"
                      stroke="#a1a1a6"
                      strokeWidth="1"
                    />
                    <rect
                      x="112"
                      y="48"
                      width="24"
                      height="74"
                      rx="3"
                      fill="#2d2d33"
                      stroke="#a1a1a6"
                      strokeWidth="1"
                    />
                    <rect x="148" y="34" width="24" height="88" rx="3" fill="#f59e0b" />
                    <rect
                      x="184"
                      y="60"
                      width="24"
                      height="62"
                      rx="3"
                      fill="#2d2d33"
                      stroke="#a1a1a6"
                      strokeWidth="1"
                    />
                    <rect
                      x="220"
                      y="82"
                      width="24"
                      height="40"
                      rx="3"
                      fill="#2d2d33"
                      stroke="#a1a1a6"
                      strokeWidth="1"
                    />
                    <path
                      d="M54 122 H266 L256 134 H64 Z"
                      fill="#19191b"
                      stroke="#a1a1a6"
                      strokeWidth="1.1"
                    />
                    <line x1="64" y1="134" x2="256" y2="134" stroke="#f59e0b" strokeWidth="3" />
                    <g
                      fill="#93939a"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="9"
                      textAnchor="middle"
                    >
                      <text x="88" y="149">
                        0
                      </text>
                      <text x="124" y="149">
                        1
                      </text>
                      <text x="160" y="149">
                        2
                      </text>
                      <text x="196" y="149">
                        3
                      </text>
                      <text x="232" y="149">
                        4
                      </text>
                    </g>
                  </svg>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Syllabus Coverage: 6 Modules */}
        <section className="lp-modules-section" id="modules">
          <div className="lp-container">
            <div className="lp-header-center">
              <div className="lp-eyebrow lp-mono">
                <span className="lp-eyebrow-sq" aria-hidden="true" />
                SYLLABUS COVERAGE
              </div>
              <h2 className="lp-section-heading">6 Modules. 29 Interactive Tools.</h2>
              <p className="lp-section-lead">
                Built around real university DSA curricula &mdash; not toy animations.
              </p>
            </div>

            <div className="lp-modules-grid">
              <button
                type="button"
                onClick={() => onOpenWorkbench("analysis")}
                className="lp-module-card lp-reveal-module"
                style={{ transitionDelay: "0ms" }}
              >
                <span className="lp-module-badge lp-mono">M1</span>
                <h3 className="lp-module-title">Analysis (2)</h3>
                <div className="lp-module-pills">
                  <span className="lp-module-pill">Big-O / Omega / Theta / little-o Curves</span>
                  <span className="lp-module-pill">Recursion &amp; Matrix Transpose</span>
                </div>
                <svg className="lp-module-art" viewBox="0 0 120 112" fill="none" aria-hidden="true">
                  <line
                    x1="16"
                    y1="92"
                    x2="108"
                    y2="92"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                    strokeOpacity="0.35"
                  />
                  <line
                    x1="16"
                    y1="24"
                    x2="16"
                    y2="92"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                    strokeOpacity="0.35"
                  />
                  <path
                    d="M16 86 L104 42"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                    strokeOpacity="0.5"
                  />
                  <path
                    className="lp-amber-accent"
                    d="M16 90 C46 88, 76 68, 104 22"
                    stroke="#f59e0b"
                    strokeWidth="1.6"
                  />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkbench("linear")}
                className="lp-module-card lp-reveal-module"
                style={{ transitionDelay: "60ms" }}
              >
                <span className="lp-module-badge lp-mono">M2</span>
                <h3 className="lp-module-title">Linear Structures (8)</h3>
                <div className="lp-module-pills">
                  <span className="lp-module-pill">Arrays</span>
                  <span className="lp-module-pill">Singly/Doubly/Circular Lists</span>
                  <span className="lp-module-pill">Stack &amp; Postfix</span>
                  <span className="lp-module-pill">Queue</span>
                  <span className="lp-module-pill">Deque</span>
                  <span className="lp-module-pill">Priority Queue</span>
                </div>
                <svg className="lp-module-art" viewBox="0 0 120 112" fill="none" aria-hidden="true">
                  <rect x="8" y="54" width="24" height="18" rx="3" stroke="#a1a1a6" strokeWidth="1.1" />
                  <rect
                    x="48"
                    y="54"
                    width="24"
                    height="18"
                    rx="3"
                    stroke="#a1a1a6"
                    strokeWidth="1.1"
                  />
                  <rect
                    x="88"
                    y="54"
                    width="24"
                    height="18"
                    rx="3"
                    stroke="#a1a1a6"
                    strokeWidth="1.1"
                  />
                  <g
                    className="lp-amber-accent"
                    stroke="#f59e0b"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="32" y1="63" x2="45" y2="63" />
                    <polyline points="42 60 45 63 42 66" />
                    <line x1="72" y1="63" x2="85" y2="63" />
                    <polyline points="82 60 85 63 82 66" />
                  </g>
                </svg>
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkbench("trees")}
                className="lp-module-card lp-reveal-module"
                style={{ transitionDelay: "120ms" }}
              >
                <span className="lp-module-badge lp-mono">M3</span>
                <h3 className="lp-module-title">Trees (4)</h3>
                <div className="lp-module-pills">
                  <span className="lp-module-pill">Tree Properties</span>
                  <span className="lp-module-pill">BST + Traversals</span>
                  <span className="lp-module-pill">AVL Rotations (LL/RR/LR/RL)</span>
                  <span className="lp-module-pill">Expression &amp; Reconstruction Trees</span>
                </div>
                <svg className="lp-module-art" viewBox="0 0 120 112" fill="none" aria-hidden="true">
                  <line x1="60" y1="30" x2="34" y2="62" stroke="#a1a1a6" strokeWidth="1.1" />
                  <line x1="60" y1="30" x2="86" y2="62" stroke="#a1a1a6" strokeWidth="1.1" />
                  <line x1="34" y1="62" x2="20" y2="90" stroke="#a1a1a6" strokeWidth="1.1" />
                  <line x1="34" y1="62" x2="48" y2="90" stroke="#a1a1a6" strokeWidth="1.1" />
                  <circle className="lp-amber-accent" cx="60" cy="30" r="8" fill="#f59e0b" />
                  <circle cx="34" cy="62" r="7" fill="#19191b" stroke="#a1a1a6" strokeWidth="1.1" />
                  <circle cx="86" cy="62" r="7" fill="#19191b" stroke="#a1a1a6" strokeWidth="1.1" />
                  <circle cx="20" cy="90" r="6" fill="#19191b" stroke="#a1a1a6" strokeWidth="1.1" />
                  <circle cx="48" cy="90" r="6" fill="#19191b" stroke="#a1a1a6" strokeWidth="1.1" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkbench("sorting")}
                className="lp-module-card lp-reveal-module"
                style={{ transitionDelay: "180ms" }}
              >
                <span className="lp-module-badge lp-mono">M4</span>
                <h3 className="lp-module-title">Sorting (5)</h3>
                <div className="lp-module-pills">
                  <span className="lp-module-pill">Selection</span>
                  <span className="lp-module-pill">Insertion</span>
                  <span className="lp-module-pill">Quick Sort (4 pivots)</span>
                  <span className="lp-module-pill">Merge Sort Tree</span>
                  <span className="lp-module-pill">Min/Max Heap Sort</span>
                </div>
                <svg className="lp-module-art" viewBox="0 0 120 112" fill="none" aria-hidden="true">
                  <rect
                    x="18"
                    y="34"
                    width="14"
                    height="62"
                    rx="2"
                    fill="#2d2d33"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                  />
                  <rect
                    x="38"
                    y="48"
                    width="14"
                    height="48"
                    rx="2"
                    fill="#2d2d33"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                  />
                  <rect
                    className="lp-amber-accent"
                    x="58"
                    y="24"
                    width="14"
                    height="72"
                    rx="2"
                    fill="#f59e0b"
                  />
                  <rect
                    x="78"
                    y="62"
                    width="14"
                    height="34"
                    rx="2"
                    fill="#2d2d33"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                  />
                  <rect
                    x="98"
                    y="76"
                    width="14"
                    height="20"
                    rx="2"
                    fill="#2d2d33"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                  />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkbench("searching")}
                className="lp-module-card lp-reveal-module"
                style={{ transitionDelay: "240ms" }}
              >
                <span className="lp-module-badge lp-mono">M5</span>
                <h3 className="lp-module-title">Search &amp; Hashing (3)</h3>
                <div className="lp-module-pills">
                  <span className="lp-module-pill">Linear Search</span>
                  <span className="lp-module-pill">Binary Search</span>
                  <span className="lp-module-pill">Chaining &amp; Probing</span>
                  <span className="lp-module-pill">Double &amp; Extendible</span>
                </div>
                <svg className="lp-module-art" viewBox="0 0 120 112" fill="none" aria-hidden="true">
                  <rect
                    x="16"
                    y="24"
                    width="88"
                    height="16"
                    rx="2"
                    stroke="#a1a1a6"
                    strokeWidth="1.1"
                  />
                  <line x1="45" y1="24" x2="45" y2="40" stroke="#a1a1a6" strokeWidth="1" />
                  <line x1="75" y1="24" x2="75" y2="40" stroke="#a1a1a6" strokeWidth="1" />
                  <line x1="30" y1="40" x2="30" y2="62" stroke="#a1a1a6" strokeWidth="1" />
                  <rect
                    x="22"
                    y="62"
                    width="16"
                    height="12"
                    rx="2"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                  />
                  <line x1="60" y1="40" x2="60" y2="62" stroke="#a1a1a6" strokeWidth="1" />
                  <rect
                    className="lp-amber-accent"
                    x="52"
                    y="62"
                    width="16"
                    height="12"
                    rx="2"
                    fill="#f59e0b"
                  />
                  <line x1="60" y1="74" x2="60" y2="86" stroke="#a1a1a6" strokeWidth="1" />
                  <rect
                    x="52"
                    y="86"
                    width="16"
                    height="12"
                    rx="2"
                    stroke="#a1a1a6"
                    strokeWidth="1"
                  />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkbench("graphs")}
                className="lp-module-card lp-reveal-module"
                style={{ transitionDelay: "300ms" }}
              >
                <span className="lp-module-badge lp-mono">M6</span>
                <h3 className="lp-module-title">Graphs (7)</h3>
                <div className="lp-module-pills">
                  <span className="lp-module-pill">Graph Builder</span>
                  <span className="lp-module-pill">BFS</span>
                  <span className="lp-module-pill">DFS</span>
                  <span className="lp-module-pill">Prim &amp; Kruskal MST</span>
                  <span className="lp-module-pill">Dijkstra</span>
                  <span className="lp-module-pill">Floyd-Warshall</span>
                  <span className="lp-module-pill">Warshall</span>
                </div>
                <svg className="lp-module-art" viewBox="0 0 120 112" fill="none" aria-hidden="true">
                  <path d="M24 78 Q56 96 94 74" stroke="#a1a1a6" strokeWidth="1.1" />
                  <path d="M24 78 Q40 34 72 30" stroke="#a1a1a6" strokeWidth="1.1" />
                  <path
                    className="lp-amber-accent"
                    d="M24 78 Q62 56 94 74"
                    stroke="#f59e0b"
                    strokeWidth="1.6"
                  />
                  <line x1="72" y1="30" x2="94" y2="74" stroke="#a1a1a6" strokeWidth="1.1" />
                  <circle cx="24" cy="78" r="6" fill="#19191b" stroke="#a1a1a6" strokeWidth="1.1" />
                  <circle cx="72" cy="30" r="6" fill="#19191b" stroke="#a1a1a6" strokeWidth="1.1" />
                  <circle className="lp-amber-accent" cx="94" cy="74" r="6" fill="#f59e0b" />
                </svg>
              </button>
            </div>
          </div>
        </section>

        {/* Student Pillars */}
        <section className="lp-pillars-section" id="features">
          <div className="lp-container">
            <div className="lp-header-center">
              <div className="lp-eyebrow lp-mono">
                <span className="lp-eyebrow-sq" aria-hidden="true" />
                BUILT FOR STUDENTS
              </div>
              <h2 className="lp-section-heading">Why students pick DSA Studio</h2>
              <p className="lp-section-lead">
                No accounts, no watermarks, no waiting &mdash; just the algorithm, running.
              </p>
            </div>

            <div className="lp-pillars-grid">
              <article className="lp-pillar-card">
                <div className="lp-pillar-icon" aria-hidden="true">
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2z" />
                  </svg>
                </div>
                <h3 className="lp-pillar-title">Your Own Inputs, Validated</h3>
                <p className="lp-pillar-copy">
                  Custom arrays, edge lists, matrices, and expressions with instant parser checks.
                </p>
              </article>

              <article className="lp-pillar-card">
                <div className="lp-pillar-icon" aria-hidden="true">
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9 12 11 14 15 10" />
                  </svg>
                </div>
                <h3 className="lp-pillar-title">Zero Cost &amp; Zero Accounts</h3>
                <p className="lp-pillar-copy">
                  Free to use for labs, exam prep, and study groups &mdash; no sign-up walls.
                </p>
              </article>

              <article className="lp-pillar-card">
                <div className="lp-pillar-icon" aria-hidden="true">
                  <CameraIcon size={32} />
                </div>
                <h3 className="lp-pillar-title">Privacy-First Photo Scanning</h3>
                <p className="lp-pillar-copy">
                  Uploaded screenshots are compressed in memory, analyzed on the fly, and never
                  stored.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Question Scanner Bento */}
        <section className="lp-scanner-section" id="scanner">
          <div className="lp-container">
            <div className="lp-header-center">
              <div className="lp-eyebrow lp-mono">
                <span className="lp-eyebrow-sq" aria-hidden="true" />
                QUESTION SCANNER
              </div>
              <h2 className="lp-section-heading">Snap it. Fix it. Run it.</h2>
              <p className="lp-section-lead">
                Photograph any DSA question and launch the right visualizer preloaded.
              </p>
            </div>

            <div className="lp-bento-grid lp-scanner-reveal">
              <div className="lp-bento-panel">
                <h3 className="lp-bento-title">Scan or paste</h3>
                <p className="lp-bento-copy">
                  Upload a screenshot or drop it with Ctrl+V. The question is read in seconds.
                </p>
                <div className="lp-drop-zone">
                  <button
                    type="button"
                    onClick={onOpenScanner}
                    className="lp-scan-ring-btn"
                    aria-label="Open Scan Question modal"
                  >
                    <CameraIcon size={18} />
                  </button>
                </div>
              </div>

              <div className="lp-bento-panel">
                <h3 className="lp-bento-title">Live preview</h3>
                <p className="lp-bento-copy">
                  Every scanned value appears cleanly. Fix any misread number before running.
                </p>

                <div className="lp-scanner-stage">
                  <div className="lp-corner-frame left" aria-hidden="true">
                    <span className="lp-corner-v" />
                    <span className="lp-corner-h" />
                    <span className="lp-corner-sq" />
                  </div>

                  <div
                    className="lp-phone-frame"
                    role="img"
                    aria-label="Mobile preview of scanned Merge Sort question"
                  >
                    <div className="lp-phone-notch" />
                    <div className="lp-phone-card">
                      <div className="lp-phone-card-title">Merge Sort</div>
                      <div className="lp-phone-bars">
                        <span style={{ height: "56%" }} />
                        <span style={{ height: "32%" }} />
                        <span style={{ height: "82%" }} />
                        <span style={{ height: "64%" }} />
                        <span style={{ height: "24%" }} />
                        <span style={{ height: "70%" }} />
                      </div>
                      <div className="lp-phone-meta lp-mono">42, 17, 65, 28, 9</div>
                    </div>
                    <div className="lp-phone-home" />
                  </div>

                  <div className="lp-corner-frame right" aria-hidden="true">
                    <span className="lp-corner-v" />
                    <span className="lp-corner-h" />
                    <span className="lp-corner-sq" />
                  </div>
                </div>

                <button type="button" onClick={onOpenScanner} className="lp-run-btn">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                  Try Question Scanner
                </button>
              </div>

              <div className="lp-bento-panel lp-bento-launch">
                <h3 className="lp-bento-title">One-click launch</h3>
                <p className="lp-bento-copy">
                  The matching visualizer opens with your data already loaded.
                </p>

                <div className="lp-token-strip-wrap">
                  <div className="lp-token-row lp-mono" aria-label="Parsed array values">
                    <span className="lp-token-chip">3</span>
                    <span className="lp-token-chip">9</span>
                    <span className="lp-token-chip">1</span>
                    <span className="lp-token-chip is-highlight">2</span>
                    <span className="lp-token-chip">10</span>
                    <span className="lp-token-chip">8</span>
                    <span className="lp-token-chip">16</span>
                  </div>
                </div>

                <p className="lp-bento-note">
                  Outside the 29 visualizers? Gemini Hint gives a concise approach and points you to
                  the closest tool.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="lp-cta-section">
          <div className="lp-container">
            <div className="lp-cta-frame lp-cta-reveal">
              <span className="lp-cta-top-rule" aria-hidden="true" />
              <h2 className="lp-section-heading">Ready to trace your next problem?</h2>
              <p className="lp-section-lead">
                Open the workbench or scan a question &mdash; no install, no account.
              </p>
              <div className="lp-cta-actions">
                <button
                  type="button"
                  onClick={() => onOpenWorkbench()}
                  className="lp-btn lp-btn-primary"
                >
                  Open Workbench <span className="lp-arrow" aria-hidden="true">&rarr;</span>
                </button>
                <button type="button" onClick={onOpenScanner} className="lp-btn lp-btn-ghost">
                  Scan a Question
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div className="lp-brand">
            <BrandGridIcon size={24} />
            <span className="lp-brand-name">DSA Studio (Vistruct)</span>
          </div>

          <div className="lp-footer-center">Open-source MIT &middot; Built for learners</div>

          <div className="lp-footer-right">
            <a
              href="https://github.com/dommetipavan26-tech/DSA"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
            <span>&copy; 2026 DSA Studio</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
