"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import YPartyKitProvider from "y-partykit/provider";
import * as Y from "yjs";

const COLORS = ["#f87171", "#34d399", "#60a5fa", "#fbbf24", "#a78bfa", "#f472b6", "#2dd4bf", "#fb923c"];

// Typed shape of each user's awareness state
export interface AwarenessUser {
  name: string;
  color: string;
  activeFile?: string;
}

export interface RoomUser {
  clientId: number;
  name: string;
  color: string;
  activeFile?: string;
}

type RoomContextType = {
  doc: Y.Doc | null;
  provider: YPartyKitProvider | null;
  connected: boolean;
  users: RoomUser[];
};

const RoomContext = createContext<RoomContextType>({
  doc: null,
  provider: null,
  connected: false,
  users: [],
});

export const useRoom = () => useContext(RoomContext);

export function RoomProvider({
  room,
  userName,
  children,
}: {
  room: string;
  userName: string;
  children: ReactNode;
}) {
  const [doc, setDoc] = useState<Y.Doc | null>(null);
  const [provider, setProvider] = useState<YPartyKitProvider | null>(null);
  const [connected, setConnected] = useState(false);
  const [users, setUsers] = useState<RoomUser[]>([]);

  useEffect(() => {
    const yDoc = new Y.Doc();
    setDoc(yDoc);

    const host = process.env.NEXT_PUBLIC_PARTYKIT_HOST || "localhost:1999";
    const yProvider = new YPartyKitProvider(host, room, yDoc, { connect: false });

    // Set this user's presence so others see their name + color
    const color = COLORS[yDoc.clientID % COLORS.length];
    yProvider.awareness.setLocalStateField("user", { name: userName, color } satisfies AwarenessUser);

    // Rebuild the user list whenever awareness changes
    const updateUsers = () => {
      const states = yProvider.awareness.getStates() as Map<number, { user?: AwarenessUser }>;
      const list: RoomUser[] = [];
      states.forEach((state, clientId) => {
        if (state?.user) {
          list.push({ 
            clientId, 
            name: state.user.name, 
            color: state.user.color,
            activeFile: state.user.activeFile 
          });
        }
      });
      setUsers(list);
    };

    yProvider.awareness.on("change", updateUsers);
    updateUsers(); // <--- Initialize list immediately

    yProvider.on("status", ({ status }: { status: string }) => {
      setConnected(status === "connected");
    });

    setProvider(yProvider);
    yProvider.connect();

    return () => {
      yProvider.awareness.off("change", updateUsers);
      yProvider.disconnect();
      yDoc.destroy();
      setDoc(null);
      setProvider(null);
    };
  }, [room, userName]);

  return (
    <RoomContext.Provider value={{ doc, provider, connected, users }}>
      {children}
    </RoomContext.Provider>
  );
}
