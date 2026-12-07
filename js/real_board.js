'use strict';
/* ==========================================================
 *  Tablero Eléctrico Real – CADe SIMU Web
 *  Compila el esquema IEC (doc) en un tablero físico con
 *  carriles DIN, canaletas, borneras, dispositivos reales y
 *  cableado punto a punto interactivo.
 * ========================================================== */
const RealBoard = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  const POT_INFO = {
    L1: { label: 'L1', color: '#92400e', name: 'Marrón (L1)' },
    L2: { label: 'L2', color: '#1e293b', name: 'Negro (L2)' },
    L3: { label: 'L3', color: '#64748b', name: 'Gris (L3)' },
    N:  { label: 'N',  color: '#2563eb', name: 'Azul (N)' },
    '+': { label: '+24V', color: '#dc2626', name: 'Rojo (+24V)' },
    '-': { label: '0V', color: '#1d4ed8', name: 'Azul (0V)' }
  };

  const COLOR_NAME = {
    '#0f172a': 'Negro', '#1e293b': 'Negro', '#92400e': 'Marrón',
    '#64748b': 'Gris', '#dc2626': 'Rojo', '#2563eb': 'Azul',
    '#1d4ed8': 'Azul', '#16a34a': 'Verde', '#ea580c': 'Naranja', '#9333ea': 'Morado'
  };

  /* -------------------- compilación de dispositivos físicos -------------------- */
  function build(doc) {
    const devs = [];
    const pinMap = new Map(); // `${cid}:${pinIdx}` -> terminal
    const srcPotTerm = new Map(); // pot ('L1', 'N', ...) -> terminal de bornera

    // 1. Bornera de alimentación (agrupa todas las fuentes presentes)
    const presentPots = [];
    const potOrder = ['L1', 'L2', 'L3', 'N', '+', '-'];
    const srcComps = [];
    for (const c of doc.comps) {
      const d = DEFS[c.type];
      if (!d || !d.pot) continue;
      srcComps.push(c);
      d.pot.forEach(p => { if (!presentPots.includes(p)) presentPots.push(p); });
    }
    presentPots.sort((a, b) => potOrder.indexOf(a) - potOrder.indexOf(b));
    if (presentPots.length) {
      const bornera = {
        id: 'dev_bornera', kind: 'bornera', name: 'X0 (Red)', type: srcComps[0].type,
        zone: 1, w: Math.max(84, presentPots.length * 28 + 18), h: 74,
        pots: presentPots, terms: [], cids: srcComps.map(c => c.id)
      };
      presentPots.forEach((p, idx) => {
        const t = {
          id: `t_born_${p}`, devId: bornera.id, devName: 'Bornera',
          label: POT_INFO[p]?.label || p, pot: p, side: 'bottom', zone: 1,
          ox: 20 + idx * 28, oy: bornera.h - 10
        };
        bornera.terms.push(t);
        srcPotTerm.set(p, t);
      });
      for (const c of srcComps) {
        DEFS[c.type].pot.forEach((p, i) => {
          const t = srcPotTerm.get(p);
          if (t) pinMap.set(`${c.id}:${i}`, t);
        });
      }
      devs.push(bornera);
    }

    // 2. Protecciones (Rail 1)
    for (const c of doc.comps) {
      if (!['breaker1', 'breaker3', 'fuse', 'fuse3'].includes(c.type)) continue;
      const is3P = c.type === 'breaker3' || c.type === 'fuse3';
      const isFuse = c.type === 'fuse' || c.type === 'fuse3';
      const w = is3P ? 96 : 56, h = 92;
      const dev = {
        id: 'dev_' + c.id, kind: c.type, name: c.name || (isFuse ? 'FU' : 'Q'),
        type: c.type, zone: 1, w, h, comp: c, cid: c.id, terms: []
      };
      const cols = is3P ? [22, 48, 74] : [28];
      const topLbls = is3P ? ['1', '3', '5'] : ['1'];
      const botLbls = is3P ? ['2', '4', '6'] : ['2'];
      cols.forEach((ox, idx) => {
        const tTop = { id: `t_${c.id}_${idx}`, devId: dev.id, devName: dev.name, label: topLbls[idx], side: 'top', zone: 1, ox, oy: 10, cid: c.id, pinIdx: idx };
        const pBot = is3P ? idx + 3 : 1;
        const tBot = { id: `t_${c.id}_${pBot}`, devId: dev.id, devName: dev.name, label: botLbls[idx], side: 'bottom', zone: 1, ox, oy: h - 10, cid: c.id, pinIdx: pBot };
        dev.terms.push(tTop, tBot);
        pinMap.set(`${c.id}:${idx}`, tTop);
        pinMap.set(`${c.id}:${pBot}`, tBot);
      });
      devs.push(dev);
    }

    // 3. Contactores (agrupa bobina + contactos principales + auxiliares por nombre)
    const contactorGroups = new Map();
    const getCGrp = name => {
      const k = name || 'KM?';
      if (!contactorGroups.has(k)) contactorGroups.set(k, { name: k, coils: [], pows: [], nos: [], ncs: [] });
      return contactorGroups.get(k);
    };
    for (const c of doc.comps) {
      if (c.type === 'coil') getCGrp(c.name).coils.push(c);
      else if (c.type === 'c_pow') getCGrp(c.ref).pows.push(c);
      else if (c.type === 'c_no') getCGrp(c.ref).nos.push(c);
      else if (c.type === 'c_nc') getCGrp(c.ref).ncs.push(c);
    }
    const noPairs = [['13', '14'], ['43', '44'], ['53', '54']];
    const ncPairs = [['21', '22'], ['31', '32'], ['61', '62']];
    for (const [k, grp] of contactorGroups) {
      const auxCols = grp.nos.length + grp.ncs.length;
      const w = Math.max(106, 94 + auxCols * 22);
      const h = 104;
      const mainComp = grp.coils[0] || grp.pows[0] || grp.nos[0] || grp.ncs[0];
      const dev = {
        id: 'dev_km_' + k, kind: 'contactor', name: k, type: mainComp.type,
        zone: 2, w, h, grp, cid: mainComp.id, terms: []
      };
      // Bornes de potencia 1-3-5 / 2-4-6 + bobina A1/A2
      const powXs = [18, 40, 62];
      grp.pows.forEach((pc, pIdx) => {
        [0, 1, 2].forEach(i => {
          const tTop = { id: `t_km_${k}_p${pIdx}_${i}`, devId: dev.id, devName: k, label: ['1', '3', '5'][i], side: 'top', zone: 2, ox: powXs[i], oy: 10, cid: pc.id, pinIdx: i };
          const tBot = { id: `t_km_${k}_p${pIdx}_${i + 3}`, devId: dev.id, devName: k, label: ['2', '4', '6'][i], side: 'bottom', zone: 2, ox: powXs[i], oy: h - 10, cid: pc.id, pinIdx: i + 3 };
          if (pIdx === 0) dev.terms.push(tTop, tBot);
          pinMap.set(`${pc.id}:${i}`, dev.terms.find(t => t.ox === powXs[i] && t.side === 'top') || tTop);
          pinMap.set(`${pc.id}:${i + 3}`, dev.terms.find(t => t.ox === powXs[i] && t.side === 'bottom') || tBot);
        });
      });
      // Si no hay contactos de potencia, mostrar etiquetas visuales de bornes igualmente
      if (!grp.pows.length) {
        [0, 1, 2].forEach(i => {
          dev.terms.push(
            { id: `t_km_${k}_vtop_${i}`, devId: dev.id, devName: k, label: ['1', '3', '5'][i], side: 'top', zone: 2, ox: powXs[i], oy: 10 },
            { id: `t_km_${k}_vbot_${i}`, devId: dev.id, devName: k, label: ['2', '4', '6'][i], side: 'bottom', zone: 2, ox: powXs[i], oy: h - 10 }
          );
        });
      }
      // Auxiliares NA y NC
      let ax = 84;
      grp.nos.forEach((nc, i) => {
        const [l1, l2] = noPairs[i % noPairs.length];
        const t1 = { id: `t_km_${k}_no${i}_0`, devId: dev.id, devName: k, label: l1, side: 'top', zone: 2, ox: ax, oy: 10, cid: nc.id, pinIdx: 0 };
        const t2 = { id: `t_km_${k}_no${i}_1`, devId: dev.id, devName: k, label: l2, side: 'bottom', zone: 2, ox: ax, oy: h - 10, cid: nc.id, pinIdx: 1 };
        dev.terms.push(t1, t2);
        pinMap.set(`${nc.id}:0`, t1);
        pinMap.set(`${nc.id}:1`, t2);
        ax += 22;
      });
      grp.ncs.forEach((nc, i) => {
        const [l1, l2] = ncPairs[i % ncPairs.length];
        const t1 = { id: `t_km_${k}_nc${i}_0`, devId: dev.id, devName: k, label: l1, side: 'top', zone: 2, ox: ax, oy: 10, cid: nc.id, pinIdx: 0 };
        const t2 = { id: `t_km_${k}_nc${i}_1`, devId: dev.id, devName: k, label: l2, side: 'bottom', zone: 2, ox: ax, oy: h - 10, cid: nc.id, pinIdx: 1 };
        dev.terms.push(t1, t2);
        pinMap.set(`${nc.id}:0`, t1);
        pinMap.set(`${nc.id}:1`, t2);
        ax += 22;
      });
      // Bobina A1 / A2 a la derecha del bloque
      const coilX = Math.max(ax, w - 18);
      if (coilX + 18 > dev.w) dev.w = coilX + 18;
      const tA1 = { id: `t_km_${k}_A1`, devId: dev.id, devName: k, label: 'A1', side: 'top', zone: 2, ox: coilX, oy: 10 };
      const tA2 = { id: `t_km_${k}_A2`, devId: dev.id, devName: k, label: 'A2', side: 'bottom', zone: 2, ox: coilX, oy: h - 10 };
      dev.terms.push(tA1, tA2);
      grp.coils.forEach(cc => { pinMap.set(`${cc.id}:0`, tA1); pinMap.set(`${cc.id}:1`, tA2); });
      devs.push(dev);
    }

    // 4. Relés térmicos (agrupa thermal3 + th_nc + th_no por nombre)
    const thermalGroups = new Map();
    const getTGrp = name => {
      const k = name || 'F?';
      if (!thermalGroups.has(k)) thermalGroups.set(k, { name: k, bodies: [], ncs: [], nos: [] });
      return thermalGroups.get(k);
    };
    for (const c of doc.comps) {
      if (c.type === 'thermal3') getTGrp(c.name).bodies.push(c);
      else if (c.type === 'th_nc') getTGrp(c.ref).ncs.push(c);
      else if (c.type === 'th_no') getTGrp(c.ref).nos.push(c);
    }
    for (const [k, grp] of thermalGroups) {
      const main = grp.bodies[0] || grp.ncs[0] || grp.nos[0];
      const dev = {
        id: 'dev_th_' + k, kind: 'thermal', name: k, type: main.type,
        zone: 2, w: 122, h: 104, grp, cid: grp.bodies[0]?.id || main.id, terms: []
      };
      const powXs = [18, 40, 62];
      [0, 1, 2].forEach(i => {
        const tTop = { id: `t_th_${k}_t${i}`, devId: dev.id, devName: k, label: ['1', '3', '5'][i], side: 'top', zone: 2, ox: powXs[i], oy: 10 };
        const tBot = { id: `t_th_${k}_b${i}`, devId: dev.id, devName: k, label: ['2', '4', '6'][i], side: 'bottom', zone: 2, ox: powXs[i], oy: dev.h - 10 };
        dev.terms.push(tTop, tBot);
        grp.bodies.forEach(bc => { pinMap.set(`${bc.id}:${i}`, tTop); pinMap.set(`${bc.id}:${i + 3}`, tBot); });
      });
      const t95 = { id: `t_th_${k}_95`, devId: dev.id, devName: k, label: '95', side: 'top', zone: 2, ox: 84, oy: 10 };
      const t96 = { id: `t_th_${k}_96`, devId: dev.id, devName: k, label: '96', side: 'bottom', zone: 2, ox: 84, oy: dev.h - 10 };
      const t97 = { id: `t_th_${k}_97`, devId: dev.id, devName: k, label: '97', side: 'top', zone: 2, ox: 106, oy: 10 };
      const t98 = { id: `t_th_${k}_98`, devId: dev.id, devName: k, label: '98', side: 'bottom', zone: 2, ox: 106, oy: dev.h - 10 };
      dev.terms.push(t95, t96, t97, t98);
      grp.ncs.forEach(nc => { pinMap.set(`${nc.id}:0`, t95); pinMap.set(`${nc.id}:1`, t96); });
      grp.nos.forEach(no => { pinMap.set(`${no.id}:0`, t97); pinMap.set(`${no.id}:1`, t98); });
      devs.push(dev);
    }

    // 5. Temporizadores (agrupa timer_on/off + ct_no + ct_nc por nombre)
    const timerGroups = new Map();
    const getTmGrp = name => {
      const k = name || 'KT?';
      if (!timerGroups.has(k)) timerGroups.set(k, { name: k, coils: [], nos: [], ncs: [] });
      return timerGroups.get(k);
    };
    for (const c of doc.comps) {
      if (c.type === 'timer_on' || c.type === 'timer_off') getTmGrp(c.name).coils.push(c);
      else if (c.type === 'ct_no') getTmGrp(c.ref).nos.push(c);
      else if (c.type === 'ct_nc') getTmGrp(c.ref).ncs.push(c);
    }
    for (const [k, grp] of timerGroups) {
      const main = grp.coils[0] || grp.ncs[0] || grp.nos[0];
      const dev = {
        id: 'dev_tm_' + k, kind: 'timer', name: k, type: main.type,
        zone: 2, w: 84, h: 104, grp, cid: main.id, time: main.time || 3, terms: []
      };
      const tA1 = { id: `t_tm_${k}_A1`, devId: dev.id, devName: k, label: 'A1', side: 'top', zone: 2, ox: 18, oy: 10 };
      const tA2 = { id: `t_tm_${k}_A2`, devId: dev.id, devName: k, label: 'A2', side: 'bottom', zone: 2, ox: 18, oy: dev.h - 10 };
      const t55 = { id: `t_tm_${k}_55`, devId: dev.id, devName: k, label: '55', side: 'top', zone: 2, ox: 42, oy: 10 };
      const t56 = { id: `t_tm_${k}_56`, devId: dev.id, devName: k, label: '56', side: 'bottom', zone: 2, ox: 42, oy: dev.h - 10 };
      const t67 = { id: `t_tm_${k}_67`, devId: dev.id, devName: k, label: '67', side: 'top', zone: 2, ox: 66, oy: 10 };
      const t68 = { id: `t_tm_${k}_68`, devId: dev.id, devName: k, label: '68', side: 'bottom', zone: 2, ox: 66, oy: dev.h - 10 };
      dev.terms.push(tA1, tA2, t55, t56, t67, t68);
      grp.coils.forEach(cc => { pinMap.set(`${cc.id}:0`, tA1); pinMap.set(`${cc.id}:1`, tA2); });
      grp.ncs.forEach(nc => { pinMap.set(`${nc.id}:0`, t55); pinMap.set(`${nc.id}:1`, t56); });
      grp.nos.forEach(no => { pinMap.set(`${no.id}:0`, t67); pinMap.set(`${no.id}:1`, t68); });
      devs.push(dev);
    }

    // 6. Equipos de campo (Motores y Electroválvulas – Zona 3 Izquierda)
    for (const c of doc.comps) {
      if (!['motor1', 'motor3', 'motor6', 'valve'].includes(c.type)) continue;
      const is6 = c.type === 'motor6', is3 = c.type === 'motor3', isV = c.type === 'valve';
      const w = is6 ? 132 : is3 ? 116 : isV ? 88 : 108;
      const h = isV ? 104 : 118;
      const dev = {
        id: 'dev_' + c.id, kind: c.type, name: c.name || (isV ? 'Y' : 'M'),
        type: c.type, zone: 3, sub: 'field', w, h, comp: c, cid: c.id, terms: []
      };
      if (isV) {
        const t1 = { id: `t_${c.id}_0`, devId: dev.id, devName: dev.name, label: 'A1', side: 'top', zone: 3, ox: 28, oy: 10, cid: c.id, pinIdx: 0 };
        const t2 = { id: `t_${c.id}_1`, devId: dev.id, devName: dev.name, label: 'A2', side: 'top', zone: 3, ox: 60, oy: 10, cid: c.id, pinIdx: 1 };
        dev.terms.push(t1, t2);
        pinMap.set(`${c.id}:0`, t1); pinMap.set(`${c.id}:1`, t2);
      } else if (c.type === 'motor1') {
        const t1 = { id: `t_${c.id}_0`, devId: dev.id, devName: dev.name, label: 'U1', side: 'top', zone: 3, ox: 38, oy: 12, cid: c.id, pinIdx: 0 };
        const t2 = { id: `t_${c.id}_1`, devId: dev.id, devName: dev.name, label: 'U2', side: 'top', zone: 3, ox: 70, oy: 12, cid: c.id, pinIdx: 1 };
        dev.terms.push(t1, t2);
        pinMap.set(`${c.id}:0`, t1); pinMap.set(`${c.id}:1`, t2);
      } else if (is3) {
        ['U', 'V', 'W'].forEach((lbl, i) => {
          const t = { id: `t_${c.id}_${i}`, devId: dev.id, devName: dev.name, label: lbl, side: 'top', zone: 3, ox: 30 + i * 28, oy: 12, cid: c.id, pinIdx: i };
          dev.terms.push(t); pinMap.set(`${c.id}:${i}`, t);
        });
      } else if (is6) {
        ['U1', 'V1', 'W1'].forEach((lbl, i) => {
          const t = { id: `t_${c.id}_${i}`, devId: dev.id, devName: dev.name, label: lbl, side: 'top', zone: 3, ox: 34 + i * 32, oy: 12, cid: c.id, pinIdx: i };
          dev.terms.push(t); pinMap.set(`${c.id}:${i}`, t);
        });
        ['W2', 'U2', 'V2'].forEach((lbl, i) => {
          const t = { id: `t_${c.id}_${i + 3}`, devId: dev.id, devName: dev.name, label: lbl, side: 'bottom', zone: 3, ox: 34 + i * 32, oy: h - 10, cid: c.id, pinIdx: i + 3 };
          dev.terms.push(t); pinMap.set(`${c.id}:${i + 3}`, t);
        });
      }
      devs.push(dev);
    }

    // 7. Puerta de tablero / Botonera (Pulsadores, selectores, finales, lámparas, timbre – Zona 3 Derecha)
    for (const c of doc.comps) {
      if (!['pb_no', 'pb_nc', 'sw_no', 'sw_nc', 'estop', 'ls_no', 'ls_nc', 'lamp', 'buzzer'].includes(c.type)) continue;
      const isNO = c.type === 'pb_no' || c.type === 'sw_no' || c.type === 'ls_no';
      const isNC = c.type === 'pb_nc' || c.type === 'sw_nc' || c.type === 'ls_nc' || c.type === 'estop';
      const lbls = c.type === 'lamp' ? ['X1', 'X2'] : c.type === 'buzzer' ? ['+', '-'] : isNO ? ['13', '14'] : isNC ? ['11', '12'] : ['1', '2'];
      const w = 78, h = 104;
      const dev = {
        id: 'dev_' + c.id, kind: c.type, name: c.name || c.type,
        type: c.type, zone: 3, sub: 'panel', w, h, comp: c, cid: c.id, terms: []
      };
      const t1 = { id: `t_${c.id}_0`, devId: dev.id, devName: dev.name, label: lbls[0], side: 'top', zone: 3, ox: 24, oy: 10, cid: c.id, pinIdx: 0 };
      const t2 = { id: `t_${c.id}_1`, devId: dev.id, devName: dev.name, label: lbls[1], side: 'top', zone: 3, ox: 54, oy: 10, cid: c.id, pinIdx: 1 };
      dev.terms.push(t1, t2);
      pinMap.set(`${c.id}:0`, t1); pinMap.set(`${c.id}:1`, t2);
      devs.push(dev);
    }

    /* -------------------- disposición física en el armario -------------------- */
    const GAP = 22;
    const z1 = devs.filter(d => d.zone === 1);
    const z2 = devs.filter(d => d.zone === 2);
    const z3Field = devs.filter(d => d.zone === 3 && d.sub === 'field');
    const z3Panel = devs.filter(d => d.zone === 3 && d.sub === 'panel');

    const rowWidth = arr => arr.length ? arr.reduce((s, d) => s + d.w, 0) + (arr.length - 1) * GAP : 0;
    const z3W = (z3Field.length && z3Panel.length)
      ? rowWidth(z3Field) + 46 + rowWidth(z3Panel)
      : rowWidth(z3Field) + rowWidth(z3Panel);
    const innerW = Math.max(540, rowWidth(z1), rowWidth(z2), z3W);
    const leftPad = 64, rightPad = 64;
    const cabW = leftPad + innerW + rightPad;

    const duct0Y = 76;
    const rail1Y = 136;
    const duct1Y = 264;
    const rail2Y = 330;
    const duct2Y = 472;
    const zone3Y = 534;
    const duct3Y = 678;
    const cabH = 724;

    const placeRow = (arr, yCenter, startX = leftPad) => {
      let x = startX;
      for (const d of arr) {
        d.x = x;
        d.y = yCenter - d.h / 2;
        for (const t of d.terms) { t.x = d.x + t.ox; t.y = d.y + t.oy; }
        x += d.w + GAP;
      }
      return x;
    };

    placeRow(z1, rail1Y + 12);
    placeRow(z2, rail2Y + 18);
    let z3NextX = leftPad;
    if (z3Field.length) z3NextX = placeRow(z3Field, zone3Y + 56, leftPad) + 24;
    if (z3Panel.length) placeRow(z3Panel, zone3Y + 56, z3NextX);

    const ducts = {
      duct0Y, duct1Y, duct2Y, duct3Y,
      rail1Y, rail2Y, zone3Y, cabW, cabH,
      leftDuctX: 28, rightDuctX: cabW - 28,
      z3SplitX: (z3Field.length && z3Panel.length) ? z3NextX - 24 : null
    };

    /* -------------------- compilación de redes eléctricas y enrutamiento -------------------- */
    const uf = buildBase(doc);
    // Unir pines de fuentes con igual potencial al terminal único de bornera
    const potFirstKey = new Map();
    for (const c of srcComps) {
      DEFS[c.type].pot.forEach((p, i) => {
        const k = key(pinAbs(c, i));
        if (!potFirstKey.has(p)) potFirstKey.set(p, k);
        else uf.union(potFirstKey.get(p), k);
      });
    }

    // Color explícito de cables por red
    const netColor = new Map();
    for (const w of doc.wires) {
      if (!w.pts.length || !w.color) continue;
      const n = uf.find(key(w.pts[0]));
      if (!netColor.has(n)) netColor.set(n, w.color);
    }

    // Agrupar terminales físicos por nodo eléctrico
    const netTerms = new Map();
    for (const c of doc.comps) {
      DEFS[c.type].pins.forEach((_, i) => {
        const t = pinMap.get(`${c.id}:${i}`);
        if (!t) return;
        const absP = pinAbs(c, i);
        const n = uf.find(key(absP));
        if (!netTerms.has(n)) netTerms.set(n, { terms: new Map(), samplePin: absP, pots: new Set() });
        const entry = netTerms.get(n);
        entry.terms.set(t.id, t);
        if (DEFS[c.type].pot) entry.pots.add(DEFS[c.type].pot[i]);
      });
    }

    const connections = [];
    let netIdx = 0;
    let laneCounter = 0;

    const ductForExit = t => {
      if (t.zone === 1) return t.side === 'top' ? duct0Y : duct1Y;
      if (t.zone === 2) return t.side === 'top' ? duct1Y : duct2Y;
      return t.side === 'top' ? duct2Y : duct3Y;
    };

    const routeHop = (a, b, lane) => {
      const off = ((lane % 9) - 4) * 5;
      const yA = ductForExit(a) + off;
      const yB = ductForExit(b) + off;
      const pts = [[a.x, a.y], [a.x, yA]];
      if (yA === yB) {
        pts.push([b.x, yA], [b.x, b.y]);
      } else {
        const midX = cabW / 2;
        const sideX = ((a.x + b.x) / 2 < midX ? ducts.leftDuctX : ducts.rightDuctX) + (((lane % 5) - 2) * 4);
        pts.push([sideX, yA], [sideX, yB], [b.x, yB], [b.x, b.y]);
      }
      return pts;
    };

    for (const [n, entry] of netTerms) {
      const list = [...entry.terms.values()];
      if (list.length < 2) continue;
      // Ordenar por zona y coordenada X para minimizar cruces
      list.sort((a, b) => (a.zone - b.zone) || (a.x - b.x));

      const pots = [...entry.pots];
      let color = netColor.get(n);
      if (!color) {
        if (pots.length === 1 && POT_INFO[pots[0]]) color = POT_INFO[pots[0]].color;
        else if (list.some(t => ['U', 'U1', '1'].includes(t.label) && t.devId !== 'dev_bornera' && !t.devId.includes('q2'))) color = '#92400e';
        else if (list.some(t => ['3', '4', 'V', 'V1', 'V2'].includes(t.label))) color = '#1e293b';
        else if (list.some(t => ['5', '6', 'W', 'W1', 'W2'].includes(t.label))) color = '#64748b';
        else color = '#dc2626';
      }
      const colorName = COLOR_NAME[color.toLowerCase()] || color;
      const netId = 'net_' + (++netIdx);
      const hops = [];
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i];
        hops.push({ a, b, pts: routeHop(a, b, laneCounter++) });
      }
      const chainLabel = list.map(t => `${t.devName}:${t.label}`).join(' → ');
      connections.push({
        netId, idx: netIdx, color, colorName,
        chainLabel, terms: list, hops, samplePin: entry.samplePin
      });
    }

    return {
      devs, connections, ducts,
      bounds: [0, 0, cabW, cabH]
    };
  }

  /* -------------------- dibujo de cada equipo físico -------------------- */
  function devSvg(d, ctx, selDev) {
    const isSel = selDev === d.id;
    const x = d.x, y = d.y, w = d.w, h = d.h;
    let body = '';
    const interCid = (d.kind === 'breaker1' || d.kind === 'breaker3' || d.kind === 'thermal' ||
      ['pb_no', 'pb_nc', 'sw_no', 'sw_nc', 'estop', 'ls_no', 'ls_nc'].includes(d.kind)) ? d.cid : null;
    const cls = `bdev${isSel ? ' sel' : ''}${interCid && Sim.running ? ' interactive' : ''}`;
    const attrs = `class="${cls}" data-bdev="${d.id}"${interCid ? ` data-cid="${interCid}"` : ''}`;

    if (d.kind === 'bornera') {
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.6"/>`;
      body += `<rect x="${x}" y="${y}" width="${w}" height="18" rx="4" fill="#334155"/>`;
      body += `<text x="${x + w / 2}" y="${y + 12}" text-anchor="middle" font-size="10" font-weight="700" fill="#f8fafc">ACOMETIDA</text>`;
      d.terms.forEach((t, i) => {
        const bx = d.x + t.ox - 12;
        const pcol = POT_INFO[t.pot]?.color || '#475569';
        body += `<rect x="${bx}" y="${y + 22}" width="24" height="${h - 26}" rx="3" fill="#f8fafc" stroke="#94a3b8" stroke-width="1"/>`;
        body += `<rect x="${bx + 2}" y="${y + 24}" width="20" height="14" rx="2" fill="${pcol}"/>`;
        body += `<text x="${bx + 12}" y="${y + 34}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">${esc(t.label)}</text>`;
      });
    } else if (d.kind === 'breaker1' || d.kind === 'breaker3' || d.kind === 'fuse' || d.kind === 'fuse3') {
      const on = d.comp?.on !== false;
      const isFuse = d.kind === 'fuse' || d.kind === 'fuse3';
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#f8fafc" stroke="#475569" stroke-width="1.6"/>`;
      body += `<rect x="${x + 4}" y="${y + 20}" width="${w - 8}" height="${h - 40}" rx="3" fill="#e2e8f0" stroke="#cbd5e1"/>`;
      body += `<text x="${x + w / 2}" y="${y + 34}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${esc(d.name)}</text>`;
      if (isFuse) {
        body += `<rect x="${x + 12}" y="${y + 41}" width="${w - 24}" height="20" rx="3" fill="#cbd5e1" stroke="#64748b"/>`;
        body += `<text x="${x + w / 2}" y="${y + 54}" text-anchor="middle" font-size="9" font-weight="700" fill="#334155">FUSIBLE</text>`;
      } else {
        const lCol = on ? '#16a34a' : '#dc2626';
        body += `<rect x="${x + 12}" y="${y + 41}" width="${w - 24}" height="18" rx="3" fill="#1e293b"/>`;
        body += `<rect x="${x + 16}" y="${on ? y + 43 : y + 49}" width="${w - 32}" height="8" rx="2" fill="${lCol}"/>`;
        body += `<text x="${x + w / 2}" y="${y + 69}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${lCol}">${on ? 'ON (I)' : 'OFF (0)'}</text>`;
      }
    } else if (d.kind === 'contactor') {
      const act = ctx.act(d.name);
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#f1f5f9" stroke="#334155" stroke-width="1.8"/>`;
      body += `<rect x="${x + 4}" y="${y + 22}" width="${w - 8}" height="${h - 44}" rx="4" fill="#1e293b"/>`;
      body += `<rect x="${x + 10}" y="${y + 30}" width="${w - 20}" height="24" rx="3" fill="#f8fafc"/>`;
      body += `<text x="${x + w / 2 - 8}" y="${y + 46}" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">${esc(d.name)}</text>`;
      body += `<rect x="${x + w - 28}" y="${y + 35}" width="12" height="14" rx="2" fill="${act ? '#ef4444' : '#94a3b8'}" stroke="#334155"/>`;
      body += `<text x="${x + w / 2}" y="${y + 70}" text-anchor="middle" font-size="9" font-weight="600" fill="${act ? '#4ade80' : '#94a3b8'}">${act ? '● ENERGIZADO' : '○ REPOSO'}</text>`;
    } else if (d.kind === 'thermal') {
      const trip = ctx.tripped(d.name);
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#e2e8f0" stroke="#334155" stroke-width="1.8"/>`;
      body += `<rect x="${x + 6}" y="${y + 22}" width="${w - 12}" height="${h - 44}" rx="4" fill="#334155"/>`;
      body += `<text x="${x + 14}" y="${y + 38}" font-size="11" font-weight="700" fill="#facc15">${esc(d.name)} Térm.</text>`;
      body += `<circle cx="${x + 28}" cy="${y + 62}" r="11" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>`;
      body += `<line x1="${x + 28}" y1="${y + 62}" x2="${x + 35}" y2="${y + 56}" stroke="#0f172a" stroke-width="2"/>`;
      body += `<rect x="${x + 52}" y="${y + 48}" width="26" height="22" rx="4" fill="${trip ? '#ef4444' : '#2563eb'}"/>`;
      body += `<text x="${x + 65}" y="${y + 62}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff">${trip ? 'TRIP' : 'RST'}</text>`;
      body += `<circle cx="${x + 98}" cy="${y + 59}" r="6" fill="${trip ? '#f97316' : '#22c55e'}"/>`;
    } else if (d.kind === 'timer') {
      const act = ctx.act(d.name);
      const inf = ctx.info(d.cid) || {};
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#f8fafc" stroke="#475569" stroke-width="1.6"/>`;
      body += `<rect x="${x + 6}" y="${y + 22}" width="${w - 12}" height="${h - 44}" rx="4" fill="#0f172a"/>`;
      body += `<text x="${x + w / 2}" y="${y + 37}" text-anchor="middle" font-size="11" font-weight="700" fill="#facc15">${esc(d.name)}</text>`;
      body += `<circle cx="${x + w / 2}" cy="${y + 58}" r="12" fill="#e2e8f0"/>`;
      body += `<text x="${x + w / 2}" y="${y + 62}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${inf.el ? inf.el.toFixed(1) : d.time}s</text>`;
      body += `<circle cx="${x + w - 14}" cy="${y + 32}" r="4" fill="${act ? '#22c55e' : '#64748b'}"/>`;
    } else if (d.kind === 'motor1' || d.kind === 'motor3' || d.kind === 'motor6') {
      const inf = ctx.info(d.cid) || {};
      const run = !!inf.run;
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#cbd5e1" stroke="#334155" stroke-width="1.8"/>`;
      // Caja de bornes superior
      body += `<rect x="${x + 12}" y="${y + 4}" width="${w - 24}" height="24" rx="4" fill="#f8fafc" stroke="#475569"/>`;
      // Carcasa motor con aletas
      body += `<rect x="${x + 10}" y="${y + 34}" width="${w - 20}" height="56" rx="8" fill="#475569" stroke="#1e293b" stroke-width="1.5"/>`;
      for (let ry = y + 42; ry <= y + 80; ry += 9) body += `<line x1="${x + 14}" y1="${ry}" x2="${x + w - 14}" y2="${ry}" stroke="#64748b" stroke-width="2"/>`;
      body += `<circle cx="${x + w / 2}" cy="${y + 62}" r="18" fill="${run ? '#bbf7d0' : '#f8fafc'}" stroke="#1e293b" stroke-width="1.5"/>`;
      body += `<text x="${x + w / 2}" y="${y + 60}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${esc(d.name)}</text>`;
      body += `<text x="${x + w / 2}" y="${y + 72}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${run ? '#15803d' : '#475569'}">${run ? (inf.dir > 0 ? '↻ ' : '↺ ') + (inf.mode || 'ON') : (d.kind === 'motor1' ? '1~' : '3~')}</text>`;
      if (d.kind === 'motor6') {
        body += `<rect x="${x + 12}" y="${y + h - 24}" width="${w - 24}" height="20" rx="4" fill="#f8fafc" stroke="#475569"/>`;
      }
    } else if (d.kind === 'valve') {
      const on = !!ctx.info(d.cid).on;
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#e2e8f0" stroke="#475569" stroke-width="1.6"/>`;
      body += `<rect x="${x + 18}" y="${y + 26}" width="${w - 36}" height="32" rx="4" fill="${on ? '#ef4444' : '#1e293b'}"/>`;
      body += `<rect x="${x + 10}" y="${y + 64}" width="${w - 20}" height="24" rx="4" fill="#d97706" stroke="#92400e"/>`;
      body += `<text x="${x + w / 2}" y="${y + 46}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${esc(d.name)}</text>`;
    } else {
      // Elementos de puerta de tablero (pulsadores, interruptores, seta, final de carrera, piloto, timbre)
      body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${d.kind === 'estop' ? '#fef08a' : '#e2e8f0'}" stroke="#475569" stroke-width="1.6"/>`;
      const cx = x + w / 2, cy = y + 58;
      if (d.kind === 'lamp') {
        const on = !!ctx.info(d.cid).on;
        const col = LAMP_COLORS[d.comp?.color] || '#ef4444';
        body += `<circle cx="${cx}" cy="${cy}" r="20" fill="#334155"/>`;
        body += `<circle cx="${cx}" cy="${cy}" r="14" fill="${col}" fill-opacity="${on ? '1' : '0.25'}"${on ? ` style="filter:drop-shadow(0 0 8px ${col})"` : ''}/>`;
      } else if (d.kind === 'buzzer') {
        const on = !!ctx.info(d.cid).on;
        body += `<circle cx="${cx}" cy="${cy}" r="19" fill="${on ? '#facc15' : '#1e293b'}" stroke="#475569" stroke-width="2"/>`;
        body += `<circle cx="${cx}" cy="${cy}" r="6" fill="#94a3b8"/>`;
      } else if (d.kind === 'pb_no' || d.kind === 'pb_nc' || d.kind === 'estop') {
        const pr = d.kind === 'estop' ? !!d.comp?.on : ctx.pressed(d.cid);
        const col = d.kind === 'pb_no' ? '#16a34a' : '#dc2626';
        body += `<circle cx="${cx}" cy="${cy}" r="${d.kind === 'estop' ? 21 : 18}" fill="#1e293b"/>`;
        body += `<circle cx="${cx}" cy="${cy}" r="${pr ? 12 : 14}" fill="${col}" stroke="#fff" stroke-width="1.5"/>`;
      } else if (d.kind === 'sw_no' || d.kind === 'sw_nc') {
        const on = !!d.comp?.on;
        body += `<circle cx="${cx}" cy="${cy}" r="18" fill="#1e293b" stroke="#64748b" stroke-width="2"/>`;
        body += `<rect x="${cx - 4}" y="${cy - 15}" width="8" height="30" rx="3" fill="#f8fafc" transform="rotate(${on ? 40 : -40} ${cx} ${cy})"/>`;
      } else {
        // Final de carrera
        const on = !!d.comp?.on;
        body += `<rect x="${cx - 16}" y="${cy - 14}" width="32" height="32" rx="4" fill="#334155"/>`;
        body += `<line x1="${cx}" y1="${cy - 14}" x2="${cx + (on ? 16 : 6)}" y2="${cy - 26}" stroke="#0f172a" stroke-width="3"/>`;
        body += `<circle cx="${cx + (on ? 16 : 6)}" cy="${cy - 26}" r="4" fill="#94a3b8" stroke="#0f172a"/>`;
      }
      body += `<text x="${cx}" y="${y + h - 8}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${esc(d.name)}</text>`;
    }

    // Tornillos de bornes
    for (const t of d.terms) {
      const ly = t.side === 'top' ? t.y + 13 : t.y - 9;
      body += `<circle cx="${t.x}" cy="${t.y}" r="5.5" fill="#fbbf24" stroke="#78350f" stroke-width="1.4"/>`;
      body += `<line x1="${t.x - 3}" y1="${t.y - 2}" x2="${t.x + 3}" y2="${t.y + 2}" stroke="#78350f" stroke-width="1.2"/>`;
      body += `<text x="${t.x}" y="${ly}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#1e293b">${esc(t.label)}</text>`;
    }
    if (isSel) {
      body += `<rect x="${x - 3}" y="${y - 3}" width="${w + 6}" height="${h + 6}" rx="7" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-dasharray="5 3"/>`;
    }
    return `<g ${attrs}>${body}</g>`;
  }

  /* -------------------- renderizado completo del armario -------------------- */
  function render(board, ctx, state = {}) {
    const { cabW, cabH, duct0Y, duct1Y, duct2Y, duct3Y, rail1Y, rail2Y, zone3Y, z3SplitX } = board.ducts;
    let back = '';
    // Fondo del armario eléctrico
    back += `<rect x="0" y="0" width="${cabW}" height="${cabH}" rx="12" fill="#e2e8f0" stroke="#475569" stroke-width="3"/>`;
    back += `<rect x="12" y="12" width="${cabW - 24}" height="${cabH - 24}" rx="8" fill="#f1f5f9" stroke="#94a3b8" stroke-width="1.5"/>`;
    back += `<rect x="12" y="12" width="${cabW - 24}" height="36" rx="7" fill="#0f2544"/>`;
    back += `<text x="28" y="34" font-size="13" font-weight="700" fill="#facc15">🔌 TABLERO ELÉCTRICO REAL — VISTA DE CONEXIONES FÍSICAS</text>`;

    // Canaletas ranuradas
    for (const [dy, lbl] of [[duct0Y, 'CANALETA SUPERIOR'], [duct1Y, 'CANALETA 1 (MANDO / POTENCIA)'], [duct2Y, 'CANALETA 2 (SALIDAS)'], [duct3Y, 'CANALETA INFERIOR']]) {
      back += `<rect x="20" y="${dy - 18}" width="${cabW - 40}" height="36" rx="4" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1"/>`;
      back += `<text x="32" y="${dy + 3}" font-size="8.5" font-weight="700" fill="#64748b" letter-spacing="1">${lbl}</text>`;
    }
    // Canaletas verticales laterales
    back += `<rect x="16" y="${duct0Y - 18}" width="24" height="${duct3Y - duct0Y + 36}" rx="3" fill="#cbd5e1" stroke="#94a3b8" opacity="0.65"/>`;
    back += `<rect x="${cabW - 40}" y="${duct0Y - 18}" width="24" height="${duct3Y - duct0Y + 36}" rx="3" fill="#cbd5e1" stroke="#94a3b8" opacity="0.65"/>`;

    // Carriles DIN metálicos
    for (const [ry, lbl] of [[rail1Y, 'CARRIL DIN 1 · Acometida y Protecciones'], [rail2Y, 'CARRIL DIN 2 · Contactores, Térmico y Temporizadores']]) {
      back += `<rect x="44" y="${ry}" width="${cabW - 88}" height="24" rx="2" fill="#94a3b8" stroke="#64748b"/>`;
      back += `<rect x="44" y="${ry + 6}" width="${cabW - 88}" height="12" fill="#cbd5e1"/>`;
      back += `<text x="48" y="${ry - 5}" font-size="10" font-weight="700" fill="#475569">${lbl}</text>`;
    }

    // Zona 3: Campo y Puerta
    back += `<text x="48" y="${zone3Y - 6}" font-size="10" font-weight="700" fill="#475569">${z3SplitX ? 'EQUIPOS DE CAMPO' : 'EQUIPOS DE CAMPO Y PUERTA DE TABLERO'}</text>`;
    if (z3SplitX) {
      back += `<line x1="${z3SplitX}" y1="${zone3Y - 10}" x2="${z3SplitX}" y2="${duct3Y - 24}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="5 4"/>`;
      back += `<text x="${z3SplitX + 12}" y="${zone3Y - 6}" font-size="10" font-weight="700" fill="#475569">PUERTA / BOTONERA</text>`;
    }

    if (!board.devs.length) {
      back += `<text x="${cabW / 2}" y="${cabH / 2}" text-anchor="middle" font-size="15" font-weight="600" fill="#64748b">Agrega componentes en el esquema IEC para ver su montaje y conexiones reales.</text>`;
      return { backSvg: back, wiresSvg: '', overlaySvg: '' };
    }

    for (const d of board.devs) back += devSvg(d, ctx, state.selDev);

    // Cables físicos
    let wires = '', ov = '';
    const hiNet = state.hiNet;
    for (const conn of board.connections) {
      let col = conn.color;
      let sw = 3.2;
      if (Sim.running) {
        const pInfo = Sim.potsAt(conn.samplePin);
        if (pInfo?.short) { col = '#f97316'; sw = 4.6; }
        else if (pInfo?.pots?.size) {
          const p = [...pInfo.pots][0];
          col = (p === 'N' || p === '-') ? '#2563eb' : (p === '+' ? '#c026d3' : '#dc2626');
          sw = 3.6;
        }
      }
      const isHi = hiNet === conn.netId;
      const op = hiNet && !isHi ? '0.18' : '1';
      if (isHi) sw += 1.6;
      let g = `<g opacity="${op}" data-bnet="${conn.netId}" style="cursor:pointer">`;
      for (const h of conn.hops) {
        const pStr = h.pts.map(p => p.join(',')).join(' ');
        g += `<polyline fill="none" stroke="#0f172a" stroke-width="${sw + 1.8}" stroke-linejoin="round" stroke-linecap="round" points="${pStr}"/>`;
        g += `<polyline fill="none" stroke="${esc(col)}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" points="${pStr}"${isHi ? ` style="filter:drop-shadow(0 0 4px ${esc(col)})"` : ''}/>`;
        g += `<polyline fill="none" stroke="transparent" stroke-width="11" points="${pStr}"/>`;
      }
      for (const t of conn.terms) g += `<circle cx="${t.x}" cy="${t.y}" r="3.2" fill="${esc(col)}" stroke="#0f172a" stroke-width="0.9"/>`;
      g += '</g>';
      wires += g;

      if (isHi && conn.hops.length) {
        const mid = conn.hops[0].pts[Math.floor(conn.hops[0].pts.length / 2)];
        const tw = Math.max(120, conn.chainLabel.length * 6.5 + 16);
        const bx = Math.max(16, Math.min(cabW - tw - 16, mid[0] - tw / 2));
        const by = Math.max(54, mid[1] - 26);
        ov += `<rect x="${bx}" y="${by}" width="${tw}" height="22" rx="5" fill="#0f172a" stroke="#facc15" stroke-width="1.3"/>`;
        ov += `<text x="${bx + tw / 2}" y="${by + 14}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#facc15">${esc(conn.chainLabel)}</text>`;
      }
    }

    return { backSvg: back, wiresSvg: wires, overlaySvg: ov };
  }

  return { build, render };
})();
