'use strict';
/* ==========================================================
 *  Fotografías reales, ficha física y guía de conexionado
 *  Fuente: Wikimedia Commons (descargadas localmente en img/real/)
 * ========================================================== */
const REAL_MEDIA = {
  src_3fn: {
    img: 'img/real/src_3fn.jpg',
    title: 'Toma / conector trifásico CEE (L1-L2-L3-N)',
    desc: 'Base o clavija industrial trifásica IEC 60309 (400 V AC, color rojo) con bornes diferenciados para las tres fases (L1, L2, L3), neutro (N) y tierra (PE).',
    wiring: 'Conectar L1 (marrón), L2 (negro) y L3 (gris) a los bornes superiores 1-3-5 del magnetotérmico 3P; N (azul) al bus de neutro del mando.',
    source: ''
  },
  src_l1: {
    img: 'img/real/src_term.jpg',
    title: 'Borne de conexión para Fase L1',
    desc: 'Borna modular de potencia sobre carril DIN para distribución de fase L1 (230/400 V AC) hacia protecciones y circuito de mando.',
    wiring: 'Entra fase L1 (cable marrón/rojo) por la borna y sale hacia el borne superior 1 del magnetotérmico o portafusible de mando.',
    source: ''
  },
  src_l2: {
    img: 'img/real/src_term.jpg',
    title: 'Borne de conexión para Fase L2',
    desc: 'Borna modular sobre carril DIN para derivación de fase L2 hacia la etapa de potencia o mando bifásico.',
    wiring: 'Entra fase L2 (cable negro) desde la acometida y distribuye hacia la protección de potencia o circuito auxiliar.',
    source: ''
  },
  src_l3: {
    img: 'img/real/src_term.jpg',
    title: 'Borne de conexión para Fase L3',
    desc: 'Borna modular sobre carril DIN para distribución de la tercera fase L3 en cuadros eléctricos.',
    wiring: 'Entra fase L3 (cable gris) y alimenta la tercera vía del interruptor general o bornero de potencia.',
    source: ''
  },
  src_n: {
    img: 'img/real/src_term.jpg',
    title: 'Borne de conexión para Neutro (N)',
    desc: 'Borna de distribución en carril DIN para el retorno de neutro (N, conductor azul según IEC) del circuito de mando y receptores monofásicos.',
    wiring: 'Conectar todos los retornos de bobinas (A2), pilotos (X2) y zumbadores en paralelo hacia la borna azul de Neutro.',
    source: ''
  },
  src_pos: {
    img: 'img/real/src_dc.jpg',
    title: 'Fuente de alimentación 24 V DC (+)',
    desc: 'Fuente conmutada para montaje en carril DIN que convierte 230 V AC en 24 V DC estabilizados; borne positivo (+V) para circuitos de control.',
    wiring: 'Alimentar L/N de 230 V AC en la entrada de la fuente y tomar +24 V desde el borne +V hacia el inicio de la línea de mando DC.',
    source: ''
  },
  src_neg: {
    img: 'img/real/src_dc.jpg',
    title: 'Referencia 0 V DC (−) de fuente DIN',
    desc: 'Borne negativo / masa (0 V DC, −V) de la fuente de alimentación de carril DIN utilizado como retorno en automatismos de 24 V.',
    wiring: 'Unir los bornes A2 y X2 de las cargas de 24 V DC en paralelo al borne común −V (0 V) de la fuente.',
    source: ''
  },
  breaker1: {
    img: 'img/real/breaker1.jpg',
    title: 'Interruptor magnetotérmico unipolar (1P)',
    desc: 'Disyuntor automático modular para carril DIN (bornes 1-2). Protege el circuito de mando frente a sobrecargas (disparo térmico) y cortocircuitos (disparo magnético).',
    wiring: 'Entrada de fase por el borne superior (1) y salida protegida por el borne inferior (2) en serie hacia el contacto térmico 95 o pulsador de paro.',
    source: 'https://commons.wikimedia.org/wiki/File:Micro_Circuit_Breaker.jpg'
  },
  breaker3: {
    img: 'img/real/breaker3.jpg',
    title: 'Interruptor magnetotérmico tripolar (3P)',
    desc: 'Disyuntor trifásico de tres polos acoplados mecánicamente (bornes 1-3-5 entrada / 2-4-6 salida) para corte y protección de líneas de potencia de motores.',
    wiring: 'Entrada L1-L2-L3 en bornes superiores 1-3-5; salida por bornes inferiores 2-4-6 hacia la entrada 1-3-5 del contactor principal.',
    source: ''
  },
  fuse: {
    img: 'img/real/fuse.jpg',
    title: 'Portafusible seccionador para carril DIN',
    desc: 'Base portafusible modular abatible para cartucho cilíndrico; protege contra cortocircuitos abriendo físicamente el hilo fusible al superarse la corriente nominal.',
    wiring: 'Conectar la fase de entrada en el borne superior (1) y salir por el inferior (2) hacia el circuito de mando.',
    source: ''
  },
  fuse3: {
    img: 'img/real/fuse3.jpg',
    title: 'Fusibles industriales de potencia (NH)',
    desc: 'Cartuchos fusibles de alta capacidad de ruptura (tipo NH / cuchilla) empleados en la protección tripolar de circuitos de potencia.',
    wiring: 'Acometida L1-L2-L3 en las bases superiores (1-3-5) y salida protegida inferior (2-4-6) hacia los contactores de fuerza.',
    source: ''
  },
  thermal3: {
    img: 'img/real/thermal3.jpg',
    title: 'Relé térmico de sobrecarga tripolar',
    desc: 'Relé bimetálico acoplable bajo contactor (bornes principales 1-3-5 / 2-4-6) con selector de amperaje, botón de disparo/prueba y rearme manual o automático.',
    wiring: 'Acoplar pines 1-3-5 a la salida 2-4-6 del contactor; motor en 2-4-6; mando en serie por 95-96 (NC) y piloto de falla en 97-98 (NA).',
    source: ''
  },
  th_nc: {
    img: 'img/real/thermal3.jpg',
    title: 'Contacto auxiliar térmico NC (95-96)',
    desc: 'Bornes 95-96 integrados en el relé térmico. Permanecen cerrados en servicio normal y se abren al dispararse el relé para cortar la bobina del contactor.',
    wiring: 'Cablear en serie justo después del magnetotérmico de mando: entra fase al borne 95 y sale del borne 96 hacia el pulsador de paro (S1/S0).',
    source: ''
  },
  th_no: {
    img: 'img/real/thermal3.jpg',
    title: 'Contacto auxiliar térmico NA (97-98)',
    desc: 'Bornes 97-98 integrados en el relé térmico. Se cierran únicamente cuando hay disparo por sobrecarga para activar una lámpara o alarma de avería.',
    wiring: 'Alimentar el borne 97 antes del contacto 95 y llevar la salida del borne 98 al borne X1 del piloto de avería (H2).',
    source: ''
  },
  pb_no: {
    img: 'img/real/pb_no.jpg',
    title: 'Pulsador NA de marcha (22 mm)',
    desc: 'Pulsador rasante verde para puerta de cuadro eléctrico con bloque de contacto normalmente abierto (13-14); retorna por muelle al soltarlo.',
    wiring: 'Entra fase desde el paro (12) al borne 13; el borne 14 alimenta A1 de la bobina y se puentea en paralelo con el contacto 13-14 de KM1.',
    source: ''
  },
  pb_nc: {
    img: 'img/real/pb_nc.jpg',
    title: 'Pulsador NC de paro (botonera Start/Stop)',
    desc: 'Pulsador rojo de paro con bloque normalmente cerrado (11-12) montado en botonera industrial; interrumpe el circuito mientras se mantiene pulsado.',
    wiring: 'Conectar siempre en serie al inicio de la rama de marcha: entra por borne 11 y sale por borne 12 hacia el pulsador de marcha (13).',
    source: ''
  },
  sw_no: {
    img: 'img/real/selector.jpg',
    title: 'Selector / interruptor rotativo NA',
    desc: 'Conmutador rotativo de tablero con posición fija (enclavado) y cámara de contacto NA (13-14) para activar modos de funcionamiento.',
    wiring: 'Cablear entrada de mando al borne 13 y salida controlada por el borne 14 hacia la bobina o etapa siguiente.',
    source: ''
  },
  sw_nc: {
    img: 'img/real/selector.jpg',
    title: 'Selector / interruptor rotativo NC',
    desc: 'Interruptor rotativo con enclavamiento mecánico y contacto NC (11-12) que permanece cerrado en reposo y abre al girar la maneta.',
    wiring: 'Cablear en serie (11 entrada, 12 salida) para habilitar o inhibir la alimentación de una rama de mando.',
    source: ''
  },
  estop: {
    img: 'img/real/estop.jpg',
    title: 'Pulsador seta de emergencia',
    desc: 'Pulsador tipo hongo rojo sobre fondo amarillo con enclavamiento mecánico y contacto NC (11-12) de apertura positiva; requiere giro o tracción para rearmar.',
    wiring: 'Insertar en serie al principio del circuito de mando (bornes 11-12) para desenergizar todas las bobinas al presionarse.',
    source: ''
  },
  ls_no: {
    img: 'img/real/limit.jpg',
    title: 'Final de carrera con contacto NA (13-14)',
    desc: 'Interruptor de posición electromecánico con palanca o roldana; cierra su contacto (13-14) cuando la pieza mecánica acciona el actuador.',
    wiring: 'Llevar fase de mando por manguera hacia el borne 13 del bloque interno y retornar por el borne 14 al cuadro eléctrico.',
    source: ''
  },
  ls_nc: {
    img: 'img/real/limit.jpg',
    title: 'Final de carrera con contacto NC (11-12)',
    desc: 'Interruptor de posición industrial cuyo contacto NC (11-12) se abre al alcanzar el tope mecánico de recorrido.',
    wiring: 'Conectar en serie (11-12) con la bobina del contactor correspondiente para detener el movimiento al llegar al límite.',
    source: ''
  },
  coil: {
    img: 'img/real/contactor.jpg',
    title: 'Contactor electromagnético (bobina A1-A2)',
    desc: 'Contactor modular de carril DIN: al alimentar los bornes A1 y A2 se imanta el núcleo y arrastra mecánicamente los contactos principales y auxiliares.',
    wiring: 'Alimentación trifásica arriba (1/L1, 3/L2, 5/L3), salida al térmico/motor abajo (2/T1, 4/T2, 6/T3); bobina en A1 (fase de mando) y A2 (neutro).',
    source: ''
  },
  c_pow: {
    img: 'img/real/contactor.jpg',
    title: 'Contactos de potencia 3P del contactor',
    desc: 'Tres polos principales de potencia (1-2, 3-4, 5-6) preparados para soportar altas corrientes de arranque y conmutación de motores trifásicos.',
    wiring: 'Conectar L1-L2-L3 en los bornes superiores 1-3-5 y salir por los inferiores 2-4-6 hacia el relé térmico o motor.',
    source: ''
  },
  c_no: {
    img: 'img/real/c_aux.jpg',
    title: 'Bloque de contactos auxiliares NA (13-14)',
    desc: 'Cámara auxiliar acoplable frontal o lateralmente al contactor; el contacto 13-14 cierra al activarse la bobina (usado para autorretención).',
    wiring: 'Conectar en paralelo con el pulsador de marcha: puente de 13 a 13 del pulsador y de 14 a 14 del pulsador / A1 de bobina.',
    source: ''
  },
  c_nc: {
    img: 'img/real/c_aux.jpg',
    title: 'Bloque de contactos auxiliares NC (21-22)',
    desc: 'Cámara auxiliar del contactor cuyo contacto 21-22 abre al energizarse la bobina (usado para enclavamiento eléctrico entre dos contactores).',
    wiring: 'Intercalar los bornes 21-22 del contactor contrario en serie antes de la bobina A1 para evitar activación simultánea.',
    source: ''
  },
  timer_on: {
    img: 'img/real/timer.jpg',
    title: 'Relé temporizador a la conexión (TON)',
    desc: 'Temporizador electrónico modular en carril DIN con dial de ajuste de tiempo; inicia la cuenta al recibir tensión en A1-A2 y conmuta tras cumplirse.',
    wiring: 'Conectar A1 en paralelo con la bobina de línea (KM1) y A2 al neutro; utilizar los contactos 55-56 (NC) y 67-68 (NA) para conmutar.',
    source: ''
  },
  timer_off: {
    img: 'img/real/timer.jpg',
    title: 'Relé temporizador a la desconexión (TOF)',
    desc: 'Temporizador modular en carril DIN que conmuta al instante al alimentar A1-A2 y mantiene sus contactos activos durante el tiempo ajustado tras cortar la alimentación.',
    wiring: 'Alimentar la bobina en A1-A2 desde la señal de control y cablear la carga retardada a través de sus contactos temporizados.',
    source: ''
  },
  ct_no: {
    img: 'img/real/timer.jpg',
    title: 'Contacto temporizado NA (67-68)',
    desc: 'Bornes de salida 67-68 del relé temporizador; cierran una vez transcurrido el retardo programado.',
    wiring: 'Entrar fase de mando por borne 67 y salir por borne 68 hacia el enclavamiento/bobina que entra tras el retardo (ej. KM2 en triángulo).',
    source: ''
  },
  ct_nc: {
    img: 'img/real/timer.jpg',
    title: 'Contacto temporizado NC (55-56)',
    desc: 'Bornes de salida 55-56 del relé temporizador; abren al cumplirse el tiempo ajustado (típico en el paso estrella a triángulo).',
    wiring: 'Cablear en serie (55 entrada, 56 salida) hacia la bobina que debe desconectarse al vencer el tiempo (ej. KM3 en estrella).',
    source: ''
  },
  lamp: {
    img: 'img/real/lamp.jpg',
    title: 'Piloto luminoso de señalización (X1-X2)',
    desc: 'Indicador luminoso de panel con bornes X1-X2 para señalar marcha, paro o falla térmica mediante código de color.',
    wiring: 'Conectar X1 en paralelo con la bobina o salida del contacto indicador y X2 al neutro común (N).',
    source: ''
  },
  buzzer: {
    img: 'img/real/buzzer.jpg',
    title: 'Zumbador / avisador acústico',
    desc: 'Transductor piezoeléctrico o electromecánico de cuadro eléctrico que emite señal sonora continua o intermitente ante alarmas.',
    wiring: 'Conectar el borne positivo/fase en paralelo con la señal de alarma (ej. 98 del relé térmico) y el otro borne al neutro o 0 V.',
    source: ''
  },
  valve: {
    img: 'img/real/valve.jpg',
    title: 'Electroválvula industrial (solenoide)',
    desc: 'Cuerpo de válvula de latón/acero accionado por bobina solenoide superior; al energizarse abre o conmuta el paso de fluido.',
    wiring: 'Llevar fase conmutada desde contacto NA o relé al borne 1 (A1) del conector DIN y retorno de neutro/0 V al borne 2 (A2).',
    source: ''
  },
  motor1: {
    img: 'img/real/motor1.jpg',
    title: 'Motor eléctrico monofásico con condensador',
    desc: 'Motor de inducción monofásico (230 V AC) con carcasa ventilada y condensador permanente o de arranque para generar el par inicial.',
    wiring: 'Conectar fase y neutro protegidos directamente a los dos bornes de alimentación de la caja de conexiones del motor.',
    source: ''
  },
  motor3: {
    img: 'img/real/motor3.jpg',
    title: 'Motor asíncrono trifásico de inducción',
    desc: 'Motor trifásico con rotor en jaula de ardilla, aletas de refrigeración y caja de bornes superior (U, V, W); invierte su giro intercambiando dos fases.',
    wiring: 'Llevar L1-L2-L3 desde los bornes inferiores 2-4-6 del relé térmico F1 hasta U, V, W de la caja de bornes del motor.',
    source: ''
  },
  motor6: {
    img: 'img/real/motor6.jpg',
    title: 'Motor trifásico de 6 bornes (Estrella / Triángulo)',
    desc: 'Motor trifásico con caja de bornes accesible (U1-V1-W1 y W2-U2-V2) sin puentes fijos para conmutar externamente el arranque en Estrella (Y) y Triángulo (Δ).',
    wiring: 'Sin puentes fijos: conectar U1-V1-W1 a la salida de línea (KM1/F1) y W2-U2-V2 hacia KM2 (triángulo) y KM3 (puente estrella).',
    source: 'https://commons.wikimedia.org/wiki/File:TMW_50906_Schnittmodell_einer_Drehstrommaschine_(Asynchronmaschine).jpg'
  }
};
