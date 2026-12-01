import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Binary,
  Clock,
  Compass,
  GitBranch,
  Layers,
  Moon,
  Network,
  Sun,
  X,
} from "lucide-react";
import {
  CATEGORIES,
  TOPICS,
  VALID_TOPIC_IDS,
  type CategoryId,
  type TopicId,
} from "./data/syllabus";
import { useCollapsibleSidebar } from "./hooks/useCollapsibleSidebar";
import {
  CollapsibleSidebar,
  SidebarTriggerButton,
  type SidebarSection,
} from "./components/ui/CollapsibleSidebar";
import { AnimatedGroup } from "./components/ui/motion-primitives";
import { MorphingPillTabs } from "./components/ui/primitives-21st";
import { HeroSpecimen } from "./components/ui/hero-specimen";
import { AnalysisSectionRouter } from "./visualizers/AnalysisVisualizer";
import { LinearSectionRouter } from "./visualizers/LinearVisualizer";
import { TreeSectionRouter } from "./visualizers/TreeVisualizer";
import { GraphSectionRouter } from "./visualizers/GraphVisualizer";
import { SortingVisualizer } from "./visualizers/SortingVisualizer";
import { SearchHashSectionRouter } from "./visualizers/SearchHashVisualizer";

type ThemeMode = "dark" | "light";

const THEME_STORAGE_KEY = "dsa-studio-theme";
const RECENT_STORAGE_KEY = "dsa-studio-recent-topics";
const DEFAULT_RECENT_TOPICS: TopicId[] = ["quick-sort", "binary-tree", "dijkstra"];

const CATEGORY_ICON: Record<Exclude<CategoryId, "all">, React.ReactNode> = {
  analysis: <Activity className="h-4 w-4" strokeWidth={1.6} />,
  linear: <Layers className="h-4 w-4" strokeWidth={1.6} />,
  trees: <GitBranch className="h-4 w-4" strokeWidth={1.6} />,
  sorting: <BarChart3 className="h-4 w-4" strokeWidth={1.6} />,
  searching: <Binary className="h-4 w-4" strokeWidth={1.6} />,
  graphs: <Network className="h-4 w-4" strokeWidth={1.6} />,
};

function readTopicFromHash(): TopicId {
  if (typeof window === "undefined") return "home";
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  if (!raw || raw === "syllabus-grid") return "home";
  return VALID_TOPIC_IDS.has(raw) ? (raw as TopicId) : "home";
}

function readInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  return "dark";
}

function readInitialRecentTopics(): TopicId[] {
  if (typeof window === "undefined") return DEFAULT_RECENT_TOPICS;
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return DEFAULT_RECENT_TOPICS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter(
        (id): id is TopicId => typeof id === "string" && id !== "home" && VALID_TOPIC_IDS.has(id)
      );
      if (valid.length > 0) return valid.slice(0, 4);
    }
  } catch {
    // Fallback to default recent list if storage is unavailable or malformed.
  }
  return DEFAULT_RECENT_TOPICS;
}

function BrandMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2" y="10" width="4" height="8" rx="1" fill="#93939a" />
      <rect x="8" y="3" width="4" height="15" rx="1" fill="#f59e0b" />
      <rect x="14" y="7" width="4" height="11" rx="1" fill="currentColor" />
    </svg>
  );
}

export function App() {
  const [activeTopic, setActiveTopic] = useState<TopicId>(() => readTopicFromHash());
  const [homeCategory, setHomeCategory] = useState<CategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [recentTopicIds, setRecentTopicIds] = useState<TopicId[]>(readInitialRecentTopics);

  // Collapsed by default (no side rail); expands on hover/focus/pin with 180ms close delay.
  const sidebar = useCollapsibleSidebar({
    defaultPinned: false,
    hoverCloseDelayMs: 180,
  });

  const isMac = useMemo(
    () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform),
    []
  );

  // Sync light/dark theme attribute, root class, theme-color meta, and persistence.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.toggle("dark", theme === "dark");
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "dark" ? "#141415" : "#faf9f5");
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures.
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const currentMeta = useMemo(
    () => TOPICS.find((t) => t.id === activeTopic) ?? null,
    [activeTopic]
  );

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOPICS.filter((t) => {
      const catMatch = homeCategory === "all" || t.category === homeCategory;
      const qMatch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.moduleTag.toLowerCase().includes(q) ||
        t.tags.some((tg) => tg.toLowerCase().includes(q));
      return catMatch && qMatch;
    });
  }, [homeCategory, searchQuery]);

  const navigateTopic = useCallback(
    (id: TopicId) => {
      setActiveTopic(id);
      sidebar.setMobileOpen(false);
      if (id !== "home") {
        setRecentTopicIds((prev) => {
          const next = [id, ...prev.filter((item) => item !== id)].slice(0, 4);
          try {
            window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage failures.
          }
          return next;
        });
      }
      const nextHash = id === "home" ? "#/" : `#/${id}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, "", nextHash);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [sidebar]
  );

  // Sync browser Back / Forward / hash navigation.
  useEffect(() => {
    const onHashOrPop = () => {
      setActiveTopic(readTopicFromHash());
      sidebar.setMobileOpen(false);
    };
    window.addEventListener("hashchange", onHashOrPop);
    window.addEventListener("popstate", onHashOrPop);
    return () => {
      window.removeEventListener("hashchange", onHashOrPop);
      window.removeEventListener("popstate", onHashOrPop);
    };
  }, [sidebar]);

  // Ctrl/Cmd + K opens sidebar and focuses topic search.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (sidebar.isTapMode) {
          sidebar.setMobileOpen(true);
        } else {
          sidebar.setPinned(true);
        }
        window.requestAnimationFrame(() => {
          const el = document.getElementById("sidebar-search-input");
          el?.focus();
        });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [sidebar]);

  // Build Recent + Module sections for the reusable CollapsibleSidebar.
  const sidebarSections: SidebarSection[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: SidebarSection[] = [];

    if (!q && recentTopicIds.length > 0) {
      const recentItems = recentTopicIds
        .map((id) => TOPICS.find((t) => t.id === id))
        .filter((t): t is (typeof TOPICS)[number] => Boolean(t))
        .map((topic) => ({
          id: `recent-${topic.id}`,
          label: topic.title,
          badge: topic.moduleTag.replace("Module ", "M"),
          active: activeTopic === topic.id,
          onClick: () => navigateTopic(topic.id),
        }));

      if (recentItems.length > 0) {
        list.push({
          id: "recent",
          label: "Recent",
          badge: `${recentItems.length}`,
          icon: <Clock className="h-4 w-4" strokeWidth={1.6} />,
          items: recentItems,
        });
      }
    }

    for (const cat of CATEGORIES) {
      const catTopics = TOPICS.filter(
        (t) =>
          t.category === cat.id &&
          (!q ||
            t.title.toLowerCase().includes(q) ||
            t.shortDesc.toLowerCase().includes(q) ||
            t.moduleTag.toLowerCase().includes(q) ||
            t.tags.some((tg) => tg.toLowerCase().includes(q)))
      );
      if (!catTopics.length) continue;

      list.push({
        id: cat.id,
        label: cat.label,
        badge: cat.moduleCode.replace("Module ", "M"),
        icon: CATEGORY_ICON[cat.id],
        items: catTopics.map((topic) => ({
          id: topic.id,
          label: topic.title,
          active: activeTopic === topic.id,
          onClick: () => navigateTopic(topic.id),
        })),
      });
    }

    return list;
  }, [searchQuery, recentTopicIds, activeTopic, navigateTopic]);

  const renderActiveVisualizer = () => {
    if (!currentMeta) return null;
    switch (currentMeta.category) {
      case "analysis":
        return <AnalysisSectionRouter topicId={currentMeta.id} />;
      case "linear":
        return <LinearSectionRouter topicId={currentMeta.id} />;
      case "trees":
        return <TreeSectionRouter topicId={currentMeta.id} />;
      case "sorting":
        return <SortingVisualizer topicId={currentMeta.id} onSelectTopic={navigateTopic} />;
      case "searching":
        return <SearchHashSectionRouter topicId={currentMeta.id} />;
      case "graphs":
        return <GraphSectionRouter topicId={currentMeta.id} />;
    }
  };

  const showHeaderBrand = sidebar.isTapMode || !sidebar.isPinned;

  return (
    <div className="flex min-h-screen bg-[var(--surface-page)] text-[var(--text-primary)]">
      {/* Reusable Claude-style Collapsible Sidebar Drawer */}
      <CollapsibleSidebar
        controller={sidebar}
        navLabel="Syllabus navigation"
        logo={{
          icon: <BrandMark />,
          title: "DSA Studio",
          onClick: () => navigateTopic("home"),
        }}
        primaryAction={{
          label: "Overview",
          icon: <Compass className="h-4 w-4 text-[var(--sidebar-accent)]" strokeWidth={1.65} />,
          active: activeTopic === "home",
          onClick: () => navigateTopic("home"),
        }}
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: "Filter topics",
          shortcutLabel: isMac ? "⌘K" : "Ctrl K",
          inputId: "sidebar-search-input",
          ariaLabel: "Filter syllabus topics",
        }}
        sections={sidebarSections}
        emptyState={
          <div className="mt-4 rounded-xl border border-[var(--sidebar-border)] bg-[var(--sidebar-surface)] p-4 text-center">
            <p className="text-xs text-[var(--sidebar-text-secondary)]">
              No topics match &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-2 text-xs font-medium text-[var(--sidebar-accent-text)] hover:underline cursor-pointer"
            >
              Clear filter
            </button>
          </div>
        }
      />

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar: Simple sidebar button beside DSA Studio */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface-page)]/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            {showHeaderBrand && (
              <>
                <SidebarTriggerButton controller={sidebar} />
                <button
                  type="button"
                  onClick={() => navigateTopic("home")}
                  className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap cursor-pointer"
                >
                  <BrandMark />
                  <span className="text-base font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                    DSA Studio
                  </span>
                </button>
              </>
            )}
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5 sm:gap-3">
            {currentMeta ? (
              <div className="flex min-w-0 items-center gap-2 text-xs text-[var(--text-muted)]">
                <span className="hidden shrink-0 font-mono sm:inline">{currentMeta.moduleTag}</span>
                <span className="hidden shrink-0 sm:inline">·</span>
                <span className="truncate font-medium text-[var(--text-secondary)]">
                  {currentMeta.title}
                </span>
              </div>
            ) : (
              <div className="hidden items-center gap-2 text-xs text-[var(--text-muted)] sm:flex">
                <span className="font-mono">29 topics</span>
                <span>·</span>
                <span>6 modules</span>
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" strokeWidth={1.6} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
            {activeTopic === "home" ? (
              <div className="space-y-12">
                {/* Asymmetric Split Hero */}
                <section className="grid grid-cols-1 items-center gap-8 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:gap-12">
                  <div>
                    <h1 className="text-4xl font-medium tracking-[-0.025em] leading-[1.06] text-[var(--text-primary)] sm:text-5xl">
                      Step through data structures and algorithms
                    </h1>
                    <p className="mt-4 max-w-[34rem] text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                      Supply your own arrays, trees, graphs, or expressions and watch pointers,
                      rotations, and comparisons update one step at a time
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigateTopic("quick-sort")}
                        className="inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--primary-btn-bg)] px-5 text-sm font-medium text-[var(--primary-btn-text)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--primary-btn-hover)] active:scale-[0.98] cursor-pointer"
                      >
                        Start with Quick Sort
                        <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          document
                            .getElementById("syllabus-grid")
                            ?.scrollIntoView({ behavior: "smooth" })
                        }
                        className="inline-flex h-11 items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--surface-raised-hover)] cursor-pointer"
                      >
                        Browse 29 topics
                      </button>
                    </div>
                  </div>

                  <HeroSpecimen onOpenTopic={navigateTopic} />
                </section>

                {/* Syllabus Section */}
                <section id="syllabus-grid" className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-baseline gap-3">
                      <h2 className="text-lg font-medium text-[var(--text-primary)]">
                        Syllabus workbench
                      </h2>
                      <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        {filteredTopics.length} topics
                      </span>
                      {searchQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-xs text-[var(--accent-text)] cursor-pointer"
                        >
                          Filter: &ldquo;{searchQuery.trim()}&rdquo;
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <MorphingPillTabs
                      layoutId="home-cat-tabs"
                      surface="shell"
                      value={homeCategory}
                      onChange={setHomeCategory}
                      options={[
                        { id: "all", label: "All topics" },
                        { id: "analysis", label: "Analysis" },
                        { id: "linear", label: "Linear DS" },
                        { id: "trees", label: "Trees" },
                        { id: "sorting", label: "Sorting" },
                        { id: "searching", label: "Search & Hash" },
                        { id: "graphs", label: "Graphs" },
                      ]}
                    />
                  </div>

                  {filteredTopics.length === 0 ? (
                    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-card)] p-10 text-center">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        No matching topics found
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Try a different keyword or reset the active category filter.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setHomeCategory("all");
                        }}
                        className="mt-4 inline-flex h-9 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-raised)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-raised-hover)] cursor-pointer"
                      >
                        Reset filters
                      </button>
                    </div>
                  ) : (
                    <AnimatedGroup
                      key={`${homeCategory}-${searchQuery}`}
                      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
                    >
                      {filteredTopics.map((topic) => (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => navigateTopic(topic.id)}
                          className="group flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-card)] p-5 text-left transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--surface-card-hover)] cursor-pointer"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[var(--text-muted)]">
                                  {CATEGORY_ICON[topic.category]}
                                </span>
                                <span className="font-mono text-xs text-[var(--text-muted)]">
                                  {topic.moduleTag}
                                </span>
                              </div>
                              <ArrowRight
                                className="h-4 w-4 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                                strokeWidth={1.5}
                              />
                            </div>

                            <h3 className="mt-3 text-base font-medium text-[var(--text-primary)]">
                              {topic.title}
                            </h3>
                            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                              {topic.shortDesc.replace(/\.$/, "")}
                            </p>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-1.5">
                            {topic.tags.map((tg) => (
                              <span
                                key={tg}
                                className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-deep)] px-2 py-0.5 font-mono text-xs text-[var(--text-muted)]"
                              >
                                {tg}
                              </span>
                            ))}
                          </div>
                        </button>
                      ))}
                    </AnimatedGroup>
                  )}
                </section>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Topic Page Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <button
                        type="button"
                        onClick={() => navigateTopic("home")}
                        className="transition-colors duration-150 hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        All topics
                      </button>
                      <span>/</span>
                      <span className="font-mono text-[var(--accent-text)]">
                        {currentMeta?.moduleTag}
                      </span>
                    </div>
                    <h1 className="mt-1 text-3xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
                      {currentMeta?.title}
                    </h1>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      {currentMeta?.shortDesc.replace(/\.$/, "")}
                    </p>
                  </div>
                </div>

                {renderActiveVisualizer()}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
