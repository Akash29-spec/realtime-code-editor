"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import "./room.css";

// Mock active members — will be replaced by Yjs Awareness in a later commit
const MOCK_MEMBERS = [
  { id: "1", name: "Shivam",     color: "#f87171" },
  { id: "2", name: "John Doe",   color: "#34d399" },
  { id: "3", name: "Sarah Smith",color: "#60a5fa" },
];

const LANGUAGES = ["JavaScript", "TypeScript", "Python", "Go", "Rust"];

export default function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ name?: string }>;
}) {
  // Next.js 16: params & searchParams are Promises — unwrap with use()
  const { roomId } = use(params);
  const { name = "Guest" } = use(searchParams);

  const router = useRouter();
  const [language, setLanguage]   = useState("JavaScript");
  const [activeTab, setActiveTab] = useState<"editor" | "diff">("editor");
  const [copied, setCopied]       = useState(false);

  function copyRoomId() {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function leaveRoom() {
    router.push("/");
  }

  return (
    <div className="room-layout">

      {/* ── Left Sidebar ─────────────────────────────── */}
      <aside className="sidebar">

        {/* Logo */}
        <div className="sidebar-logo">
          <span className="logo-icon">&lt;/&gt;</span>
          <div>
            <div className="logo-name">CodeSync</div>
            <div className="logo-sub">Real-Time Editor</div>
          </div>
        </div>

        {/* Room ID */}
        <div className="sidebar-section">
          <p className="sidebar-label">Room ID</p>
          <div className="room-id-box">
            <span className="room-id-text">{roomId}</span>
            <button
              id="btn-copy-roomid"
              className="icon-btn"
              onClick={copyRoomId}
              title="Copy Room ID"
            >
              {copied ? "✓" : "⎘"}
            </button>
          </div>
        </div>

        {/* Active Members */}
        <div className="sidebar-section sidebar-members">
          <p className="sidebar-label">Active Members ({MOCK_MEMBERS.length})</p>
          <ul className="member-list">
            {MOCK_MEMBERS.map((m) => (
              <li key={m.id} className="member-item">
                <span
                  className="member-avatar"
                  style={{ background: m.color }}
                >
                  {m.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <div className="member-name">{m.name}</div>
                  <div className="member-role">Editor</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Leave Room */}
        <button
          id="btn-leave"
          className="leave-btn"
          onClick={leaveRoom}
        >
          ← Leave Room
        </button>
      </aside>

      {/* ── Main Area ────────────────────────────────── */}
      <div className="editor-area">

        {/* Toolbar */}
        <header className="toolbar">
          <div className="toolbar-left">
            {/* Language selector */}
            <select
              id="language-select"
              className="lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {LANGUAGES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>

            {/* Editor / Diff tabs */}
            <div className="toolbar-tabs">
              <button
                id="tab-editor"
                className={`toolbar-tab ${activeTab === "editor" ? "toolbar-tab-active" : ""}`}
                onClick={() => setActiveTab("editor")}
              >
                Editor
              </button>
              <button
                id="tab-diff"
                className={`toolbar-tab ${activeTab === "diff" ? "toolbar-tab-active" : ""}`}
                onClick={() => setActiveTab("diff")}
              >
                Diff
              </button>
            </div>
          </div>

          <div className="toolbar-right">
            <button id="btn-copy-code" className="icon-btn" title="Copy code">⎘</button>
            <button id="btn-download"  className="icon-btn" title="Download">↓</button>
            <button id="btn-run"       className="run-btn">▶ Run</button>
          </div>
        </header>

        {/* Editor placeholder — Monaco will replace this */}
        <div className="editor-placeholder">
          <p>Monaco editor loads here</p>
          <p className="editor-placeholder-sub">
            Collaborative editing powered by Yjs · Room: <strong>{roomId}</strong> · User: <strong>{name}</strong>
          </p>
        </div>

        {/* Status Bar */}
        <footer className="status-bar">
          <div className="status-left">
            <span className="status-dot connected" />
            <span>Connected</span>
            <span className="status-sep">·</span>
            <span>Line 1, Col 1</span>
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
