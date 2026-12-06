'use strict';
/* Circuitos de ejemplo (colores recomendados IEC 60446 / IEC 60204-1) */
const COL = {
  L1: '#92400e',   // Marrón (L1)
  L2: null,        // Negro por defecto (L2)
  L3: '#64748b',   // Gris (L3)
  CTRL: '#dc2626', // Rojo (mando AC)
  N: '#2563eb'     // Azul (neutro N)
};

function makeExample(build) {
  const comps = [], wires = [];
  let n = 0;
  const C = (type, x, y, o = {}) => comps.push(Object.assign({ id: 'e' + (n++), type, x, y, rot: 0 }, o));
  const W = (color, ...pts) => {
    if (Array.isArray(color)) { pts.unshift(color); color = null; }
    const w = { id: 'w' + (n++), pts };
    if (color) w.color = color;
    wires.push(w);
  };
  build(C, W);
  return { comps, wires };
}

const EXAMPLES = [
  {
    name: 'Marcha-paro con enclavamiento',
    doc: () => makeExample((C, W) => {
      C('text', 60, -40, { text: 'Marcha-paro con autorretención' });
      C('src_l1', 100, 40);
      W(COL.CTRL, [100, 40], [100, 60]);
      C('fuse', 100, 60, { name: 'FU1' });
      W(COL.CTRL, [100, 120], [100, 140]);
      C('pb_nc', 100, 140, { name: 'S1' });
      W(COL.CTRL, [100, 200], [100, 220]);
      C('pb_no', 100, 220, { name: 'S2' });
      C('c_no', 180, 220, { ref: 'KM1' });
      W(COL.CTRL, [100, 210], [180, 210], [180, 220]);
      W(COL.CTRL, [100, 280], [100, 300]);
      W(COL.CTRL, [180, 280], [180, 290], [100, 290]);
      C('coil', 100, 300, { name: 'KM1' });
      W(COL.N, [100, 360], [100, 400]);
      C('src_n', 100, 400, { rot: 2 });
      C('lamp', 260, 300, { name: 'H1', color: 'verde' });
      W(COL.CTRL, [260, 300], [260, 290], [180, 290]);
      W(COL.N, [260, 360], [260, 380], [100, 380]);
      W(COL.CTRL, [100, 130], [340, 130], [340, 220]);
      C('c_nc', 340, 220, { ref: 'KM1' });
      W(COL.CTRL, [340, 280], [340, 300]);
      C('lamp', 340, 300, { name: 'H2', color: 'rojo' });
      W(COL.N, [340, 360], [340, 380], [260, 380]);
    })
  },
  {
    name: 'Arranque directo de motor trifásico',
    doc: () => makeExample((C, W) => {
      C('text', 40, -50, { text: 'Arranque directo: potencia + mando' });
      C('src_3fn', 60, 40);
      [[60, COL.L1], [80, COL.L2], [100, COL.L3]].forEach(([x, col]) => {
        W(col, [x, 40], [x, 60]);
        W(col, [x, 120], [x, 140]);
        W(col, [x, 200], [x, 220]);
        W(col, [x, 280], [x, 300]);
      });
      C('breaker3', 60, 60, { name: 'Q1', on: true });
      C('c_pow', 60, 140, { ref: 'KM1' });
      C('thermal3', 60, 220, { name: 'F1' });
      C('motor3', 60, 300, { name: 'M1' });

      C('src_l1', 260, 40);
      W(COL.CTRL, [260, 40], [260, 60]);
      C('breaker1', 260, 60, { name: 'Q2', on: true });
      W(COL.CTRL, [260, 120], [260, 140]);
      C('th_nc', 260, 140, { ref: 'F1' });
      W(COL.CTRL, [260, 200], [260, 220]);
      C('pb_nc', 260, 220, { name: 'S1' });
      W(COL.CTRL, [260, 280], [260, 300]);
      C('pb_no', 260, 300, { name: 'S2' });
      C('c_no', 340, 300, { ref: 'KM1' });
      W(COL.CTRL, [260, 290], [340, 290], [340, 300]);
      W(COL.CTRL, [260, 360], [260, 380]);
      W(COL.CTRL, [340, 360], [340, 370], [260, 370]);
      C('coil', 260, 380, { name: 'KM1' });
      W(COL.N, [260, 440], [260, 480]);
      C('src_n', 260, 480, { rot: 2 });
      C('lamp', 420, 380, { name: 'H1', color: 'verde' });
      W(COL.CTRL, [420, 380], [420, 370], [340, 370]);
      W(COL.N, [420, 440], [420, 460], [260, 460]);
      W(COL.CTRL, [260, 130], [500, 130], [500, 140]);
      C('th_no', 500, 140, { ref: 'F1' });
      W(COL.CTRL, [500, 200], [500, 380]);
      C('lamp', 500, 380, { name: 'H2', color: 'amarillo' });
      W(COL.N, [500, 440], [500, 460], [420, 460]);
    })
  },
  {
    name: 'Inversión de giro con enclavamiento',
    doc: () => makeExample((C, W) => {
      C('text', 40, -50, { text: 'Inversión de giro (KM1 derecha / KM2 izquierda)' });
      C('src_3fn', 60, 40);
      C('breaker3', 60, 60, { name: 'Q1', on: true });
      C('c_pow', 60, 160, { ref: 'KM1' });
      C('c_pow', 160, 160, { ref: 'KM2' });
      C('thermal3', 60, 280, { name: 'F1' });
      C('motor3', 60, 360, { name: 'M1' });
      [[60, COL.L1], [80, COL.L2], [100, COL.L3]].forEach(([x, col]) => {
        W(col, [x, 40], [x, 60]);
        W(col, [x, 120], [x, 160]);
        W(col, [x, 220], [x, 280]);
        W(col, [x, 340], [x, 360]);
      });
      W(COL.L1, [60, 130], [160, 130], [160, 160]);
      W(COL.L2, [80, 140], [180, 140], [180, 160]);
      W(COL.L3, [100, 150], [200, 150], [200, 160]);
      W(COL.L3, [160, 220], [160, 250], [100, 250]);
      W(COL.L2, [180, 220], [180, 260], [80, 260]);
      W(COL.L1, [200, 220], [200, 270], [60, 270]);

      C('src_l1', 320, 40);
      W(COL.CTRL, [320, 40], [320, 60]);
      C('breaker1', 320, 60, { name: 'Q2', on: true });
      W(COL.CTRL, [320, 120], [320, 140]);
      C('th_nc', 320, 140, { ref: 'F1' });
      W(COL.CTRL, [320, 200], [320, 220]);
      C('pb_nc', 320, 220, { name: 'S0' });
      W(COL.CTRL, [320, 280], [320, 300]);
      W(COL.CTRL, [320, 290], [400, 290], [400, 300]);
      W(COL.CTRL, [400, 290], [500, 290], [500, 300]);
      W(COL.CTRL, [500, 290], [580, 290], [580, 300]);
      C('pb_no', 320, 300, { name: 'S1' });
      C('c_no', 400, 300, { ref: 'KM1' });
      W(COL.CTRL, [320, 360], [320, 380]);
      W(COL.CTRL, [400, 360], [400, 370], [320, 370]);
      C('c_nc', 320, 380, { ref: 'KM2' });
      W(COL.CTRL, [320, 440], [320, 460]);
      C('coil', 320, 460, { name: 'KM1' });
      C('pb_no', 500, 300, { name: 'S2' });
      C('c_no', 580, 300, { ref: 'KM2' });
      W(COL.CTRL, [500, 360], [500, 380]);
      W(COL.CTRL, [580, 360], [580, 370], [500, 370]);
      C('c_nc', 500, 380, { ref: 'KM1' });
      W(COL.CTRL, [500, 440], [500, 460]);
      C('coil', 500, 460, { name: 'KM2' });
      W(COL.N, [320, 520], [320, 560]);
      C('src_n', 320, 560, { rot: 2 });
      W(COL.N, [500, 520], [500, 540], [320, 540]);
    })
  },
  {
    name: 'Arranque estrella-triángulo',
    doc: () => makeExample((C, W) => {
      C('text', 40, -50, { text: 'Arranque estrella-triángulo (KM1 línea, KM3 estrella, KM2 triángulo)' });
      C('src_3fn', 60, 40);
      C('breaker3', 60, 60, { name: 'Q1', on: true });
      C('c_pow', 60, 140, { ref: 'KM1' });
      C('thermal3', 60, 220, { name: 'F1' });
      C('motor6', 60, 340, { name: 'M1' });
      [[60, COL.L1], [80, COL.L2], [100, COL.L3]].forEach(([x, col]) => {
        W(col, [x, 40], [x, 60]);
        W(col, [x, 120], [x, 140]);
        W(col, [x, 200], [x, 220]);
        W(col, [x, 280], [x, 340]);
        W(col, [x, 440], [x, 520]);
      });
      W(COL.L1, [60, 300], [200, 300], [200, 320]);
      W(COL.L2, [80, 310], [220, 310], [220, 320]);
      W(COL.L3, [100, 290], [240, 290], [240, 320]);
      C('c_pow', 200, 320, { ref: 'KM2' });
      W(COL.L1, [200, 380], [200, 460], [60, 460]);
      W(COL.L2, [220, 380], [220, 470], [80, 470]);
      W(COL.L3, [240, 380], [240, 480], [100, 480]);
      C('c_pow', 60, 520, { ref: 'KM3' });
      W(COL.L2, [60, 580], [60, 600], [100, 600], [100, 580]);
      W(COL.L2, [80, 580], [80, 600]);

      C('src_l1', 360, 40);
      W(COL.CTRL, [360, 40], [360, 60]);
      C('breaker1', 360, 60, { name: 'Q2', on: true });
      W(COL.CTRL, [360, 120], [360, 140]);
      C('th_nc', 360, 140, { ref: 'F1' });
      W(COL.CTRL, [360, 200], [360, 220]);
      C('pb_nc', 360, 220, { name: 'S0' });
      W(COL.CTRL, [360, 280], [360, 300]);
      C('pb_no', 360, 300, { name: 'S1' });
      C('c_no', 440, 300, { ref: 'KM1' });
      W(COL.CTRL, [360, 290], [440, 290], [440, 300]);
      W(COL.CTRL, [360, 360], [360, 380], [600, 380]);
      W(COL.CTRL, [440, 360], [440, 370], [360, 370]);
      W(COL.CTRL, [360, 380], [360, 540]);
      C('coil', 360, 540, { name: 'KM1' });
      W(COL.CTRL, [440, 380], [440, 540]);
      C('timer_on', 440, 540, { name: 'KT1', time: 3 });
      W(COL.CTRL, [520, 380], [520, 400]);
      C('ct_nc', 520, 400, { ref: 'KT1' });
      C('c_nc', 520, 460, { ref: 'KM2' });
      W(COL.CTRL, [520, 520], [520, 540]);
      C('coil', 520, 540, { name: 'KM3' });
      W(COL.CTRL, [600, 380], [600, 400]);
      C('ct_no', 600, 400, { ref: 'KT1' });
      C('c_nc', 600, 460, { ref: 'KM3' });
      W(COL.CTRL, [600, 520], [600, 540]);
      C('coil', 600, 540, { name: 'KM2' });
      W(COL.N, [360, 600], [360, 640]);
      C('src_n', 360, 640, { rot: 2 });
      W(COL.N, [600, 600], [600, 620], [360, 620]);
      W(COL.N, [440, 600], [440, 620]);
      W(COL.N, [520, 600], [520, 620]);
    })
  }
];
