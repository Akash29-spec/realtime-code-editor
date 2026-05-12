import type * as Party from "partykit/server";
import { onConnect } from "y-partykit";

export default class EditorParty implements Party.Server {
  constructor(readonly room: Party.Room) {}

  onConnect(conn: Party.Connection) {
    return onConnect(conn, this.room, {
      callback: {
        handler: async (_yDoc) => {
          // Document updated — hook into this for future AI reviews
        },
      },
    });
  }

  onMessage(message: string | ArrayBuffer, sender: Party.Connection) {
    // Yjs sync uses binary ArrayBuffers. Skip parsing those to prevent crashes.
    if (typeof message !== "string") return;

    try {
      const parsed = JSON.parse(message);
      if (parsed.type === "ai-review") {
        this.room.broadcast(message, [sender.id]);
      }
    } catch {
      // Ignore invalid JSON messages
    }
  }
}
