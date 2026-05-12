"use client";

import "./landing.css";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { nanoid } from "nanoid";

export default function Home() {
  const router = useRouter();
  const [tab, setTab] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [roomId, setRoomId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }

    setLoading(true);

    if (tab === "create") {
      const newRoomId = nanoid(8);
      router.push(`/room/${newRoomId}?name=${encodeURIComponent(name.trim())}`);
    } else {
      if (!roomId.trim()) {
        setError("Please enter a Room ID.");
        setLoading(false);
        return;
      }
      router.push(`/room/${roomId.trim()}?name=${encodeURIComponent(name.trim())}`);
    }
  }

  return (
    <main className="landing-page">

      {/* Hero section */}
      <section className="hero">
        <div className="hero-badge">Real-Time Collaboration</div>
        <h1>Code Together,<br /><span className="hero-accent">Instantly.</span></h1>
        <p className="hero-sub">
          Create a room, share the link, and code simultaneously with your team.
          Powered by CRDTs — no conflicts, ever.
        </p>
      </section>

      {/* Form card */}
      <section className="form-card">
        <div className="tabs">
          <button
            id="tab-create"
            className={`tab-btn ${tab === "create" ? "tab-active" : ""}`}
            onClick={() => setTab("create")}
          >
            Create Room
          </button>
          <button
            id="tab-join"
            className={`tab-btn ${tab === "join" ? "tab-active" : ""}`}
            onClick={() => setTab("join")}
          >
            Join Room
          </button>
        </div>

        <form onSubmit={handleSubmit} className="room-form">
          <label htmlFor="input-name">Your Name</label>
          <input
            id="input-name"
            type="text"
            placeholder="e.g. Akash"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={32}
            autoComplete="off"
          />

          {tab === "join" && (
            <>
              <label htmlFor="input-roomid">Room ID</label>
              <input
                id="input-roomid"
                type="text"
                placeholder="Paste room ID here"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                autoComplete="off"
              />
            </>
          )}

          {error && <p className="form-error">{error}</p>}

          <button
            id="btn-submit"
            type="submit"
            className="btn-accent"
            disabled={loading}
          >
            {loading ? "Loading…" : tab === "create" ? "Create Room →" : "Join Room →"}
          </button>
        </form>
      </section>
    </main>
  );
}