import React, { useRef } from "react";
import { PanelLeft, Search, X } from "lucide-react";
import { cn } from "../../lib/utils";
import {
  useCollapsibleSidebar,
  type UseCollapsibleSidebarOptions,
} from "../../hooks/useCollapsibleSidebar";

export interface SidebarItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string;
  active?: boolean;
  onClick: () => void;
}

export interface SidebarSection {
  id: string;
  label: string;
  badge?: string;
  icon: React.ReactNode;
  items: SidebarItem[];
}

export interface SidebarLogo {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onClick?: () => void;
}

export interface SidebarPrimaryAction {
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  shortcut?: string;
  onClick: () => void;
}

export interface SidebarSearchConfig {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  shortcutLabel?: string;
  inputId?: string;
  ariaLabel?: string;
}

export type CollapsibleSidebarController = ReturnType<typeof useCollapsibleSidebar>;

export interface SidebarTriggerButtonProps {
  controller: CollapsibleSidebarController;
  className?: string;
}

/**
 * Simple top-bar sidebar toggle button that sits beside the brand title.
 * Shares hover & focus handlers with the sliding drawer as one unified region.
 */
export function SidebarTriggerButton({ controller, className }: SidebarTriggerButtonProps) {
  const {
    navId,
    triggerRef,
    panelRef,
    isExpanded,
    isPinned,
    toggleLabel,
    handleToggleClick,
    handleRegionEnter,
    handleRegionLeave,
    handleRegionFocusCapture,
    handleRegionBlurCapture,
  } = controller;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    // Allow keyboard Tab from the header toggle directly into the expanded drawer items.
    if (e.key === "Tab" && !e.shiftKey && isExpanded && panelRef.current) {
      const firstFocusable = panelRef.current.querySelector<HTMLElement>(
        'button:not([disabled]):not([data-csb-drawer-toggle="true"]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      );
      if (firstFocusable) {
        e.preventDefault();
        firstFocusable.focus();
      }
    }
  };

  return (
    <button
      ref={triggerRef}
      type="button"
      onClick={handleToggleClick}
      onMouseEnter={handleRegionEnter}
      onMouseLeave={handleRegionLeave}
      onFocus={handleRegionFocusCapture}
      onBlur={handleRegionBlurCapture}
      onKeyDown={handleKeyDown}
      aria-expanded={isExpanded}
      aria-controls={navId}
      aria-label={toggleLabel}
      title={toggleLabel}
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer",
        isPinned
          ? "bg-[var(--sidebar-accent-bg)] text-[var(--sidebar-accent-text)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)]",
        className
      )}
    >
      <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.65} />
    </button>
  );
}

export interface CollapsibleSidebarProps extends UseCollapsibleSidebarOptions {
  /** Optional external controller shared with <SidebarTriggerButton /> in header */
  controller?: CollapsibleSidebarController;
  /** Brand mark and title displayed at the top of the expanded sidebar */
  logo: SidebarLogo;
  /** Primary action button near the top (e.g. "New chat" or "Overview") */
  primaryAction: SidebarPrimaryAction;
  /** Optional filter/search input inside the sidebar */
  search?: SidebarSearchConfig;
  /** Navigation sections (e.g. Recent items + categorized modules) */
  sections: SidebarSection[];
  /** Empty state displayed when search/filter yields no matches */
  emptyState?: React.ReactNode;
  /** Accessible label for the <nav> element */
  navLabel?: string;
}

export function CollapsibleSidebar({
  controller: externalController,
  logo,
  primaryAction,
  search,
  sections,
  emptyState,
  navLabel = "Primary sidebar navigation",
  ...hookOptions
}: CollapsibleSidebarProps) {
  const internalController = useCollapsibleSidebar(hookOptions);
  const controller = externalController ?? internalController;
  const searchInputRef = useRef<HTMLInputElement>(null);

  const {
    navId,
    panelRef,
    isPinned,
    isExpanded,
    isOverlay,
    isTapMode,
    toggleLabel,
    closeTransient,
    handleToggleClick,
    handleRegionEnter,
    handleRegionLeave,
    handleRegionFocusCapture,
    handleRegionBlurCapture,
  } = controller;

  const handleItemActivate = (action: () => void) => {
    action();
    if (isTapMode) {
      closeTransient(false);
    }
  };

  return (
    <>
      {/* Desktop layout spacer: 0px when collapsed/hovered (no side rail, no jump),
          smoothly widens to 280px only when pinned open. */}
      <div
        aria-hidden="true"
        data-pinned={!isTapMode && isPinned ? "true" : "false"}
        className="csb-spacer hidden md:block"
      />

      {/* Backdrop overlay for tap-to-toggle mode (touch devices or < 768px) */}
      {isTapMode && isExpanded && (
        <div
          aria-hidden="true"
          onClick={() => closeTransient(false)}
          className="csb-backdrop fixed inset-0 z-30 transition-opacity duration-200"
          style={{ backgroundColor: "var(--sidebar-backdrop)" }}
        />
      )}

      {/* Unified Hover & Focus Sliding Sidebar Drawer */}
      <aside
        ref={panelRef}
        aria-label={navLabel}
        aria-hidden={!isExpanded}
        data-expanded={isExpanded ? "true" : "false"}
        data-pinned={isPinned ? "true" : "false"}
        data-overlay={isOverlay ? "true" : "false"}
        onMouseEnter={handleRegionEnter}
        onMouseLeave={handleRegionLeave}
        onFocusCapture={handleRegionFocusCapture}
        onBlurCapture={handleRegionBlurCapture}
        className="csb-panel flex flex-col"
      >
        {/* Top Header inside expanded sidebar: Toggle button + Logo aligned with page header */}
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-[var(--sidebar-border)] px-4 lg:px-6">
          <button
            type="button"
            data-csb-drawer-toggle="true"
            onClick={handleToggleClick}
            aria-expanded={isExpanded}
            aria-controls={navId}
            aria-label={toggleLabel}
            title={toggleLabel}
            tabIndex={isExpanded && (isPinned || isTapMode) ? 0 : -1}
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer",
              isPinned && !isTapMode
                ? "bg-[var(--sidebar-accent-bg)] text-[var(--sidebar-accent-text)]"
                : "text-[var(--sidebar-text-secondary)] hover:bg-[var(--sidebar-surface-hover)] hover:text-[var(--sidebar-text)]"
            )}
          >
            <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.65} />
          </button>

          <button
            type="button"
            onClick={() => logo.onClick && handleItemActivate(logo.onClick)}
            tabIndex={isExpanded && (isPinned || isTapMode) ? 0 : -1}
            className="csb-label flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left transition-colors duration-150 hover:text-[var(--sidebar-accent-text)] cursor-pointer"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center">
              {logo.icon}
            </span>
            <span className="truncate text-base font-semibold tracking-[-0.01em] text-[var(--sidebar-text)] whitespace-nowrap">
              {logo.title}
            </span>
          </button>
        </div>

        {/* Primary Action ("Overview") + Search Filter */}
        <div className="shrink-0 space-y-2.5 border-b border-[var(--sidebar-border)] p-3">
          <button
            type="button"
            onClick={() => handleItemActivate(primaryAction.onClick)}
            tabIndex={isExpanded ? 0 : -1}
            className={cn(
              "csb-label flex h-9 w-full items-center gap-2.5 rounded-lg border px-2.5 text-left text-sm transition-colors duration-150 cursor-pointer",
              primaryAction.active
                ? "border-[var(--sidebar-border-strong)] bg-[var(--sidebar-surface-active)] font-medium text-[var(--sidebar-text)]"
                : "border-[var(--sidebar-border)] bg-[var(--sidebar-surface)] text-[var(--sidebar-text-secondary)] hover:border-[var(--sidebar-border-strong)] hover:bg-[var(--sidebar-surface-hover)] hover:text-[var(--sidebar-text)]"
            )}
          >
            <span className="flex w-4 shrink-0 items-center justify-center">
              {primaryAction.icon}
            </span>
            <span className="flex-1 truncate whitespace-nowrap">{primaryAction.label}</span>
            {primaryAction.shortcut && (
              <kbd className="shrink-0 rounded border border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--sidebar-text-muted)]">
                {primaryAction.shortcut}
              </kbd>
            )}
          </button>

          {search && (
            <div className="csb-label relative flex h-9 items-center rounded-lg border border-[var(--sidebar-border)] bg-[var(--sidebar-surface)] transition-colors duration-150 focus-within:border-[var(--sidebar-accent)]">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--sidebar-text-muted)]"
                strokeWidth={1.6}
              />
              <input
                ref={searchInputRef}
                id={search.inputId}
                value={search.value}
                onChange={(e) => search.onChange(e.target.value)}
                placeholder={search.placeholder ?? "Filter..."}
                aria-label={search.ariaLabel ?? search.placeholder ?? "Search"}
                tabIndex={isExpanded ? 0 : -1}
                className="h-full w-full bg-transparent pl-9 pr-14 text-xs text-[var(--sidebar-text)] placeholder:text-[var(--sidebar-text-muted)] outline-none"
              />
              {search.value ? (
                <button
                  type="button"
                  onClick={() => {
                    search.onChange("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear filter"
                  tabIndex={isExpanded ? 0 : -1}
                  className="absolute right-2 flex h-5 w-5 items-center justify-center rounded text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-surface-hover)] hover:text-[var(--sidebar-text)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              ) : (
                search.shortcutLabel && (
                  <kbd className="pointer-events-none absolute right-2 rounded border border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--sidebar-text-muted)]">
                    {search.shortcutLabel}
                  </kbd>
                )
              )}
            </div>
          )}
        </div>

        {/* Navigation Sections (Recent + Syllabus Modules) */}
        <nav
          id={navId}
          aria-label={navLabel}
          className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
        >
          {sections.length === 0 && emptyState ? (
            <div className="csb-label">{emptyState}</div>
          ) : (
            <div className="space-y-5">
              {sections.map((section) => (
                <div key={section.id} className="space-y-1.5">
                  <div className="csb-label flex items-center justify-between gap-2 px-2.5 text-xs font-medium text-[var(--sidebar-text-muted)]">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="flex w-4 shrink-0 items-center justify-center">
                        {section.icon}
                      </span>
                      <span className="truncate whitespace-nowrap">{section.label}</span>
                    </span>
                    {section.badge && (
                      <span className="shrink-0 font-mono text-[10px] opacity-80">
                        {section.badge}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    {section.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleItemActivate(item.onClick)}
                        tabIndex={isExpanded ? 0 : -1}
                        className={cn(
                          "csb-label flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13px] transition-colors duration-150 cursor-pointer",
                          item.active
                            ? "bg-[var(--sidebar-surface-active)] font-medium text-[var(--sidebar-text)]"
                            : "text-[var(--sidebar-text-secondary)] hover:bg-[var(--sidebar-surface-hover)] hover:text-[var(--sidebar-text)]"
                        )}
                      >
                        <span className="flex w-2.5 shrink-0 items-center justify-center">
                          {item.icon ?? (
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full transition-colors duration-150",
                                item.active
                                  ? "bg-[var(--sidebar-accent)]"
                                  : "bg-[var(--sidebar-text-muted)]/45"
                              )}
                            />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 truncate whitespace-nowrap">
                          {item.label}
                        </span>
                        {item.badge && (
                          <span className="shrink-0 font-mono text-[10px] text-[var(--sidebar-text-muted)]">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </nav>
      </aside>
    </>
  );
}
