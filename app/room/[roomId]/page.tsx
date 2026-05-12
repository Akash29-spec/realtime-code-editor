"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { RoomProvider, useRoom } from "@/components/room-provider";
import "./room.css";

const Editor = dynamic(() => import("./Editor"), { ssr: false });

const LANGUAGES = ["JavaScript", "TypeScript", "Python", "Go", "Rust"];


function RoomContent({ roomId, name }: { roomId: string; name: string }) {
  const router = useRouter();
  const { doc, users, connected } = useRoom();

  const [language, setLanguage]   = useState("JavaScript");
  const [activeTab, setActiveTab] = useState<"editor" | "diff">("editor");
  const [copied, setCopied]       = useState(false);

  function copyRoomId() {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
          <ul className="member-list">
            {users.map((u) => (
              <li key={u.clientId} className="member-item">
                <span className="member-avatar" style={{ background: u.color }}>
                  {u.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <div className="member-name">{u.name}</div>
                  <div className="member-role">Editor</div>
                </div>
              </li>
            ))}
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
              onClick={() => navigator.clipboard.writeText(doc?.getText("code").toString() ?? "")}>⎘</button>
            <button id="btn-run" className="run-btn">▶ Run</button>
          </div>
        </header>

        <div className="editor-wrapper">
          <Editor language={language} />
        </div>


        <footer className="status-bar">
          <div className="status-left">
            <span className={`status-dot ${connected ? "dot-connected" : ""}`} />
            <span>{connected ? "Connected" : "Connecting…"}</span>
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
      <RoomContent roomId={roomId} name={name} />
    </RoomProvider>
  );
}
