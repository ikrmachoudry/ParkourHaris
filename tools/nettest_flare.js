// v727 FLARE GUN online: the server decides (alive + landed, near his place, inside the blue circle, at most 2 flare drops a match) and answers only the shooter with cfr;
// every player gets the 'flare' event and, 4 s later, the airplane (n >= 100) and the airland event with the care package loot.   Run: PORT=3997 node server.js & node tools/nettest_flare.js
import WebSocket from 'ws';
const URL = 'ws://localhost:' + (process.env.PORT || 3997) + '/ws'; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const mk = () => new Promise((res) => { const w = new WebSocket(URL); w.msgs = []; w.on('message', (d) => w.msgs.push(JSON.parse(d))); w.on('open', () => res(w)); });
const send = (w, o) => w.send(JSON.stringify(o)); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ce = (w, k) => w.msgs.filter((m) => m.t === 'ce').flatMap((m) => m.e).filter((e) => e.k === k);
const a = await mk(), b = await mk();
send(a, { t: 'create', name: 'A', char: 0, room: 'FLARE1', combat: true, map: process.env.MAP }); await wait(300);
send(b, { t: 'join', name: 'B', char: 1, room: 'FLARE1', combat: true, map: process.env.MAP }); await wait(300);
send(a, { t: 'start' }); await wait(8500);
const S = { a: [20, 30, 1], b: [80, -60, 1] }; const pos = (w, x, z, al = 1) => { S[w === a ? 'a' : 'b'] = [x, z, al]; };
const keep = setInterval(() => { for (const [w, k] of [[a, 'a'], [b, 'b']]) send(w, { t: 'jt', x: 1500 + S[k][0], y: 5, z: 1500 + S[k][1], r: 0, ph: 4, al: S[k][2], tm: w === a ? 0 : 1, sp: 0, st: 0 }); }, 100); await wait(500);
send(a, { t: 'chello' }); send(b, { t: 'chello' });
// 1) too far from where I really stand -> refused, only A gets the answer
send(a, { t: 'cflare', x: 200, z: 200 }); await wait(400);
let r = a.msgs.filter((m) => m.t === 'cfr'); ok(r.length === 1 && r[0].ok === 0, 'a flare far from my real place is refused (cfr ok 0: ' + (r[0] && r[0].why) + ')');
ok(!b.msgs.some((m) => m.t === 'cfr'), 'the other player gets no answer');
// 2) a dead player cannot fire
pos(b, 80, -60, 0); await wait(350); send(b, { t: 'cflare', x: 80, z: -60 }); await wait(400);
r = b.msgs.filter((m) => m.t === 'cfr'); ok(r.length === 1 && r[0].ok === 0, 'a flare from a dead / not landed player is refused');
pos(b, 80, -60, 1); await wait(350);
// 3) a good shot
send(a, { t: 'cflare', x: 20, z: 30 }); await wait(500);
r = a.msgs.filter((m) => m.t === 'cfr'); ok(r.length === 2 && r[1].ok === 1, 'a flare inside the circle, where I stand: accepted (cfr ok 1)');
console.log('  flare events a/b:', ce(a, 'flare').length, ce(b, 'flare').length, JSON.stringify(a.msgs.filter((m) => m.t === 'cfr'))); ok(ce(a, 'flare').length === 1 && ce(b, 'flare').length === 1, 'BOTH players get the flare event (everybody sees it)');
const fe = ce(b, 'flare')[0]; ok(fe && Math.abs(fe.x - 20) < 0.1 && Math.abs(fe.z - 30) < 0.1, 'the flare event carries the spot');
// 4) the same spot again: refused
await wait(3600); send(a, { t: 'cflare', x: 20, z: 30 }); await wait(400); r = a.msgs.filter((m) => m.t === 'cfr'); ok(r.length === 3 && r[2].ok === 0, 'a second flare onto the same spot is refused');
// 5) the plane comes ~4 s after the shot, the crate ~31 s after
await wait(4500); const pl = ce(a, 'airplane').filter((e) => e.n >= 100); ok(pl.length === 1 && Math.abs(pl[0].x - 20) < 0.1 && pl[0].hd.length === 2, 'the flare plane (n >= 100) comes to the spot');
ok(ce(b, 'airplane').filter((e) => e.n >= 100).length === 1, 'the other player sees the plane too');
// 6) a second flare elsewhere is fine, a third is refused (2 a match)
send(b, { t: 'cflare', x: 80, z: -60 }); await wait(500); r = b.msgs.filter((m) => m.t === 'cfr'); ok(r.length === 2 && r[1].ok === 1, 'a second flare drop somewhere else is accepted');
send(a, { t: 'cflare', x: 20, z: 30 }); await wait(400); send(a, { t: 'cflare', x: 20, z: 30 }); await wait(400);
pos(a, -100, 100); await wait(350); send(a, { t: 'cflare', x: -100, z: 100 }); await wait(500); r = a.msgs.filter((m) => m.t === 'cfr'); ok(r[r.length - 1].ok === 0 && /2 FLARE/.test(r[r.length - 1].why), 'the third flare of the match is refused (max 2)');
// 7) the care package lands with loot
await wait(30000); const ld = ce(a, 'airland').filter((e) => e.n >= 100); ok(ld.length >= 1, 'the care package lands (airland event)');
const gold = a.msgs.filter((m) => m.t === 'ce').flatMap((m) => m.e).filter((e) => e.k === 'lootnew' && e.i && e.i[7] === 2); ok(gold.length >= 12, 'the care package holds the gold loot (' + gold.length + ' items: ' + gold.map((e) => e.i[1]).join(',') + ')');
clearInterval(keep); a.close(); b.close(); console.log(bad ? 'FLARE NET FAIL' : 'FLARE NET OK'); process.exit(bad ? 1 : 0);
