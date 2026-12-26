// Las 9 pistas: 3 fáciles, 3 medias y 3 difíciles (en cada nivel, de menos a más curvas).
// type 'spline': curva suave guiada por los puntos (no pasa exactamente por ellos).
// type 'poly': polígono con esquinas redondeadas (radius), ideal para circuitos urbanos.
// width = ancho del asfalto, shoulder = banquina hasta el muro.
// landmarks = monumentos argentinos que se dibujan al costado de la pista.
// grip = agarre del piso (1 normal, menos de 1 resbala: es hielo, y ahí no llueve).

export const TRACKS = [
  {
    id: 'parque', name: 'Bosques de Palermo', level: 'facil', laps: 4, theme: 'parque',
    desc: 'Curvas amplias al lado del Planetario. Ideal para soltar la mano.',
    type: 'spline', width: 250, shoulder: 55, landmarks: ['planetario'],
    points: [
      [600, 500], [1400, 420], [2200, 450], [2800, 600], [3000, 1000], [2850, 1450],
      [2300, 1650], [1700, 1500], [1200, 1700], [700, 1750], [400, 1400], [380, 900],
    ],
  },
  {
    id: 'costanera', name: 'Costanera Norte', level: 'facil', laps: 4, theme: 'costanera',
    desc: 'Pegadito al río, a la sombra del Monumental.',
    type: 'spline', width: 240, shoulder: 55, extraBottom: 520, landmarks: ['monumental'],
    points: [
      [500, 700], [1000, 450], [1800, 400], [2600, 450], [3100, 700], [3200, 1100],
      [2900, 1450], [2300, 1500], [1900, 1300], [1500, 1500], [900, 1550], [500, 1300],
    ],
  },
  {
    id: 'rosario', name: 'Rosario', level: 'facil', laps: 4, theme: 'rosario',
    desc: 'Eses junto al Paraná, con el Monumento a la Bandera de fondo.',
    type: 'spline', width: 235, shoulder: 55, extraRight: 600, landmarks: ['bandera'],
    points: [
      [700, 500], [1500, 420], [2200, 600], [2500, 1000], [2200, 1400], [2500, 1800], [2350, 2250],
      [1600, 2380], [1100, 2330], [900, 2050], [1080, 1750], [950, 1450], [650, 1250], [480, 950],
    ],
  },
  {
    id: 'ruta40', name: 'Purmamarca', level: 'medio', laps: 3, theme: 'ruta40',
    desc: 'Ripio y cardones al pie del Cerro de los Siete Colores.',
    type: 'spline', width: 220, shoulder: 50, landmarks: ['sietecolores'],
    points: [
      [500, 500], [1300, 400], [1900, 600], [2300, 400], [2900, 500], [3130, 650], [3180, 920],
      [2850, 1160], [2250, 1080], [1850, 1120], [1650, 1400], [1850, 1680], [2250, 1730],
      [2750, 1800], [3020, 1980], [3040, 2280], [2700, 2450], [1500, 2380], [800, 2250],
      [450, 1750], [650, 1250], [400, 900],
    ],
  },
  {
    id: 'laboca', name: 'La Boca', level: 'medio', laps: 3, theme: 'laboca',
    desc: 'Adoquines y conventillos de chapa, con la Bombonera de testigo.',
    type: 'poly', width: 210, shoulder: 50, radius: 230, landmarks: ['bombonera'],
    points: [
      [400, 400], [1800, 400], [1800, 900], [2600, 900], [2600, 400], [3300, 400],
      [3300, 1700], [2300, 1700], [2300, 2300], [1200, 2300], [1200, 1500], [400, 1500],
    ],
  },
  {
    id: 'microcentro', name: 'Microcentro', level: 'medio', laps: 2, theme: 'centro',
    desc: 'Del Obelisco al Cabildo, esquina por esquina. Veinte curvas por vuelta.',
    type: 'poly', width: 200, shoulder: 50, radius: 210, landmarks: ['obelisco', 'cabildo'],
    points: [
      [400, 400], [2200, 400], [2200, 900], [2800, 900], [2800, 400], [3500, 400], [3500, 1300],
      [2900, 1300], [2900, 1900], [3500, 1900], [3500, 2500], [1900, 2500], [1900, 1800],
      [1300, 1800], [1300, 2500], [400, 2500], [400, 1500], [900, 1500], [900, 1000], [400, 1000],
    ],
  },
  {
    id: 'cumbres', name: 'Altas Cumbres', level: 'dificil', laps: 3, theme: 'cumbres',
    desc: 'Camino de montaña angosto, con cornisas y horquillas.',
    type: 'spline', width: 190, shoulder: 45, landmarks: [],
    points: [
      [500, 600], [1100, 400], [1700, 600], [2100, 400], [2650, 420], [3080, 560], [3200, 860],
      [2880, 1090], [2300, 960], [1950, 1000], [1780, 1260], [1950, 1530], [2350, 1560],
      [2900, 1540], [3250, 1900], [2850, 2320], [2200, 2150], [1700, 2420], [1250, 2420],
      [1060, 2210], [1150, 1900], [900, 1580], [560, 1650], [340, 1500], [300, 1200],
    ],
  },
  {
    id: 'glaciar', name: 'Perito Moreno', level: 'dificil', laps: 3, theme: 'glaciar',
    desc: 'Ruta congelada frente al glaciar. El auto patina: ojo con las horquillas.',
    type: 'spline', width: 190, shoulder: 45, extraBottom: 560, grip: 0.72, landmarks: [],
    points: [
      [500, 500], [1100, 430], [1500, 680], [1900, 450], [2550, 480], [3080, 620], [3200, 950],
      [2900, 1220], [2450, 1180], [2120, 1060], [1880, 1250], [1950, 1560], [2350, 1640],
      [2800, 1620], [3200, 1850], [3180, 2250], [2750, 2400], [2250, 2250], [1800, 2420],
      [1250, 2400], [1000, 2150], [1200, 1850], [1050, 1550], [650, 1580], [380, 1400], [330, 950],
    ],
  },
  {
    id: 'conurbano', name: 'Conurbano', level: 'dificil', laps: 3, theme: 'conurbano',
    desc: 'Galpones, contenedores y dieciséis esquinas. Acá no se afloja.',
    type: 'poly', width: 185, shoulder: 45, radius: 200, landmarks: [],
    points: [
      [400, 400], [1400, 400], [1400, 1000], [2000, 1000], [2000, 400], [3000, 400],
      [3000, 1300], [2500, 1300], [2500, 1800], [3100, 1800], [3100, 2400], [1700, 2400],
      [1700, 1700], [1100, 1700], [1100, 2300], [400, 2300],
    ],
  },
];

// Ambientación de cada pista: colores de cordones y muros, banderas que flamean al costado,
// carteles con nombres del lugar y una pintada en el asfalto.
const CELESTE = '#74acdf', BLANCO = '#ffffff';
const DECO = {
  parque: {
    curbs: [BLANCO, CELESTE], wall: [CELESTE, BLANCO], flags: ['arg'], painted: 'PALERMO',
    fans: [CELESTE, BLANCO, '#f6b40e'],
    banners: [
      { text: 'BOSQUES DE PALERMO', bg: '#2e7d32', fg: BLANCO },
      { text: 'PLANETARIO', bg: '#1d3557', fg: BLANCO },
      { text: 'BUENOS AIRES', bg: CELESTE, fg: BLANCO },
    ],
  },
  costanera: {
    curbs: [BLANCO, '#d4202c'], wall: ['#d4202c', BLANCO], flags: ['river', 'arg'], painted: 'NÚÑEZ',
    fans: ['#d4202c', BLANCO],
    banners: [
      { text: 'EL MONUMENTAL', bg: BLANCO, fg: '#d4202c', band: '#d4202c' },
      { text: 'NÚÑEZ', bg: '#d4202c', fg: BLANCO },
      { text: 'COSTANERA NORTE', bg: BLANCO, fg: '#222222' },
    ],
  },
  rosario: {
    curbs: [BLANCO, CELESTE], wall: [CELESTE, BLANCO], flags: ['arg', 'central', 'arg', 'newells'], painted: 'ROSARIO',
    fans: [CELESTE, BLANCO, '#0d3b8c', '#f2c230', '#d0101b', '#151515'],
    banners: [
      { text: 'CUNA DE LA BANDERA', bg: CELESTE, fg: BLANCO, band: BLANCO },
      { text: 'ROSARIO', bg: BLANCO, fg: '#3a7fc0' },
      { text: 'RÍO PARANÁ', bg: '#8c7250', fg: BLANCO },
    ],
  },
  ruta40: {
    curbs: ['#b5452f', '#d69a3c', '#e0b97a', '#d78b8b', '#6f8f5a', '#8a5a8c', '#e8dccb'],
    flags: ['arg', 'colores'], painted: 'PURMAMARCA',
    fans: ['#b5452f', '#d69a3c', '#6f8f5a', '#8a5a8c', CELESTE],
    banners: [
      { text: 'QUEBRADA DE HUMAHUACA', bg: '#b5452f', fg: BLANCO },
      { text: 'PURMAMARCA', bg: '#d69a3c', fg: '#2b1a10' },
      { text: 'JUJUY', bg: '#6f8f5a', fg: BLANCO },
    ],
  },
  laboca: {
    curbs: ['#0a3d91', '#f2c230'], wall: ['#0a3d91', '#f2c230'], flags: ['boca', 'arg', 'boca'], painted: 'LA BOCA',
    fans: ['#0a3d91', '#f2c230'],
    banners: [
      { text: 'LA BOMBONERA', bg: '#0a3d91', fg: '#f2c230', band: '#f2c230' },
      { text: 'CAMINITO', bg: '#f2c230', fg: '#0a3d91' },
      { text: 'LA BOCA', bg: '#0a3d91', fg: BLANCO },
    ],
  },
  microcentro: {
    curbs: [BLANCO, CELESTE], wall: [CELESTE, BLANCO], flags: ['arg'], painted: '9 DE JULIO',
    fans: [CELESTE, BLANCO, '#f6b40e'],
    banners: [
      { text: 'AV. 9 DE JULIO', bg: '#1f3b63', fg: BLANCO },
      { text: 'OBELISCO', bg: CELESTE, fg: BLANCO },
      { text: 'PLAZA DE MAYO', bg: BLANCO, fg: '#1f3b63' },
      { text: 'CALLE CORRIENTES', bg: '#1f3b63', fg: '#f2c230' },
    ],
  },
  cumbres: {
    curbs: ['#f2f2f2', '#c0392b'], flags: ['arg'], painted: 'CÓRDOBA',
    fans: [CELESTE, BLANCO],
    banners: [
      { text: 'CAMINO DE LAS ALTAS CUMBRES', bg: '#2f4f2f', fg: BLANCO },
      { text: 'CÓRDOBA', bg: CELESTE, fg: BLANCO },
    ],
  },
  glaciar: {
    curbs: [BLANCO, CELESTE], flags: ['arg'], painted: 'SANTA CRUZ',
    fans: [CELESTE, BLANCO],
    banners: [
      { text: 'PERITO MORENO', bg: '#1f6f8b', fg: BLANCO },
      { text: 'EL CALAFATE', bg: BLANCO, fg: '#1f6f8b' },
      { text: 'LOS GLACIARES', bg: '#2f4f2f', fg: BLANCO },
    ],
  },
  conurbano: {
    curbs: ['#1a1a1a', '#f2c230'], wall: ['#7cc0e8', '#c8102e'], flags: ['racing', 'independiente', 'arg'], painted: 'AVELLANEDA',
    fans: ['#7cc0e8', BLANCO, '#c8102e'],
    banners: [
      { text: 'AVELLANEDA', bg: '#7cc0e8', fg: BLANCO },
      { text: 'EL CONURBANO', bg: '#c8102e', fg: BLANCO },
      { text: 'GRAN BUENOS AIRES', bg: '#222222', fg: '#f2c230' },
    ],
  },
};
// Homenajes a los fierreros argentinos, en un cartel de cada pista.
const HOMENAJES = {
  parque: { text: 'CURVA JUAN MANUEL FANGIO', bg: '#111111', fg: '#f6b40e' },
  costanera: { text: '¡VAMOS COLAPINTO!', bg: CELESTE, fg: BLANCO, band: BLANCO },
  rosario: { text: 'LOLE REUTEMANN · SANTA FE', bg: '#c8102e', fg: BLANCO },
  ruta40: { text: 'FANGIO · 5 VECES CAMPEÓN DEL MUNDO', bg: '#111111', fg: '#f6b40e' },
  laboca: { text: 'COCHO LÓPEZ', bg: BLANCO, fg: '#0a3d91', band: '#f2c230' },
  microcentro: { text: '¡VAMOS FRANCO!', bg: CELESTE, fg: BLANCO, band: BLANCO },
  cumbres: { text: 'PECHITO LÓPEZ · TRICAMPEÓN MUNDIAL', bg: '#1f3b63', fg: BLANCO },
  glaciar: { text: 'LOLE · EL CAMPEÓN SIN CORONA', bg: '#c8102e', fg: BLANCO },
  conurbano: { text: 'EL FLACO TRAVERSO', bg: '#1f3b63', fg: '#f2c230' },
};
for (const t of TRACKS) {
  t.deco = DECO[t.id];
  t.deco.banners.splice(1, 0, HOMENAJES[t.id]);
}

export const TRACKS_BY_ID = Object.fromEntries(TRACKS.map((t) => [t.id, t]));
// ¿Puede llover en esa pista?
export const canRain = (id) => !!TRACKS_BY_ID[id] && !TRACKS_BY_ID[id].grip;
