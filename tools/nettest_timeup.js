// v807: time up in a team-up match: a player who has not reported yet is NOT listed as out - the verdict waits for him (20 s) and the team with more kills wins when both are alive.  Run: PORT=3997 node server.js & node tools/nettest_timeup.js
import WebSocket from 'ws';
const URL = 'ws://localhost:' + (process.env.PORT || 3997) + '/ws'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const mk = () => new Promise((res) => { const w = new WebSocket(URL); w.msgs = []; w.on('message', (d) => w.msgs.push(JSON.parse(d))); w.on('open', () => res(w)); });
const send = (w, o) => w.send(JSON.stringify(o)); const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const has = (w, t) => w.msgs.find((m) => m.t === t);
const a = await mk(), b = await mk();
send(a, { t: 'create', name: 'Ikrma', char: 0, room: 'TUP', combat: true }); await wait(300);
send(b, { t: 'join', name: 'Haris', char: 1, room: 'TUP', combat: true }); await wait(300);
send(b, { t: 'tcreate', name: 'HARISTEAM' }); await wait(300);
send(a, { t: 'start' }); await wait(800);
const base = { t: 'jt', ph: 5, x: 5, y: 1, z: 5, r: 0, sp: 0, al: 1, hp: 100, st: 0, rn: 1 };
send(a, { ...base, tm: 0, kl: 8 }); send(b, { ...base, tm: 1, kl: 16 }); await wait(400);
send(a, { t: 'cstat', rd: 1, k: 8, d: 1, bots: {}, ply: {}, dby: {}, out: 0, fin: 1, tu: 1 });   // the laptop's clock reaches 0 first
await wait(5000);
ok(!has(a, 'cres'), 'after 5 s the verdict is NOT built yet (Haris is still playing)');
send(b, { t: 'cstat', rd: 1, k: 16, d: 3, bots: {}, ply: {}, dby: {}, out: 0, fin: 1, tu: 1 }); await wait(800);
const r = has(a, 'cres'); ok(!!r, 'verdict arrives as soon as Haris reports'); ok(r && r.win === 1, 'Haris (16 kills, alive) wins, not the laptop player (8 kills)');
for (const w of [a, b]) w.close(); console.log(bad ? 'TIMEUP FAIL' : 'TIMEUP OK'); process.exit(bad ? 1 : 0);
