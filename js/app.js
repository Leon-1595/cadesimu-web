'use strict';
/* ==========================================================
 *  Editor + interfaz – CADe SIMU Web
 * ========================================================== */
(() => {
  const $ = s => document.querySelector(s);
  const svg = $('#canvas'), Lw = $('#wires'), Lc = $('#comps'), Lo = $('#overlay');
  const STORE = 'cadesimu-web-doc';

  /* Estilos de los elementos SVG (incluidos dentro del SVG para exportar PNG) */
  const SVG_CSS = `
    .comp{color:#1e293b;stroke:#1e293b;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .comp .hit{fill:transparent;stroke:none}
    .comp:hover .hit{fill:rgba(59,130,246,.07)}
    .comp.sel .hit{stroke:#2563eb;stroke-width:1;stroke-dasharray:4 3;fill:rgba(37,99,235,.07)}
    .comp.ghost{opacity:.45;pointer-events:none}
    .sim .comp.interactive{cursor:pointer}
    .sim .comp.interactive .hit{fill:rgba(250,204,21,.10)}
    .sim .comp.interactive:hover .hit{fill:rgba(250,204,21,.25)}
    .lbl{font:600 11px "Segoe UI",Arial,sans-serif;fill:#1d4ed8;stroke:none;dominant-baseline:middle;pointer-events:none}
    .lbl.pin{font:9px "Segoe UI",Arial,sans-serif;fill:#64748b}
    .lbl.src{font:700 12px "Segoe UI",Arial,sans-serif;fill:#b91c1c}
    .lbl.big{font:700 15px "Segoe UI",Arial,sans-serif;fill:#1e293b}
    .lbl.small{font:10px "Segoe UI",Arial,sans-serif;fill:#334155}
    .lbl.state{font:700 10px "Segoe UI",Arial,sans-serif;fill:#15803d}
    .lbl.free{font:600 14px "Segoe UI",Arial,sans-serif;fill:#0f172a}
    .wire{fill:none;stroke:#0f172a;stroke-width:2;stroke-linejoin:round;stroke-linecap:round;pointer-events:none}
    .wire.sel{stroke:#2563eb;stroke-width:3.8;filter:drop-shadow(0 0 3px #60a5fa)}
    .wire.live{stroke:#dc2626;stroke-width:2.6}
    .wire.neutral{stroke:#2563eb;stroke-width:2.6}
    .wire.dc{stroke:#c026d3;stroke-width:2.6}
    .wire.short{stroke:#f97316;stroke-width:4}
    .wire.preview{stroke:#16a34a;stroke-dasharray:6 4}
    .wire-hit{fill:none;stroke:transparent;stroke-width:10;cursor:pointer}
    .sim .wire-hit{cursor:default}
    .junction{fill:#0f172a;pointer-events:none}
    .pin{fill:#fff;stroke:#dc2626;stroke-width:1.3;cursor:crosshair}
    .pin.conn{fill:transparent;stroke:transparent}
    .pin:hover{fill:#22c55e;stroke:#15803d}
    .cursor-dot{fill:#16a34a;pointer-events:none}
    .energized{fill:#f87171}
    .energized-y{fill:#facc15}
    .running{fill:#bbf7d0}
    .tripped{fill:#fecaca}
    .rotor{stroke:#16a34a;color:#16a34a}
    .export .pin,.export .hit{display:none}
  `;
  const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  styleEl.textContent = SVG_CSS;
  svg.insertBefore(styleEl, svg.firstChild);

  const WIRE_COLORS = [
    { name: 'Negro (defecto)', hex: '#0f172a' },
    { name: 'Marrón (L1)', hex: '#92400e' },
    { name: 'Gris (L3)', hex: '#64748b' },
    { name: 'Rojo (Fase)', hex: '#dc2626' },
    { name: 'Azul (Neutro)', hex: '#2563eb' },
    { name: 'Verde (Tierra)', hex: '#16a34a' },
    { name: 'Naranja', hex: '#ea580c' },
    { name: 'Morado', hex: '#9333ea' }
  ];

  /* ---------------- estado ---------------- */
  let doc = { comps: [], wires: [] };
  let view = { x: -60, y: -80, z: 1 };
  let tool = 'select', placeType = null, placeRot = 0, ghost = null, wireColor = '#0f172a';
  let wireDraw = null, drag = null, pan = null, sel = null, spaceDown = false, simPress = null;
  let boardMode = false, boardCache = null, hiNet = null, selBoardDev = null;
  const hist = { stack: [], idx: -1 };

  const uid = () => Math.random().toString(36).slice(2, 10);
  const snap = v => Math.round(v / G) * G;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const getComp = id => doc.comps.find(c => c.id === id);
  const getWire = id => doc.wires.find(w => w.id === id);
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------------- historial ---------------- */
  function commit() {
    doc.wires = doc.wires.filter(w => w.pts.length >= 2 && w.pts.some(p => p[0] !== w.pts[0][0] || p[1] !== w.pts[0][1]));
    const s = JSON.stringify(doc);
    if (hist.stack[hist.idx] !== s) {
      hist.stack.splice(hist.idx + 1);
      hist.stack.push(s);
      if (hist.stack.length > 200) hist.stack.shift();
      hist.idx = hist.stack.length - 1;
    }
    boardCache = null;
    saveLocal();
    render();
  }
  function saveLocal() { try { localStorage.setItem(STORE, JSON.stringify(doc)); } catch (e) { /* ignore */ } }
  function undo() { if (hist.idx > 0) { hist.idx--; doc = JSON.parse(hist.stack[hist.idx]); sel = null; saveLocal(); render(); renderProps(); } }
  function redo() { if (hist.idx < hist.stack.length - 1) { hist.idx++; doc = JSON.parse(hist.stack[hist.idx]); sel = null; saveLocal(); render(); renderProps(); } }

  /* ---------------- vista ---------------- */
  function viewSize() { const r = svg.getBoundingClientRect(); return [r.width / view.z, r.height / view.z]; }
  function updateViewBox() {
    const [w, h] = viewSize();
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${w} ${h}`);
    for (const id of ['#bg', '#bg5']) {
      const b = $(id);
      b.setAttribute('x', view.x); b.setAttribute('y', view.y);
      b.setAttribute('width', w); b.setAttribute('height', h);
    }
    $('#stZoom').textContent = Math.round(view.z * 100) + '%';
  }
  function toSvg(e) {
    const r = svg.getBoundingClientRect();
    return { x: view.x + (e.clientX - r.left) / view.z, y: view.y + (e.clientY - r.top) / view.z };
  }
  function zoomAt(f, cx, cy) {
    const r = svg.getBoundingClientRect();
    if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    const p = toSvg({ clientX: cx, clientY: cy });
    view.z = Math.min(4, Math.max(0.2, view.z * f));
    view.x = p.x - (cx - r.left) / view.z;
    view.y = p.y - (cy - r.top) / view.z;
    render();
  }
  function docBounds() {
    if (boardMode && boardCache) return boardCache.bounds;
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    const add = (x, y) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); };
    for (const c of doc.comps) {
      const b = boxOf(c);
      for (const [px, py] of [[b[0], b[1]], [b[0] + b[2], b[1] + b[3]]]) {
        const [rx, ry] = rotPt(px, py, c.rot || 0); add(c.x + rx, c.y + ry);
      }
      if (c.type === 'text') add(c.x + b[2], c.y);
      else add(c.x + 60, c.y); // margen para etiquetas
    }
    for (const w of doc.wires) for (const p of w.pts) add(p[0], p[1]);
    return x1 === Infinity ? null : [x1, y1, x2, y2];
  }
  function fit() {
    const b = docBounds();
    const r = svg.getBoundingClientRect();
    if (!b) { view = { x: -60, y: -80, z: 1 }; render(); return; }
    const pad = 40, bw = b[2] - b[0] + pad * 2, bh = b[3] - b[1] + pad * 2;
    view.z = Math.min(2, Math.max(0.2, Math.min(r.width / bw, r.height / bh)));
    view.x = (b[0] + b[2]) / 2 - r.width / view.z / 2;
    view.y = (b[1] + b[3]) / 2 - r.height / view.z / 2;
    render();
  }

  /* ---------------- geometría de cables ---------------- */
  function cleanPts(pts) {
    const o = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = o[o.length - 1], b = pts[i];
      if (a[0] !== b[0] && a[1] !== b[1]) o.push([a[0], b[1]]);
      o.push(b);
    }
    const d = [o[0]];
    for (let i = 1; i < o.length; i++) { const a = d[d.length - 1]; if (a[0] !== o[i][0] || a[1] !== o[i][1]) d.push(o[i]); }
    if (d.length < 3) return d;
    const r = [d[0]];
    for (let i = 1; i < d.length - 1; i++) {
      const a = r[r.length - 1], b = d[i], c = d[i + 1];
      if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) continue;
      r.push(b);
    }
    r.push(d[d.length - 1]);
    return r;
  }
  function routeCorner(pts, q) {
    const a = pts[pts.length - 1];
    if (a[0] === q[0] || a[1] === q[1]) return [];
    let vertFirst;
    if (pts.length >= 2) { const b = pts[pts.length - 2]; vertFirst = b[1] === a[1]; }
    else vertFirst = Math.abs(q[1] - a[1]) >= Math.abs(q[0] - a[0]);
    return [vertFirst ? [a[0], q[1]] : [q[0], a[1]]];
  }
  function allPinKeys() {
    const m = new Map();
    for (const c of doc.comps) DEFS[c.type].pins.forEach((_, i) => { const k = key(pinAbs(c, i)); m.set(k, (m.get(k) || 0) + 1); });
    return m;
  }
  function onAnyWire(q) {
    return doc.wires.some(w => w.pts.some((p, i) => i && onSeg(q, w.pts[i - 1], p)));
  }
  function isConnectable(q) { return allPinKeys().has(key(q)) || onAnyWire(q); }

  function junctions() {
    const cnt = new Map();
    const add = (k, n) => cnt.set(k, (cnt.get(k) || 0) + n);
    for (const w of doc.wires) w.pts.forEach((p, i) => add(key(p), (i === 0 || i === w.pts.length - 1) ? 1 : 2));
    const ends = [];
    for (const w of doc.wires) ends.push([w.pts[0], w], [w.pts[w.pts.length - 1], w]);
    for (const c of doc.comps) DEFS[c.type].pins.forEach((_, i) => { const p = pinAbs(c, i); add(key(p), 1); ends.push([p, null]); });
    for (const [e, w1] of ends) {
      for (const w2 of doc.wires) {
        if (w2 === w1) continue;
        for (let i = 1; i < w2.pts.length; i++) {
          const a = w2.pts[i - 1], b = w2.pts[i];
          if (onSeg(e, a, b) && key(e) !== key(a) && key(e) !== key(b)) { add(key(e), 2); break; }
        }
      }
    }
    return [...cnt].filter(([, n]) => n >= 3).map(([k]) => k.split(',').map(Number));
  }

  /* ---------------- componentes ---------------- */
  function nextName(prefix) {
    const re = new RegExp('^' + prefix + '(\\d+)$');
    let max = 0;
    for (const c of doc.comps) { const m = re.exec(c.name || ''); if (m) max = Math.max(max, +m[1]); }
    return prefix + (max + 1);
  }
  const REFKINDS = { coil: ['coil'], timer: ['timer_on', 'timer_off'], thermal: ['thermal'] };
  const REFDEF = { coil: 'KM1', timer: 'KT1', thermal: 'F1' };
  function defaultRef(kind) {
    for (let i = doc.comps.length - 1; i >= 0; i--) {
      const c = doc.comps[i];
      if (REFKINDS[kind].includes(DEFS[c.type].actuator) && c.name) return c.name;
    }
    return REFDEF[kind];
  }
  function newComp(type, x, y) {
    const d = DEFS[type];
    const c = { id: uid(), type, x, y, rot: type === 'text' ? 0 : placeRot };
    if (d.prefix) c.name = nextName(d.prefix);
    if (d.refKind) c.ref = defaultRef(d.refKind);
    if (d.props && d.props.includes('time')) c.time = 3;
    if (d.props && d.props.includes('color')) c.color = 'rojo';
    if (type === 'text') c.text = 'Texto';
    if (d.defOn) c.on = true;
    return c;
  }
  function placeComp(type, x, y) {
    const c = newComp(type, x, y);
    doc.comps.push(c);
    sel = { type: 'comp', id: c.id };
    commit(); renderProps();
  }

  function compSVG(c, ctx, o = {}) {
    const d = DEFS[c.type], b = boxOf(c), r = c.rot || 0;
    const inter = Sim.running && d.interact;
    let s = `<g class="comp${o.sel ? ' sel' : ''}${inter ? ' interactive' : ''}${o.ghost ? ' ghost' : ''}" data-cid="${c.id}">`;
    s += `<g transform="translate(${c.x},${c.y}) rotate(${r * 90})" fill="none">`;
    s += re(b[0] - 2, b[1] - 2, b[2] + 4, b[3] + 4, 'class="hit"');
    s += d.draw(c, ctx) + '</g>';
    for (const L of (d.labels ? d.labels(c, ctx) : [])) {
      if (o.noPinLabels && L.cls === 'pin') continue;
      const [rx, ry] = rotPt(L.x, L.y, r);
      let a = L.a || 'start';
      if (a === 'start' && r === 2) a = 'end';
      else if (a === 'start' && (r & 1) && L.cls !== 'pin') a = 'middle';
      s += `<text x="${c.x + rx}" y="${c.y + ry}" text-anchor="${a}" class="lbl ${L.cls || ''}">${esc(L.t)}</text>`;
    }
    return s + '</g>';
  }

  /* ---------------- render ---------------- */
  function wireClass(w) {
    let cls = 'wire';
    if (Sim.running) {
      const info = Sim.potsAt(w.pts[0]);
      if (info) {
        if (info.short) cls += ' short';
        else if (info.pots) {
          const p = [...info.pots][0];
          cls += (p === 'N' || p === '-') ? ' neutral' : (p === '+' ? ' dc' : ' live');
        }
      }
    } else if (sel && sel.type === 'wire' && sel.id === w.id) cls += ' sel';
    return cls;
  }

  function render() {
    if (boardMode) {
      boardCache = boardCache || RealBoard.build(doc);
      updateViewBox();
      const ctx = Sim.running ? Sim.ctx() : EDIT_CTX;
      const out = RealBoard.render(boardCache, ctx, { hiNet, selDev: selBoardDev });
      Lw.innerHTML = out.backSvg;
      Lc.innerHTML = out.wiresSvg;
      Lo.innerHTML = out.overlaySvg;
      svg.classList.remove('placing', 'wiring');
      $('#btnUndo').disabled = true;
      $('#btnRedo').disabled = true;
      renderStatus();
      return;
    }
    updateViewBox();
    const ctx = Sim.running ? Sim.ctx() : EDIT_CTX;
    let ws = '';
    for (const w of doc.wires) {
      const pts = w.pts.map(p => p.join(',')).join(' ');
      const cls = wireClass(w);
      const simOverride = Sim.running && cls !== 'wire';
      const st = (!simOverride && w.color) ? ` style="stroke:${esc(w.color)}"` : '';
      ws += `<polyline class="${cls}"${st} points="${pts}"/><polyline class="wire-hit" data-wid="${w.id}" points="${pts}"/>`;
    }
    for (const [x, y] of junctions()) ws += `<circle class="junction" cx="${x}" cy="${y}" r="3.5"/>`;
    Lw.innerHTML = ws;

    let cs = '';
    for (const c of doc.comps) cs += compSVG(c, ctx, { sel: !Sim.running && sel && sel.type === 'comp' && sel.id === c.id });
    Lc.innerHTML = cs;

    let os = '';
    if (!Sim.running) {
      const pk = allPinKeys();
      const wk = new Set();
      for (const w of doc.wires) for (const p of w.pts) wk.add(key(p));
      for (const c of doc.comps) {
        DEFS[c.type].pins.forEach((_, i) => {
          const p = pinAbs(c, i), k = key(p);
          const conn = wk.has(k) || pk.get(k) > 1 || onAnyWire(p);
          os += `<circle class="pin${conn ? ' conn' : ''}" data-pin="${c.id}:${i}" cx="${p[0]}" cy="${p[1]}" r="4"/>`;
        });
      }
      if (tool === 'place' && ghost) {
        const g = newComp(placeType, ghost[0], ghost[1]);
        os += compSVG(g, EDIT_CTX, { ghost: true });
      }
      if (wireDraw) {
        const pts = [...wireDraw.pts, ...routeCorner(wireDraw.pts, wireDraw.cur), wireDraw.cur];
        const st = wireColor && wireColor !== '#0f172a' ? ` style="stroke:${esc(wireColor)}"` : '';
        os += `<polyline class="wire preview"${st} points="${pts.map(p => p.join(',')).join(' ')}"/>`;
        os += `<circle class="cursor-dot" cx="${wireDraw.cur[0]}" cy="${wireDraw.cur[1]}" r="3"/>`;
      }
    }
    Lo.innerHTML = os;

    svg.classList.toggle('placing', tool === 'place');
    svg.classList.toggle('wiring', tool === 'wire' || !!wireDraw);
    $('#btnUndo').disabled = hist.idx <= 0;
    $('#btnRedo').disabled = hist.idx >= hist.stack.length - 1;
    renderStatus();
  }

  function renderStatus() {
    if (boardMode) {
      $('#stMode').textContent = Sim.running ? (Sim.short ? '⚠ CORTOCIRCUITO (Tablero)' : '▶ Simulación · Tablero Real') : '🔌 Tablero Real';
      $('#stHint').textContent = Sim.running
        ? 'Haz clic sobre pulsadores, interruptores o térmico del tablero · clic en cable para resaltarlo · F8 para volver al esquema'
        : 'Clic en cualquier cable o equipo para ver sus conexiones físicas · F9 simular · F8 volver al esquema IEC';
      return;
    }
    $('#stMode').textContent = Sim.running ? (Sim.short ? '⚠ CORTOCIRCUITO' : '▶ Simulación') : 'Edición';
    let h;
    if (Sim.running) h = 'Mantén pulsado un pulsador · clic en interruptores, magnetotérmicos y térmicos · F9 para detener';
    else if (wireDraw) h = 'Clic: añadir codo · termina en un borne/cable, doble clic o clic derecho · Esc: cancelar';
    else if (tool === 'place') h = `Colocando «${DEFS[placeType].label}» · R: girar · Shift+clic: colocar varios · Esc: cancelar`;
    else if (tool === 'wire') h = 'Clic en cualquier punto o borne para empezar un cable';
    else h = 'Clic en un borne (círculo rojo) para cablear · arrastrar para mover · R girar · Supr eliminar';
    $('#stHint').textContent = h;
  }

  /* ---------------- propiedades ---------------- */
  function previewSVG(c, w = 76, h = 54) {
    const p = { ...c, x: 0, y: 0, rot: 0 };
    const b = boxOf(p);
    let x1 = b[0], y1 = b[1], x2 = b[0] + b[2], y2 = b[1] + b[3];
    for (const l of (DEFS[p.type].labels ? DEFS[p.type].labels(p, EDIT_CTX) : [])) {
      if (l.cls === 'pin' || !l.t) continue;
      const tw = String(l.t).length * 7;
      const lx1 = l.a === 'middle' ? l.x - tw / 2 : l.a === 'end' ? l.x - tw : l.x;
      const lx2 = l.a === 'middle' ? l.x + tw / 2 : l.a === 'end' ? l.x : l.x + tw;
      x1 = Math.min(x1, lx1); x2 = Math.max(x2, lx2);
      y1 = Math.min(y1, l.y - 8); y2 = Math.max(y2, l.y + 8);
    }
    const vb = [x1 - 6, y1 - 6, (x2 - x1) + 12, (y2 - y1) + 12];
    return `<svg viewBox="${vb.join(' ')}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet">${compSVG(p, EDIT_CTX, { noPinLabels: true })}</svg>`;
  }

  function wireColorControls(curHex) {
    const cur = (curHex || '#0f172a').toLowerCase();
    return `<label>Color del cable</label>
      <div class="color-swatches">${WIRE_COLORS.map(c =>
        `<button type="button" class="swatch${cur === c.hex ? ' active' : ''}" data-whex="${c.hex}" title="${esc(c.name)}" style="background:${c.hex}"></button>`
      ).join('')}</div>
      <label>Color personalizado<input type="color" id="pWireColor" value="${esc(cur)}"></label>`;
  }

  function realCardHTML(type) {
    const m = typeof REAL_MEDIA !== 'undefined' && REAL_MEDIA[type];
    if (!m) return '';
    return `<div class="real-card">
      <div class="real-card-head"><span>📷 En la vida real</span><button type="button" class="real-zoom-btn" id="btnRealZoom">🔍 Ampliar</button></div>
      <img id="realThumb" src="${esc(m.img)}" alt="${esc(m.title)}" title="Clic para ampliar">
      <p class="real-cap">${esc(m.title)}</p>
    </div>`;
  }

  function openRealModal(c) {
    const m = typeof REAL_MEDIA !== 'undefined' && REAL_MEDIA[c.type];
    if (!m) return;
    $('#realModalTitle').textContent = DEFS[c.type].label;
    $('#realModalSym').innerHTML = previewSVG(c, 180, 140);
    const img = $('#realModalImg');
    img.src = m.img;
    img.alt = m.title;
    $('#realModalDesc').textContent = m.desc;
    const wr = $('#realModalWiring');
    if (wr) { wr.textContent = m.wiring ? '🔌 Cómo se conecta: ' + m.wiring : ''; wr.hidden = !m.wiring; }
    const srcA = $('#realModalSrc');
    if (srcA) {
      srcA.parentElement.hidden = !m.source;
      if (m.source) {
        srcA.href = m.source;
        srcA.textContent = m.title + ' (Wikimedia Commons)';
      }
    }
    $('#realModal').hidden = false;
  }

  function bindRealZoom(c) {
    const z = $('#btnRealZoom'), im = $('#realThumb');
    if (z) z.onclick = () => openRealModal(c);
    if (im) im.onclick = () => openRealModal(c);
  }

  function renderBoardProps() {
    const P = $('#propsBody'), T = $('#propsTitle');
    boardCache = boardCache || RealBoard.build(doc);
    if (selBoardDev) {
      const dev = boardCache.devs.find(d => d.id === selBoardDev);
      if (dev) {
        T.textContent = `${dev.name} (${DEFS[dev.type]?.label || dev.kind})`;
        const m = typeof REAL_MEDIA !== 'undefined' && REAL_MEDIA[dev.type];
        const conns = boardCache.connections.filter(c => c.terms.some(t => t.devId === dev.id));
        const sample = { id: dev.cid || dev.id, type: dev.type, x: 0, y: 0, rot: 0, name: dev.name, ref: dev.name };
        P.innerHTML = `<button type="button" id="btnBoardBack" style="width:100%;margin-bottom:10px;background:#273449;color:#e2e8f0;border:1px solid #3b4a63;border-radius:6px;padding:6px;cursor:pointer;">← Ver todas las conexiones</button>
          ${realCardHTML(dev.type)}
          ${m?.wiring ? `<p class="real-wiring-note"><b>🔌 Conexión real:</b> ${esc(m.wiring)}</p>` : ''}
          <label>Cables conectados a este equipo (${conns.length})</label>
          <ul class="wire-list">${conns.map(c => `<li class="wire-item${hiNet === c.netId ? ' active' : ''}" data-hinet="${c.netId}">
            <span class="wdot" style="background:${esc(c.color)}"></span>
            <div class="wchain">${esc(c.chainLabel)}<span class="wmeta">Color: ${esc(c.colorName)}</span></div>
          </li>`).join('') || '<li class="muted">Sin cables conectados</li>'}</ul>`;
        $('#btnBoardBack').onclick = () => { selBoardDev = null; hiNet = null; render(); renderProps(); };
        P.querySelectorAll('[data-hinet]').forEach(li => li.onclick = () => {
          hiNet = hiNet === li.dataset.hinet ? null : li.dataset.hinet;
          render(); renderProps();
        });
        bindRealZoom(sample);
        return;
      }
      selBoardDev = null;
    }
    T.textContent = Sim.running ? 'Tablero Real · Simulación' : 'Conexiones en la vida real';
    const conns = boardCache.connections;
    let simHtml = '';
    if (Sim.running) {
      simHtml = `${Sim.short ? '<p style="color:#fb923c;font-weight:700">⚠ Cortocircuito detectado (cables naranjas).</p>' : ''}
        <p class="muted">Puedes accionar los pulsadores, interruptores y el térmico directamente en el tablero.</p>`;
    }
    P.innerHTML = `${simHtml}
      <p class="muted">Equipos físicos: <b>${boardCache.devs.length}</b> · Cables punto a punto: <b>${conns.length}</b>. Haz clic en un cable o en un equipo para inspeccionarlo.</p>
      <ul class="wire-list">${conns.map(c => `<li class="wire-item${hiNet === c.netId ? ' active' : ''}" data-hinet="${c.netId}">
        <span class="wdot" style="background:${esc(c.color)}"></span>
        <div class="wchain">${esc(c.chainLabel)}<span class="wmeta">Cable ${c.idx} · ${esc(c.colorName)}</span></div>
      </li>`).join('') || '<li class="muted">No hay conexiones aún.</li>'}</ul>`;
    P.querySelectorAll('[data-hinet]').forEach(li => li.onclick = () => {
      hiNet = hiNet === li.dataset.hinet ? null : li.dataset.hinet;
      render(); renderProps();
    });
  }

  let lastSimProps = '';
  function renderProps() {
    if (boardMode) { renderBoardProps(); return; }
    const P = $('#propsBody'), T = $('#propsTitle');
    if (Sim.running) {
      T.textContent = 'Estado de la simulación';
      lastSimProps = '';
      updateSimProps();
      return;
    }
    if (!sel) {
      if (tool === 'place' && placeType && DEFS[placeType]) {
        const d = DEFS[placeType];
        const sample = newComp(placeType, 0, 0);
        T.textContent = d.label;
        P.innerHTML = `<div class="preview">${previewSVG(sample, 120, 90)}</div>
          ${realCardHTML(placeType)}
          <p class="muted">Haz clic en el lienzo para colocar este componente (<b>R</b> para girar, <b>Shift+clic</b> para varios).</p>`;
        bindRealZoom(sample);
        return;
      }
      if (tool === 'wire') {
        T.textContent = 'Cable (nuevo)';
        P.innerHTML = `${wireColorControls(wireColor)}
          <p class="muted">Los cables nuevos usarán este color. Durante la simulación, los cables energizados muestran su potencial (fase, neutro o corto).</p>`;
        const sync = hex => { wireColor = hex; $('#wireColorPicker').value = hex; renderProps(); render(); };
        P.querySelectorAll('[data-whex]').forEach(btn => btn.onclick = () => sync(btn.dataset.whex));
        $('#pWireColor').oninput = e => { wireColor = e.target.value; $('#wireColorPicker').value = wireColor; render(); };
        $('#pWireColor').onchange = () => renderProps();
        return;
      }
      T.textContent = 'Propiedades';
      P.innerHTML = `<p class="muted">Selecciona un componente o cable para editarlo.</p>
        <p class="muted"><b>Consejo:</b> los contactos se vinculan a su bobina, temporizador o relé térmico mediante el mismo nombre (KM1, KT1, F1…).</p>
        <p class="muted">Componentes: ${doc.comps.length} · Cables: ${doc.wires.length}</p>`;
      return;
    }
    if (sel.type === 'wire') {
      const w = getWire(sel.id);
      if (!w) { sel = null; renderProps(); return; }
      T.textContent = 'Cable';
      P.innerHTML = `${wireColorControls(w.color)}
        <p class="muted">En modo simulación, los cables con tensión muestran el color de fase, neutro o cortocircuito.</p>
        <div class="btns"><button class="danger" id="pDel">🗑️ Eliminar</button></div>`;
      P.querySelectorAll('[data-whex]').forEach(btn => btn.onclick = () => {
        const hex = btn.dataset.whex;
        if (hex === '#0f172a') delete w.color; else w.color = hex;
        commit(); renderProps();
      });
      const inp = $('#pWireColor');
      inp.oninput = e => { w.color = e.target.value === '#0f172a' ? undefined : e.target.value; if (!w.color) delete w.color; render(); };
      inp.onchange = () => { commit(); renderProps(); };
      $('#pDel').onclick = deleteSel;
      return;
    }
    const c = getComp(sel.id);
    if (!c) { sel = null; renderProps(); return; }
    const d = DEFS[c.type];
    T.textContent = d.label;
    const names = [...new Set(doc.comps.filter(x => DEFS[x.type].actuator && x.name).map(x => x.name))];
    let h = `<div class="preview">${previewSVG(c, 120, 90)}</div>${realCardHTML(c.type)}`;
    for (const f of (d.props || [])) {
      if (f === 'name') h += `<label>Nombre<input type="text" data-f="name" value="${esc(c.name)}"></label>`;
      if (f === 'ref') h += `<label>Asociado a (bobina / temporizador / térmico)<input type="text" data-f="ref" list="refList" value="${esc(c.ref)}"></label>
        <datalist id="refList">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
      if (f === 'time') h += `<label>Tiempo (segundos)<input type="number" min="0" step="0.5" data-f="time" value="${esc(c.time)}"></label>`;
      if (f === 'color') h += `<label>Color<select data-f="color">${Object.keys(LAMP_COLORS).map(k => `<option value="${k}" ${c.color === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>`;
      if (f === 'text') h += `<label>Texto<input type="text" data-f="text" value="${esc(c.text)}"></label>`;
      if (f === 'on') h += `<label class="check"><input type="checkbox" data-f="on" ${c.on ? 'checked' : ''}> ${d.defOn ? 'Cerrado (conectado)' : 'Accionado'}</label>`;
    }
    h += `<div class="btns"><button id="pRot">⟳ Girar</button><button id="pDup">⧉ Duplicar</button><button class="danger" id="pDel">🗑️</button></div>`;
    h += `<p class="muted" style="margin-top:12px">Posición: ${c.x}, ${c.y}</p>`;
    P.innerHTML = h;
    P.querySelectorAll('[data-f]').forEach(inp => {
      const apply = () => {
        const f = inp.dataset.f;
        c[f] = f === 'time' ? Math.max(0, parseFloat(inp.value) || 0) : f === 'on' ? inp.checked : inp.value;
      };
      inp.addEventListener('input', () => { apply(); render(); });
      inp.addEventListener('change', () => { apply(); commit(); const pv = P.querySelector('.preview'); if (pv) pv.innerHTML = previewSVG(c, 120, 90); });
    });
    $('#pRot').onclick = rotateSel;
    $('#pDup').onclick = duplicateSel;
    $('#pDel').onclick = deleteSel;
    bindRealZoom(c);
  }

  function updateSimProps() {
    const rows = [];
    const seen = new Set();
    for (const c of doc.comps) {
      const d = DEFS[c.type];
      if (!d.actuator || !c.name || seen.has(c.name)) continue;
      seen.add(c.name);
      const on = !!Sim.act[c.name];
      let txt = on ? 'ACTIVO' : 'reposo';
      if (d.actuator === 'thermal') txt = on ? 'DISPARADO' : 'normal';
      const inf = Sim.info[c.id] || {};
      if ((d.actuator === 'timer_on' || d.actuator === 'timer_off') && inf.el) txt += ` (${inf.el.toFixed(1)} s)`;
      rows.push(`<li class="${on ? (d.actuator === 'thermal' ? 'trip' : 'on') : ''}"><span>${esc(c.name)}</span><span>${txt}</span></li>`);
    }
    for (const c of doc.comps) {
      const inf = Sim.info[c.id];
      if (c.type.startsWith('motor')) rows.push(`<li class="${inf && inf.run ? 'on' : ''}"><span>${esc(c.name)}</span><span>${inf && inf.run ? (inf.dir > 0 ? '↻' : '↺') + ' girando' + (inf.mode ? ' ' + inf.mode : '') : 'parado'}</span></li>`);
    }
    const html = `${Sim.short ? '<p style="color:#fb923c;font-weight:700">⚠ Cortocircuito detectado. Detén la simulación (F9) y revisa el circuito.</p>' : ''}
      <ul class="state-list">${rows.join('') || '<li>Sin actuadores</li>'}</ul>
      <p class="muted" style="margin-top:12px">🖱️ Pulsadores: mantener pulsado.<br>Interruptores, setas, finales de carrera y magnetotérmicos: clic.<br>Relé térmico: clic = disparo / rearme.</p>`;
    if (html !== lastSimProps) { $('#propsBody').innerHTML = html; lastSimProps = html; }
  }

  /* ---------------- acciones ---------------- */
  function setTool(t, type) {
    const prevTool = tool, prevType = placeType;
    tool = t; placeType = type || null; ghost = null;
    if (t !== 'wire') wireDraw = wireDraw && t === 'select' ? wireDraw : null;
    document.querySelectorAll('.tool').forEach(b => b.classList.remove('active'));
    if (t === 'select') $('#btnSelect').classList.add('active');
    if (t === 'wire') $('#btnWire').classList.add('active');
    document.querySelectorAll('.item').forEach(i => i.classList.toggle('active', t === 'place' && i.dataset.type === type));
    if (!sel && (t === 'wire' || prevTool === 'wire' || t === 'place' || prevTool === 'place' || prevType !== placeType)) renderProps();
    render();
  }
  function deleteSel() {
    if (!sel || Sim.running) return;
    if (sel.type === 'comp') doc.comps = doc.comps.filter(c => c.id !== sel.id);
    else doc.wires = doc.wires.filter(w => w.id !== sel.id);
    sel = null; commit(); renderProps();
  }
  function rotateSel() {
    if (Sim.running) return;
    if (tool === 'place') { placeRot = (placeRot + 1) % 4; render(); return; }
    if (sel && sel.type === 'comp') {
      const c = getComp(sel.id);
      if (c.type !== 'text') { c.rot = ((c.rot || 0) + 1) % 4; commit(); }
    }
  }
  function duplicateSel() {
    if (!sel || sel.type !== 'comp' || Sim.running) return;
    const c = getComp(sel.id), d = DEFS[c.type];
    const n = Object.assign(clone(c), { id: uid(), x: c.x + 40, y: c.y + 20 });
    if (d.prefix) n.name = nextName(d.prefix);
    doc.comps.push(n); sel = { type: 'comp', id: n.id }; commit(); renderProps();
  }
  function finishWire() {
    if (!wireDraw) return;
    const pts = cleanPts(wireDraw.pts);
    wireDraw = null;
    if (pts.length >= 2) {
      const w = { id: uid(), pts };
      if (wireColor && wireColor !== '#0f172a') w.color = wireColor;
      doc.wires.push(w);
      commit();
    } else render();
  }
  function addWirePoint(q) {
    const pts = wireDraw.pts, last = pts[pts.length - 1];
    if (q[0] === last[0] && q[1] === last[1]) return;
    pts.push(...routeCorner(pts, q), q);
    if (isConnectable(q)) finishWire(); else render();
  }
  function startDrag(c, sp, e) {
    const pins = DEFS[c.type].pins.map((_, i) => key(pinAbs(c, i)));
    const att = [], origW = new Map();
    for (const w of doc.wires) {
      const n = w.pts.length;
      [0, n - 1].forEach(idx => {
        const pi = pins.indexOf(key(w.pts[idx]));
        if (pi >= 0) { att.push({ w, idx, pi }); if (!origW.has(w)) origW.set(w, w.pts.map(p => p.slice())); }
      });
    }
    drag = { c, start: sp, ox: c.x, oy: c.y, att, origW, moved: false, dx: 0, dy: 0 };
    svg.setPointerCapture(e.pointerId);
  }
  function moveDrag(sp) {
    const dx = sp[0] - drag.start[0], dy = sp[1] - drag.start[1];
    if (dx === drag.dx && dy === drag.dy) return;
    drag.dx = dx; drag.dy = dy; drag.moved = true;
    drag.c.x = drag.ox + dx; drag.c.y = drag.oy + dy;
    for (const [w, orig] of drag.origW) {
      const pts = orig.map(p => p.slice());
      for (const a of drag.att) {
        if (a.w !== w) continue;
        const np = pinAbs(drag.c, a.pi);
        const nb = a.idx === 0 ? 1 : pts.length - 2;
        if (pts.length > 2) {
          if (orig[a.idx][0] === orig[nb][0]) pts[nb][0] = np[0]; else pts[nb][1] = np[1];
        }
        pts[a.idx] = np;
      }
      w.pts = cleanPts(pts);
    }
    render();
  }

  function toggleBoardMode() {
    boardMode = !boardMode;
    document.body.classList.toggle('board', boardMode);
    $('#btnBoard').textContent = boardMode ? '📐 Esquema IEC' : '🔌 Tablero Real';
    wireDraw = null; drag = null; sel = null; hiNet = null; selBoardDev = null;
    if (boardMode) { setTool('select'); boardCache = RealBoard.build(doc); }
    fit(); render(); renderProps();
  }

  function toggleSim() {
    if (Sim.running) {
      Sim.stop(); stopBuzz();
      document.body.classList.remove('sim');
      $('#btnSim').textContent = '▶ Simular';
      $('#banner').hidden = true;
      saveLocal();
    } else {
      wireDraw = null; drag = null; setTool('select'); sel = null;
      Sim.start(doc);
      document.body.classList.add('sim');
      $('#btnSim').textContent = '■ Detener';
    }
    render(); renderProps();
  }

  /* ---------------- sonido del timbre ---------------- */
  let audio = null, osc = null;
  function setBuzz(on) {
    if (on && !osc) {
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        osc = audio.createOscillator(); const g = audio.createGain();
        osc.type = 'square'; osc.frequency.value = 520; g.gain.value = 0.04;
        osc.connect(g).connect(audio.destination); osc.start();
      } catch (e) { osc = null; }
    } else if (!on && osc) stopBuzz();
  }
  function stopBuzz() { if (osc) { try { osc.stop(); } catch (e) { } osc = null; } }

  /* ---------------- eventos del lienzo ---------------- */
  function startPan(e) {
    pan = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
    svg.setPointerCapture(e.pointerId); svg.classList.add('panning');
  }
  svg.addEventListener('pointerdown', e => {
    const p = toSvg(e), sp = [snap(p.x), snap(p.y)];
    if (e.button === 1 || (e.button === 0 && spaceDown)) { e.preventDefault(); startPan(e); return; }

    if (Sim.running) {
      if (e.button !== 0) return;
      const cEl = e.target.closest('[data-cid]');
      const c = cEl && getComp(cEl.dataset.cid);
      const d = c && DEFS[c.type];
      if (d && d.interact) {
        if (d.interact === 'momentary') { Sim.pressed[c.id] = true; simPress = c.id; svg.setPointerCapture(e.pointerId); }
        else if (d.interact === 'toggle') c.on = !c.on;
        else if (d.interact === 'trip') Sim.tripped[c.name] = !Sim.tripped[c.name];
        return;
      }
      if (boardMode) {
        const netEl = e.target.closest('[data-bnet]');
        if (netEl) { hiNet = hiNet === netEl.dataset.bnet ? null : netEl.dataset.bnet; render(); renderProps(); return; }
        const devEl = e.target.closest('[data-bdev]');
        if (devEl) { selBoardDev = devEl.dataset.bdev; render(); renderProps(); return; }
      }
      startPan(e); return;
    }

    if (boardMode) {
      if (e.button !== 0) return;
      const netEl = e.target.closest('[data-bnet]');
      if (netEl) { hiNet = hiNet === netEl.dataset.bnet ? null : netEl.dataset.bnet; render(); renderProps(); return; }
      const devEl = e.target.closest('[data-bdev]');
      if (devEl) { selBoardDev = devEl.dataset.bdev; render(); renderProps(); return; }
      if (hiNet || selBoardDev) { hiNet = null; selBoardDev = null; render(); renderProps(); }
      startPan(e); return;
    }

    if (e.button === 2) {
      if (wireDraw) { if (wireDraw.pts.length >= 2) finishWire(); else { wireDraw = null; render(); } }
      else if (tool !== 'select') setTool('select');
      return;
    }
    if (e.button !== 0) return;

    if (tool === 'place') {
      placeComp(placeType, sp[0], sp[1]);
      if (!e.shiftKey) setTool('select');
      return;
    }
    const pinEl = e.target.closest('[data-pin]');
    let q = sp;
    if (pinEl) { const [cid, i] = pinEl.dataset.pin.split(':'); q = pinAbs(getComp(cid), +i); }
    if (wireDraw) { addWirePoint(q); return; }
    if (pinEl || tool === 'wire') {
      wireDraw = { pts: [q], cur: q }; sel = null; renderProps(); render(); return;
    }
    const cEl = e.target.closest('[data-cid]');
    if (cEl) {
      const c = getComp(cEl.dataset.cid);
      sel = { type: 'comp', id: c.id };
      startDrag(c, sp, e); render(); renderProps(); return;
    }
    const wEl = e.target.closest('[data-wid]');
    if (wEl) { sel = { type: 'wire', id: wEl.dataset.wid }; render(); renderProps(); return; }
    if (sel) { sel = null; renderProps(); render(); }
    startPan(e);
  });

  svg.addEventListener('pointermove', e => {
    const p = toSvg(e), sp = [snap(p.x), snap(p.y)];
    $('#stPos').textContent = `${sp[0]}, ${sp[1]}`;
    if (pan) {
      view.x = pan.vx - (e.clientX - pan.sx) / view.z;
      view.y = pan.vy - (e.clientY - pan.sy) / view.z;
      render(); return;
    }
    if (Sim.running) return;
    if (drag) { moveDrag(sp); return; }
    if (tool === 'place') { if (!ghost || ghost[0] !== sp[0] || ghost[1] !== sp[1]) { ghost = sp; render(); } return; }
    if (wireDraw && (wireDraw.cur[0] !== sp[0] || wireDraw.cur[1] !== sp[1])) { wireDraw.cur = sp; render(); }
  });

  const endPointer = () => {
    if (pan) { pan = null; svg.classList.remove('panning'); }
    if (drag) { const moved = drag.moved; drag = null; if (moved) { commit(); renderProps(); } }
    if (simPress) { Sim.pressed[simPress] = false; simPress = null; }
  };
  svg.addEventListener('pointerup', endPointer);
  svg.addEventListener('pointercancel', endPointer);
  svg.addEventListener('pointerleave', () => { if (tool === 'place') { ghost = null; render(); } });
  svg.addEventListener('contextmenu', e => e.preventDefault());
  svg.addEventListener('dblclick', () => { if (wireDraw && wireDraw.pts.length >= 2) finishWire(); });
  svg.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });

  // arrastrar desde la paleta
  svg.addEventListener('dragover', e => { e.preventDefault(); });
  svg.addEventListener('drop', e => {
    e.preventDefault();
    const type = e.dataTransfer.getData('text/plain');
    if (!DEFS[type] || Sim.running) return;
    const p = toSvg(e);
    placeComp(type, snap(p.x), snap(p.y));
    setTool('select');
  });

  /* ---------------- teclado ---------------- */
  window.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (e.key === 'F8') { e.preventDefault(); toggleBoardMode(); return; }
    if (e.key === 'F9') { e.preventDefault(); toggleSim(); return; }
    if (e.key === ' ') { spaceDown = true; e.preventDefault(); return; }
    if (e.ctrlKey && k === 's') { e.preventDefault(); saveFile(); return; }
    if (e.ctrlKey && k === 'o') { e.preventDefault(); $('#fileInput').click(); return; }
    if (Sim.running || boardMode) return;
    if (e.ctrlKey && k === 'z') { e.preventDefault(); undo(); return; }
    if (e.ctrlKey && (k === 'y' || (e.shiftKey && k === 'z'))) { e.preventDefault(); redo(); return; }
    if (e.ctrlKey && k === 'd') { e.preventDefault(); duplicateSel(); return; }
    if (e.ctrlKey && k === 'n') { e.preventDefault(); newDoc(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); return; }
    if (k === 'r' && !e.ctrlKey) { rotateSel(); return; }
    if (k === 'w' && !e.ctrlKey) { setTool('wire'); return; }
    if (e.key === 'Escape') {
      if (!$('#realModal').hidden) { $('#realModal').hidden = true; return; }
      if (!$('#helpModal').hidden) { $('#helpModal').hidden = true; return; }
      if (wireDraw) { wireDraw = null; render(); }
      else if (tool !== 'select') setTool('select');
      else if (sel) { sel = null; render(); renderProps(); }
    }
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false; });
  window.addEventListener('resize', render);

  /* ---------------- archivos ---------------- */
  function loadDoc(d, doFit = true) {
    if (!d || !Array.isArray(d.comps) || !Array.isArray(d.wires)) throw new Error('Formato no válido');
    d.comps = d.comps.filter(c => DEFS[c.type]);
    if (Sim.running) toggleSim();
    doc = d; sel = null; wireDraw = null;
    commit(); renderProps();
    if (doFit) fit();
  }
  function newDoc() {
    if (doc.comps.length && !confirm('¿Crear un circuito nuevo? Se perderán los cambios no guardados.')) return;
    loadDoc({ comps: [], wires: [] }, false);
    view = { x: -60, y: -80, z: 1 }; render();
  }
  function saveFile() {
    const blob = new Blob([JSON.stringify({ app: 'cadesimu-web', version: 1, ...doc }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'circuito.cadweb.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function exportPNG() {
    const b = docBounds();
    if (!b) return;
    const prevSel = sel; sel = null; render();
    const pad = 30, w = b[2] - b[0] + pad * 2, h = b[3] - b[1] + pad * 2;
    const cl = svg.cloneNode(true);
    cl.setAttribute('viewBox', `${b[0] - pad} ${b[1] - pad} ${w} ${h}`);
    cl.setAttribute('width', w * 2); cl.setAttribute('height', h * 2);
    cl.classList.add('export');
    cl.querySelector('#bg').remove(); cl.querySelector('#bg5').remove();
    sel = prevSel; render();
    const data = new XMLSerializer().serializeToString(cl);
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = w * 2; cv.height = h * 2;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0);
      const a = document.createElement('a');
      a.href = cv.toDataURL('image/png'); a.download = 'circuito.png'; a.click();
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
  }
  $('#fileInput').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { loadDoc(JSON.parse(r.result)); } catch (err) { alert('No se pudo abrir el archivo: ' + err.message); } };
    r.readAsText(f);
    e.target.value = '';
  });

  /* ---------------- paleta ---------------- */
  function buildPalette() {
    const list = $('#paletteList');
    let h = '';
    for (const cat of CATS) {
      const types = Object.keys(DEFS).filter(t => DEFS[t].cat === cat);
      if (!types.length) continue;
      h += `<div class="cat"><div class="cat-title">${cat}</div><div class="items">`;
      for (const t of types) {
        const d = DEFS[t];
        const c = { id: 'pv_' + t, type: t, x: 0, y: 0, rot: 0, name: d.prefix ? d.prefix + '1' : '', ref: d.refKind ? REFDEF[d.refKind] : '', time: 3, color: 'rojo', on: d.defOn, text: 'Abc' };
        h += `<div class="item" draggable="true" data-type="${t}" title="${esc(d.label)}">${previewSVG(c)}<span>${esc(d.label)}</span></div>`;
      }
      h += '</div></div>';
    }
    list.innerHTML = h;
    list.querySelectorAll('.cat-title').forEach(el => el.onclick = () => el.parentElement.classList.toggle('closed'));
    list.querySelectorAll('.item').forEach(el => {
      el.onclick = () => { if (Sim.running) return; wireDraw = null; placeRot = 0; setTool('place', el.dataset.type); };
      el.addEventListener('dragstart', e => e.dataTransfer.setData('text/plain', el.dataset.type));
    });
    $('#paletteSearch').addEventListener('input', e => {
      const q = e.target.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      list.querySelectorAll('.item').forEach(el => {
        const t = el.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        el.style.display = t.includes(q) ? '' : 'none';
      });
      list.querySelectorAll('.cat').forEach(cat => {
        cat.style.display = [...cat.querySelectorAll('.item')].some(i => i.style.display !== 'none') ? '' : 'none';
        if (q) cat.classList.remove('closed');
      });
    });
  }

  /* ---------------- toolbar ---------------- */
  $('#btnNew').onclick = newDoc;
  $('#btnOpen').onclick = () => $('#fileInput').click();
  $('#btnSave').onclick = saveFile;
  $('#btnPng').onclick = exportPNG;
  $('#btnUndo').onclick = () => { if (!Sim.running) undo(); };
  $('#btnRedo').onclick = () => { if (!Sim.running) redo(); };
  $('#btnSelect').onclick = () => { wireDraw = null; setTool('select'); };
  $('#btnWire').onclick = () => setTool('wire');
  $('#wireColorPicker').addEventListener('input', e => {
    wireColor = e.target.value;
    if (!sel && tool === 'wire') renderProps();
    render();
  });
  $('#btnRotate').onclick = rotateSel;
  $('#btnDelete').onclick = deleteSel;
  $('#btnZoomIn').onclick = () => zoomAt(1.25);
  $('#btnZoomOut').onclick = () => zoomAt(1 / 1.25);
  $('#btnFit').onclick = fit;
  $('#btnBoard').onclick = toggleBoardMode;
  $('#btnSim').onclick = toggleSim;
  $('#btnHelp').onclick = () => $('#helpModal').hidden = false;
  $('#helpClose').onclick = () => $('#helpModal').hidden = true;
  $('#helpModal').onclick = e => { if (e.target.id === 'helpModal') $('#helpModal').hidden = true; };
  $('#realClose').onclick = () => $('#realModal').hidden = true;
  $('#realModal').onclick = e => { if (e.target.id === 'realModal') $('#realModal').hidden = true; };
  const selEx = $('#selExample');
  EXAMPLES.forEach((ex, i) => selEx.insertAdjacentHTML('beforeend', `<option value="${i}">${esc(ex.name)}</option>`));
  selEx.onchange = () => {
    const i = selEx.value; selEx.value = '';
    if (i === '') return;
    if (doc.comps.length && !confirm('¿Cargar el ejemplo? Se reemplazará el circuito actual.')) return;
    loadDoc(EXAMPLES[+i].doc());
  };

  /* ---------------- bucle de simulación ---------------- */
  function loop(t) {
    if (Sim.running) {
      Sim.step(doc, t / 1000);
      render();
      if (!boardMode) updateSimProps();
      $('#banner').hidden = !Sim.short;
      if (Sim.short) $('#banner').textContent = '⚠ ¡CORTOCIRCUITO! Detén la simulación (F9) y revisa el circuito';
      setBuzz(!Sim.short && doc.comps.some(c => c.type === 'buzzer' && Sim.info[c.id] && Sim.info[c.id].on));
    }
    requestAnimationFrame(loop);
  }

  /* ---------------- inicio ---------------- */
  buildPalette();
  let initial = null;
  try { initial = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* ignore */ }
  if (!initial || !Array.isArray(initial.comps)) initial = EXAMPLES[1].doc();
  doc = initial;
  doc.comps = doc.comps.filter(c => DEFS[c.type]);
  commit();
  if (location.hash === '#board') toggleBoardMode();
  else renderProps();
  requestAnimationFrame(() => { fit(); requestAnimationFrame(loop); });
})();
