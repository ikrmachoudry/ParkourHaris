// v667: a running Jang match refuses late joiners; when the other team leaves, the survivors get their result.  Run: PORT=3997 node server.js & node tools/nettest_live.js
import WebSocket from 'ws';
const URL = 'ws://localhost:' + (process.env.PORT || 3997) + '/ws'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const mk = () => new Promise((res) => { const w = new WebSocket(URL); w.msgs = []; w.on('message', (d) => w.msgs.push(JSON.parse(d))); w.on('open', () => res(w)); });
const send = (w, o) => w.send(JSON.stringify(o)); const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const has = (w, t) => w.msgs.some((m) => m.t === t);
const a = await mk(), b = await mk(), c = await mk(), d = await mk();
send(a, { t: 'create', name: 'A', char: 0, room: 'LIVEX', combat: true }); await wait(250);
send(b, { t: 'join', name: 'B', char: 1, room: 'LIVEX', combat: true }); await wait(250);
send(a, { t: 'tsolo' }); await wait(200); send(b, { t: 'tsolo' }); await wait(250);   // two teams of 1 + droid
send(a, { t: 'start' }); await wait(600);
ok(has(a, 'go') && has(b, 'go'), 'match started for both');
send(c, { t: 'join', name: 'C', char: 2, room: 'LIVEX', combat: true }); await wait(400);
ok(has(c, 'err') && !has(c, 'go'), 'a late joiner is refused while the match runs: ' + JSON.stringify(c.msgs.find((m) => m.t === 'err') || {}).slice(0, 90));
send(d, { t: 'create', name: 'D', char: 3, room: 'LIVEX', combat: true }); await wait(400);
ok(has(d, 'err') && !has(d, 'go'), 'same through the create-with-same-name path');
// both players report: A is out and finished, B alive; then B leaves -> A must get the result
send(a, { t: 'jt', ph: 4, x: 1, y: 1, z: 1, r: 0, tm: 0, al: 1 }); send(b, { t: 'jt', ph: 4, x: 5, y: 1, z: 5, r: 0, tm: 1, al: 1 }); await wait(300);
send(a, { t: 'cstat', rd: 1, k: 0, d: 1, out: 1, fin: 1 }); await wait(400);
ok(!has(a, 'cres'), 'no result yet while B is still playing');
send(b, { t: 'leave' }); await wait(600);
ok(has(a, 'cres'), 'B left: A (already finished) gets the result page at once');
const lastLobby = (w) => [...w.msgs].reverse().find((m) => m.t === 'lobby');
ok(lastLobby(a).teams.length === 1, 'after the match the empty team of B is gone from the lobby (teams: ' + lastLobby(a).teams.length + ')');
const cr = a.msgs.find((m) => m.t === 'cres'); ok(cr && cr && cr.win === -1 && cr.teams[0].n === 'A', 'A was out and B left: nobody wins (defeat page): ' + JSON.stringify(cr && cr.teams.map((t) => t.n)));
for (const w of [a, b, c, d]) w.close(); console.log(bad ? 'LIVE NET FAIL' : 'LIVE NET OK'); process.exit(bad ? 1 : 0);
