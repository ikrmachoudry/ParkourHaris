// v702: "why does the game restart by itself?" A phone browser that kills the tab for memory leaves no trace, so the page writes a tiny snapshot (map, time, JS memory, geometries, textures, frame rate, visible or hidden) to localStorage every 4 s while it is open.
// A normal exit (pagehide) or a move to the background (the phone may evict a hidden tab: expected) marks it. If the NEXT start finds a snapshot taken while the tab was VISIBLE and never closed, the previous session ended suddenly: a small note says when, where and with how much memory.
const K = 'ph_live', K2 = 'ph_lastcrash';
const rd = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
export function initCrashLog(getInfo, ver) {
  try {
    const prev = rd(K);
    if (prev && !prev.clean && !prev.hid && prev.v === ver && Date.now() - prev.t < 6 * 3600e3 && prev.up > 20) {
      const note = { ...prev, found: Date.now() }; wr(K2, note);
      setTimeout(() => { try {
        const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:99999;max-width:92vw;padding:6px 12px;border-radius:10px;background:rgba(120,20,20,.88);color:#fff;font:600 11px system-ui,sans-serif;text-align:center;pointer-events:auto';
        d.textContent = 'The last game ended suddenly after ' + Math.round(prev.up) + ' s' + (prev.map ? ' on ' + prev.map : '') + (prev.mem ? ' (memory ' + prev.mem + ' MB, ' + prev.tex + ' textures, ' + prev.geo + ' meshes, ' + prev.fps + ' fps)' : '') + '. Tap to hide.';
        d.onclick = () => d.remove(); document.body.appendChild(d); setTimeout(() => d.remove(), 20000);
      } catch (e) { /* noop */ } }, 2500);
    }
    const t0 = Date.now(); let clean = false;
    const snap = () => { try {
      const i = getInfo() || {}, pm = performance && performance.memory;
      wr(K, { t: Date.now(), v: ver, up: (Date.now() - t0) / 1000, hid: !!document.hidden, clean, map: String(i.map || '').slice(0, 30), mem: pm ? Math.round(pm.usedJSHeapSize / 1048576) : 0, geo: i.geo || 0, tex: i.tex || 0, fps: i.fps || 0, ua: (navigator.userAgent.match(/iPhone|iPad|Android/) || [''])[0] });
    } catch (e) { /* noop */ } };
    setInterval(snap, 4000); snap();
    document.addEventListener('visibilitychange', snap);
    window.addEventListener('pagehide', (e) => { clean = true; snap(); });
    window.addEventListener('pageshow', () => { clean = false; });
  } catch (e) { /* noop */ }
}
