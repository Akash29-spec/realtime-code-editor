"use client";

import { useEffect, useRef } from "react";
import MonacoEditor, { type OnMount } from "@monaco-editor/react";
import { MonacoBinding } from "y-monaco";
import { useRoom } from "@/components/room-provider";

const LANGUAGE_MAP: Record<string, string> = {
  JavaScript: "javascript",
  TypeScript: "typescript",
  Python:     "python",
  Go:         "go",
  Rust:       "rust",
};

interface EditorProps {
  language: string;
}

export default function Editor({ language }: EditorProps) {
  const { doc, provider } = useRoom();
  const bindingRef = useRef<MonacoBinding | null>(null);

  useEffect(() => {
    return () => { bindingRef.current?.destroy(); };
  }, []);

  const handleMount: OnMount = (editor) => {
    if (!doc || !provider) return;

    const yText = doc.getText("code");
    const model = editor.getModel();
    if (!model) return;

    bindingRef.current = new MonacoBinding(
      yText,
      model,
      new Set([editor]),
      provider.awareness
    );
  };

  if (!doc || !provider) {
    return (
      <div className="editor-loading">
        <div className="editor-spinner" />
        <p>Connecting to room…</p>
      </div>
    );
  }

  return (
    <MonacoEditor
      height="100%"
      language={LANGUAGE_MAP[language] ?? "javascript"}
      theme="vs-dark"
      onMount={handleMount}
      options={{
        fontSize:             14,
        fontFamily:           "'Geist Mono', 'Fira Code', monospace",
        minimap:              { enabled: false },
        scrollBeyondLastLine: false,
        wordWrap:             "on",
        tabSize:              2,
        cursorBlinking:       "smooth",
        smoothScrolling:      true,
        padding:              { top: 16 },
      }}
    />
  );
}
