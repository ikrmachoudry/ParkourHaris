// v780: FORCE REVIVE button (cfdrv): droid appears beside the downed player and revives him in ~5 s, even with bots near. // was v568: shared match, one human + his droid per team: when he is DOWN (jt ph 7) the server's droid walks to him and sends 'jr' (from -777). Run: PORT=3997 node server.js & node tools/nettest_droid_revive.js
import WebSocket from 'ws';
const URL = 'ws://localhost:' + (process.env.PORT || 3997) + '/ws'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const mk = () => new Promise((res) => { const w = new WebSocket(URL); w.msgs = []; w.on('message', (d) => w.msgs.push(JSON.parse(d))); w.on('open', () => res(w)); });
const send = (w, o) => w.send(JSON.stringify(o)); const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const last = (w, t) => [...w.msgs].reverse().find((m) => m.t === t);
const a = await mk(), b = await mk();
send(a, { t: 'create', name: 'A', char: 0, room: 'DFR', combat: true }); await wait(300); send(b, { t: 'join', name: 'B', char: 1, room: 'DFR', combat: true }); await wait(300);
send(a, { t: 'tsolo' }); await wait(200); send(b, { t: 'tsolo' }); await wait(300); send(a, { t: 'start' }); await wait(2500);
const jt = (w, ph, x, z, o = {}) => send(w, { t: 'jt', ph, x, y: 5, z, r: 0, sp: 0, al: ph === 7 ? 0 : 1, dd: 0, hp: 100, tm: w === a ? 0 : 1, ...o });
const pump = async (ms, f) => { for (let t = 0; t < ms; t += 120) { f(); await wait(120); } };
await pump(5000, () => { jt(a, 4, 1500 + 20, 1500 + 20); jt(b, 4, 1500 - 150, 1500 - 150); });   // both land (A near the island centre, B far away)
await pump(7000, () => { jt(a, 4, 1500 + 20, 1500 + 20); jt(b, 4, 1500 - 150, 1500 - 150); });
a.msgs.length = 0; b.msgs.length = 0;
let got = null; const t0 = Date.now(); let sent = false;
for (let i = 0; i < 100 && !got; i++) { jt(a, 7, 1500 + 20, 1500 + 20, { kl: 3, lf: 2 }); jt(b, 4, 1500 - 150, 1500 - 150, { kl: 1, lf: 3 }); if (i === 5 && !sent) { send(a, { t: 'cfdrv' }); sent = true; } await wait(120); got = a.msgs.find((m) => m.t === 'jr'); }
ok(!!got && got.from === -777, 'cfdrv: the droid revived me ' + (got ? 'after ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s' : '(none in 12 s)'));
const rel = [...b.msgs].reverse().find((m) => m.t === 'jt' && m.id === (last(a, 'welcome') || {}).id) || [...b.msgs].reverse().find((m) => m.t === 'jt' && m.kl === 3);
ok(!!rel && rel.kl === 3 && rel.lf === 2, 'teammates get my kills (3) and lives (2): ' + JSON.stringify(rel && { kl: rel.kl, lf: rel.lf }));
for (const w of [a, b]) w.close(); console.log(bad ? 'FDRV FAIL' : 'FDRV OK'); process.exit(bad ? 1 : 0);
