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
  const [localFiles, setLocalFiles] = useState<Record<string, File>>({}); // O(1) lookup
  const loadingFiles = useRef<Set<string>>(new Set()); // Prevent duplicate file reads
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
    if (!doc || !provider || Object.keys(localFiles).length === 0) return;

    const handleAwarenessChange = () => {
      const fileContents = doc.getMap("fileContents");
      const states = provider.awareness.getStates();
      
      states.forEach((state) => {
        const reqFile = state.user?.activeFile;
        if (reqFile) {
          const yText = fileContents.get(reqFile) as Y.Text | undefined;
          
          // If the file is requested but is empty/doesn't exist, try to populate it locally
          if ((!yText || yText.length === 0) && !loadingFiles.current.has(reqFile)) {
            const localMatch = localFiles[reqFile];
            if (localMatch) {
              loadingFiles.current.add(reqFile);
              
              const reader = new FileReader();
              reader.onload = (e) => {
                loadingFiles.current.delete(reqFile);
                const content = e.target?.result as string;
                
                // Double check it hasn't been populated while we were reading
                const currentYText = fileContents.get(reqFile) as Y.Text | undefined;
                if (!currentYText) {
                  const newText = new Y.Text();
                  newText.insert(0, content);
                  fileContents.set(reqFile, newText);
                } else if (currentYText.length === 0) {
                  currentYText.insert(0, content);
                }
              };
              reader.readAsText(localMatch);
            }
          }
        }
      });
    };

    provider.awareness.on("change", handleAwarenessChange);
    
    // Immediately process current state in case we missed the initial event
    handleAwarenessChange();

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
    if (!code.trim()) return;

    setRunning(true);
    setOutput("Running code...");

    if (language === 'JavaScript' || language === 'TypeScript') {
      setTimeout(() => {
        try {
          let outputStr = "";
          const originalLog = console.log;
          console.log = (...args) => {
            outputStr += args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(" ") + "\n";
          };
          
          // Simple TS strip (basic types only) for demo purposes
          const jsCode = language === 'TypeScript' ? code.replace(/: \w+/g, '') : code;
          
          const result = eval(jsCode);
          console.log = originalLog;
          
          if (result !== undefined && outputStr === "") {
            outputStr = String(result);
          }
          setOutput(outputStr || "Executed successfully with no output.");
        } catch (err: any) {
          setOutput(`Error: ${err.message}`);
        }
        setRunning(false);
      }, 100);
      return;
    }

    // For other languages, since public Piston is whitelist-only:
    setTimeout(() => {
      setOutput(`Execution for ${language} requires a private backend execution engine (The public Piston API is now whitelist-only). Please run this locally or switch to JavaScript/TypeScript.`);
      setRunning(false);
    }, 500);
  }

  function handleFolderSelect(e: React.ChangeEvent<HTMLInputElement>) {
    if (!doc || !e.target.files || e.target.files.length === 0) return;
    
    // Filter and save local files for lazy loading
    const files = Array.from(e.target.files).filter(f => 
      !f.name.startsWith('.') && 
      !f.webkitRelativePath.includes('node_modules') &&
      f.size < 1000000 // Only files < 1MB
    );
    
    const fileMap: Record<string, File> = {};
    const paths = files.map(f => {
      const p = "/" + f.webkitRelativePath;
      fileMap[p] = f;
      return p;
    });
    
    setLocalFiles(fileMap);

    // Broadcast file paths to everyone
    const fsArray = doc.getArray<string>("fileSystem");
    doc.transact(() => {
      fsArray.delete(0, fsArray.length); // clear existing
      fsArray.insert(0, paths);
    });
    
    // Eagerly read and sync all files into Yjs memory in the background
    // This prevents data loss if the user refreshes the page and loses the `localFiles` reference.
    const fileContents = doc.getMap("fileContents");
    const loadAllFiles = async () => {
      for (const f of files) {
        const reqFile = "/" + f.webkitRelativePath;
        if (!fileContents.has(reqFile)) {
          try {
            const text = await f.text();
            const yText = new Y.Text();
            yText.insert(0, text);
            fileContents.set(reqFile, yText);
          } catch (e) {
            console.error("Failed to read file", f.name);
          }
        }
      }
    };
    loadAllFiles();
    
    // If the folder has an index file, auto-open it
    const entryFile = paths.find(p => p.includes("index.") || p.includes("main."));
    if (entryFile) {
      handleFileSelect(entryFile);
    }
  }

  function handleFileSelect(path: string) {
    setActiveFilePath(path);
    setOutput(null); // Clear previous code output so it doesn't cause confusion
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
