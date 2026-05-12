"use client";

import { use, useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import * as Y from "yjs";
import { RoomProvider, useRoom } from "@/components/room-provider";
import { buildFileTree, FileNode } from "@/lib/file-utils";
import "./room.css";

const Editor = dynamic(() => import("./Editor"), { ssr: false });

const LANGUAGES = ["JavaScript", "TypeScript", "Python", "Go", "Rust"];

const PISTON_LANG: Record<string, { language: string; version: string }> = {
  JavaScript: { language: "javascript", version: "*" },
  TypeScript: { language: "typescript", version: "*" },
  Python:     { language: "python",     version: "*" },
  Go:         { language: "go",         version: "*" },
  Rust:       { language: "rust",       version: "*" },
};

function FileTreeNode({ node, level = 0, activeFilePath, onSelect }: { node: FileNode; level?: number; activeFilePath: string; onSelect: (path: string) => void }) {
  const [expanded, setExpanded] = useState(false);

  if (node.isFolder) {
    return (
      <li className="file-tree-node">
        <div 
          className="file-item folder-item" 
          style={{ paddingLeft: `${8 + level * 12}px` }}
          onClick={() => setExpanded(!expanded)}
        >
          <span className="file-icon folder-icon">{expanded ? "📂" : "📁"}</span>
          <span className="file-name">{node.name}</span>
        </div>
        {expanded && node.children && (
          <ul className="file-list-nested">
            {node.children.map(child => (
              <FileTreeNode key={child.path} node={child} level={level + 1} activeFilePath={activeFilePath} onSelect={onSelect} />
            ))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <li className="file-tree-node">
      <div 
        className={`file-item ${activeFilePath === node.path ? "file-item-active" : ""}`}
        style={{ paddingLeft: `${8 + level * 12}px` }}
        onClick={() => onSelect(node.path)}
      >
        <span className="file-icon">📄</span>
        <span className="file-name">{node.name}</span>
      </div>
    </li>
  );
}

function RoomContent({ roomId }: { roomId: string }) {
  const router = useRouter();
  const { doc, provider, users, connected } = useRoom();

  const [language, setLanguage]   = useState("JavaScript");
  const [activeTab, setActiveTab] = useState<"editor" | "diff">("editor");
  const [copied, setCopied]       = useState(false);
  
  // Execution states
  const [output, setOutput]       = useState<string | null>(null);
  const [running, setRunning]     = useState(false);

  // File System states
  const [activeFilePath, setActiveFilePath] = useState("/index.js");
  const [fileTree, setFileTree] = useState<FileNode[]>([]);
  const [localFiles, setLocalFiles] = useState<File[]>([]); // To lazy-load from
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Broadcast active file via awareness
  useEffect(() => {
    if (provider) {
      const state = provider.awareness.getLocalState();
      provider.awareness.setLocalStateField("user", {
        ...state?.user,
        activeFile: activeFilePath
      });
    }
  }, [provider, activeFilePath]);

  // Sync File Tree paths from Yjs
  useEffect(() => {
    if (!doc) return;
    const fsArray = doc.getArray<string>("fileSystem");
    
    const updateTree = () => {
      setFileTree(buildFileTree(fsArray.toArray()));
    };

    fsArray.observe(updateTree);
    updateTree(); // initial

    return () => fsArray.unobserve(updateTree);
  }, [doc]);

  // Lazy-load listener: push local file content if another user needs it
  useEffect(() => {
    if (!doc || !provider || localFiles.length === 0) return;

    const handleAwarenessChange = () => {
      const fileContents = doc.getMap("fileContents");
      const states = provider.awareness.getStates();
      
      states.forEach((state) => {
        const reqFile = state.user?.activeFile;
        if (reqFile && !fileContents.has(reqFile)) {
          // See if we have it locally
          const localMatch = localFiles.find(f => "/" + f.webkitRelativePath === reqFile);
          if (localMatch) {
            const reader = new FileReader();
            reader.onload = (e) => {
              const content = e.target?.result as string;
              // Only set if someone hasn't beaten us to it
              if (!fileContents.has(reqFile)) {
                const yText = new Y.Text();
                yText.insert(0, content);
                fileContents.set(reqFile, yText);
              }
            };
            reader.readAsText(localMatch);
          }
        }
      });
    };

    provider.awareness.on("change", handleAwarenessChange);
    return () => provider.awareness.off("change", handleAwarenessChange);
  }, [doc, provider, localFiles]);

  function copyRoomId() {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function runCode() {
    if (!doc) return;
    const fileContents = doc.getMap("fileContents");
    const yText = fileContents.get(activeFilePath) as Y.Text | undefined;
    const code = yText?.toString() || "";
    const lang = PISTON_LANG[language];
    if (!lang || !code.trim()) return;

    setRunning(true);
    setOutput("Running code...");

    try {
      const res = await fetch("https://emkc.org/api/v2/piston/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: lang.language,
          version:  lang.version,
          files:    [{ content: code }],
        }),
      });
      const data = await res.json();
      if (data.message) {
        setOutput(`Error: ${data.message}`);
      } else {
        setOutput(data.run?.output || data.run?.stderr || "No output.");
      }
    } catch {
      setOutput("Failed to connect to execution server.");
    } finally {
      setRunning(false);
    }
  }

  function handleFolderSelect(e: React.ChangeEvent<HTMLInputElement>) {
    if (!doc || !e.target.files || e.target.files.length === 0) return;
    
    // Filter and save local files for lazy loading
    const files = Array.from(e.target.files).filter(f => 
      !f.name.startsWith('.') && 
      !f.name.includes('node_modules') &&
      f.size < 1000000 // Only files < 1MB
    );
    setLocalFiles(files);

    // Broadcast file paths to everyone
    const fsArray = doc.getArray<string>("fileSystem");
    doc.transact(() => {
      fsArray.delete(0, fsArray.length); // clear existing
      const paths = files.map(f => "/" + f.webkitRelativePath);
      fsArray.insert(0, paths);
    });
    
    // If the folder has an index file, auto-open it
    const entryFile = paths.find(p => p.includes("index.") || p.includes("main."));
    if (entryFile) {
      handleFileSelect(entryFile);
    }
  }

  function handleFileSelect(path: string) {
    setActiveFilePath(path);
    if (path.endsWith('.py')) setLanguage('Python');
    else if (path.endsWith('.ts') || path.endsWith('.tsx')) setLanguage('TypeScript');
    else if (path.endsWith('.go')) setLanguage('Go');
    else if (path.endsWith('.rs')) setLanguage('Rust');
    else setLanguage('JavaScript');
  }

  return (
    <div className="room-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-icon">&lt;/&gt;</span>
          <div>
            <div className="logo-name">CodeSync</div>
            <div className="logo-sub">Real-Time Editor</div>
          </div>
        </div>

        <div className="sidebar-section">
          <p className="sidebar-label">Room ID</p>
          <div className="room-id-box">
            <span className="room-id-text">{roomId}</span>
            <button id="btn-copy-roomid" className="icon-btn" onClick={copyRoomId} title="Copy Room ID">
              {copied ? "✓" : "⎘"}
            </button>
          </div>
        </div>

        <div className="sidebar-section sidebar-members">
          <p className="sidebar-label">Active Members ({users.length})</p>
          <ul className="member-list no-scrollbar">
            {users.map((u) => (
              <li key={u.clientId} className="member-item">
                <span className="member-avatar" style={{ background: u.color }}>
                  {u.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <div className="member-name">
                    {u.name} <span className="member-online-dot-inline" title="Online"></span>
                  </div>
                  <div className="member-role">Editor {u.activeFile && <span className="member-file-status">({u.activeFile.split('/').pop()})</span>}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="sidebar-section sidebar-files">
          <div className="sidebar-files-header">
            <p className="sidebar-label">Files</p>
            {/* @ts-ignore - webkitdirectory is non-standard but works in all modern browsers */}
            <input type="file" webkitdirectory="" directory="" multiple ref={fileInputRef} style={{ display: 'none' }} onChange={handleFolderSelect} />
            <button className="icon-btn" title="Open Folder" onClick={() => fileInputRef.current?.click()}>📁</button>
          </div>
          <ul className="file-list no-scrollbar">
            {fileTree.length > 0 ? (
              fileTree.map(node => (
                <FileTreeNode 
                  key={node.path} 
                  node={node} 
                  activeFilePath={activeFilePath} 
                  onSelect={handleFileSelect} 
                />
              ))
            ) : (
              <li className="file-item file-item-active">
                <span className="file-icon">📄</span> <span className="file-name">index.{language.toLowerCase() === 'python' ? 'py' : language.toLowerCase() === 'rust' ? 'rs' : language.toLowerCase() === 'go' ? 'go' : language.toLowerCase() === 'typescript' ? 'ts' : 'js'}</span>
              </li>
            )}
          </ul>
        </div>

        <button id="btn-leave" className="leave-btn" onClick={() => router.push("/")}>
          ← Leave Room
        </button>
      </aside>

      <div className="editor-area">
        <header className="toolbar">
          <div className="toolbar-left">
            <select
              id="language-select"
              className="lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
            </select>

            <div className="toolbar-tabs">
              <button
                id="tab-editor"
                className={`toolbar-tab ${activeTab === "editor" ? "toolbar-tab-active" : ""}`}
                onClick={() => setActiveTab("editor")}
              >Editor</button>
              <button
                id="tab-diff"
                className={`toolbar-tab ${activeTab === "diff" ? "toolbar-tab-active" : ""}`}
                onClick={() => setActiveTab("diff")}
              >Diff</button>
            </div>
          </div>

          <div className="toolbar-right">
            <button id="btn-copy-code" className="icon-btn" title="Copy code"
              onClick={() => {
                const yText = doc?.getMap("fileContents").get(activeFilePath) as Y.Text | undefined;
                navigator.clipboard.writeText(yText?.toString() || "");
              }}>⎘</button>
            <button id="btn-run" className="run-btn" onClick={runCode} disabled={running}>
              {running ? "Running…" : "▶ Run"}
            </button>
          </div>
        </header>

        <div className="editor-wrapper">
          <Editor language={language} activeFilePath={activeFilePath} />
        </div>

        {output !== null && (
          <div className="output-panel">
            <div className="output-header">
              <span>Output</span>
              <button className="icon-btn" onClick={() => setOutput(null)}>✕</button>
            </div>
            <pre className="output-content">{output}</pre>
          </div>
        )}

        <footer className="status-bar">
          <div className="status-left">
            <span className={`status-dot ${connected ? "dot-connected" : ""}`} />
            <span>{connected ? "Connected" : "Connecting…"}</span>
            <span className="status-sep">·</span>
            <span>{activeFilePath}</span>
          </div>
          <div className="status-right">
            <span>UTF-8</span>
            <span className="status-sep">·</span>
            <span>{language}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ name?: string }>;
}) {
  const { roomId } = use(params);
  const { name = "Guest" } = use(searchParams);

  return (
    <RoomProvider room={roomId} userName={name}>
      <RoomContent roomId={roomId} />
    </RoomProvider>
  );
}
