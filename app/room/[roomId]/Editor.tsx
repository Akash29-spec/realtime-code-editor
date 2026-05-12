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
  activeFilePath: string;
}

export default function Editor({ language, activeFilePath }: EditorProps) {
  const { doc, provider } = useRoom();
  const bindingRef = useRef<MonacoBinding | null>(null);
  const editorRef = useRef<any>(null);

  // Re-bind when the active file changes
  useEffect(() => {
    if (!doc || !provider || !editorRef.current) return;

    // Cleanup old binding
    if (bindingRef.current) {
      bindingRef.current.destroy();
      bindingRef.current = null;
    }

    const fileMap = doc.getMap("fileContents");
    
    // Create an empty Y.Text if it doesn't exist yet (the host will populate it)
    if (!fileMap.has(activeFilePath)) {
      fileMap.set(activeFilePath, new Y.Text());
    }

    const yText = fileMap.get(activeFilePath) as any;
    const model = editorRef.current.getModel();
    
    if (yText && model) {
      // Clear the model before binding to prevent merging old file content
      model.setValue("");
      bindingRef.current = new MonacoBinding(
        yText,
        model,
        new Set([editorRef.current]),
        provider.awareness
      );
    }
  }, [doc, provider, activeFilePath]);

  useEffect(() => {
    return () => { bindingRef.current?.destroy(); };
  }, []);

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor;
    // Trigger the binding effect by updating a ref isn't enough, but the activeFilePath
    // dependency will fire on mount anyway since it's in the dependency array.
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
