// Breachline relay server: a tiny dependency-free WebSocket relay.
// Run: node server/relay.mjs   (PORT env var, default 8787)
// Clients join a room with ws://host:PORT/room/<name> (default room 'main').
// Each text message goes to all OTHER clients in the same room.
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '0.0.0.0';
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const ROOM_RE = /^[a-z0-9-]{1,24}$/;

/** @type {Map<string, Set<import('node:net').Socket>>} */
const rooms = new Map();

function roomFromUrl(url) {
  try {
    const u = new URL(url, 'http://localhost');
    const m = /^\/room\/([^/]+)\/?$/.exec(u.pathname);
    const name = m ? m[1] : 'main';
    return ROOM_RE.test(name) ? name : null;
  } catch {
    return null;
  }
}

function encodeText(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let head;
  if (len < 126) {
    head = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    head = Buffer.alloc(4);
    head[0] = 0x81;
    head[1] = 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10);
    head[0] = 0x81;
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([head, payload]);
}

function encodeControl(opcode, payload = Buffer.alloc(0)) {
  return Buffer.concat([Buffer.from([0x80 | opcode, payload.length]), payload]);
}

function broadcast(room, sender, text) {
  const set = rooms.get(room);
  if (!set) return;
  const frame = encodeText(text);
  for (const sock of set) {
    if (sock === sender) continue;
    if (sock.destroyed || !sock.writable) continue;
    try {
      sock.write(frame);
    } catch {
      /* socket error is handled by its own listener */
    }
  }
}

function joinRoom(room, sock) {
  let set = rooms.get(room);
  if (!set) {
    set = new Set();
    rooms.set(room, set);
  }
  set.add(sock);
  return set;
}

function leaveRoom(room, sock) {
  const set = rooms.get(room);
  if (!set) return;
  set.delete(sock);
  if (set.size === 0) rooms.delete(room);
}

function handleUpgrade(req, socket) {
  socket.on('error', () => {
    try {
      socket.destroy();
    } catch {
      /* already gone */
    }
  });

  const key = req.headers['sec-websocket-key'];
  const upgrade = String(req.headers.upgrade ?? '').toLowerCase();
  const room = roomFromUrl(req.url ?? '/');
  if (upgrade !== 'websocket' || typeof key !== 'string' || !room) {
    socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );
  socket.setNoDelay(true);

  const set = joinRoom(room, socket);
  const peers = Math.max(0, set.size - 1);
  console.log(`[relay] join room=${room} peers=${set.size}`);
  try {
    socket.write(encodeText(JSON.stringify({ type: 'relay-hello', peers })));
  } catch {
    /* socket already closed */
  }

  let buf = Buffer.alloc(0);
  /** @type {Buffer[]} */
  let fragments = [];
  let fragmentOpcode = 0;

  socket.on('data', (chunk) => {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let off = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        off = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        const big = buf.readBigUInt64BE(2);
        if (big > 4n * 1024n * 1024n) {
          socket.destroy();
          return;
        }
        len = Number(big);
        off = 10;
      }
      const maskOff = off;
      if (masked) off += 4;
      if (buf.length < off + len) return;
      const payload = Buffer.from(buf.subarray(off, off + len));
      if (masked) {
        for (let i = 0; i < payload.length; i++) payload[i] ^= buf[maskOff + (i % 4)];
      }
      buf = buf.subarray(off + len);

      if (opcode === 0x8) {
        // close
        try {
          socket.write(encodeControl(0x8, payload.subarray(0, 2)));
        } catch {
          /* ignore */
        }
        socket.end();
        return;
      }
      if (opcode === 0x9) {
        // ping
        try {
          socket.write(encodeControl(0xa, payload));
        } catch {
          /* ignore */
        }
        continue;
      }
      if (opcode === 0xa) continue; // pong
      if (opcode === 0x1 || opcode === 0x2 || opcode === 0x0) {
        if (opcode === 0x0) {
          fragments.push(payload);
        } else {
          fragments = [payload];
          fragmentOpcode = opcode;
        }
        if (!fin) continue;
        const whole = Buffer.concat(fragments);
        fragments = [];
        if (fragmentOpcode === 0x1) broadcast(room, socket, whole.toString('utf8'));
        // Binary messages are ignored.
      }
    }
  });

  const cleanup = () => {
    leaveRoom(room, socket);
    console.log(`[relay] leave room=${room} peers=${rooms.get(room)?.size ?? 0}`);
  };
  socket.on('close', cleanup);
  socket.on('end', cleanup);
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok\n');
    return;
  }
  res.writeHead(426, { 'content-type': 'text/plain' });
  res.end('WebSocket relay. Connect to ws://host:PORT/room/<name>.\n');
});

server.on('upgrade', handleUpgrade);
server.on('clientError', (_err, socket) => {
  try {
    socket.destroy();
  } catch {
    /* ignore */
  }
});
server.listen(PORT, HOST, () => {
  console.log(`[relay] listening on ${HOST}:${PORT} — room URL: ws://host:${PORT}/room/main`);
});
