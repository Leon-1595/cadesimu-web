# CADe SIMU Web

Réplica web de **CADe SIMU**: editor y simulador de esquemas eléctricos de automatismos (mando y potencia) que funciona en el navegador, sin instalación.

## Uso

Abre `index.html` con doble clic en tu navegador (Chrome, Edge o Firefox). No hace falta servidor.

## Funciones

- **Paleta de símbolos IEC**: alimentación (L1, L2, L3, N, red trifásica, 24 V DC), protecciones (magnetotérmicos 1P/3P, fusibles, relé térmico y sus contactos 95-96/97-98), pulsadores NA/NC, interruptores, seta de emergencia, finales de carrera, bobinas de contactor, contactos principales y auxiliares, temporizadores a la conexión y a la desconexión con sus contactos, lámparas, timbre, electroválvula y motores (monofásico, trifásico y de 6 bornes para estrella-triángulo).
- **Editor**: colocar, mover, girar (R), duplicar (Ctrl+D), eliminar (Supr), cablear con codos ortogonales, uniones en T automáticas, zoom con la rueda, desplazamiento arrastrando el fondo, deshacer/rehacer.
- **Simulación (F9)**: los pulsadores se accionan con el ratón; los contactos se asocian a su bobina por el **nombre** (KM1, KT1, F1…). Se muestran los cables con tensión (fase en rojo, neutro en azul), las bobinas activadas, las lámparas encendidas y los motores girando (sentido horario/antihorario y conexión estrella/triángulo). Se detectan **cortocircuitos**.
- **Archivos**: guardar/abrir en JSON, exportar a PNG y autoguardado en el navegador.
- **Ejemplos**: marcha-paro, arranque directo, inversión de giro y arranque estrella-triángulo.

## Estructura

```
index.html
css/styles.css
js/components.js   biblioteca de símbolos
js/sim.js          motor de simulación
js/examples.js     circuitos de ejemplo
js/app.js          editor e interfaz
```
