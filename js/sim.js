'use strict';
/* ==========================================================
 *  Motor de simulación – CADe SIMU Web
 *  - Nodos eléctricos mediante union-find (cables + contactos cerrados)
 *  - Cargas (bobinas, lámparas, motores…) activas si existe un camino
 *    entre dos potenciales distintos (L1/L2/L3/N o +/-).
 *  - Cortocircuito: un mismo nodo con dos potenciales diferentes.
 * ========================================================== */
const AC = new Set(['L1', 'L2', 'L3', 'N']);
const DC = new Set(['+', '-']);
const validPair = (p, q) => p !== q && ((AC.has(p) && AC.has(q)) || (DC.has(p) && DC.has(q)));
const PH = { L1: 0, L2: 1, L3: 2 };

class UF {
  constructor() { this.p = new Map(); }
  find(x) {
    const p = this.p;
    if (!p.has(x)) { p.set(x, x); return x; }
    let r = x;
    while (p.get(r) !== r) r = p.get(r);
    while (p.get(x) !== r) { const n = p.get(x); p.set(x, r); x = n; }
    return r;
  }
  union(a, b) { a = this.find(a); b = this.find(b); if (a !== b) this.p.set(a, b); }
  clone() { const u = new UF(); u.p = new Map(this.p); return u; }
}

function onSeg(p, a, b) {
  if (a[0] === b[0] && p[0] === a[0]) return p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
  if (a[1] === b[1] && p[1] === a[1]) return p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]);
  return false;
}

/* Conectividad fija (cables, uniones en T, pines sobre cables) */
function buildBase(doc) {
  const uf = new UF();
  for (const w of doc.wires) {
    w.pts.forEach((p, i) => { uf.find(key(p)); if (i) uf.union(key(w.pts[i - 1]), key(p)); });
  }
  const pts = [];
  for (const w of doc.wires) if (w.pts.length) pts.push(w.pts[0], w.pts[w.pts.length - 1]);
  for (const c of doc.comps) DEFS[c.type].pins.forEach((_, i) => pts.push(pinAbs(c, i)));
  for (const p of pts) {
    for (const w of doc.wires) {
      for (let i = 1; i < w.pts.length; i++) {
        if (onSeg(p, w.pts[i - 1], w.pts[i])) { uf.union(key(p), key(w.pts[i - 1])); break; }
      }
    }
  }
  return uf;
}

function sameAct(a, b) {
  for (const k in a) if (!!a[k] !== !!b[k]) return false;
  for (const k in b) if (!!a[k] !== !!b[k]) return false;
  return true;
}

const Sim = {
  running: false, short: false, act: {}, pressed: {}, tripped: {}, timers: {}, info: {},
  angles: {}, uf: null, pots: new Map(), base: null, last: null, shortNets: new Set(),

  start(doc) {
    Object.assign(this, {
      running: true, short: false, act: {}, pressed: {}, tripped: {}, timers: {}, info: {},
      angles: {}, last: null, shortNets: new Set(), pots: new Map()
    });
    this.base = buildBase(doc);
    this.uf = this.base.clone();
  },
  stop() { this.running = false; this.short = false; this.act = {}; this.info = {}; this.pressed = {}; },

  ctx() {
    const S = this;
    return {
      act: n => !!S.act[n], pressed: id => !!S.pressed[id],
      tripped: n => !!S.tripped[n], info: id => S.info[id] || {}
    };
  },

  /* potencial(es) del nodo donde está el punto p */
  potsAt(p) {
    if (!this.uf) return null;
    const n = this.uf.find(key(p));
    return { net: n, pots: this.pots.get(n), short: this.shortNets.has(n) };
  },

  step(doc, now) {
    if (!this.running) return;
    const dt = this.last == null ? 0 : Math.min(0.1, now - this.last);
    this.last = now;
    if (this.short) return;
    const ctx = this.ctx();

    for (let iter = 0; iter < 15; iter++) {
      const uf = this.base.clone();
      for (const c of doc.comps) {
        const d = DEFS[c.type];
        if (d.conduct) for (const [i, j] of d.conduct(c, ctx)) uf.union(key(pinAbs(c, i)), key(pinAbs(c, j)));
      }
      const net = (c, i) => uf.find(key(pinAbs(c, i)));

      // potenciales de las fuentes
      const pots = new Map();
      for (const c of doc.comps) {
        const d = DEFS[c.type];
        if (d.pot) d.pot.forEach((p, i) => {
          const n = net(c, i);
          if (!pots.has(n)) pots.set(n, new Set());
          pots.get(n).add(p);
        });
      }
      this.uf = uf; this.pots = pots;
      const shortNets = [...pots].filter(([, s]) => s.size > 1).map(([n]) => n);
      if (shortNets.length) { this.short = true; this.shortNets = new Set(shortNets); break; }

      // grafo de cargas
      const edges = [], adj = new Map();
      for (const c of doc.comps) {
        const d = DEFS[c.type];
        if (d.loads) d.loads.forEach(([i, j], li) => edges.push({ c, li, a: net(c, i), b: net(c, j) }));
      }
      edges.forEach((e, idx) => {
        for (const n of [e.a, e.b]) { if (!adj.has(n)) adj.set(n, []); adj.get(n).push(idx); }
      });
      const reach = (start, ex) => {
        const seen = new Set([start]), q = [start], out = new Set();
        while (q.length) {
          const n = q.pop();
          const ps = pots.get(n);
          // un nodo con potencial fijo termina el camino
          if (ps) { ps.forEach(p => out.add(p)); continue; }
          for (const idx of adj.get(n) || []) {
            if (idx === ex) continue;
            const e = edges[idx], o = e.a === n ? e.b : e.a;
            if (!seen.has(o)) { seen.add(o); q.push(o); }
          }
        }
        return out;
      };
      const info = {};
      edges.forEach((e, idx) => {
        let on = false;
        if (e.a !== e.b) {
          const A = reach(e.a, idx), B = reach(e.b, idx);
          outer: for (const p of A) for (const q of B) if (validPair(p, q)) { on = true; break outer; }
        }
        const I = info[e.c.id] || (info[e.c.id] = { on: true, loads: [] });
        I.loads[e.li] = on;
        if (!on) I.on = false;
      });

      // motores
      for (const c of doc.comps) {
        if (c.type === 'motor1') {
          const I = info[c.id];
          if (I && I.on) { I.run = true; I.dir = 1; }
          continue;
        }
        if (c.type !== 'motor3' && c.type !== 'motor6') continue;
        const ph = [0, 1, 2].map(i => {
          const s = pots.get(net(c, i));
          if (!s || s.size !== 1) return null;
          const p = [...s][0];
          return p in PH ? PH[p] : null;
        });
        let run = ph.every(x => x !== null) && new Set(ph).size === 3;
        const I = info[c.id] || (info[c.id] = {});
        if (c.type === 'motor6') {
          run = run && !!I.on;
          if (run) I.mode = [3, 4, 5].every(i => pots.has(net(c, i))) ? 'Δ' : 'Y';
        }
        I.run = run;
        I.dir = run ? (((ph[1] - ph[0] + 3) % 3 === 1) ? 1 : -1) : 0;
      }

      // actuadores (bobinas, temporizadores, térmicos)
      const newAct = {}, timerOn = {};
      for (const c of doc.comps) {
        const d = DEFS[c.type];
        if (!d.actuator || !c.name) continue;
        const on = !!(info[c.id] && info[c.id].on);
        if (d.actuator === 'coil') newAct[c.name] = newAct[c.name] || on;
        else if (d.actuator === 'thermal') newAct[c.name] = newAct[c.name] || !!this.tripped[c.name];
        else {
          const t = timerOn[c.name] || (timerOn[c.name] = { on: false, type: d.actuator, T: 0 });
          t.on = t.on || on; t.T = Math.max(t.T, +c.time || 0);
        }
      }
      for (const name in timerOn) {
        const t = timerOn[name];
        const st = this.timers[name] || (this.timers[name] = { since: null, offAt: null, el: 0 });
        if (t.type === 'timer_on') {
          if (t.on) {
            if (st.since == null) st.since = now;
            st.el = now - st.since;
            newAct[name] = newAct[name] || st.el >= t.T;
          } else { st.since = null; st.el = 0; }
        } else {
          if (t.on) { st.offAt = null; st.el = 0; newAct[name] = true; }
          else {
            if (this.act[name] && st.offAt == null) st.offAt = now;
            const a = st.offAt != null && now - st.offAt < t.T;
            st.el = a ? now - st.offAt : 0;
            if (!a) st.offAt = null;
            newAct[name] = newAct[name] || a;
          }
        }
      }
      const changed = !sameAct(newAct, this.act);
      this.act = newAct; this.info = info;
      if (!changed) break;
    }

    // datos para dibujo
    for (const c of doc.comps) {
      const d = DEFS[c.type];
      if ((d.actuator === 'timer_on' || d.actuator === 'timer_off') && this.timers[c.name]) {
        (this.info[c.id] || (this.info[c.id] = {})).el = this.timers[c.name].el;
      }
      const I = this.info[c.id];
      if (I && I.run) {
        this.angles[c.id] = ((this.angles[c.id] || 0) + I.dir * dt * 540) % 360;
        I.ang = this.angles[c.id];
      }
    }
  }
};
