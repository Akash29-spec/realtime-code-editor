import type { SupportedLanguage } from "./types";

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  "typescript", "javascript", "python", "go", "rust",
];

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  typescript: "TypeScript",
  javascript: "JavaScript",
  python: "Python",
  go: "Go",
  rust: "Rust",
};


export const CURSOR_COLORS = [
  "#f87171", "#34d399", "#60a5fa",
  "#fbbf24", "#a78bfa", "#f472b6",
];

export const PARTYKIT_HOST =
  process.env.NEXT_PUBLIC_PARTYKIT_HOST ?? "localhost:1999";

// Key for the shared Y.Text inside the Yjs document
export const YJS_TEXT_KEY = "code";
