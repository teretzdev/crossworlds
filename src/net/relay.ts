// Breachline relay client: a tiny WebSocket wrapper for real network play (planning step 8).
// The relay server is server/relay.mjs. Same-origin room URL: see readRelayUrl() users.

export interface RelayLink {
  send(msg: unknown): void;
  close(): void;
  connected(): boolean;
}

export function openRelay(url: string, onMessage: (data: unknown) => void): RelayLink | null {
  if (typeof WebSocket === 'undefined') return null;
  let ws: WebSocket;
  try {
    ws = new WebSocket(url);
  } catch {
    return null;
  }
  ws.addEventListener('message', (ev) => {
    if (typeof ev.data !== 'string') return;
    try {
      onMessage(JSON.parse(ev.data) as unknown);
    } catch {
      /* not our JSON; ignore */
    }
  });
  ws.addEventListener('error', () => {
    /* errors also fire close; nothing else to do */
  });
  return {
    send(msg: unknown): void {
      if (ws.readyState !== WebSocket.OPEN) return;
      try {
        ws.send(JSON.stringify(msg));
      } catch {
        /* socket is closing */
      }
    },
    close(): void {
      try {
        ws.close();
      } catch {
        /* already closed */
      }
    },
    connected(): boolean {
      return ws.readyState === WebSocket.OPEN;
    },
  };
}

// Read the relay URL from the page address (?relay=ws://host:port/room/main) or the build env.
// Returns null when no relay is set, so the game keeps its same-browser BroadcastChannel link.
export function relayUrlFromPage(): string | null {
  try {
    const q = new URLSearchParams(location.search).get('relay');
    if (q) {
      const u = new URL(q);
      if (u.protocol === 'ws:' || u.protocol === 'wss:') return u.toString();
    }
  } catch {
    /* bad or missing query value */
  }
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_RELAY_URL;
  if (env) {
    try {
      const u = new URL(env);
      if (u.protocol === 'ws:' || u.protocol === 'wss:') return u.toString();
    } catch {
      /* bad env value */
    }
  }
  return null;
}
