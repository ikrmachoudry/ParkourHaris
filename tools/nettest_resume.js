// v806 RESUME: a player whose connection drops in a running team-up match keeps his place and comes back on a new socket.  Run: PORT=3997 node server.js & node tools/nettest_resume.js
import WebSocket from 'ws';
const URL = 'ws://localhost:' + (process.env.PORT || 3997) + '/ws'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const mk = () => new Promise((res) => { const w = new WebSocket(URL); w.msgs = []; w.on('message', (d) => w.msgs.push(JSON.parse(d))); w.on('open', () => res(w)); });
const send = (w, o) => w.send(JSON.stringify(o)); const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const has = (w, t) => w.msgs.find((m) => m.t === t);
const a = await mk(), b = await mk();
send(a, { t: 'create', name: 'A', char: 0, room: 'RESX', combat: true }); await wait(300);
send(b, { t: 'join', name: 'B', char: 1, room: 'RESX', combat: true }); await wait(300);
const ja = has(a, 'joined'); ok(ja && ja.tok && ja.tok.length >= 16, 'joined carries a secret token');
send(a, { t: 'start' }); await wait(800); ok(has(a, 'go') && has(b, 'go'), 'match started (pre-match hall)');
for (const w of [a, b]) send(w, { t: 'jt', x: 5, y: 1, z: 5, r: 0, ph: 5, al: 1, tm: 0 });
await wait(300);
b.msgs.length = 0;
a.terminate(); await wait(500);                               // A's connection dies
ok(!b.msgs.some((m) => m.t === 'left' || m.t === 'leave' || m.t === 'csgone'), 'teammate is not told A left');
const a2 = await mk(); send(a2, { t: 'resume', id: ja.id, tok: 'wrong' }); await wait(300); ok(has(a2, 'resume_fail'), 'wrong secret is refused');
send(a2, { t: 'resume', id: ja.id, tok: ja.tok }); await wait(500);
const r = has(a2, 'resumed'); ok(r && r.id === ja.id && r.code === ja.code, 'resumed with the same id and room');
send(a2, { t: 'jt', x: 6, y: 1, z: 6, r: 0, ph: 5, al: 1, tm: 0 }); await wait(400);
ok(b.msgs.some((m) => m.t !== 'pong'), 'teammate keeps receiving traffic from the resumed player');
const a3 = await mk(); send(a3, { t: 'resume', id: ja.id, tok: ja.tok }); await wait(300);
ok(has(a3, 'resumed'), 'a second drop can resume again (new socket takes over)');
const a4 = await mk(); send(a4, { t: 'resume', id: 99999, tok: 'x' }); await wait(300); ok(has(a4, 'resume_fail'), 'unknown id refused');
for (const w of [a, b, a2, a3, a4]) try { w.close(); } catch {}
console.log(bad ? 'RESUME FAIL' : 'RESUME OK'); process.exit(bad ? 1 : 0);
