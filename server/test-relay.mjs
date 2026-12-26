// Test the relay: start it on a test port, connect two clients to one room, check the echo rules.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = 8791;
const URL_A = `ws://127.0.0.1:${PORT}/room/test-room`;

function fail(msg) {
  console.error('FAIL:', msg);
  try {
    child.kill();
  } catch {
    /* ignore */
  }
  process.exit(1);
}

const child = spawn(process.execPath, [path.join(here, 'relay.mjs')], {
  env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => (serverLog += d.toString()));
child.stderr.on('data', (d) => (serverLog += d.toString()));

await new Promise((resolve) => {
  const t = setTimeout(() => fail(`relay did not start: ${serverLog}`), 5000);
  const iv = setInterval(() => {
    if (serverLog.includes('listening')) {
      clearTimeout(t);
      clearInterval(iv);
      resolve();
    }
  }, 25);
});

const a = new WebSocket(URL_A);
const b = new WebSocket(URL_A);
const gotA = [];
const gotB = [];
a.onmessage = (ev) => gotA.push(JSON.parse(ev.data));
b.onmessage = (ev) => gotB.push(JSON.parse(ev.data));
await Promise.all([
  new Promise((r, j) => {
    a.onopen = r;
    a.onerror = () => j(new Error('client A failed to open'));
  }),
  new Promise((r, j) => {
    b.onopen = r;
    b.onerror = () => j(new Error('client B failed to open'));
  }),
]);

await new Promise((r) => setTimeout(r, 150));
a.send(JSON.stringify({ type: 'ping-test', n: 42 }));
await new Promise((r) => setTimeout(r, 250));

a.close();
b.close();
await new Promise((r) => setTimeout(r, 150));

const helloA = gotA.find((m) => m.type === 'relay-hello');
const helloB = gotB.find((m) => m.type === 'relay-hello');
const echoToB = gotB.find((m) => m.type === 'ping-test' && m.n === 42);
const echoToA = gotA.find((m) => m.type === 'ping-test');

console.log('server log:', serverLog.trim().split('\n').join(' | '));
console.log('client A got:', JSON.stringify(gotA));
console.log('client B got:', JSON.stringify(gotB));

child.kill();
if (!helloA || !helloB) fail('missing relay-hello');
if (!echoToB) fail('client B did not get the message');
if (echoToA) fail('client A got its own echo');
console.log('PASS: relay works');
process.exit(0);
