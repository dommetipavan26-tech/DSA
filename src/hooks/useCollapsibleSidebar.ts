import type React from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

export interface UseCollapsibleSidebarOptions {
  /** Initial pinned state on desktop (false = collapsed by default) */
  defaultPinned?: boolean;
  /** Optional controlled pinned state */
  pinned?: boolean;
  onPinnedChange?: (pinned: boolean) => void;
  /** Optional controlled tap/mobile open state */
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
  /** Close-delay timer duration in ms (150-200ms recommended to prevent flicker) */
  hoverCloseDelayMs?: number;
}

export function useCollapsibleSidebar({
  defaultPinned = false,
  pinned: controlledPinned,
  onPinnedChange,
  mobileOpen: controlledMobileOpen,
  onMobileOpenChange,
  hoverCloseDelayMs = 180,
}: UseCollapsibleSidebarOptions = {}) {
  const navId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  // Holds the active close-delay timeout ID so re-entry cancels collapse cleanly.
  const closeTimerRef = useRef<number | null>(null);

  // Prevents the drawer from bouncing back open under a stationary cursor
  // right after clicking to unpin; cleared once the pointer actually moves off the trigger.
  const waitForPointerExitRef = useRef(false);

  // Distinguishes keyboard Tab navigation from pointer click focus.
  const keyboardModalityRef = useRef(false);
  const suppressFocusOpenRef = useRef(false);

  const [internalPinned, setInternalPinned] = useState(defaultPinned);
  const isPinned = controlledPinned !== undefined ? controlledPinned : internalPinned;

  const [internalMobileOpen, setInternalMobileOpen] = useState(false);
  const isMobileOpen =
    controlledMobileOpen !== undefined ? controlledMobileOpen : internalMobileOpen;

  const [isHovered, setIsHovered] = useState(false);
  const [isFocusExpanded, setIsFocusExpanded] = useState(false);

  // Detect touch-only devices (@media (hover: none)) and mobile viewports (< 768px).
  const [isTouchDevice, setIsTouchDevice] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(hover: none)").matches : false
  );
  const [isNarrowViewport, setIsNarrowViewport] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 767px)").matches : false
  );

  const isTapMode = isTouchDevice || isNarrowViewport;

  const setPinned = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === "function" ? next(isPinned) : next;
      if (controlledPinned === undefined) {
        setInternalPinned(resolved);
      }
      onPinnedChange?.(resolved);
    },
    [controlledPinned, isPinned, onPinnedChange]
  );

  const setMobileOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === "function" ? next(isMobileOpen) : next;
      if (controlledMobileOpen === undefined) {
        setInternalMobileOpen(resolved);
      }
      onMobileOpenChange?.(resolved);
    },
    [controlledMobileOpen, isMobileOpen, onMobileOpenChange]
  );

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hoverMq = window.matchMedia("(hover: none)");
    const widthMq = window.matchMedia("(max-width: 767px)");

    const updateMedia = () => {
      const touch = hoverMq.matches;
      const narrow = widthMq.matches;
      setIsTouchDevice(touch);
      setIsNarrowViewport(narrow);
      if (touch || narrow) {
        clearCloseTimer();
        setIsHovered(false);
      }
    };

    updateMedia();
    hoverMq.addEventListener("change", updateMedia);
    widthMq.addEventListener("change", updateMedia);
    return () => {
      hoverMq.removeEventListener("change", updateMedia);
      widthMq.removeEventListener("change", updateMedia);
    };
  }, [clearCloseTimer]);

  useEffect(() => {
    const onPointerDown = () => {
      keyboardModalityRef.current = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") {
        keyboardModalityRef.current = true;
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!waitForPointerExitRef.current) return;
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) {
        waitForPointerExitRef.current = false;
        return;
      }
      const insideTrigger =
        e.clientX >= rect.left - 2 &&
        e.clientX <= rect.right + 2 &&
        e.clientY >= rect.top - 2 &&
        e.clientY <= rect.bottom + 2;
      if (!insideTrigger) {
        waitForPointerExitRef.current = false;
      }
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("mousemove", onMouseMove, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("mousemove", onMouseMove, true);
    };
  }, []);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  // Effective open state across hover, keyboard focus, desktop pin, and mobile tap.
  const isExpanded = isTapMode ? isMobileOpen : isPinned || isHovered || isFocusExpanded;
  const isOverlay = isTapMode ? isMobileOpen : isExpanded && !isPinned;

  /* --------------------------------------------------------------------------
     Unified Hover Region + Close-Delay Timer (180ms)
     --------------------------------------------------------------------------
     Both the header toggle button (`triggerRef`) and the sliding drawer
     (`panelRef`) share `handleRegionEnter` and `handleRegionLeave`, treating
     them as one continuous hover region with zero gaps.

     - Leaving either element starts a 180ms close timer instead of snapping shut.
     - Entering the drawer (or moving back to the toggle button) before 180ms
       elapses calls `clearCloseTimer()`, cancelling collapse with no flicker.
     -------------------------------------------------------------------------- */
  const handleRegionEnter = useCallback(() => {
    if (isTapMode) return;
    if (waitForPointerExitRef.current) return;
    clearCloseTimer();
    setIsHovered(true);
  }, [isTapMode, clearCloseTimer]);

  const handleRegionLeave = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (isTapMode) return;

      // If pointer moved directly into the paired region (trigger <-> panel), stay open.
      const related = e.relatedTarget as Node | null;
      if (
        related &&
        (panelRef.current?.contains(related) || triggerRef.current?.contains(related))
      ) {
        clearCloseTimer();
        return;
      }

      clearCloseTimer();
      closeTimerRef.current = window.setTimeout(() => {
        setIsHovered(false);
        closeTimerRef.current = null;
      }, hoverCloseDelayMs);
    },
    [isTapMode, clearCloseTimer, hoverCloseDelayMs]
  );

  // Clicking either the header toggle button or the drawer's toggle button pins/unpins.
  const handleToggleClick = useCallback(() => {
    clearCloseTimer();

    if (isTapMode) {
      setMobileOpen((prev) => !prev);
      return;
    }

    if (isPinned) {
      // Wait until the pointer actually moves away from the trigger before allowing hover-open again.
      waitForPointerExitRef.current = true;
      setPinned(false);
      setIsHovered(false);
      setIsFocusExpanded(false);
    } else {
      waitForPointerExitRef.current = false;
      setPinned(true);
    }
  }, [clearCloseTimer, isTapMode, isPinned, setMobileOpen, setPinned]);

  const closeTransient = useCallback(
    (returnFocusToTrigger = false) => {
      clearCloseTimer();
      setIsHovered(false);
      setIsFocusExpanded(false);
      setMobileOpen(false);

      if (
        returnFocusToTrigger &&
        (panelRef.current?.contains(document.activeElement) ||
          triggerRef.current === document.activeElement)
      ) {
        suppressFocusOpenRef.current = true;
        triggerRef.current?.focus();
        window.requestAnimationFrame(() => {
          suppressFocusOpenRef.current = false;
        });
      }
    },
    [clearCloseTimer, setMobileOpen]
  );

  const handleRegionFocusCapture = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      if (isTapMode || suppressFocusOpenRef.current) return;
      const target = e.target;
      const isFocusVisible =
        target instanceof HTMLElement &&
        typeof target.matches === "function" &&
        target.matches(":focus-visible");

      if (keyboardModalityRef.current || isFocusVisible) {
        clearCloseTimer();
        setIsFocusExpanded(true);
      }
    },
    [isTapMode, clearCloseTimer]
  );

  const handleRegionBlurCapture = useCallback((e: React.FocusEvent<HTMLElement>) => {
    const nextTarget = e.relatedTarget as Node | null;
    const staysInside =
      nextTarget &&
      (panelRef.current?.contains(nextTarget) || triggerRef.current?.contains(nextTarget));
    if (!staysInside) {
      setIsFocusExpanded(false);
    }
  }, []);

  // Close transient overlays on Escape.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isTapMode && isMobileOpen) {
        e.preventDefault();
        closeTransient(true);
      } else if (!isTapMode && (isFocusExpanded || isHovered)) {
        e.preventDefault();
        closeTransient(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTapMode, isMobileOpen, isFocusExpanded, isHovered, closeTransient]);

  const toggleLabel = isTapMode
    ? isMobileOpen
      ? "Close navigation sidebar"
      : "Open navigation sidebar"
    : isPinned
      ? "Collapse & unpin sidebar"
      : "Pin sidebar open";

  return useMemo(
    () => ({
      navId,
      triggerRef,
      panelRef,
      isPinned,
      isExpanded,
      isOverlay,
      isTapMode,
      isMobileOpen,
      toggleLabel,
      setPinned,
      setMobileOpen,
      closeTransient,
      handleToggleClick,
      handleRegionEnter,
      handleRegionLeave,
      handleRegionFocusCapture,
      handleRegionBlurCapture,
    }),
    [
      navId,
      isPinned,
      isExpanded,
      isOverlay,
      isTapMode,
      isMobileOpen,
      toggleLabel,
      setPinned,
      setMobileOpen,
      closeTransient,
      handleToggleClick,
      handleRegionEnter,
      handleRegionLeave,
      handleRegionFocusCapture,
      handleRegionBlurCapture,
    ]
  );
}
