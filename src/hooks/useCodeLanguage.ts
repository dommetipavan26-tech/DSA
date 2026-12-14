import { useSyncExternalStore } from "react";

export type CodeLang = "java" | "c";

const STORAGE_KEY = "dsa-studio-code-lang";

let currentLang: CodeLang = readStoredLang();
const listeners = new Set<() => void>();

function readStoredLang(): CodeLang {
  try {
    if (typeof window === "undefined") return "java";
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === "c" ? "c" : "java";
  } catch {
    return "java";
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): CodeLang {
  return currentLang;
}

export function setCodeLanguage(next: CodeLang) {
  if (next === currentLang) return;
  currentLang = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore storage errors in private browsing
  }
  listeners.forEach((l) => l());
}

export function useCodeLanguage() {
  const lang = useSyncExternalStore(subscribe, getSnapshot, () => "java");
  return { lang, setLang: setCodeLanguage };
}
