'use strict';
/* ==========================================================
 *  Biblioteca de componentes (símbolos IEC) – CADe SIMU Web
 *  Coordenadas locales en píxeles, rejilla de 20 px.
 * ========================================================== */
const G = 20;

const ln = (x1, y1, x2, y2, a = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${a}/>`;
const ci = (cx, cy, r, a = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" ${a}/>`;
const re = (x, y, w, h, a = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>`;
const pa = (d, a = '') => `<path d="${d}" ${a}/>`;
const DASH = 'stroke-dasharray="3 3" stroke-width="1.2"';

const LAMP_COLORS = {
  rojo: '#ef4444', verde: '#22c55e', amarillo: '#facc15',
  azul: '#3b82f6', blanco: '#e2e8f0', naranja: '#f97316'
};

const CATS = [
  'Alimentación', 'Protecciones', 'Pulsadores e interruptores',
  'Contactores y relés', 'Temporizadores', 'Receptores', 'Otros'
];

/* ---------- geometría ---------- */
function rotPt(x, y, r) {
  switch (r & 3) {
    case 0: return [x, y];
    case 1: return [-y, x];
    case 2: return [-x, -y];
    default: return [y, -x];
  }
}
function pinAbs(c, i) {
  const p = DEFS[c.type].pins[i];
  const [rx, ry] = rotPt(p[0], p[1], c.rot || 0);
  return [c.x + rx, c.y + ry];
}
const key = p => p[0] + ',' + p[1];
function boxOf(c) {
  const b = DEFS[c.type].box;
  return typeof b === 'function' ? b(c) : b;
}

/* ---------- piezas de dibujo ---------- */
const stubs = x => ln(x, 0, x, 20) + ln(x, 40, x, 60);
const bladeNO = (x, closed) => closed ? ln(x, 40, x - 1, 20) : ln(x, 40, x - 12, 19);
const bladeNC = (x, closed) => ln(x, 20, x + 9, 20) + (closed ? ln(x, 40, x + 10, 19) : ln(x, 40, x - 9, 22));

const ACT = {
  push: ax => ln(ax, 22, ax, 38) + ln(ax, 22, ax - 4, 22) + ln(ax, 38, ax - 4, 38),
  toggle: ax => ln(ax, 22, ax, 38) + ln(ax, 22, ax + 4, 22) + ln(ax, 38, ax - 4, 38),
  mush: ax => pa(`M${ax},20 A10,10 0 0,0 ${ax},40 Z`, 'fill="#dc2626" stroke-width="1.5"'),
  limit: ax => `<polyline points="${ax - 6},22 ${ax},30 ${ax - 6},38"/>` + ci(ax - 8, 30, 3),
  timer: ax => pa(`M${ax + 6},23 A7,7 0 0,0 ${ax + 6},37 Z`),
  thermal: ax => `<polyline points="${ax - 6},34 ${ax - 6},26 ${ax},26 ${ax},34 ${ax + 6},34 ${ax + 6},26"/>`
};

const P2 = [[0, 0], [0, 60]];
const P6 = [[0, 0], [20, 0], [40, 0], [0, 60], [20, 60], [40, 60]];
const pinLbl2 = (a, b) => [{ x: 5, y: 8, t: a, cls: 'pin' }, { x: 5, y: 53, t: b, cls: 'pin' }];
const pinLbl6 = t => [0, 20, 40].flatMap((x, i) => [
  { x: x + 3, y: 8, t: t[i], cls: 'pin' }, { x: x + 3, y: 53, t: t[i + 3], cls: 'pin' }
]);

/* ---------- fábrica de contactos ---------- */
function contactDef(o) {
  const d = {
    label: o.label, cat: o.cat, prefix: o.prefix, refKind: o.refKind,
    props: o.props, interact: o.interact, pins: P2, box: [-32, 0, 58, 60],
    closed(c, ctx) { const a = o.actuated(c, ctx); return o.kind === 'NO' ? a : !a; },
    conduct(c, ctx) { return d.closed(c, ctx) ? [[0, 1]] : []; },
    draw(c, ctx) {
      const cl = d.closed(c, ctx);
      let s = stubs(0) + (o.kind === 'NO' ? bladeNO(0, cl) : bladeNC(0, cl));
      if (o.act) {
        const mx = o.kind === 'NO' ? (cl ? -0.5 : -6) : (cl ? 5 : -4.5);
        const ax = -24, end = (o.act === 'timer' || o.act === 'thermal') ? ax + 6 : ax;
        s += ln(mx, 30, end, 30, DASH) + ACT[o.act](ax);
      }
      return s;
    },
    labels(c) {
      return [{ x: 14, y: 30, t: (o.prefix ? c.name : c.ref) || '' }, ...pinLbl2(o.terms[0], o.terms[1])];
    }
  };
  return d;
}

const A_PRESS = (c, ctx) => ctx.pressed(c.id);
const A_ON = c => !!c.on;
const A_REF = (c, ctx) => ctx.act(c.ref);

function coilLike(o) {
  return {
    label: o.label, cat: o.cat, prefix: o.prefix, actuator: o.actuator,
    pins: P2, loads: [[0, 1]], box: o.box || [-14, 0, 30, 60], props: o.props || ['name'],
    draw(c, ctx) {
      const on = ctx.info(c.id).on;
      return ln(0, 0, 0, 20) + ln(0, 40, 0, 60) + re(-12, 20, 24, 20, on ? 'class="energized"' : '') + (o.extra ? o.extra(c, ctx) : '');
    },
    labels(c, ctx) {
      const L = [{ x: 16, y: o.time ? 24 : 30, t: c.name }, ...pinLbl2('A1', 'A2')];
      if (o.time) {
        const inf = ctx.info(c.id);
        const t = (+c.time || 0);
        L.push({ x: 16, y: 37, t: inf.el ? `${Math.min(inf.el, t).toFixed(1)}/${t} s` : `${t} s`, cls: 'small' });
      }
      return L;
    }
  };
}

function srcDef(label, pot, txt) {
  return {
    label, cat: 'Alimentación', pins: [[0, 0]], pot: [pot], box: [-10, -28, 20, 30],
    draw: () => ln(0, 0, 0, -8) + ci(0, -12, 4),
    labels: () => [{ x: 0, y: -22, t: txt, a: 'middle', cls: 'src' }]
  };
}

function motorRotor(cx, cy, r, inf) {
  if (!inf.run) return '';
  const flip = inf.dir < 0 ? ` translate(${2 * cx},0) scale(-1,1)` : '';
  return `<g class="rotor" transform="rotate(${(inf.ang || 0).toFixed(1)} ${cx} ${cy})${flip}">` +
    pa(`M${cx + r},${cy} A${r},${r} 0 0,1 ${cx},${cy + r}`) +
    `<polygon points="${cx - 6},${cy + r} ${cx + 1},${cy + r - 4} ${cx + 1},${cy + r + 4}" fill="currentColor"/></g>`;
}

/* ==========================================================
 *  Definiciones
 * ========================================================== */
const DEFS = {};

/* --- Alimentación --- */
DEFS.src_3fn = {
  label: 'Red trifásica L1-L2-L3-N', cat: 'Alimentación',
  pins: [[0, 0], [20, 0], [40, 0], [60, 0]], pot: ['L1', 'L2', 'L3', 'N'], box: [-10, -32, 80, 34],
  draw: () => [0, 20, 40, 60].map(x => ln(x, 0, x, -8) + ci(x, -12, 4)).join(''),
  labels: () => ['L1', 'L2', 'L3', 'N'].map((t, i) => ({ x: i * 20, y: -24, t, a: 'middle', cls: 'src' }))
};
DEFS.src_l1 = srcDef('Fase L1', 'L1', 'L1');
DEFS.src_l2 = srcDef('Fase L2', 'L2', 'L2');
DEFS.src_l3 = srcDef('Fase L3', 'L3', 'L3');
DEFS.src_n = srcDef('Neutro N', 'N', 'N');
DEFS.src_pos = srcDef('+24 V DC', '+', '+24V');
DEFS.src_neg = srcDef('0 V DC', '-', '0V');

/* --- Protecciones --- */
DEFS.breaker1 = {
  label: 'Magnetotérmico 1P', cat: 'Protecciones', prefix: 'Q', pins: P2, box: [-32, 0, 58, 60],
  props: ['name', 'on'], interact: 'toggle', defOn: true,
  conduct: c => c.on ? [[0, 1]] : [],
  draw: c => stubs(0) + bladeNO(0, c.on) + ln(-4, 16, 4, 24) + ln(-4, 24, 4, 16) +
    ln(c.on ? -0.5 : -6, 30, -24, 30, DASH) + ACT.toggle(-24),
  labels: c => [{ x: 14, y: 30, t: c.name }, ...pinLbl2('1', '2')]
};
DEFS.breaker3 = {
  label: 'Magnetotérmico 3P', cat: 'Protecciones', prefix: 'Q', pins: P6, box: [-32, 0, 84, 60],
  props: ['name', 'on'], interact: 'toggle', defOn: true,
  conduct: c => c.on ? [[0, 3], [1, 4], [2, 5]] : [],
  draw: c => {
    let s = '';
    for (const x of [0, 20, 40]) s += stubs(x) + bladeNO(x, c.on) + ln(x - 4, 16, x + 4, 24) + ln(x - 4, 24, x + 4, 16);
    return s + ln(-24, 30, c.on ? 39.5 : 34, 30, DASH) + ACT.toggle(-24);
  },
  labels: c => [{ x: 48, y: 30, t: c.name }, ...pinLbl6(['1', '3', '5', '2', '4', '6'])]
};
DEFS.fuse = {
  label: 'Fusible', cat: 'Protecciones', prefix: 'FU', pins: P2, box: [-8, 0, 30, 60], props: ['name'],
  conduct: () => [[0, 1]],
  draw: () => ln(0, 0, 0, 60) + re(-6, 16, 12, 28),
  labels: c => [{ x: 12, y: 30, t: c.name }]
};
DEFS.fuse3 = {
  label: 'Fusibles 3P', cat: 'Protecciones', prefix: 'FU', pins: P6, box: [-8, 0, 72, 60], props: ['name'],
  conduct: () => [[0, 3], [1, 4], [2, 5]],
  draw: () => [0, 20, 40].map(x => ln(x, 0, x, 60) + re(x - 5, 16, 10, 28)).join(''),
  labels: c => [{ x: 50, y: 30, t: c.name }]
};
DEFS.thermal3 = {
  label: 'Relé térmico 3P', cat: 'Protecciones', prefix: 'F', actuator: 'thermal', pins: P6,
  box: [-8, 0, 72, 60], props: ['name'], interact: 'trip',
  conduct: () => [[0, 3], [1, 4], [2, 5]],
  draw: (c, ctx) => {
    const t = ctx.tripped(c.name);
    let s = re(-7, 18, 54, 24, `${DASH} ${t ? 'class="tripped"' : ''}`);
    for (const x of [0, 20, 40]) s += `<polyline points="${x},0 ${x},24 ${x + 6},24 ${x + 6},36 ${x},36 ${x},60"/>`;
    return s;
  },
  labels: (c, ctx) => [{ x: 52, y: 30, t: c.name + (ctx.tripped(c.name) ? ' ⚡' : '') }, ...pinLbl6(['1', '3', '5', '2', '4', '6'])]
};
DEFS.th_nc = contactDef({ label: 'Contacto térmico NC (95-96)', cat: 'Protecciones', kind: 'NC', act: 'thermal', actuated: A_REF, refKind: 'thermal', terms: ['95', '96'], props: ['ref'] });
DEFS.th_no = contactDef({ label: 'Contacto térmico NA (97-98)', cat: 'Protecciones', kind: 'NO', act: 'thermal', actuated: A_REF, refKind: 'thermal', terms: ['97', '98'], props: ['ref'] });

/* --- Pulsadores e interruptores --- */
const PB = 'Pulsadores e interruptores';
DEFS.pb_no = contactDef({ label: 'Pulsador NA (marcha)', cat: PB, prefix: 'S', kind: 'NO', act: 'push', actuated: A_PRESS, terms: ['13', '14'], props: ['name'], interact: 'momentary' });
DEFS.pb_nc = contactDef({ label: 'Pulsador NC (paro)', cat: PB, prefix: 'S', kind: 'NC', act: 'push', actuated: A_PRESS, terms: ['11', '12'], props: ['name'], interact: 'momentary' });
DEFS.sw_no = contactDef({ label: 'Interruptor NA', cat: PB, prefix: 'S', kind: 'NO', act: 'toggle', actuated: A_ON, terms: ['13', '14'], props: ['name', 'on'], interact: 'toggle' });
DEFS.sw_nc = contactDef({ label: 'Interruptor NC', cat: PB, prefix: 'S', kind: 'NC', act: 'toggle', actuated: A_ON, terms: ['11', '12'], props: ['name', 'on'], interact: 'toggle' });
DEFS.estop = contactDef({ label: 'Seta de emergencia', cat: PB, prefix: 'S', kind: 'NC', act: 'mush', actuated: A_ON, terms: ['11', '12'], props: ['name', 'on'], interact: 'toggle' });
DEFS.ls_no = contactDef({ label: 'Final de carrera NA', cat: PB, prefix: 'SQ', kind: 'NO', act: 'limit', actuated: A_ON, terms: ['13', '14'], props: ['name', 'on'], interact: 'toggle' });
DEFS.ls_nc = contactDef({ label: 'Final de carrera NC', cat: PB, prefix: 'SQ', kind: 'NC', act: 'limit', actuated: A_ON, terms: ['11', '12'], props: ['name', 'on'], interact: 'toggle' });

/* --- Contactores y relés --- */
const CR = 'Contactores y relés';
DEFS.coil = coilLike({ label: 'Bobina contactor / relé', cat: CR, prefix: 'KM', actuator: 'coil' });
DEFS.c_pow = {
  label: 'Contactos principales 3P', cat: CR, refKind: 'coil', pins: P6, box: [-16, 0, 76, 60], props: ['ref'],
  conduct: (c, ctx) => ctx.act(c.ref) ? [[0, 3], [1, 4], [2, 5]] : [],
  draw: (c, ctx) => {
    const cl = ctx.act(c.ref);
    let s = '';
    for (const x of [0, 20, 40]) s += stubs(x) + bladeNO(x, cl) + pa(`M${x - 4},20 A4,4 0 0,0 ${x + 4},20`);
    return s + ln(cl ? -1 : -6, 30, cl ? 39 : 34, 30, DASH);
  },
  labels: c => [{ x: 50, y: 30, t: c.ref || '' }, ...pinLbl6(['1', '3', '5', '2', '4', '6'])]
};
DEFS.c_no = contactDef({ label: 'Contacto auxiliar NA', cat: CR, kind: 'NO', act: null, actuated: A_REF, refKind: 'coil', terms: ['13', '14'], props: ['ref'] });
DEFS.c_nc = contactDef({ label: 'Contacto auxiliar NC', cat: CR, kind: 'NC', act: null, actuated: A_REF, refKind: 'coil', terms: ['21', '22'], props: ['ref'] });

/* --- Temporizadores --- */
const TM = 'Temporizadores';
DEFS.timer_on = coilLike({
  label: 'Temporizador a la conexión', cat: TM, prefix: 'KT', actuator: 'timer_on', props: ['name', 'time'], time: true,
  box: [-26, 0, 44, 60], extra: () => re(-24, 20, 12, 20) + ln(-24, 20, -12, 40) + ln(-24, 40, -12, 20)
});
DEFS.timer_off = coilLike({
  label: 'Temporizador a la desconexión', cat: TM, prefix: 'KT', actuator: 'timer_off', props: ['name', 'time'], time: true,
  box: [-26, 0, 44, 60], extra: () => re(-24, 20, 12, 20, 'fill="#1e293b"')
});
DEFS.ct_no = contactDef({ label: 'Contacto temporizado NA', cat: TM, kind: 'NO', act: 'timer', actuated: A_REF, refKind: 'timer', terms: ['67', '68'], props: ['ref'] });
DEFS.ct_nc = contactDef({ label: 'Contacto temporizado NC', cat: TM, kind: 'NC', act: 'timer', actuated: A_REF, refKind: 'timer', terms: ['55', '56'], props: ['ref'] });

/* --- Receptores --- */
const RC = 'Receptores';
DEFS.lamp = {
  label: 'Lámpara / piloto', cat: RC, prefix: 'H', pins: P2, loads: [[0, 1]], box: [-14, 0, 30, 60], props: ['name', 'color'],
  draw: (c, ctx) => {
    const on = ctx.info(c.id).on, col = LAMP_COLORS[c.color] || LAMP_COLORS.rojo;
    const f = on ? `fill="${col}" style="filter:drop-shadow(0 0 7px ${col})"` : `fill="${col}" fill-opacity="0.15"`;
    return ln(0, 0, 0, 18) + ln(0, 42, 0, 60) + ci(0, 30, 12, f) + ln(-8.5, 21.5, 8.5, 38.5) + ln(-8.5, 38.5, 8.5, 21.5);
  },
  labels: c => [{ x: 16, y: 30, t: c.name }, ...pinLbl2('X1', 'X2')]
};
DEFS.buzzer = {
  label: 'Timbre / bocina', cat: RC, prefix: 'HA', pins: P2, loads: [[0, 1]], box: [-14, 0, 30, 60], props: ['name'],
  draw: (c, ctx) => ln(0, 0, 0, 22) + pa('M-12,22 L12,22 A12,12 0 0,1 -12,22 Z', ctx.info(c.id).on ? 'class="energized-y"' : '') + ln(0, 34, 0, 60),
  labels: c => [{ x: 16, y: 30, t: c.name }]
};
DEFS.valve = {
  label: 'Electroválvula', cat: RC, prefix: 'Y', pins: P2, loads: [[0, 1]], box: [-14, 0, 30, 60], props: ['name'],
  draw: (c, ctx) => ln(0, 0, 0, 20) + ln(0, 40, 0, 60) + re(-12, 20, 24, 20, ctx.info(c.id).on ? 'class="energized"' : '') + ln(-12, 40, 12, 20),
  labels: c => [{ x: 16, y: 30, t: c.name }]
};
DEFS.motor1 = {
  label: 'Motor monofásico', cat: RC, prefix: 'M', pins: [[0, 0], [20, 0]], loads: [[0, 1]], box: [-6, 0, 32, 74], props: ['name'],
  draw: (c, ctx) => {
    const inf = ctx.info(c.id);
    return ln(0, 0, 0, 31) + ln(20, 0, 20, 31) + ci(10, 50, 22, inf.run ? 'class="running"' : '') + motorRotor(10, 50, 16, inf);
  },
  labels: c => [{ x: 10, y: 45, t: 'M', a: 'middle', cls: 'big' }, { x: 10, y: 59, t: '1~', a: 'middle', cls: 'small' }, { x: 36, y: 66, t: c.name }]
};
DEFS.motor3 = {
  label: 'Motor trifásico', cat: RC, prefix: 'M', pins: [[0, 0], [20, 0], [40, 0]], box: [-6, 0, 52, 80], props: ['name'],
  draw: (c, ctx) => {
    const inf = ctx.info(c.id);
    return ln(0, 0, 0, 39) + ln(20, 0, 20, 28) + ln(40, 0, 40, 39) + ci(20, 52, 24, inf.run ? 'class="running"' : '') + motorRotor(20, 52, 18, inf);
  },
  labels: (c, ctx) => {
    const inf = ctx.info(c.id);
    const L = [{ x: 20, y: 47, t: 'M', a: 'middle', cls: 'big' }, { x: 20, y: 61, t: '3~', a: 'middle', cls: 'small' },
      { x: 50, y: 70, t: c.name }, { x: 3, y: 8, t: 'U', cls: 'pin' }, { x: 23, y: 8, t: 'V', cls: 'pin' }, { x: 43, y: 8, t: 'W', cls: 'pin' }];
    if (inf.run) L.push({ x: 50, y: 84, t: inf.dir > 0 ? '↻ horario' : '↺ antihorario', cls: 'state' });
    return L;
  }
};
DEFS.motor6 = {
  label: 'Motor trifásico 6 bornes (Y/Δ)', cat: RC, prefix: 'M',
  pins: [[0, 0], [20, 0], [40, 0], [0, 100], [20, 100], [40, 100]],
  loads: [[0, 4], [1, 5], [2, 3]], box: [-6, 0, 52, 100], props: ['name'],
  draw: (c, ctx) => {
    const inf = ctx.info(c.id);
    return ln(0, 0, 0, 37) + ln(20, 0, 20, 26) + ln(40, 0, 40, 37) +
      ln(0, 63, 0, 100) + ln(20, 74, 20, 100) + ln(40, 63, 40, 100) +
      ci(20, 50, 24, inf.run ? 'class="running"' : '') + motorRotor(20, 50, 18, inf);
  },
  labels: (c, ctx) => {
    const inf = ctx.info(c.id);
    const L = [{ x: 20, y: 45, t: 'M', a: 'middle', cls: 'big' }, { x: 20, y: 59, t: '3~', a: 'middle', cls: 'small' },
      { x: 50, y: 30, t: c.name },
      ...['U1', 'V1', 'W1'].map((t, i) => ({ x: i * 20 + 3, y: 8, t, cls: 'pin' })),
      ...['W2', 'U2', 'V2'].map((t, i) => ({ x: i * 20 + 3, y: 93, t, cls: 'pin' }))];
    if (inf.run) L.push({ x: 50, y: 50, t: inf.mode === 'Δ' ? 'Triángulo Δ' : 'Estrella Y', cls: 'state' },
      { x: 50, y: 64, t: inf.dir > 0 ? '↻ horario' : '↺ antihorario', cls: 'state' });
    return L;
  }
};

/* --- Otros --- */
DEFS.text = {
  label: 'Texto', cat: 'Otros', pins: [], props: ['text'],
  box: c => [-4, -10, Math.max(30, String(c.text || '').length * 7 + 8), 20],
  draw: () => '',
  labels: c => [{ x: 0, y: 0, t: c.text || 'Texto', cls: 'free' }]
};

/* contexto de dibujo en modo edición (todo en reposo) */
const EDIT_CTX = { act: () => false, pressed: () => false, tripped: () => false, info: () => ({}) };
