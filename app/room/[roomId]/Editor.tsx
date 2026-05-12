"use client";

import { useEffect, useRef, useState } from "react";
import MonacoEditor, { type OnMount } from "@monaco-editor/react";
import { MonacoBinding } from "y-monaco";
import * as Y from "yjs";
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
  const [editorInstance, setEditorInstance] = useState<any>(null);

  // Re-bind when the active file changes, or if Monaco swaps its internal model
  useEffect(() => {
    if (!doc || !provider || !editorInstance) return;

    const fileMap = doc.getMap("fileContents");

    const bindEditor = () => {
      const yText = fileMap.get(activeFilePath) as any;
      if (!yText) return;

      const model = editorInstance.getModel();
      if (!model) return;

      // Prevent re-binding if we are already perfectly bound
      if (
        bindingRef.current && 
        (bindingRef.current as any).ytext === yText &&
        (bindingRef.current as any).monacoModel === model
      ) {
        return;
      }

      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }

      // Clear model before binding to prevent merging old file content into new file
      model.setValue("");
      bindingRef.current = new MonacoBinding(
        yText,
        model,
        new Set([editorInstance]),
        provider.awareness
      );
    };

    // If it doesn't exist at all, create an empty one so we can at least type
    if (!fileMap.has(activeFilePath)) {
      fileMap.set(activeFilePath, new Y.Text());
    }

    bindEditor();

    // Listen for the host replacing the Y.Text object during lazy load
    const observer = (event: Y.YMapEvent<any>) => {
      if (event.keysChanged.has(activeFilePath)) {
        bindEditor();
      }
    };
    fileMap.observe(observer);

    // Listen for Monaco swapping out its internal text model (e.g. language change)
    const modelListener = editorInstance.onDidChangeModel(() => {
      bindEditor();
    });

    return () => {
      fileMap.unobserve(observer);
      modelListener.dispose();
      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }
    };
  }, [doc, provider, activeFilePath, editorInstance]);

  useEffect(() => {
    return () => { bindingRef.current?.destroy(); };
  }, []);

  const handleMount: OnMount = (editor) => {
    setEditorInstance(editor);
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
