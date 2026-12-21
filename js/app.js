/* PrepCoach — app de planificación para preparadores de culturismo.
   Vanilla JS, sin build. Estado persistido en IndexedDB (con respaldo en localStorage). */
(() => {
  'use strict';

  // =====================================================================
  // Utilidades
  // =====================================================================
  const $ = (s, r = document) => r.querySelector(s);
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sum = (arr) => arr.reduce((a, b) => a + (b || 0), 0);
  const mean = (arr) => (arr.length ? sum(arr) / arr.length : null);

  const nfCache = {};
  function fmt(n, d = 0) {
    if (n == null || !isFinite(n)) return '—';
    const k = d;
    nfCache[k] = nfCache[k] || new Intl.NumberFormat('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
    return nfCache[k].format(n);
  }
  const fmtS = (n, d = 2) => (n == null || !isFinite(n) ? '—' : (n > 0 ? '+' : '') + fmt(n, d));

  // Lee números escritos con coma o punto, tolerando texto alrededor ("19 años", "%21,5").
  function num(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const s = String(v).replace(/\s/g, '');
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, ''));
    const m = s.match(/-?\d+(?:[.,]\d+)?/);
    return m ? parseFloat(m[0].replace(',', '.')) : null;
  }
  const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

  // Fechas (ISO local YYYY-MM-DD)
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
  const todayISO = () => iso(new Date());
  const fmtDate = (s, short = false) => { const d = parseISO(s); if (!d) return '—'; return short ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}` : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const WEEK = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const dayName = (s) => DAYS[parseISO(s).getDay()];
  const mondayOf = (s) => { const d = parseISO(s); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return iso(d); };
  const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  function ageFrom(birth) {
    const b = parseISO(birth); if (!b) return null;
    const t = new Date(); let a = t.getFullYear() - b.getFullYear();
    if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a--;
    return a;
  }
  const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  // Íconos (trazos estilo Feather)
  const P = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    clip: '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>',
    calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    menu: '<path d="M3 11h18M5 11a7 7 0 0 1 14 0M4 15h16l-1 4H5z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    down: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    up: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    arrowUp: '<path d="m18 15-6-6-6 6"/>',
    arrowDown: '<path d="m6 9 6 6 6-6"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.9 17.9A10.1 10.1 0 0 1 12 20c-7 0-11-8-11-8a18.4 18.4 0 0 1 5.1-5.9M9.9 4.2A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2M1 1l22 22"/>',
    arrowR: '<path d="M5 12h14M13 5l7 7-7 7"/>',
    swap: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
    coffee: '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v2M10 2v2M14 2v2"/>',
    utensils: '<path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3Zm0 0v7"/>',
    cup: '<path d="M4 8h13v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6Z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H16.5M8 2c0 1.5 1.5 1.5 1.5 3M12.5 2c0 1.5 1.5 1.5 1.5 3"/>',
    apple: '<path d="M12 7c-1.6-1.1-4.2-1.3-5.8.4C4.4 9.3 4.5 12.8 6 15.8 7.2 18.3 9 21 10.6 21c.8 0 1-.5 1.4-.5s.6.5 1.4.5c1.6 0 3.4-2.7 4.6-5.2 1.5-3 1.6-6.5-.2-8.4C16.2 5.7 13.6 5.9 12 7Z"/><path d="M12 7c0-2 1-3.6 3-4.2"/>',
    dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M6.5 12h11M3.5 9v6M20.5 9v6"/>',
    tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    store: '<path d="M3 9 4.5 4h15L21 9M4 9v11h16V9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9.5 20v-5h5v5"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 11.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L22 7H6"/>',
    sidebar: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    chevL: '<path d="m15 18-6-6 6-6"/>',
    chevR: '<path d="m9 18 6-6-6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    send: '<path d="M15 3h6v6M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    paste: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M12 10v7M9 14l3 3 3-3"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M16 14.2a5.5 5.5 0 0 1 5.5 5.8"/>',
    cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    go: '<path d="M7 17 17 7M8 7h9v9"/>',
    flame: '<path d="M12 2.5c.8 3.2 5 5.4 5 10a5 5 0 0 1-10 0c0-2.3 1.1-3.8 2.4-4.9.3 1.6 1.1 2.6 2.4 3C11.4 8.2 11 5.3 12 2.5z"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    bars: '<path d="M6 20V11M12 20V4M18 20v-6"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    ruler: '<path d="M3.5 16.5 16.5 3.5l4 4-13 13z"/><path d="m7.5 12.5 2 2M10.5 9.5l2 2M13.5 6.5l2 2"/>',
    scale: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8.2 10a5 5 0 0 1 7.6 0L13 12.4"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    leaf: '<path d="M6 18C4 10 9 4 20 4c0 11-6 16-14 14Z"/><path d="M4 20c3-5 7-9 12-12"/>',
  };
  // Encabezado de recuadro: el ícono va en un cuadrito, antes del título.
  const chIc = (n) => `<span class="ch-ic" aria-hidden="true">${ic(n, 16)}</span>`;
  const ic = (n, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;

  // =====================================================================
  // Modelo de datos
  // =====================================================================
  // Peak week · backloading (antes «Peak week»): se configura por día (s.pwDia = { n.º de día: { name, liq, na, k, pasos, entreno,
  // coment } }), con los requerimientos de cada día en s.reqs['pwd<n>'] (como los tipos de día del Menú diario, así sirven
  // stageTargets y el modo g/kg; además, un rango de carbohidratos opcional: cmin/cmax o ckmin/ckmax). Ver stagePeakBlock.
  // Hasta diciembre de 2026 tenía tipos de día propios (s.pwDays) asignados a cada día (s.pwSeq, s.pwNote): migración pwPorDia.
  const PEAK_TYPE = 'Peak week · backloading', PEAK_OLD = 'Peak week';
  const isPeak = (s) => !!s && s.tipo === PEAK_TYPE;
  const pwDaysOf = (s) => (s && Array.isArray(s.pwDays) ? s.pwDays : []);
  const ETAPAS = ['Pérdida de grasa', 'Mini cut', 'Descanso de la dieta', 'Mantenimiento', 'Ganancia de masa muscular', 'Recomposición', 'Preparación competencia', PEAK_TYPE, 'Post competencia', 'Recuperación post competencia', 'Reverse diet'];
  // Etapas con el formulario completo; las demás quedan «por configurar» (solo objetivo y fechas).
  const pctTxt = (v) => String(+Math.abs(+v).toFixed(2)).replace('.', ','); // 1 → «1», 0.75 → «0,75»
  // Todas las etapas con objetivo tienen el formulario completo. El % semanal se lee según el objetivo:
  // de pérdida (LOSS_TYPES), de aumento (GAIN_TYPES) o, en el resto, como cambio con signo (− pérdida, 0 mantener, + aumento).
  const LOSS_TYPES = ['Pérdida de grasa', 'Mini cut', 'Preparación competencia'];
  // Objetivos cuyo % semanal es de aumento de peso (el resto, de pérdida).
  const GAIN_TYPES = ['Ganancia de masa muscular', 'Volumen', 'Reverse diet'];
  // Ganancia de masa muscular: el ritmo se elige por nivel de entrenamiento y se mide al mes (ver gainRange).
  const MUSCLE_GAIN = ['Ganancia de masa muscular', 'Volumen'];
  // Recuperación post competencia: meta de aumento total en la etapa (ver recRange).
  const REC_TYPE = 'Recuperación post competencia';
  // Descanso de la dieta: calorías de mantenimiento por 1–2 semanas dentro de una pérdida. Meta: mantener el peso (0 % ± la
  // tolerancia) si no se escribe otra; la semana 1 es de ajuste (ver adjWeek).
  const DIET_BREAK = 'Descanso de la dieta';
  const DAY_COLORS = ['#d8b15f', '#5ea8ff', '#4cc38a', '#b58cff', '#ef7a6f', '#f0a33a', '#3fc6c6'];
  // Tonos con que se ven en la pantalla (durazno, azul, verde, lila, magenta, celeste, gris). El color guardado no cambia.
  const DAY_TONES = ['#e9a262', '#3d7fe6', '#3fae7a', '#9a86e8', '#e2638f', '#8fb8ee', '#9b9ba3'];
  const dcol = (c) => { const i = DAY_COLORS.indexOf(String(c || '').toLowerCase()); return i >= 0 ? DAY_TONES[i] : c; };

  const Q_REC = ['Desayuno', 'Colación', 'Almuerzo', 'Colación', 'Cena', 'Otra comida', 'Otra comida'];
  const Q_FREC_L = ['Pan (cualquier tipo)', 'Cereales de desayuno (avena, hojuelas, etc.)', 'Vegetales', 'Arroz', 'Pastas', 'Papa', 'Frutas', 'Embutidos, cecinas', 'Atún (fresco, en lata)', 'Jurel en lata', 'Pescado fresco', 'Bebidas energéticas'];
  const Q_FREC_R = ['Frutos secos', 'Snacks dulces o salados (barritas de cereal, galletas)', 'Carne de vacuno', 'Carne de pollo', 'Carne de cerdo', 'Bebidas (normal, cero calorías)', 'Legumbres', 'Bebidas vegetales', 'Palta', 'Lácteos'];
  const Q_TEND = [
    ['pesar', '¿Prefieres pesar la comida o trabajar con porciones?'],
    ['variedad', '¿Prefieres comer siempre lo mismo o agregar algo de variedad al plan?'],
    ['protein', '¿Puedes permitirte comprar productos protein como yogurt, leche, barritas de proteínas?'],
    ['fuera', '¿Cuántas veces a la semana comes fuera de casa? ¿Qué comes?'],
    ['batidos', '¿Consumes batidos de proteína? (frecuencia, horario)'],
    ['noGusta', 'Alimentos que no te gustan o que preferirías evitar'],
    ['alergias', 'Alergias / Intolerancias'],
    ['cafeina', '¿Cuánta cafeína consumes al día? (café, bebidas energéticas, pre entrenos)'],
  ];
  const Q_PERI = [
    ['ayunas', '¿Entrenas en ayunas?'],
    ['antes', '¿Qué sueles comer antes del entrenamiento y con cuánta anticipación?'],
    ['durante', '¿Consumes algo durante la sesión? (agua, isotónica, geles, comida)'],
    ['despues', '¿Qué comes inmediatamente después del ejercicio?'],
  ];
  const Q_WEEK_ROWS = [
    ['tipo', 'Tipo de entrenamiento'],
    ['duracion', 'Duración'],
    ['rpe', 'Intensidad percibida (RPE 1-10, siendo 10 muy exigente y 1 muy poco exigente)'],
    ['cardio', '¿Cardio después de entrenar? Indica tipo y duración (si corresponde)'],
    ['deporte', '¿Tienes algún deporte o actividad física fuera del gimnasio?'],
  ];

  const FACTORS = [
    [1.2, 'Sedentario o actividad mínima. Trabajo de escritorio y no hace ejercicio.'],
    [1.375, '1-3 entrenamientos semanales. Trabajo de escritorio y algo de ejercicio regular, o trabajo ligeramente activo (de pie la mayor parte del día).'],
    [1.55, '3-5 entrenamientos semanales. Trabajo sedentario y entrenamiento fuerte, o de pie todo el día y entrenamiento moderado.'],
    [1.725, '6-7 entrenamientos semanales. Entrenamientos duros la mayoría de los días y trabajo de pie, o personas bastante activas.'],
    [1.9, 'Atletas de alto rendimiento. Ejercicio 2 veces al día, entrenamiento duro y trabajo intenso.'],
  ];

  function newQ(nombre = '') {
    return {
      fechaInicio: todayISO(), nombre, edad: '', sexo: '', altura: '', peso: '', grasa: '', masaMuscular: '', ocupacion: '', sueno: '', estres: '',
      motivo: [], motivoDetalle: '', pesoCambio: '', pesoCambioDetalle: '',
      suplementos: [{ cual: '', dia: '', horario: '', cantidad: '', marca: '' }],
      pasos: '', nivel: '', semana: {}, diasEntreno: [], // diasEntreno: días que entrena (0 = lunes … 6 = domingo); los demás son de descanso
      peri: {}, rec: Q_REC.map((c) => ({ comida: c, horario: '', ej1: '', ej2: '' })),
      tend: {}, frec: {},
    };
  }
  // Textos iniciales de los dos recuadros editables de «Distribución de comidas» (se guardan por atleta en distNotes).
  const DIST_NOTES = {
    org: 'Puedes cambiar el momento de una preparación (por ejemplo, trasladar el sándwich del desayuno a la colación pre entreno). La colación pre entreno: 1 hora antes si es la colación indicada; 2 horas antes si trasladas ahí la preparación del desayuno.',
    tip: 'Concentra carbohidratos en el peri-entrenamiento (pre y post) y reparte la proteína de forma homogénea (≈0,4 g/kg por comida).',
  };
  // Pestaña «Planificación»: objetivo de la etapa, fechas y lista de objetivos (parte con 4 en blanco).
  // (a.planif —objetivo, fechas y objetivos de la antigua sección «Etapa»— se conserva en los datos guardados, pero ya no se usa:
  //  sus objetivos pasaron a la etapa que le correspondía; ver migrateAthlete.)
  // Etapa del proceso (Plan › Planificación › Configuración del proceso). diasEntreno y diasPeso: 0 = lunes … 6 = domingo.
  // objetivo: % semanal del peso (siempre positivo; el signo lo da el tipo de etapa). Lo usan las etapas que no son de pérdida.
  // Etapas de pérdida: rango de pérdida semanal — rango 'mod' (0,5–1 %), 'cons' (0,3–0,5 %) o 'pers' (rmin–rmax) —
  // y tramos: cambios de rango dentro de la etapa [{ desde: n.º de semana de la etapa, rango, rmin, rmax }].
  // Ganancia de masa muscular: nivel 'nov' | 'int' | 'adv' | 'pers' (gmin–gmax, % al mes) | 'sem' (% semanal fijo en objetivo).
  // Recuperación post competencia: recMin–recMax, % total de aumento en la etapa (vacíos = 5–10 %).
  // Días de pesaje por defecto: lunes, miércoles y sábado (si son solo 3, uno de fin de semana).
  const newStage = (tipo = '', o = {}) => Object.assign({ id: uid(), tipo, inicio: '', fin: '', pesoInicial: null, grasaInicial: null,
    diasEntreno: [], pasos: null, objetivo: null, rango: '', rmin: null, rmax: null, tramos: [], nivel: '', diasPeso: [], objetivos: [''], reqs: {}, chart: { vars: ['peso', 'obj'], modo: 'semana' } }, o);
  const defaultStages = (inicio) => [
    newStage('Pérdida de grasa', { inicio, fin: addDays(inicio, 7 * 12 - 1), objetivo: 1, rango: 'mod', pasos: 10000, diasPeso: [0, 2, 5] }),
    newStage('Mini cut'), newStage('Mantenimiento'), newStage('Ganancia de masa muscular'),
  ];
  const newOption = () => ({ id: uid(), title: '', image: null, foods: [], notes: '' });
  const newMeal = (name, time, pct) => ({ id: uid(), name, time, pP: pct, pC: pct, pG: pct, options: [newOption()], sel: 0, active: 0 });
  function newDayType(name, color, ajuste, meals) {
    return { id: uid(), name, color, kcalMode: 'auto', ajuste, kcal: null, protGkg: 2.2, fatMode: 'gkg', fatGkg: 0.8, fatPct: 25, meals, notes: '' };
  }
  const trainMeals = () => [newMeal('Desayuno', '08:00', 20), newMeal('Almuerzo', '13:30', 25), newMeal('Pre entreno', '17:00', 20), newMeal('Post entreno', '20:00', 20), newMeal('Última comida', '22:30', 15)];
  const restMeals = () => [newMeal('Desayuno', '09:00', 20), newMeal('Colación', '11:30', 15), newMeal('Almuerzo', '14:00', 25), newMeal('Colación', '17:30', 15), newMeal('Última comida', '21:30', 25)];

  function newAthlete(nombre) {
    const dts = [newDayType('Entrenamiento', DAY_COLORS[0], 0, trainMeals()), newDayType('Descanso', DAY_COLORS[1], -10, restMeals())];
    return {
      id: uid(), createdAt: todayISO(), q: newQ(nombre),
      req: { nacimiento: '', edad: '', sexo: '', peso: '', altura: '', grasa: '', factor: 1.55, ecuacion: 'mifflin', tmbManual: null, objetivo: 'deficit', pctDef: 0.5, pctVol: 0.3, volUnit: 'mes', pctMant: 0, kcalKg: 7700, pasos: null, sumarPasos: false },
      dayTypes: dts, activeDay: dts[0].id,
      tracking: { config: { inicio: mondayOf(todayISO()), semanas: 11, pesoInicial: null, etapa: 'Pérdida de grasa', obj1: -1, cambio: 5, obj2: -0.5, tol: 0.25, metaPasos: 10000, reqsSeeded: true, signedObj: true, weeksByDate: true, rangos: true, gainNivel: true, kcal7700: true, peakName: true, pwPorDia: true, stages: defaultStages(mondayOf(todayISO())) }, weeks: {}, daily: {} },
      ui: { trackTab: 'panel', panelWeek: null, panelStage: null, panelAll: false, chartOff: [], chartMetric: 'abd', menuView: 'dia', docOff: [] }, // docOff: apartados que no se imprimen en «Descargar planificación» // menuView: 'dia' (comidas del tipo de día), 'fibra' (hoja de fibra diaria, por ahora en blanco), 'compras' (lista de compras), 'intercambio' (tablas de intercambio de porciones), 'resumen' (kcal y macros de cada tipo de día y de cada comida) o 'recetas' (recetario) // panelStage: id de la etapa que se consulta en el panel (null = la vigente) // panelAll: el panel muestra todo el proceso // chartOff: series ocultas en el gráfico del peso del panel (y en su PDF)
      calendar: {}, // calendario de alimentación: { 'aaaa-mm-dd': id del tipo de día }
      portal: newPortal(),
    };
  }
  // Acceso del cliente: enlace con token y cuenta del cliente vinculada (id opaco de claude.ai).
  const newPortal = () => ({ token: null, clientUid: null, linkedAt: null, planHash: null, planAt: null });
  function newState() {
    return {
      v: 1,
      foods: (window.SEED_FOODS || []).map(([name, porcion, gpp, kcal, p, c, g], i) => ({ id: 's' + i, name, porcion, gpp, kcal, p, c, g })),
      athletes: [], activeId: null,
      recipes: [], // recetario del coach (Plan › Menú diario › Recetario): se comparte entre atletas
      foodsSeedN: (window.SEED_FOODS || []).length, // base inicial completa (ver addSeedFoods)
      pg: { clients: [], activeId: null, foods: [], recipes: [] }, // Población general: usuarios, base de alimentos (parte vacía) y recetario propios
    };
  }

  // =====================================================================
  // Persistencia
  // =====================================================================
  const DB = 'prepcoach', STORE = 'kv', LS_KEY = 'prepcoach-state';
  let S = null;
  const T = { foodQ: '', foodGrp: '', foodK: '', foodHist: false, ppNew: { name: '', time: '' }, foodSort: 'name', foodDraft: null, foodSaved: null, linking: {}, claims: {}, conflicts: {}, names: {}, preview: false }; // estado transitorio (no persistido)

  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function loadState() {
    try {
      const db = await idb();
      const v = await new Promise((res, rej) => { const g = db.transaction(STORE, 'readonly').objectStore(STORE).get('state'); g.onsuccess = () => res(g.result); g.onerror = () => rej(g.error); });
      if (v) return v;
    } catch (e) { console.warn('IndexedDB no disponible', e); }
    try { return JSON.parse(localStorage.getItem(LS_KEY)); } catch { return null; }
  }
  async function writeState() {
    try {
      const db = await idb();
      await new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(S, 'state'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    } catch (e) {
      try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e2) { toast('No se pudo guardar: almacenamiento lleno. Exporta un respaldo.'); }
    }
  }
  // Dos modos: 'local' guarda en este navegador (IndexedDB); 'sync' usa la base de datos
  // del Artifact y sincroniza entre dispositivos (un documento por atleta + uno de alimentos).
  // Portal del cliente: el seguimiento de un atleta vinculado vive en portal/<uid>/d/track (lo escriben
  // coach y cliente, campo a campo); el plan publicado en portal/<uid>/d/plan (solo lectura para el cliente).
  let MODE = 'local', ready = true, loadNote = '';
  let CLIENT = false; // true cuando quien abre la app es un cliente con su enlace
  let cdb = null, cassets = null, cdownloads = null, cuser = null;
  const synced = {}; // id del atleta (o '__foods') -> contenido confirmado en la base de datos
  const trackBase = {}; // uid del cliente -> último seguimiento confirmado en la base de datos
  const trackSubs = {}; // uid -> función para cancelar la suscripción
  const CL = { uid: null, token: null, state: 'loading', plan: null, planAt: null }; // estado en modo cliente
  let saveTimer = null, flushing = false, flushAgain = false, saveState = 'ok';
  const SHARE_URL = 'https://claude.ai/artifact/C4FrvxbPgsLnpNXPjWr9H7';
  const trackPath = (u) => `portal/${u}/d/track`;
  const planPath = (u) => `portal/${u}/d/plan`;
  const linkedUid = (a) => (a && a.portal && a.portal.clientUid) || null;
  // Documento del atleta sin el seguimiento cuando este vive en el portal del cliente.
  const athleteBody = (a) => (linkedUid(a) ? Object.assign({}, a, { tracking: undefined }) : a);
  const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  // Cambios mínimos para pasar de prev a cur (las claves eliminadas quedan en null).
  function diffObj(prev, cur) {
    if (stable(prev) === stable(cur)) return undefined;
    if (!isPlain(prev) || !isPlain(cur)) return cur === undefined ? null : cur;
    const out = {}; let any = false;
    Object.keys(cur).forEach((k) => { if (cur[k] === undefined) return; const d = diffObj(prev[k], cur[k]); if (d !== undefined) { out[k] = d; any = true; } });
    Object.keys(prev).forEach((k) => { if (!(k in cur) && prev[k] != null) { out[k] = null; any = true; } });
    return any ? out : undefined;
  }
  function deepMerge(base, patch) {
    if (!isPlain(patch)) return patch === undefined ? base : patch;
    const out = isPlain(base) ? base : {};
    Object.keys(patch).forEach((k) => { out[k] = deepMerge(out[k], patch[k]); });
    return out;
  }
  function migrateTracking(t) {
    const base = newAthlete('').tracking;
    t = isPlain(t) ? t : {};
    const hadStages = isPlain(t.config) && Array.isArray(t.config.stages), signedOk = isPlain(t.config) && !!t.config.signedObj;
    const byDate = isPlain(t.config) && !!t.config.weeksByDate, rangosOk = isPlain(t.config) && !!t.config.rangos;
    t.config = Object.assign(base.config, isPlain(t.config) ? t.config : {});
    if (!hadStages) { t.weeks = isPlain(t.weeks) ? t.weeks : {}; t.config.stages = stagesFromLegacy(t, null); keepLegacyTargets(t); }
    if (!signedOk) signStageObjs(t.config);
    t.weeks = isPlain(t.weeks) ? t.weeks : {}; t.daily = isPlain(t.daily) ? t.daily : {};
    moveWeeklyToDaily(t);
    if (!byDate) weeksToDates(t);
    if (!rangosOk) setStageRanges(t.config); else ensureTramos(t.config);
    return t;
  }

  function stable(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
    if (Array.isArray(v)) return '[' + v.map((x) => (x === undefined ? 'null' : stable(x))).join(',') + ']';
    return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  function save() {
    if (!CLIENT && S && A()) syncTimeline(A());
    setSaveState('saving');
    clearTimeout(saveTimer);
    if (MODE === 'sync') { saveTimer = setTimeout(flush, 700); return; }
    saveTimer = setTimeout(async () => { await writeState(); setSaveState('ok'); fbChanged(); }, 350);
  }
  async function flush() {
    if (flushing) { flushAgain = true; return; }
    flushing = true;
    try {
      const jobs = [];
      if (CLIENT) {
        // El cliente solo escribe su seguimiento.
        const a = A(); if (a && CL.uid) jobs.push(writeTrack(CL.uid, a));
      } else {
        S.athletes.forEach((a) => {
          const body = athleteBody(a), j = stable(body);
          if (j !== synced[a.id]) jobs.push(writeDoc('athletes/' + a.id, body, a.id, j));
          if (linkedUid(a)) jobs.push(writeTrack(linkedUid(a), a));
        });
        Object.keys(synced).filter((id) => id !== '__foods' && !S.athletes.some((a) => a.id === id))
          .forEach((id) => jobs.push(cdb.doc('athletes/' + id).delete().then(() => { delete synced[id]; })));
        const fj = stable(S.foods);
        if (fj !== synced.__foods) jobs.push(writeDoc('meta/foods', { list: S.foods }, '__foods', fj));
      }
      await Promise.all(jobs);
      setSaveState('ok');
    } catch (e) { syncError(e); }
    flushing = false;
    if (flushAgain) { flushAgain = false; flush(); }
  }
  async function writeDoc(path, body, key, json) {
    const plain = JSON.parse(JSON.stringify(body));
    try { await cdb.doc(path).set(plain); } catch (e) {
      if (!e || e.code !== 'unavailable') throw e;
      await new Promise((r) => setTimeout(r, 800 + Math.random() * 800));
      await cdb.doc(path).set(plain);
    }
    synced[key] = json;
  }
  // Envía solo los campos del seguimiento que cambiaron, para no pisar lo que anotó la otra persona.
  async function writeTrack(u, a) {
    const base = trackBase[u]; if (base === undefined) return;
    const d = diffObj(base, a.tracking); if (!d) return;
    const plain = JSON.parse(JSON.stringify(d));
    try { await cdb.doc(trackPath(u)).update(plain); } catch (e) {
      if (!e || e.code !== 'unavailable') throw e;
      await new Promise((r) => setTimeout(r, 800 + Math.random() * 800));
      await cdb.doc(trackPath(u)).update(plain);
    }
    trackBase[u] = deepMerge(clone(base), plain);
  }
  // Llega el seguimiento desde la base de datos: se combina con lo que aún no se guardó aquí.
  function onTrack(u, snap) {
    const a = CLIENT ? A() : S.athletes.find((x) => linkedUid(x) === u);
    if (!a) return;
    if (!snap.exists) { if (CLIENT) { CL.state = 'pending'; ready = true; scheduleRender(); } return; }
    const remote = snap.data();
    if (trackBase[u] !== undefined && stable(remote) === stable(trackBase[u])) { if (CLIENT && CL.state !== 'ready') { CL.state = 'ready'; scheduleRender(); } return; }
    const pending = trackBase[u] === undefined ? undefined : diffObj(trackBase[u], a.tracking);
    a.tracking = migrateTracking(deepMerge(clone(remote), pending ? clone(pending) : undefined));
    trackBase[u] = clone(remote);
    if (CLIENT) { CL.state = 'ready'; ready = true; }
    scheduleRender();
  }
  function ensureTrackSubs() {
    const want = new Set(S.athletes.map(linkedUid).filter(Boolean));
    want.forEach((u) => { if (!trackSubs[u]) trackSubs[u] = cdb.doc(trackPath(u)).onSnapshot((s) => onTrack(u, s), (e) => { delete trackSubs[u]; syncError(e); }); });
    Object.keys(trackSubs).forEach((u) => { if (!want.has(u)) { trackSubs[u](); delete trackSubs[u]; delete trackBase[u]; } });
  }

  // ---- Vinculación de clientes (lado del coach) ----
  const planOf = (snap) => { const s = Object.assign({}, snap); delete s.updatedAt; return stable(s); };
  function planSnapshot(a) {
    const used = new Map();
    const pubLines = (ls) => (ls || []).filter((l) => foodById(l.foodId)).map((l) => { const f = foodById(l.foodId); used.set(f.id, f); return { foodId: f.id, cantidad: l.cantidad || '', porciones: num(l.porciones) }; });
    const dayTypes = a.dayTypes.map((dt) => {
      const t = dayTargets(a, dt); // requerimientos de la etapa vigente
      return {
        id: dt.id, name: dt.name, color: dt.color, notes: dt.notes || '',
        _t: t.ok ? { ok: true, kcal: t.kcal, p: t.p, c: t.c, g: t.g, peso: t.peso } : { ok: false, kcal: t.kcal ?? null },
        meals: dt.meals.map((m) => ({
          id: m.id, name: m.name, time: m.time || '', pP: m.pP, pC: m.pC, pG: m.pG, sel: m.sel || 0, active: m.sel || 0,
          // Indicaciones de la comida: solo se incluyen si existen, para no marcar como «cambiado» un plan ya publicado.
          ...(String(m.indic || '').trim() ? { indic: m.indic } : {}),
          options: m.options.map((o) => ({
            id: o.id, title: o.title || '', image: o.image || null, notes: o.notes || '',
            // Marca de alimentación actual: solo si se cambió (movida o desmarcada), para no marcar como «cambiado» un plan ya publicado.
            ...(typeof o.actual === 'boolean' ? { actual: o.actual } : {}),
            foods: pubLines(o.foods),
            // Por pasos: solo si la opción lo es, para no marcar como «cambiado» un plan ya publicado.
            ...(isSteps(o) ? { steps: o.steps.map((st) => ({ id: st.id, name: st.name || '', macro: st.macro || 'kcal', sel: stepSelIdx(st), items: stepItems(st).map((it) => ({ id: it.id, foods: pubLines(it.foods) })) })) } : {}),
          })),
        })),
      };
    });
    const cal = Object.fromEntries(planDays(a).map(([d, dt]) => [d, dt.id])); // calendario ya resuelto: lo marcado a mano y lo que dan las etapas
    return { nombre: a.q.nombre || '', dayTypes, ...(Object.keys(cal).length ? { calendar: cal } : {}), foods: [...used.values()].map((f) => Object.assign({}, f)), updatedAt: new Date().toISOString() };
  }
  async function publishPlan(a) {
    const u = linkedUid(a); if (!u) return;
    const snap = planSnapshot(a);
    await cdb.doc(planPath(u)).set(JSON.parse(JSON.stringify(snap)));
    a.portal.planHash = planOf(snap); a.portal.planAt = snap.updatedAt; save();
  }
  async function linkClient(a, u) {
    if (T.linking[a.id]) return; T.linking[a.id] = true;
    try {
      const tr = JSON.parse(JSON.stringify(a.tracking));
      await cdb.doc(trackPath(u)).set(tr);
      trackBase[u] = tr;
      a.portal.clientUid = u; a.portal.linkedAt = new Date().toISOString();
      ensureTrackSubs();
      await publishPlan(a);
      save(); render();
      toast(`${a.q.nombre || 'Tu cliente'} se conectó a su portal.`);
    } catch (e) { a.portal.clientUid = null; syncError(e); }
    T.linking[a.id] = false;
  }
  // Cada cliente deja en portal/<su id> el token de su enlace; el coach lo empareja con el atleta.
  function processClaims() {
    if (CLIENT || !cdb) return;
    T.conflicts = {};
    Object.entries(T.claims).forEach(([u, c]) => {
      const a = S.athletes.find((x) => x.portal && x.portal.token && x.portal.token === c.token);
      if (!a) return;
      const other = S.athletes.find((x) => x !== a && linkedUid(x) === u);
      if (linkedUid(a) === u) return;
      if (linkedUid(a) || other) { T.conflicts[a.id] = u; return; }
      linkClient(a, u);
    });
  }
  function syncError(e) {
    setSaveState('error');
    const code = e && e.code;
    if (code === 'quota_exceeded') toast('La base de datos está llena. Exporta un respaldo y elimina atletas antiguos.');
    else if (code === 'invalid_argument') toast('No se pudo guardar: este atleta supera el tamaño máximo. Reduce notas o registros antiguos.');
    else if (code === 'revoked' || code === 'not_granted') toast('Se perdió el acceso a la base de datos. Recarga la página.');
    else toast('No se pudo sincronizar. Se reintentará con el próximo cambio.');
  }
  function setSaveState(st) {
    saveState = st;
    const el = $('#save-state'); if (!el) return;
    el.classList.toggle('saving', st === 'saving');
    el.classList.toggle('error', st === 'error');
    // El texto va en su propio span (.ss-t), que la barra oculta en pantallas medianas; el título lo mantiene a mano.
    el.lastChild.textContent = el.title = st === 'saving' ? (MODE === 'sync' ? 'Sincronizando…' : 'Guardando…') : st === 'error' ? 'Sin sincronizar' : (MODE === 'sync' ? 'Sincronizado' : 'Guardado');
  }

  // =====================================================================
  // Equipos y archivos
  // =====================================================================
  // Nombre de este equipo (sistema y navegador): lo guarda la nube con cada cambio y lo muestra su menú.
  function devName() {
    const u = navigator.userAgent || '';
    const os = /iPhone|iPad/.test(u) ? 'iPhone/iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'Equipo';
    const br = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'navegador';
    return `${os} · ${br}`;
  }
  // Descarga un texto como archivo (el respaldo que deja la nube al elegir qué datos usar).
  function saveFile(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), l = document.createElement('a');
    l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  // La sincronización con Google Drive se quitó en diciembre de 2026: la reemplazó la nube en tiempo real (Firebase).
  // Su clave (localStorage prepcoach-drive = { on, fileId, folderId, … }) queda en el navegador y no se borra. Solo se lee:
  // si este equipo tenía Drive activo y aún no activa la nube, un aviso lo invita a activarla (syncBanner); «Ocultar»
  // (o entrar a la nube) deja on = false (driveNoteHide) sin tocar lo demás. El archivo de Drive queda como copia.
  function driveOld() { try { const x = JSON.parse(lsGet('prepcoach-drive') || 'null'); return isPlain(x) ? x : {}; } catch { return {}; } }
  function driveNoteHide(redraw = true) { const x = driveOld(); if (!x.on) return; x.on = false; lsSet('prepcoach-drive', JSON.stringify(x)); if (redraw) render(); }
  // =====================================================================
  // Sincronización en tiempo real con Firebase (Firestore), en GitHub Pages
  // =====================================================================
  // Proyecto de Firebase del coach (plan gratis Spark). FB_CFG no es secreto: solo identifica el proyecto. Lo que
  // protege los datos son las reglas de Firestore (solo la cuenta de Google del coach puede leer y escribir).
  // Cada equipo conserva su copia completa (IndexedDB, como siempre) y Firestore tiene otra, por «unidades»:
  //   units/root          S sin los atletas (alimentos, recetas, Población general y el orden de los atletas, athOrder)
  //   units/a_<idAtleta>  un atleta
  // Cada unidad es su JSON estable (claves ordenadas) comprimido con gzip, en uno o más documentos de hasta ~900 KB:
  //   { h: huella del JSON, n: partes, enc: 'gz' | 'raw', z (Bytes) o s (texto): parte 0, t: hora del cambio,
  //     dev: id del equipo, by: nombre del equipo, imgs: [huellas de imágenes] }  ·  units/<id>~<h>~<i>: partes siguientes.
  //   Un atleta eliminado queda como { del: true, h: 'del' }, para que los equipos sin conexión sepan que se borró.
  // Las imágenes (data URL) van aparte, una sola vez, por su huella: img/<huella> { p: prefijo, b: Bytes, n } (o s: texto)
  // e img/<huella>~<i>. En el JSON de la unidad quedan como «pcimg:<huella>»: cambiar un peso no vuelve a subir las fotos.
  // Los datos de navegación (atleta elegido, pestaña, etapa a consultar…; FB_NAV_UI) no se sincronizan: cada equipo
  // conserva los suyos y moverse por la app no es un cambio.
  // Fusión de 3 vías (merge3) con la última versión en que este equipo y la nube coincidieron (la «base», en IndexedDB
  // kv 'fb-base'): se juntan los cambios de los dos lados dato a dato (las listas con id, elemento a elemento). Si los
  // dos cambiaron el mismo dato, gana el cambio más reciente y la versión completa que perdió se guarda en lost/.
  // Cada escritura es una transacción que comprueba que la nube sigue en la versión que se fusionó (si otro equipo
  // escribió entre medio, se vuelve a fusionar).
  // localStorage prepcoach-fb = { on, email, dev, by, linked, lastSave, touch: { unidad: hora }, lost, proj }.
  const FB_CFG = { apiKey: 'AIzaSyDRh4aF9wwwuswhQ0-DdTMkc-MSAW1VgbI', authDomain: 'prepcoach-71ed5.firebaseapp.com', projectId: 'prepcoach-71ed5', storageBucket: 'prepcoach-71ed5.firebasestorage.app', messagingSenderId: '386762054420', appId: '1:386762054420:web:6f153d5b760668227dc001' };
  const FB_SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
  const FB_CHUNK = 900000, FB_SCHUNK = 400000, FB_REF = 'pcimg:';
  const FB_NAV_UI = ['menuView', 'trackTab', 'panelStage', 'panelAll', 'chartMetric'];
  const FB = { st: null, ap: null, au: null, fs: null, app: null, auth: null, db: null, loading: null, watching: false, user: null,
    status: 'off', err: '', unsub: null, base: {}, bh: {}, baseOk: false, remote: {}, parts: {}, dec: {}, live: false, off: false,
    busy: false, again: false, timer: null, due: 0, retry: null, imgs: new Map(), imgOf: new Map(), upImgs: new Set(),
    unres: new Set(), unresAt: 0, pending: null, force: {}, chS: false, at: 0, prog: '' };
  function fbState() {
    if (!FB.st) {
      try { FB.st = JSON.parse(lsGet('prepcoach-fb') || 'null'); } catch { FB.st = null; }
      if (!isPlain(FB.st)) FB.st = { on: false };
      if (!FB.st.dev) FB.st.dev = uid();
      if (!isPlain(FB.st.touch)) FB.st.touch = {};
      // Otro proyecto de Firebase: lo sincronizado con el anterior no sirve (se vuelve a enlazar).
      if (FB.st.proj && FB.st.proj !== FB_CFG.projectId) { FB.st.linked = false; FB.st.resetBase = true; }
      FB.st.proj = FB_CFG.projectId;
      lsSet('prepcoach-fb', JSON.stringify(FB.st));
    }
    return FB.st;
  }
  const fbPersist = () => lsSet('prepcoach-fb', JSON.stringify(fbState()));
  function fbOn() { return MODE === 'local' && !CLIENT && !!fbState().on; }
  async function kvGet(k) {
    try { const db = await idb(); return await new Promise((res, rej) => { const g = db.transaction(STORE, 'readonly').objectStore(STORE).get(k); g.onsuccess = () => res(g.result); g.onerror = () => rej(g.error); }); }
    catch { return undefined; }
  }
  async function kvPut(k, v) {
    try { const db = await idb(); await new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
    catch { /* sin IndexedDB: la base se vuelve a armar al sincronizar */ }
  }
  // Huella de un texto (dos FNV-1a de 32 bits y el largo).
  function fbHash(s) {
    let a = 0x811c9dc5, b = 0x2f8e4a9b;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36);
  }
  function fbImgKey(url) { let h = FB.imgOf.get(url); if (!h) { h = 'i' + fbHash(url); FB.imgOf.set(url, h); FB.imgs.set(h, url); } return h; }
  // JSON estable (claves ordenadas) con las imágenes reemplazadas por «pcimg:<huella>» (sus huellas quedan en imgs).
  function fbSer(v, imgs) {
    if (typeof v === 'string') {
      if (v.length > 512 && v.startsWith('data:image/')) { const h = fbImgKey(v); imgs.add(h); return JSON.stringify(FB_REF + h); }
      if (v.startsWith(FB_REF)) imgs.add(v.slice(FB_REF.length));
      return JSON.stringify(v);
    }
    if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
    if (Array.isArray(v)) return '[' + v.map((x) => (x === undefined || typeof x === 'function' ? 'null' : fbSer(x, imgs))).join(',') + ']';
    return '{' + Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function').sort().map((k) => JSON.stringify(k) + ':' + fbSer(v[k], imgs)).join(',') + '}';
  }
  // Lo que se sincroniza de cada unidad (sin los datos de navegación de este equipo).
  function fbAthView(a) {
    const o = Object.assign({}, a); delete o.activeDay;
    if (isPlain(a.ui)) { o.ui = Object.assign({}, a.ui); FB_NAV_UI.forEach((k) => delete o.ui[k]); }
    return o;
  }
  function fbRootView() {
    const o = {};
    Object.keys(S).forEach((k) => { if (k !== 'athletes' && k !== 'activeId') o[k] = S[k]; });
    if (isPlain(S.pg)) {
      o.pg = Object.assign({}, S.pg); delete o.pg.activeId;
      if (Array.isArray(S.pg.clients)) o.pg.clients = S.pg.clients.map((c) => (isPlain(c) ? fbAthView(c) : c)); // su Plan, sin la navegación
    }
    o.athOrder = S.athletes.map((a) => a.id);
    return o;
  }
  function fbUnitOf(id) {
    let v = null;
    if (id === 'root') v = fbRootView();
    else { const a = S.athletes.find((x) => 'a_' + x.id === id); if (a) v = fbAthView(a); }
    if (!v) return null;
    const imgs = new Set(), json = fbSer(v, imgs);
    return { json, h: fbHash(json), imgs };
  }
  function fbSetBase(id, json) {
    if (json == null) { delete FB.base[id]; delete FB.bh[id]; } else if (FB.base[id] !== json) { FB.base[id] = json; FB.bh[id] = fbHash(json); }
    clearTimeout(FB.baseT); FB.baseT = setTimeout(() => kvPut('fb-base', FB.base), 400);
  }
  async function fbBaseLoad() {
    const st = fbState();
    let b = st.resetBase ? null : await kvGet('fb-base');
    if (st.resetBase) { delete st.resetBase; fbPersist(); kvPut('fb-base', {}); }
    FB.base = isPlain(b) ? b : {}; FB.bh = {};
    Object.keys(FB.base).forEach((k) => { FB.bh[k] = fbHash(FB.base[k]); });
    FB.baseOk = true;
  }
  // ---- Fusión de 3 vías ----
  function fbEq(x, y) {
    if (x === y) return true;
    if (!x || !y || typeof x !== 'object' || typeof y !== 'object' || Array.isArray(x) !== Array.isArray(y)) return false;
    if (Array.isArray(x)) { if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (!fbEq(x[i], y[i])) return false; return true; }
    const kx = Object.keys(x), ky = Object.keys(y);
    if (kx.length !== ky.length) return false;
    for (const k of kx) if (!(k in y) || !fbEq(x[k], y[k])) return false;
    return true;
  }
  const fbIdl = (a) => Array.isArray(a) && a.every((x) => isPlain(x) && x.id != null && x.id !== '') && new Set(a.map((x) => String(x.id))).size === a.length;
  // b: lo último en común; l: este equipo; r: la nube. Si los dos cambiaron el mismo dato de forma distinta, gana
  // ctx.pick ('loc' | 'rem') y se cuenta en ctx.n. Entre borrar y cambiar, se conserva el cambio (nada se pierde).
  function merge3(b, l, r, ctx) {
    if (fbEq(l, r)) return l;
    if (fbEq(b, l)) return r;
    if (fbEq(b, r)) return l;
    if (l === undefined) return r;
    if (r === undefined) return l;
    if (isPlain(l) && isPlain(r)) {
      const bb = isPlain(b) ? b : {}, out = {};
      new Set([...Object.keys(l), ...Object.keys(r)]).forEach((k) => { const v = merge3(bb[k], l[k], r[k], ctx); if (v !== undefined) out[k] = v; });
      return out;
    }
    if (fbIdl(l) && fbIdl(r)) {
      const key = (x) => String(x.id), bl = fbIdl(b) ? b : [];
      const bm = new Map(bl.map((x) => [key(x), x])), lm = new Map(l.map((x) => [key(x), x])), rm = new Map(r.map((x) => [key(x), x]));
      const res = new Map();
      new Set([...lm.keys(), ...rm.keys()]).forEach((k) => { const v = merge3(bm.get(k), lm.get(k), rm.get(k), ctx); if (v !== undefined) res.set(k, v); });
      // Orden: si solo la nube reordenó, el de la nube; si no, el de este equipo. Lo nuevo del otro lado va después
      // del elemento que lo precede allá.
      const ord = (xs) => xs.map(key).join('|'), lOrd = ord(l), keepL = lOrd !== ord(bl.filter((x) => lm.has(key(x)))) || lOrd === ord(r);
      const main = keepL ? l : r, other = keepL ? r : l, out = main.map(key).filter((k) => res.has(k));
      let prev = null;
      other.forEach((x) => { const k = key(x); if (!res.has(k)) return; if (out.includes(k)) { prev = k; return; } out.splice(prev == null ? 0 : out.indexOf(prev) + 1, 0, k); prev = k; });
      return out.map((k) => res.get(k));
    }
    ctx.n++;
    return ctx.pick === 'rem' ? r : l;
  }
  // ---- Codificación ----
  const fbCat = (arrs) => { const u = new Uint8Array(arrs.reduce((s, a) => s + a.length, 0)); let o = 0; arrs.forEach((a) => { u.set(a, o); o += a.length; }); return u; };
  function fbB64ToU8(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function fbU8ToB64(u) { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  const fbSlices = (len, size) => { const n = Math.max(1, Math.ceil(len / size)); return Array.from({ length: n }, (_, i) => [i * size, Math.min(len, (i + 1) * size)]); };
  async function fbEnc(json) {
    if (window.CompressionStream) {
      const u8 = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
      return { enc: 'gz', key: 'z', parts: fbSlices(u8.length, FB_CHUNK).map(([a, b]) => FB.fs.Bytes.fromUint8Array(u8.slice(a, b))) };
    }
    return { enc: 'raw', key: 's', parts: fbSlices(json.length, FB_SCHUNK).map(([a, b]) => json.slice(a, b)) };
  }
  async function fbDecode(id, R) {
    if (FB.dec[id] && FB.dec[id].h === R.h) return FB.dec[id].json;
    const parts = [R];
    for (let i = 1; i < (R.n || 1); i++) { const p = FB.parts[`${id}~${R.h}~${i}`]; if (!p) return null; parts.push(p); }
    const json = R.enc === 'gz'
      ? await new Response(new Blob([fbCat(parts.map((p) => p.z.toUint8Array()))]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
      : parts.map((p) => p.s).join('');
    FB.dec[id] = { h: R.h, json };
    return json;
  }
  // ---- Imágenes ----
  function fbImgDocs(h, url) {
    const m = /^(data:[^,]*;base64),([\s\S]*)$/.exec(url);
    if (m) {
      const u8 = fbB64ToU8(m[2]);
      if (fbU8ToB64(u8) === m[2]) {
        const sl = fbSlices(u8.length, FB_CHUNK);
        return sl.map(([a, b], i) => [i ? `${h}~${i}` : h, Object.assign(i ? {} : { p: m[1], n: sl.length }, { b: FB.fs.Bytes.fromUint8Array(u8.slice(a, b)) }), b - a]);
      }
    }
    const sl = fbSlices(url.length, FB_SCHUNK);
    return sl.map(([a, b], i) => [i ? `${h}~${i}` : h, Object.assign(i ? {} : { n: sl.length }, { s: url.slice(a, b) }), (b - a) * 2]);
  }
  function fbRemoteImgs() { const s = new Set(FB.upImgs); Object.values(FB.remote).forEach((r) => (r.imgs || []).forEach((h) => s.add(h))); return s; }
  async function fbPushImgs(set) {
    const known = fbRemoteImgs(), todo = [...set].filter((h) => !known.has(h) && FB.imgs.has(h)), F = FB.fs;
    let b = null, size = 0, done = [], k = 0;
    const flush = async () => { if (!b) return; FB.prog = todo.length > 1 ? `Subiendo imágenes (${k} de ${todo.length})` : 'Subiendo una imagen'; fbSetStatus('busy'); await b.commit(); done.forEach((h) => FB.upImgs.add(h)); b = null; size = 0; done = []; };
    for (const h of todo) {
      const docs = fbImgDocs(h, FB.imgs.get(h)), n = docs.reduce((s, d) => s + d[2], 0);
      if (b && size + n > 8e6) await flush();
      if (!b) b = F.writeBatch(FB.db);
      docs.forEach(([id, data]) => b.set(F.doc(FB.db, 'img', id), data)); size += n; done.push(h); k++;
    }
    await flush(); FB.prog = '';
  }
  async function fbGetImg(h) {
    const F = FB.fs, s = await F.getDoc(F.doc(FB.db, 'img', h));
    if (!s.exists()) return;
    const d = s.data(), parts = [d];
    for (let i = 1; i < (d.n || 1); i++) { const x = await F.getDoc(F.doc(FB.db, 'img', `${h}~${i}`)); if (!x.exists()) return; parts.push(x.data()); }
    const url = d.p ? d.p + ',' + fbU8ToB64(fbCat(parts.map((p) => p.b.toUint8Array()))) : parts.map((p) => p.s).join('');
    FB.imgs.set(h, url); FB.imgOf.set(url, h);
  }
  const fbNeedImgs = (list) => Promise.all(list.filter((h) => !FB.imgs.has(h)).map((h) => fbGetImg(h).catch(() => null)));
  // Reemplaza «pcimg:<huella>» por la imagen (en el mismo objeto); las que faltan quedan en miss.
  function fbResolve(o, miss) {
    if (typeof o === 'string') { if (o.startsWith(FB_REF)) { const u = FB.imgs.get(o.slice(FB_REF.length)); if (u) return u; miss.add(o.slice(FB_REF.length)); } return o; }
    if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) o[i] = fbResolve(o[i], miss); }
    else if (o && typeof o === 'object') { for (const k of Object.keys(o)) o[k] = fbResolve(o[k], miss); }
    return o;
  }
  // Imágenes que no se pudieron bajar: se reintentan cada 30 s.
  async function fbRetryUnres() {
    if (!FB.unres.size || Date.now() - FB.unresAt < 30000) return;
    FB.unresAt = Date.now();
    const need = new Set();
    FB.unres.forEach((id) => { const u = fbUnitOf(id); if (u) u.imgs.forEach((h) => { if (!FB.imgs.has(h)) need.add(h); }); });
    await fbNeedImgs([...need]);
    [...FB.unres].forEach((id) => {
      const miss = new Set(), a = id === 'root' ? null : S.athletes.find((x) => 'a_' + x.id === id);
      if (id === 'root') Object.keys(S).forEach((k) => { if (k !== 'athletes') S[k] = fbResolve(S[k], miss); });
      else if (a) fbResolve(a, miss);
      FB.chS = true;
      if ((id !== 'root' && !a) || !miss.size) FB.unres.delete(id);
    });
  }
  // ---- Aplicar en este equipo lo que viene de la nube ----
  function fbApply(id, obj) {
    const miss = new Set(); fbResolve(obj, miss);
    if (miss.size) FB.unres.add(id); else FB.unres.delete(id);
    if (id === 'root') {
      const order = Array.isArray(obj.athOrder) ? obj.athOrder : null, pgAct = isPlain(S.pg) ? S.pg.activeId : null;
      const pgNav = new Map((isPlain(S.pg) && Array.isArray(S.pg.clients) ? S.pg.clients : []).filter(isPlain).map((c) => [c.id, c]));
      delete obj.athOrder;
      Object.keys(S).forEach((k) => { if (k !== 'athletes' && k !== 'activeId' && !(k in obj)) delete S[k]; });
      Object.assign(S, obj);
      if (isPlain(S.pg)) pgSeedFoods(S); // biblioteca de porciones (si la nube trae datos de la versión anterior)
      if (isPlain(S.pg) && pgAct) S.pg.activeId = pgAct;
      // Cada equipo conserva lo que mira en el Plan de cada usuario de Población general (tipo de día, vista del menú…).
      if (isPlain(S.pg) && Array.isArray(S.pg.clients)) S.pg.clients.forEach((c) => {
        const cur = isPlain(c) && Array.isArray(c.dayTypes) && pgNav.get(c.id); if (!cur) return;
        if (cur.activeDay !== undefined) c.activeDay = cur.activeDay;
        if (isPlain(cur.ui)) { if (!isPlain(c.ui)) c.ui = {}; FB_NAV_UI.forEach((k) => { if (cur.ui[k] !== undefined) c.ui[k] = cur.ui[k]; }); }
      });
      if (order) { const pos = new Map(order.map((x, i) => [x, i])), at = (a) => (pos.has(a.id) ? pos.get(a.id) : 1e9); S.athletes.sort((x, y) => at(x) - at(y)); }
    } else {
      const aid = id.slice(2), i = S.athletes.findIndex((a) => a.id === aid), cur = S.athletes[i];
      obj.id = aid;
      if (cur) {
        if (cur.activeDay !== undefined) obj.activeDay = cur.activeDay;
        if (isPlain(cur.ui)) { if (!isPlain(obj.ui)) obj.ui = {}; FB_NAV_UI.forEach((k) => { if (cur.ui[k] !== undefined) obj.ui[k] = cur.ui[k]; }); }
      }
      const fresh = migrateAthlete(obj);
      if (i >= 0) S.athletes[i] = fresh; else S.athletes.push(fresh);
    }
    FB.chS = true;
  }
  function fbDrop(id) {
    const aid = id.slice(2), i = S.athletes.findIndex((a) => a.id === aid);
    if (i >= 0) { S.athletes.splice(i, 1); FB.chS = true; }
    if (S.activeId === aid) S.activeId = S.athletes[0] ? S.athletes[0].id : null;
  }
  // Qué lado gana si los dos cambiaron el mismo dato: el cambio más reciente.
  function fbPick(id, R) {
    const st = fbState(), lt = st.touch[id] || st.lastSave || 0, rt = R.t || 0;
    return rt > lt ? 'rem' : rt < lt ? 'loc' : String(R.dev) > String(st.dev) ? 'rem' : 'loc';
  }
  function fbUnitName(id, R) {
    if (id === 'root') return 'Alimentos, recetas y Población general';
    const a = S.athletes.find((x) => 'a_' + x.id === id);
    return (a && a.q && a.q.nombre) || (R && R.name) || 'Atleta sin nombre';
  }
  async function fbLost(id, json, side, name, quiet) {
    const st = fbState(); st.lost = (st.lost || 0) + 1; fbPersist();
    if (!quiet) toast(`Se juntaron cambios de dos equipos en «${name}». Donde chocaban quedó el más reciente; la otra versión quedó guardada en la nube.`);
    try {
      const e = await fbEnc(json); if (e.parts.length > 1) return;
      await FB.fs.setDoc(FB.fs.doc(FB.db, 'lost', `${id}~${Date.now()}`), { enc: e.enc, [e.key]: e.parts[0], t: Date.now(), dev: st.dev, by: devName(), side, name });
    } catch (e) { console.warn('PrepCoach: no se pudo guardar la versión que perdió', e); }
  }
  // ---- Subir una unidad (transacción: la nube debe seguir en la versión `exp` que se fusionó) ----
  async function fbPush(id, L, exp) {
    const st = fbState(), F = FB.fs, db = FB.db, ref = (x) => F.doc(db, 'units', x), t = st.touch[id] || st.lastSave || Date.now();
    let data, extra = [];
    if (L) {
      await fbPushImgs(L.imgs);
      const e = await fbEnc(L.json), a = id === 'root' ? null : S.athletes.find((x) => 'a_' + x.id === id);
      data = { h: L.h, n: e.parts.length, enc: e.enc, [e.key]: e.parts[0], t, dev: st.dev, by: devName(), imgs: [...L.imgs] };
      if (a && a.q && a.q.nombre) data.name = String(a.q.nombre).slice(0, 80);
      extra = e.parts.slice(1).map((p, i) => [`${id}~${L.h}~${i + 1}`, { [e.key]: p }]);
    } else data = { del: true, h: 'del', t, dev: st.dev, by: devName() };
    const old = Object.keys(FB.parts).filter((k) => k.startsWith(id + '~') && !(L && k.startsWith(`${id}~${L.h}~`)));
    await F.runTransaction(db, async (tx) => {
      const s = await tx.get(ref(id)), cur = s.exists() ? (s.data().del ? 'del' : s.data().h) : undefined;
      if (cur !== exp && !(L && cur === L.h)) throw Object.assign(new Error('race'), { code: 'race' });
      old.forEach((k) => tx.delete(ref(k)));
      extra.forEach(([k, v]) => tx.set(ref(k), v));
      tx.set(ref(id), data);
    });
    fbSetBase(id, L ? L.json : null);
    if (L && FB.unres.has(id)) FB.unres.delete(id);
    delete st.touch[id]; fbPersist();
  }
  // ---- Una unidad: comparar este equipo, la nube y la base, y decidir ----
  async function fbUnit(id) {
    const R = FB.remote[id], hR = R ? (R.del ? 'del' : R.h) : undefined, hB = FB.bh[id];
    let rj = null;
    if (R && !R.del && (hR !== hB || FB.force[id])) { // contenido nuevo en la nube: se baja antes de decidir
      rj = await fbDecode(id, R); if (rj == null) return; // faltan partes: llegarán en la próxima lectura
      await fbNeedImgs(R.imgs || []);
    }
    // Desde aquí y hasta aplicar no hay esperas: lo que se escribió mientras tanto en este equipo queda incluido.
    const st = fbState(), L = fbUnitOf(id), hL = L ? L.h : undefined, force = FB.force[id];
    let push = null;
    delete FB.force[id];
    if (force === 'rem' && R) {
      if (R.del) { fbDrop(id); fbSetBase(id, null); } else { if (hL !== hR) fbApply(id, JSON.parse(rj)); fbSetBase(id, rj); }
      return;
    }
    if (force === 'loc' && (L || R)) { if (rj && hR !== hL) fbLost(id, rj, 'rem', fbUnitName(id, R), true); push = L || 'del'; }
    else if (hR === hL || (hR === 'del' && !L)) { if (hB !== hL) fbSetBase(id, L ? L.json : null); if (st.touch[id]) { delete st.touch[id]; fbPersist(); } return; }
    else {
      const remCh = hR !== undefined && hR !== hB, locCh = hL !== hB;
      if (!remCh) { if (!locCh) return; push = L || 'del'; }
      else if (!locCh || (!L && !R.del)) { if (R.del) fbDrop(id); else fbApply(id, JSON.parse(rj)); fbSetBase(id, R.del ? null : rj); return; }
      else if (R.del) { if (!L) { fbSetBase(id, null); return; } push = L; } // se borró allá y aquí cambió: se conserva
      else {
        const ctx = { n: 0, pick: fbPick(id, R) };
        const m = merge3(FB.base[id] != null ? JSON.parse(FB.base[id]) : undefined, JSON.parse(L.json), JSON.parse(rj), ctx);
        if (ctx.n) fbLost(id, ctx.pick === 'rem' ? L.json : rj, ctx.pick === 'rem' ? 'loc' : 'rem', fbUnitName(id, R));
        fbApply(id, m); fbSetBase(id, rj);
        const L2 = fbUnitOf(id); if (L2 && L2.h !== hR) push = L2;
      }
    }
    if (push) await fbPush(id, push === 'del' ? null : push, hR);
  }
  // Primera conexión de este equipo: si sus datos y los de la nube no coinciden, el coach elige una vez cuáles usar.
  function fbFirst() {
    const st = fbState(), rem = Object.keys(FB.remote).filter((id) => !FB.remote[id].del);
    const empty = !S.athletes.length && !((S.pg && S.pg.clients) || []).length;
    if (rem.length && empty) Object.keys(FB.remote).forEach((id) => { FB.force[id] = 'rem'; }); // equipo nuevo: usa la nube
    if (!rem.length || empty) { st.linked = true; fbPersist(); return true; }
    const diff = Object.keys(FB.remote).filter((id) => { const R = FB.remote[id], L = fbUnitOf(id); return L && (R.del || R.h !== L.h); });
    if (!diff.length) { st.linked = true; fbPersist(); return true; }
    FB.pending = { ids: diff }; fbSetStatus('conflict'); fbAsk();
    return false;
  }
  function fbAsk() {
    const p = FB.pending; if (!p || $('#modal-root .modal')) return;
    const st = fbState(), dt = (t) => (t ? new Date(t).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' }) : '—');
    const rT = Math.max(...p.ids.map((id) => FB.remote[id].t || 0)), rBy = (p.ids.map((id) => FB.remote[id]).sort((a, b) => (b.t || 0) - (a.t || 0))[0] || {}).by || 'otro equipo';
    const lT = st.lastSave || driveOld().changedAt || 0, newer = rT >= lT ? 'cloud' : 'local';
    const names = p.ids.map((id) => `<li>${esc(fbUnitName(id, FB.remote[id]))}${FB.remote[id].del ? ' <span class="muted">(eliminado en la nube)</span>' : ''}</li>`).join('');
    openModal(`<div class="modal-head"><h3>${ic('cloud', 18)} Este equipo y la nube tienen datos distintos</h3></div>
      <div class="modal-body"><p class="muted small" style="margin:0 0 10px">Es la primera vez que este equipo se conecta. Estos datos no coinciden con los de la nube:</p>
        <ul class="gd-list fb-diff">${names}</ul>
        <div class="gd-pick">
          <div class="gd-opt${newer === 'cloud' ? ' newer' : ''}"><b>${ic('cloud', 15)} La nube</b><span>Guardada el ${esc(dt(rT))}</span><span>en ${esc(rBy)}</span>${newer === 'cloud' ? '<em>Más reciente</em>' : ''}</div>
          <div class="gd-opt${newer === 'local' ? ' newer' : ''}"><b>${ic('db', 15)} Este equipo</b><span>${lT ? `Último cambio el ${esc(dt(lT))}` : 'Datos guardados en este navegador'}</span><span>${esc(devName())}</span>${newer === 'local' ? '<em>Más reciente</em>' : ''}</div>
        </div>
        <p class="muted small" style="margin:10px 0 0">Solo se pregunta esta vez. Lo demás se junta solo. Si eliges la nube, los datos de este equipo se descargan como respaldo; si eliges este equipo, la versión de la nube queda guardada allá.</p></div>
      <div class="modal-foot"><button class="btn ghost" data-action="closeModal">Decidir después</button><span class="spacer"></span>
        <button class="btn${newer === 'local' ? ' primary' : ''}" data-action="fbPick" data-v="local">Usar los de este equipo</button>
        <button class="btn${newer === 'cloud' ? ' primary' : ''}" data-action="fbPick" data-v="cloud">Usar los de la nube</button></div>`, null, true);
  }
  // ---- Ciclo de sincronización ----
  async function fbSync() {
    clearTimeout(FB.timer); FB.timer = null; FB.due = 0;
    if (!fbOn() || !FB.user || !FB.live || !FB.baseOk || FB.status === 'denied') return;
    if (FB.busy) { FB.again = true; return; }
    if (FB.pending) { fbSetStatus('conflict'); return; }
    if (!navigator.onLine) { fbSetStatus('offline'); return; } // sin internet: se sube al volver la conexión (evento online)
    FB.busy = true;
    let retry = 0, raced = false;
    try {
      if (!fbState().linked && !fbFirst()) return;
      fbSetStatus('busy');
      await fbRetryUnres();
      const ids = [...new Set([...S.athletes.map((a) => 'a_' + a.id), ...Object.keys(FB.remote), ...Object.keys(FB.base), ...Object.keys(FB.force)])].filter((id) => id !== 'root');
      for (const id of ids) await fbUnit(id);
      await fbUnit('root');
      FB.err = ''; FB.at = Date.now();
    } catch (e) {
      const code = e && e.code;
      if (code === 'race') raced = true;
      else if (code === 'permission-denied') { fbStop(); fbSetStatus('denied'); }
      else { FB.err = !navigator.onLine || code === 'unavailable' ? 'Sin conexión: los cambios se suben al volver internet.' : 'No se pudo sincronizar. Se reintentará.'; retry = 15000; console.warn('Firebase', e); }
    } finally {
      if (FB.chS) { FB.chS = false; migrate(S); await writeState(); scheduleRender(); }
      FB.busy = false; FB.prog = '';
    }
    if (retry || raced) { clearTimeout(FB.retry); FB.retry = setTimeout(fbSync, raced ? 2500 : retry); }
    if (FB.again) { FB.again = false; fbSync(); return; }
    fbSetStatus(fbStatusNow());
  }
  function fbStatusNow() {
    if (!FB.user) return 'auth';
    if (FB.status === 'denied') return 'denied';
    if (FB.pending) return 'conflict';
    if (FB.off || !navigator.onLine) return 'offline';
    if (FB.err) return 'error';
    if (FB.timer || FB.busy) return 'pending';
    return 'ok';
  }
  function fbOnSnap(qs) {
    const rem = {}, parts = {};
    qs.forEach((d) => { if (d.id.includes('~')) parts[d.id] = d.data(); else rem[d.id] = d.data(); });
    FB.remote = rem; FB.parts = parts; FB.off = qs.metadata.fromCache;
    if (!FB.off) FB.live = true; // la primera lectura debe venir del servidor (no de un caché vacío)
    if (!FB.live) return;
    if (FB.busy) { FB.again = true; return; }
    fbSync();
  }
  function fbSnapErr(e) {
    fbStop();
    if (e && e.code === 'permission-denied') { fbSetStatus('denied'); return; }
    FB.err = 'Se cortó la conexión con la nube. Se reintentará.'; fbSetStatus('error');
    clearTimeout(FB.retry); FB.retry = setTimeout(() => { if (fbOn() && FB.user) fbListen(); }, 15000);
  }
  function fbListen() {
    if (FB.unsub || !FB.db) return;
    FB.live = false; fbSetStatus('busy'); // pasa por fbSetStatus para que se quite el aviso de «entrar» o «sin permiso»
    FB.unsub = FB.fs.onSnapshot(FB.fs.collection(FB.db, 'units'), { includeMetadataChanges: true }, fbOnSnap, fbSnapErr);
  }
  function fbStop() { if (FB.unsub) { FB.unsub(); FB.unsub = null; } FB.live = false; FB.remote = {}; FB.parts = {}; }
  // Un cambio guardado en este equipo: se sube 1,2 s después del último (o a los 4 s, si se sigue escribiendo).
  function fbChanged() {
    if (!fbOn()) return;
    const st = fbState(), t = Date.now(); st.lastSave = t; if (S.activeId && !PGX()) st.touch['a_' + S.activeId] = t; fbPersist(); // en Población general cambia «root»
    if (!FB.due) FB.due = t + 4000;
    clearTimeout(FB.timer); FB.timer = setTimeout(fbSync, Math.max(0, Math.min(1200, FB.due - t)));
    if (FB.status === 'ok') fbSetStatus('pending');
  }
  // ---- Firebase: carga, ingreso con Google ----
  function fbLoad() {
    if (FB.app) return Promise.resolve();
    if (!FB.loading) {
      FB.loading = Promise.all(['app', 'auth', 'firestore'].map((x) => import(`${FB_SDK}firebase-${x}.js`))).then(([ap, au, fs]) => {
        FB.ap = ap; FB.au = au; FB.fs = fs;
        FB.app = ap.initializeApp(FB_CFG); FB.auth = au.getAuth(FB.app); FB.db = fs.getFirestore(FB.app);
        const emu = window.PC_FB_EMU; // solo en las pruebas locales (emulador de Firebase); en la app no existe
        if (emu) { au.connectAuthEmulator(FB.auth, emu.auth, { disableWarnings: true }); fs.connectFirestoreEmulator(FB.db, emu.host, emu.port); }
      }).catch((e) => { FB.loading = null; throw e; });
    }
    return FB.loading;
  }
  function fbWatchAuth() {
    if (FB.watching || !FB.auth) return;
    FB.watching = true;
    FB.au.onAuthStateChanged(FB.auth, (u) => {
      FB.user = u || null;
      if (!fbOn()) return;
      if (u) {
        const st = fbState(); if (st.email !== u.email) { st.email = u.email || ''; fbPersist(); }
        driveNoteHide(false); // el aviso «Google Drive ya no sincroniza» no vuelve en este equipo (aunque después salga de la nube)
        if (FB.status === 'denied') fbSetStatus('busy');
        fbListen();
      } else { fbStop(); fbSetStatus('auth'); }
    });
  }
  async function fbBoot() {
    FB.status = 'busy';
    if (!FB.baseOk) await fbBaseLoad();
    try { await fbLoad(); } catch { FB.err = 'No se pudo cargar la nube (¿sin internet?). Se reintentará al volver la conexión.'; fbSetStatus('offline'); return; }
    fbWatchAuth();
  }
  function fbSignIn() {
    const au = FB.au, p = new au.GoogleAuthProvider(), emu = window.PC_FB_EMU;
    // Pruebas con el emulador: entra directo con una cuenta de prueba (la ventana de Google es la misma de siempre).
    if (emu && emu.email) return au.signInWithCredential(FB.auth, au.GoogleAuthProvider.credential(JSON.stringify({ sub: 'u-' + emu.email, email: emu.email, email_verified: true })));
    p.setCustomParameters({ prompt: 'select_account' });
    return au.signInWithPopup(FB.auth, p).catch((e) => {
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) return au.signInWithRedirect(FB.auth, p);
      throw e;
    });
  }
  const fbAuthMsg = (e) => {
    const c = (e && e.code) || '';
    return /popup-closed|cancelled-popup/.test(c) ? 'Se cerró la ventana de Google antes de terminar. Vuelve a intentar.'
      : /unauthorized-domain/.test(c) ? 'Falta autorizar el dominio de la app en Firebase (Authentication › Configuración › Dominios autorizados).'
      : /network/.test(c) ? 'Sin conexión: vuelve a intentar cuando haya internet.'
      : /operation-not-allowed/.test(c) ? 'El ingreso con Google no está activado en Firebase (Authentication › Método de acceso).' : 'No se completó el ingreso con Google. Vuelve a intentar.';
  };
  const FB_TXT = { off: 'Activar la nube', auth: 'Nube: entrar', busy: 'Nube: sincronizando…', pending: 'Nube: por subir', ok: 'Nube: al día', offline: 'Nube: sin conexión', error: 'Nube: error', denied: 'Nube: sin permiso', conflict: 'Nube: elegir versión' };
  const FB_CLS = { denied: 'auth', pending: 'pending' };
  function fbSetStatus(s) {
    const prev = FB.status; FB.status = s;
    // «Listo» solo cuando el equipo quedó al día de verdad (no al entrar con Google: la cuenta puede no tener permiso).
    if (FB.welcome && (s === 'ok' || s === 'denied' || s === 'off')) { if (s === 'ok') toast('Listo: este equipo quedó sincronizado en tiempo real.'); FB.welcome = false; }
    const el = $('#gd-state');
    if (el && fbOn()) { el.className = `btn sm ghost gd-state gd-${FB_CLS[s] || s}`; const t = el.querySelector('.gd-t'); if (t) t.textContent = FB_TXT[s] || ''; el.title = fbTitle(); }
    const banner = (x) => x === 'auth' || x === 'conflict' || x === 'denied';
    if (banner(prev) !== banner(s) && AUTH && ready) render();
  }
  function fbTitle() {
    const st = fbState();
    return `${FB.prog || FB_TXT[FB.status] || ''}${st.email ? ` · ${st.email}` : ''}${FB.at ? ` · última sincronización: ${new Date(FB.at).toLocaleTimeString('es-CL')}` : ''}${FB.err ? ` · ${FB.err}` : ''}`;
  }
  function fbBanner() {
    const st = fbState();
    if (FB.status === 'conflict') return `<div class="callout gd-banner warn" role="status">${ic('cloud', 16)}<div><b>Elige qué datos usar.</b> Es la primera vez que este equipo se conecta a la nube y sus datos no coinciden.</div><button class="btn sm primary" data-action="fbResolve">Elegir</button></div>`;
    if (FB.status === 'denied') return `<div class="callout gd-banner warn" role="status">${ic('cloud', 16)}<div><b>Esta cuenta de Google no tiene permiso.</b> ${st.email ? `Entraste como ${esc(st.email)}. ` : ''}Entra con tu cuenta de coach.</div><button class="btn sm primary" data-action="fbSignInBtn">Cambiar de cuenta</button></div>`;
    if (FB.status === 'auth') return `<div class="callout gd-banner" role="status">${ic('cloud', 16)}<div><b>Entra con tu cuenta de Google</b> para sincronizar en tiempo real con tus otros equipos. Tus datos siguen guardados en este equipo.</div><button class="btn sm primary" data-action="fbSignInBtn">Entrar con Google</button></div>`;
    return '';
  }

  // Indicador de la nube en la barra superior (id gd-state, del tiempo de Drive): con la nube activa, su estado y su menú;
  // si no, «Activar la nube».
  const syncIndicator = () => (MODE !== 'local' || CLIENT ? '' : fbOn()
    ? `<button type="button" class="btn sm ghost gd-state gd-${FB_CLS[FB.status] || FB.status}" id="gd-state" data-action="fbMenu" title="${esc(fbTitle())}">${ic('cloud', 15)}<span class="gd-dot"></span><span class="gd-t">${FB_TXT[FB.status] || ''}</span></button>`
    : `<button type="button" class="btn sm ghost gd-state gd-off" id="gd-state" data-action="cloudMenu" title="Sincroniza tus datos entre tus equipos en tiempo real">${ic('cloud', 15)}<span class="gd-dot"></span><span class="gd-t">${FB_TXT.off}</span></button>`);
  // Aviso arriba de la vista: los de la nube (entrar, sin permiso, elegir datos) o, en un equipo que usaba Google Drive
  // y aún no activa la nube, que Drive ya no sincroniza.
  function syncBanner() {
    if (fbOn()) return fbBanner();
    if (MODE === 'local' && !CLIENT && driveOld().on) return `<div class="callout gd-banner warn" role="status">${ic('cloud', 16)}<div><b>Google Drive ya no sincroniza.</b> La app ahora usa la nube en tiempo real: actívala en este equipo para trabajar con tus datos al día. Los datos de este equipo no se tocan.</div><button class="btn sm primary" data-action="cloudMenu">Activar la nube</button><button class="btn sm ghost" data-action="driveNoteOff">Ocultar</button></div>`;
    return '';
  }

  // Lecturas en vivo desde la base de datos del Artifact.
  function onAthletes(qs) {
    const seen = new Set();
    qs.docs.forEach((d) => {
      const id = d.id; seen.add(id);
      const i = S.athletes.findIndex((a) => a.id === id), local = i >= 0 ? S.athletes[i] : null;
      if (!local && synced[id] !== undefined) return;            // eliminado aquí, borrado pendiente
      if (local && stable(athleteBody(local)) !== synced[id]) return; // cambios locales aún sin guardar
      const sj = stable(d.data());
      if (local && sj === synced[id]) return;
      const fresh = migrateAthlete(JSON.parse(JSON.stringify(d.data()))); fresh.id = id;
      // Si el seguimiento vive en el portal del cliente, se conserva el que ya está en memoria.
      if (linkedUid(fresh) && local && linkedUid(local) === linkedUid(fresh)) fresh.tracking = local.tracking;
      synced[id] = stable(athleteBody(fresh));
      if (local) S.athletes[i] = fresh; else S.athletes.push(fresh);
    });
    S.athletes = S.athletes.filter((a) => seen.has(a.id) || synced[a.id] === undefined || stable(athleteBody(a)) !== synced[a.id]);
    Object.keys(synced).forEach((id) => { if (id !== '__foods' && !seen.has(id) && !S.athletes.some((a) => a.id === id)) delete synced[id]; });
    S.athletes.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    if (!S.athletes.find((a) => a.id === S.activeId)) S.activeId = S.athletes[0]?.id || null;
  }
  function onFoods(snap) {
    if (!snap.exists) return;
    const list = snap.data().list; if (!Array.isArray(list)) return;
    if (stable(S.foods) !== synced.__foods) return;
    const sj = stable(list); if (sj === synced.__foods) return;
    S.foods = JSON.parse(JSON.stringify(list)); synced.__foods = sj; dlVersion = -1;
  }
  function startSync() {
    synced.__foods = stable(S.foods);
    let confirmed = false;
    const timer = setTimeout(() => { if (!confirmed) { loadNote = 'La base de datos aún no responde. Los datos pueden no estar al día; aparecerán en cuanto se conecte.'; render(); } }, 10000);
    const subErr = (e) => { clearTimeout(timer); ready = true; loadNote = ''; syncError(e); render(); };
    cdb.doc('meta/foods').onSnapshot((snap) => { onFoods(snap); scheduleRender(); }, subErr);
    cdb.collection('athletes').onSnapshot((qs) => {
      onAthletes(qs);
      if (!qs.metadata.fromCache) { confirmed = true; clearTimeout(timer); loadNote = ''; }
      ready = true; ensureTrackSubs(); processClaims(); scheduleRender();
    }, subErr);
    // Solicitudes de acceso que dejan los clientes al abrir su enlace.
    cdb.collection('portal').onSnapshot((qs) => {
      T.claims = {};
      qs.docs.forEach((d) => { const v = d.data(); if (v && v.token) T.claims[d.id] = v; });
      processClaims(); scheduleRender();
    }, (e) => console.warn('portal', e));
  }

  // ---- Modo cliente: alguien que no es el dueño abre su enlace personal ----
  function clientAthlete() {
    const a = migrateAthlete({ id: 'me', q: { nombre: '' }, dayTypes: [{ id: 'none', name: 'Plan', color: DAY_COLORS[0], meals: [], notes: '' }] });
    a.activeDay = 'none';
    return a;
  }
  function onPlan(snap) {
    const a = A(); if (!a) return;
    if (!snap.exists) { CL.plan = null; scheduleRender(); return; }
    const p = JSON.parse(JSON.stringify(snap.data()));
    CL.plan = p; CL.planAt = p.updatedAt || null;
    const prevDay = a.activeDay;
    a.q.nombre = p.nombre || a.q.nombre;
    a.dayTypes = Array.isArray(p.dayTypes) && p.dayTypes.length ? p.dayTypes : a.dayTypes;
    a.activeDay = a.dayTypes.some((d) => d.id === prevDay) ? prevDay : a.dayTypes[0].id;
    a.calendar = isPlain(p.calendar) ? p.calendar : {};
    S.foods = Array.isArray(p.foods) ? p.foods : []; dlVersion = -1;
    scheduleRender();
  }
  async function startClient(token) {
    CLIENT = true; CL.token = token;
    S = { v: 1, foods: [], athletes: [clientAthlete()], activeId: 'me' };
    if (!curRoute.startsWith('cliente')) curRoute = 'cliente/plan';
    render(); // «Cargando tu portal…»
    const u = cuser ? await cuser.id() : null;
    if (!u) { CL.state = 'noid'; ready = true; render(); return; }
    CL.uid = u;
    try {
      const ref = cdb.doc('portal/' + u), cur = await ref.get();
      if (!cur.exists || cur.data().token !== token) await ref.set({ token, claimedAt: new Date().toISOString() });
    } catch (e) { CL.state = 'denied'; ready = true; render(); return; }
    CL.state = 'pending';
    const timer = setTimeout(() => { if (CL.state !== 'ready') { ready = true; render(); } }, 10000);
    cdb.doc(planPath(u)).onSnapshot(onPlan, (e) => console.warn('plan', e));
    trackSubs[u] = cdb.doc(trackPath(u)).onSnapshot((s) => { clearTimeout(timer); onTrack(u, s); }, (e) => { CL.state = 'denied'; ready = true; render(); });
  }

  // =====================================================================
  // Acceso a rutas
  // =====================================================================
  // Población general (rutas pg/…): el «atleta activo» es el usuario elegido de Población general, así el Plan (que es el mismo
  // código de los atletas) trabaja con sus datos. Su base de alimentos y su recetario son propios (S.pg.foods, S.pg.recipes).
  const PGX = () => !CLIENT && !T.preview && route()[0] === 'pg';
  const A = () => (PGX() ? pgActive() : S.athletes.find((a) => a.id === S.activeId) || null);
  const FOODS = () => (PGX() ? (Array.isArray(S.pg.foods) ? S.pg.foods : (S.pg.foods = [])) : S.foods); // base de alimentos del contexto (la de Población general parte vacía)
  const FOODS_P = () => (PGX() ? '@pg.foods' : '@foods'); // su ruta en los campos
  // Grupos de la biblioteca de porciones de intercambio de Población general (window.PG_EXCHANGE2, js/foods.js), en el orden
  // del PDF del coach, con sus colores (col: encabezado, ficha, tinta, texto de la ficha). La biblioteca anterior
  // (window.PG_EXCHANGE) solo sirve para pasar a esta los datos que ya existen (pgSeedFoods). Sus siglas que cambiaron se leen
  // como las del PDF (PG_GMAP: CR → CER, LD → LBG, LSD → LMG, LE → LAG, ACG → AC).
  const PG_GROUPS = () => (Array.isArray(window.PG_EXCHANGE2) ? window.PG_EXCHANGE2 : []);
  const PG_GMAP = { CR: 'CER', LD: 'LBG', LSD: 'LMG', LE: 'LAG', ACG: 'AC' };
  const PG_GOLD = Object.fromEntries(Object.entries(PG_GMAP).map(([o, n]) => [n, o]));
  const pgCode = (id) => PG_GMAP[id] || id;
  const pgGrp = (id) => (id ? PG_GROUPS().find((g) => g.id === pgCode(id)) || null : null);
  const gU = (f) => (f && f.uni === 'ml' ? 'ml' : 'g'); // unidad de la porción (Población general: g o ml)
  // Ficha de un grupo con sus colores del PDF («CER», «1,5 CER»); cls: 'xs' (más chica).
  const gChip = (id, n, cls = '') => { const g = pgGrp(id); if (!g) return ''; const c = g.col || [];
    return `<span class="gx-chip${cls ? ' ' + cls : ''}" style="--gb:${c[1] || '#999'};--gi:${c[3] || c[2] || '#111'}" title="${esc(g.name)}">${n != null && n !== '' ? `${n} ` : ''}${g.id}</span>`; };
  // Plan de alimentación de Población general (Menú diario): porciones de cada grupo de la biblioteca por tiempo de comida,
  // guardadas en la comida del tipo de día (m.por = { CER: 2, LBG: 1, … }; campo opcional, sin migración). Columnas en el orden
  // de la tabla del coach (proteínas, cereales y legumbres, verduras, frutas, lácteos de más a menos grasa, grasas, azúcares,
  // intraentrenamiento y extras); un grupo nuevo de la biblioteca va al final. Cada grupo tiene el color del PDF.
  const PP_ORDER = ['CBG', 'CAG', 'CER', 'LEG', 'VG', 'VLC', 'FRT', 'LAG', 'LMG', 'LBG', 'AC', 'ARL', 'AZ', 'INT', 'EX'];
  const ppGroups = () => { const gs = PG_GROUPS(); return [...PP_ORDER.map((id) => gs.find((g) => g.id === id)).filter(Boolean), ...gs.filter((g) => !PP_ORDER.includes(g.id))]; };
  const ppN = (m, id) => { if (!m || !isPlain(m.por)) return 0; const v = num(m.por[id]) ?? num(PG_GOLD[id] ? m.por[PG_GOLD[id]] : null); return v != null && v > 0 ? v : 0; };
  // Total de porciones, kcal y macros de unas comidas (con el aporte de 1 porción de cada grupo).
  function ppTot(meals) {
    const t = { kcal: 0, p: 0, c: 0, g: 0, n: {}, any: false };
    ppGroups().forEach((gr) => { const k = meals.reduce((x, m) => x + ppN(m, gr.id), 0); if (!k) return;
      t.n[gr.id] = k; t.any = true; t.kcal += k * gr.kcal; t.p += k * gr.p; t.c += k * gr.c; t.g += k * gr.g; });
    return t;
  }
  // Porciones con los decimales justos («2», «0,5», «1,25»).
  const fPor = (v) => (v ? fmt(v, Number.isInteger(v) ? 0 : Number.isInteger(Math.round(v * 1000) / 100) ? 1 : 2) : '');
  // Minutos desde las 0:00 de una hora escrita a mano («08:00», «8.30», «1:30 p.m.»), o null.
  const hhmm = (s) => { const r = /(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?/i.exec(String(s || '')); if (!r) return null;
    let h = +r[1]; const mm = +(r[2] || 0), ap = (r[3] || '').toLowerCase(); if (h > 23 || mm > 59) return null;
    if (ap.startsWith('p') && h < 12) h += 12; if (ap.startsWith('a') && h === 12) h = 0; return h * 60 + mm; };
  // Agrega una comida según su hora (antes de la primera con una hora posterior); sin hora, al final.
  function ppInsert(dt, m) {
    const t = hhmm(m.time), k = t == null ? -1 : dt.meals.findIndex((x) => { const u = hhmm(x.time); return u != null && u > t; });
    if (k < 0) dt.meals.push(m); else dt.meals.splice(k, 0, m);
  }
  const ppClean = (por) => Object.fromEntries(Object.entries(isPlain(por) ? por : {}).filter(([, v]) => num(v) != null && num(v) > 0).map(([k, v]) => [k, num(v)]));
  // Copia la planificación (porciones) de un tipo de día a otro: cada tiempo de comida recibe las del de igual nombre (sin
  // mayúsculas ni tildes); los que tienen porciones y no están se agregan según su hora; en los que solo tiene el otro, las
  // porciones quedan en blanco. Las opciones del menú no cambian.
  function ppPut(src, d) {
    const key = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(), used = new Set();
    src.meals.forEach((m) => {
      const por = ppClean(m.por), has = Object.keys(por).length, tm = d.meals.find((x) => !used.has(x) && key(x.name) === key(m.name));
      if (tm) { used.add(tm); if (has) tm.por = por; else delete tm.por; }
      else if (has) { const nm = newMeal(m.name, m.time || '', 0); nm.por = por; ppInsert(d, nm); used.add(nm); }
    });
    d.meals.forEach((x) => { if (!used.has(x)) delete x.por; });
  }
  // Personas del contexto con Plan (sugerencias de la Lista de compras, alimentos en uso).
  const PEOPLE = () => (PGX() ? S.pg.clients.filter((c) => isPlain(c) && Array.isArray(c.dayTypes)) : S.athletes);
  // Rutas de los campos: @ = S, # = T (transitorio), % = el usuario elegido de Población general; sin prefijo, el atleta activo.
  function rootFor(path) {
    if (path[0] === '@') return [S, path.slice(1)];
    if (path[0] === '#') return [T, path.slice(1)];
    if (path[0] === '%') return [pgActive(), path.slice(1)];
    return [A(), path];
  }
  function getP(path) { const [r, p] = rootFor(path); return p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), r); }
  function setP(path, val) {
    const [r, p] = rootFor(path); const ks = p.split('.'); let o = r;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = val;
  }

  // Generadores de campos
  const vstr = (v) => (v == null ? '' : String(v));
  function I(path, o = {}) {
    const v = o.value !== undefined ? o.value : getP(path);
    const isNum = o.num;
    return `<input class="${o.cls || 'input'}${isNum && o.cls === 'cell' ? ' num' : ''}" ${o.type === 'date' ? 'type="date"' : 'type="text"'} ${isNum ? 'inputmode="decimal" data-type="num"' : ''} data-bind="${path}" ${o.live ? 'data-live' : ''} value="${esc(vstr(v))}" placeholder="${esc(o.ph || '')}" ${o.attrs || ''}>`;
  }
  // Fecha: se elige siempre en un calendario (no se escribe a mano). Se guarda en ISO (aaaa-mm-dd).
  function D(path, id = '') {
    const v = getP(path);
    return `<button type="button" class="input date-btn" ${id ? `id="${id}"` : ''} data-action="openCal" data-cal-path="${path}" aria-haspopup="dialog" title="Elegir fecha en el calendario">${ic('cal', 15)}<span class="${v ? '' : 'date-ph'}">${v ? fmtDate(v) : 'Elegir fecha'}</span></button>`;
  }
  // ---- Calendario emergente ----
  const CAL_M = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  let CAL = null; // { path, y, m, anchor }
  function calHTML() {
    const { y, m, path } = CAL, sel = getP(path) || '', today = todayISO();
    const first = new Date(y, m, 1, 12), lead = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
    const cy = new Date().getFullYear(), years = []; for (let k = cy + 5; k >= 1930; k--) years.push(k);
    let cells = ''; for (let i = 0; i < lead; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) { const v = `${y}-${pad(m + 1)}-${pad(d)}`; cells += `<button type="button" class="cal-d${v === sel ? ' sel' : ''}${v === today ? ' today' : ''}" data-action="calPick" data-v="${v}">${d}</button>`; }
    // Encabezado en dos filas: mes y año escritos completos con flechas; debajo, los selectores para saltar rápido.
    return `<div class="cal-head"><button type="button" class="btn sm ghost icon" data-action="calNav" data-d="-1" aria-label="Mes anterior">${ic('chevL', 16)}</button>
        <div class="cal-title">${CAL_M[m]} ${y}</div>
        <button type="button" class="btn sm ghost icon" data-action="calNav" data-d="1" aria-label="Mes siguiente">${ic('chevR', 16)}</button></div>
      <div class="cal-jump">
        <select class="select cal-sel" id="cal-m" aria-label="Mes">${CAL_M.map((n, i) => `<option value="${i}" ${i === m ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <select class="select cal-sel" id="cal-y" aria-label="Año">${years.map((k) => `<option value="${k}" ${k === y ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="cal-grid"><b>L</b><b>M</b><b>M</b><b>J</b><b>V</b><b>S</b><b>D</b>${cells}</div>
      <div class="cal-foot"><button type="button" class="btn xs" data-action="calPick" data-v="${today}">Hoy</button>${sel ? '<button type="button" class="btn xs ghost danger" data-action="calPick" data-v="">Borrar</button>' : ''}<span class="spacer"></span><button type="button" class="btn xs ghost" data-action="calClose">Cerrar</button></div>`;
  }
  function calDraw() {
    let pop = document.getElementById('cal-pop');
    if (!CAL) { pop?.remove(); return; }
    if (!pop) { pop = document.createElement('div'); pop.id = 'cal-pop'; pop.className = 'cal-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Elegir fecha'); document.body.appendChild(pop); }
    pop.innerHTML = calHTML();
    const r = CAL.anchor.getBoundingClientRect(), W = 316, vw = window.innerWidth, vh = window.innerHeight;
    if (vw < 480) { pop.classList.add('sheet'); pop.style.left = ''; pop.style.top = ''; }
    else {
      pop.classList.remove('sheet');
      const h = pop.offsetHeight || 330, left = Math.min(Math.max(8, r.left), vw - W - 8), top = r.bottom + 6 + h > vh - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6;
      pop.style.left = left + 'px'; pop.style.top = top + 'px';
    }
  }
  function maskDate(v) {
    const d = String(v).replace(/\D/g, '').slice(0, 8);
    return d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  }
  function parseDMY(v) {
    const m = String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})$/); if (!m) return null;
    const [dd, mm, yy] = [+m[1], +m[2], +m[3]];
    if (yy < 1900 || yy > 2100) return null;
    const dt = new Date(yy, mm - 1, dd, 12);
    return dt.getFullYear() === yy && dt.getMonth() === mm - 1 && dt.getDate() === dd ? iso(dt) : null;
  }
  function TA(path, o = {}) {
    return `<textarea class="${o.cls || 'textarea'}" data-bind="${path}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}" ${o.attrs || ''}>${esc(vstr(getP(path)))}</textarea>`;
  }
  function SEL(path, opts, o = {}) {
    const v = vstr(getP(path));
    return `<select class="${o.cls || 'select'}" data-bind="${path}" ${o.num ? 'data-type="num"' : ''} ${o.attrs || ''}>${opts.map((x) => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${String(val) === v ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`;
  }
  function F(label, control, hint = '', cls = '') {
    return `<div class="field ${cls}"><label>${label}</label>${control}${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;
  }
  const suffix = (control, s) => `<div class="input-suffix">${control}<span>${s}</span></div>`;

  // =====================================================================
  // Cálculos — requerimientos
  // =====================================================================
  function eff(a) {
    const q = a.q, r = a.req;
    const peso = num(r.peso) ?? num(q.peso);
    let altura = num(r.altura) ?? num(q.altura);
    if (altura && altura < 3) altura *= 100;
    const edad = r.nacimiento ? ageFrom(r.nacimiento) : (num(r.edad) ?? num(q.edad));
    const sexo = r.sexo || q.sexo || 'Masculino';
    const grasa = num(r.grasa) ?? num(q.grasa);
    const ffm = peso != null && grasa != null ? peso * (1 - grasa / 100) : null;
    const fm = peso != null && grasa != null ? peso * grasa / 100 : null;
    return { peso, altura, edad, sexo, grasa, ffm, fm, male: sexo !== 'Femenino' };
  }

  const EQS = [
    { id: 'hb', name: 'Harris-Benedict (Roza y Shizgal, 1984)', ref: 'Revisión de la ecuación original. 168 hombres y 169 mujeres adultos.', need: ['peso', 'altura', 'edad'],
      f: (e) => e.male ? 88.362 + 13.397 * e.peso + 4.799 * e.altura - 5.677 * e.edad : 447.593 + 9.247 * e.peso + 3.098 * e.altura - 4.33 * e.edad },
    { id: 'mifflin', name: 'Mifflin-St Jeor (1990)', ref: '247 mujeres y 251 hombres de 20-77 años. 50% normopeso, 50% sobrepeso u obesidad.', need: ['peso', 'altura', 'edad'],
      f: (e) => 10 * e.peso + 6.25 * e.altura - 5 * e.edad + (e.male ? 5 : -161) },
    { id: 'mifflinMLG', name: 'Mifflin (masa libre de grasa)', ref: 'Variante de Mifflin basada en MLG.', need: ['ffm'], f: (e) => 19.7 * e.ffm + 413 },
    { id: 'owen', name: 'Owen (1986-87)', ref: 'Población adulta general. 44 mujeres (18-65 años) y 60 hombres (18-82 años). Normopeso y obesidad.', need: ['peso'],
      f: (e) => e.male ? 879 + 10.2 * e.peso : 795 + 7.18 * e.peso },
    { id: 'owenMLG', name: 'Owen (masa libre de grasa)', ref: 'Hombres ~20% de grasa; mujeres ~22% de grasa.', need: ['ffm'],
      f: (e) => e.male ? 290 + 22.3 * e.ffm : 334 + 19.7 * e.ffm },
    { id: 'cunningham', name: 'Cunningham (1980)', ref: 'Adultos sanos. Recomendada en atletas con composición corporal conocida.', need: ['ffm'], f: (e) => 500 + 22 * e.ffm },
    { id: 'katch', name: 'Katch-McArdle', ref: 'Basada en masa libre de grasa.', need: ['ffm'], f: (e) => 370 + 21.6 * e.ffm },
    { id: 'tinsleyMLG', name: 'Tinsley (masa libre de grasa)', ref: '27 adultos jóvenes (18-50 años), entrenamiento de fuerza >3 años, ~6 días/semana. Hombres 12,5% / mujeres 19% de grasa.', need: ['ffm'], f: (e) => 25.9 * e.ffm + 284 },
    { id: 'tinsleyKg', name: 'Tinsley (peso corporal)', ref: 'Misma muestra; usa peso total.', need: ['peso'], f: (e) => 24.8 * e.peso + 10 },
    { id: 'haaf', name: 'ten Haaf (2014)', ref: '90 atletas de 18-35 años (ciclistas, nadadores, fuerza, resistencia). ~5 días o 9 h semanales.', need: ['peso', 'altura', 'edad'],
      f: (e) => 11.936 * e.peso + 587.728 * (e.altura / 100) - 8.129 * e.edad + (e.male ? 191.027 : 0) + 29.279 },
    { id: 'haafMLG', name: 'ten Haaf (2014) MLG', ref: 'Misma muestra; usa masa libre de grasa.', need: ['ffm'], f: (e) => 22.771 * e.ffm + 484.264 },
    { id: 'delorenzo', name: 'De Lorenzo (1999)', ref: '51 atletas (~22 años, ~12% grasa). Waterpolo, judo y karate; 3 h/día, 6 días/semana.', need: ['peso', 'altura'], f: (e) => -857 + 9 * e.peso + 11.7 * e.altura },
    { id: 'muller', name: 'Müller (2001)', ref: 'Personas con obesidad tipo II y III (18-61 años).', need: ['peso', 'edad'],
      f: (e) => (0.047 * e.peso + 1.009 * (e.male ? 1 : 0) - 0.01452 * e.edad + 3.21) * 238.85 },
    { id: 'hannon', name: 'Hannon (2020) MLG', ref: '99 jugadores de fútbol de academia Premier League, 12-21 años, 12-22% de grasa.', need: ['ffm'], f: (e) => 1315 + 11.1 * e.ffm },
  ];
  function eqValue(eq, e) { return eq.need.every((k) => e[k] != null) ? eq.f(e) : null; }

  const SEM_MES = 30.44 / 7; // semanas por mes promedio
  // TMB y GET con la ecuación, el factor de actividad y los pasos de Requerimientos, para los datos e (los de eff o los de una etapa).
  function getOf(a, e) {
    const r = a.req, eq = EQS.find((x) => x.id === r.ecuacion);
    const tmb = r.ecuacion === 'manual' ? num(r.tmbManual) : (eq ? eqValue(eq, e) : null);
    const factor = num(r.factor) ?? 1.55;
    const pasos = num(r.pasos) ?? stepsFromQ(a);
    const pasosKcal = e.peso != null && pasos != null ? (2.74 * e.peso * pasos / 2) / 4184 : null;
    let get = tmb != null ? tmb * factor : null;
    if (get != null && r.sumarPasos && pasosKcal) get += pasosKcal;
    return { eq, tmb, factor, pasos, pasosKcal, get };
  }
  function reqCalc(a) {
    const e = eff(a), r = a.req;
    const { eq, tmb, factor, pasos, pasosKcal, get: formula } = getOf(a, e);
    const kcalKg = num(r.kcalKg) ?? 7700;
    // Base de la calculadora (r.getBase): sin el campo, la fórmula; 'obs:<idEtapa>' = el mantenimiento observado de esa
    // etapa (obsMaint). Si ya no se puede calcular (se borró la etapa o le faltan datos), vuelve a la fórmula.
    let get = formula, baseInfo = null;
    if (typeof r.getBase === 'string' && r.getBase.startsWith('obs:')) {
      const st = stagesOf(a), bi = st.findIndex((x) => 'obs:' + x.id === r.getBase), bo = bi >= 0 ? obsMaint(a, st[bi]) : null;
      if (bo && bo.v != null) { get = bo.v; baseInfo = { s: st[bi], i: bi, o: bo }; }
    }
    const objetivo = ENERGY_L[r.objetivo] ? r.objetivo : 'deficit'; // la calculadora es libre: su resultado se trae a cada etapa desde Planificación
    const def = {}; const vol = {}; const mant = {};
    if (e.peso != null) {
      // Déficit: % de pérdida de peso semanal.
      def.pct = num(r.pctDef) ?? 0; def.kgSem = e.peso * def.pct / 100; def.gSem = def.kgSem * 1000; def.kgMes = def.kgSem * SEM_MES;
      def.kcalSem = def.kgSem * kcalKg; def.kcalDia = def.kcalSem / 7;
      def.kcal = get != null ? get - def.kcalDia : null;
      // Volumen: % de aumento de peso semanal o mensual (según la unidad elegida).
      vol.unit = r.volUnit === 'sem' ? 'sem' : 'mes'; vol.pct = num(r.pctVol) ?? 0;
      const kgVol = e.peso * vol.pct / 100;
      vol.kgSem = vol.unit === 'sem' ? kgVol : kgVol / SEM_MES; vol.kgMes = vol.unit === 'sem' ? kgVol * SEM_MES : kgVol;
      vol.pctSem = vol.unit === 'sem' ? vol.pct : vol.pct / SEM_MES; vol.pctMes = vol.unit === 'sem' ? vol.pct * SEM_MES : vol.pct;
      vol.gSem = vol.kgSem * 1000; vol.gMes = vol.kgMes * 1000; vol.kcalSem = vol.kgSem * kcalKg; vol.kcalDia = vol.kcalSem / 7;
      vol.kcal = get != null ? get + vol.kcalDia : null;
      // Mantenimiento: ajuste fino de % de cambio de peso mensual (negativo = pérdida, positivo = ganancia).
      mant.pct = num(r.pctMant) ?? 0; mant.kgMes = e.peso * mant.pct / 100; mant.gMes = mant.kgMes * 1000; mant.kgSem = mant.kgMes / SEM_MES;
      mant.kcalSem = mant.kgSem * kcalKg; mant.kcalDia = mant.kcalSem / 7;
      mant.kcal = get != null ? get + mant.kcalDia : null;
    }
    const obj = objetivo === 'deficit' ? def.kcal : objetivo === 'volumen' ? vol.kcal : (mant.kcal ?? get);
    return { e, eq, tmb, factor, get, formula, baseInfo, pasos, pasosKcal, def, vol, mant, obj, kcalKg, objetivo };
  }
  // Nombre del mantenimiento de la calculadora: el GET o, si se eligió, el observado de una etapa.
  const mName = (rc) => (rc.baseInfo ? `Mantenimiento (observado E${rc.baseInfo.i + 1})` : 'Mantenimiento (GET)');
  const mAbbr = (rc) => (rc.baseInfo ? 'Mant.' : 'GET');
  function objPanel(r, rc) {
    const L = (l, v) => `<div class="stat-line"><span>${l}</span><b>${v}</b></div>`;
    if (rc.objetivo === 'volumen') {
      const v = rc.vol, u = v.unit || 'mes';
      return `<div class="label" style="margin-bottom:8px">Calculadora de volumen</div>
        <div class="seg sm mb8">${[['sem', 'Semanal'], ['mes', 'Mensual']].map(([k, l]) => `<button class="${u === k ? 'active' : ''}" data-action="setVolUnit" data-v="${k}">${l}</button>`).join('')}</div>
        ${F(`% ↑ ${u === 'sem' ? 'semanal' : 'mensual'} del peso`, suffix(I('req.pctVol', { num: true, live: true }), '%'), `Equivale a ${fmt(u === 'sem' ? v.pctMes : v.pctSem, 2)} % ${u === 'sem' ? 'mensual' : 'semanal'}.`)}
        <div class="mt8">
          ${L('kg ↑ semanal', fmt(v.kgSem, 3))}${L('g ↑ semanal', fmt(v.gSem, 1))}
          ${L('kg ↑ mensual', fmt(v.kgMes, 3))}${L('g ↑ mensual', fmt(v.gMes, 1))}
          ${L('kcal ↑ semanal', fmt(v.kcalSem))}${L('kcal ↑ diarias', fmt(v.kcalDia))}
          <div class="stat-line"><span>Kcal a consumir</span><b class="kc">${fmt(v.kcal)}</b></div>
        </div>`;
    }
    if (rc.objetivo === 'mantenimiento') {
      const m = rc.mant, sg = (x) => fmtS(x, 3);
      return `<div class="label" style="margin-bottom:8px">Calculadora de mantenimiento</div>
        ${F('% de cambio mensual del peso', suffix(I('req.pctMant', { num: true, live: true, ph: '0' }), '%'), 'Negativo = pérdida leve · 0 = mantener · positivo = ganancia leve.')}
        <div class="mt8">
          ${L('kg mensual', sg(m.kgMes))}${L('g mensual', m.gMes != null ? fmtS(Math.round(m.gMes), 0) : '—')}
          ${L('kg semanal', sg(m.kgSem))}
          ${L(`kcal diarias vs ${rc.baseInfo ? 'la base' : 'GET'}`, m.kcalDia != null ? fmtS(Math.round(m.kcalDia), 0) : '—')}
          <div class="stat-line"><span>Kcal a consumir</span><b class="kc">${fmt(m.kcal ?? rc.get)}</b></div>
        </div>`;
    }
    const d = rc.def;
    return `<div class="label" style="margin-bottom:8px">Calculadora de déficit</div>
      ${F('% ↓ semanal del peso', suffix(I('req.pctDef', { num: true, live: true }), '%'), 'Referencia habitual: 0,5–1 % del peso corporal por semana.')}
      <div class="mt8">
        ${L('kg ↓ semanal', fmt(d.kgSem, 3))}${L('g ↓ semanal', fmt(d.gSem, 1))}
        ${L('kg ↓ mensual (aprox.)', fmt(d.kgMes, 3))}
        ${L('kcal ↓ semanal', fmt(d.kcalSem, 1))}${L('kcal ↓ diario', fmt(d.kcalDia, 1))}
        <div class="stat-line"><span>Kcal a consumir</span><b class="kc">${fmt(d.kcal)}</b></div>
      </div>`;
  }
  function stepsFromQ(a) { const s = String(a.q.pasos || '').replace(/[.\s]/g, ''); const n = parseInt(s, 10); return isFinite(n) ? n : null; }

  // Metas de un tipo de día según la CALCULADORA (Plan › Requerimientos). No se aplican solas: se traen a cada etapa.
  function calcTargets(a, dt, rc) {
    rc = rc || reqCalc(a);
    const peso = rc.e.peso;
    const kcal = dt.kcalMode === 'manual' ? num(dt.kcal) : (rc.obj != null ? Math.round(rc.obj * (1 + (num(dt.ajuste) || 0) / 100)) : null);
    if (kcal == null || peso == null) return { kcal, p: null, c: null, g: null, ok: false };
    const p = (num(dt.protGkg) || 0) * peso;
    const g = dt.fatMode === 'pct' ? kcal * (num(dt.fatPct) || 0) / 100 / 9 : (num(dt.fatGkg) || 0) * peso;
    const c = (kcal - p * 4 - g * 9) / 4;
    return { kcal, p, c, g, ok: true, peso };
  }
  // Peso de referencia de una etapa (macros en g/kg): el peso inicial anotado o, si falta, el promedio de los 7 días
  // previos a la etapa, el de los pesajes de su 1.ª semana o el peso de Requerimientos. skipOwn: sin mirar el anotado.
  function stageRefPeso(a, s, skipOwn = false) {
    const own = skipOwn ? null : num(s && s.pesoInicial);
    if (own != null) return { v: own, src: 'peso inicial de la etapa', auto: false };
    if (s && stageDated(s)) {
      const pre = weightsIn(a, addDays(s.inicio, -7), addDays(s.inicio, -1));
      if (pre.length) return { v: mean(pre), src: 'promedio de los 7 días previos a la etapa', auto: true };
      const w1 = weightsIn(a, s.inicio, addDays(s.inicio, 6));
      if (w1.length) return { v: mean(w1), src: 'promedio de los pesajes de su 1.ª semana', auto: true };
    }
    return { v: eff(a).peso, src: 'peso de Requerimientos', auto: true };
  }
  // Mantenimiento (GET) estimado de una etapa: la ecuación, el factor de actividad y los pasos de Requerimientos con el peso
  // de referencia de la etapa (stageRefPeso) y su % de grasa inicial si está anotado (si no, el de Requerimientos). Así el
  // GET de una etapa antigua no usa el peso de hoy. → { v, peso, src, tmb, factor, pk } o null (tmb, factor y pk = kcal de los
  // pasos si se suman al GET: el cálculo que se muestra en Panel › Por etapa).
  function stageGet(a, s) {
    const rp = stageRefPeso(a, s), e = stageE(a, s, rp.v), G = getOf(a, e);
    return G.get != null ? { v: G.get, peso: e.peso, src: rp.src, tmb: G.tmb, factor: G.factor, pk: a.req.sumarPasos && G.pasosKcal ? G.pasosKcal : null } : null;
  }
  // Datos de Requerimientos para la ecuación con el peso indicado (si falta, el de Requerimientos) y el % de grasa inicial
  // de la etapa si está anotado.
  function stageE(a, s, peso) {
    const e0 = eff(a), grasa = num(s && s.grasaInicial) ?? e0.grasa; peso = peso ?? e0.peso;
    return Object.assign({}, e0, { peso, grasa, ffm: peso != null && grasa != null ? peso * (1 - grasa / 100) : null, fm: peso != null && grasa != null ? (peso * grasa) / 100 : null });
  }
  // Calorías del plan de una etapa: las de cada tipo de día, el promedio de la semana (con 2 o más tipos: cada día con su
  // tipo según los días de entrenamiento de la etapa o, si no tiene, la semana del plan) y la diferencia con su GET estimado.
  function stageKcal(a, s) {
    const dts = a.dayTypes || [], { train, rest } = trainRest(a);
    const types = dts.map((dt) => ({ dt, kcal: stageTargets(a, s, dt).kcal })).filter((x) => x.kcal != null);
    let avg = null, nTrain = null, days = null, wp = null;
    if (dts.length > 1) {
      const own = (s.diasEntreno || []).length; wp = own ? { src: 'etapa' } : weekPlan(a); days = own ? DOW_L.map((_, d) => (s.diasEntreno.includes(d) ? train : rest)) : wp && wp.days;
      const v = days ? days.map((dt) => stageTargets(a, s, dt).kcal) : [];
      if (v.length === 7 && v.every((y) => y != null)) { avg = v.reduce((p, q) => p + q, 0) / 7; nTrain = days.filter((dt) => dt === train).length; }
    } else if (types.length) avg = types[0].kcal;
    const get = stageGet(a, s), diff = avg != null && get ? avg - get.v : null;
    // days / wp: el tipo de cada día de la semana y de dónde sale (wp.src: 'etapa' = días de entrenamiento de la etapa; si no, el de weekPlan).
    return { s, types, avg, nTrain, days, wp, multi: dts.length > 1, get, diff, pct: diff != null ? (diff / get.v) * 100 : null };
  }
  // Mantenimiento observado de una etapa: las kcal promedio del plan (stageKcal) corregidas por el cambio de peso, con la
  // tendencia (mínimos cuadrados) de los pesajes de sus últimas 4 semanas hasta hoy, sin la semana 1 (agua y glucógeno):
  // kcal − kg por día × kcal por kg. Supone que comió lo del plan. Necesita 6 pesajes en al menos 2 semanas (13 días).
  // → { v, avg, kgSem, tissue, kk, from, to, n, closed, pF (peso de los últimos 7 días), gF (la fórmula con ese peso) }
  // o { why: 'next' (aún no empieza) | 'kcal' (faltan las kcal del plan) | 'few' (faltan pesajes), n }.
  function obsMaint(a, s, today = todayISO()) {
    if (!stageDated(s) || s.inicio > today) return { why: 'next' };
    const k = stageKcal(a, s); if (k.avg == null) return { why: 'kcal' };
    const to = s.fin < today ? s.fin : today, lo = addDays(s.inicio, 7), f = addDays(to, -27), from = f > lo ? f : lo, pts = [];
    for (let d = from; d <= to; d = addDays(d, 1)) { const v = num(dailyOf(a, d).peso); if (v != null) pts.push([daysBetween(from, d), v]); }
    if (pts.length < 6 || pts[pts.length - 1][0] - pts[0][0] < 13) return { why: 'few', n: pts.length };
    const mx = mean(pts.map((q) => q[0])), my = mean(pts.map((q) => q[1]));
    const slope = pts.reduce((t, [x, y]) => t + (x - mx) * (y - my), 0) / pts.reduce((t, [x]) => t + (x - mx) ** 2, 0);
    const kk = num(a.req.kcalKg) ?? 7700, tissue = -slope * kk, last = weightsIn(a, addDays(to, -6), to);
    const pF = last.length ? mean(last) : my + slope * (daysBetween(from, to) - mx);
    return { v: k.avg + tissue, avg: k.avg, kgSem: slope * 7, tissue, kk, from, to, n: pts.length, closed: s.fin < today, pF, gF: getOf(a, stageE(a, s, pF)).get };
  }
  // «bajó 0,44 kg/sem» (etapa terminada) o «sube 0,18 kg/sem» (en curso).
  const obsTxt = (o) => (Math.abs(o.kgSem) < 0.005 ? 'peso estable' : `${o.kgSem < 0 ? (o.closed ? 'bajó' : 'baja') : o.closed ? 'subió' : 'sube'} ${fmt(Math.abs(o.kgSem), 2)} kg/sem`);
  // El mantenimiento observado de la etapa anterior (la última que terminó antes de que empiece s). → { s, i, o } o null.
  function prevObs(a, s) {
    const all = stagesOf(a), p = all.filter((x) => x !== s && stageDated(x) && x.fin < s.inicio).sort((x, y) => (x.fin < y.fin ? 1 : -1))[0];
    const o = p ? obsMaint(a, p) : null; return o && o.v != null ? { s: p, i: all.indexOf(p), o } : null;
  }
  // Requerimientos que una ETAPA tiene anotados para un tipo de día: s.reqs = { idTipoDeDía: { kcal, p, c, g } } (macros en gramos).
  // Con s.macroMode = 'gkg' los macros se anotan en g/kg de peso ({ pk, ck, gk }): los gramos salen del peso de referencia
  // de la etapa y las kcal se calculan solas (P × 4 + C × 4 + G × 9).
  function stageTargets(a, s, dt) {
    const r = s && isPlain(s.reqs) && isPlain(s.reqs[dt.id]) ? s.reqs[dt.id] : {};
    if (s && s.macroMode === 'gkg') {
      const peso = stageRefPeso(a, s).v, gr = (x) => (x != null && peso != null ? x * peso : null);
      const p = gr(num(r.pk)), c = gr(num(r.ck)), g = gr(num(r.gk)), ok = p != null && c != null && g != null;
      return { kcal: ok ? p * 4 + c * 4 + g * 9 : null, p, c, g, ok, peso, gkg: true };
    }
    const kcal = num(r.kcal), p = num(r.p), c = num(r.c), g = num(r.g);
    return { kcal, p, c, g, ok: kcal != null && p != null && c != null && g != null, peso: eff(a).peso };
  }
  const stageHasReqs = (a, s) => !!s && (a.dayTypes || []).some((dt) => stageTargets(a, s, dt).ok);
  // ¿La etapa tiene algún requerimiento anotado (aunque esté incompleto)?
  const stageReqsAny = (a, s) => !!s && isPlain(s.reqs) && (a.dayTypes || []).some((dt) => isPlain(s.reqs[dt.id]) && Object.values(s.reqs[dt.id]).some((v) => num(v) != null));
  // Requerimientos de la etapa en una línea, tal como se anotaron (g/kg o gramos), para avisos.
  const stageReqLine = (a, s, dt) => { const r = (isPlain(s.reqs) && s.reqs[dt.id]) || {}, v = (x, d = 0) => (num(x) != null ? fmt(num(x), d) : '—');
    return s.macroMode === 'gkg' ? `P ${v(r.pk, 2)} · C ${v(r.ck, 2)} · G ${v(r.gk, 2)} g/kg` : `${v(r.kcal)} kcal · P ${v(r.p)} g · C ${v(r.c)} g · G ${v(r.g)} g`; };
  // Metas del plan para un tipo de día: las de la etapa indicada o, si no se indica, las de la etapa vigente.
  function dayTargets(a, dt, s) {
    if (dt._t) return dt._t; // plan publicado al cliente: metas ya resueltas por el coach
    if (s === undefined) { const cs = currentStage(a); s = cs ? cs.s : null; }
    return stageTargets(a, s, dt);
  }
  // Etapa cuyas metas se ven en el Menú diario: la elegida ahí (a.ui.menuStage) o, si no hay, la vigente. → { s, i } o null.
  function menuStageOf(a) {
    const st = stagesOf(a), k = st.findIndex((s) => s.id && s.id === (a.ui && a.ui.menuStage) && stageFull(s));
    return k >= 0 ? { s: st[k], i: k } : currentStage(a);
  }
  // Metas de un tipo de día en el Menú diario, la Distribución y el documento (minuta y distribución): las de la etapa elegida
  // en el Menú diario. El plan publicado al cliente trae las suyas (dt._t).
  function menuTargets(a, dt) { const ms = menuStageOf(a); return dayTargets(a, dt, ms ? ms.s : null); }
  // Aviso para el coach: de qué etapa son las metas (y si no es la vigente).
  function menuStageNote(a) {
    const ms = menuStageOf(a), cur = currentStage(a); if (!ms) return '';
    return `<span class="ms-note small">Metas de <b>E${ms.i + 1} «${esc(ms.s.tipo)}»</b>, la etapa elegida en el <a href="#/plan/menu">Menú diario</a>${cur && cur.s !== ms.s ? ` <span class="pill warn">No es la vigente (E${cur.i + 1})</span>` : ''}</span>`;
  }
  // Macros de entrenamiento y descanso según los requerimientos de una etapa (sin indicar: la vigente).
  function planMacros(a, s) {
    const tr = a.dayTypes.find((d) => /entren/i.test(d.name)) || a.dayTypes[0];
    const rs = a.dayTypes.find((d) => /descans/i.test(d.name)) || a.dayTypes[1] || a.dayTypes[0];
    return { E: tr ? macroStr(dayTargets(a, tr, s)) : '', D: rs ? macroStr(dayTargets(a, rs, s)) : '' };
  }
  const macroStr = (t) => (t && t.ok ? `Kcal: ${Math.round(t.kcal)} · P: ${Math.round(t.p)} g · CHO: ${Math.round(t.c)} g · G: ${Math.round(t.g)} g` : '');

  // Alimentos y menú
  const foodById = (id) => FOODS().find((f) => f.id === id);
  const foodByName = (n) => { const k = String(n || '').trim().toLowerCase(); return k ? FOODS().find((f) => f.name.toLowerCase() === k) : null; };
  // ---- Buscador de alimentos (desplegable propio, con el estilo de la app) ----
  const FD = { el: null, key: null, items: [], idx: 0, typed: false };
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function foodMatches(q) {
    const n = norm(q).trim(), words = n.split(/\s+/).filter(Boolean);
    const list = FOODS().filter((f) => words.every((w) => norm(f.name).includes(w)));
    list.sort((a, b) => (n && norm(a.name).startsWith(n) ? 0 : 1) - (n && norm(b.name).startsWith(n) ? 0 : 1) || a.name.localeCompare(b.name, 'es'));
    return list.slice(0, 80);
  }
  function hl(name, q) {
    const words = norm(q).trim().split(/\s+/).filter(Boolean); if (!words.length) return esc(name);
    const nn = norm(name), marks = new Array(name.length).fill(false);
    words.forEach((w) => { const i = nn.indexOf(w); if (i >= 0) for (let k = i; k < i + w.length; k++) marks[k] = true; });
    let out = '', open = false;
    for (let i = 0; i < name.length; i++) {
      if (marks[i] && !open) { out += '<mark>'; open = true; } else if (!marks[i] && open) { out += '</mark>'; open = false; }
      out += esc(name[i]);
    }
    return out + (open ? '</mark>' : '');
  }
  const ddInput = () => (FD.key ? document.querySelector(`[data-food="${FD.key}"]`) : null);
  function ddOpen(input) {
    if (FD.el && FD.key === input.dataset.food) { ddPos(); return; }
    ddClose(); FD.key = input.dataset.food; FD.typed = false;
    FD.el = document.createElement('div'); FD.el.id = 'food-dd'; FD.el.className = 'food-dd'; FD.el.setAttribute('role', 'listbox');
    FD.el.addEventListener('mousedown', (e) => e.preventDefault());
    FD.el.addEventListener('click', (e) => { const it = e.target.closest('[data-fid]'); if (it) ddPick(foodById(it.dataset.fid)); });
    document.body.appendChild(FD.el);
    input.setAttribute('aria-expanded', 'true');
    ddUpdate();
  }
  function ddUpdate() {
    const input = ddInput(); if (!FD.el || !input) return ddClose();
    const q = FD.typed ? input.value : '', cur = getP(FD.key)?.foodId;
    FD.items = foodMatches(q);
    FD.idx = Math.max(0, FD.items.findIndex((f) => f.id === cur));
    ddDraw(q); ddPos();
  }
  function ddDraw(q = FD.typed ? (ddInput()?.value || '') : '') {
    const cur = getP(FD.key)?.foodId;
    FD.el.innerHTML = FD.items.length
      ? `<div class="fdd-head">${q ? `${FD.items.length}${FD.items.length === 80 ? '+' : ''} ${FD.items.length === 1 ? 'coincidencia' : 'coincidencias'}` : `${FOODS().length} alimentos`} · por porción de intercambio</div>`
        + FD.items.map((f, i) => `<div class="fdd-item ${i === FD.idx ? 'active' : ''}" role="option" aria-selected="${i === FD.idx}" data-fid="${f.id}">
          <div class="fdd-name">${f.id === cur ? `<span class="fdd-check">${ic('check', 13)}</span>` : ''}<span class="fdd-text">${hl(f.name, q)}</span></div>
          <div class="fdd-meta">${f.grp && pgGrp(f.grp) ? `${gChip(f.grp, null, 'xs')} ` : f.grp ? `${esc(f.grp)} · ` : ''}${esc(f.porcion || 'Porción')}${f.gpp ? ` · ${fmt(f.gpp)} ${gU(f)}` : ' · por unidad'}</div>
          <div class="fdd-mac"><span class="kc">${fmt(f.kcal)} kcal</span><span>${macTxt(f)}</span></div></div>`).join('')
      : !FOODS().length ? `<div class="fdd-empty">La base de alimentos${PGX() ? ' de Población general' : ''} está vacía.<br>Agrega alimentos en <b>Base de alimentos</b> para elegirlos en el menú.</div>`
      : `<div class="fdd-empty">Sin coincidencias para “${esc(q)}”.<br>Agrégalo en <b>Base de alimentos</b> para usarlo en el menú.</div>`;
    FD.el.querySelector('.fdd-item.active')?.scrollIntoView({ block: 'nearest' });
  }
  function ddPos() {
    const input = ddInput(); if (!FD.el || !input) return ddClose();
    const r = input.getBoundingClientRect(), w = Math.min(Math.max(r.width, 380), window.innerWidth - 16);
    const h = Math.min(340, FD.el.scrollHeight), below = window.innerHeight - r.bottom;
    const top = below < h + 12 && r.top > below ? r.top - h - 6 : r.bottom + 6;
    Object.assign(FD.el.style, { top: `${Math.round(top)}px`, left: `${Math.round(clamp(r.left, 8, window.innerWidth - w - 8))}px`, width: `${Math.round(w)}px` });
  }
  function ddClose() {
    ddInput()?.setAttribute('aria-expanded', 'false');
    FD.el?.remove(); FD.el = null; FD.key = null; FD.items = [];
  }
  function ddPick(f) {
    if (!f || !FD.key) return;
    const key = FD.key, line = getP(key); line.foodId = f.id; line.foodName = f.name;
    const inp = ddInput(); if (inp) { inp.value = f.name; inp.blur(); }
    ddClose(); save(); render();
    const por = document.querySelector(`[data-food="${key}"]`)?.closest('tr')?.querySelector('[data-bind$=".porciones"]');
    if (por) { por.focus(); por.select(); }
  }
  function lineCalc(l) {
    const f = foodById(l.foodId); const por = num(l.porciones) ?? 0;
    if (!f) return { f: null, kcal: 0, p: 0, c: 0, g: 0, gramos: null };
    return { f, kcal: f.kcal * por, p: f.p * por, c: f.c * por, g: f.g * por, gramos: f.gpp ? f.gpp * por : null };
  }
  // ---- Medida casera, gramos y porciones (Población general) ----
  // En Población general cada alimento de la base es 1 porción de intercambio: porción en g o ml (gpp) y medida casera
  // (porcion, «½ taza»). Una línea del menú guarda solo las porciones; los gramos y la medida salen en la misma proporción
  // (Avena ½ taza 35 g × 1,5 = ¾ taza 52,5 g). Editar cualquiera de los tres cambia los otros dos.
  const QF = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
  const QRX = /(\d+)\s+(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+)\s*([½¼¾⅓⅔⅛⅜⅝⅞])|([½¼¾⅓⅔⅛⅜⅝⅞])|(\d+(?:[.,]\d+)?)/y;
  // Cantidad escrita en la posición i («1 1/2», «3/4», «1½», «½», «1,5»): { v, end } o null.
  function qtyAt(s, i = 0) {
    QRX.lastIndex = i; const r = QRX.exec(s); if (!r) return null;
    const v = r[1] ? +r[1] + r[2] / r[3] : r[4] ? r[4] / r[5] : r[6] ? +r[6] + QF[r[7]] : r[8] ? QF[r[8]] : +r[9].replace(',', '.');
    return v > 0 && isFinite(v) ? { v, end: QRX.lastIndex } : null;
  }
  // Número para una medida casera: con fracciones de cocina (1 ½, ¾, ⅓) si calza; si no, con un decimal.
  const QFS = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];
  function fmtQ(v) {
    let w = Math.floor(v + 1e-9); const f = v - w, hit = QFS.find(([x]) => Math.abs(f - x) <= 0.03);
    if (!hit) return fmt(v, 1);
    if (hit[0] === 1) w += 1;
    const fr = hit[0] === 1 ? '' : hit[1];
    return w ? (fr ? `${w} ${fr}` : `${w}`) : fr || '0';
  }
  // Palabras de la medida que cambian con la cantidad (singular → plural, desde 2: «1 ½ taza», «2 tazas»).
  const MQ_PL = Object.fromEntries([['taza', 'tazas'], ['unidad', 'unidades'], ['rebanada', 'rebanadas'], ['galleta', 'galletas'], ['galletón', 'galletones'],
    ['cucharada', 'cucharadas'], ['cucharadita', 'cucharaditas'], ['cda', 'cdas'], ['cdta', 'cdtas'], ['lámina', 'láminas'], ['barra', 'barras'],
    ['cuadradito', 'cuadraditos'], ['rodela', 'rodelas'], ['lata', 'latas'], ['palma', 'palmas'], ['presa', 'presas'], ['clara', 'claras'], ['huevo', 'huevos'],
    ['sachet', 'sachets'], ['scoop', 'scoops'], ['puñado', 'puñados'], ['trozo', 'trozos'], ['diente', 'dientes'], ['vaso', 'vasos'], ['cajita', 'cajitas'],
    ['caja', 'cajas'], ['tortilla', 'tortillas'], ['palta', 'paltas'], ['chica', 'chicas'], ['chico', 'chicos'], ['grande', 'grandes'], ['regular', 'regulares'],
    ['pequeña', 'pequeñas'], ['pequeño', 'pequeños'], ['mediana', 'medianas'], ['mediano', 'medianos'], ['delgada', 'delgadas'], ['colmada', 'colmadas'],
    ['normal', 'normales'], ['u', 'u'], ['u.', 'u.'], ['unid.', 'unid.'], ['reb', 'reb']].flatMap(([a, b]) => [[a, [a, b]], [b, [a, b]]]));
  function medWords(rest, v) {
    const pl = v >= 2 - 1e-9; let out = '', s = rest;
    if (v >= 1 - 1e-9) s = s.replace(/^(\s+)de\s+/i, '$1'); // «¾ de taza» × 2 → «1 ½ taza»
    for (;;) {
      const r = /^(\s+)(\S+)/.exec(s); if (!r) break;
      const w = MQ_PL[r[2].toLowerCase()]; if (!w) break;
      const nw = w[pl ? 1 : 0], cap = r[2][0] !== r[2][0].toLowerCase();
      out += r[1] + (cap ? nw[0].toUpperCase() + nw.slice(1) : nw); s = s.slice(r[0].length);
    }
    return out + s;
  }
  function medPart(s, k) {
    const a = qtyAt(s, 0); if (!a) return null;
    let out = fmtQ(a.v * k), i = a.end, v = a.v * k;
    const rg = /^\s*[-–]\s*/.exec(s.slice(i)), b = rg ? qtyAt(s, i + rg[0].length) : null; // rango «3-4 cuadraditos»
    if (b) { out += `-${fmtQ(b.v * k)}`; i = b.end; v = b.v * k; }
    let rest = s.slice(i);
    const o = /\s+o\s+/.exec(rest); let tail = ''; // «1 grande o 2 chicas»
    if (o) { const sub = medPart(rest.slice(o.index + o[0].length), k); tail = o[0] + (sub != null ? sub : rest.slice(o.index + o[0].length)); rest = rest.slice(0, o.index); }
    return out + medWords(rest, v) + tail;
  }
  // Medida casera de 1 porción llevada a k porciones («1/2 taza», 1,5 → «¾ taza»). Sin número al comienzo: «1 ½ × Rebanada de 3 cm».
  function medScale(med, k) {
    const s = String(med || '').trim(); if (!s || !(k > 0)) return '';
    const r = medPart(s, k); if (r != null) return r;
    return Math.abs(k - 1) < 1e-9 ? s : `${fmtQ(k)} × ${s}`;
  }
  const fG = (v) => fmt(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1); // gramos con un decimal si hace falta
  // Línea de Población general: alimento, porciones (k), gramos y medida casera en la misma proporción.
  function pgLine(l) {
    const f = foodById(l.foodId), k = num(l.porciones);
    if (!f) return { f: null, k, gr: null, med: '', u: 'g' };
    return { f, k, u: gU(f), gr: f.gpp && k ? f.gpp * k : null, med: f.porcion && k ? medScale(f.porcion, k) : '' };
  }
  // Cantidad que se imprime: «¾ taza (52,5 g)»; sin alimento de la base, lo escrito. Una indicación escrita antes se suma al final.
  function pgQty(l) {
    const x = pgLine(l), c = String(l.cantidad || '').trim();
    const t = x.med && x.gr != null ? `${x.med} (${fG(x.gr)} ${x.u})` : x.med || (x.gr != null ? `${fG(x.gr)} ${x.u}` : '');
    return t && c ? `${t} · ${c}` : t || c;
  }
  const lineQty = (l) => (PGX() ? pgQty(l) : String((l && l.cantidad) || '')); // cantidad de una línea en la minuta y el recetario
  // Porciones de cada grupo en unas líneas (con sus siglas del PDF). Los alimentos sin grupo no cuentan.
  function pgPorOf(lines) {
    const n = {};
    (lines || []).forEach((l) => { const f = foodById(l.foodId), k = num(l.porciones); if (!f || !f.grp || !(k > 0)) return; const id = pgCode(f.grp); n[id] = (n[id] || 0) + k; });
    return n;
  }
  // Orden y nombre de los macros en el Menú diario: atletas P · C · G; Población general P · L · C (lípidos), como su material.
  const MKS = () => (PGX() ? [['p', 'kp', 'P', 'Proteínas', '--c-p'], ['g', 'kg', 'L', 'Lípidos', '--c-g'], ['c', 'kcarb', 'C', 'Carbohidratos', '--c-c']]
    : [['p', 'kp', 'P', 'Proteínas', '--c-p'], ['c', 'kcarb', 'C', 'Carbohidratos', '--c-c'], ['g', 'kg', 'G', 'Grasas', '--c-g']]);
  const macTxt = (x, d = 1, u = '') => MKS().map(([k, c, l]) => `<span class="${c}">${l} ${fmt(x[k], d)}${u}</span>`).join(' · ');
  // Dónde sale un alimento de Población general en la pestaña Intercambio de porciones (campo ex del alimento).
  const EX_TAB = [['', '—'], ['L', 'Lista'], ['S', 'S.O.S.']];
  // Fichas de porciones por grupo, en el orden de la tabla del Plan de alimentación («1,5 CER» «1 FRT»).
  const porChips = (n, cls = '') => ppGroups().filter((g) => n[g.id]).map((g) => gChip(g.id, fPor(Math.round(n[g.id] * 100) / 100), cls)).join('');
  // ---- Opciones por pasos ----
  // Una opción por pasos tiene listas (Carbohidratos, Proteínas, Ensaladas, Frutas…, editables) y en cada lista varias fuentes
  // (uno o más alimentos). El atleta elige una fuente de cada lista; en el plan cuenta la fuente marcada con ★ en cada lista.
  // o.steps = [{ id, name, macro: 'c'|'p'|'g'|'kcal' (con qué se comparan sus fuentes), sel, items: [{ id, foods: [línea…] }] }].
  // Sin o.steps la opción es la de siempre (o.foods); en una opción por pasos o.foods queda vacío.
  const isSteps = (o) => !!o && Array.isArray(o.steps);
  const stepItems = (st) => (Array.isArray(st && st.items) ? st.items : []);
  const stepSelIdx = (st) => clamp(Math.round(+((st && st.sel) || 0)) || 0, 0, Math.max(0, stepItems(st).length - 1));
  const lineHas = (l) => !!(l && (l.foodId || String(l.foodName || '').trim()));
  // Líneas que cuentan en el aporte: las de la opción o, por pasos, las de la fuente ★ de cada lista.
  const optLines = (o) => (isSteps(o) ? o.steps.flatMap((st) => { const it = stepItems(st)[stepSelIdx(st)]; return (it && it.foods) || []; }) : (o && o.foods) || []);
  // Todas las líneas (por pasos, las de todas las fuentes): para saber si hay algo que imprimir o si un alimento se usa.
  const optAllLines = (o) => (isSteps(o) ? o.steps.flatMap((st) => stepItems(st).flatMap((it) => it.foods || [])) : (o && o.foods) || []);
  function linesTotals(ls) {
    const t = { kcal: 0, p: 0, c: 0, g: 0 };
    (ls || []).forEach((l) => { const x = lineCalc(l); t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.g += x.g; });
    return t;
  }
  function optTotals(o) { return linesTotals(optLines(o)); }
  const STEP_DEFAULTS = [['Carbohidratos', 'c'], ['Proteínas', 'p'], ['Ensaladas', 'kcal'], ['Frutas', 'c']];
  const STEP_MACROS = [['c', 'Carbohidratos'], ['p', 'Proteínas'], ['g', 'Grasas'], ['kcal', 'Kcal']];
  const newStepItem = () => ({ id: uid(), foods: [{ foodId: null, foodName: '', cantidad: '', porciones: 1 }] });
  const newStep = (name = 'Nueva lista', macro = 'kcal') => ({ id: uid(), name, macro, sel: 0, items: [newStepItem()] });
  const newStepsOption = () => Object.assign(newOption(), { steps: STEP_DEFAULTS.map(([n, m]) => newStep(n, m)) });
  // ¿Opción sin nada anotado? (una opción por pasos nunca cuenta como vacía)
  const optEmpty = (o) => !o.title && !o.image && !(o.foods || []).length && !o.notes && !isSteps(o);
  // Lo que se imprime de una opción: { foods: [[alimento, cantidad]] } o, por pasos, { steps: [{ name, srcs: [[alimentos, cantidades]] }] }.
  // Una fuente con varios alimentos va en una fila: «Lechuga + Tomate» · «1 taza + 1 unidad».
  function optPrint(o, str = (x) => String(x == null ? '' : x)) {
    const fl = (l) => { const x = lineCalc(l); return [str(x.f ? x.f.name : l.foodName).trim(), str(lineQty(l)).trim()]; };
    if (!isSteps(o)) return { foods: ((o && o.foods) || []).filter(lineHas).map(fl), steps: null };
    const steps = o.steps.map((st) => ({ name: str(st.name).trim() || 'Lista', srcs: stepItems(st).map((it) => (it.foods || []).filter(lineHas).map(fl)).filter((x) => x.length)
      .map((fs) => [fs.map(([n]) => n).join(' + '), fs.some(([, q]) => q) ? fs.map(([, q]) => q || '—').join(' + ') : '']) })).filter((x) => x.srcs.length);
    return { foods: [], steps };
  }
  const stepHead = (x) => `${x.name}${x.srcs.length > 1 ? ' · elige 1' : ''}`;
  // Cantidad para la minuta: el número queda pegado a la palabra que sigue («40 g», «2 unidades», «½ taza», «(5 ml)»), así,
  // si la cantidad no cabe en una línea, se corta entre palabras y nunca deja «40» en una línea y «g» en la siguiente.
  const qtyKeep = (c) => String(c || '').replace(/(\d+(?:[.,]\d+)?(?:\/\d+)?|[½¼¾⅓⅔⅛])[ \t]+(?=\S)/g, '$1\u00a0');
  function dayTotals(dt) {
    const t = { kcal: 0, p: 0, c: 0, g: 0 };
    dt.meals.forEach((m) => { const o = m.options[m.sel] || m.options[0]; const x = optTotals(o); t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.g += x.g; });
    return t;
  }
  const adq = (v, t) => (t ? (v / t) * 100 : null);
  // Barra de adecuación (Distribución y total del día del Menú diario): llega hasta el 125 % de la meta, con la zona
  // adecuada (95 – 105 %) rayada y una marca en el 100 %. c: color del macro.
  const ADQ_MAX = 125;
  const adqBar = (p, c) => `<div class="progress vs"${c ? ` style="--c:${c}"` : ''} aria-hidden="true"><i class="vs-ok" style="left:${(95 / ADQ_MAX) * 100}%;width:${(10 / ADQ_MAX) * 100}%"></i><span style="width:${((clamp(p || 0, 0, ADQ_MAX) / ADQ_MAX) * 100).toFixed(1)}%"></span><i class="vs-100" style="left:${(100 / ADQ_MAX) * 100}%"></i></div>`;
  function adqCls(p) { if (p == null) return 'muted'; const d = Math.abs(p - 100); return d <= 5 ? 'sum-ok' : d <= 10 ? 'kc' : 'sum-bad'; }

  // =====================================================================
  // Cálculos — seguimiento
  // =====================================================================
  const cfgOf = (a) => a.tracking.config;
  // ---- Semanas del seguimiento ----
  // Cada etapa con objetivo y fechas tiene sus propias semanas: la semana 1 empieza el día en que empieza la etapa
  // (bloques de 7 días; la última puede ser más corta). Antes de la primera etapa va la «semana previa» (base para comparar
  // la semana 1) y los días entre etapas forman bloques «sin etapa». Sin etapas con fechas se usa el calendario anterior
  // (desde config.inicio, config.semanas semanas). k = posición de la semana en esta lista.
  // Los datos de cada semana (fotos, macros, ajustes…) se guardan por la fecha en que empieza: tracking.weeks['aaaa-mm-dd'].
  const TLC = new WeakMap();
  function timeline(a) {
    const c = cfgOf(a), st = stagesOf(a).filter(stageDated);
    const sig = `${st.map((s) => `${s.id}|${s.tipo}|${s.inicio}|${s.fin}`).join('/')}#${c.inicio}#${c.semanas}`;
    const hit = TLC.get(a); if (hit && hit.sig === sig) return hit.tl;
    const tl = [], minD = (x, y) => (x < y ? x : y);
    if (!st.length) {
      const N = clamp(Math.round(num(c.semanas) ?? 12), 1, 104), ini = parseISO(c.inicio) ? c.inicio : mondayOf(todayISO());
      for (let k = 0; k <= N; k++) { const s0 = addDays(ini, 7 * k); tl.push({ start: s0, end: addDays(s0, 6), s: null, j: null, legacy: true }); }
    } else {
      const sorted = st.slice().sort((x, y) => (x.inicio < y.inicio ? -1 : x.inicio > y.inicio ? 1 : x.fin < y.fin ? -1 : 1));
      const first = sorted[0];
      tl.push({ start: addDays(first.inicio, -7), end: addDays(first.inicio, -1), s: null, j: null, pre: true, forS: first });
      let covered = addDays(first.inicio, -1);
      sorted.forEach((s) => {
        for (let g = addDays(covered, 1); g < s.inicio;) { const e = minD(addDays(g, 6), addDays(s.inicio, -1)); tl.push({ start: g, end: e, s: null, j: null, gap: true }); g = addDays(e, 1); }
        const n = Math.ceil((daysBetween(s.inicio, s.fin) + 1) / 7);
        for (let j = 0; j < n; j++) { const s0 = addDays(s.inicio, 7 * j); tl.push({ start: s0, end: minD(addDays(s0, 6), s.fin), s, j, n }); }
        if (s.fin > covered) covered = s.fin;
      });
      tl.sort((x, y) => (x.start < y.start ? -1 : x.start > y.start ? 1 : 0));
    }
    tl.forEach((w, k) => { w.k = k; w.days = Array.from({ length: daysBetween(w.start, w.end) + 1 }, (_, i) => addDays(w.start, i)); });
    TLC.set(a, { sig, tl });
    return tl;
  }
  const wkOf = (a, k) => { const tl = timeline(a); return tl[clamp(Math.round(+k) || 0, 0, tl.length - 1)]; };
  const weekCount = (a) => timeline(a).length - 1;
  const weekStart = (a, k) => wkOf(a, k).start;
  const weekDays = (a, k) => wkOf(a, k).days;
  // Nombre de la semana: «Semana 3» (de su etapa), «Semana previa», «Sin etapa» o, sin etapas, «Semana inicial» / «Semana n».
  function weekLabel(a, k) { const w = wkOf(a, k); return w.pre ? 'Semana previa' : w.s ? `Semana ${w.j + 1}` : w.legacy ? (w.k === 0 ? 'Semana inicial' : `Semana ${w.k}`) : 'Sin etapa'; }
  // Con la etapa, para avisos: «E2 · Semana 3».
  function weekName(a, k) { const w = wkOf(a, k); return w.s ? `E${stagesOf(a).indexOf(w.s) + 1} · Semana ${w.j + 1}` : `${weekLabel(a, k)} (${fmtDate(w.start, true)})`; }
  // Posición corta dentro de la etapa: «3/10».
  function weekPos(a, k) { const w = wkOf(a, k); return w.pre ? 'Previa' : w.s ? `${w.j + 1}/${w.n}` : w.legacy ? `${w.k}/${weekCount(a)}` : 'Sin etapa'; }
  // «Semana 3/10», «Semana previa» o «Sin etapa».
  function posTxt(a, k) { const w = wkOf(a, k); return w.s || w.legacy ? `Semana ${weekPos(a, k)}` : weekLabel(a, k); }
  const isBase = (a, k) => { const w = wkOf(a, k); return !!(w.pre || (w.legacy && w.k === 0)); };
  // Clave de los datos de la semana: la fecha en que empieza (o un dato guardado con otra fecha dentro de la semana).
  function wkKey(a, k) {
    const w = wkOf(a, k), ws = a.tracking.weeks || {};
    if (isPlain(ws[w.start])) return w.start;
    return Object.keys(ws).find((x) => x >= w.start && x <= w.end && isPlain(ws[x])) || w.start;
  }
  const wk = (a, k) => (a.tracking.weeks || {})[wkKey(a, k)] || {};
  const wkP = (a, k) => `tracking.weeks.${wkKey(a, k)}`;
  const dailyOf = (a, d) => a.tracking.daily[d] || {};
  // ---- Etapas del proceso (Plan › Planificación › Configuración del proceso) ----
  // Las fechas de las etapas mandan: arman el calendario del registro diario y del seguimiento semanal,
  // y definen la etapa y el % buscado de cada semana. Una semana marcada a mano con otra etapa genera una alerta.
  const stagesOf = (a) => { const c = cfgOf(a); if (!Array.isArray(c.stages)) c.stages = []; return c.stages; };
  const stageFull = (s) => !!s && !!s.tipo;
  const stageKind = (s) => (GAIN_TYPES.includes(s && s.tipo) ? 'gain' : LOSS_TYPES.includes(s && s.tipo) ? 'loss' : s && s.tipo === REC_TYPE ? 'rec' : 'signed');
  const stageDated = (s) => !!(s && s.tipo && parseISO(s.inicio) && parseISO(s.fin) && s.fin >= s.inicio);
  const dow = (d) => (parseISO(d).getDay() + 6) % 7; // 0 = lunes
  const DOW_L = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], DOW_N = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const stageOfDay = (a, d) => stagesOf(a).find((s) => stageDated(s) && d >= s.inicio && d <= s.fin) || null;
  // Etapa de una semana del seguimiento (null en la semana previa y en los días sin etapa).
  function stageOfWeek(a, k) { return wkOf(a, k).s; }
  // Estado de una etapa según la fecha de hoy: 'now' en curso, 'next' aún no empieza, 'done' terminada, 'none' sin fechas u objetivo.
  const stageState = (s) => { if (!stageDated(s)) return 'none'; const t = todayISO(); return t < s.inicio ? 'next' : t > s.fin ? 'done' : 'now'; };
  // Etapa vigente: la que está en curso; si no hay, la próxima en empezar; si no, la última terminada. Sus requerimientos son las metas del plan.
  function currentStage(a) {
    const st = stagesOf(a).map((s, i) => ({ s, i })).filter((x) => stageDated(x.s));
    return st.find((x) => stageState(x.s) === 'now')
      || st.filter((x) => stageState(x.s) === 'next').sort((x, y) => (x.s.inicio < y.s.inicio ? -1 : 1))[0]
      || st.sort((x, y) => (x.s.fin > y.s.fin ? -1 : 1))[0] || null;
  }
  // Objetivo energético de la calculadora que corresponde a cada objetivo de etapa (solo para la migración).
  const STAGE_ENERGY = { 'Pérdida de grasa': 'deficit', 'Mini cut': 'deficit', Mantenimiento: 'mantenimiento', 'Ganancia de masa muscular': 'volumen', Volumen: 'volumen' };
  const ENERGY_L = { deficit: 'Déficit', mantenimiento: 'Mantenimiento', volumen: 'Volumen' };
  // Lo que la etapa vigente fijaba en la calculadora cuando la bloqueaba (versión anterior): { s, i, objetivo, pct }. Hoy solo lo usa la migración.
  function stageEnergy(a) {
    if (!a || !a.tracking || !isPlain(a.tracking.config)) return null;
    const x = currentStage(a); if (!x) return null;
    const o = STAGE_ENERGY[x.s.tipo]; if (!o) return null;
    const pct = o === 'deficit' ? num(x.s.objetivo) : null;
    return { s: x.s, i: x.i, objetivo: o, pct: pct != null ? Math.abs(pct) : null };
  }
  // % semanal con signo: negativo en etapas de pérdida, positivo en las de ganancia.
  const stageObjNum = (s) => { const v = num(s && s.objetivo); return v == null && s && s.tipo === DIET_BREAK ? 0 : v; }; // el descanso de la dieta, sin meta escrita: mantener
  function stageTarget(s) { const v = stageObjNum(s); if (v == null) return null; const k = stageKind(s); return k === 'gain' ? Math.abs(v) : k === 'loss' ? -Math.abs(v) : v; }
  // Texto del objetivo semanal de una etapa: «1 % semanal de pérdida», «0,25 % semanal de aumento», «mantener el peso»…
  function stageObjTxt(s) {
    if (stageKind(s) === 'rec') { const r = recRange(s); return r ? `Recuperación: ${recRangeTxt(r)}, desde el peso con que terminó la preparación` : ''; }
    if (isGainLvl(s)) { const r = gainRange(s); return r ? `${r.label}: ${gainRangeTxt(r)} de aumento` : ''; }
    if (stageKind(s) === 'loss') {
      const r = rangeOf(s); if (!r) return '';
      const ch = tramosOf(s).map((t) => { const x = rangeOf(t); return x ? `desde la semana ${num(t.desde)}, ${x.label.toLowerCase()}: ${rangeTxt(x)}` : ''; }).filter(Boolean);
      return `${r.label}: ${rangeTxt(r)} semanal de pérdida${ch.length ? `; ${ch.join('; ')}` : ''}`;
    }
    const v = stageObjNum(s); if (v == null) return '';
    const k = stageKind(s);
    if (k !== 'signed') return `${pctTxt(v)} % semanal de ${k === 'gain' ? 'aumento' : 'pérdida'}`;
    return v === 0 ? 'mantener el peso (0 % semanal)' : `${v > 0 ? '+' : '−'}${pctTxt(v)} % semanal (${v > 0 ? 'aumento' : 'pérdida'})`;
  }
  // Campo del objetivo semanal según el tipo de etapa: etiqueta, ejemplo y ayuda.
  const STAGE_OBJ_HINT = {
    'Pérdida de grasa': 'Del peso corporal. Referencia habitual: 0,5–1 %.', 'Mini cut': 'Del peso corporal. En un mini cut suele ser 0,75–1,25 %.',
    'Preparación competencia': 'Del peso corporal. Suele ser 0,5–1 %, más conservador al final.',
    'Ganancia de masa muscular': 'Del peso corporal. Referencia habitual: 0,25–0,5 % (más bajo en atletas avanzados).', Volumen: 'Del peso corporal. Referencia habitual: 0,25–0,5 %.',
    'Reverse diet': 'Del peso corporal. Aumento muy lento: 0–0,25 %. Al terminar una temporada de competencia, considera mejor la etapa «Recuperación post competencia»: salir del déficit de inmediato y subir 5–10 % en 4–8 semanas.',
    [DIET_BREAK]: 'Del peso corporal. Calorías de mantenimiento por 1–2 semanas dentro de una pérdida. Vacío = mantener el peso (0 % ± la tolerancia). La semana 1 no se evalúa: al subir las calorías el peso sube un poco por agua y glucógeno. La pérdida que sigue parte con su semana de ajuste.',
    'Post competencia': 'Del peso corporal. Negativo = pérdida · 0 = mantener · positivo = aumento. Si el atleta terminó la temporada, considera la etapa «Recuperación post competencia» (+5–10 % en 4–8 semanas).',
  };
  function stageObjField(s) {
    const k = stageKind(s);
    if (k === 'loss') return { label: 'Objetivo de pérdida de grasa', ph: s.tipo === 'Mini cut' ? 'Ej.: 1' : 'Ej.: 0,7', hint: STAGE_OBJ_HINT[s.tipo] };
    if (k === 'gain') return { label: 'Objetivo de aumento de peso', ph: 'Ej.: 0,25', hint: STAGE_OBJ_HINT[s.tipo] || 'Del peso corporal.' };
    return { label: 'Cambio de peso semanal buscado', ph: '0', hint: STAGE_OBJ_HINT[s.tipo] || 'Del peso corporal. Negativo = pérdida · 0 = mantener · positivo = aumento.' };
  }
  function weekEtapa(a, k) {
    const own = wk(a, k).etapa; if (own) return own;
    const s = stageOfWeek(a, k); if (s) return s.tipo;
    if (wkOf(a, k).pre) return 'Previa a la etapa';
    return stagesOf(a).some(stageDated) ? 'Sin etapa' : (cfgOf(a).etapa || '');
  }
  // Semana marcada a mano con una etapa distinta de la que dicen las fechas de las etapas.
  function etapaMismatch(a, k) { const own = wk(a, k).etapa, s = stageOfWeek(a, k); return own && s && own !== s.tipo ? s : null; }
  function mismatchWeeks(a) { const out = []; for (let k = 0; k <= weekCount(a); k++) { const s = etapaMismatch(a, k); if (s) out.push({ k, own: wk(a, k).etapa, s }); } return out; }
  // Semanas con un % buscado puesto a mano que no es la meta de su etapa (en las de pérdida, cualquier valor manual).
  function manualBuscadoWeeks(a) {
    const out = [];
    for (let k = 1; k <= weekCount(a); k++) {
      const own = num(wk(a, k).buscado), s = stageOfWeek(a, k); if (own == null || !s || isGainLvl(s) || stageKind(s) === 'rec') continue; // esas etapas no usan % buscado
      if (stageKind(s) === 'loss') { const r = stageRange(s, wkOf(a, k).j); out.push({ k, own, tgTxt: r ? rangeTxt(r) : 'sin rango' }); continue; }
      const tg = stageTarget(s); if (tg != null && own !== tg) out.push({ k, own, tgTxt: `${fmtS(tg)} %` });
    }
    return out;
  }
  // Duración contando el primer y el último día: «12 semanas», «5 semanas y 3 días»…
  function stageDur(s) {
    if (!stageDated(s)) return '';
    const d = daysBetween(s.inicio, s.fin) + 1, w = Math.floor(d / 7), r = d % 7, pl = (n, a1, a2) => `${n} ${n === 1 ? a1 : a2}`;
    return w && r ? `${pl(w, 'semana', 'semanas')} y ${pl(r, 'día', 'días')}` : w ? pl(w, 'semana', 'semanas') : pl(r, 'día', 'días');
  }
  // Calendario del seguimiento = desde el primer día de la primera etapa hasta el último de la última.
  // Si cambia el inicio, los datos de cada semana (fotos, % buscado manual, etapa…) se mueven con sus fechas.
  function syncTimeline(a) {
    if (!a || !a.tracking || !isPlain(a.tracking.config)) return;
    const c = a.tracking.config, st = (Array.isArray(c.stages) ? c.stages : []).filter(stageDated);
    if (!st.length) return;
    const ini = st.map((s) => s.inicio).sort()[0], end = st.map((s) => s.fin).sort().pop();
    const N = clamp(Math.ceil((daysBetween(ini, end) + 1) / 7) - 1, 1, 104);
    // Datos guardados por número de semana (antes de guardarlos por fecha): se mueven con sus fechas.
    if (!c.weeksByDate && parseISO(c.inicio) && c.inicio !== ini) {
      const shift = Math.round(daysBetween(c.inicio, ini) / 7);
      if (shift) {
        const w = a.tracking.weeks || {}, out = {};
        Object.keys(w).forEach((k) => { const n = parseInt(k, 10); out[isNaN(n) ? k : String(n - shift)] = w[k]; });
        a.tracking.weeks = out;
      }
    }
    c.inicio = ini; c.semanas = N;
  }
  // ---- Lo anotado por semana se mueve con su etapa ----
  // tracking.weeks guarda los datos de cada semana (macros, fotos, ajustes…) por la fecha en que empieza. Al cambiar las
  // fechas de una etapa, sus semanas empiezan otro día: cada dato se lleva a la misma semana de la misma etapa (o a la
  // semana previa a la primera etapa). Si esa semana ya no existe (la etapa se acortó) o ya tiene datos, queda donde estaba.
  const STAGE_DATE_RE = /^tracking\.config\.stages\.\d+\.(inicio|fin)$/;
  let wkSnap = null; // dónde estaba cada dato semanal antes de editar fechas de etapa: { a, slots } (transitorio)
  function weekSlots(a) {
    const tl = timeline(a), out = {};
    Object.keys((a.tracking && a.tracking.weeks) || {}).forEach((key) => {
      const w = tl.find((x) => key >= x.start && key <= x.end); if (!w) return;
      if (w.s) out[key] = { id: w.s.id, s: w.s, j: w.j }; else if (w.pre) out[key] = { pre: true };
    });
    return out;
  }
  function moveWeeks(a, slots) {
    const tl = timeline(a), ws = a.tracking.weeks || {}, moves = [];
    Object.entries(slots).forEach(([key, sl]) => {
      if (!(key in ws)) return;
      const w = sl.pre ? tl.find((x) => x.pre) : tl.find((x) => x.s && (sl.id ? x.s.id === sl.id : x.s === sl.s) && x.j === sl.j);
      if (!w || (key >= w.start && key <= w.end)) return; // sigue en su semana, o esa semana ya no existe
      moves.push([key, w.start]);
    });
    if (!moves.length) return 0;
    const from = new Set(moves.map(([k]) => k)), out = {};
    Object.keys(ws).forEach((k) => { if (!from.has(k)) out[k] = ws[k]; });
    let n = 0;
    moves.forEach(([k, nk]) => { if (out[nk] === undefined) { out[nk] = ws[k]; n++; } else out[k] = ws[k]; }); // no pisa datos de otra semana
    a.tracking.weeks = out;
    return n;
  }
  // Cambia una fecha de etapa (ruta del atleta activo) y mueve lo anotado por semana. Si la fecha se borra, recuerda dónde
  // estaba cada dato hasta que se elija la fecha nueva. Devuelve cuántas semanas se movieron.
  function setStageDate(path, v) {
    const a = A();
    if (!wkSnap || wkSnap.a !== a) wkSnap = { a, slots: weekSlots(a) };
    setP(path, v);
    if (!parseISO(v)) return 0;
    const n = moveWeeks(a, wkSnap.slots); wkSnap = null;
    if (n) toast(`Lo anotado en ${n === 1 ? '1 semana' : `${n} semanas`} (macros, fotos, ajustes…) se movió con la etapa.`);
    return n;
  }
  // Etapas armadas desde la configuración anterior: la etapa configurada cubre el mismo calendario,
  // el mini cut del plan pasa a su etapa y se agregan las que falten (vacías).
  function stagesFromLegacy(t, mc) {
    const c = t.config, N = clamp(Math.round(num(c.semanas) ?? 12), 1, 104), o1 = num(c.obj1);
    const tipo = c.etapa === 'Volumen' ? 'Ganancia de masa muscular' : (c.etapa || 'Pérdida de grasa');
    const first = newStage(tipo, { inicio: parseISO(c.inicio) ? c.inicio : '', fin: parseISO(c.inicio) ? addDays(c.inicio, 7 * (N + 1) - 1) : '',
      pesoInicial: num(c.pesoInicial), pasos: num(c.metaPasos), objetivo: o1 != null ? Math.abs(o1) : null });
    const mini = newStage('Mini cut', isPlain(mc) ? { inicio: mc.inicio || '', fin: mc.termino || '', objetivo: num(mc.pct) } : {});
    return [first, ...['Mini cut', 'Mantenimiento', 'Ganancia de masa muscular'].filter((x) => x !== tipo).map((x) => (x === 'Mini cut' ? mini : newStage(x)))];
  }
  // Conserva el % buscado que cada semana tenía (objetivo inicial y posterior): si el de la etapa no coincide,
  // queda como ajuste manual de esa semana.
  // (Calendario anterior: semana k = 7 días desde config.inicio + 7k; su etapa es la que cubre más días.)
  function keepLegacyTargets(t) {
    const c = t.config, N = clamp(Math.round(num(c.semanas) ?? 12), 1, 104), st = (c.stages || []).filter(stageDated);
    for (let k = 1; k <= N; k++) {
      const w = t.weeks[k]; if (isPlain(w) && num(w.buscado) != null) continue;
      const old = k < (num(c.cambio) ?? 5) ? num(c.obj1) : num(c.obj2);
      const d0 = addDays(c.inicio, 7 * k), days = Array.from({ length: 7 }, (_, i) => addDays(d0, i));
      let s = null, best = 0; st.forEach((x) => { const n = days.filter((d) => d >= x.inicio && d <= x.fin).length; if (n > best) { s = x; best = n; } });
      if (old != null && old !== stageTarget(s)) (t.weeks[k] = isPlain(w) ? w : {}).buscado = old;
    }
  }
  // Antes, los datos de cada semana se guardaban por su número en el calendario (0, 1, 2… desde config.inicio).
  // Ahora se guardan por la fecha en que empieza esa semana, para que sigan a sus fechas aunque cambien las etapas (una sola vez).
  function weeksToDates(t) {
    const c = t.config, ini = parseISO(c.inicio) ? c.inicio : null, out = {};
    Object.keys(t.weeks || {}).forEach((k) => {
      const v = t.weeks[k];
      if (!ini || !/^-?\d+$/.test(k)) { out[k] = v; return; }
      const key = addDays(ini, 7 * parseInt(k, 10));
      out[key] = isPlain(out[key]) && isPlain(v) ? Object.assign({}, v, out[key]) : v;
    });
    t.weeks = out; c.weeksByDate = true;
  }
  const ensureTramos = (c) => (Array.isArray(c.stages) ? c.stages : []).forEach((s) => { if (!Array.isArray(s.tramos)) s.tramos = []; if (s.rango == null) s.rango = ''; });
  // Etapas de pérdida: el % semanal pasa a ser un rango (una sola vez). 1 % → moderado (0,5–1 %); 0,5 % → conservador
  // (0,3–0,5 %); otro valor → personalizado: ese valor ± la tolerancia de la configuración (el mismo criterio de «en ritmo»
  // que tenía). El % anterior queda guardado en la etapa.
  function setStageRanges(c) {
    const tol = num(c.tol) ?? 0.25;
    ensureTramos(c);
    (c.stages || []).forEach((s) => {
      if (stageKind(s) !== 'loss' || s.rango) return;
      const v = num(s.objetivo); if (v == null) return;
      const x = Math.abs(v);
      if (x === 1) s.rango = 'mod'; else if (x === 0.5) s.rango = 'cons';
      else { s.rango = 'pers'; s.rmin = +Math.max(0, x - tol).toFixed(2); s.rmax = +(x + tol).toFixed(2); }
    });
    c.rangos = true;
  }
  // Los objetivos ahora son de cada etapa. La primera vez, los de la antigua sección «Etapa» (a.planif) pasan a la etapa
  // que le correspondía: mismo objetivo y fechas; si no, mismo objetivo; si no, la primera con fechas; si no, la primera.
  function moveObjetivosToStage(a) {
    const st = (a.tracking && a.tracking.config && Array.isArray(a.tracking.config.stages)) ? a.tracking.config.stages : [];
    st.forEach((s) => { if (!Array.isArray(s.objetivos)) s.objetivos = ['']; });
    const pf = a.planif;
    if (!st.length || !isPlain(pf) || pf.movedToStages) return; // se hace una sola vez (la marca queda en a.planif)
    const objs = (Array.isArray(pf.objetivos) ? pf.objetivos : []).map((x) => String(x || '')).filter((x) => x.trim());
    if (objs.length) {
      const target = st.find((s) => s.tipo === pf.objetivo && s.inicio === pf.inicio && s.fin === pf.termino) || st.find((s) => s.tipo === pf.objetivo)
        || st.find(stageDated) || st[0];
      const own = target.objetivos.map((x) => String(x || '')).filter((x) => x.trim());
      target.objetivos = own.concat(objs.filter((o) => !own.includes(o)));
    }
    pf.movedToStages = true;
  }

  // Antes, el % de las etapas de mantenimiento, recomposición, peak week y post competencia se leía siempre como pérdida.
  // Ahora se guarda con signo: los valores anteriores pasan a negativo, para que sigan significando lo mismo (una sola vez).
  function signStageObjs(c) {
    (Array.isArray(c.stages) ? c.stages : []).forEach((x) => { const v = num(x.objetivo); if (v != null && x.tipo && stageKind(x) === 'signed') x.objetivo = -Math.abs(v); });
    c.signedObj = true;
  }
  const roundReq = (t) => ({ kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), g: Math.round(t.g) });
  // Una sola vez, para atletas anteriores a «requerimientos por etapa»: la etapa vigente recibe lo que daba la calculadora,
  // para que el menú, el documento y el seguimiento no queden sin metas. Las demás etapas parten vacías.
  function seedStageReqs(a) {
    const c = a.tracking.config;
    c.stages.forEach((x) => { if (!isPlain(x.reqs)) x.reqs = {}; });
    // Si la etapa vigente fijaba la calculadora y eso ya se había aceptado, la calculadora (ahora libre) conserva esos valores.
    const se = stageEnergy(a);
    if (se && a.req.stageLinked) { a.req.objetivo = se.objetivo; if (se.pct != null) a.req.pctDef = se.pct; }
    const cs = currentStage(a);
    if (cs) { const rc = reqCalc(a); (a.dayTypes || []).forEach((dt) => { const t = calcTargets(a, dt, rc); if (t.ok && !isPlain(cs.s.reqs[dt.id])) cs.s.reqs[dt.id] = roundReq(t); }); }
    c.reqsSeeded = true;
  }
  // Alertas de fechas: etapas invertidas, superpuestas, con días sin etapa, que empiezan a mitad de semana
  // y semanas marcadas con otra etapa en el registro.
  function stageAlerts(a) {
    const out = [], st = stagesOf(a), name = (s) => `«${esc(s.tipo)}» (etapa ${st.indexOf(s) + 1})`;
    st.forEach((s) => { if (s.tipo && parseISO(s.inicio) && parseISO(s.fin) && s.fin < s.inicio) out.push(`${name(s)}: la fecha final es anterior a la inicial.`); });
    const dated = st.filter(stageDated).slice().sort((x, y) => (x.inicio < y.inicio ? -1 : x.inicio > y.inicio ? 1 : 0));
    for (let i = 1; i < dated.length; i++) {
      const p = dated[i - 1], s = dated[i];
      if (s.inicio <= p.fin) out.push(`${name(p)} y ${name(s)} se superponen del ${fmtDate(s.inicio)} al ${fmtDate(s.fin < p.fin ? s.fin : p.fin)}.`);
      else if (daysBetween(p.fin, s.inicio) > 1) { const n = daysBetween(p.fin, s.inicio) - 1; out.push(`Entre ${name(p)} y ${name(s)} quedan ${n} ${n === 1 ? 'día' : 'días'} sin etapa (${fmtDate(addDays(p.fin, 1))} – ${fmtDate(addDays(s.inicio, -1))}).`); }
    }
    dated.forEach((s) => {
      if (stageKind(s) !== 'loss') return;
      if (!rangeOf(s)) out.push(`${name(s)} no tiene rango de pérdida semanal: elige moderado, conservador o personalizado para evaluar sus semanas.`);
      const n = Math.ceil((daysBetween(s.inicio, s.fin) + 1) / 7);
      tramosOf(s).forEach((t) => {
        if (num(t.desde) < 2 || num(t.desde) > n) out.push(`${name(s)}: el cambio de rango «desde la semana ${num(t.desde)}» está fuera de la etapa (debe ser entre la semana 2 y la ${n}).`);
        else if (!rangeOf(t)) out.push(`${name(s)}: al cambio de rango desde la semana ${num(t.desde)} le falta el rango.`);
      });
    });
    dated.forEach((s) => { if (isGainLvl(s) && !gainRange(s)) out.push(`${name(s)} no tiene ritmo de ganancia: elige el nivel de entrenamiento (principiante, intermedio o avanzado) o un ritmo personalizado para evaluar sus semanas.`); });
    const cs = currentStage(a);
    if (cs) { const falt = (a.dayTypes || []).filter((dt) => !stageTargets(a, cs.s, dt).ok).map((dt) => `«${esc(dt.name)}»`);
      if (falt.length) out.push(`A la etapa vigente, ${name(cs.s)}, le faltan los requerimientos de ${falt.join(' y ')}: el menú diario, el documento y el seguimiento no tendrán esas metas.`); }
    const mb = manualBuscadoWeeks(a);
    if (mb.length) out.push(`${mb.length === 1 ? 'Una semana tiene' : `${mb.length} semanas tienen`} un % buscado puesto a mano, distinto a la meta de su etapa: ${mb.slice(0, 6).map((x) => `${weekName(a, x.k)} (${fmtS(x.own)} %; etapa ${x.tgTxt})`).join(', ')}${mb.length > 6 ? '…' : ''}. En esas semanas manda el valor manual.`);
    const mm = mismatchWeeks(a);
    if (mm.length) out.push(`${mm.length === 1 ? 'Una semana está marcada' : `${mm.length} semanas están marcadas`} en el seguimiento con otra etapa que la de estas fechas: ${mm.slice(0, 6).map((x) => `${weekName(a, x.k)} («${esc(x.own)}»; según fechas «${esc(x.s.tipo)}»)`).join(', ')}${mm.length > 6 ? '…' : ''}. El % buscado sigue las fechas de las etapas.`);
    return out;
  }
  function weekWeights(a, k) { return weekDays(a, k).map((d) => num(dailyOf(a, d).peso)).filter((v) => v != null); }
  // Pesos registrados entre dos fechas (incluidas).
  function weightsIn(a, d0, d1) { const out = []; for (let d = d0; d <= d1; d = addDays(d, 1)) { const v = num(dailyOf(a, d).peso); if (v != null) out.push(v); } return out; }
  function pesoInicial(a) { const w0 = timeline(a)[0], s0 = w0 && (w0.forS || w0.s); return num(s0 && s0.pesoInicial) ?? num(cfgOf(a).pesoInicial) ?? num(a.q.peso) ?? num(a.req.peso); }
  function weekAvg(a, k) { const w = weekWeights(a, k); if (w.length) return mean(w); return isBase(a, k) ? pesoInicial(a) : null; }
  // Pesajes mínimos para evaluar una semana (y cada bloque de la media de 7 días): 3, o los días de pesaje de la etapa si son menos.
  const minWeighs = (s) => { const n = ((s && s.diasPeso) || []).length; return n ? Math.min(3, n) : 3; };
  // Bloque de 7 días con pesajes más cercano antes de la fecha d0, desde el bloque «from» y hasta 4 semanas atrás.
  // gap = semanas entre ese bloque y el que empieza en d0 (1 = los 7 días justo anteriores).
  function prevBlock(a, d0, from = 1) {
    for (let g = from; g <= 4; g++) { const v = weightsIn(a, addDays(d0, -7 * g), addDays(d0, -7 * g + 6)); if (v.length) return { avg: mean(v), n: v.length, gap: g }; }
    return null;
  }
  // % de cambio por semana entre dos promedios separados por gap semanas.
  const weeklyPct = (cur, prev, gap = 1) => (gap > 1 ? Math.pow(cur / prev, 1 / gap) - 1 : (cur - prev) / prev) * 100;
  // Promedio con el que se compara una semana: el de los 7 días anteriores a su inicio (la semana anterior de la etapa o,
  // en la semana 1, la semana previa a la etapa). Si ahí no hay pesajes, la semana 1 usa el peso inicial de la etapa y las
  // demás, el bloque de 7 días con pesajes más cercano (hasta 4 semanas atrás; gap > 1, el cambio se lleva a por semana).
  function prevInfo(a, k) {
    if (isBase(a, k)) return null;
    const w = wkOf(a, k);
    if (w.legacy) { const v = weekAvg(a, k - 1); if (v != null) return { v, n: weekWeights(a, k - 1).length || null, gap: 1 }; }
    else {
      const v = weightsIn(a, addDays(w.start, -7), addDays(w.start, -1));
      if (v.length) return { v: mean(v), n: v.length, gap: 1 };
      if (w.s && w.j === 0 && num(w.s.pesoInicial) != null) return { v: num(w.s.pesoInicial), n: null, gap: 1 };
    }
    const pb = prevBlock(a, w.start, 2);
    return pb ? { v: pb.avg, n: pb.n, gap: pb.gap } : null;
  }
  // ---- Meta semanal ----
  // Etapas de pérdida: rango de pérdida semanal (bajo el rango = lento, dentro = adecuado, sobre el rango = rápido).
  // Demás etapas: % buscado con la tolerancia de la configuración.
  const RANGOS = { mod: { label: 'Moderado', min: 0.5, max: 1 }, cons: { label: 'Conservador', min: 0.3, max: 0.5 } };
  const RANGO_OPTS = [['', 'Elige un rango'], ['mod', 'Moderado · 0,5 – 1 %'], ['cons', 'Conservador · 0,3 – 0,5 %'], ['pers', 'Personalizado']];
  // Rango de una definición { rango, rmin, rmax } → { key, label, min, max } (pérdida semanal en %, positiva), o null si está incompleta.
  function rangeOf(r) {
    if (!r) return null;
    if (r.rango === 'pers') {
      const mn = num(r.rmin), mx = num(r.rmax); if (mn == null || mx == null) return null;
      const lo = Math.abs(mn), hi = Math.abs(mx); return hi >= lo ? { key: 'pers', label: 'Personalizado', min: lo, max: hi } : null;
    }
    const R = RANGOS[r.rango]; return R ? { key: r.rango, label: R.label, min: R.min, max: R.max } : null;
  }
  const tramosOf = (s) => (Array.isArray(s && s.tramos) ? s.tramos : []).filter((t) => num(t.desde) != null).slice().sort((x, y) => num(x.desde) - num(y.desde));
  // Rango de la semana j (desde 0) de una etapa de pérdida: el de la etapa o el del último cambio de rango que ya empezó.
  function stageRange(s, j = 0) {
    if (!s || stageKind(s) !== 'loss') return null;
    let src = s; tramosOf(s).forEach((t) => { if (j + 1 >= num(t.desde)) src = t; });
    const r = rangeOf(src); return r && src !== s ? Object.assign(r, { desde: num(src.desde) }) : r;
  }
  const rangeTxt = (r) => (r ? `${pctTxt(r.min)} – ${pctTxt(r.max)} %` : '');
  // ---- Ganancia de masa muscular: ritmo mensual según el nivel de entrenamiento ----
  // Principiante 1–2 %, intermedio 0,5–1,5 % y avanzado hasta 0,5 % del peso al mes. 'sem': % semanal fijo (como antes).
  const NIVELES = { nov: { label: 'Principiante', min: 1, max: 2 }, int: { label: 'Intermedio', min: 0.5, max: 1.5 }, adv: { label: 'Avanzado', min: 0, max: 0.5 } };
  const NIVEL_OPTS = [['', 'Elige un ritmo'], ['nov', 'Principiante · 1 – 2 % al mes'], ['int', 'Intermedio · 0,5 – 1,5 % al mes'], ['adv', 'Avanzado · hasta 0,5 % al mes'], ['pers', 'Personalizado'], ['sem', '% semanal fijo']];
  const isGainLvl = (s) => !!s && MUSCLE_GAIN.includes(s.tipo) && s.nivel !== 'sem';
  function gainRange(s) {
    if (!isGainLvl(s)) return null;
    if (s.nivel === 'pers') { const mn = num(s.gmin), mx = num(s.gmax); return mn != null && mx != null && mx >= mn ? { key: 'pers', label: 'Personalizado', min: mn, max: mx } : null; }
    const N = NIVELES[s.nivel]; return N ? { key: s.nivel, label: N.label, min: N.min, max: N.max } : null;
  }
  const gainRangeTxt = (r, short) => (!r ? '' : `${r.min > 0 ? `${pctTxt(r.min)} – ` : 'hasta '}${pctTxt(r.max)} ${short ? '%/mes' : '% al mes'}`);
  const monthToWeek = (m) => (Math.pow(1 + m / 100, 1 / SEM_MES) - 1) * 100;
  // Ritmo de una semana de ganancia: su promedio frente al de 4 semanas antes (o al de la semana 1 de la etapa mientras no
  // haya 4 semanas), llevado a % al mes. Con menos de 4 semanas de distancia, o con pocos pesajes, es solo una referencia.
  function gainInfo(a, k) {
    const w = wkOf(a, k); if (!w.s || !isGainLvl(w.s) || !w.j) return null;
    const tl = timeline(a), cur = weekWeights(a, k); if (!cur.length) return null;
    let base = [], jb = Math.max(0, w.j - 4);
    for (; jb < w.j; jb++) { const kb = tl.findIndex((x) => x.s === w.s && x.j === jb); base = kb >= 0 ? weekWeights(a, kb) : []; if (base.length) break; }
    if (!base.length) return null;
    const span = w.j - jb, m = minWeighs(w.s), few = cur.length < m || base.length < m;
    return { pct: (Math.pow(mean(cur) / mean(base), SEM_MES / span) - 1) * 100, span, jb, nCur: cur.length, nBase: base.length, m, few, partial: few || span < 4 };
  }
  function judgeGain(x, r) {
    const rt = gainRangeTxt(r), v = Math.round(x * 100) / 100;
    if (v < r.min) return { key: 'slow', label: 'Lento', msg: `Bajo el ritmo de la etapa (${rt}): sube menos de lo buscado. Revísalo junto con la adherencia.` };
    if (v > r.max) return { key: 'warn', label: 'Rápido', msg: `Sobre el ritmo de la etapa (${rt}): sube más rápido de lo buscado, y lo que sobra suele ser grasa.` };
    return { key: 'ok', label: 'Adecuado', msg: `Dentro del ritmo de la etapa (${rt}).` };
  }
  function gainStatus(a, k) {
    const w = wkOf(a, k), r = gainRange(w.s), x = gainInfo(a, k);
    if (!x) return { key: 'none', label: 'Faltan datos', msg: 'No hay pesajes en las semanas anteriores de la etapa para comparar.' };
    const vs = `Semana ${w.j + 1} frente a la semana ${x.jb + 1}: ${fmtS(x.pct)} % al mes`, ref = r ? ` (con estos datos quedaría «${judgeGain(x.pct, r).label}»)` : '';
    if (x.few) return { key: 'none', label: 'Faltan pesajes', msg: `Se necesitan al menos ${x.m} pesajes en esta semana y en la semana ${x.jb + 1} (hay ${x.nCur} y ${x.nBase}). ${vs}; tómalo como referencia${ref}.` };
    if (x.span < 4) return { key: 'none', label: 'En observación', msg: `En una ganancia el ritmo se evalúa con 4 semanas de distancia (el cambio de una semana es más chico que la variación normal del peso). ${vs} (${x.span} ${x.span === 1 ? 'semana' : 'semanas'}); tómalo como referencia${ref}.` };
    if (!r) return { key: 'none', label: 'Sin meta', msg: 'Elige el ritmo de ganancia de la etapa en Plan › Planificación.' };
    const j = judgeGain(x.pct, r); return Object.assign(j, { msg: `${vs}. ${j.msg}` });
  }
  // ---- Recuperación post competencia ----
  // Meta: subir un % total del peso con que terminó la preparación (por defecto 5–10 %) a lo largo de la etapa (4–8 semanas).
  // Lento: va bajo el ritmo mínimo para llegar a la meta (lineal desde el inicio) · Sobre la meta: ya pasó el máximo.
  const recRange = (s) => { const mn = num(s && s.recMin) ?? 5, mx = num(s && s.recMax) ?? 10; return mx >= mn ? { min: mn, max: mx } : null; };
  const recRangeTxt = (r) => (r ? `+${pctTxt(r.min)} – ${pctTxt(r.max)} % en la etapa` : '');
  function recInfo(a, k) {
    const w = wkOf(a, k); if (!w.s || stageKind(w.s) !== 'rec') return null;
    const v = weekWeights(a, k), p0 = stageRefPeso(a, w.s).v, r = recRange(w.s);
    if (!v.length || p0 == null) return null;
    const T = daysBetween(w.s.inicio, w.s.fin) + 1, el = daysBetween(w.s.inicio, w.end) + 1, m = minWeighs(w.s);
    return { cum: (mean(v) / p0 - 1) * 100, p0, n: v.length, m, few: v.length < m, r, low: r ? r.min * el / T : null };
  }
  function judgeRec(x) {
    const r = x.r, rt = recRangeTxt(r), c = Math.round(x.cum * 100) / 100;
    if (!r) return { key: 'none', label: 'Sin meta', msg: 'Revisa el aumento total buscado de la etapa en Plan › Planificación: el máximo no puede ser menor que el mínimo.' };
    if (c > r.max) return { key: 'warn', label: 'Sobre la meta', msg: `Lleva ${fmtS(c)} % desde el peso con que terminó la preparación: ya pasó el máximo planificado (${rt}).` };
    if (c < x.low) return { key: 'slow', label: 'Lento', msg: `Lleva ${fmtS(c)} % y a esta altura debería llevar al menos +${pctTxt(x.low)} % para llegar a la meta (${rt}). Quedarse muy magro retrasa la recuperación (hormonas, apetito y energía).` };
    return { key: 'ok', label: 'Adecuado', msg: `Lleva ${fmtS(c)} % desde el peso con que terminó la preparación (meta: ${rt}).` };
  }
  function recStatus(a, k) {
    const x = recInfo(a, k);
    if (!x) return { key: 'none', label: 'Faltan datos', msg: 'Falta el peso con que terminó la preparación: anota el peso inicial de la etapa.' };
    const j = judgeRec(x);
    return x.few && j.key !== 'none' ? { key: 'none', label: 'Faltan pesajes', msg: `Se necesitan al menos ${x.m} pesajes en la semana para evaluarla (hay ${x.n}). Con los datos que hay lleva ${fmtS(x.cum)} %: quedaría «${j.label}».` } : j;
  }
  // ---- Semana de ajuste ----
  // La 1.ª semana de una pérdida (o de una ganancia) mueve el peso más por agua, glucógeno y volumen de comida que por
  // grasa o músculo: no se evalúa. Si la etapa sigue a otra del mismo sentido (p. ej. pérdida → preparación), no la hay.
  // El descanso de la dieta siempre la tiene (al subir las kcal el peso sube por agua y glucógeno), y la pérdida que viene
  // después también (sigue a una etapa que no es de pérdida).
  function adjWeek(a, w) {
    if (!w || !w.s || w.j !== 0) return false;
    if (w.s.tipo === DIET_BREAK) return true;
    const kd = stageKind(w.s); if (kd !== 'loss' && kd !== 'gain') return false;
    const prev = stagesOf(a).filter((x) => x !== w.s && stageDated(x) && x.fin < w.s.inicio && daysBetween(x.fin, w.s.inicio) <= 15).sort((x, y) => (x.fin < y.fin ? 1 : -1))[0];
    return !(prev && stageKind(prev) === kd);
  }
  // Estado de la semana de ajuste. Si el peso no se movió hacia donde debía, las kcal probablemente no generan el déficit
  // (o superávit) esperado: se sugiere el ajuste inicial (factor de actividad ± 0,2 o kcal ± 10 %).
  function adjStatus(a, w, x) {
    if (w.s.tipo === DIET_BREAK) {
      const b = 'Semana de ajuste: al subir las calorías a mantenimiento el peso suele subir un poco por agua, glucógeno y volumen de comida, así que la primera semana del descanso de la dieta no se evalúa. La evaluación parte en la semana 2.';
      return { key: 'none', label: 'Semana de ajuste', msg: x ? `${b} Cambio: ${fmtS(x.pct)} %${x.partial ? ` (referencia: ${partialWhy(x)})` : ''}.` : b };
    }
    const loss = stageKind(w.s) === 'loss', what = loss ? 'pérdida' : 'ganancia';
    const base = `Semana de ajuste: en la primera semana de una ${what} el peso ${loss ? 'baja' : 'sube'} más por agua, glucógeno y volumen de comida que por ${loss ? 'grasa' : 'músculo'}, así que no se evalúa. La evaluación parte en la semana 2.`;
    if (!x) return { key: 'none', label: 'Semana de ajuste', msg: base };
    if ((loss ? x.pct < 0 : x.pct > 0) || x.partial) return { key: 'none', label: 'Semana de ajuste', msg: `${base} Cambio: ${fmtS(x.pct)} %${x.partial ? ` (referencia: ${partialWhy(x)})` : loss ? ', bajó como se espera' : ', subió como se espera'}.` };
    const f = num(a.req.factor), up = loss ? 'baja' : 'sube', fTxt = f != null ? ` (de ${fmt(f, 2)} a ${fmt(f + (loss ? -0.2 : 0.2), 2)})` : '';
    return { key: 'bad', label: loss ? 'No bajó' : 'No subió', msg: `En la primera semana de una ${what} el peso debería ${loss ? 'bajar' : 'subir'} y ${loss ? 'no bajó' : 'no subió'} (${fmtS(x.pct)} %): probablemente las kcal no generan el ${loss ? 'déficit' : 'superávit'} esperado. Ajuste inicial sugerido: ${up} el factor de actividad en 0,2${fTxt} en Plan › Requerimientos, o ${up} las kcal de la etapa un 10 %.` };
  }
  // Debajo del % semanal: el ritmo al mes (ganancia) o el aumento acumulado (recuperación).
  function rateNote(a, k, tag = 'div') {
    const w = wkOf(a, k); if (!w.s) return '';
    if (stageKind(w.s) === 'rec') { const x = recInfo(a, k); return x ? `<${tag} class="rate-note" title="Aumento desde el peso con que terminó la preparación">acum. ${fmtS(x.cum, 1)} %</${tag}>` : ''; }
    const x = gainInfo(a, k);
    return x ? `<${tag} class="rate-note${x.partial ? ' partial' : ''}" title="Ritmo al mes: semana ${w.j + 1} frente a la semana ${x.jb + 1}${x.partial ? ' (referencia)' : ''}">${fmtS(x.pct)} %/mes · ${x.span} sem.</${tag}>` : '';
  }
  // Rango de una semana del seguimiento. Un % buscado puesto a mano antes en esa semana se respeta como rango alrededor
  // de ese valor (± la tolerancia de la configuración).
  function weekRange(a, k) {
    const w = wkOf(a, k); if (!w.s || stageKind(w.s) !== 'loss') return null;
    const own = num(wk(a, k).buscado);
    if (own != null) { const v = Math.abs(own), tol = num(cfgOf(a).tol) ?? 0.25; return { key: 'manual', label: 'Ajuste manual', min: Math.max(0, +(v - tol).toFixed(2)), max: +(v + tol).toFixed(2), manual: true }; }
    return stageRange(w.s, w.j);
  }
  // % buscado de las semanas que no son de pérdida (las de pérdida usan rango: weekRange).
  function buscado(a, k) {
    if (isBase(a, k)) return null;
    const w = wkOf(a, k); if (w.s && (stageKind(w.s) === 'loss' || stageKind(w.s) === 'rec' || isGainLvl(w.s))) return null;
    const own = num(wk(a, k).buscado); if (own != null) return own;
    return stageTarget(w.s); // el de la etapa de la semana
  }
  // Meta de la semana como texto: «0,5 – 1 %» (rango de pérdida) o el % buscado con signo.
  function metaTxt(a, k) {
    const w = wkOf(a, k);
    if (w.s && stageKind(w.s) === 'rec') { const r = recRange(w.s); return r ? `+${pctTxt(r.min)} – ${pctTxt(r.max)} % total` : '—'; }
    if (isGainLvl(w.s)) return gainRangeTxt(gainRange(w.s), true) || '—';
    const r = weekRange(a, k); if (r) return rangeTxt(r); const b = buscado(a, k); return b != null ? fmtS(b) + '%' : '—';
  }
  // % de cambio de la semana: su promedio frente al de los 7 días anteriores. Con menos pesajes de los necesarios (o sin
  // pesajes en los 7 días anteriores) se calcula igual con los que hay y queda marcado como parcial.
  function logradoInfo(a, k) {
    if (isBase(a, k)) return null;
    const v = weekWeights(a, k), p = prevInfo(a, k);
    if (!v.length || !p || !p.v) return null;
    const m = minWeighs(wkOf(a, k).s), few = v.length < m;
    return { pct: weeklyPct(mean(v), p.v, p.gap), n: v.length, m, gap: p.gap, few, partial: few || p.gap > 1 };
  }
  function logrado(a, k) { const x = logradoInfo(a, k); return x ? x.pct : null; }
  // Qué falta en un % parcial, para el aviso: «2 de 3 pesajes en la semana; …».
  function partialWhy(x) {
    const out = [];
    if (x.few) out.push(`hay ${x.n} de ${x.m} pesajes en la semana`);
    if (x.gap > 1) out.push(`no hay pesajes en los 7 días anteriores, así que se comparó con el promedio de hace ${x.gap} semanas, llevado a cambio por semana`);
    return out.join('; ');
  }
  // Marca visible junto a un % parcial de una semana (k) o vacía si el % está completo.
  function partialTag(a, k, tag = 'span') {
    const x = logradoInfo(a, k); if (!x || !x.partial) return '';
    return `<${tag} class="inc-pill" title="Cálculo parcial: ${esc(partialWhy(x))}. Tómalo como referencia.">Faltan datos${x.few ? ` · ${x.n}/${x.m}` : ' · sem. anterior'}</${tag}>`;
  }
  // Estado de un cambio semanal l (%) frente a la meta: rango de pérdida r, o % buscado b con tolerancia.
  function judge(a, l, r, b, s) {
    if (r) {
      const loss = Math.round(-l * 100) / 100, rt = rangeTxt(r);
      if (loss < r.min) return { key: 'slow', label: 'Lento', msg: `Bajo el rango (${rt}): pierde menos de lo buscado. No es necesariamente malo; revísalo junto con la adherencia y los pasos.` };
      if (loss > r.max) return { key: 'warn', label: 'Rápido', msg: `Sobre el rango (${rt}): pierde más rápido de lo buscado. En una etapa de definición eso arriesga masa muscular.` };
      return { key: 'ok', label: 'Adecuado', msg: `Dentro del rango de la etapa (${rt}).` };
    }
    if (b == null) return { key: 'none', label: 'Sin meta', msg: s && stageKind(s) === 'loss' ? 'Elige el rango de pérdida de la etapa en Plan › Planificación.' : isGainLvl(s) ? 'Elige el ritmo de ganancia de la etapa en Plan › Planificación.' : 'Define el objetivo semanal de la etapa.' };
    const tol = num(cfgOf(a).tol) ?? 0.25, d = l - b;
    if (Math.abs(d) <= tol) return { key: 'ok', label: 'En ritmo', msg: 'Mantén el plan actual: el cambio está dentro de la tolerancia.' };
    if (b < 0) return l < b
      ? { key: 'warn', label: 'Muy rápido', msg: 'Baja más rápido que el objetivo: riesgo de perder masa muscular. Evalúa subir calorías.' }
      : { key: 'bad', label: 'Lento', msg: 'Por debajo del ritmo. Si la adherencia es menor a 4, el problema es la adherencia, no la dieta.' };
    if (b > 0) return l > b
      ? { key: 'warn', label: 'Muy rápido', msg: 'Sube más rápido que el objetivo: probable exceso de ganancia de grasa.' }
      : { key: 'bad', label: 'Lento', msg: 'Ganancia por debajo de lo buscado. Revisa adherencia y evalúa subir calorías.' };
    return { key: 'warn', label: d > 0 ? 'Por encima' : 'Por debajo', msg: 'El peso se aleja del mantenimiento buscado.' };
  }
  function status(a, k) {
    const w = wkOf(a, k);
    if (w.pre) return { key: 'none', label: 'Semana previa', msg: 'Sirve de base para comparar la semana 1 de la etapa.' };
    if (isBase(a, k)) return { key: 'none', label: 'Semana base', msg: 'La semana inicial fija el punto de partida.' };
    const n = weekWeights(a, k).length, m = minWeighs(w.s);
    if (!n) return w.start > todayISO() ? { key: 'none', label: 'Pendiente', msg: 'Esta semana aún no empieza.' } : { key: 'none', label: 'Faltan datos', msg: 'Aún no hay pesajes en esta semana.' };
    if (w.s && stageKind(w.s) === 'rec') return recStatus(a, k);
    if (adjWeek(a, w)) return adjStatus(a, w, logradoInfo(a, k));
    if (isGainLvl(w.s)) return gainStatus(a, k);
    const x = logradoInfo(a, k);
    // Con datos incompletos el % se calcula igual y se informa como referencia, sin evaluar la semana.
    const ref = () => { const j = judge(a, x.pct, weekRange(a, k), buscado(a, k), w.s);
      return ` Con los datos que hay, el cambio es ${fmtS(x.pct)} %: tómalo como referencia${j.key !== 'none' ? ` (con estos datos quedaría «${j.label}»)` : ''}.`; };
    if (n < m) return { key: 'none', label: 'Faltan pesajes', msg: `Se necesitan al menos ${m} pesajes en la semana para evaluarla (hay ${n}).${x ? ref() + (x.gap > 1 ? ` Además, ${partialWhy({ gap: x.gap })}.` : '') : ' Tampoco hay pesajes en las 4 semanas anteriores para comparar.'}${w.s && !(w.s.diasPeso || []).length ? ' Si el atleta se pesa menos días, márcalos en «Días de reporte de peso» de la etapa.' : ''}` };
    if (!x) return { key: 'none', label: 'Faltan datos', msg: 'No hay pesajes en las 4 semanas anteriores para comparar.' };
    if (x.partial) return { key: 'none', label: 'Faltan datos', msg: `No se evalúa: ${partialWhy(x)}.${ref()}` };
    return judge(a, x.pct, weekRange(a, k), buscado(a, k), w.s);
  }
  // Media de 7 días al último día con peso de la etapa (hasta hoy), frente a los 7 días anteriores. Cada bloque necesita
  // el mínimo de pesajes. k: semana de la etapa que contiene ese día (de ahí sale la meta).
  function rolling7(a, s) {
    const lim = todayISO() < s.fin ? todayISO() : s.fin;
    let d = lim; while (d >= s.inicio && num(dailyOf(a, d).peso) == null) d = addDays(d, -1);
    if (d < s.inicio) return null;
    const A = weightsIn(a, addDays(d, -6), d), pb = prevBlock(a, addDays(d, -6)), m = minWeighs(s);
    const j = Math.floor(daysBetween(s.inicio, d) / 7), k = timeline(a).findIndex((w) => w.s === s && w.j === j);
    const nB = pb && pb.gap === 1 ? pb.n : 0, avg = mean(A), prev = pb ? pb.avg : null, ok = A.length >= m && nB >= m;
    // Sin el mínimo de pesajes, el % se calcula igual con los que hay (partial) y se muestra como referencia.
    const pct = prev ? weeklyPct(avg, prev, pb.gap) : null;
    return { d, k, avg, prev, nA: A.length, nB, gap: pb ? pb.gap : null, m, ok, partial: !ok && pct != null, pct };
  }
  // Tendencia de 14 días al último día con peso de la etapa (hasta hoy): promedio de esos 14 días frente al de los 14
  // anteriores, en % por semana (y por mes). Sirve para decidir ajustes con 2 semanas de datos, no con una sola.
  // Cada bloque necesita el doble del mínimo de pesajes de una semana; con menos se calcula igual (partial).
  function rolling14(a, s) {
    const lim = todayISO() < s.fin ? todayISO() : s.fin;
    let d = lim; while (d >= s.inicio && num(dailyOf(a, d).peso) == null) d = addDays(d, -1);
    if (d < s.inicio) return null;
    const A = weightsIn(a, addDays(d, -13), d), B = weightsIn(a, addDays(d, -27), addDays(d, -14)), m = 2 * minWeighs(s);
    if (!A.length || !B.length) return { d, nA: A.length, nB: B.length, m, pct: null };
    const ratio = mean(A) / mean(B);
    return { d, nA: A.length, nB: B.length, m, pct: (Math.pow(ratio, 0.5) - 1) * 100, month: (Math.pow(ratio, SEM_MES / 2) - 1) * 100, partial: A.length < m || B.length < m };
  }
  // Media móvil de w días (7 por defecto) en cada día con peso, si esos días tienen el mínimo de pesajes.
  function movingAvg(a, d0, d1, m = 3, w = 7) {
    const out = [];
    for (let d = d0; d <= d1; d = addDays(d, 1)) { if (num(dailyOf(a, d).peso) == null) continue; const v = weightsIn(a, addDays(d, 1 - w), d); if (v.length >= m) out.push({ d, v: mean(v), n: v.length }); }
    return out;
  }
  // Franja esperada de una semana, como % de cambio por semana con signo { lo, hi }: rango de pérdida o ritmo de ganancia.
  function bandRates(a, k) {
    const w = wkOf(a, k); if (!w.s) return null;
    if (stageKind(w.s) === 'loss') { const r = weekRange(a, k); return r ? { lo: -r.max, hi: -r.min } : null; }
    const g = gainRange(w.s); return g ? { lo: monthToWeek(g.min), hi: monthToWeek(g.max) } : null;
  }
  // Cómo se dibuja la meta de una etapa: franja semanal ('band'), meta de recuperación ('rec') o trayectoria del % buscado ('line').
  const bandMode = (s) => (stageKind(s) === 'loss' || isGainLvl(s) ? 'band' : stageKind(s) === 'rec' ? 'rec' : 'line');
  // Recuperación: franja entre el mínimo (lineal hasta el final) y el máximo total.
  function recBandAt(s, p0, d) { const r = recRange(s); if (!r) return null; const T = daysBetween(s.inicio, s.fin) + 1, el = clamp(daysBetween(s.inicio, d) + 1, 0, T); return { lo: p0 * (1 + r.min / 100 * el / T), hi: p0 * (1 + r.max / 100) }; }
  // Peso esperado en la fecha d partiendo de p0 al inicio de la etapa, semana a semana con la meta de cada semana:
  // { lo, hi } con rango de pérdida (pérdida máxima y mínima) o { v } con % buscado.
  function expectedAt(a, s, p0, d) {
    const mode = bandMode(s);
    if (mode === 'rec') return recBandAt(s, p0, d);
    let lo = p0, hi = p0, v = p0;
    timeline(a).forEach((w, k) => {
      if (w.s !== s || w.start > d) return;
      const f = (daysBetween(w.start, d < w.end ? d : w.end) + 1) / 7;
      if (mode === 'band') { const r = bandRates(a, k); if (r) { lo *= Math.pow(1 + r.lo / 100, f); hi *= Math.pow(1 + r.hi / 100, f); } }
      else v *= Math.pow(1 + (buscado(a, k) || 0) / 100, f);
    });
    return mode === 'band' ? { lo, hi } : { v };
  }
  // Días de la semana con pasos registrados (para indicar si el promedio está incompleto).
  function weekStepsDays(a, k) { return weekDays(a, k).filter((d) => num(dailyOf(a, d).pasos) != null).length; }
  const stepsIncomplete = (a, k) => { const n = weekStepsDays(a, k), len = weekDays(a, k).length; return n > 0 && n < len ? len - n : 0; };
  function weekSteps(a, k) {
    const st = weekDays(a, k).map((d) => num(dailyOf(a, d).pasos)).filter((v) => v != null);
    return st.length ? mean(st) : num(wk(a, k).pasos);
  }
  // Semana de hoy (si hoy no cae en ninguna: la primera, o la última que ya empezó).
  function currentWeek(a) {
    const tl = timeline(a), t = todayISO(), i = tl.findIndex((w) => t >= w.start && t <= w.end);
    if (i >= 0) return i;
    let last = 0; tl.forEach((w, k) => { if (w.start <= t) last = k; }); return last;
  }
  function lastWeight(a) {
    const days = Object.keys(a.tracking.daily).filter((d) => num(a.tracking.daily[d].peso) != null).sort();
    return days.length ? { d: days[days.length - 1], v: num(a.tracking.daily[days[days.length - 1]].peso) } : null;
  }
  const sumPl = (w) => { const v = ['tri', 'sub', 'supra', 'abd'].map((k) => num(w[k])); return v.some((x) => x != null) ? sum(v) : null; };
  // Suma abdominal: 3 dedos sobre el ombligo + ombligo + 3 dedos bajo el ombligo. Con nav = false va sin el ombligo, para
  // comparar con registros anteriores a ese sitio (absNav dice si toda una serie lo tiene).
  const ABD_SITES = ['sobre', 'ombligo', 'bajo'];
  const sumAbd = (w, nav = true) => { const v = ABD_SITES.filter((f) => nav || f !== 'ombligo').map((f) => num(w[f])); return v.some((x) => x != null) ? sum(v) : null; };
  const absNav = (list) => list.every((w) => (num(w.sobre) == null && num(w.bajo) == null) || num(w.ombligo) != null);

  // Campos que se anotan día a día en el Registro diario (antes vivían en el Seguimiento semanal).
  // [campo, etiqueta, mín, máx, invertida]: en estrés el valor alto es el malo.
  const SCALES = [['adh', 'Adherencia', 0, 5], ['sueno', 'Sueño', 0, 5], ['estres', 'Estrés', 0, 5, true], ['saciedad', 'Saciedad', 0, 5], ['energia', 'Energía entreno', 0, 5]];
  // Color de un valor de escala: rojo en el peor extremo, verde en el mejor, con la gama intermedia.
  function scaleColor(v, min, max, rev) {
    if (v == null || !isFinite(v)) return null;
    let t = clamp((v - min) / (max - min), 0, 1); if (rev) t = 1 - t;
    return `hsl(${Math.round(t * 131)} 70% 52%)`;
  }
  // Hambre después de las comidas (1-7): el mejor punto está al medio, según la definición de cada valor.
  // 4-5 satisfecho (verde), 3 hambre tolerable (verde amarillento), 2 y 6 incómodo (naranjo), 1 y 7 extremos (rojo).
  const HUNGER_DEF = { 1: 'Hambre extrema, poca energía', 2: 'Hambre incómoda, distraído, irritable', 3: 'Hambriento, sin llegar a incomodar', 4: 'Satisfecho, podría comer un poco más', 5: 'Satisfecho, sin incomodidad', 6: 'Incómodamente lleno', 7: 'Lleno hasta la incomodidad, posibles náuseas' };
  const HUNGER_HUE = { 1: 0, 2: 24, 3: 78, 4: 118, 5: 131, 6: 28, 7: 0 };
  function hungerColor(v) {
    if (v == null || !isFinite(v)) return null;
    const x = clamp(v, 1, 7), lo = Math.floor(x), hi = Math.ceil(x);
    const h = HUNGER_HUE[lo] + (HUNGER_HUE[hi] - HUNGER_HUE[lo]) * (x - lo); // promedios: entre los dos valores vecinos
    return `hsl(${Math.round(h)} 70% 52%)`;
  }
  const scaleMeta = (f) => SCALES.find(([k]) => k === f) || (/^h\d+$/.test(f) ? [f, 'Hambre', 1, 7, 'hunger'] : null);
  const metaColor = (m, v) => (m[4] === 'hunger' ? hungerColor(v) : scaleColor(v, m[2], m[3], m[4]));
  const SKINFOLDS = [['tri', 'Tríceps'], ['sub', 'Subescapular'], ['supra', 'Suprailíaco'], ['abd', 'Abdominal']];
  const PERIMS = [['pecho', '1. Pecho'], ['brazo', '2/3. Brazos'], ['sobre', '4. 3 dedos sobre ombligo'], ['ombligo', '5. Ombligo'], ['bajo', '6. 3 dedos bajo ombligo'], ['cadera', '7. Cadera'], ['muslo', '8/9. Muslos']];
  const DAILY_MOVED = new Set([...SCALES, ...SKINFOLDS, ...PERIMS].map(([f]) => f));
  // Promedio semanal de un campo diario y cuántos de los 7 días tienen dato.
  function weekField(a, k, f) {
    const vals = weekDays(a, k).map((d) => num(dailyOf(a, d)[f])).filter((v) => v != null);
    return { avg: vals.length ? mean(vals) : null, n: vals.length };
  }
  // Pliegues y perímetros de la semana (promedio de los días medidos), para totales y gráficos.
  function weekMeasures(a, k) { const o = {}; [...SKINFOLDS, ...PERIMS].forEach(([f]) => { o[f] = weekField(a, k, f).avg; }); return o; }
  // Columnas de hambre: tantas como comidas tenga el tipo de día con más comidas.
  function mealCols(a) {
    const refDay = a.dayTypes.reduce((b, d) => (!b || d.meals.length > b.meals.length ? d : b), null);
    const nMeals = Math.max(1, refDay ? refDay.meals.length : 0);
    const head = (h) => { const m = refDay && refDay.meals[h - 1]; return m && m.name && m.name.trim().toLowerCase() !== `comida ${h}` ? `${h}. ${esc(m.name)}` : `Comida ${h}`; };
    return { idx: Array.from({ length: nMeals }, (_, i) => i + 1), head };
  }
  // Aviso de promedio incompleto: n de 7 días con dato.
  const incMini = (n) => (n > 0 && n < 7 ? `<span class="inc-mini" title="Promedio parcial: ${n} de 7 días registrados, faltan ${7 - n}">${n}/7</span>` : '');
  // Datos antiguos del semanal (escalas, hambre, pliegues, perímetros, comentarios) pasan al primer día de su semana.
  function moveWeeklyToDaily(t) {
    Object.keys(t.weeks).forEach((k) => {
      const w = t.weeks[k]; if (!isPlain(w)) return;
      const keys = Object.keys(w).filter((f) => DAILY_MOVED.has(f) || /^h\d+$/.test(f) || f === 'com');
      if (!keys.length) return;
      const day = /^\d{4}-\d{2}-\d{2}$/.test(k) ? k : addDays(t.config.inicio, 7 * (parseInt(k, 10) || 0));
      const dd = isPlain(t.daily[day]) ? t.daily[day] : (t.daily[day] = {});
      keys.forEach((f) => {
        const v = w[f]; delete w[f];
        if (v == null || v === '') return;
        if (f === 'com') { const n = String(dd.nota || ''); if (!n.includes(String(v))) dd.nota = n ? `${n} · ${v}` : String(v); }
        else if (dd[f] == null || dd[f] === '') dd[f] = v;
      });
    });
    return t;
  }
  const pillCls = { ok: 'ok', warn: 'warn', bad: 'bad', slow: 'slow', none: '' };
  // Color del punto de estado en los paneles laterales.
  const stDot = (k) => `var(--${k === 'ok' ? 'ok' : k === 'warn' ? 'warn' : k === 'slow' ? 'info' : 'bad'})`;

  // =====================================================================
  // Router y render
  // =====================================================================
  // La ruta vive en memoria (el visor de Artifacts no expone rutas en la URL); se recuerda por navegador.
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* almacenamiento bloqueado */ } };
  // Apariencia (preferencia de este navegador): modo oscuro (por defecto) o claro.
  // Solo cambia colores: se aplica con un atributo en <html> que leen las variables de styles.css.
  // Un valor guardado de antes ({ mode, palette }, cuando el modo claro tenía paletas) se sigue leyendo: la paleta se ignora.
  const THEME_KEY = 'prepcoach-theme';
  const THEME_PREV = {
    dark: { bg: '#0e0e10', card: '#17171a', acc: '#4d8ef7', ink: '#ededef', btn: '#ededef' },
    light: { bg: '#efefed', card: '#ffffff', acc: '#2f6bd8', ink: '#141414', btn: '#141414' },
  };
  let THEME = (() => {
    try { const t = JSON.parse(lsGet(THEME_KEY) || 'null'); if (t && t.mode === 'light') return { mode: 'light' }; } catch { /* valor dañado */ }
    return { mode: 'dark' };
  })();
  function applyTheme() {
    const r = document.documentElement;
    if (THEME.mode === 'light') r.setAttribute('data-pc-theme', 'light'); else r.removeAttribute('data-pc-theme');
    r.removeAttribute('data-pc-palette');
  }
  function setTheme(p) { THEME = { mode: p.mode === 'light' ? 'light' : 'dark' }; lsSet(THEME_KEY, JSON.stringify(THEME)); applyTheme(); }
  applyTheme();
  const themeLabel = () => (THEME.mode === 'light' ? 'Claro' : 'Oscuro');
  const themeBtn = () => `<button class="btn sm icon ghost theme-btn" data-action="openTheme" title="Apariencia: ${themeLabel()}" aria-label="Apariencia: ${themeLabel()}">${ic(THEME.mode === 'light' ? 'sun' : 'moon', 15)}</button>`;
  // Seguimiento es un apartado propio ('seg'); la ruta antigua 'plan/seg' se redirige.
  const normRoute = (r) => (r === 'plan/seg' || (r || '').startsWith('plan/seg/') ? 'seg' : r);
  let curRoute = normRoute(lsGet('prepcoach-route')) || 'inicio';
  // Comidas contraídas en el menú (preferencia de este navegador).
  const collapsed = new Set((() => { try { return JSON.parse(lsGet('prepcoach-collapsed') || '[]'); } catch { return []; } })());
  const saveCollapsed = () => lsSet('prepcoach-collapsed', JSON.stringify([...collapsed]));
  const route = () => curRoute.split('/');
  // Apartados del atleta elegido ('inicio' es la selección de usuarios; 'pg', Población general).
  const ATH_ROUTES = ['atleta', 'cuestionario', 'plan', 'seg', 'acceso'];
  // Dentro de Población general, los enlaces del Plan («#/plan/menu»…), del cuestionario y del Seguimiento van a los suyos
  // (pg/plan/menu…, pg/seg).
  const PG_SUB = /^(plan|cuestionario|seg)(\/|$)/;
  // Apartado del Plan de la ruta actual (['dist'], ['menu']…) o null, en un atleta o en Población general.
  const planRoute = () => { const r = route(); return r[0] === 'plan' ? r.slice(1) : r[0] === 'pg' && r[1] === 'plan' ? r.slice(2) : null; };
  function go(r) {
    r = normRoute(r); closeDrawer(false);
    if (PGX() && PG_SUB.test(r)) r = 'pg/' + r;
    if (CLIENT && !r.startsWith('cliente')) r = 'cliente/plan';
    if (T.preview && !r.startsWith('cliente')) T.preview = false;
    curRoute = r; if (!T.preview) lsSet('prepcoach-route', r); render(); window.scrollTo(0, 0);
  }
  const isClientView = () => CLIENT || T.preview;
  // Botón ↗ de un encabezado de recuadro: abre el apartado relacionado (solo el coach; el portal del cliente no lo muestra).
  const chGoTab = (v, label) => (isClientView() ? '' : `<button type="button" class="btn sm icon ch-go" data-action="trackTab" data-v="${v}" title="${label}" aria-label="${label}">${ic('go', 15)}</button>`);
  const chGoHref = (href, label) => (isClientView() ? '' : `<a class="btn sm icon ch-go" href="${href}" title="${label}" aria-label="${label}">${ic('go', 15)}</a>`);

  // ---- Inicio de sesión del profesional ----
  // Credenciales provisorias, guardadas como huella SHA-256 (no en texto plano).
  const AUTH_HASH = '91b1c2d656cfe266b103e708d5f3c1a9a4cf92d25db136672023a6ab7a08d6f6';
  const AUTH_KEY = 'prepcoach-auth';
  function sha256(text) {
    const rr = (v, n) => (v >>> n) | (v << (32 - n));
    const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const bytes = new TextEncoder().encode(text), len = bytes.length, size = ((len + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(size); buf.set(bytes); buf[len] = 0x80;
    const dv = new DataView(buf.buffer); dv.setUint32(size - 4, (len * 8) >>> 0); dv.setUint32(size - 8, Math.floor((len * 8) / 4294967296));
    const w = new Uint32Array(64);
    for (let o = 0; o < size; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  const ssGet = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
  const ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* bloqueado */ } };
  let AUTH = lsGet(AUTH_KEY) === AUTH_HASH || ssGet(AUTH_KEY) === AUTH_HASH;
  let ROLE_PENDING = false; // en el Artifact, mientras se averigua si quien abre es el dueño o un cliente
  const PRO_NAME = 'Cesar';
  function tryLogin(user, pass, remember) {
    const h = sha256(`prepcoach|${norm(user).trim()}|${pass}`);
    if (h !== AUTH_HASH) return false;
    AUTH = true;
    if (remember) lsSet(AUTH_KEY, h); else ssSet(AUTH_KEY, h);
    return true;
  }
  function logout() {
    AUTH = false; T.preview = false;
    try { localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY); } catch { /* bloqueado */ }
    curRoute = 'inicio'; lsSet('prepcoach-route', 'inicio');
    closeModal(); render(); window.scrollTo(0, 0);
  }
  let sbCollapsed = lsGet('prepcoach-sb') === '1';
  // Alto real de la barra superior (cambia en el teléfono), para fijar el total diario justo debajo.
  (() => { const tb = document.querySelector('.topbar'); if (!tb) return;
    const setH = () => document.documentElement.style.setProperty('--topbar-h', tb.getBoundingClientRect().height + 'px');
    setH(); try { new ResizeObserver(setH).observe(tb); } catch { window.addEventListener('resize', setH); } })();
  // Cajón del panel lateral (pantallas angostas): bloquea el contenido detrás y devuelve el foco al cerrar.
  function openDrawer() {
    document.body.classList.add('drawer-open');
    const main = $('#plan-main'); if (main) main.inert = true;
    $('.sb-toggle')?.setAttribute('aria-expanded', 'true');
    setTimeout(() => ($('.sidebar .sb-item.active') || $('.sidebar .sb-item'))?.focus(), 60);
  }
  function closeDrawer(restoreFocus = true) {
    if (!document.body.classList.contains('drawer-open')) return;
    document.body.classList.remove('drawer-open');
    const main = $('#plan-main'); if (main) main.inert = false;
    const t = $('.sb-toggle'); t?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) t?.focus();
  }
  let renderQueued = false;
  function scheduleRender() { if (renderQueued) return; renderQueued = true; queueMicrotask(() => { renderQueued = false; render(); }); }

  function render() {
    const act = document.activeElement;
    let fk = null, sel = null, raw = null;
    if (act && act.dataset && (act.dataset.bind || act.dataset.food || act.dataset.grams || act.dataset.date || act.dataset.mg || act.dataset.med)) {
      fk = act.dataset.bind ? `[data-bind="${act.dataset.bind}"]` : act.dataset.food ? `[data-food="${act.dataset.food}"]` : act.dataset.date ? `[data-date="${act.dataset.date}"]` : act.dataset.mg ? `[data-mg="${act.dataset.mg}"]` : act.dataset.med ? `[data-med="${act.dataset.med}"]` : `[data-grams="${act.dataset.grams}"]`;
      raw = act.value;
      try { sel = [act.selectionStart, act.selectionEnd]; } catch { sel = null; }
    }
    // Sin atletas, los apartados del atleta no tienen qué mostrar: se vuelve a la selección de usuarios.
    if (AUTH && ready && !isClientView() && !A() && ATH_ROUTES.includes(route()[0])) { curRoute = 'inicio'; lsSet('prepcoach-route', 'inicio'); }
    // Lo mismo en Población general sin un usuario elegido (por ejemplo, si se eliminó).
    if (AUTH && ready && !isClientView() && route()[0] === 'pg' && !pgActive()) { curRoute = 'inicio'; lsSet('prepcoach-route', 'inicio'); }
    // Un usuario de Población general que existía antes del Plan recibe el suyo al abrir el Plan o el Seguimiento.
    if (AUTH && ready && !isClientView() && route()[0] === 'pg' && (route()[1] === 'plan' || route()[1] === 'seg') && pgPlan(pgActive())) save();
    // Lo copiado en los atletas no se pega en Población general ni al revés: sus bases de alimentos son distintas.
    if (clip && !!clip.pg !== PGX() && route()[0] !== 'inicio') clip = null;
    renderHeader();
    if (S.activeId) lsSet('prepcoach-active', S.activeId);
    const [r0, r1v] = route();
    let html;
    // Sin sesión iniciada el profesional solo ve el inicio de sesión (los clientes con enlace no lo necesitan).
    // Si la pantalla ya está, no se redibuja para no borrar lo que se está escribiendo.
    if (!CLIENT && !AUTH && !ROLE_PENDING) {
      if ($('#login-form')) return;
      $('#app').innerHTML = viewLogin();
      setTimeout(() => $('#login-user')?.focus(), 0);
      return;
    }
    if (!ready) html = viewLoading();
    else if (isClientView()) html = viewClient();
    else if (r0 === 'inicio') html = viewSelect();
    else if (r0 === 'pg') html = r1v === 'cuestionario' ? viewQ() : r1v === 'plan' ? viewPlan(route()[2] || 'req') : r1v === 'seg' ? viewSegSection() : viewPG();
    else if (r0 === 'cuestionario') html = viewQ();
    else if (r0 === 'plan') html = viewPlan(r1v || 'req');
    else if (r0 === 'seg') html = viewSegSection();
    else if (r0 === 'acceso') html = viewAccess();
    else html = viewHome();
    if (loadNote) html = `<div class="callout info" style="margin-bottom:16px">${esc(loadNote)}</div>` + html;
    if (ready && !isClientView()) html = syncBanner() + html;
    // Conserva el desplazamiento de la página y de las tablas al redibujar en la misma vista
    // (por ejemplo, al elegir un valor en una tabla que se movió hacia el lado).
    const view = curRoute + '|' + (r0 === 'pg' ? 'pg|' + (S.pg.activeId || '') + '|' + ((A() && A().ui && A().ui.trackTab) || '') : A() ? A().id + '|' + A().ui.trackTab : '');
    if (T.wdDay && T.wdDay.v !== view) T.wdDay = null;
    if (T.qUndo && (!Q_ROUTES.includes(curRoute) || !qCtx().o || qCtx().o.id !== T.qUndo.aid)) T.qUndo = null;
    const scrollers = view === lastView ? [...$('#app').querySelectorAll(SCROLLERS)].map((el) => [el.scrollLeft, el.scrollTop]) : null;
    const winY = window.scrollY, winX = window.scrollX, hadDaily = !!$('#app .daily-table');
    $('#app').innerHTML = html;
    chartFit();
    if (document.getElementById('minuta-preview')) layoutPreviewSheets();
    if (scrollers) {
      [...$('#app').querySelectorAll(SCROLLERS)].forEach((el, i) => { if (scrollers[i]) { el.scrollLeft = scrollers[i][0]; el.scrollTop = scrollers[i][1]; } });
      if (window.scrollY !== winY || window.scrollX !== winX) window.scrollTo(winX, winY);
    }
    // Al abrir el Registro diario (otra vista, otro atleta o recién cargado) baja solo a la semana actual.
    // No al redibujar en la misma vista: escribir un peso no mueve la tabla.
    if ((view !== lastView || !hadDaily) && $('#app .daily-table tr.wk-now')) setTimeout(scrollNowWeek, 0);
    lastView = view;
    syncDatalist();
    updateQSpy();
    if (FD.el && !(fk && fk.startsWith('[data-food="' + FD.key + '"'))) ddClose();
    if (fk) {
      const el = $(fk);
      if (el) {
        el.focus({ preventScroll: true });
        if (el.tagName !== 'SELECT') {
          if (raw != null && el.value !== raw) el.value = raw;
          if (sel && sel[0] != null) { try { el.setSelectionRange(sel[0], sel[1]); } catch { /* inputs sin selección */ } }
        }
      }
    }
  }
  const SCROLLERS = '.table-wrap, .week-table-wrap, .sb-nav';
  // Deja la semana actual arriba de la tabla del Registro diario (bajo los títulos de las columnas). La página solo
  // baja hasta la tabla si la semana quedaría fuera de la pantalla (en el celular); en el escritorio siguen a la vista
  // el selector de etapa y las columnas.
  function scrollNowWeek() {
    const row = $('#app .daily-table tr.wk-now'), wrap = row && row.closest('.week-table-wrap'); if (!row || !wrap) return;
    const head = wrap.querySelector('thead');
    wrap.scrollTop += row.getBoundingClientRect().top - wrap.getBoundingClientRect().top - (head ? head.offsetHeight : 0);
    if (row.getBoundingClientRect().top + 120 > window.innerHeight) wrap.scrollIntoView({ block: 'start' });
  }
  let lastView = '';

  // Marca en el índice lateral del cuestionario la sección que se está leyendo.
  function updateQSpy() {
    const idx = $('.q-index'); if (!idx) return;
    const secs = [...document.querySelectorAll('.q-section')]; if (!secs.length) return;
    let cur = secs[0].id;
    for (const s of secs) if (s.getBoundingClientRect().top <= 140) cur = s.id;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = secs[secs.length - 1].id;
    idx.querySelectorAll('a[data-id]').forEach((a) => {
      const on = a.dataset.id === cur;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  let spyQueued = false;
  window.addEventListener('scroll', () => { if (spyQueued) return; spyQueued = true; requestAnimationFrame(() => { spyQueued = false; updateQSpy(); }); }, { passive: true });

  let dlVersion = -1;
  function syncDatalist() {
    const L = FOODS(), v = (PGX() ? 'pg' : 'a') + L.length + ':' + L.map((f) => f.name).join('|').length;
    if (v === dlVersion) return; dlVersion = v;
    $('#dl-foods').innerHTML = L.map((f) => `<option value="${esc(f.name)}">${esc(f.porcion || (f.gpp ? f.gpp + ' ' + gU(f) : ''))}</option>`).join('');
  }

  function renderHeader() {
    const [r0] = route();
    if (!CLIENT && !AUTH) { $('#mainnav').innerHTML = ''; $('#topbar-right').innerHTML = themeBtn(); return; }
    if (CLIENT) {
      // El cliente solo ve su portal: sin selector de atletas ni respaldos.
      $('#mainnav').innerHTML = '';
      $('#topbar-right').innerHTML = `<span class="save-state" id="save-state"><span class="dot"></span><span class="ss-t">Sincronizado</span></span>
        ${A() && A().q.nombre ? `<span class="pill gold">${esc(A().q.nombre)}</span>` : ''}${themeBtn()}`;
      setSaveState(saveState);
      return;
    }
    // Tras el inicio de sesión se elige un usuario ('inicio'). Fuera de esa pantalla, el menú superior
    // empieza con «Usuarios» para volver a elegir.
    // Dentro de un atleta se agregan su resumen y sus tres apartados (en Acceso del cliente, solo el resumen).
    // En Población general (aparte de los atletas), el resumen del usuario elegido y su cuestionario inicial.
    const inAth = ATH_ROUTES.includes(r0) && !!A(), inPg = r0 === 'pg' && !!pgActive();
    const nav = r0 === 'inicio' ? [] : [['inicio', 'Usuarios']].concat(inPg ? [['pg', 'Resumen'], ['pg/cuestionario', 'Cuestionario inicial'], ['pg/plan', 'Plan'], ['pg/seg', 'Seguimiento']] : !inAth ? [] : r0 === 'acceso' ? [['atleta', 'Resumen']]
      : [['atleta', 'Resumen'], ['cuestionario', 'Cuestionario inicial'], ['plan', 'Plan'], ['seg', 'Seguimiento']]);
    const navOn = (k) => (k === 'pg' ? curRoute === k : k.startsWith('pg/') ? curRoute === k || curRoute.startsWith(k + '/') : r0 === k);
    $('#mainnav').innerHTML = nav.map(([k, l]) => `<a href="#/${k}" class="${navOn(k) ? 'active' : ''}">${k === 'inicio' ? ic('chevL', 14) + ' ' : ''}${l}</a>`).join('');
    const a = A();
    $('#topbar-right').innerHTML = `
      <span class="save-state" id="save-state" title="Guardado"><span class="dot"></span><span class="ss-t">Guardado</span></span>
      ${syncIndicator()}
      ${inAth ? `<select class="select" id="athlete-select" title="Atleta activo">
        ${S.athletes.map((x) => `<option value="${x.id}" ${a && x.id === a.id ? 'selected' : ''}>${esc(x.q.nombre || 'Sin nombre')}</option>`).join('')}
      </select>` : ''}
      ${inAth ? `<button class="btn sm primary" data-action="newAthlete">${ic('plus', 14)} Atleta</button>` : ''}
      ${inPg ? `<select class="select" id="pg-select" title="Usuario activo de Población general">
        ${S.pg.clients.map((c) => `<option value="${c.id}" ${c.id === S.pg.activeId ? 'selected' : ''}>${esc(pgName(c))}</option>`).join('')}
      </select>
      <button class="btn sm primary" data-action="newPGClient">${ic('plus', 14)} Usuario</button>` : ''}
      <button class="btn sm icon ghost" data-action="exportJSON" title="Exportar respaldo (JSON)">${ic('down', 15)}</button>
      <button class="btn sm icon ghost" data-action="importJSON" title="Importar respaldo (JSON)">${ic('up', 15)}</button>
      ${themeBtn()}
      <button class="btn sm ghost logout-btn" data-action="logout" title="Cerrar sesión de ${esc(PRO_NAME)}">${ic('logout', 15)}<span>Salir</span></button>`;
    setSaveState(saveState);
  }

  // =====================================================================
  // Vistas — inicio
  // =====================================================================
  function viewLoading() {
    return CLIENT ? viewClientStatus() : `<div class="card empty"><div class="e-ic">${ic('db', 30)}</div><h2>Cargando tus atletas…</h2><p>Conectando con la base de datos sincronizada.</p></div>`;
  }

  const Q_SECTIONS = [
    ['q-datos', 'Datos básicos', (q) => !!(q.nombre && q.peso)],
    ['q-obj', 'Objetivo', (q) => q.motivo.length > 0 || !!q.motivoDetalle],
    ['q-sup', 'Suplementación', (q) => q.suplementos.some((s) => s.cual)],
    ['q-act', 'Nivel de actividad física', (q) => !!(q.pasos || q.nivel)],
    ['q-peri', 'Nutrición peri-entrenamiento', (q) => Object.values(q.peri || {}).some(Boolean)],
    ['q-rec', 'Recordatorio de 24 h', (q) => q.rec.some((r) => r.ej1 || r.horario)],
    ['q-tend', 'Tendencia de consumo', (q) => Object.values(q.tend || {}).some(Boolean)],
    ['q-frec', 'Frecuencia de consumo', (q) => Object.values(q.frec || {}).some((x) => x && (x.consume || x.frec))],
  ];

  // ---- Inicio de sesión ----
  function viewLogin() {
    return `<div class="login-wrap">
      <section class="card login-card" aria-labelledby="login-title">
        <div class="login-brand"><span class="brand-mark login-mark">P</span>
          <div><div class="eyebrow">PrepCoach</div><h1 id="login-title">Inicio de sesión</h1><p class="muted">Acceso del preparador</p></div></div>
        <form id="login-form" class="login-form" novalidate>
          <div class="field"><label for="login-user">Usuario</label>
            <input class="input" id="login-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
          <div class="field"><label for="login-pass">Contraseña</label>
            <div class="pass-wrap"><input class="input" id="login-pass" name="password" type="password" autocomplete="current-password" required>
              <button type="button" class="pass-eye" data-action="togglePass" aria-label="Mostrar contraseña" aria-pressed="false">${ic('eye', 16)}</button></div></div>
          <label class="chip login-remember"><input type="checkbox" id="login-remember" checked><span class="box"></span>Mantener la sesión iniciada en este navegador</label>
          <div class="login-error" id="login-error" role="alert" hidden></div>
          <button class="btn primary login-btn" type="submit">Ingresar ${ic('arrowR', 16)}</button>
        </form>
      </section>
      <p class="login-foot small muted">Tus clientes no pasan por aquí: entran directo a su portal con su enlace personal.</p>
    </div>`;
  }

  // ---- Selección de usuarios (tras el inicio de sesión): Atletas y Población general ----
  const initialsOf = (n) => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
  const pgActive = () => (S.pg.clients || []).find((c) => c.id === S.pg.activeId) || null;
  // Plan de un usuario de Población general: los mismos datos del Plan de un atleta (requerimientos, tipos de día con sus
  // comidas, etapas, calendario, lista de compras…), junto a los suyos (id, nombre, creado, q). Se crea con el usuario o, en
  // uno que ya existía, al abrir su Plan (no al cargar la app: dos equipos armarían planes distintos a la vez).
  function pgPlan(c) {
    if (!isPlain(c) || Array.isArray(c.dayTypes)) return false;
    const b = newAthlete(pgName(c));
    ['req', 'dayTypes', 'activeDay', 'tracking', 'ui', 'calendar'].forEach((k) => { c[k] = b[k]; });
    c.compras = {};
    return true;
  }
  // Nombre de un usuario de Población general: el de su cuestionario o, si está vacío, el que se le dio al crearlo.
  const pgName = (c) => (c && ((c.q && String(c.q.nombre || '').trim()) || c.nombre)) || 'Sin nombre';
  // Cuestionario inicial de quién: en Población general (rutas pg/…), el del usuario elegido; si no, el del atleta activo.
  // o = dueño de los datos (o.q), p = prefijo de las rutas de los campos, r = ruta de la vista.
  const qCtx = () => (route()[0] === 'pg' ? { o: pgActive(), p: '%', r: 'pg/cuestionario', pg: true } : { o: A(), p: '', r: 'cuestionario', pg: false });
  const Q_ROUTES = ['cuestionario', 'pg/cuestionario'];
  // Fecha de hoy para los saludos: «domingo 6 de diciembre».
  const MES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const todayLong = () => { const d = parseISO(todayISO()); return `${WEEK[dow(todayISO())].toLowerCase()} ${d.getDate()} de ${MES_L[d.getMonth()]}`; };
  // Fila de un atleta en la selección de usuarios: etapa vigente, semana, último peso y cómo va (stageNow).
  function athRowData(x) {
    const cs = currentStage(x), lw = lastWeight(x);
    const o = { stage: '', dates: '', week: '', seg: '', st: null, w: lw ? `${fmt(lw.v, 1)} kg` : '—', wd: lw ? fmtDate(lw.d, true) : '' };
    if (cs) {
      const { cw, stt, st } = stageNow(x, cs.s), w = wkOf(x, cw), now = stt === 'now' && w.s === cs.s;
      Object.assign(o, { stage: `E${cs.i + 1} · ${cs.s.tipo}`, dates: `${fmtDate(cs.s.inicio, true)} – ${fmtDate(cs.s.fin, true)}`, week: now ? `${w.j + 1}/${w.n}` : stt === 'next' ? 'Próxima' : 'Terminada', seg: now ? wkSeg(w.n, w.j) : '', st });
    } else o.stage = weekEtapa(x, currentWeek(x)) || 'Sin etapa';
    return o;
  }
  function viewSelect() {
    const ath = S.athletes, pgc = S.pg.clients || [];
    const count = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : 'Sin usuarios');
    // o.cols: columnas de la lista de atletas (etapa, semana, último peso, estado); en angosto se ven en la línea de abajo (o.meta).
    const row = (o) => `<li class="us-item">
        <button type="button" class="us-pick" data-action="${o.action}" data-id="${o.id}">
          <span class="us-who"><span class="avatar sm">${esc(initialsOf(o.name))}</span>
          <span class="us-text"><b>${esc(o.name)}</b>${o.metaHtml ? `<span class="small muted us-meta">${o.metaHtml}</span>` : o.meta ? `<span class="small muted us-meta">${esc(o.meta)}</span>` : ''}</span></span>
          ${o.cols || ''}
          ${ic('chevR', 16)}
        </button>
        <span class="us-tools">${o.tools}</span>
      </li>`;
    const card = (o) => `<section class="card us-card" style="--lc:${o.color}" aria-labelledby="${o.key}-title">
        <div class="us-head"><span class="lc-ic">${ic(o.icon, 22)}</span>
          <div class="us-title"><h2 id="${o.key}-title">${o.title}</h2><p class="small muted">${o.desc}</p></div>
          <span class="pill">${o.count}</span></div>
        ${o.rows ? `<ul class="us-list${o.cls ? ' ' + o.cls : ''}">${o.head || ''}${o.rows}</ul>` : `<div class="us-empty small muted">${o.empty}</div>`}
        <div class="us-foot"><button class="btn primary" data-action="${o.newAction}">${ic('plus', 15)} ${o.newLabel}</button></div>
      </section>`;
    const athRows = ath.map((x) => { const n = x.q.nombre || 'Sin nombre', r = athRowData(x); return row({ action: 'pickAthlete', id: x.id, name: n,
      metaHtml: [r.st ? `<span class="us-stt"><i class="st-dot ${r.st.key}" aria-hidden="true"></i>${esc(r.st.label)}</span>` : '', r.week && r.week.includes('/') ? `Semana ${r.week}` : r.week, r.w !== '—' ? r.w : '', esc(r.stage)].filter(Boolean).join(' · '),
      cols: `<span class="us-c us-stage"><b>${esc(r.stage)}</b>${r.dates ? `<span class="small muted">${r.dates}</span>` : ''}</span>
          <span class="us-c us-week"><b>${r.week || '—'}</b>${r.seg}</span>
          <span class="us-c us-w"><b>${r.w}</b>${r.wd ? `<span class="small muted">${r.wd}</span>` : ''}</span>
          <span class="us-c us-st">${r.st ? `<span class="pill ${pillCls[r.st.key]}" title="${esc(r.st.msg)}">${esc(r.st.label)}</span>` : '<span class="muted">—</span>'}</span>`,
      tools: `<button class="btn xs ghost icon" data-action="dupAthlete" data-id="${x.id}" title="Duplicar plan" aria-label="Duplicar plan de ${esc(n)}">${ic('copy', 13)}</button>
        <button class="btn xs ghost icon danger" data-action="delAthlete" data-id="${x.id}" title="Eliminar" aria-label="Eliminar a ${esc(n)}">${ic('trash', 13)}</button>` }); }).join('');
    const pgRows = pgc.map((c) => row({ action: 'pickPG', id: c.id, name: pgName(c), meta: c.creado ? `Desde ${fmtDate(c.creado, true)}` : '',
      tools: `<button class="btn xs ghost icon danger" data-action="delPGClient" data-id="${c.id}" title="Eliminar" aria-label="Eliminar a ${esc(pgName(c))}">${ic('trash', 13)}</button>` })).join('');
    return `<div class="home-head"><div class="home-hello">
        <div class="eyebrow">Hola, ${esc(PRO_NAME)} · ${todayLong()}</div>
        <h1 class="page-title">¿Con quién vas a trabajar hoy?</h1>
        <div class="page-sub">Elige un atleta o un usuario de población general. Cada grupo tiene sus propios usuarios y no comparten datos.</div>
      </div></div>
      <div class="us-grid">
        ${card({ key: 'us-ath', icon: 'user', color: 'var(--accent)', title: 'Atletas', desc: 'Cuestionario, plan y seguimiento', count: count(ath.length, 'atleta', 'atletas'),
          rows: athRows, cls: 'us-ath', head: '<li class="us-th" aria-hidden="true"><span>Atleta</span><span>Etapa vigente</span><span>Semana</span><span>Último peso</span><span>Cómo va</span></li>',
          empty: 'Aún no hay atletas. Crea el primero para empezar.', newAction: 'newAthlete', newLabel: 'Nuevo atleta' })}
        ${card({ key: 'us-pg', icon: 'people', color: 'var(--c-g)', title: 'Población general', desc: 'Apartado independiente de los atletas', count: count(pgc.length, 'usuario', 'usuarios'),
          rows: pgRows, empty: 'Aún no hay usuarios de población general.', newAction: 'newPGClient', newLabel: 'Nuevo usuario' })}
      </div>`;
  }

  // ---- Resumen del atleta elegido: sus tres apartados ----
  function homeHead(a) {
    const initials = a ? initialsOf(a.q.nombre) : '';
    const rc = a ? reqCalc(a) : null;
    const meta = a ? [rc.e.edad != null ? rc.e.edad + ' años' : null, weekEtapa(a, currentWeek(a)), `${S.athletes.length} ${S.athletes.length === 1 ? 'atleta' : 'atletas'} en total`].filter(Boolean).map(esc).join(' · ') : '';
    // Botón al acceso del cliente (bajo «Cambiar o gestionar»), con un punto que indica su estado.
    const acc = !a ? null : linkedUid(a) ? ['ok', 'Conectado'] : a.portal.token ? ['warn', 'Esperando al cliente'] : ['none', 'Sin enlace'];
    return `<div class="home-head">
      <div class="home-hello">
        <div class="eyebrow">Resumen del atleta · ${todayLong()}</div>
        <h1 class="page-title">Hola, ${esc(PRO_NAME)}. ¿Qué vas a trabajar hoy?</h1>
        <div class="page-sub">Cuestionario, Plan y Seguimiento comparten los datos del atleta activo: lo que cambies en uno se refleja en los demás.</div>
      </div>
      ${a ? `<div class="card athlete-bar">
        <span class="avatar sm">${esc(initials)}</span>
        <div class="ab-text"><span class="ab-label">Atleta activo</span><b>${esc(a.q.nombre || 'Sin nombre')}</b><span class="small muted">${meta}</span></div>
        <div class="ab-actions">
          <a class="btn sm" href="#/inicio">${ic('user', 14)} Cambiar de usuario</a>
          <button class="btn sm primary" data-action="newAthlete">${ic('plus', 14)} Nuevo atleta</button>
          <a class="btn sm ab-access" href="#/acceso" title="Acceso del cliente · ${acc[1]}" aria-label="Acceso del cliente (${acc[1]})">${ic('link', 14)} Acceso del cliente <span class="ab-dot ${acc[0]}" aria-hidden="true"></span></a>
        </div>
      </div>` : ''}
    </div>`;
  }

  function launchCard(o) {
    const title = o.disabled ? `<span class="lc-link">${o.title}</span>` : `<a class="lc-link" href="${o.href}">${o.title}</a>`;
    return `<article class="card launch-card ${o.disabled ? 'is-disabled' : ''}" style="--lc:${o.color}">
      <div class="lc-top"><span class="lc-ic">${ic(o.icon, 22)}</span><span class="lc-num">${o.n}</span></div>
      <h2>${title}</h2>
      <p class="lc-desc">${o.desc}</p>
      ${o.status ? `<div class="lc-status">${o.status}</div>` : ''}
      ${o.chips && !o.disabled ? `<div class="lc-chips">${o.chips}</div>` : ''}
      <div class="lc-cta">${o.disabled ? 'Crea un atleta para empezar' : `${o.cta} ${ic('arrowR', 16)}`}</div>
    </article>`;
  }

  // Avance del cuestionario en su tarjeta del resumen (atleta o Población general): secciones con respuestas y dónde seguir.
  function qProgress(q, r) {
    const done = Q_SECTIONS.filter((s) => s[2](q)).length, next = Q_SECTIONS.find((s) => !s[2](q));
    return { qStatus: `<div class="q-progress"><div class="progress"><span style="width:${(done / Q_SECTIONS.length) * 100}%"></span></div><span class="small muted nowrap">${done} de ${Q_SECTIONS.length} secciones</span></div>`,
      qChips: next ? `<a class="lc-chip" href="#/${r}" data-action="goQ" data-id="${next[0]}">Continuar en: ${next[1]}</a>` : '<span class="pill ok">Cuestionario completo</span>' };
  }
  // Avance del Plan en su tarjeta del resumen (atleta o Población general): kcal de cada tipo de día frente a su menú.
  function planProgress(a, r) {
    const pStatus = `<div class="lc-rows">${a.dayTypes.map((dt) => { const t = dayTargets(a, dt), tot = dayTotals(dt), p = adq(tot.kcal, t.kcal); return `<div class="lc-row"><span><span class="color-dot" style="background:${dcol(dt.color)}"></span> ${esc(dt.name)}</span><span><b class="kc">${t.kcal != null ? fmt(t.kcal) + ' kcal' : '—'}</b>${p != null ? ` <span class="small ${adqCls(p)}">menú ${fmt(p)}%</span>` : ''}</span></div>`; }).join('')}</div>`;
    const pChips = [['req', 'Requerimientos'], ['planif', 'Planificación'], ['menu', 'Menú diario'], ['dist', 'Distribución'], ['alimentos', 'Base de alimentos']].map(([k, l]) => `<a class="lc-chip" href="#/${r}/${k}">${l}</a>`).join('');
    return { pStatus, pChips };
  }
  // Avance del Seguimiento en su tarjeta del resumen (atleta o Población general; portal: fila del portal del cliente, solo atletas).
  function segProgress(a, portal) {
    const cw = currentWeek(a), lw = lastWeight(a);
    let st = null; for (let k = Math.min(cw, weekCount(a)); k >= 1; k--) { const s = status(a, k); if (s.key !== 'none') { st = s; break; } }
    const sStatus = `<div class="lc-rows">
      <div class="lc-row"><span>Semana</span><b>${esc(weekPos(a, cw))}</b></div>
      <div class="lc-row"><span>Último peso</span><b>${lw ? `${fmt(lw.v, 1)} kg <span class="small muted">${fmtDate(lw.d, true)}</span>` : '—'}</b></div>
      <div class="lc-row"><span>Estado</span>${st ? `<span class="pill ${pillCls[st.key]}">${st.label}</span>` : '<span class="pill">Sin datos</span>'}</div>
      ${portal ? `<div class="lc-row"><span>Portal del cliente</span>${linkedUid(a) ? '<span class="pill ok">Conectado</span>' : a.portal.token ? '<span class="pill warn">Enlace enviado</span>' : '<span class="pill">Sin acceso</span>'}</div>` : ''}
    </div>`;
    const sChips = [['panel', 'Panel'], ['diario', 'Registro diario'], ['semanal', 'Semanal'], ['guia', 'Instrucciones']].map(([k, l]) => `<button type="button" class="lc-chip" data-action="trackTab" data-v="${k}">${l}</button>`).join('');
    return { sStatus, sChips };
  }
  function launchGrid(a) {
    const dis = !a;
    let qStatus = '', pStatus = '', sStatus = '', qChips = '', pChips = '', sChips = '';
    if (a) {
      ({ qStatus, qChips } = qProgress(a.q, 'cuestionario'));
      ({ pStatus, pChips } = planProgress(a, 'plan'));
      ({ sStatus, sChips } = segProgress(a, true));
    }
    return `<div class="launch-grid">
      ${launchCard({ n: '01', icon: 'clip', color: 'var(--accent)', title: 'Cuestionario inicial', href: '#/cuestionario', desc: 'Datos básicos, objetivo, suplementación, actividad física, nutrición peri-entrenamiento, recordatorio de 24 h y consumo.', status: qStatus, chips: qChips, cta: 'Abrir cuestionario', disabled: dis })}
      ${launchCard({ n: '02', icon: 'target', color: 'var(--c-c)', title: 'Plan', href: '#/plan/req', desc: 'Requerimientos, planificación de las etapas, menú diario y distribución de comidas, con la base de alimentos.', status: pStatus, chips: pChips, cta: 'Abrir planificación', disabled: dis })}
      ${launchCard({ n: '03', icon: 'chart', color: 'var(--ok)', title: 'Seguimiento', href: '#/seg', desc: 'Panel de progreso, registro diario, seguimiento semanal e instrucciones.', status: sStatus, chips: sChips, cta: 'Abrir seguimiento', disabled: dis })}
    </div>`;
  }

  // ---- Población general: resumen del usuario elegido (apartado independiente de los atletas) ----
  // Tiene el cuestionario inicial, el Plan y el Seguimiento, los mismos de los atletas con sus propios datos (c.q; el Plan y el
  // seguimiento en c); los demás apartados se irán sumando.
  function viewPG() {
    const c = pgActive(), q = c.q, { qStatus, qChips } = qProgress(q, 'pg/cuestionario');
    const plan = Array.isArray(c.dayTypes), { pStatus, pChips } = plan ? planProgress(c, 'pg/plan') : { pStatus: '<span class="pill">Sin empezar</span>', pChips: '' };
    const { sStatus, sChips } = plan ? segProgress(c, false) : { sStatus: '<span class="pill">Sin empezar</span>', sChips: '' };
    const meta = [q.edad ? `${q.edad} años` : '', c.creado ? `Desde ${fmtDate(c.creado, true)}` : '', `${S.pg.clients.length} ${S.pg.clients.length === 1 ? 'usuario' : 'usuarios'} en total`].filter(Boolean).map(esc).join(' · ');
    return `<div class="home-head">
      <div class="home-hello">
        <div class="eyebrow">Resumen · Población general · ${todayLong()}</div>
        <h1 class="page-title">Hola, ${esc(PRO_NAME)}. ¿Qué vas a trabajar hoy?</h1>
        <div class="page-sub">Los datos de este usuario son solo de Población general: no se comparten con los atletas.</div>
      </div>
      <div class="card athlete-bar">
        <span class="avatar sm">${esc(initialsOf(pgName(c)))}</span>
        <div class="ab-text"><span class="ab-label">Usuario activo · Población general</span><b>${esc(pgName(c))}</b><span class="small muted">${meta}</span></div>
        <div class="ab-actions">
          <a class="btn sm" href="#/inicio">${ic('user', 14)} Cambiar de usuario</a>
          <button class="btn sm primary" data-action="newPGClient">${ic('plus', 14)} Nuevo usuario</button>
        </div>
      </div>
    </div>
    <div class="launch-grid">
      ${launchCard({ n: '01', icon: 'clip', color: 'var(--accent)', title: 'Cuestionario inicial', href: '#/pg/cuestionario', desc: 'Datos básicos, objetivo, suplementación, actividad física, nutrición peri-entrenamiento, recordatorio de 24 h y consumo.', status: qStatus, chips: qChips, cta: 'Abrir cuestionario' })}
      ${launchCard({ n: '02', icon: 'target', color: 'var(--c-c)', title: 'Plan', href: '#/pg/plan/req', desc: 'Requerimientos, planificación de las etapas, menú diario y distribución de comidas, con la base de alimentos de Población general.', status: pStatus, chips: pChips, cta: 'Abrir planificación' })}
      ${launchCard({ n: '03', icon: 'chart', color: 'var(--ok)', title: 'Seguimiento', href: '#/pg/seg', desc: 'Panel de progreso, registro diario, seguimiento semanal e instrucciones.', status: sStatus, chips: sChips, cta: 'Abrir seguimiento' })}
    </div>`;
  }

  function viewHome() {
    return homeHead(A()) + homeKpis(A()) + launchGrid(A());
  }
  // Resumen del atleta: cifras clave de hoy (etapa vigente, peso, cómo va y el plan del día). Mismos cálculos que el Panel.
  function homeKpis(a) {
    if (!a) return '';
    const x = currentStage(a), d = todayISO(), td = dayTypeFor(a, d), cells = [];
    if (x) {
      const s = x.s, { sk, cw, stt, ro, st } = stageNow(a, s), w = wkOf(a, cw), { p0 } = stageP0(a, s, sk), pL = ro ? ro.avg : null, now = stt === 'now' && w.s === s;
      cells.push(kpiCell(`Etapa · E${x.i + 1}`, now ? `Semana ${w.j + 1}<small>/ ${w.n}</small>` : stt === 'next' ? 'Próxima' : 'Terminada',
        `${esc(s.tipo)} · ${fmtDate(s.inicio)} – ${fmtDate(s.fin)}.`, now ? wkSeg(w.n, w.j) : ''));
      cells.push(kpiCell('Peso actual · media 7 días', pL != null ? `${fmt(pL, 2)}<small>kg</small>${p0 != null ? dpill(`${fmtS(((pL - p0) / p0) * 100, 1)} %`) : ''}` : '—',
        pL != null ? (p0 != null ? `${fmtS(pL - p0, 1)} kg desde el inicio de la etapa (${fmt(p0, 1)} kg).` : `Promedio de los 7 días al ${fmtDate(ro.d)}.`) : stt === 'next' ? `La etapa empieza el ${fmtDate(s.inicio)}.` : 'Aún no hay pesajes en la etapa.'));
      cells.push(kpiCell('Cómo va la etapa', `<span class="st-dot ${st.key}" aria-hidden="true"></span>${esc(st.label)}`,
        ro && ro.pct != null ? `Cambio semanal de la media de 7 días: ${fmtS(ro.pct)} %${ro.partial ? ' (faltan datos)' : ''}.` : st.msg));
    } else {
      cells.push(kpiCell('Etapa', '—', 'Define el objetivo y las fechas de una etapa en Plan › Planificación.'));
      const lw = lastWeight(a);
      cells.push(kpiCell('Último peso', lw ? `${fmt(lw.v, 1)}<small>kg</small>` : '—', lw ? `Anotado el ${fmtDate(lw.d)}.` : 'Aún no hay pesajes.'));
      cells.push(kpiCell('Cómo va', '—', 'Se evalúa por etapa.'));
    }
    const t = td ? dayTargets(a, td.dt) : null;
    cells.push(kpiCell(`Hoy · ${esc(WEEK[dow(d)].toLowerCase())}`, t && t.kcal != null ? `${fmt(t.kcal)}<small>kcal</small>${dpill(`<i class="dp-dot" style="background:${dcol(td.dt.color)}"></i>${esc(td.dt.name)}`)}` : td ? esc(td.dt.name) : '—',
      t && t.ok ? `P ${fmt(t.p)} g · C ${fmt(t.c)} g · G ${fmt(t.g)} g.` : td ? 'Faltan los requerimientos de la etapa.' : 'Sin tipo de día: márcalo en el calendario del Menú diario o define los días de entrenamiento de la etapa.'));
    return `<section class="card kpi-strip home-kpis" aria-label="Cómo va hoy">${cells.join('')}</section>`;
  }
  // Acceso del cliente del atleta activo: vista propia, a la que se entra desde el recuadro del atleta en el inicio.
  function viewAccess() {
    const a = A();
    return `<div class="page-head">
        <div><div class="eyebrow">Atleta activo · ${esc(a.q.nombre || 'Sin nombre')}</div><h1 class="page-title">Acceso del cliente</h1></div>
        <a class="btn sm" href="#/atleta">${ic('chevL', 14)} Volver al resumen</a>
      </div>
      ${segAccess(a)}`;
  }

  // =====================================================================
  // Cuestionario — importar desde el documento del cliente (.docx)
  // =====================================================================
  // El cliente responde el mismo cuestionario en un documento de Google; el coach lo descarga como Word (.docx) y la app
  // lo lee aquí, en el navegador (no se envía a ningún lado). Cada pregunta se reconoce por su texto, no por su posición,
  // y cada respuesta se lleva al formato de la app (1,64 m → 164 cm, «mujer» → Femenino…). Antes de guardar, una
  // revisión (T.qImp, transitorio) muestra qué queda en cada campo. Sin datos nuevos: llena los mismos campos de a.q.
  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  // Un .docx es un ZIP: busca el archivo en el directorio central y lo descomprime con DecompressionStream.
  async function zipText(buf, name) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf), dec = new TextDecoder();
    let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('zip');
    let off = dv.getUint32(e + 16, true);
    for (let k = dv.getUint16(e + 10, true); k > 0; k--) {
      if (dv.getUint32(off, true) !== 0x02014b50) throw new Error('zip');
      const method = dv.getUint16(off + 10, true), size = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true);
      const lo = dv.getUint32(off + 42, true), fname = dec.decode(u8.subarray(off + 46, off + 46 + nl));
      if (fname === name) {
        const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u8.subarray(start, start + size);
        if (method === 0) return dec.decode(data);
        if (method !== 8) throw new Error('zip');
        return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }
      off += 46 + nl + dv.getUint16(off + 30, true) + dv.getUint16(off + 32, true);
    }
    return null;
  }
  // Tablas del documento: [[celda]] con t = el texto sin las opciones (viñetas), all = todo el texto, opts = las opciones
  // y mark = la opción marcada con un formato distinto al de las demás (resaltado, negrita…), si el cliente marcó así.
  function docxTables(xml) {
    const d = new DOMParser().parseFromString(xml, 'application/xml');
    if (d.getElementsByTagName('parsererror').length) throw new Error('xml');
    const isW = (el, t) => el.namespaceURI === W_NS && el.localName === t;
    const kids = (el, t) => [...el.children].filter((c) => isW(c, t));
    const desc = (el, t) => [...el.getElementsByTagNameNS(W_NS, t)];
    const inCell = (el) => { for (let p = el.parentElement; p; p = p.parentElement) if (isW(p, 'tc')) return true; return false; };
    const pText = (p) => { let s = ''; const walk = (n) => { for (const c of n.children) { if (isW(c, 't')) s += c.textContent; else if (isW(c, 'tab')) s += ' '; else if (isW(c, 'br') || isW(c, 'cr')) s += '\n'; else if (!isW(c, 'p') && !isW(c, 'rPr') && !isW(c, 'pPr')) walk(c); } }; walk(p); return s; };
    const sig = (p) => desc(p, 'rPr').map((r) => ['highlight', 'shd', 'b', 'u', 'color'].map((k) => { const x = kids(r, k)[0]; if (!x) return ''; const v = (k === 'shd' ? x.getAttributeNS(W_NS, 'fill') : x.getAttributeNS(W_NS, 'val')) || (k === 'shd' ? '' : '1'); return !v || /^(none|auto|0|false|ffffff|000000)$/i.test(v) ? '' : k + v; }).join('')).find(Boolean) || '';
    const clean = (ls) => ls.join('\n').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
    const cell = (tc) => {
      const ls = desc(tc, 'p').map((p) => ({ t: pText(p), li: desc(p, 'numPr').length > 0, sig: sig(p) }));
      const opts = ls.filter((l) => l.li && l.t.trim());
      let mark = '';
      if (opts.length > 1) { const c = {}; opts.forEach((o) => { c[o.sig] = (c[o.sig] || 0) + 1; }); const top = Math.max(...Object.values(c)); const maj = (c[''] || 0) === top ? '' : Object.keys(c).find((s) => c[s] === top); const odd = opts.filter((o) => o.sig !== maj); if (odd.length === 1 && odd[0].sig) mark = odd[0].t.trim(); }
      return { t: clean(ls.filter((l) => !l.li).map((l) => l.t)), all: clean(ls.map((l) => l.t)), opts: opts.map((o) => o.t.trim()), mark };
    };
    return desc(d, 'tbl').filter((t) => !inCell(t)).map((t) => kids(t, 'tr').map((tr) => kids(tr, 'tc').map(cell)));
  }
  const qiN = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
  const QI_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const QI_NO = /^(no|nop|ninguno|ninguna|nada|-+|x|—|descanso|libre|off|no entreno|no entrena|sin entreno)$/;
  const QI_NIVEL = ['Principiante (menos de 1 año entrenando con continuidad)', 'Intermedio (1-3 años)', 'Avanzado (más de 3 años, con programación estructurada)'];
  const QI_PESO = ['Estoy ganando peso', 'Estoy perdiendo peso', 'He estado estable'];
  const qiR = (v, st = 'ok', note = '', show) => ({ v, st, note, show: show ?? (Array.isArray(v) ? v.join(' · ') : String(v ?? '')) });
  // Respuestas → formato de la app. Cada una devuelve { v, st: ok | adj (ajustada) | bad (revisar), note, show }.
  const QI_CONV = {
    text: (s) => qiR(s),
    date(s) {
      const t = qiN(s); let m = String(s).match(/(\d{4})-(\d{2})-(\d{2})/), y, mo, da;
      if (m) return qiR(m[0], 'ok', '', fmtDate(m[0]));
      if ((m = String(s).match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{2,4})/))) { da = +m[1]; mo = +m[2]; y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; }
      else if ((m = t.match(/(\d{1,2}) (?:de )?([a-z]+)(?: (?:de |del )?(\d{4}))?/))) { const k = m[2].startsWith('set') ? 8 : QI_MESES.indexOf(m[2].slice(0, 3)); if (k < 0) return qiR('', 'bad', 'No se entendió la fecha: queda la de la app.'); da = +m[1]; mo = k + 1; y = m[3] ? +m[3] : new Date().getFullYear(); }
      else return qiR('', 'bad', 'No se entendió la fecha: queda la de la app.');
      const iso = `${y}-${pad(mo)}-${pad(da)}`; if (!parseISO(iso) || mo > 12 || da > 31) return qiR('', 'bad', 'No se entendió la fecha: queda la de la app.');
      return qiR(iso, /\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{4}/.test(s) ? 'ok' : 'adj', `Fecha escrita → ${fmtDate(iso)}`, fmtDate(iso));
    },
    num(s, unit = /kg|kgs|kilos?|anos|años|%|cm|\/ ?10|de 10|aprox\w*/gi) {
      const m = String(s).match(/\d+(?:[.,]\d+)?/); if (!m) return qiR('', 'bad', 'No tiene un número.');
      const rest = String(s).replace(m[0], '').replace(unit, '').replace(/[()\s.,;:-]+/g, ' ').trim();
      return qiR(m[0], rest ? 'adj' : 'ok', rest ? `Se quitó «${rest}»` : '');
    },
    altura(s) {
      const m = String(s).match(/\d+(?:[.,]\d+)?/); if (!m) return qiR('', 'bad', 'No tiene un número.');
      const n = parseFloat(m[0].replace(',', '.'));
      if (n > 0 && n < 3) { const cm = String(Math.round(n * 100)); return qiR(cm, 'adj', `${m[0]} m → ${cm} cm`); }
      return QI_CONV.num(s, /cm|cms|mts?|metros?/gi);
    },
    sexo(s) {
      const t = qiN(s); const v = /^(m|masc\w*|hombre|varon|h)\b/.test(t) ? 'Masculino' : /^(f|fem\w*|mujer|m u j e r)\b/.test(t) ? 'Femenino' : '';
      if (!v) return qiR('', 'bad', 'No se reconoce: elige el sexo en el cuestionario.');
      return qiR(v, String(s).trim() === v ? 'ok' : 'adj', String(s).trim() === v ? '' : `«${s.trim()}» → ${v}`);
    },
    pasos(s) {
      const t = qiN(s), nums = t.match(/\d+(?:[.,]\d+)*/g) || [];
      if (!nums.length) return qiR('', 'bad', 'No tiene un número.');
      if (nums.length > 1) return qiR(String(s).trim());
      let n = parseFloat(nums[0].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
      if (/\bmil\b|\d\s*k\b/.test(t) || n < 100) n *= 1000;
      const v = Math.round(n).toLocaleString('es-CL');
      return qiR(v, v === String(s).trim() ? 'ok' : 'adj', v === String(s).trim() ? '' : `«${s.trim()}» → ${v}`);
    },
    nivel(s) {
      const t = qiN(s), o = QI_NIVEL;
      const v = /principiante|novato|inicio|empezando/.test(t) ? o[0] : /intermedio/.test(t) ? o[1] : /avanzado/.test(t) ? o[2] : '';
      if (!v) return qiR('', 'bad', 'No se reconoce: elige el nivel en el cuestionario.');
      return qiR(v, qiN(v) === t ? 'ok' : 'adj', qiN(v) === t ? '' : `«${s.trim()}» → ${v.replace(/ \(.*/, '')}`, v.replace(/ \(.*/, ''));
    },
    motivo(s) {
      const t = qiN(s), v = [];
      if (/grasa|bajar|perder|definir|adelgaz|deficit/.test(t)) v.push('Pérdida de grasa');
      if (/musculo|muscular|masa|volumen|ganar|hipertrof/.test(t)) v.push('Aumento de masa muscular');
      const exact = v.length === 1 && qiN(v[0]) === t;
      if (!v.length) return qiR({ m: [], d: s.trim() }, 'bad', 'No se reconoce la casilla: el texto queda como detalle.', s.trim());
      return qiR({ m: v, d: exact ? '' : s.trim() }, exact ? 'ok' : 'adj', exact ? '' : `Casilla «${v.join('» y «')}»; el texto queda como detalle.`, v.join(' · '));
    },
    pesoCambio(s) {
      const t = qiN(s), hits = [[/ganando|subiendo|aument|subi\b|gane\b/, 'Estoy ganando peso'], [/perdiendo|bajando|baje\b|disminu/, 'Estoy perdiendo peso'], [/estable|igual|mantengo|mismo|manten/, 'He estado estable']]
        .map(([re, o]) => { const m = t.match(re); return m ? [m.index, o] : null; }).filter(Boolean).sort((x, y) => x[0] - y[0]);
      if (!hits.length) return qiR({ o: '', d: s.trim() }, 'bad', 'No se reconoce la opción: el texto queda como comentario.', s.trim());
      const v = hits[0][1], exact = qiN(v) === t;
      return qiR({ o: v, d: exact ? '' : s.trim() }, exact ? 'ok' : 'adj', exact ? '' : `Opción «${v}»; el texto queda como comentario.`, v);
    },
    sup(s) {
      const t = qiN(s);
      if (/^(no|ninguno|ninguna|nada)( tomo| consumo| uso)?( ningun)?( suplementos?)?$/.test(t)) return qiR([], 'ok', 'Sin suplementos.', 'Ninguno');
      const ls = String(s).split(/\n|;/).map((x) => x.trim()).filter(Boolean);
      return qiR(ls, 'adj', `${ls.length === 1 ? 'Quedó en «Cuál»' : `Cada línea es un suplemento (${ls.length}), en «Cuál»`}: revisa día, horario, cantidad y marca.`, ls.join('\n'));
    },
    consume(s) {
      const raw = String(s || '').trim(), t = qiN(raw);
      if (!t) return qiR('', 'empty');
      const lead = t.match(/^(si|s|no|n|a veces|aveces|a vece|ocasional\w*|mo|bo|nop)\b\s*(.*)$/);
      if (!lead) return qiR('', 'bad', `«${raw}» no es Sí, No ni A veces: queda en Frecuencia.`, '—');
      const k = lead[1], rest = lead[2], v = /^(si|s)$/.test(k) ? 'Sí' : /^(no|n|nop)$/.test(k) ? 'No' : /^(mo|bo)$/.test(k) ? 'No' : 'A veces';
      const typo = /^(mo|bo)$/.test(k) || k === 'aveces' || k === 'a vece';
      return qiR(v, rest ? 'adj' : typo ? 'adj' : 'ok', rest ? `«${raw}»: el resto pasó a Frecuencia.` : typo ? `«${raw}» se leyó como «${v}»` : '');
    },
  };
  // Preguntas del documento: [sección, inicio del texto de la pregunta, etiqueta, campo, tipo].
  const QI_FIELDS = [
    ['q-datos', 'fecha de inicio', 'Fecha de inicio', 'fechaInicio', 'date'], ['q-datos', 'nombre', 'Nombre', 'nombre', 'text'],
    ['q-datos', 'edad', 'Edad', 'edad', 'num'], ['q-datos', 'sexo', 'Sexo', 'sexo', 'sexo'], ['q-datos', 'altura', 'Altura (cm)', 'altura', 'altura'],
    ['q-datos', 'peso', 'Peso (kg)', 'peso', 'num'], ['q-datos', '% graso', '% Graso', 'grasa', 'num'], ['q-datos', 'cantidad de masa muscular', 'Masa muscular (kg)', 'masaMuscular', 'num'],
    ['q-datos', 'ocupacion', 'Ocupación', 'ocupacion', 'text'], ['q-datos', 'horas de sueno', 'Horas de sueño', 'sueno', 'text'], ['q-datos', 'nivel de estres', 'Estrés (1-10)', 'estres', 'num'],
    ['q-obj', 'motivo de la consulta', 'Motivo de la consulta', 'motivo', 'motivo'], ['q-obj', 'tu peso ha cambiado', '¿Cambió su peso en 3 meses?', 'pesoCambio', 'pesoCambio'],
    ['q-sup', 'suplementos que consumes', 'Suplementos', 'suplementos', 'sup'],
    ['q-act', 'cantidad de pasos', 'Pasos diarios', 'pasos', 'pasos'], ['q-act', 'como describirias tu nivel', 'Nivel de entrenamiento', 'nivel', 'nivel'],
    ...Q_PERI.map(([k, l]) => ['q-peri', qiN(l).slice(0, 26), l, 'peri.' + k, 'text']),
    ...Q_TEND.map(([k, l]) => ['q-tend', qiN(l).slice(0, 26), l, 'tend.' + k, 'text']),
  ];
  const qiGet = (q, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), q);
  const qiSet = (q, path, v) => { const ks = path.split('.'), last = ks.pop(); const o = ks.reduce((x, k) => (x[k] = isPlain(x[k]) ? x[k] : {}), q); o[last] = v; };
  // Arma la revisión: un ítem por campo, con lo que dice el documento (raw), lo que queda en la app (r), lo que ya tiene
  // la app (cur) y cómo se aplica (apply). Las tablas (semana, recordatorio, frecuencia) son un ítem cada una.
  function qImpBuild(a, tables, file) {
    const q = a.q, items = [], extra = [], used = new Set();
    const add = (it) => { it.has = it.cur !== '' && it.cur != null && it.k !== 'fechaInicio'; it.same = it.has && qiN(it.cur) === qiN(it.r.show); items.push(it); };
    const rows = tables.flatMap((t, ti) => t.map((cs, ri) => ({ cs, id: ti + ':' + ri, ti })));
    // Preguntas de una respuesta
    const free = QI_FIELDS.slice();
    rows.forEach((row) => {
      const cs = row.cs; if (cs.length < 2) return;
      const lab = qiN(cs[0].t || cs[0].all); if (!lab) return;
      const fi = free.findIndex((f) => lab.startsWith(f[1]) || (lab.length >= 14 && f[1].startsWith(lab)));
      if (fi < 0) return;
      const [sec, , label, path, type] = free.splice(fi, 1)[0]; used.add(row.id);
      let raw = cs.slice(1).map((c) => c.all).filter(Boolean).join('\n'), marked = false;
      if (!raw && cs[0].mark) { raw = cs[0].mark; marked = true; }
      const r = raw ? QI_CONV[type](raw) : qiR('', 'empty');
      if (marked && r.st !== 'bad') { r.st = 'adj'; r.note = 'Opción marcada en el documento (no escrita).'; }
      const curOf = { motivo: () => [...(q.motivo || []), q.motivoDetalle].filter(Boolean).join(' · '), pesoCambio: () => [q.pesoCambio, q.pesoCambioDetalle].filter(Boolean).join(' · '),
        suplementos: () => (q.suplementos || []).map((x) => x.cual).filter(Boolean).join('\n'), fechaInicio: () => fmtDate(q.fechaInicio), nivel: () => String(q.nivel || '').replace(/ \(.*/, '') };
      add({ k: path, type, sec, lab: label, raw, r, cur: curOf[path] ? curOf[path]() : String(qiGet(q, path) ?? '') });
    });
    // Semana de entrenamiento
    const wi = rows.findIndex((x) => x.cs.length >= 8 && qiN(x.cs[1].t) === 'lunes');
    if (wi >= 0) {
      const sem = {}, rawRows = [];
      rows.slice(wi + 1).filter((x) => x.ti === rows[wi].ti).forEach((x) => {
        const lab = qiN(x.cs[0].t), wr = Q_WEEK_ROWS.find(([, l]) => lab.startsWith(qiN(l).slice(0, 18)));
        if (!wr) return; used.add(x.id); sem[wr[0]] = {}; rawRows.push(wr);
        x.cs.slice(1, 8).forEach((c, d) => { if (c.all) sem[wr[0]][d] = c.all; });
      });
      used.add(rows[wi].id);
      const any = Object.values(sem).some((o) => Object.keys(o).length);
      const tipos = sem.tipo || {}, on = [], restW = [];
      for (let d = 0; d < 7; d++) { const t = qiN(tipos[d]); if (t && !QI_NO.test(t) && !/^descanso/.test(t)) on.push(d); else if (tipos[d]) restW.push(`«${String(tipos[d]).trim()}»`); }
      const curSem = Object.values(q.semana || {}).some((o) => isPlain(o) && Object.values(o).some(Boolean));
      add({ k: 'semana', type: 'week', sec: 'q-act', lab: 'Semana de entrenamiento', grid: 'week', raw: any ? 'tabla' : '', sem, r: any ? qiR(sem, 'ok', '', JSON.stringify(sem)) : qiR('', 'empty'),
        cur: curSem ? JSON.stringify(q.semana) : '' });
      if (Object.keys(tipos).length) {
        const show = on.length ? on.map((d) => DOW_S[d]).join(' · ') : 'Ninguno';
        add({ k: 'diasEntreno', type: 'days', sec: 'q-act', lab: 'Días de entrenamiento', raw: WEEK.map((w, d) => `${DOW_S[d]}: ${tipos[d] || '—'}`).join(' · '), on,
          r: qiR(on, restW.length ? 'adj' : 'ok', restW.length ? `${[...new Set(restW)].join(', ').replace(/, ([^,]*)$/, ' y $1')} se leyeron como descanso.` : '', show),
          cur: (q.diasEntreno || []).length ? q.diasEntreno.slice().sort().map((d) => DOW_S[d]).join(' · ') : '' });
      }
    }
    // Recordatorio de 24 h
    const ri = rows.findIndex((x) => x.cs.length >= 4 && qiN(x.cs[0].t) === 'comida' && qiN(x.cs[1].t).startsWith('horario'));
    if (ri >= 0) {
      used.add(rows[ri].id);
      const rec = rows.slice(ri + 1).filter((x) => x.ti === rows[ri].ti && x.cs.length >= 4).map((x) => { used.add(x.id); return { comida: x.cs[0].all, horario: x.cs[1].all, ej1: x.cs[2].all, ej2: x.cs[3].all }; });
      const any = rec.some((x) => x.horario || x.ej1 || x.ej2);
      add({ k: 'rec', type: 'rec', sec: 'q-rec', lab: 'Recordatorio de 24 h', grid: 'rec', rec, raw: any ? 'tabla' : '', r: any ? qiR(rec, 'ok', '', JSON.stringify(rec)) : qiR('', 'empty'),
        cur: (q.rec || []).some((x) => x.horario || x.ej1 || x.ej2) ? JSON.stringify(q.rec) : '' });
    }
    // Frecuencia de consumo
    const fi0 = rows.findIndex((x) => qiN((x.cs[0] || {}).t) === 'alimento' && x.cs.length >= 3);
    if (fi0 >= 0) {
      used.add(rows[fi0].id);
      const foods = [...Q_FREC_L, ...Q_FREC_R], frec = [];
      rows.slice(fi0 + 1).filter((x) => x.ti === rows[fi0].ti).forEach((x) => {
        used.add(x.id);
        for (let i = 0; i + 2 < x.cs.length + 0 && i < x.cs.length; i += 3) {
          const nm = qiN(x.cs[i].t); if (!nm) continue;
          const f = foods.find((g) => nm.startsWith(qiN(g).slice(0, 12)) || qiN(g).startsWith(nm));
          const c = (x.cs[i + 1] || {}).all || '', fr = (x.cs[i + 2] || {}).all || '';
          if (!f) { if (c || fr) extra.push({ lab: x.cs[i].t, raw: [c, fr].filter(Boolean).join(' · ') }); continue; }
          const r = QI_CONV.consume(c), rest = /el resto/.test(r.note) ? c.replace(/^\s*(s[ií]|no|a ?veces)\s*[,.;:-]?\s*/i, '') : r.st === 'bad' ? c : '';
          const fq = [rest, fr].filter(Boolean).join(' · ');
          frec.push({ f, c, fr, r, frec: fq, e: { v: r.v || '', frec: fq } });
        }
      });
      const any = frec.some((x) => x.c || x.fr), att = frec.filter((x) => x.r.st === 'adj' || x.r.st === 'bad');
      frec.forEach((x) => { x.o0 = qiCanon(x.e); });
      add({ k: 'frec', type: 'frec', sec: 'q-frec', lab: 'Frecuencia de consumo', grid: 'frec', frec, raw: any ? 'tabla' : '',
        r: any ? qiR(frec, att.some((x) => x.r.st === 'bad') ? 'bad' : att.length ? 'adj' : 'ok', att.length ? `${att.length} ${att.length === 1 ? 'respuesta ajustada' : 'respuestas ajustadas o para revisar'}` : '', JSON.stringify(frec.map((x) => [x.r.v, x.frec]))) : qiR('', 'empty'),
        cur: Object.values(q.frec || {}).some((o) => o && (o.consume || o.frec)) ? JSON.stringify(q.frec) : '' });
    }
    // Texto que no corresponde a ninguna pregunta (filas que agregó el cliente…)
    rows.forEach((row) => {
      if (used.has(row.id) || row.cs.length < 2) return;
      const lab = row.cs[0].t || row.cs[0].all, ans = row.cs.slice(1).map((c) => c.all).filter(Boolean).join(' · '), n = qiN(lab);
      if (!ans || /^(aclaracion|instrucciones)/.test(n)) return;
      extra.push({ lab, raw: ans });
    });
    // Copia editable de cada respuesta (e), con la forma del cuestionario; o0 = cómo se leyó, para saber si se editó.
    items.forEach((it) => { it.e = it.r.st === 'empty' || it.type === 'frec' ? null : qiE(it); it.o0 = qiCanon(it.e); });
    const nm = (items.find((x) => x.k === 'nombre') || {}).r;
    return { aid: a.id, file, items, extra, docName: nm && nm.v ? nm.v : '', pick: {}, filter: 'all' };
  }
  // Respuesta editable en la revisión: la misma forma que usa el cuestionario.
  function qiE(it) {
    const v = it.r.v;
    switch (it.type) {
      case 'motivo': return { m: [...((v && v.m) || [])], d: (v && v.d) || '' };
      case 'pesoCambio': return { o: (v && v.o) || '', d: (v && v.d) || '' };
      case 'sup': return { list: (v || []).map((c) => ({ cual: c, dia: '', horario: '', cantidad: '', marca: '' })) };
      case 'days': return { on: (it.on || []).slice() };
      case 'week': return { sem: JSON.parse(JSON.stringify(it.sem)) };
      case 'rec': return { rec: it.rec.map((x) => ({ ...x })) };
      default: return { v: v == null ? '' : String(v) };
    }
  }
  // Para comparar: sin textos vacíos ni espacios sobrantes (un campo que se tocó y quedó igual no cuenta como editado).
  function qiCanon(v) {
    const c = (x) => {
      if (typeof x === 'string') return x.trim() || undefined;
      if (Array.isArray(x)) return x.map(c);
      if (isPlain(x)) { const o = {}; Object.keys(x).sort().forEach((k) => { const y = c(x[k]); if (y !== undefined) o[k] = y; }); return Object.keys(o).length ? o : undefined; }
      return x;
    };
    return JSON.stringify(c(v)) || '';
  }
  const qiRowSt = (x) => (qiCanon(x.e) !== x.o0 ? 'edit' : x.r.st);
  const qiEdited = (it) => (it.type === 'frec' ? it.frec.some((x) => qiRowSt(x) === 'edit') : !!it.e && qiCanon(it.e) !== it.o0);
  // Estado que se ve: el de la lectura o «Editada» si se corrigió en la revisión (en la frecuencia, según sus filas).
  function qiSt(it) {
    if (it.r.st === 'empty') return 'empty';
    if (it.type === 'frec') { const s = it.frec.map(qiRowSt); return s.includes('bad') ? 'bad' : s.includes('adj') ? 'adj' : s.includes('edit') ? 'edit' : 'ok'; }
    return qiEdited(it) ? 'edit' : it.r.st;
  }
  // Escribe en el cuestionario lo que quedó en la revisión (lo leído o lo editado).
  function qiApply(qq, it) {
    const e = it.e, blank = () => ({ cual: '', dia: '', horario: '', cantidad: '', marca: '' });
    switch (it.type) {
      case 'motivo': qq.motivo = e.m.slice(); qq.motivoDetalle = e.d; break;
      case 'pesoCambio': qq.pesoCambio = e.o; qq.pesoCambioDetalle = e.d; break;
      case 'sup': { const l = e.list.filter((x) => x && Object.values(x).some((y) => String(y || '').trim())).map((x) => ({ ...blank(), ...x })); qq.suplementos = l.length ? l : [blank()]; break; }
      case 'days': qq.diasEntreno = e.on.slice().sort((x, y) => x - y); break;
      case 'week': qq.semana = JSON.parse(JSON.stringify(e.sem)); break;
      case 'rec': e.rec.forEach((x, i) => { qq.rec[i] = { comida: x.comida || (qq.rec[i] || {}).comida || Q_REC[i] || 'Otra comida', horario: x.horario || '', ej1: x.ej1 || '', ej2: x.ej2 || '' }; }); break;
      case 'frec': it.frec.forEach((x) => { if (x.e.v || x.e.frec) qq.frec[slug(x.f)] = { consume: x.e.v, frec: x.e.frec }; }); break;
      default: qiSet(qq, it.k, e.v);
    }
  }
  // Qué se usa en un campo que ya tiene datos: el del documento o el de la app (por defecto, el de la app).
  const qiPick = (X, it) => X.pick[it.k] || 'app';
  // Se escribe si hay respuesta, no es igual a la de la app, no se eligió mantener la de la app y no quedó en blanco.
  const qiWill = (X, it) => it.r.st !== 'empty' && !it.same && (!it.has || qiPick(X, it) === 'doc') && (it.type === 'frec' || qiCanon(it.e) !== '');
  async function qImpFile(f) {
    try {
      const xml = await zipText(await f.arrayBuffer(), 'word/document.xml'); if (!xml) throw new Error('doc');
      const X = qImpBuild(qCtx().o, docxTables(xml), f.name);
      if (X.items.filter((it) => it.r.st !== 'empty').length < 3) { toast('No encontré las preguntas del cuestionario en este documento.'); return; }
      T.qImp = X; render(); window.scrollTo(0, 0);
    } catch { toast('No pude leer el archivo. Descárgalo desde Google Docs como Microsoft Word (.docx) y vuelve a intentarlo.'); }
  }
  const QI_PILL = { ok: '<span class="pill ok">Tal cual</span>', adj: '<span class="pill warn">Ajustada</span>', bad: '<span class="pill bad">Revisar</span>', edit: '<span class="pill qi-edit">Editada</span>', empty: '<span class="pill qi-none">Sin respuesta</span>' };
  const QI_UNIT = { edad: 'años', altura: 'cm', peso: 'kg', grasa: '%', masaMuscular: 'kg' };
  // Campo para corregir una respuesta en la revisión, con el mismo tipo de campo del cuestionario. Se enlaza a la copia
  // editable (#qImp.items.<i>.e): nada llega al atleta hasta «Completar el cuestionario».
  function qiEditor(it, i) {
    const b = `#qImp.items.${i}.e`, e = it.e, al = (s) => `aria-label="${esc(s)}"`;
    const chk = (path, opts) => `<div class="chips qi-chips">${opts.map((o) => `<label class="chip"><input type="checkbox" data-bind="${path}" data-multi value="${esc(o)}" ${(getP(path) || []).includes(o) ? 'checked' : ''}><span class="box"></span>${esc(o)}</label>`).join('')}</div>`;
    switch (it.type) {
      case 'sexo': return SEL(b + '.v', [['', 'Seleccionar'], 'Masculino', 'Femenino'], { attrs: al(it.lab) });
      case 'nivel': return SEL(b + '.v', [['', 'Seleccionar'], ...QI_NIVEL.map((o) => [o, o.replace(/ \(.*/, '')])], { attrs: al(it.lab) });
      case 'date': return D(b + '.v');
      case 'motivo': return chk(b + '.m', ['Pérdida de grasa', 'Aumento de masa muscular']) + TA(b + '.d', { rows: 2, ph: 'Detalle del objetivo', attrs: 'data-live aria-label="Detalle del objetivo"' });
      case 'pesoCambio': return SEL(b + '.o', [['', 'Seleccionar'], ...QI_PESO], { attrs: al(it.lab) }) + TA(b + '.d', { rows: 2, ph: 'Comentario', attrs: 'data-live aria-label="Comentario"' });
      case 'days': return `<div class="qi-days" role="group" aria-label="Días de entrenamiento">${DOW_S.map((d, k) => { const on = e.on.includes(k); return `<button type="button" class="${on ? 'on' : ''}" data-action="qImpDay" data-k="${it.k}" data-d="${k}" aria-pressed="${on}" title="${WEEK[k]}: ${on ? 'Entrenamiento' : 'Descanso'}. Toca para cambiar">${d}</button>`; }).join('')}</div>
        <div class="hint">${e.on.length ? `${e.on.length} de entrenamiento y ${7 - e.on.length} de descanso` : 'Todos los días quedan de descanso'}</div>`;
      case 'sup': return `<div class="qi-sups">${e.list.map((x, j) => `<div class="qi-sup">
          <div class="qi-sup-h">${I(`${b}.list.${j}.cual`, { live: true, ph: 'Cuál', attrs: `aria-label="Suplemento ${j + 1}: cuál"` })}<button type="button" class="btn sm ghost icon" data-action="qImpSup" data-k="${it.k}" data-j="${j}" title="Quitar este suplemento" aria-label="Quitar el suplemento ${j + 1}">${ic('x', 14)}</button></div>
          <div class="qi-sup-g">${[['dia', 'Qué día'], ['horario', 'Horario'], ['cantidad', 'Cantidad'], ['marca', 'Marca']].map(([k, l]) => I(`${b}.list.${j}.${k}`, { live: true, ph: l, attrs: `aria-label="Suplemento ${j + 1}: ${l.toLowerCase()}"` })).join('')}</div></div>`).join('')}
        ${e.list.length ? '' : '<div class="small muted">Sin suplementos.</div>'}
        <button type="button" class="btn xs" data-action="qImpSup" data-k="${it.k}">${ic('plus', 13)} Agregar suplemento</button></div>`;
      default: {
        if (/^(peri|tend)\./.test(it.k) || it.k === 'ocupacion') return TA(b + '.v', { rows: 2, attrs: `data-live ${al(it.lab)}` });
        const f = I(b + '.v', { live: true, attrs: al(it.lab) });
        return QI_UNIT[it.k] ? suffix(f, QI_UNIT[it.k]) : f;
      }
    }
  }
  function qImpView(a, pg = false) {
    const X = T.qImp, q = a.q, its = X.items, f = X.filter;
    const st = new Map(its.map((it) => [it, qiSt(it)]));
    const cnt = (k) => its.filter((it) => st.get(it) === k).length;
    const cfs = its.filter((it) => it.has && !it.same && it.r.st !== 'empty');
    const will = its.filter((it) => qiWill(X, it)), kept = cfs.filter((it) => qiPick(X, it) !== 'doc').length;
    const nEd = will.filter((it) => st.get(it) === 'edit' || (it.type === 'frec' && qiEdited(it))).length;
    // El filtro usa cómo se leyó cada respuesta (no si ya se editó): así una fila no desaparece mientras se corrige.
    const att = (it) => it.r.st === 'adj' || it.r.st === 'bad';
    const show = (it) => f === 'all' || (f === 'att' ? att(it) : it.has && !it.same && it.r.st !== 'empty');
    const isKept = (it) => it.has && !it.same && qiPick(X, it) !== 'doc';
    const canEd = (it) => it.r.st !== 'empty' && !it.same && !isKept(it);
    const isOpen = (it) => canEd(it) && (it.open || att(it));
    const docTxt = (s) => (s ? `<div class="qi-raw">${esc(s)}</div>` : '<span class="muted">—</span>');
    const edNote = (k, lab) => `<div class="qi-note edit">Editada por ti · <button type="button" class="qi-reset" data-action="qImpReset" data-k="${k}" aria-label="Volver a lo que se leyó del documento: ${esc(lab)}">volver a lo leído</button></div>`;
    const note = (it) => (it.e && qiEdited(it) && !it.grid ? edNote(it.k, it.lab) : it.r.note ? `<div class="qi-note ${it.r.st}">${esc(it.r.note)}</div>` : '');
    const cfBox = (it) => {
      if (!it.has || it.same || it.r.st === 'empty') return it.same ? '<div class="qi-note">Igual a lo que ya tiene la app.</div>' : '';
      const p = qiPick(X, it);
      return `<div class="qi-cf"><span class="qi-cf-l">La app ya tiene: <b>${it.grid ? 'datos en la tabla' : esc(it.cur)}</b></span><div class="seg sm">${[['app', 'Mantener'], ['doc', 'Usar el documento']].map(([v, l]) => `<button type="button" class="${p === v ? 'active' : ''}" data-action="qImpPick" data-k="${it.k}" data-v="${v}" aria-pressed="${p === v}">${l}</button>`).join('')}</div></div>`;
    };
    const pen = (it) => `<button type="button" class="btn sm ghost icon qi-pen" data-action="qImpEdit" data-k="${it.k}" title="Editar esta respuesta" aria-label="Editar: ${esc(it.lab)}">${ic('edit', 14)}</button>`;
    const val = (it) => {
      if (it.r.st === 'empty') return '<span class="muted">Queda como está</span>';
      if (isKept(it)) return `<div class="qi-v qi-kept">${esc(it.cur) || '<span class="muted">—</span>'}</div>`;
      if (isOpen(it)) return `<div class="qi-ed">${qiEditor(it, its.indexOf(it))}</div>`;
      return `<div class="qi-vrow"><div class="qi-v">${esc(it.r.show) || '<span class="muted">—</span>'}</div>${canEd(it) ? pen(it) : ''}</div>`;
    };
    const rowHtml = (it) => `<tr class="qi-r is-${st.get(it)}" data-qi="${it.k}"><td class="qi-q">${esc(it.lab)}</td><td class="qi-doc">${docTxt(it.raw)}</td><td class="qi-app">${val(it)}${note(it)}${cfBox(it)}</td><td class="qi-st">${QI_PILL[st.get(it)]}</td></tr>`;
    const dash = '<span class="muted">—</span>';
    const grid = (it) => {
      const i = its.indexOf(it), b = `#qImp.items.${i}.e`, open = isOpen(it);
      if (it.grid === 'week') {
        const dd = its.find((x) => x.k === 'diasEntreno'), on = dd && dd.e ? dd.e.on : [];
        const rows = open ? Q_WEEK_ROWS : Q_WEEK_ROWS.filter(([k]) => it.e.sem[k] && Object.values(it.e.sem[k]).some((v) => String(v || '').trim()));
        return `<div class="table-wrap"><table class="t qi-week${open ? ' is-open' : ''}"><thead><tr><th></th>${WEEK.map((w, d) => `<th>${w}<span class="qd-tag${on.includes(d) ? ' e' : ''}">${on.includes(d) ? 'Entrenamiento' : 'Descanso'}</span></th>`).join('')}</tr></thead>
          <tbody>${rows.map(([k, l]) => `<tr><td class="qi-q">${esc(l.replace(/ \(.*/, ''))}</td>${WEEK.map((w, d) => open ? `<td class="pad0">${TA(`${b}.sem.${k}.${d}`, { cls: 'cell', rows: 2, attrs: `data-live aria-label="${esc(l.replace(/ \(.*/, ''))}, ${w}"` })}</td>` : `<td>${esc((it.e.sem[k] || {})[d] || '') || dash}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      }
      if (it.grid === 'rec') return `<div class="table-wrap"><table class="t qi-rec${open ? ' is-open' : ''}"><thead><tr><th>Comida</th><th>Horario</th><th>Ejemplo de comida 1</th><th>Ejemplo de comida 2</th></tr></thead>
        <tbody>${it.e.rec.map((x, j) => open ? `<tr><td class="pad0">${I(`${b}.rec.${j}.comida`, { cls: 'cell rec-meal', live: true, ph: 'Nombre de la comida', attrs: `aria-label="Nombre de la comida ${j + 1}"` })}</td><td class="pad0">${I(`${b}.rec.${j}.horario`, { cls: 'cell', live: true, ph: '00:00', attrs: `aria-label="Horario de la comida ${j + 1}"` })}</td>
            <td class="pad0">${TA(`${b}.rec.${j}.ej1`, { cls: 'cell', rows: 2, attrs: `data-live aria-label="Ejemplo 1 de la comida ${j + 1}"` })}</td><td class="pad0">${TA(`${b}.rec.${j}.ej2`, { cls: 'cell', rows: 2, attrs: `data-live aria-label="Ejemplo 2 de la comida ${j + 1}"` })}</td></tr>`
          : `<tr${x.horario || x.ej1 || x.ej2 ? '' : ' class="qi-dim"'}><td class="qi-q">${esc(x.comida || '—')}</td><td>${esc(x.horario) || dash}</td><td>${esc(x.ej1) || dash}</td><td>${esc(x.ej2) || dash}</td></tr>`).join('')}</tbody></table></div>`;
      // Frecuencia: las filas ajustadas o para revisar se corrigen ahí mismo; «Editar tabla» abre todas.
      const half = (fs) => `<div class="table-wrap"><table class="t qi-frec"><thead><tr><th>Alimento</th><th>En el documento</th><th>¿Lo consumes?</th><th>Frecuencia / horario</th></tr></thead>
        <tbody>${fs.filter((x) => f === 'all' || att(x)).map((x) => {
          const j = it.frec.indexOf(x), rs = qiRowSt(x), ro = canEd(it) && (it.open || att(x)), p = `${b.replace(/\.e$/, '')}.frec.${j}.e`;
          const nt = rs === 'edit' ? edNote(`frec:${j}`, x.f) : x.r.note ? `<div class="qi-note ${x.r.st}">${esc(x.r.note)}</div>` : '';
          return `<tr class="is-${rs}"><td class="qi-q"><b>${esc(x.f)}</b>${rs === 'adj' || rs === 'bad' || rs === 'edit' ? ` ${QI_PILL[rs]}` : ''}${nt}</td><td class="qi-doc">${esc(x.c) || dash}</td>
            ${ro ? `<td class="pad0" data-l="¿Lo consume?">${SEL(p + '.v', [['', '—'], 'Sí', 'No', 'A veces'], { cls: 'cell', attrs: `aria-label="${esc(x.f)}: ¿lo consume?"` })}</td><td class="pad0" data-l="Frecuencia / horario">${I(p + '.frec', { cls: 'cell', live: true, ph: 'Frecuencia / horario', attrs: `aria-label="${esc(x.f)}: frecuencia u horario"` })}</td>`
              : `<td data-l="¿Lo consume?">${x.e.v ? `<b>${esc(x.e.v)}</b>` : dash}</td><td data-l="Frecuencia / horario">${esc(x.e.frec) || dash}</td>`}</tr>`; }).join('')}</tbody></table></div>`;
      const L = it.frec.filter((x) => Q_FREC_L.includes(x.f)), R = it.frec.filter((x) => Q_FREC_R.includes(x.f));
      return `<div class="grid g2 qi-frec2">${half(L)}${half(R)}</div>`;
    };
    // Encabezado de una tabla: nota, «Editar tabla» / «Listo», conflicto con la app y estado.
    const gridHead = (it, titled) => {
      const ed = canEd(it);
      let nt = it.type !== 'frec' && qiEdited(it) ? edNote(it.k, it.lab) : it.r.note ? `<div class="qi-note ${it.r.st}">${esc(it.r.note)}</div>` : '';
      if (it.type === 'frec') {
        const rs = it.frec.map(qiRowSt), na = rs.filter((x) => x === 'adj').length, nb = rs.filter((x) => x === 'bad').length, ne = rs.filter((x) => x === 'edit').length;
        const ps = [nb ? `${nb} para revisar` : '', na ? `${na} ${na === 1 ? 'ajustada' : 'ajustadas'}` : '', ne ? `${ne} ${ne === 1 ? 'editada' : 'editadas'} por ti` : ''].filter(Boolean);
        nt = ps.length ? `<div class="qi-note ${nb ? 'bad' : na ? 'adj' : 'edit'}">${ps.join(' · ').replace(/^./, (c) => c.toUpperCase())}</div>` : '';
      }
      const btn = !ed ? '' : it.open ? `<button type="button" class="btn sm" data-action="qImpGrid" data-k="${it.k}" aria-expanded="true">${ic('check', 14)} Listo</button>`
        : `<button type="button" class="btn sm ghost" data-action="qImpGrid" data-k="${it.k}" aria-expanded="false">${ic('edit', 14)} Editar tabla</button>`;
      return `<div class="qi-gh"><div>${titled ? `<b>${esc(it.lab)}</b>` : ''}${nt}</div><div class="qi-gh-r">${cfBox(it)}${btn}${QI_PILL[st.get(it)]}</div></div>`;
    };
    const secs = Q_SECTIONS.map(([id, l], i) => {
      const list = its.filter((it) => it.sec === id && show(it));
      if (!list.length) return '';
      const sc = its.filter((it) => it.sec === id), na = sc.filter((it) => st.get(it) === 'adj' || st.get(it) === 'bad').length, nr = sc.filter((it) => it.r.st !== 'empty' && !it.grid).length;
      const ne = sc.filter((it) => st.get(it) === 'edit').length;
      const plain = list.filter((it) => !it.grid), grids = list.filter((it) => it.grid);
      return `<section class="card qi-sec"><div class="card-head"><span class="sec-num">${pad(i + 1)}</span><h3>${l}</h3><span class="sub">${grids.length && !plain.length ? (sc[0].r.st === 'empty' ? 'Sin respuestas' : 'Tabla completa') : `${nr} de ${sc.filter((it) => !it.grid).length} con respuesta`}${na ? ` · ${na} para mirar` : ''}${ne ? ` · ${ne} ${ne === 1 ? 'editada' : 'editadas'}` : ''}</span></div>
        <div class="card-body">${plain.length ? `<div class="table-wrap qi-tw"><table class="t qi-t"><thead><tr><th>Pregunta</th><th>En el documento</th><th>Queda en el cuestionario</th><th></th></tr></thead><tbody>${plain.map(rowHtml).join('')}</tbody></table></div>` : ''}
        ${grids.map((it) => `<div class="qi-grid" data-qi="${it.k}">${gridHead(it, plain.length > 0)}${it.r.st === 'empty' ? '<div class="muted small">El documento no tiene respuestas en esta tabla.</div>' : grid(it)}</div>`).join('')}</div></section>`;
    }).join('');
    const nameWarn = (() => { const dn = qiN(X.docName), an = qiN(q.nombre); if (!dn || !an) return ''; const ws = an.split(' ').filter((w) => w.length > 2); return ws.some((w) => dn.split(' ').includes(w)) ? '' : `<div class="callout warn mb16"><b>¿Es ${pg ? 'el usuario' : 'el atleta'} correcto?</b> El documento es de «${esc(X.docName)}» y estás completando el cuestionario de «${esc(q.nombre)}».</div>`; })();
    const nAns = its.filter((it) => it.r.st !== 'empty').length, nBad = cnt('bad') + X.extra.length;
    return `<div class="page-head">
      <div><div class="eyebrow">${pg ? 'Población general · ' : ''}Cuestionario inicial · importar</div><div class="page-title">Revisar antes de completar</div><div class="page-sub">${ic('clip', 14)} ${esc(X.file)} · nada se guarda hasta que confirmes.</div></div>
      <div class="row no-print"><button class="btn" data-action="qImpCancel">Cancelar</button><button class="btn primary" data-action="qImpApply">${ic('check', 15)} Completar el cuestionario</button></div>
    </div>
    ${nameWarn}
    <div class="callout info mb16">Cada pregunta del documento se buscó por su texto. <b>Tal cual</b>: entra como la escribió. <b>Ajustada</b>: se llevó al formato de la app. <b>Revisar</b>: no se pudo leer. Las ajustadas y las para revisar se corrigen aquí mismo; las demás, con el lápiz ${ic('edit', 13)}. Lo que corrijas queda como <b>Editada</b>. Las preguntas sin respuesta no borran nada.</div>
    <div class="card kpi-strip qi-kpis mb16">
      ${kpiCell('Respuestas leídas', String(nAns), `de ${its.length} preguntas y tablas`)}
      ${kpiCell('Tal cual', `<span class="st-dot ok" aria-hidden="true"></span>${cnt('ok')}`, 'entran como las escribió')}
      ${kpiCell('Ajustadas', `<span class="st-dot warn" aria-hidden="true"></span>${cnt('adj')}`, 'cambiaron de formato')}
      ${kpiCell('Para revisar', `<span class="st-dot bad" aria-hidden="true"></span>${nBad}`, X.extra.length ? `incluye ${X.extra.length} ${X.extra.length === 1 ? 'texto' : 'textos'} fuera de las preguntas` : 'no se pudieron leer')}
      ${kpiCell('Editadas', `<span class="st-dot qi-edit" aria-hidden="true"></span>${cnt('edit')}`, 'corregidas por ti en esta revisión')}
    </div>
    <div class="qi-bar mb16">
      <div class="seg sm" role="group" aria-label="Qué mostrar">${[['all', 'Todo', its.length], ['att', 'Para mirar', its.filter(att).length], ...(cfs.length ? [['cf', 'Ya tenía datos', cfs.length]] : [])].map(([v, l, n]) => `<button type="button" class="${f === v ? 'active' : ''}" data-action="qImpFilter" data-v="${v}" aria-pressed="${f === v}">${l} <span class="seg-n">${n}</span></button>`).join('')}</div>
      ${cfs.length ? `<div class="qi-all"><span class="small muted">${cfs.length === 1 ? '1 campo ya tenía datos' : `${cfs.length} campos ya tenían datos`}:</span><button class="btn sm ghost" data-action="qImpAll" data-v="app">Mantener todos</button><button class="btn sm ghost" data-action="qImpAll" data-v="doc">Usar el documento en todos</button></div>` : ''}
    </div>
    ${secs || '<div class="card card-pad muted">No hay nada que mostrar con este filtro.</div>'}
    ${X.extra.length ? `<section class="card qi-sec"><div class="card-head"><span class="sec-num">${ic('alert', 14)}</span><h3>Texto que no corresponde a ninguna pregunta</h3><span class="sub">No se guarda: cópialo a mano si te sirve</span></div>
      <div class="card-body"><div class="table-wrap qi-tw"><table class="t qi-t"><tbody>${X.extra.map((x) => `<tr class="qi-r is-bad"><td class="qi-q">${esc(x.lab)}</td><td class="qi-doc">${docTxt(x.raw)}</td><td class="qi-app"><div class="qi-note">No corresponde a ninguna pregunta del cuestionario.</div></td><td class="qi-st">${QI_PILL.bad}</td></tr>`).join('')}</tbody></table></div></div></section>` : ''}
    <div class="qi-foot card"><div class="qi-foot-t"><b>Se completan ${will.length} ${will.length === 1 ? 'respuesta' : 'respuestas'}${nEd ? ` · ${nEd} ${nEd === 1 ? 'editada' : 'editadas'}` : ''}</b><span class="small muted">${kept ? `${kept} ${kept === 1 ? 'campo mantiene' : 'campos mantienen'} lo que ya tenía la app · ` : ''}después puedes corregir cualquier dato en el cuestionario.</span></div>
      <div class="row"><button class="btn" data-action="qImpCancel">Cancelar</button><button class="btn primary" data-action="qImpApply">${ic('check', 15)} Completar el cuestionario</button></div></div>`;
  }

  // =====================================================================
  // Vista — cuestionario inicial
  // =====================================================================
  // El mismo cuestionario sirve para el atleta activo y para el usuario elegido de Población general (qCtx): cambia de dónde
  // salen los datos (P = prefijo de las rutas de los campos) y la ruta de la vista; los apartados del atleta (Plan) solo van en el suyo.
  function viewQ() {
    const { o: a, p: P, r: qr, pg } = qCtx(), q = a.q;
    if (T.qImp && T.qImp.aid === a.id) return qImpView(a, pg);
    const qa = (path, label, rows = 2) => F(label, TA(path, { rows }));
    const radios = (path, opts) => `<div class="chips">${opts.map((o) => `<label class="chip"><input type="radio" name="${path}" data-bind="${path}" value="${esc(o)}" ${getP(path) === o ? 'checked' : ''}><span class="box"></span>${esc(o)}</label>`).join('')}</div>`;
    const checks = (path, opts) => `<div class="chips">${opts.map((o) => `<label class="chip"><input type="checkbox" data-bind="${path}" data-multi value="${esc(o)}" ${(getP(path) || []).includes(o) ? 'checked' : ''}><span class="box"></span>${esc(o)}</label>`).join('')}</div>`;
    const sec = (id, n, title, body, sub = '') => `<section class="card q-section" id="${id}">
      <div class="card-head"><span class="sec-num">${n}</span><h3>${title}</h3>${sub ? `<span class="sub">${sub}</span>` : ''}</div>
      <div class="card-body">${body}</div></section>`;
    const frecTable = (list) => `<div class="table-wrap"><table class="t">
      <thead><tr><th>Alimento</th><th style="width:120px">¿Lo consumes?</th><th>Frecuencia / horario</th></tr></thead>
      <tbody>${list.map((f) => { const k = slug(f); return `<tr><td><b>${esc(f)}</b></td>
        <td class="pad0">${SEL(`${P}q.frec.${k}.consume`, [['', '—'], 'Sí', 'No', 'A veces'], { cls: 'cell' })}</td>
        <td class="pad0">${I(`${P}q.frec.${k}.frec`, { cls: 'cell', ph: 'Ej.: casi siempre, mañana y tarde' })}</td></tr>`; }).join('')}</tbody></table></div>`;

    const body = `
      ${sec('q-instr', '00', 'Instrucciones de cómo responder la encuesta', `<div class="callout">Esta encuesta está diseñada para <b>conocer</b> tu alimentación, actividad física y objetivos. Es importante que respondas cada apartado con la mayor cantidad de datos posibles: todo eso me ayuda a desarrollar un plan nutricional adaptado a lo que necesitas. Recuerda, no hay respuestas incorrectas.</div>`)}

      ${sec('q-datos', '01', 'Datos básicos', `<div class="grid g3">
        ${F('Fecha de inicio del cuestionario', D(`${P}q.fechaInicio`))}
        ${F('Nombre', I(`${P}q.nombre`, { ph: 'Nombre y apellido', live: true }), '', 'span2')}
        ${F('Edad', suffix(I(`${P}q.edad`, { ph: '—' }), 'años'))}
        ${F('Sexo', SEL(`${P}q.sexo`, [['', 'Seleccionar'], 'Masculino', 'Femenino']))}
        ${F('Altura (cm)', suffix(I(`${P}q.altura`, { ph: '—' }), 'cm'))}
        ${F('Peso (kg)', suffix(I(`${P}q.peso`, { ph: '—' }), 'kg'))}
        ${F('% Graso (si lo conoces)', suffix(I(`${P}q.grasa`, { ph: '—' }), '%'))}
        ${F('Cantidad de masa muscular (si lo conoces)', suffix(I(`${P}q.masaMuscular`, { ph: '—' }), 'kg'))}
        ${F('Ocupación / actividad laboral principal', I(`${P}q.ocupacion`), '', 'span2')}
        ${F('Horas de sueño promedio por noche', I(`${P}q.sueno`, { ph: 'Ej.: 7-8 h' }))}
        ${F('Nivel de estrés percibido (1-10)', I(`${P}q.estres`, { ph: '1-10' }))}
      </div>`)}

      ${sec('q-obj', '02', 'Objetivo', `<div class="qa-list">
        ${F('Motivo de la consulta', checks(`${P}q.motivo`, ['Pérdida de grasa', 'Aumento de masa muscular']) + TA(`${P}q.motivoDetalle`, { rows: 2, ph: 'Detalle del objetivo' }))}
        ${F('¿Tu peso ha cambiado en los últimos 3 meses?', radios(`${P}q.pesoCambio`, ['Estoy ganando peso', 'Estoy perdiendo peso', 'He estado estable']) + TA(`${P}q.pesoCambioDetalle`, { rows: 2, ph: 'Comentario' }))}
      </div>`)}

      ${sec('q-sup', '03', 'Suplementación', `<div class="hint" style="margin-bottom:10px">Suplementos que consumes: cuál, qué día, horario, cantidad y marca.</div>
        <div class="table-wrap"><table class="t"><thead><tr><th>Cuál</th><th>Qué día</th><th>Horario</th><th>Cantidad</th><th>Marca</th><th style="width:40px"></th></tr></thead>
        <tbody>${q.suplementos.map((s, i) => `<tr>${['cual', 'dia', 'horario', 'cantidad', 'marca'].map((k) => `<td class="pad0">${I(`${P}q.suplementos.${i}.${k}`, { cls: 'cell' })}</td>`).join('')}
          <td><button class="btn xs ghost danger icon" data-action="delSup" data-i="${i}" title="Quitar">${ic('x', 13)}</button></td></tr>`).join('')}</tbody></table></div>
        <button class="btn sm mt12" data-action="addSup">${ic('plus', 14)} Agregar suplemento</button>`)}

      ${sec('q-act', '04', 'Nivel de actividad física', `
        <div class="callout info"><b>Aclaración:</b> la actividad física la llevas y planificas tú; esto solo lo necesito para estimar tu gasto calórico diario.</div>
        ${qTrainPick(q)}
        <div class="grid g3 mt16">
          ${F('Cantidad de pasos diarios en promedio', I(`${P}q.pasos`, { ph: 'Ej.: 10.000' }))}
          ${F('¿Cómo describirías tu nivel de entrenamiento actual?', radios(`${P}q.nivel`, ['Principiante (menos de 1 año entrenando con continuidad)', 'Intermedio (1-3 años)', 'Avanzado (más de 3 años, con programación estructurada)']), '', 'span2')}
        </div>
        <div class="table-wrap mt16"><table class="t week-table"><thead><tr><th></th>${WEEK.map((d, i) => `<th>${d}${qDayTag(q, i)}</th>`).join('')}</tr></thead>
        <tbody>${Q_WEEK_ROWS.map(([k, l]) => `<tr><td>${l}</td>${WEEK.map((_, i) => `<td class="pad0">${TA(`${P}q.semana.${k}.${i}`, { cls: 'cell', rows: 2 })}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)}

      ${sec('q-peri', '05', 'Nutrición peri-entrenamiento', `<div class="qa-list">${Q_PERI.map(([k, l]) => qa(`${P}q.peri.${k}`, l)).join('')}</div>`)}

      ${sec('q-rec', '06', 'Alimentación — Recordatorio de 24 h', `
        <div class="callout"><b>Instrucciones:</b> describe <b>detalladamente</b> tu alimentación diaria, es decir, lo que comes generalmente. Toma como ejemplo lo que comiste ayer. De ser posible agrega dos ejemplos de cada comida: la que haces frecuentemente y otra que haces de forma menos frecuente. Agrega los horarios en que comes cada comida.
        <div class="mt8">Lo que me ayuda: <i>“3 huevos revueltos sin aceite, 150 g de carne de vacuno en freidora de aire solo con sal”</i>. Lo que no me ayuda: <i>“Elijo una proteína y carbohidratos”</i>.</div>
        <div class="mt8"><b>Si tu alimentación varía mucho entre días de entrenamiento y descanso, describe ambos si puedes.</b></div></div>
        <div class="table-wrap mt16"><table class="t"><thead><tr><th style="width:150px" title="Puedes cambiar el nombre de cada comida">${ic('edit', 12)} Comida</th><th style="width:110px">Horario</th><th>Ejemplo de comida 1</th><th>Ejemplo de comida 2</th></tr></thead>
        <tbody>${q.rec.map((r, i) => `<tr><td class="pad0">${I(`${P}q.rec.${i}.comida`, { cls: 'cell rec-meal', ph: 'Nombre de la comida', attrs: `aria-label="Nombre de la comida ${i + 1}" title="Nombre de la comida: se puede cambiar"` })}</td><td class="pad0">${I(`${P}q.rec.${i}.horario`, { cls: 'cell', ph: '00:00' })}</td>
          <td class="pad0">${TA(`${P}q.rec.${i}.ej1`, { cls: 'cell', rows: 2 })}</td><td class="pad0">${TA(`${P}q.rec.${i}.ej2`, { cls: 'cell', rows: 2 })}</td></tr>`).join('')}</tbody></table></div>`)}

      ${sec('q-tend', '07', 'Tendencia de consumo', `<div class="grid g2">${Q_TEND.map(([k, l]) => qa(`${P}q.tend.${k}`, l)).join('')}</div>`)}

      ${sec('q-frec', '08', 'Frecuencia de consumo', `<div class="hint" style="margin-bottom:12px">Anotar si consumes o no alguno de los alimentos de la lista y en qué horario.</div>
        <div class="grid g2">${frecTable(Q_FREC_L)}${frecTable(Q_FREC_R)}</div>`)}

      <div class="card card-pad center"><b style="font-size:16px">¡Gracias por responder el cuestionario!</b></div>
      ${`<a class="card next-stage no-print" href="#/${pg ? 'pg/' : ''}plan/req" aria-label="Siguiente etapa del proceso: Plan">
        <span class="ns-ic">${ic('target', 22)}</span>
        <span class="ns-text"><span class="ns-eyebrow">Siguiente etapa del proceso</span><b>Plan</b><span class="small muted">Requerimientos, planificación de la etapa, menú diario y distribución de comidas.</span></span>
        <span class="ns-go">${ic('arrowR', 20)}</span>
      </a>`}`;

    return `
    <div class="page-head">
      <div><div class="eyebrow">${pg ? 'Población general · ' : ''}Sección 01</div><div class="page-title">Cuestionario inicial</div><div class="page-sub">${esc(pg ? pgName(a) : q.nombre || 'Atleta')} · completa la información base antes de iniciar la planificación.</div></div>
      <div class="row no-print">${isClientView() ? '' : `<button class="btn" data-action="qImport" title="Lee el documento que completó el cliente (Word .docx) y completa este cuestionario">${ic('up', 15)} Importar desde documento</button>`}${MODE === 'sync' ? '' : `<button class="btn" data-action="print">${ic('print', 15)} Imprimir / PDF</button>`}<a class="btn primary" href="#/${pg ? 'pg/' : ''}plan/req">Ir a requerimientos →</a></div>
    </div>
    ${T.qUndo && T.qUndo.aid === a.id ? `<div class="callout ok row qi-done no-print" role="status"><div>${ic('check', 16)} Se completaron <b>${T.qUndo.n}</b> respuestas desde «${esc(T.qUndo.file)}»${T.qUndo.ed ? ` (${T.qUndo.ed} ${T.qUndo.ed === 1 ? 'editada' : 'editadas'} en la revisión)` : ''}. Revisa las marcadas como ajustadas o para revisar.</div><span class="spacer"></span><button class="btn sm" data-action="qImpUndo">Deshacer</button><button class="btn sm ghost icon" data-action="qImpUndoHide" aria-label="Cerrar aviso">${ic('x', 14)}</button></div>` : ''}
    <div class="q-layout${sbCollapsed ? ' q-collapsed' : ''}">
      <nav class="q-index" aria-label="Secciones del cuestionario">
        <a href="#/${qr}" data-action="goQ" data-id="q-instr" title="Instrucciones"><span class="n">00</span><span class="q-l">Instrucciones</span></a>
        ${Q_SECTIONS.map(([id, l, fn], i) => `<a href="#/${qr}" data-action="goQ" data-id="${id}" title="${esc(l)}${fn(q) ? ' · con respuestas' : ''}"><span class="n">${pad(i + 1)}</span><span class="q-l">${l}</span><span class="ck ${fn(q) ? 'done' : ''}"></span></a>`).join('')}
        <button type="button" class="sb-collapse q-collapse" data-action="toggleSidebar" aria-expanded="${!sbCollapsed}" aria-label="${sbCollapsed ? 'Mostrar' : 'Ocultar'} el índice del cuestionario" title="${sbCollapsed ? 'Mostrar' : 'Ocultar'} el índice">${ic(sbCollapsed ? 'chevR' : 'chevL', 16)}<span class="sb-text">Ocultar índice</span></button>
      </nav>
      <div>${body}</div>
    </div>`;
  }

  // =====================================================================
  // Vista — planificación
  // =====================================================================
  // El acceso del cliente ya no es una sección de Seguimiento: vive en el inicio (homeAccess).
  const SEG_TABS = [['panel', 'Panel'], ['diario', 'Registro diario de peso'], ['semanal', 'Seguimiento semanal'], ['guia', 'Instrucciones y escalas']]; // la configuración del proceso está en Plan › Planificación
  const CLIENT_SEG_TABS = SEG_TABS.filter(([k]) => k !== 'config');
  const PLAN_NAV = [
    // «Distribución de comidas» (ruta plan/dist) va dentro del Menú diario: es una de sus vistas (subítem y pestaña).
    ['Plan', [['req', 'Requerimientos', 'calc'], ['planif', 'Planificación', 'target'], ['menu', 'Menú diario', 'menu'], ['minuta', 'Minuta', 'down']]],
    ['Recursos', [['alimentos', 'Base de alimentos', 'db']]],
  ];
  const SEG_ICONS = { panel: 'chart', diario: 'edit', semanal: 'clip', guia: 'menu', config: 'target', acceso: 'user' };
  const PLAN_LABEL = Object.fromEntries(PLAN_NAV.flatMap(([, items]) => items.map(([k, l]) => [k, l])));

  // Orden de los apartados de Plan: al final de cada uno, una tarjeta lleva al siguiente (y la última, a Seguimiento).
  const PLAN_FLOW = [
    ['req', 'Requerimientos', 'calc', 'Calculadora: gasto energético, objetivo y macros de cada tipo de día.'],
    ['planif', 'Planificación', 'target', 'Configuración del proceso: etapas con fechas, requerimientos, metas, objetivos y gráficos.'],
    ['menu', 'Menú diario', 'menu', 'Calendario de alimentación, comidas de cada tipo de día y su distribución.'],
    ['minuta', 'Descargar planificación', 'down', 'Vista previa y descarga del documento en PDF.'],
  ];
  function nextStepCard(tab) {
    const i = PLAN_FLOW.findIndex(([k]) => k === (tab === 'dist' ? 'menu' : tab)); if (i < 0) return ''; // la Distribución es parte del Menú diario
    const nx = PLAN_FLOW[i + 1] || [null, 'Seguimiento', 'chart', 'Panel, registro diario de peso, seguimiento semanal e instrucciones.'];
    const href = nx[0] ? `#/plan/${nx[0]}` : '#/seg';
    return `<a class="card next-stage no-print" href="${href}" aria-label="Siguiente apartado: ${esc(nx[1])}">
        <span class="ns-ic">${ic(nx[2], 22)}</span>
        <span class="ns-text"><span class="ns-eyebrow">${nx[0] ? `Siguiente apartado · ${i + 2} de ${PLAN_FLOW.length}` : 'Siguiente etapa del proceso'}</span><b>${esc(nx[1])}</b><span class="small muted">${esc(nx[3])}</span></span>
        <span class="ns-go">${ic('arrowR', 20)}</span>
      </a>`;
  }
  // Aviso en Menú diario y Distribución cuando la etapa vigente no tiene los requerimientos de ese tipo de día.
  function reqMissing(a, dt, sel) {
    if (CLIENT || dt._t) return '';
    const cs = sel || currentStage(a), cur = currentStage(a), link = '<a href="#/plan/planif">Plan › Planificación</a>';
    if (!cs) return `<div class="callout alert-callout" role="alert" style="margin-bottom:12px"><b>No hay una etapa vigente.</b> Define el objetivo y las fechas de una etapa en ${link} para tener metas de calorías y macros.</div>`;
    if (stageTargets(a, cs.s, dt).ok) return '';
    return `<div class="callout alert-callout" role="alert" style="margin-bottom:12px"><b>Faltan los requerimientos de la etapa.</b> La etapa ${cur && cur.s === cs.s ? 'vigente' : 'elegida'}, E${cs.i + 1} «${esc(cs.s.tipo)}», no tiene anotados los de «${esc(dt.name)}». Anótalos o tráelos de la calculadora en ${link}.</div>`;
  }
  // Metas del día en el documento.
  const tgtTxt = (t, html) => (t.ok ? `Objetivo: ${html ? '<b>' : ''}${fmt(t.kcal)} kcal${html ? '</b>' : ''} · P ${fmt(t.p)} g · C ${fmt(t.c)} g · G ${fmt(t.g)} g` : 'Objetivo: faltan los requerimientos de la etapa');
  function viewPlan(tab) {
    const views = { req: viewReq, planif: viewPlanif, menu: viewMenu, dist: viewDist, minuta: viewMinuta, alimentos: viewFoods };
    if (tab === 'minicut') tab = 'planif'; // el Mini cut ahora vive dentro de «Planificación»
    if (!views[tab]) tab = 'req';
    const a = A(), segLabel = tab === 'dist' ? 'Distribución de comidas' : tab !== 'menu' ? '' : a.ui.menuView === 'porciones' && PGX() ? 'Plan de alimentación' : a.ui.menuView === 'recetas' ? 'Recetario' : a.ui.menuView === 'resumen' ? 'Resumen' : a.ui.menuView === 'intercambio' ? 'Intercambio de porciones' : a.ui.menuView === 'compras' ? 'Lista de compras' : a.ui.menuView === 'fibra' ? 'Fibra diaria' : '';
    return `<div class="plan-layout ${sbCollapsed ? 'sb-collapsed' : ''}">
      ${sidebar(tab)}
      <div class="plan-main" id="plan-main">
        <div class="page-head">
          <div class="plan-head">
            <button class="btn sm sb-toggle" data-action="openDrawer" aria-controls="plan-sidebar" aria-expanded="false">${ic('sidebar', 15)}<span>Secciones</span></button>
            <div><div class="eyebrow">Plan · ${PGX() ? `Población general · ${esc(pgName(a))}` : esc(a.q.nombre || 'Atleta')}</div><div class="page-title">${tab === 'minuta' ? minutaLabel() : PLAN_LABEL[tab === 'dist' ? 'menu' : tab]}${segLabel ? ` <span class="title-sub">· ${segLabel}</span>` : ''}</div></div>
          </div>
        </div>
        ${views[tab]()}
        ${isClientView() ? '' : nextStepCard(tab)}
      </div>
    </div>`;
  }

  // Apartado Seguimiento: mismo esqueleto que Planificación, con su propio panel lateral.
  // Orden de los apartados de Seguimiento (el del panel lateral): al final de cada uno, una tarjeta lleva al siguiente;
  // el último devuelve al Panel.
  const SEG_FLOW = [
    ['panel', 'Panel', 'chart', 'Cómo va cada etapa: peso, cambio frente a la meta, pasos y escalas.'],
    ['diario', 'Registro diario de peso', 'edit', 'Peso, pasos, escalas, hambre y medidas de cada día.'],
    ['semanal', 'Seguimiento semanal', 'clip', 'Promedios, % buscado y logrado, macros y fotos de cada semana.'],
    ['guia', 'Instrucciones y escalas', 'menu', 'Cómo pesarse, medirse y usar las escalas.'],
  ];
  function nextSegCard(tab) {
    const i = SEG_FLOW.findIndex(([k]) => k === tab); if (i < 0) return '';
    const last = i === SEG_FLOW.length - 1, nx = last ? SEG_FLOW[0] : SEG_FLOW[i + 1];
    return `<button type="button" class="card next-stage no-print" data-action="trackTab" data-v="${nx[0]}" aria-label="${last ? 'Volver al' : 'Siguiente apartado:'} ${esc(nx[1])}">
        <span class="ns-ic">${ic(nx[2], 22)}</span>
        <span class="ns-text"><span class="ns-eyebrow">${last ? 'Volver al inicio del seguimiento' : `Siguiente apartado · ${i + 2} de ${SEG_FLOW.length}`}</span><b>${esc(nx[1])}</b><span class="small muted">${esc(nx[3])}</span></span>
        <span class="ns-go">${ic(last ? 'chevL' : 'arrowR', 20)}</span>
      </button>`;
  }
  function viewSegSection() {
    const a = A(), tab = SEG_TABS.some(([k]) => k === a.ui.trackTab) ? a.ui.trackTab : 'panel';
    const label = SEG_TABS.find(([k]) => k === tab)[1];
    return `<div class="plan-layout ${sbCollapsed ? 'sb-collapsed' : ''}">
      ${segSidebar(tab)}
      <div class="plan-main" id="plan-main">
        <div class="page-head">
          <div class="plan-head">
            <button class="btn sm sb-toggle" data-action="openDrawer" aria-controls="plan-sidebar" aria-expanded="false">${ic('sidebar', 15)}<span>Secciones</span></button>
            <div><div class="eyebrow">Seguimiento · ${PGX() ? `Población general · ${esc(pgName(a))}` : esc(a.q.nombre || 'Atleta')}</div><div class="page-title">${label}</div></div>
          </div>
        </div>
        ${viewSeg()}
        ${nextSegCard(tab)}
      </div>
    </div>`;
  }
  function segSidebar(tab) {
    const a = A(), cw = currentWeek(a);
    let st = null;
    for (let k = Math.min(cw, weekCount(a)); k >= 1; k--) { const s = status(a, k); if (s.key !== 'none') { st = s; break; } }
    const initials = (a.q.nombre || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
    const dot = (k) => (k === 'panel' && st ? `<span class="sb-dot" style="background:${stDot(st.key)}" title="Último estado: ${st.label}"></span>` : '');
    return `<aside class="sidebar" id="plan-sidebar" aria-label="Secciones de seguimiento">
      <div class="sb-head">
        <div class="sb-athlete" title="${esc(a.q.nombre || '')}"><span class="avatar sm">${esc(initials)}</span>
          <div class="sb-ath-text"><b>${esc(a.q.nombre || 'Sin nombre')}</b><span>${esc(weekEtapa(a, cw))} · ${esc(posTxt(a, cw))}</span></div></div>
        <button class="btn xs ghost icon sb-close" data-action="closeDrawer" aria-label="Cerrar panel">${ic('x', 15)}</button>
      </div>
      <nav class="sb-nav"><div class="sb-group"><div class="sb-label">Seguimiento</div>
        ${SEG_TABS.map(([k, l]) => `<button type="button" class="sb-item ${k === tab ? 'active' : ''}" data-action="trackTab" data-v="${k}" ${k === tab ? 'aria-current="page"' : ''} title="${l}"><span class="sb-ic">${ic(SEG_ICONS[k], 17)}</span><span class="sb-text">${l}</span>${dot(k)}</button>`).join('')}
      </div></nav>
      <button class="sb-collapse" data-action="toggleSidebar" aria-label="${sbCollapsed ? 'Expandir' : 'Contraer'} panel lateral" title="${sbCollapsed ? 'Expandir' : 'Contraer'} panel">${ic(sbCollapsed ? 'chevR' : 'chevL', 16)}<span class="sb-text">Contraer panel</span></button>
    </aside>
    <div class="sb-backdrop" data-action="closeDrawer" aria-hidden="true"></div>`;
  }

  // Panel lateral de la planificación: fijo al hacer scroll, contraíble en escritorio y como cajón en el teléfono.
  function sidebar(tab) {
    const a = A(), cur = activeDay(a), segTab = a.ui.trackTab || 'panel', cw = currentWeek(a);
    let st = null;
    for (let k = Math.min(cw, weekCount(a)); k >= 1; k--) { const s = status(a, k); if (s.key !== 'none') { st = s; break; } }
    const initials = (a.q.nombre || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
    const sub = (k) => {
      if (k === 'menu' && (tab === 'menu' || tab === 'dist')) {
        const mv = tab === 'menu' ? a.ui.menuView : '', onDay = tab === 'menu' && !MENU_VIEWS.includes(mv);
        const view = (v, icn, l) => `<button class="sb-subitem ${mv === v ? 'active' : ''}" data-action="menuView" data-v="${v}" ${mv === v ? 'aria-current="true"' : ''}><span class="sb-ic-sm">${ic(icn, 13)}</span><span class="sb-text">${l}</span></button>`;
        return `<div class="sb-sub" role="group" aria-label="Vistas del menú diario">${PGX() ? view('porciones', 'layers', 'Plan de alimentación') : ''}${a.dayTypes.map((d) => { const on = onDay && d.id === cur.id; return `<button class="sb-subitem ${on ? 'active' : ''}" data-action="sbDay" data-id="${d.id}" data-t="menu" ${on ? 'aria-current="true"' : ''}><span class="sw" style="background:${dcol(d.color)}"></span><span class="sb-text">${esc(d.name)}</span>${doneTag(d)}</button>`; }).join('')}`
          + view('fibra', 'leaf', 'Fibra diaria') + view('compras', 'cart', 'Lista de compras') + view('intercambio', 'swap', 'Intercambio de porciones') + view('resumen', 'calc', 'Resumen') + view('recetas', 'book', 'Recetario')
          + `<button class="sb-subitem ${tab === 'dist' ? 'active' : ''}" data-action="goDist" ${tab === 'dist' ? 'aria-current="true"' : ''}><span class="sb-ic-sm">${ic('clock', 13)}</span><span class="sb-text">Distribución de comidas</span></button></div>`;
      }
      if (k === 'seg' && tab === 'seg') {
        return `<div class="sb-sub" role="group" aria-label="Vistas de seguimiento">${SEG_TABS.map(([v, l]) => `<button class="sb-subitem ${v === segTab ? 'active' : ''}" data-action="trackTab" data-v="${v}" ${v === segTab ? 'aria-current="true"' : ''}><span class="sb-text">${l}</span></button>`).join('')}</div>`;
      }
      return '';
    };
    const badge = (k) => {
      if (k === 'alimentos') return `<span class="sb-badge">${FOODS().length}</span>`;
      if (k === 'seg' && st) return `<span class="sb-dot" style="background:${stDot(st.key)}" title="Último estado: ${st.label}"></span>`;
      return '';
    };
    return `<aside class="sidebar" id="plan-sidebar" aria-label="Secciones del plan">
      <div class="sb-head">
        <div class="sb-athlete" title="${esc(a.q.nombre || '')}"><span class="avatar sm">${esc(initials)}</span>
          <div class="sb-ath-text"><b>${esc(a.q.nombre || 'Sin nombre')}</b><span>${esc(weekEtapa(a, cw))} · ${esc(posTxt(a, cw))}</span></div></div>
        <button class="btn xs ghost icon sb-close" data-action="closeDrawer" aria-label="Cerrar panel">${ic('x', 15)}</button>
      </div>
      <nav class="sb-nav">${PLAN_NAV.map(([g, items]) => `<div class="sb-group"><div class="sb-label">${g}</div>
        ${items.map(([k, l0, icn0]) => { const l = k === 'minuta' ? minutaLabel() : l0, icn = icn0, on = k === tab || (k === 'menu' && tab === 'dist'); return `<a class="sb-item ${on ? 'active' : ''}" href="#/plan/${k}" ${on ? 'aria-current="page"' : ''} title="${l}"><span class="sb-ic">${ic(icn, 17)}</span><span class="sb-text">${l}</span>${badge(k)}</a>${sub(k)}`; }).join('')}
      </div>`).join('')}</nav>
      <button class="sb-collapse" data-action="toggleSidebar" aria-label="${sbCollapsed ? 'Expandir' : 'Contraer'} panel lateral" title="${sbCollapsed ? 'Expandir' : 'Contraer'} panel">${ic(sbCollapsed ? 'chevR' : 'chevL', 16)}<span class="sb-text">Contraer panel</span></button>
    </aside>
    <div class="sb-backdrop" data-action="closeDrawer" aria-hidden="true"></div>`;
  }

  // withRec: agrega «Resumen» y «Recetario» junto a los tipos de día (solo en Menú diario).
  // Vistas del Menú diario que no son un tipo de día (a.ui.menuView).
  const MENU_VIEWS = ['porciones', 'fibra', 'compras', 'intercambio', 'resumen', 'recetas']; // 'porciones' = Plan de alimentación (solo Población general)
  // Comidas marcadas como listas en un tipo de día (casilla «Lista» de cada comida): «3/5», en verde si están todas.
  // Solo en la pantalla del coach (pestañas y panel lateral).
  const doneTag = (dt) => {
    const t = dt.meals.length, n = dt.meals.filter((m) => m.listo).length; if (!t) return '';
    return `<span class="dt-done${n === t ? ' all' : n ? ' some' : ''}" title="${n} de ${t} ${t === 1 ? 'comida lista' : 'comidas listas'}">${n === t ? ic('check', 11) : ''}${n}/${t}<span class="sr-only"> comidas listas</span></span>`;
  };
  // Pestañas del Menú diario. here = 'dist' en la Distribución de comidas: ahí los tipos de día llevan a su menú (la
  // Distribución elige su día con distDayPick).
  function daySeg(a, extra = '', withRec = false, here = '') {
    const cur = activeDay(a), onDist = here === 'dist', mv = withRec && !onDist ? a.ui.menuView : 'dia', rec = onDist || MENU_VIEWS.includes(mv);
    const tab = (v, icn, l, title, n = '') => `<div class="seg"><button class="${mv === v ? 'active' : ''}" data-action="menuView" data-v="${v}" title="${title}">${ic(icn, 14)} ${l}${n}</button></div>`;
    return `<div class="daytype-head no-print">
      ${withRec && PGX() ? tab('porciones', 'layers', 'Plan de alimentación', 'Porciones de cada grupo por tiempo de comida y su adecuación en cada tipo de día') : ''}
      <div class="seg">${a.dayTypes.map((d) => `<button class="${d.id === cur.id && !rec ? 'active' : ''}" ${onDist ? `data-action="sbDay" data-t="menu"` : 'data-action="setDay"'} data-id="${d.id}"><span class="sw" style="background:${dcol(d.color)}"></span>${esc(d.name)}${doneTag(d)}</button>`).join('')}</div>
      ${withRec ? tab('fibra', 'leaf', 'Fibra diaria', 'Hoja de fibra diaria (por ahora en blanco)') : ''}
      ${withRec ? tab('compras', 'cart', 'Lista de compras', 'Lista de compras para imprimir') : ''}
      ${withRec ? tab('intercambio', 'swap', 'Intercambio de porciones', 'Tablas de intercambio de porciones: referencia rápida para cambiar un alimento por otro') : ''}
      ${withRec ? tab('resumen', 'calc', 'Resumen', 'Kcal y macros de cada tipo de día, lo que aporta cada comida y las calorías de la semana')
        + tab('recetas', 'book', 'Recetario', 'Recetas guardadas, por tiempo de comida', ` <span class="seg-n">${recipesOf().length}</span>`)
        + `<div class="seg"><button class="${onDist ? 'active' : ''}" data-action="goDist" title="Horario, comida de ejemplo e indicaciones de cada comida">${ic('clock', 14)} Distribución</button></div>` : ''}
      ${rec ? '' : `<button class="btn sm ghost" data-action="addDayType">${ic('plus', 14)} Tipo de día</button>
      <button class="btn sm ghost" data-action="editDayType" data-id="${cur.id}" title="Renombrar / color">${ic('edit', 14)}</button>
      <button class="btn sm ghost" data-action="dupDayType" data-id="${cur.id}" title="Duplicar tipo de día">${ic('copy', 14)}</button>
      ${a.dayTypes.length > 1 ? `<button class="btn sm ghost danger" data-action="delDayType" data-id="${cur.id}" title="Eliminar tipo de día">${ic('trash', 14)}</button>` : ''}`}
      <span class="spacer"></span>${rec ? '' : extra}
    </div>`;
  }
  // Distribución de comidas: qué tipo de día se muestra (las pestañas de arriba llevan al menú de cada tipo de día).
  const distDayPick = (a) => {
    if (a.dayTypes.length < 2) return '';
    const cur = activeDay(a);
    return `<div class="dist-days no-print" role="group" aria-label="Tipo de día de la distribución"><span class="small muted">Distribución de</span>
      <div class="seg">${a.dayTypes.map((d) => `<button class="${d.id === cur.id ? 'active' : ''}" data-action="distDay" data-id="${d.id}" ${d.id === cur.id ? 'aria-pressed="true"' : 'aria-pressed="false"'}><span class="sw" style="background:${dcol(d.color)}"></span>${esc(d.name)}</button>`).join('')}</div></div>`;
  };
  function activeDay(a) { return a.dayTypes.find((d) => d.id === a.activeDay) || a.dayTypes[0]; }

  function targetTiles(t, peso, totals, totLabel = 'Menú') {
    const items = [['Energía', 'kcal', t.kcal, totals?.kcal, 'var(--c-kcal)', null], ['Proteínas', 'g', t.p, totals?.p, 'var(--c-p)', 4], ['Carbohidratos', 'g', t.c, totals?.c, 'var(--c-c)', 4], ['Grasas', 'g', t.g, totals?.g, 'var(--c-g)', 9]];
    const SHORT = { 'Energía': 'Kcal', 'Proteínas': 'Prot.', Carbohidratos: 'Carbs', Grasas: 'Grasas' }; // etiqueta corta para la barra fija en el móvil
    const adqPill = { 'sum-ok': 'ok', kc: 'warn', 'sum-bad': 'bad', muted: '' };
    return `<div class="tg-wrap"><div class="target-grid">${items.map(([l, u, v, tot, c, k]) => `<div class="target" style="--c:${c}">
      <div class="t-l"><span class="tl-full">${l}</span><span class="tl-short">${SHORT[l]}</span></div><div class="t-v">${fmt(v)}<small> ${u}</small></div>
      <div class="t-s">${k ? `${peso && v != null ? fmt(v / peso, 2) + ' g/kg · ' : ''}${t.kcal && v != null ? fmt((v * k / t.kcal) * 100) + '%' : ''}` : 'objetivo diario'}</div>
      ${totals ? `${adqBar(adq(tot, v))}<div class="t-s t-adq mt8"><span>${totLabel}: <b>${fmt(tot)}</b> ${u}</span>${dpill(`${fmt(adq(tot, v))}%`, adqPill[adqCls(adq(tot, v))])}</div>` : ''}
    </div>`).join('')}</div></div>`;
  }

  // ---------------- Requerimientos ----------------
  function viewReq() {
    const a = A(), r = a.req, q = a.q, rc = reqCalc(a), e = rc.e;
    const ph = (v, u = '') => (v ? `Cuestionario: ${v}${u}` : '—');
    const eqRows = EQS.map((eq) => { const v = eqValue(eq, e); return `<tr class="${r.ecuacion === eq.id ? 'selected' : ''}" data-action="setEq" data-id="${eq.id}">
      <td style="width:30px"><span class="eq-radio"></span></td><td><b>${eq.name}</b><div class="small muted">${eq.ref}</div></td>
      <td class="num"><b>${v != null ? fmt(v) : '—'}</b></td><td class="num muted">${v != null ? fmt(v * rc.factor) : '—'}</td></tr>`; }).join('');
    const fac = num(r.factor);
    const cs = currentStage(a), csLine = cs ? a.dayTypes.map((dt) => { const t = stageTargets(a, cs.s, dt); return `<b>${esc(dt.name)}</b> ${t.ok ? calcLine(t) : 'sin anotar'}`; }).join(' · ') : '';
    return `
    <div class="callout info" style="margin-bottom:16px"><b>Esta página es una calculadora.</b> Lo que calcules aquí no se aplica solo al plan: en <a href="#/plan/planif">Plan › Planificación</a>, cada etapa tiene el botón «Traer los requerimientos de la calculadora», y esos son los que usan el menú diario, el documento y el seguimiento.
      ${cs ? `<div class="mt8 small">Etapa vigente, E${cs.i + 1} «${esc(cs.s.tipo)}»: ${csLine}.</div>` : ''}</div>
    <div class="grid" style="grid-template-columns: 1.15fr 1fr 0.9fr; align-items:start">
      <section class="card">
        <div class="card-head">${chIc('user')}<h3>Datos del atleta</h3><span class="spacer"></span><button class="btn xs" data-action="useQ">Usar datos del cuestionario</button></div>
        <div class="card-body grid g2">
          ${F('Nombre y apellido', `<input class="input" value="${esc(q.nombre)}" disabled>`)}
          ${F('Fecha de nacimiento', D('req.nacimiento'), r.nacimiento && e.edad != null ?`Edad calculada: <b>${e.edad} años</b>` : '')}
          ${!r.nacimiento ? F('Edad (años)', I('req.edad', { num: true, live: true, ph: ph(q.edad) })) : ''}
          ${F('Sexo', SEL('req.sexo', [['', q.sexo ? `Cuestionario: ${q.sexo}` : 'Masculino (por defecto)'], 'Masculino', 'Femenino']))}
          ${F('Peso (kg)', suffix(I('req.peso', { num: true, live: true, ph: ph(q.peso) }), 'kg'))}
          ${F('Altura (cm)', suffix(I('req.altura', { num: true, live: true, ph: ph(q.altura) }), 'cm'))}
          ${F('Introducción del % graso', suffix(I('req.grasa', { num: true, live: true, ph: ph(q.grasa) }), '%'), 'Necesario para las ecuaciones basadas en MLG.')}
          <div class="field"><label>Composición</label>
            <div class="stat-line"><span>FFM (kg)</span><b>${fmt(e.ffm, 1)} <span class="muted small">${e.grasa != null ? fmt(100 - e.grasa, 1) + '%' : ''}</span></b></div>
            <div class="stat-line"><span>FM (kg)</span><b>${fmt(e.fm, 1)} <span class="muted small">${e.grasa != null ? fmt(e.grasa, 1) + '%' : ''}</span></b></div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head">${chIc('bolt')}<h3>Factor de actividad</h3></div>
        <div class="card-body grid" style="gap:8px">
          ${FACTORS.map(([v, d]) => `<div class="factor-opt ${fac === v ? 'active' : ''}" data-action="setFactor" data-v="${v}"><b>${String(v).replace('.', ',')}</b><span>${d}</span></div>`).join('')}
          ${F('Factor personalizado', I('req.factor', { num: true, live: true }))}
        </div>
      </section>

      <section class="card">
        <div class="card-head">${chIc('flame')}<h3>Gasto energético</h3></div>
        <div class="card-body">
          ${getBaseBlock(a, rc)}
          <div class="mt12">
            <div class="stat-line"><span>Ecuación TMB</span><b class="small">${r.ecuacion === 'manual' ? 'Manual / calorimetría' : rc.eq?.name || '—'}</b></div>
            <div class="stat-line"><span>TMB</span><b>${fmt(rc.tmb)} kcal</b></div>
            <div class="stat-line"><span>Factor</span><b>× ${fmt(rc.factor, 3)}</b></div>
          </div>
          <div class="callout plain mt16" style="padding:12px">
            <div class="label">Gasto energético de los pasos diarios</div>
            <div class="small muted">(2,74 × kg × pasos / 2) / 4184</div>
            <div class="grid g2 mt8">
              ${F('Pasos', I('req.pasos', { num: true, live: true, ph: stepsFromQ(a) != null ? fmt(stepsFromQ(a)) : '—' }))}
              <div class="field"><label>Gasto</label><div class="big-num" style="font-size:20px">${fmt(rc.pasosKcal)}<small> kcal</small></div></div>
            </div>
            <label class="chip mt8" style="border-radius:8px"><input type="checkbox" data-bind="req.sumarPasos" ${r.sumarPasos ? 'checked' : ''}><span class="box"></span>Sumar al GET</label>
          </div>
        </div>
      </section>
    </div>

    <section class="card mt16 eq-card${collapsed.has('req-eq') ? ' collapsed' : ''}">
      <div class="card-head eq-head" data-action="toggleEqs">
        <button type="button" class="meal-chev" aria-expanded="${!collapsed.has('req-eq')}" aria-controls="eq-body" aria-label="${collapsed.has('req-eq') ? 'Mostrar' : 'Ocultar'} las ecuaciones de TMB" title="${collapsed.has('req-eq') ? 'Mostrar' : 'Ocultar'} la tabla">${ic('arrowDown', 16)}</button>
        ${chIc('calc')}<h3>Ecuaciones de TMB</h3><span class="sub">${collapsed.has('req-eq') ? `Elegida: <b>${r.ecuacion === 'manual' ? 'Manual / calorimetría' : esc(rc.eq?.name || 'ninguna')}</b>${rc.tmb ? ` · TMB ${fmt(rc.tmb)} kcal` : ''}` : 'Selecciona la ecuación que vinculará el cálculo'}</span></div>
      <div class="table-wrap" id="eq-body" style="border:0;border-radius:0" ${collapsed.has('req-eq') ? 'hidden' : ''}>
        <table class="t eq-table"><thead><tr><th></th><th>Fórmula y muestra</th><th class="num">TMB (kcal)</th><th class="num">× factor</th></tr></thead>
        <tbody>${eqRows}
          <tr class="${r.ecuacion === 'manual' ? 'selected' : ''}" data-action="setEq" data-id="manual"><td><span class="eq-radio"></span></td><td><b>Manual / calorimetría indirecta</b><div class="small muted">Ingresa un valor medido u otra ecuación.</div></td>
            <td class="num" style="width:150px">${I('req.tmbManual', { cls: 'cell', num: true, live: true, ph: 'kcal' })}</td><td class="num muted">${r.ecuacion === 'manual' && rc.tmb ? fmt(rc.tmb * rc.factor) : '—'}</td></tr>
        </tbody></table>
      </div>
    </section>

    <section class="card mt16">
      <div class="card-head">${chIc('target')}<h3>Objetivo energético</h3><span class="sub">Elige el objetivo para ver su calculadora</span><span class="spacer"></span>
        <div class="seg">${[['deficit', 'Déficit'], ['mantenimiento', 'Mantenimiento'], ['volumen', 'Volumen']].map(([k, l]) => `<button class="${rc.objetivo === k ? 'active' : ''}" data-action="setObj" data-v="${k}">${l}</button>`).join('')}</div>
      </div>
      <div class="card-body obj-grid">
        <div class="obj-panel">${objPanel(r, rc)}</div>
        <div class="obj-summary">
          <div class="label">Kcal objetivo · ${ENERGY_L[rc.objetivo].toLowerCase()}</div>
          <div class="big-num kc">${fmt(rc.obj)}<small> kcal</small>${rc.obj != null && rc.get ? dpill(`${fmtS(((rc.obj - rc.get) / rc.get) * 100, 1)} % vs ${rc.baseInfo ? 'la base' : 'GET'}`) : ''}</div>
          <div class="stat-line"><span>${rc.baseInfo ? `Mantenimiento base (observado E${rc.baseInfo.i + 1})` : 'GET (mantenimiento)'}</span><b>${fmt(rc.get)}</b></div>
          <div class="stat-line"><span>Diferencia vs ${rc.baseInfo ? 'la base' : 'GET'}</span><b>${rc.obj != null && rc.get != null ? fmtS(Math.round(rc.obj - rc.get), 0) : '—'} kcal</b></div>
          ${F('Kcal por kg de tejido', I('req.kcalKg', { num: true, live: true, ph: '7700' }), 'Referencia: ~7.700 kcal por kg de grasa (≈ 3.500 kcal por libra).', 'mt12')}
          <div class="callout mt12 small">Durante restricciones calóricas prolongadas, la estimación de 3585 kcal para perder 0,46 kg de grasa deja de ser válida; sigue siendo útil para períodos cortos (~10 semanas). Según el modelo Body Weight Planner, el déficit real para perder 0,46 kg de grasa se acerca más a 5500 kcal. <span class="muted">— Asker Jeukendrup, p. 609</span></div>
        </div>
      </div>
    </section>

    <div class="row mt24" style="justify-content:space-between">
      <div><h3 style="font-size:17px">Objetivos por tipo de día</h3><div class="muted small">Resultado de la calculadora para cada día (entrenamiento, descanso u otro que definas). Se trae a cada etapa desde Planificación.</div></div>
      <button class="btn sm" data-action="addDayType">${ic('plus', 14)} Tipo de día</button>
    </div>
    <div class="grid g2 mt12">${a.dayTypes.map((dt, i) => dayTypeCard(a, dt, i, rc)).join('')}</div>
    ${weekKcalCard(a, rc)}`;
  }

  // Requerimientos › Gasto energético: el mantenimiento de la calculadora y de dónde sale (r.getBase): la fórmula o el
  // mantenimiento observado de una etapa (Panel › Por etapa, «Usar como base en Requerimientos»).
  function getBaseBlock(a, rc) {
    const r = a.req, B = rc.baseInfo, st = stagesOf(a);
    const opts = st.map((s, i) => ({ s, i, o: obsMaint(a, s) })).filter((z) => z.o.v != null);
    const lost = typeof r.getBase === 'string' && r.getBase.startsWith('obs:') && !B;
    const head = `<div class="label">${B ? `Mantenimiento base · observado ${B.o.closed ? 'al cierre' : 'a la fecha'} de E${B.i + 1}` : 'Kcal diarias (GET)'}</div>
          <div class="big-num">${fmt(rc.get)}<small> kcal</small></div>
          ${B ? `<div class="small muted">Fórmula: ${fmt(rc.formula)} kcal${rc.formula != null ? ` (${fmtS(Math.round(rc.get - rc.formula), 0)})` : ''}</div>` : ''}`;
    if (!opts.length && !lost) return !st.some(stageDated) ? head : `${head}<div class="hint mt8">Cuando una etapa tenga al menos 2 semanas de pesajes desde su semana 2, podrás usar su mantenimiento observado (Panel › Por etapa) como base de la calculadora.</div>`;
    const cur = B ? r.getBase : 'formula';
    const opt = (k, l, d, v) => { const on = cur === k;
      return `<button type="button" class="factor-opt gb-opt${on ? ' active' : ''}" aria-pressed="${on}" data-action="setGetBase" data-v="${esc(k)}"><span class="eq-radio"></span><span class="gb-t"><b>${l}</b><span class="small muted">${d}</span></span><b class="gb-v">${v}</b></button>`; };
    return `${head}
          <div class="label mt12">Base para la calculadora</div>
          ${lost ? '<div class="callout warn small mb8">La base elegida ya no se puede calcular (se borró la etapa o le faltan datos): se usa la fórmula.</div>' : ''}
          <div class="gb-opts" role="group" aria-label="Base para la calculadora">${opt('formula', 'Fórmula', 'TMB × factor con el peso de Requerimientos', fmt(rc.formula))}${opts.map((z) =>
            opt(`obs:${z.s.id}`, `Observado ${z.o.closed ? 'al cierre' : 'a la fecha'} de E${z.i + 1} · ${esc(z.s.tipo)}`, `${fmt(z.o.avg)} kcal del plan, ${obsTxt(z.o)} (${fmtDate(z.o.from, true)} – ${fmtDate(z.o.to, true)})`, fmt(z.o.v))).join('')}</div>
          ${gbHow(a, rc, opts)}`;
  }

  function gbHow(a, rc, opts) {
    const open = !!T.gbHow, z = rc.baseInfo || opts[0], kk = fmt(rc.kcalKg);
    const head = `<button type="button" class="km-how-t" data-action="toggleGbHow" aria-expanded="${open}">${ic('arrowDown', 14)}<span>Cómo se calcula</span></button>`;
    if (!open) return `<div class="km-how gb-how">${head}</div>`;
    const kd = z ? Math.abs(z.o.kgSem / 7) : 0;
    return `<div class="km-how gb-how open">${head}<div class="km-how-b"><ol class="km-steps one">
      <li class="km-step"><div class="km-sn">1</div><div class="km-sb"><b>Fórmula</b><div class="km-eq">${eqUsed(a, rc.e)} = ${fmt(rc.tmb)} kcal<br>${fmt(rc.tmb)} × factor ${fmt(rc.factor, 2)}${a.req.sumarPasos && rc.pasosKcal ? ` + ${fmt(rc.pasosKcal)} de los pasos` : ''} = <b>${fmt(rc.formula)} kcal</b></div><p>Con los datos de esta página. Es lo que debería gastar según la ecuación.</p></div></li>
      ${z ? `<li class="km-step"><div class="km-sn">2</div><div class="km-sb"><b>Observado de E${z.i + 1}</b><div class="km-eq">${fmt(z.o.avg)} kcal del plan ${z.o.kgSem < 0 ? '+' : '−'} ${fmt(kd, 3)} kg/día × ${kk} kcal/kg = <b class="obs">${fmt(z.o.v)} kcal</b></div><p>Las kcal del plan de la etapa, corregidas por cómo cambió su peso en sus últimas semanas (hasta 4, sin la semana 1). El detalle está en Seguimiento › Panel › Por etapa › E${z.i + 1} › Cómo se calcula.</p></div></li>` : ''}
      <li class="km-step"><div class="km-sn">${z ? 3 : 2}</div><div class="km-sb"><b>Kcal objetivo</b><div class="km-eq">base ${rc.objetivo === 'volumen' ? '+' : rc.objetivo === 'deficit' ? '−' : '±'} (kg por semana × ${kk} / 7)</div><p>La base elegida (${rc.baseInfo ? `observado de E${rc.baseInfo.i + 1}` : 'fórmula'}: ${fmt(rc.get)} kcal) es el punto de partida del déficit, el mantenimiento o el volumen de abajo, y de los objetivos por tipo de día.</p></div></li>
    </ol></div></div>`;
  }

  // ---- Cuestionario › Nivel de actividad física: días de entrenamiento y de descanso ----
  // q.diasEntreno = días que entrena (0 = lunes … 6 = domingo); los demás son de descanso. Sin ninguno marcado, «sin indicar».
  const qTrainDays = (q) => (Array.isArray(q && q.diasEntreno) ? q.diasEntreno.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : []);
  function qTrainPick(q) {
    const on = qTrainDays(q), any = on.length > 0;
    const btn = (d) => { const e = on.includes(d), st = e ? 'Entrenamiento' : any ? 'Descanso' : 'Sin indicar';
      return `<button type="button" class="qd-day${e ? ' e' : any ? ' d' : ''}" data-action="toggleQDay" data-d="${d}" aria-pressed="${e}" aria-label="${WEEK[d]}: ${st}" title="${WEEK[d]}: ${st}. Toca para cambiar">
        <b>${DOW_S[d]}</b><span class="qd-l">${e ? 'Entrenamiento' : any ? 'Descanso' : '—'}</span><span class="qd-s">${e ? 'Entreno' : any ? 'Descanso' : '—'}</span></button>`; };
    return `<div class="field mt16 qd-field"><label>Días de entrenamiento y de descanso</label>
      <div class="qd-pick" role="group" aria-label="Días de entrenamiento y de descanso">${DOW_L.map((_, d) => btn(d)).join('')}</div>
      <div class="hint">${any ? `${on.length} ${on.length === 1 ? 'día' : 'días'} de entrenamiento y ${7 - on.length} de descanso.` : 'Toca los días que entrenas; los demás quedan como descanso.'}</div></div>`;
  }
  // Etiqueta bajo el día en la tabla semanal del cuestionario (solo si hay días marcados).
  const qDayTag = (q, d) => { const on = qTrainDays(q); return on.length ? `<span class="qd-tag${on.includes(d) ? ' e' : ''}">${on.includes(d) ? 'Entrenamiento' : 'Descanso'}</span>` : ''; };

  // ---- Calorías de la semana (Plan › Requerimientos, bajo «Objetivos por tipo de día») ----
  // Tipo de día de cada día de la semana (0 = lunes): lo marcado aquí (a.req.semana: 7 ids de tipo de día, campo opcional);
  // si no, los días de entrenamiento de la etapa vigente (o de la primera etapa que los tenga); si no, los del cuestionario
  // (q.diasEntreno o, en su defecto, los días con «Tipo de entrenamiento» anotado). Sin nada de eso, toda la semana es de descanso.
  function weekPlan(a, skipOwn = false) {
    const dts = a.dayTypes || []; if (!dts.length) return null;
    const byId = (id) => dts.find((x) => x.id === id) || null, { train, rest } = trainRest(a);
    const own = !skipOwn && Array.isArray(a.req.semana) && a.req.semana.length === 7 ? a.req.semana : null;
    if (own && own.some(byId)) return { days: own.map((id) => byId(id) || rest), src: 'own' };
    const withDays = (x) => !!(x && x.s.tipo && (x.s.diasEntreno || []).length), cs = currentStage(a);
    const st = withDays(cs) ? cs : stagesOf(a).map((s, i) => ({ s, i })).find(withDays);
    if (st) return { days: DOW_L.map((_, d) => (st.s.diasEntreno.includes(d) ? train : rest)), src: 'stage', st };
    const qe = qTrainDays(a.q);
    if (qe.length) return { days: DOW_L.map((_, d) => (qe.includes(d) ? train : rest)), src: 'q' };
    const qt = (isPlain(a.q.semana) && a.q.semana.tipo) || {};
    const qd = DOW_L.map((_, d) => { const v = String(qt[d] ?? '').trim(); return !!v && !/^(-+|—|no|nada|ninguno|libre|off)$/i.test(v) && !/descans/i.test(v); });
    if (qd.some(Boolean)) return { days: qd.map((x) => (x ? train : rest)), src: 'qtxt' };
    return { days: DOW_L.map(() => rest), src: 'none' };
  }
  const DOW_S = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  // Gráfico con las kcal de cada día (según su tipo) frente a la TMB y al mantenimiento (GET), y totales de la semana.
  // Gráfico con las kcal de cada día según los objetivos por tipo de día («manual»), frente al mantenimiento (GET) y al
  // objetivo de la calculadora; abajo, la semana a mantenimiento y la semana y el déficit según la calculadora y según los días.
  function weekKcalCard(a, rc) {
    const wp = weekPlan(a); if (!wp) return '';
    const kc = new Map(a.dayTypes.map((dt) => [dt.id, calcTargets(a, dt, rc).kcal]));
    const vals = wp.days.map((dt) => kc.get(dt.id)), used = a.dayTypes.filter((dt) => wp.days.includes(dt));
    const ok = vals.every((v) => v != null) && rc.get != null && rc.obj != null;
    const days = weekDaysField(a, wp, ' Toca un día para cambiar su tipo: solo cambia este gráfico, no la etapa.');
    const head = `<div class="card-head">${chIc('bars')}<h3>Calorías de la semana</h3><span class="sub">Cada día según su tipo, frente al mantenimiento y al objetivo de la calculadora</span></div>`;
    if (!ok) return `<section class="card mt16 wkc-card">${head}<div class="card-body">${days}<div class="callout small mt12">Completa peso, ecuación y objetivo (y las kcal de cada tipo de día) para ver las calorías de la semana.</div></div></section>`;
    return weekKcalBody(a, rc, wp, kc, vals, used, days, head);
  }
  // Días de la semana con su tipo (lo mismo en Requerimientos y en el Resumen del menú): tocar un día cambia su tipo
  // (a.req.semana). hint: qué cambia al tocarlo.
  function weekDaysField(a, wp, hint) {
    const base = weekPlan(a, true);
    const srcTxt = wp.src === 'own' ? 'Marcados aquí.' : wp.src === 'stage' ? `Según los días de entrenamiento de E${wp.st.i + 1} «${esc(wp.st.s.tipo)}» (Plan › Planificación).`
      : wp.src === 'q' ? 'Según los días de entrenamiento del cuestionario.' : wp.src === 'qtxt' ? 'Según los días con entrenamiento anotados en el cuestionario.' : 'Aún no hay días de entrenamiento en las etapas ni en el cuestionario.';
    const reset = wp.src === 'own' ? ` <button type="button" class="btn xs ghost" data-action="resetWeekPlan">${base.src === 'stage' ? 'Usar los de la etapa' : base.src === 'q' || base.src === 'qtxt' ? 'Usar los del cuestionario' : 'Quitar lo marcado aquí'}</button>` : '';
    const pick = `<div class="dow-pick wk-pick" role="group" aria-label="Tipo de día de cada día de la semana">${wp.days.map((dt, d) => `<button type="button" class="dow wkp" style="--dc:${dcol(dt.color)}" data-action="cycleWeekDay" data-d="${d}" title="${WEEK[d]}: ${esc(dt.name)}${a.dayTypes.length > 1 ? '. Toca para cambiar' : ''}" aria-label="${WEEK[d]}: ${esc(dt.name)}"><span>${DOW_L[d]}</span><i>${esc(dtInitial(dt))}</i></button>`).join('')}</div>`;
    return `<div class="field"><label>Días de la semana</label>${pick}<div class="hint">${srcTxt}${a.dayTypes.length > 1 ? hint : ''}${reset}</div></div>`;
  }
  function weekKcalBody(a, rc, wp, kc, vals, used, days, head) {
    // Líneas: mantenimiento (GET) y objetivo diario de la calculadora. La etiqueta de la más alta va sobre su línea y la otra bajo la suya.
    const max = Math.max(...vals, rc.get, rc.obj) * 1.08, pc = (v) => clamp((v / max) * 100, 0, 100).toFixed(2), objUp = rc.obj > rc.get;
    const ref = (cls, v, l, up) => `<div class="wkc-ref ${cls} ${up ? 'up' : 'down'}" style="bottom:${pc(v)}%"><span>${l} · ${fmt(v)}</span></div>`;
    const hoy = dow(todayISO()); // el día de hoy va en sólido; los demás, rayados
    const bars = wp.days.map((dt, d) => `<div class="wkc-col${d === hoy ? ' now' : ''}" title="${WEEK[d]}${d === hoy ? ' (hoy)' : ''} · ${esc(dt.name)}: ${fmt(vals[d])} kcal"><span class="wkc-bar" style="height:${pc(vals[d])}%;--dc:${dcol(dt.color)}"></span></div>`).join('');
    const sum = vals.reduce((s, v) => s + v, 0), getW = rc.get * 7, objW = rc.obj * 7, peso = rc.e.peso;
    const pctOf = (kcalW) => (peso ? (kcalW / rc.kcalKg / peso) * 100 : null);
    const aria = `Calorías de la semana: ${wp.days.map((dt, d) => `${WEEK[d]}${d === hoy ? ' (hoy)' : ''} ${fmt(vals[d])}`).join(', ')}. Mantenimiento ${fmt(rc.get)} y objetivo de la calculadora ${fmt(rc.obj)} kcal por día.`;
    const chart = `<div class="wkc" role="img" aria-label="${esc(aria)}"><div class="wkc-plot">${bars}${ref('get', rc.get, mAbbr(rc), !objUp)}${ref('calc', rc.obj, 'Obj.', objUp)}</div>
      <div class="wkc-x" aria-hidden="true">${DOW_S.map((l, d) => (d === hoy ? `<span class="now"><b>${l}</b></span>` : `<span>${l}</span>`)).join('')}</div></div>`;
    const legend = `<div class="legend wkc-legend">${used.map((dt) => { const n = wp.days.filter((x) => x === dt).length;
      return `<span><i class="dot" style="background:${dcol(dt.color)};border-radius:3px;width:10px;height:10px"></i>${esc(dt.name)}: <b>${fmt(kc.get(dt.id))}</b> kcal × ${n} ${n === 1 ? 'día' : 'días'}</span>`; }).join('')}
      <span><i class="wkc-l get"></i>${mName(rc)}: <b>${fmt(rc.get)}</b> kcal</span><span><i class="wkc-l calc"></i>Objetivo de la calculadora: <b>${fmt(rc.obj)}</b> kcal</span></div>`;
    const tile = (l, v, s, c, cls = '') => `<div class="target ${cls}" style="--c:${c}"><div class="t-l">${l}</div><div class="t-v">${v}<small> kcal</small></div><div class="t-s">${s}</div></div>`;
    const dTile = (d, c, cls) => tile(Math.abs(d) < 70 ? 'Diferencia vs mantenimiento' : d < 0 ? 'Déficit semanal' : 'Superávit semanal', fmtS(Math.round(d), 0),
      `≈ ${fmtS(d / rc.kcalKg, 2)} kg/sem${peso ? ` (${fmtS(pctOf(d), 2)} % del peso)` : ''}`, c, cls);
    // Franja de los recuadros «manual»: los colores de los tipos de día de la semana (los de las barras).
    const manC = used.length > 1 ? `linear-gradient(180deg, ${used.map((dt, i) => `${dcol(dt.color)} ${(i / used.length) * 100}% ${((i + 1) / used.length) * 100}%`).join(', ')})` : dcol(used[0].color);
    const grp = (cls, cap, body) => `<div class="wkc-grp ${cls}"><div class="wkc-cap">${cap}</div><div class="wkc-gt">${body}</div></div>`;
    const tiles = `<div class="wkc-groups">
      ${grp('g-get', 'Mantenimiento', tile(rc.baseInfo ? 'Semana a mantenimiento' : 'Semana a mantenimiento (GET)', fmt(getW), `${mAbbr(rc)} ${fmt(rc.get)} × 7 días`, 'var(--text-2)', 'w-get'))}
      ${grp('g-calc', `Según la calculadora · ${ENERGY_L[rc.objetivo].toLowerCase()}`, tile('Semana según el objetivo', fmt(objW), `${fmt(rc.obj)} kcal × 7 días`, 'var(--vz-5)', 'w-calc') + dTile(objW - getW, 'var(--vz-5)', 'w-calc-d'))}
      ${grp('g-man', 'Manual · objetivos por tipo de día', tile('Semana según el objetivo', fmt(sum), `Suma de los días · promedio ${fmt(sum / 7)} kcal/día`, manC, 'w-man') + dTile(sum - getW, manC, 'w-man-d'))}
    </div>`;
    // Por qué la semana manual se aleja de la de la calculadora: los ajustes de cada tipo de día (± %, kcal a mano).
    const adj = used.filter((dt) => dt.kcalMode === 'manual' || num(dt.ajuste));
    const mismatch = Math.abs(sum - objW) >= 70 ? `<div class="callout small mt12">La semana manual suma ${fmt(Math.abs(sum - objW))} kcal ${sum < objW ? 'menos' : 'más'} que la de la calculadora por el ajuste de cada tipo de día (${adj.map((dt) => `${esc(dt.name)} ${dt.kcalMode === 'manual' ? 'con kcal a mano' : fmtS(num(dt.ajuste), 0) + ' %'}`).join(', ') || 'kcal distintas'}): el cambio esperado es ≈ ${fmtS(pctOf(sum - getW), 2)} % semanal y no ${fmtS(pctOf(objW - getW), 2)} %.</div>` : '';
    return `<section class="card mt16 wkc-card">${head}<div class="card-body">${days}${chart}${legend}${tiles}${mismatch}
      <div class="hint mt12">El déficit o superávit se mide frente al mantenimiento (${rc.baseInfo ? `el observado ${rc.baseInfo.o.closed ? 'al cierre' : 'a la fecha'} de E${rc.baseInfo.i + 1}, la base elegida en Gasto energético` : `GET = TMB × factor de actividad${rc.pasosKcal && a.req.sumarPasos ? ' + pasos' : ''}`}). El cambio de peso usa ${fmt(rc.kcalKg)} kcal por kg (Kcal por kg de tejido).</div></div></section>`;
  }

  function dayTypeCard(a, dt, i, rc) {
    const t = calcTargets(a, dt, rc), base = `dayTypes.${i}`;
    return `<section class="card">
      <div class="card-head"><span class="color-dot" style="background:${dcol(dt.color)}"></span><h3>${esc(dt.name)}</h3><span class="spacer"></span>
        <button class="btn xs ghost" data-action="editDayType" data-id="${dt.id}">${ic('edit', 13)}</button>
        ${a.dayTypes.length > 1 ? `<button class="btn xs ghost danger" data-action="delDayType" data-id="${dt.id}">${ic('trash', 13)}</button>` : ''}
      </div>
      <div class="card-body">
        <div class="grid g3">
          ${F('Calorías', SEL(`${base}.kcalMode`, [['auto', 'Según objetivo ± %'], ['manual', 'Manual']]))}
          ${dt.kcalMode === 'manual' ? F('Kcal del día', I(`${base}.kcal`, { num: true, live: true })) : F('Ajuste vs objetivo', suffix(I(`${base}.ajuste`, { num: true, live: true }), '%'), `Base: ${fmt(rc.obj)} kcal`)}
          ${F('Proteínas', suffix(I(`${base}.protGkg`, { num: true, live: true }), 'g/kg'))}
          ${F('Grasas', SEL(`${base}.fatMode`, [['gkg', 'Por g/kg'], ['pct', 'Por % de kcal']]))}
          ${dt.fatMode === 'pct' ? F('% de las kcal', suffix(I(`${base}.fatPct`, { num: true, live: true }), '%')) : F('Grasas', suffix(I(`${base}.fatGkg`, { num: true, live: true }), 'g/kg'))}
          ${F('Carbohidratos', `<input class="input" value="Resto de las kcal" disabled>`)}
        </div>
        <div class="mt16">${t.ok ? targetTiles(t, t.peso) : '<div class="callout small">Completa peso, ecuación y objetivo para calcular las metas de este día.</div>'}</div>
        ${t.ok && t.c < 0 ? '<div class="callout bad mt12 small">Los carbohidratos quedan negativos: reduce proteína o grasa, o sube las calorías.</div>' : ''}
        ${t.ok ? `<div class="mt12">${macroBar(t)}</div>` : ''}
      </div></section>`;
  }
  function macroBar(t) {
    const tot = t.p * 4 + t.c * 4 + t.g * 9 || 1;
    return `<div class="macro-bar"><span style="width:${(t.p * 4 / tot) * 100}%;background:var(--c-p)"></span><span style="width:${(Math.max(0, t.c) * 4 / tot) * 100}%;background:var(--c-c)"></span><span style="width:${(t.g * 9 / tot) * 100}%;background:var(--c-g)"></span></div>
      <div class="macro-legend mt8"><span><i style="background:var(--c-p)"></i>P ${fmt((t.p * 4 / tot) * 100)}%</span><span><i style="background:var(--c-c)"></i>C ${fmt((t.c * 4 / tot) * 100)}%</span><span><i style="background:var(--c-g)"></i>G ${fmt((t.g * 9 / tot) * 100)}%</span></div>`;
  }

  // ---------------- Planificación ----------------
  // La página es la configuración del proceso: cada etapa con su objetivo, fechas, metas, objetivos y gráfico.
  function viewPlanif() { return processConfig(A()); }

  // ---------------- Distribución ----------------
  // Nombre de la preparación en el Menú diario: la descripción de la opción principal (★) o, si no tiene, la de la primera opción que tenga.
  function mealMenuName(m) {
    const t = (o) => String((o && o.title) || '').trim();
    return t(m.options[m.sel || 0]) || t(m.options.find((o) => t(o))) || '';
  }
  // Comida de ejemplo de un tiempo de comida (Distribución): la opción del Menú diario que se trajo (m.ej = id de la opción)
  // o, mientras no se elija, la principal (★).
  function exIndex(m) {
    const k = m.ej ? m.options.findIndex((o) => o.id === m.ej) : -1;
    return k >= 0 ? k : clamp(m.sel || 0, 0, Math.max(0, m.options.length - 1));
  }
  const exOpt = (m) => m.options[exIndex(m)] || null;
  const optFoods = (o) => optLines(o).filter((l) => l.foodId || String(l.foodName || '').trim())
    .map((l) => { const x = lineCalc(l); return [x.f ? x.f.name : String(l.foodName || ''), lineQty(l).trim()]; });
  const optMacros = (o) => { const t = optTotals(o); return `${fmt(t.kcal)} kcal · P ${fmt(t.p)} g · C ${fmt(t.c)} g · G ${fmt(t.g)} g`; };
  // Total del día de ejemplo: suma de la comida de ejemplo de cada tiempo de comida.
  function exTotals(dt) {
    const t = { kcal: 0, p: 0, c: 0, g: 0 };
    dt.meals.forEach((m) => { const x = optTotals(exOpt(m)); t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.g += x.g; });
    return t;
  }
  // Ventana para traer a un tiempo de comida una de sus opciones del Menú diario.
  function examplePicker(dt, mi) {
    const m = dt.meals[mi], cur = exIndex(m), tm = m.name || `Comida ${mi + 1}`;
    const rows = m.options.map((o, k) => {
      const foods = optFoods(o), title = String(o.title || '').trim() || `Opción ${k + 1}`;
      return `<button type="button" class="ex-opt${k === cur ? ' on' : ''}" data-action="setExample" data-i="${mi}" data-k="${k}" aria-pressed="${k === cur}">
        <span class="ex-thumb">${o.image ? `<img src="${imgSrc(o.image)}" alt="" loading="lazy">` : ic('image', 18)}</span>
        <span class="ex-body"><span class="ex-title">${esc(title)} ${k === (m.sel || 0) ? '<span class="pill gold">★ Principal</span>' : ''}${k === cur ? '<span class="pill ok">En el ejemplo</span>' : ''}</span>
          <span class="ex-sub">Opción ${k + 1} · ${foods.length ? optMacros(o) : 'sin alimentos todavía'}</span>
          ${foods.length ? `<span class="ex-foods">${foods.map(([n, c]) => esc(c ? `${n} (${c})` : n)).join(' · ')}</span>` : ''}</span>
      </button>`;
    }).join('');
    return `<div class="modal-head"><h3>Traer comida · ${esc(tm)}</h3></div>
      <div class="modal-body"><div class="muted small" style="margin-bottom:10px">Elige cuál de las opciones de «${esc(tm)}» del Menú diario se muestra como ejemplo del día. No cambia el menú ni su opción principal (★).</div>
        <div class="ex-list">${rows || '<div class="muted">Este tiempo de comida aún no tiene opciones en el Menú diario.</div>'}</div></div>
      <div class="modal-foot"><button class="btn ghost" data-action="openMealInMenu" data-id="${m.id}">${ic('menu', 14)} Crear o editar opciones en el Menú diario</button><span class="spacer"></span><button class="btn" data-action="closeModal">Cerrar</button></div>`;
  }
  function viewDist() {
    const a = A(), dt = activeDay(a), di = a.dayTypes.indexOf(dt), t = menuTargets(a, dt);
    // Lista de tiempos de comida (los mismos del Menú diario): comida de ejemplo traída del menú, hora e indicaciones para el atleta.
    const mealImg = (m) => { const o = exOpt(m); return (o && o.image) || null; };
    const n = dt.meals.length, ex = exTotals(dt);
    const items = dt.meals.map((m, i) => {
      const base = `dayTypes.${di}.meals.${i}`, img = mealImg(m), nm = esc(m.name || `Comida ${i + 1}`);
      // «Traer nombre del menú»: copia al nombre la descripción que tiene la opción principal (★) en el Menú diario.
      // Tiempo de comida (m.name: Desayuno, Almuerzo…) y nombre de la comida (descripción de la opción ★ del Menú diario), enlazados.
      const si = exIndex(m), eo = m.options[si], dish = (eo && eo.title) || '', foods = optFoods(eo), nOpt = m.options.length;
      // El nombre ocupa todo el ancho del recuadro y crece hacia abajo si es largo, para que siempre se lea completo.
      return `<article class="card dm-item" data-meal-id="${m.id}">
        <div class="dm-name"><span class="meal-idx">${pad(i + 1)}</span>
          <div class="dm-names">
            <label class="dm-lab" for="dm-tm-${i}">Tiempo de comida</label>
            <div class="dm-name-wrap" data-v="${esc(m.name || '')}"><textarea class="input" id="dm-tm-${i}" rows="1" data-bind="${base}.name" data-live data-oneline placeholder="Ej.: Desayuno" aria-label="Tiempo de comida ${i + 1}">${esc(m.name || '')}</textarea></div>
            ${nOpt ? `<label class="dm-lab" for="dm-dish-${i}">Comida de ejemplo <span class="muted">· opción ${si + 1} de ${nOpt} del Menú diario${si === (m.sel || 0) ? ' (★ principal)' : ''}</span></label>
            <div class="dm-name-wrap dm-dish" data-v="${esc(dish)}"><textarea class="input" id="dm-dish-${i}" rows="1" data-bind="${base}.options.${si}.title" data-live data-oneline placeholder="Ej.: Avena con yogur, plátano y pan con huevo" aria-label="Nombre de la comida de ejemplo ${i + 1}">${esc(dish)}</textarea></div>
            <div class="dm-ex">
              ${foods.length ? `<ul class="dm-ex-foods">${foods.map(([fn, c]) => `<li><span>${esc(fn)}</span>${c ? `<b>${esc(c)}</b>` : ''}</li>`).join('')}</ul><div class="dm-ex-tot">${optMacros(eo)}</div>`
                : '<div class="muted small">Esta opción aún no tiene alimentos en el Menú diario.</div>'}
              <button type="button" class="btn sm" data-action="pickExample" data-i="${i}">${ic('menu', 14)} Traer comida del menú${nOpt > 1 ? ` <span class="muted">· ${nOpt} opciones</span>` : ''}</button>
            </div>` : `<div class="dm-ex"><div class="muted small">Sin opciones en el Menú diario.</div><button type="button" class="btn sm" data-action="openMealInMenu" data-id="${m.id}">${ic('menu', 14)} Crear la comida en el Menú diario</button></div>`}
          </div></div>
        <div class="dm-left">
          <button type="button" class="dm-img${img ? ' has' : ''}" data-action="openMealInMenu" data-id="${m.id}" title="${img ? 'Ver esta comida en el Menú diario' : 'Agregar la imagen en el Menú diario'}">
            ${img ? `<img src="${imgSrc(img)}" alt="Imagen de ${nm}" loading="lazy">` : `<span class="dm-ph">${ic('image', 22)}<span>Sin imagen</span><span class="small">Se agrega en el Menú diario</span></span>`}
            <span class="dm-link">${ic('menu', 13)} ${img ? 'Ver en el menú' : 'Ir al menú'}</span>
          </button>
        </div>
        <div class="dm-right">
          <div class="dm-top">
            <div class="field dm-time"><label for="dm-time-${i}">Hora</label>${I(`${base}.time`, { ph: '00:00', attrs: `id="dm-time-${i}" autocomplete="off"` })}</div>
            <span class="spacer"></span>
            <div class="dm-actions">
              <button class="btn sm ghost icon" data-action="moveMeal" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} title="Subir" aria-label="Subir ${nm}">${ic('arrowUp', 14)}</button>
              <button class="btn sm ghost icon" data-action="moveMeal" data-i="${i}" data-d="1" ${i === n - 1 ? 'disabled' : ''} title="Bajar" aria-label="Bajar ${nm}">${ic('arrowDown', 14)}</button>
              <button class="btn sm ghost icon danger" data-action="delMeal" data-i="${i}" title="Eliminar comida" aria-label="Eliminar ${nm}">${ic('trash', 14)}</button>
            </div>
          </div>
          <div class="field dm-ind"><label for="dm-ind-${i}">Indicaciones</label>${TA(`${base}.indic`, { rows: 4, ph: 'Instrucciones para esta comida: cómo prepararla, cuándo tomarla, qué se puede cambiar…', attrs: `id="dm-ind-${i}"` })}</div>
        </div>
      </article>`;
    }).join('');
    // Recuadros finales editables (por atleta). Mientras no se editen muestran el texto de siempre.
    const note = (k, title, cls) => `<div class="callout small callout-edit ${cls}">
        <label class="ce-head" for="dn-${k}"><b>${title}</b>${ic('edit', 13)}</label>
        <textarea class="textarea" id="dn-${k}" data-bind="distNotes.${k}" rows="4" placeholder="Escribe aquí…">${esc((a.distNotes && a.distNotes[k] != null) ? a.distNotes[k] : DIST_NOTES[k])}</textarea>
      </div>`;
    return `
    ${daySeg(a, '', true, 'dist')}
    ${distDayPick(a)}
    ${menuStageNote(a) ? `<div class="ms-note-row">${menuStageNote(a)}</div>` : ''}
    ${t.ok ? `<div class="dm-sticky" role="group" aria-label="Calorías y macros del día · ${esc(dt.name)}">${targetTiles(t, t.peso, ex, 'Ejemplo')}</div>` : (reqMissing(a, dt, menuStageOf(a)) || '<div class="callout">Faltan los requerimientos de la etapa para ver las calorías y los macros del día.</div>')}
    ${t.ok ? '' : `<div class="callout small" style="margin-bottom:12px"><b>Día de ejemplo:</b> ${fmt(ex.kcal)} kcal · P ${fmt(ex.p)} g · C ${fmt(ex.c)} g · G ${fmt(ex.g)} g</div>`}
    <div class="dm-head">
      <div><h3>Distribución de comidas diarias · ${esc(dt.name)}</h3><div class="sub">${n} ${n === 1 ? 'tiempo de comida' : 'tiempos de comida'} · son los mismos del Menú diario: lo que cambies aquí (nombre, hora, orden) cambia también allá. En cada uno puedes traer la comida del menú que quieras mostrar como ejemplo del día.</div></div>
      <span class="spacer"></span>
      <button class="btn primary sm" data-action="addMeal">${ic('plus', 14)} Agregar comida</button>
    </div>
    <div class="dm-list">${items || '<div class="card card-pad muted center">Este día aún no tiene comidas. Pulsa «Agregar comida».</div>'}</div>
    <div class="grid g2 mt16">
      ${note('org', 'Cómo organizarte', '')}
      ${note('tip', 'Tip', 'info')}
    </div>`;
  }

  // ---------------- Menú diario ----------------
  // ---------------- Calendario de alimentación (Menú diario) ----------------
  // Qué tipo de día de la minuta toca cada fecha. a.calendar = { 'aaaa-mm-dd': id del tipo de día }.
  const calOf = (a) => { if (!isPlain(a.calendar)) a.calendar = {}; return a.calendar; };
  const calType = (a, d) => { const id = a && a.calendar && a.calendar[d]; return id ? (a.dayTypes || []).find((x) => x.id === id) || null : null; };
  // Tipo de día que da la etapa de esa fecha (sus días de entrenamiento → Entrenamiento; el resto → Descanso). null si la etapa no los define.
  function stageDayType(a, d) {
    const s = stageOfDay(a, d); if (!s || !(s.diasEntreno || []).length) return null;
    const { train, rest } = trainRest(a);
    return s.diasEntreno.includes(dow(d)) ? train : rest;
  }
  // Tipo de día planificado: lo marcado a mano en el calendario (excepción) o, si no, lo que da la etapa.
  const planType = (a, d) => calType(a, d) || stageDayType(a, d);
  // Todos los días con tipo planificado, ordenados: [[fecha, tipo de día], …].
  function planDays(a) {
    const set = new Set(Object.keys(a.calendar || {}).filter((d) => calType(a, d)));
    stagesOf(a).forEach((s) => { if (stageDated(s) && (s.diasEntreno || []).length) for (let d = s.inicio; d <= s.fin; d = addDays(d, 1)) set.add(d); });
    return [...set].sort().map((d) => [d, planType(a, d)]).filter(([, dt]) => dt);
  }
  const dtInitial = (dt) => (String((dt && dt.name) || '?').trim()[0] || '?').toUpperCase();
  // Tipo de día de entrenamiento y de descanso (por nombre; si no, el 1.º y el 2.º).
  function trainRest(a) {
    const dts = a.dayTypes || [];
    const train = dts.find((x) => /entren/i.test(x.name || '')) || dts[0];
    const rest = dts.find((x) => /descans/i.test(x.name || '')) || dts.find((x) => x !== train) || train;
    return { train, rest };
  }
  let fcFolded = lsGet('prepcoach-calfold') === '1';
  // Mes visible del calendario ('aaaa-mm'): siempre parte en el mes actual; las flechas solo cambian la vista.
  const fcMonth = () => T.fcMonth || todayISO().slice(0, 7);
  const fcShift = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1, 12); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const fcBrushOf = (a) => (T.fcBrush === 'clear' ? 'clear' : a.dayTypes.some((x) => x.id === T.fcBrush) ? T.fcBrush : a.dayTypes[0].id);
  function fcDayBtn(a, iso, today) {
    const man = calType(a, iso), dt = man || stageDayType(a, iso), dn = +iso.slice(8), isToday = iso === today;
    const lab = `${DAYS[parseISO(iso).getDay()]} ${fmtDate(iso)}${isToday ? ' (hoy)' : ''}${dt ? ` · ${dt.name}${man ? ' (marcado a mano)' : ' (según la etapa)'}` : ' · sin asignar'}`;
    return `<button type="button" class="fc-day${dt ? (man ? ' on' : ' on auto') : ''}${isToday ? ' today' : ''}" data-fc="${iso}"${dt ? ` style="--dc:${esc(dcol(dt.color) || 'var(--accent)')}"` : ''} title="${esc(lab)}" aria-label="${esc(lab)}">`
      + `<span class="n">${dn}</span>${isToday ? '<em>Hoy</em>' : ''}${dt ? `<span class="t">${esc(dt.name)}</span><span class="i">${esc(dtInitial(dt))}</span>` : ''}</button>`;
  }
  function feedCalendar(a) {
    const ym = fcMonth(), [y, m] = ym.split('-').map(Number), cal = calOf(a), today = todayISO(), brush = fcBrushOf(a);
    const lead = (new Date(y, m - 1, 1, 12).getDay() + 6) % 7, nd = new Date(y, m, 0).getDate();
    const counts = {}; let manual = 0;
    for (let d = 1; d <= nd; d++) { const iso = `${ym}-${pad(d)}`, dt = planType(a, iso); if (dt) counts[dt.id] = (counts[dt.id] || 0) + 1; if (calType(a, iso)) manual++; }
    const total = Object.values(counts).reduce((x, n) => x + n, 0), mName = `${CAL_M[m - 1]} ${y}`;
    const bBtn = (id, label, sw, n) => `<button type="button" class="fc-brush${brush === id ? ' on' : ''}" data-action="fcBrush" data-id="${esc(id)}" aria-pressed="${brush === id}">${sw}${esc(label)}${n != null ? `<small>${n}</small>` : ''}</button>`;
    const brushes = a.dayTypes.map((dt) => bBtn(dt.id, dt.name, `<span class="sw" style="--dc:${esc(dcol(dt.color) || 'var(--accent)')}">${esc(dtInitial(dt))}</span>`, counts[dt.id] || 0)).join('')
      + bBtn('clear', 'Quitar', '<span class="sw clear"></span>')
      + (a.dayTypes.length < 3 ? `<button type="button" class="fc-brush add" data-action="addDayType">${ic('plus', 13)} Tercer tipo de día</button>` : '');
    let cells = '<span class="fc-blank"></span>'.repeat(lead);
    for (let d = 1; d <= nd; d++) cells += fcDayBtn(a, `${ym}-${pad(d)}`, today);
    const isNow = ym === today.slice(0, 7);
    return `<section class="card fc-card no-print" id="feed-cal" aria-label="Calendario de alimentación">
      <div class="card-head">${chIc('cal')}<h3>Calendario de alimentación</h3><span class="sub">${total ? `${total} ${total === 1 ? 'día' : 'días'} con tipo en ${CAL_M[m - 1].toLowerCase()}${manual ? ` · ${manual} a mano` : ''}` : 'Asigna a cada día su tipo de alimentación'}</span><span class="spacer"></span>
        <button type="button" class="btn sm ghost" data-action="fcFold" aria-expanded="${!fcFolded}">${ic(fcFolded ? 'arrowDown' : 'arrowUp', 14)} ${fcFolded ? 'Mostrar' : 'Ocultar'}</button></div>
      ${fcFolded ? '' : `<div class="card-body">
        <div class="fc-tools"><div class="fc-brushes" role="group" aria-label="Tipo de día a aplicar">${brushes}</div>
          <div class="fc-quick"><button type="button" class="btn sm ghost danger" data-action="fcClear" ${manual ? '' : 'disabled'} title="Quita lo marcado a mano este mes: los días vuelven a lo que definen las etapas">Quitar marcas de ${CAL_M[m - 1].toLowerCase()}</button></div></div>
        <div class="fc-nav mt16">
          <button type="button" class="btn sm icon" data-action="fcMonth" data-d="-1" aria-label="Mes anterior" title="Mes anterior">${ic('chevL', 16)}</button>
          <div class="fc-title" aria-live="polite">${mName}</div>
          <button type="button" class="btn sm icon" data-action="fcMonth" data-d="1" aria-label="Mes siguiente" title="Mes siguiente">${ic('chevR', 16)}</button>
          ${isNow ? '' : '<button type="button" class="btn xs ghost" data-action="fcToday">Volver al mes actual</button>'}
        </div>
        <div class="fc-grid mt8">${DOW_N.map((l) => `<span class="fc-dow" title="${l}">${l.slice(0, 3)}</span>`).join('')}${cells}</div>
        <div class="hint mt12">Los días con <b>borde punteado</b> vienen de los días de entrenamiento de cada etapa (Plan › Planificación) y cambian solos si cambias la etapa. Para una excepción, elige un tipo de día y toca el día (o arrastra sobre varios): queda fijo, con borde continuo. Tocar un día fijo con su mismo tipo, o usar «Quitar», lo devuelve a lo que diga la etapa. El calendario sale en el documento que se descarga y define las comidas de «Hambre» en el registro diario.</div>
      </div>`}
    </section>`;
  }
  function viewMenu() {
    if (A().ui.menuView === 'porciones' && PGX()) return `${daySeg(A(), '', true)}${viewPortions(A())}`;
    if (A().ui.menuView === 'recetas') return `${daySeg(A(), '', true)}${viewRecetario(A())}`;
    if (A().ui.menuView === 'resumen') return `${daySeg(A(), '', true)}${viewMenuSummary(A())}`;
    if (A().ui.menuView === 'intercambio') return `${daySeg(A(), '', true)}${viewExchange(A())}`;
    if (A().ui.menuView === 'compras') return `${daySeg(A(), '', true)}${viewShop(A())}`;
    if (A().ui.menuView === 'fibra') return `${daySeg(A(), '', true)}${viewFiber(A())}`;
    const a = A(), dt = activeDay(a), di = a.dayTypes.indexOf(dt), ms = menuStageOf(a), t = menuTargets(a, dt), tot = dayTotals(dt);
    // Etapa de las metas: se elige aquí (a.ui.menuStage); por defecto, la vigente.
    const cur = currentStage(a), opts = stagesOf(a).map((s, i) => ({ s, i })).filter((x) => stageFull(x.s));
    const stLab = (x) => `E${x.i + 1} · ${x.s.tipo}${stageDated(x.s) ? ` · ${fmtDate(x.s.inicio, true)} – ${fmtDate(x.s.fin, true)}` : ''} (${stageDated(x.s) ? STAGE_ST[stageState(x.s)] : 'sin fechas'})${stageHasReqs(a, x.s) ? '' : ' · sin requerimientos'}`;
    const stagePick = opts.length ? `<div class="ds-stage"><label class="small muted" for="ms-sel">Metas de la etapa</label>
        <select class="select ds-stage-sel no-print" id="ms-sel" data-bind="ui.menuStage">${opts.map((x) => `<option value="${esc(x.s.id)}" ${ms && ms.s === x.s ? 'selected' : ''}>${esc(stLab(x))}</option>`).join('')}</select>
        <span class="print-only small">${ms ? esc(stLab(ms)) : ''}</span>
        ${ms && cur && ms.s !== cur.s ? `<span class="pill warn ds-stage-note" title="Las metas del menú son las de E${ms.i + 1}. La etapa vigente según las fechas es E${cur.i + 1} «${esc(cur.s.tipo)}».">No es la vigente (E${cur.i + 1})</span>` : ''}</div>` : '';
    const SHORT = { Kcal: 'Kcal', 'Proteínas': 'P', Carbohidratos: 'C', Grasas: 'G', 'Lípidos': 'L' };
    const sumItem = (l, v, tv, u, cls) => { const p = adq(v, tv); return `<div class="sum-item"><div class="si-top"><span class="si-l"><span class="si-full">${l}</span><span class="si-short">${SHORT[l] || l}</span></span><span class="adq ${adqCls(p)}">${p != null ? fmt(p) + '%' : ''}</span></div>
      <div class="si-v"><span class="${cls}">${fmt(v)}</span> <small>/ ${fmt(tv)} ${u}</small></div>${adqBar(p, `var(${cls === 'kc' ? '--c-kcal' : cls === 'kp' ? '--c-p' : cls === 'kcarb' ? '--c-c' : '--c-g'})`)}</div>`; };
    return `${feedCalendar(a)}
    ${daySeg(a, `${dt.meals.length && dt.meals.every((m) => collapsed.has(m.id))
      ? `<button class="btn sm ghost" data-action="expandAll">${ic('arrowDown', 14)} Expandir todas</button>`
      : `<button class="btn sm ghost" data-action="collapseAll">${ic('arrowUp', 14)} Contraer todas</button>`}`, true)}
    ${reqMissing(a, dt, ms)}
    <div class="menu-sticky">
    <section class="card day-summary" aria-label="Total diario">
      <div class="row ds-head"><div class="ds-title"><b>${esc(dt.name)} · total del día</b><span class="muted small ds-sub">Suma de las opciones principales (★) frente a los requerimientos de la etapa elegida · adecuación</span></div>${stagePick}</div>
      <div class="sum-grid">
        ${sumItem('Kcal', tot.kcal, t.kcal, 'kcal', 'kc')}${MKS().map(([k, c, , l]) => sumItem(l, tot[k], t[k], 'g', c)).join('')}
      </div>
    </section>
    ${clip ? `<div class="clip-bar no-print" role="status">${ic('paste', 16)}<div><b>Copiado:</b> ${clip.kind === 'opt' ? 'opción' : 'alimento'} «${esc(clip.label)}» <span class="muted">· de ${esc(clip.from)}</span><div class="small muted">Usa <b>Pegar</b> en la comida donde lo quieras (también en otros tipos de día). Se pega una sola vez.</div></div><span class="spacer"></span><button class="btn xs ghost" data-action="clearClip">${ic('x', 13)} Cancelar</button></div>` : ''}
    </div>
    <div class="meals">${dt.meals.map((m, i) => mealCard(a, dt, di, m, i, t)).join('')}</div>
    <div class="row mt16 no-print"><button class="btn" data-action="addMeal">${ic('plus', 14)} Agregar comida</button></div>
    <section class="card mt16">
      <div class="card-head">${chIc('edit')}<h3>Notas generales del día</h3><span class="sub">Hidratación, reemplazos, indicaciones de la etapa…</span></div>
      <div class="card-body">${TA(`dayTypes.${di}.notes`, { rows: 4, ph: 'Ej.: 2 vasos de agua antes de cada comida. Puedes acompañar con café o té sin azúcar…' })}</div>
    </section>`;
  }

  // Diferencia frente a la opción (o fuente) ★: menos → verde, igual → azul, más → rojo. «Igual» tiene un margen:
  // ±10 kcal (d = 0) o ±1 g en los macros (d = 1).
  const DIFF_TOL = { kcal: 10, g: 1 };
  function diffTag(x, d = 0, suf = '') {
    const r = Math.round(x * Math.pow(10, d)) / Math.pow(10, d), tol = d ? DIFF_TOL.g : DIFF_TOL.kcal, k = Math.abs(r) <= tol ? 'same' : r < 0 ? 'less' : 'more';
    return `<span class="eq-d ${k}" title="${k === 'less' ? 'Menos que la ★' : k === 'more' ? 'Más que la ★' : `Igual que la ★ (margen ±${tol} ${d ? 'g' : 'kcal'})`}">${r > 0 ? '+' : r < 0 ? '−' : '±'}${fmt(Math.abs(r), d)}${suf}</span>`;
  }
  // Editor de una opción por pasos: una columna por lista con sus fuentes. Cada fuente muestra su aporte y su adecuación: lo que
  // cubre de la meta del día (etapa elegida) en el macro de su lista y, frente a la fuente ★ de la lista, la diferencia.
  function stepsEditor(o, op, t, tot) {
    const pg = PGX(), MAC = { c: ['C', 'g', 'de carbohidratos', 1], p: ['P', 'g', 'de proteínas', 1], g: [pg ? 'L' : 'G', 'g', pg ? 'de lípidos' : 'de grasas', 1], kcal: ['Kcal', 'kcal', '', 0] };
    const cols = o.steps.map((st, si) => {
      const sp = `${op}.steps.${si}`, items = stepItems(st), mk = MAC[st.macro] ? st.macro : 'kcal', [, mu, mn, md] = MAC[mk];
      const selI = stepSelIdx(st), ref = items[selI] ? linesTotals(items[selI].foods) : null, goal = t && t.ok ? t[mk] : null;
      const srcs = items.map((it, k) => {
        const ip = `${sp}.items.${k}`, x = linesTotals(it.foods), on = k === selI, v = x[mk];
        const lines = (it.foods || []).map((l, li) => {
          const y = lineCalc(l), lp = `${ip}.foods.${li}`, fName = y.f ? y.f.name : (l.foodName || '');
          const food = `<input class="cell sp-food ${!y.f && fName ? 'invalid' : ''}" data-food="${lp}" value="${esc(fName)}" placeholder="Buscar alimento…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="food-dd" aria-label="Alimento">`;
          const del = `<button class="btn xs ghost icon danger no-print" data-action="delLine" data-p="${ip}" data-i="${li}" title="Quitar alimento" aria-label="Quitar alimento">${ic('x', 12)}</button>`;
          if (pg) { const c = pgCells(l, lp, fName);
            return `<div class="sp-line pgf-sp">${food}${c.old}
            <div class="sp-line2"><span class="sp-n pgf-n">${c.gram}</span><span class="pgf-med">${c.med}</span><span class="sp-n pgf-por">${c.por}</span>
              ${(it.foods || []).length > 1 ? `<span class="sp-mv no-print">${lineMove(ip, li, it.foods.length, fName)}</span>` : ''}${del}</div></div>`; }
          return `<div class="sp-line">
            ${food}
            <div class="sp-line2">
              <label class="qty-field sp-qty">${ic('edit', 12)}${I(`${lp}.cantidad`, { cls: 'qty-input', ph: 'Cantidad (ej.: 150 g)', attrs: 'aria-label="Cantidad indicada para el atleta"' })}</label>
              <span class="sp-n" title="Porciones de intercambio${y.f && y.f.porcion ? ` (1 porción = ${esc(y.f.porcion)})` : ''}">${I(`${lp}.porciones`, { cls: 'cell', num: true, live: true, ph: '0', attrs: 'aria-label="Porciones"' })}<small>porc.</small></span>
              ${y.f && y.f.gpp ? `<span class="sp-n"><input class="cell num" inputmode="decimal" data-grams="${lp}" data-gpp="${y.f.gpp}" value="${y.gramos != null ? r1(y.gramos) : ''}" placeholder="g" aria-label="Gramos"><small>g</small></span>` : ''}
              ${(it.foods || []).length > 1 ? `<span class="sp-mv no-print">${lineMove(ip, li, it.foods.length, fName)}</span>` : ''}
              <button class="btn xs ghost icon danger no-print" data-action="delLine" data-p="${ip}" data-i="${li}" title="Quitar alimento" aria-label="Quitar alimento">${ic('x', 12)}</button>
            </div></div>`;
        }).join('');
        const d = !on && ref ? v - ref[mk] : null;
        return `<div class="sp-src${on ? ' on' : ''}">
          <div class="sp-src-head">
            <button type="button" class="sp-star" data-action="stepPick" data-p="${sp}" data-k="${k}" aria-pressed="${on}" title="${on ? 'Fuente de referencia: es la que suma al aporte de la comida' : 'Usar esta fuente como referencia en el aporte de la comida'}">${on ? '★' : '☆'}</button>
            <span class="sp-src-n">Fuente ${k + 1}</span><span class="spacer"></span>
            ${clip && clip.kind === 'food' ? `<button type="button" class="btn xs ghost icon no-print" data-action="pasteLine" data-p="${ip}" title="Pegar aquí: ${esc(clip.label)}" aria-label="Pegar alimento">${ic('paste', 12)}</button>` : ''}
            <button type="button" class="btn xs ghost icon danger no-print" data-action="delStepItem" data-p="${sp}" data-k="${k}" title="Quitar esta fuente" aria-label="Quitar fuente ${k + 1}">${ic('trash', 12)}</button>
          </div>
          ${lines || '<div class="muted small">Sin alimentos.</div>'}
          <button type="button" class="btn xs ghost sp-addline no-print" data-action="addLine" data-p="${ip}">${ic('plus', 12)} Alimento</button>
          <div class="sp-tot"><span class="kc">${fmt(x.kcal)} kcal</span> · ${macTxt(x)}</div>
          <div class="sp-adq"><b>${fmt(v, md)} ${mu}${mn ? ' ' + mn : ''}</b>${goal ? ` · <b class="${on ? 'kc' : ''}">${fmt((v / goal) * 100)} %</b> del día` : ''}${d != null ? ` ${diffTag(d, md, ' vs. ★')}` : ''}</div>
        </div>`;
      }).join('');
      return `<div class="sp-col">
        <div class="sp-head"><input class="sp-name" data-bind="${sp}.name" data-live value="${esc(st.name || '')}" placeholder="Nombre de la lista" aria-label="Nombre de la lista ${si + 1}">
          <button type="button" class="btn xs ghost icon danger no-print" data-action="delStep" data-p="${op}" data-i="${si}" title="Quitar esta lista" aria-label="Quitar la lista ${esc(st.name || '')}">${ic('trash', 13)}</button></div>
        <div class="sp-cmp"><span class="small muted">Comparar por</span>${SEL(`${sp}.macro`, pg ? STEP_MACROS.map(([k, l]) => [k, k === 'g' ? 'Lípidos' : l]) : STEP_MACROS, { cls: 'select sp-macro', attrs: 'aria-label="Macro con que se comparan las fuentes de la lista"' })}</div>
        ${srcs || '<div class="muted small">Sin fuentes.</div>'}
        <button type="button" class="btn sm sp-add no-print" data-action="addStepItem" data-p="${sp}">${ic('plus', 13)} Fuente</button>
      </div>`;
    }).join('');
    return `<div class="sp-wrap">
      <div class="small muted sp-intro">Por pasos: en cada lista ${pg ? 'la persona' : 'el atleta'} elige <b>una</b> fuente. La fuente marcada con <b>★</b> en cada lista es la de referencia: la suma de las ★ es el aporte de esta opción en el total del día. El % de cada fuente es lo que cubre de la meta del día (etapa elegida arriba) en el macro de su lista.</div>
      <div class="sp-grid">${cols || '<div class="muted">Sin listas. Agrega la primera.</div>'}</div>
      <div class="row sp-foot"><button type="button" class="btn sm no-print" data-action="addStep" data-p="${op}">${ic('plus', 13)} Lista</button><span class="spacer"></span>
        <span class="sp-sum">Aporte de las fuentes ★: <b class="kc">${fmt(tot.kcal)} kcal</b> · ${macTxt(tot, 1, ' g')}</span></div>
    </div>`;
  }
  // Subir y bajar un alimento dentro de su opción (o de su fuente, en una opción por pasos): cambia el orden en el menú,
  // la minuta, la distribución y el portal del cliente.
  const lineMove = (p, li, n, name) => {
    const nm = esc(String(name || '').trim() || `alimento ${li + 1}`);
    return `<span class="mv-pair"><button type="button" class="btn xs ghost icon mv-btn" data-action="moveLine" data-p="${p}" data-i="${li}" data-d="-1" ${li === 0 ? 'disabled' : ''} title="Subir" aria-label="Subir ${nm}">${ic('arrowUp', 12)}</button><button type="button" class="btn xs ghost icon mv-btn" data-action="moveLine" data-p="${p}" data-i="${li}" data-d="1" ${li === n - 1 ? 'disabled' : ''} title="Bajar" aria-label="Bajar ${nm}">${ic('arrowDown', 12)}</button></span>`;
  };
  // Flechas para mover la opción visible dentro de su comida (izquierda / derecha): se intercambia con la vecina y las dos
  // cambian de número (1.2 ⇄ 1.1). n = número de la comida, k = índice de la opción, len = cantidad de opciones.
  const optMove = (mi, n, k, len) => `<span class="mv-pair opt-mv no-print" role="group" aria-label="Mover la opción ${n}.${k + 1}"><span class="opt-mv-l" aria-hidden="true">Mover</span>`
    + `<button type="button" class="btn xs ghost icon" data-action="moveOpt" data-m="${mi}" data-k="${k}" data-d="-1" ${k === 0 ? 'disabled' : ''} title="${k ? `Mover a la izquierda: pasa a ser la opción ${n}.${k}` : 'Ya es la primera opción'}" aria-label="Mover la opción ${n}.${k + 1} a la izquierda">${ic('chevL', 14)}</button>`
    + `<button type="button" class="btn xs ghost icon" data-action="moveOpt" data-m="${mi}" data-k="${k}" data-d="1" ${k === len - 1 ? 'disabled' : ''} title="${k < len - 1 ? `Mover a la derecha: pasa a ser la opción ${n}.${k + 2}` : 'Ya es la última opción'}" aria-label="Mover la opción ${n}.${k + 1} a la derecha">${ic('chevR', 14)}</button></span>`;
  // Tabla de alimentos de una opción (Menú diario y editor del recetario): una fila por alimento con buscador, cantidad,
  // porciones, gramos, aporte, flechas para ordenar, copiar y quitar; al pie, el aporte total. extraFoot: fila extra del pie
  // (diferencia con la ★ en el Menú diario); extraBtns: botones junto a «Agregar alimento».
  // Celdas de una línea de Población general: gramos (o ml), medida casera y porciones con la ficha de su grupo. Cambiar
  // cualquiera de los tres cambia los otros dos en la misma proporción. Sin alimento de la base, la cantidad escrita.
  function pgCells(l, lp, fName) {
    const x = pgLine(l), f = x.f, nm = esc(fName || 'el alimento'), c = String(l.cantidad || '').trim();
    const one = x.k != null && Math.abs(x.k - 1) < 1e-9, base = f ? [f.porcion, f.gpp ? `${fG(f.gpp)} ${x.u}` : ''].filter(Boolean).join(' · ') : '';
    const gram = !f ? '' : f.gpp ? `<input class="cell num" inputmode="decimal" data-grams="${lp}" data-gpp="${f.gpp}" value="${x.gr != null ? r1(x.gr) : ''}" placeholder="0" aria-label="${x.u === 'ml' ? 'Mililitros' : 'Gramos'} de ${nm}" title="Al cambiar la cantidad, la medida casera y las porciones cambian en la misma proporción"><span class="u">${x.u}</span>`
      : '<span class="pgf-na muted" title="Este alimento no tiene porción en gramos: va por su medida casera">—</span>';
    const med = !f ? `<label class="qty-field">${ic('edit', 13)}${I(`${lp}.cantidad`, { cls: 'qty-input', ph: 'Cantidad…', attrs: `aria-label="Cantidad de ${nm}"` })}</label>`
      : f.porcion ? `<input class="cell pgf-med-in" data-med="${lp}" data-base="${esc(f.porcion)}" value="${esc(x.med)}" placeholder="${esc(f.porcion)}" autocomplete="off" aria-label="Medida casera de ${nm}" title="Escribe la medida (ej.: ¾ taza o 1,5): los gramos y las porciones cambian en la misma proporción">${x.k && !one ? `<small>1 porción = ${esc(base)}</small>` : ''}`
      : '<span class="pgf-na muted small">Sin medida casera</span>';
    const por = `${I(`${lp}.porciones`, { cls: 'cell', num: true, live: true, ph: '0', attrs: `aria-label="Porciones de ${nm}" title="Porciones de intercambio${f && base ? ` (1 porción = ${esc(base)})` : ''}"` })}${f ? gChip(f.grp) : ''}`;
    const old = f && c ? `<div class="pgf-old small muted">Indicación escrita: ${esc(c)} <button type="button" class="btn xs ghost no-print" data-action="clearQty" data-p="${lp}" title="Quitar esta indicación (la medida casera ya sale del alimento)">${ic('x', 12)} Quitar</button></div>` : '';
    return { gram, med, por, old };
  }
  // Población general: alimento, cantidad en gramos, medida casera y porciones con su grupo; al pie, kcal · P · L · C.
  function pgFoodsTable(op, o, tot, extraFoot = '', extraBtns = '', after = '') {
    const lines = o.foods.map((l, li) => {
      const x = lineCalc(l), lp = `${op}.foods.${li}`, fName = x.f ? x.f.name : (l.foodName || ''), c = pgCells(l, lp, fName);
      return `<tr>
        <td class="c-mv no-print">${lineMove(op, li, o.foods.length, fName)}</td>
        <td class="pad0 c-food"><input class="cell ${!x.f && fName ? 'invalid' : ''}" data-food="${lp}" value="${esc(fName)}" placeholder="Buscar alimento…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="food-dd">${c.old}</td>
        <td class="pad0 pgf-n">${c.gram}</td><td class="pad0 pgf-med">${c.med}</td><td class="pad0 pgf-por">${c.por}</td>
        <td class="nowrap no-print" style="width:64px"><button class="btn xs ghost icon ${clip && clip.kind === 'food' && clip.data === l ? 'copied' : ''}" data-action="copyLine" data-p="${op}" data-i="${li}" title="Copiar este alimento para pegarlo en otra comida">${ic('copy', 13)}</button><button class="btn xs ghost icon danger" data-action="delLine" data-p="${op}" data-i="${li}" title="Quitar">${ic('x', 13)}</button></td></tr>`;
    }).join('');
    return `<div class="table-wrap pgf-wrap">
          <table class="t foods-table pgf-t">
            <thead><tr><th class="c-mv no-print"><span class="sr-only">Orden</span></th><th>Alimento</th><th class="num">Cantidad</th><th>Medida casera</th><th>Porciones</th><th class="no-print"><span class="sr-only">Acciones</span></th></tr></thead>
            <tbody>${lines || `<tr><td colspan="6" class="muted center" style="padding:18px">Sin alimentos. Agrega el primero.</td></tr>`}</tbody>
            <tfoot>
              <tr class="pgf-tot"><td class="c-mv no-print"></td><td colspan="4"><div class="pgf-sum"><span class="muted">Aporte de la opción</span><b class="kc">${fmt(tot.kcal)} kcal</b>${macTxt(tot, 1, ' g')}</div></td><td class="no-print"></td></tr>
              ${extraFoot}
            </tfoot>
          </table>${after}
        </div>
        <div class="no-print row-btns"><button class="btn sm" data-action="addLine" data-p="${op}">${ic('plus', 14)} Agregar alimento</button>${extraBtns}</div>`;
  }
  // ¿La opción cumple las porciones que el Plan de alimentación le da a su comida (m.por)? Por grupo: lo que suma la opción
  // (sus alimentos, o por pasos la fuente ★ de cada lista) frente al plan, con un margen de ±0,25 porción.
  const PP_TOL = 0.25;
  function pgPlanRow(m, o) {
    const nm = esc(String(m.name || '').trim() || 'esta comida'), gs = ppGroups(), plan = {};
    gs.forEach((g) => { const v = ppN(m, g.id); if (v) plan[g.id] = v; });
    const head = `<span class="pgf-plan-l">Porciones frente al Plan de alimentación (${nm}):</span>`;
    if (!Object.keys(plan).length) return `<div class="pgf-plan no-print">${head}<span class="muted">esta comida aún no tiene porciones en el Plan de alimentación.</span><button type="button" class="btn xs ghost" data-action="menuView" data-v="porciones">${ic('layers', 13)} Ir al Plan de alimentación</button></div>`;
    const ls = optLines(o), has = pgPorOf(ls), noGrp = ls.filter((l) => { const f = foodById(l.foodId); return f && !f.grp; }).length;
    const r2 = (v) => Math.round(v * 100) / 100; let ok = true;
    const chips = gs.filter((g) => plan[g.id] || has[g.id]).map((g) => {
      const p = plan[g.id] || 0, h = r2(has[g.id] || 0), d = r2(h - p); let st = 'warn', txt;
      if (!p) txt = `${fPor(h)} · no está en el plan`;
      else if (Math.abs(d) <= PP_TOL) { st = 'ok'; txt = `${fPor(h) || '0'} de ${fPor(p)} ✓`; }
      else if (d > 0) txt = `${fPor(h)} de ${fPor(p)} · sobra ${fPor(d)}`;
      else txt = `${fPor(h) || '0'} de ${fPor(p)} · falta ${fPor(-d)}`;
      if (st !== 'ok') ok = false;
      return `<span class="pp-st ${st}">${gChip(g.id, null, 'xs')} ${txt}</span>`;
    }).join('');
    return `<div class="pgf-plan no-print">${head}<span class="pill ${ok ? 'ok' : 'warn'}" title="${ok ? 'Cada grupo calza con el plan (±0,25 porción)' : 'Algún grupo no calza con el plan (±0,25 porción)'}">${ok ? 'Cumple' : 'No cumple'}</span>${chips}${noGrp ? `<span class="muted small">${noGrp} ${noGrp === 1 ? 'alimento' : 'alimentos'} sin grupo (no ${noGrp === 1 ? 'cuenta' : 'cuentan'})</span>` : ''}</div>`;
  }
  function foodsTable(op, o, tot, extraFoot = '', extraBtns = '', after = '') {
    if (PGX()) return pgFoodsTable(op, o, tot, extraFoot, extraBtns, after);
    const lines = o.foods.map((l, li) => {
      const x = lineCalc(l), lp = `${op}.foods.${li}`, fName = x.f ? x.f.name : (l.foodName || '');
      return `<tr>
        <td class="c-mv no-print">${lineMove(op, li, o.foods.length, fName)}</td>
        <td class="pad0 c-food"><input class="cell ${!x.f && fName ? 'invalid' : ''}" data-food="${lp}" value="${esc(fName)}" placeholder="Buscar alimento…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="food-dd"></td>
        <td class="porc">${x.f ? esc(x.f.porcion || (x.f.gpp ? x.f.gpp + ' ' + gU(x.f) : '')) : ''}</td>
        <td class="c-qty"><label class="qty-field">${ic('edit', 13)}${I(`${lp}.cantidad`, { cls: 'qty-input', ph: 'Escribe la indicación…', attrs: `aria-label="Cantidad indicada para el atleta" title="Ej.: 1 unidad picada, 2 cdas, 1 taza cocida"` })}</label></td>
        <td class="pad0 c-n">${I(`${lp}.porciones`, { cls: 'cell', num: true, live: true, ph: '0' })}</td>
        <td class="pad0 c-n">${x.f && x.f.gpp ? `<input class="cell num" inputmode="decimal" data-grams="${lp}" data-gpp="${x.f.gpp}" value="${x.gramos != null ? r1(x.gramos) : ''}" placeholder="g">` : '<span class="muted small" style="padding:0 8px">unidad</span>'}</td>
        <td class="m kc">${fmt(x.kcal)}</td><td class="m kp">${fmt(x.p, 1)}</td><td class="m kcarb">${fmt(x.c, 1)}</td><td class="m kg">${fmt(x.g, 1)}</td>
        <td class="nowrap no-print" style="width:64px"><button class="btn xs ghost icon ${clip && clip.kind === 'food' && clip.data === l ? 'copied' : ''}" data-action="copyLine" data-p="${op}" data-i="${li}" title="Copiar este alimento para pegarlo en otra comida">${ic('copy', 13)}</button><button class="btn xs ghost icon danger" data-action="delLine" data-p="${op}" data-i="${li}" title="Quitar">${ic('x', 13)}</button></td></tr>`;
    }).join('');
    return `<div class="table-wrap">
          <table class="t foods-table">
            <thead><tr><th class="c-mv no-print"><span class="sr-only">Orden</span></th><th>Alimento</th><th>Porción de intercambio</th><th class="qty-th">${ic('edit', 12)} Cantidad indicada <span>(para el atleta)</span></th><th class="num">Porciones</th><th class="num">Gramos</th><th class="num">Kcal</th><th class="num">P (g)</th><th class="num">C (g)</th><th class="num">G (g)</th><th></th></tr></thead>
            <tbody>${lines || `<tr><td colspan="11" class="muted center" style="padding:18px">Sin alimentos. Agrega el primero.</td></tr>`}</tbody>
            <tfoot>
              <tr><td class="c-mv no-print"></td><td colspan="5"><b>Aporte total</b></td><td class="m kc">${fmt(tot.kcal)}</td><td class="m kp">${fmt(tot.p, 1)}</td><td class="m kcarb">${fmt(tot.c, 1)}</td><td class="m kg">${fmt(tot.g, 1)}</td><td></td></tr>
              ${extraFoot}
            </tfoot>
          </table>
        </div>
        <div class="no-print row-btns"><button class="btn sm" data-action="addLine" data-p="${op}">${ic('plus', 14)} Agregar alimento</button>${extraBtns}</div>`;
  }
  function mealCard(a, dt, di, m, i, t) {
    const mi = `dayTypes.${di}.meals.${i}`;
    const oi = clamp(m.active || 0, 0, m.options.length - 1), o = m.options[oi], op = `${mi}.options.${oi}`;
    const tot = optTotals(o);
    const col = collapsed.has(m.id), main = optTotals(m.options[m.sel] || m.options[0]);
    // Equivalencia con la opción principal (★): visible al crear o editar otra opción de la misma comida.
    const selN = `${i + 1}.${(m.sel || 0) + 1}`, cmp = oi !== m.sel;
    const dv = (v, ref, d = 0) => diffTag(v - ref, d), MK = MKS(), pg = PGX();
    const eqBox = cmp ? `<div class="eq-box">
        <div class="eq-head">${ic('star', 15)}<b>Equivalencia con ★ Opción ${selN}</b><span class="muted small">la opción que cuenta en el total del día</span></div>
        <div class="eq-grid">
          <div class="eq-l"></div><div class="eq-c kc">Kcal</div>${MK.map(([, c, l]) => `<div class="eq-c ${c}">${l} (g)</div>`).join('')}
          <div class="eq-l">★ Opción ${selN}</div><div class="eq-c">${fmt(main.kcal)}</div>${MK.map(([k]) => `<div class="eq-c">${fmt(main[k], 1)}</div>`).join('')}
          <div class="eq-l">Esta opción (${i + 1}.${oi + 1})</div><div class="eq-c"><b>${fmt(tot.kcal)}</b></div>${MK.map(([k]) => `<div class="eq-c"><b>${fmt(tot[k], 1)}</b></div>`).join('')}
          <div class="eq-l">Diferencia</div><div class="eq-c">${dv(tot.kcal, main.kcal)}</div>${MK.map(([k]) => `<div class="eq-c">${dv(tot[k], main[k], 1)}</div>`).join('')}
        </div>
        <div class="small muted mt8 eq-legend"><span class="eq-d less">Verde</span> menos que la ★ · <span class="eq-d same">Azul</span> igual (±10 kcal · ±1 g) · <span class="eq-d more">Rojo</span> más que la ★</div>
      </div>` : '';
    // Casilla «Lista» (m.listo): marca de trabajo del coach; la comida se ve en verde solo en pantalla (no se imprime ni
    // va al plan publicado). Es un botón y no un <input>, para que tocarla no pliegue la comida (toggleMeal).
    const done = !!m.listo, mName = esc(m.name || `la comida ${i + 1}`);
    return `<section class="card meal ${col ? 'collapsed' : ''}${done ? ' is-done' : ''}" id="meal-${m.id}" data-meal-id="${m.id}">
      <div class="meal-top" data-action="toggleMeal" data-id="${m.id}">
        <button type="button" class="meal-done no-print" data-action="mealDone" data-m="${mi}" role="checkbox" aria-checked="${done}" aria-label="${mName}: lista" title="${done ? 'Lista. Toca para desmarcarla' : 'Marcar como lista'} (solo para ti: no se imprime ni la ve el cliente)">${done ? ic('check', 16) : ''}</button>
        <button type="button" class="meal-chev" aria-expanded="${!col}" aria-label="${col ? 'Mostrar' : 'Ocultar'} ${esc(m.name)}" title="${col ? 'Mostrar comida' : 'Ocultar comida'}">${ic('arrowDown', 16)}</button>
        <span class="meal-idx">${pad(i + 1)}</span>
        <div class="meal-name-edit"><input class="meal-name-in" data-bind="${mi}.name" data-live value="${esc(m.name || '')}" placeholder="Tiempo de comida (ej.: Desayuno)" aria-label="Tiempo de comida ${i + 1}" title="Tiempo de comida: se edita aquí y se actualiza en Distribución, Seguimiento y la minuta">
          <div class="meal-time meal-time-edit"><label class="mt-ic" for="mt-${m.id}" title="Hora de la comida">${ic('clock', 13)}</label><input class="meal-time-in" id="mt-${m.id}" data-bind="${mi}.time" data-live value="${esc(m.time || '')}" placeholder="Agregar hora" autocomplete="off" aria-label="Hora de ${esc(m.name || `la comida ${i + 1}`)}" title="Hora de la comida (ej.: 08:00): se edita aquí y se actualiza en Distribución y la minuta">${col ? `<span>· ${m.options.length} ${m.options.length === 1 ? 'opción' : 'opciones'}</span>` : ''}</div></div>
        <span class="spacer"></span>
        <div class="meal-target">
          ${col || m.options.length > 1 ? `<div class="meal-main"><span class="mm-l">★ Opción ${i + 1}.${(m.sel || 0) + 1}</span><span class="mm-v kc"><b>${fmt(main.kcal)}</b> kcal</span>${MK.map(([k, c, l]) => `<span class="mm-v ${c}">${l} <b>${fmt(main[k])}</b></span>`).join('')}</div>` : ''}
        </div>
        ${clip ? `<button type="button" class="btn sm paste-btn no-print" data-action="pasteClip" data-m="${mi}" title="Pegar ${clip.kind === 'opt' ? 'en la opción visible si está vacía o, si no, como opción nueva de esta comida' : 'en la opción visible de esta comida'}: ${esc(clip.label)}">${ic('paste', 14)} Pegar ${clip.kind === 'opt' ? 'opción' : 'alimento'}</button>` : ''}
        ${dt.meals.length > 1 ? `<span class="mv-pair meal-mv no-print" role="group" aria-label="Mover ${mName}">
          <button type="button" class="btn sm ghost icon" data-action="moveMeal" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} title="${i ? `Subir: pasa a ser la comida ${pad(i)}` : 'Ya es la primera comida'}" aria-label="Subir ${mName}">${ic('arrowUp', 15)}</button>
          <button type="button" class="btn sm ghost icon" data-action="moveMeal" data-i="${i}" data-d="1" ${i === dt.meals.length - 1 ? 'disabled' : ''} title="${i < dt.meals.length - 1 ? `Bajar: pasa a ser la comida ${pad(i + 2)}` : 'Ya es la última comida'}" aria-label="Bajar ${mName}">${ic('arrowDown', 15)}</button>
        </span>` : ''}
        <button type="button" class="btn sm ghost icon danger no-print" data-action="delMeal" data-i="${i}" title="Eliminar esta comida" aria-label="Eliminar ${esc(m.name)}">${ic('trash', 15)}</button>
      </div>
      <div class="meal-content" ${col ? 'hidden' : ''}>
      <div class="opt-tabs">
        ${m.options.map((x, k) => `<button class="opt-tab ${k === oi ? 'active' : ''}" data-action="viewOpt" data-m="${mi}" data-k="${k}">${k === m.sel ? '<span class="star">★</span>' : ''}Opción ${i + 1}.${k + 1}${isSteps(x) ? ' <span class="opt-steps-tag">por pasos</span>' : ''}${isCurOpt(a, m, x) ? ` <span class="opt-steps-tag opt-cur-tag" title="${CUR_LABEL}: así se marca en la minuta">actual</span>` : ''}</button>`).join('')}
        <button class="btn xs ghost" data-action="addOpt" data-m="${mi}">${ic('plus', 13)} Opción</button>
        <button class="btn xs ghost" data-action="addStepsOpt" data-m="${mi}" title="Opción armada por pasos: listas de carbohidratos, proteínas, ensaladas y frutas; el atleta elige una fuente de cada lista">${ic('plus', 13)} Por pasos</button>
        <button class="btn xs ghost" data-action="mealFromRecipe" data-m="${mi}" title="Agregar a esta comida una receta guardada en el recetario">${ic('book', 13)} Del recetario <span class="seg-n">${recipesOf().length}</span></button>
        <span class="spacer"></span>
        ${m.options.length > 1 ? optMove(mi, i + 1, oi, m.options.length) : ''}
        ${oi !== m.sel ? `<button class="btn xs" data-action="setMain" data-m="${mi}" data-k="${oi}">★ Usar en el total del día</button>` : '<span class="small muted">★ Cuenta en el total del día</span>'}
        <button class="btn xs" data-action="copyTo" data-m="${mi}" data-k="${oi}" title="Copiar esta opción o la comida completa a otro tipo de día">${ic('send', 13)} Copiar a otro día</button>
        ${(() => { const inRec = recipesOf().some((r) => r.srcOpt === o.id); return `<button class="btn xs${inRec ? ' in-rec' : ''}" data-action="saveRecipe" data-m="${mi}" data-k="${oi}" title="${inRec ? 'Esta opción ya está en el recetario: vuelve a guardarla para actualizar la receta' : 'Guardar esta opción como receta en el recetario'}">${ic(inRec ? 'check' : 'book', 13)} ${inRec ? 'En el recetario' : 'Guardar en recetario'}</button>`; })()}
        <button class="btn xs ghost ${clip && clip.kind === 'opt' && clip.srcId === o.id ? 'copied' : ''}" data-action="copyOpt" data-m="${mi}" data-k="${oi}" title="Copiar esta opción para pegarla en otra comida">${ic('copy', 13)} ${clip && clip.kind === 'opt' && clip.srcId === o.id ? 'Copiada' : 'Copiar'}</button>
        ${m.options.length > 1 ? `<button class="btn xs ghost danger" data-action="delOpt" data-m="${mi}" data-k="${oi}" data-n="${i + 1}.${oi + 1}" title="Eliminar la opción ${i + 1}.${oi + 1} de ${esc(m.name || 'esta comida')}">${ic('trash', 13)} Eliminar opción ${i + 1}.${oi + 1}</button>` : ''}
      </div>
      <div class="meal-body">
        ${(() => {
          // Casilla en todas las opciones: marcar una mueve la marca desde la que la tenía (solo hay una por comida).
          const cur = curOptOf(m), here = cur === o, other = cur && !here ? m.options.indexOf(cur) : -1;
          const txt = here || other < 0 ? `Basada en su alimentación actual: en la minuta sale como «Opción ${oi + 1} · ${CUR_SHORT}» (${CUR_LABEL.toLowerCase()})`
            : `Basada en su alimentación actual: márcala para que en la minuta salga esta como «Opción ${oi + 1} · ${CUR_SHORT}». Ahora está marcada la opción ${i + 1}.${other + 1}: al marcar esta, esa se desmarca (solo una por comida)`;
          return `<label class="chip cur-chip no-print${docActual(a) && here ? '' : ' off'}"><input type="checkbox" data-action="optActual" data-m="${mi}" data-p="${op}" ${here ? 'checked' : ''} ${docActual(a) ? '' : 'disabled'}><span class="box"></span><span>${txt}${docActual(a) ? '' : ' <span class="muted">(la marca está desactivada para este atleta en Descargar planificación)</span>'}</span></label>`;
        })()}
        ${o.image ? `<div class="img-drop img-has"><img src="${imgSrc(o.image)}" alt="Imagen de la opción"><div class="img-actions">${filePick(`${op}.image`, false, 'btn xs', `${ic('image', 13)} Cambiar`)}<button class="btn xs danger" data-action="clearImage" data-p="${op}.image">${ic('trash', 13)}</button></div></div>`
          : filePick(`${op}.image`, false, 'img-drop', `<div class="img-cta">${ic('image', 22)}<span>Agregar imagen de la preparación</span><span class="small">JPG, PNG o foto de la cámara · se optimiza automáticamente</span></div>`)}
        ${eqBox}
        ${F('Nombre de la comida', I(`${op}.title`, { ph: 'Ej.: Avena con yogur, plátano y pan con huevo', attrs: 'aria-label="Nombre de la comida"' }), oi === m.sel ? 'Es el nombre que aparece en Distribución de comidas, en la minuta y en el portal del cliente.' : '')}
        ${isSteps(o) ? stepsEditor(o, op, t, tot) + (pg ? pgPlanRow(m, o) : '') : foodsTable(op, o, tot, !cmp ? '' : pg ? `<tr class="target-row eq-row"><td class="c-mv no-print"></td><td colspan="4"><div class="pgf-sum"><span class="muted">★ Opción ${selN} (total del día) · diferencia</span><span class="kc">${fmt(main.kcal)} kcal ${dv(tot.kcal, main.kcal)}</span>${MK.map(([k, c, l]) => `<span class="${c}">${l} ${fmt(main[k], 1)} ${dv(tot[k], main[k], 1)}</span>`).join('')}</div></td><td class="no-print"></td></tr>`
          : `<tr class="target-row eq-row"><td class="c-mv no-print"></td><td colspan="5">★ Opción ${selN} (total del día) · diferencia</td>
                <td class="m">${fmt(main.kcal)} ${dv(tot.kcal, main.kcal)}</td><td class="m">${fmt(main.p, 1)} ${dv(tot.p, main.p, 1)}</td><td class="m">${fmt(main.c, 1)} ${dv(tot.c, main.c, 1)}</td><td class="m">${fmt(main.g, 1)} ${dv(tot.g, main.g, 1)}</td><td></td></tr>`, '', pg ? pgPlanRow(m, o) : '')}
        ${F('Notas', TA(`${op}.notes`, { rows: 3, ph: 'Reemplazos, preparación, indicaciones…' }))}
      </div>
      </div>
    </section>`;
  }

  // ---------------- Lista de compras (Plan › Menú diario) ----------------
  // Compra de la semana (7 días), armada sola con la opción de la alimentación actual de cada comida (curOptOf). Va por
  // tiempo de comida, sin separar por tipo de día: el Desayuno de Entrenamiento y el de Descanso son un solo grupo, y cada
  // día de la semana suma su tipo de día (weekPlan, el mismo de Requerimientos y del Resumen). Cada producto sale una sola
  // vez, en el primer tiempo de comida donde aparece, con el total de toda la semana (si también está en otros, se dice).
  // Marca, formato comercial y lugar los anota el coach: a.compras[clave] = { marca, formato, lugar } (clave = id del
  // alimento o «n_» + nombre), así que siguen ahí aunque el alimento salga y vuelva al menú.
  const normName = (x) => String(x || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const MEAL_ICONS = [[/desayuno/, 'coffee'], [/entren|entreno|gym|workout/, 'dumbbell'], [/almuerzo|comida principal/, 'utensils'],
    [/\b(once|merienda|te)\b/, 'cup'], [/cena|ultima comida|antes de dormir|noche/, 'moon'], [/colacion|snack|media manana|media tarde|refrigerio|fruta/, 'apple']];
  const mealIcon = (name) => { const n = normName(name), hit = MEAL_ICONS.find(([re]) => re.test(n)); return hit ? hit[1] : 'utensils'; };
  const shopKey = (l, f) => (f ? f.id : (slug(String(l.foodName || '')) ? 'n_' + slug(String(l.foodName)) : ''));
  function shopData(a) {
    const wp = weekPlan(a); if (!wp) return null;
    const cnt = new Map(); wp.days.forEach((dt) => cnt.set(dt.id, (cnt.get(dt.id) || 0) + 1));
    const dts = a.dayTypes.filter((dt) => cnt.get(dt.id)), mName = (m, i) => String(m.name || '').trim() || `Comida ${i + 1}`;
    // Tiempos de comida de los tipos de día de la semana en un solo orden: uno que solo está en un tipo de día queda después
    // del que lo precede en ese día.
    const groups = [];
    dts.forEach((dt) => { let prev = -1; dt.meals.forEach((m, i) => {
      const k = normName(mName(m, i)); let j = groups.findIndex((g) => g.k === k);
      if (j < 0) { j = prev + 1; groups.splice(j, 0, { k, name: mName(m, i), icon: mealIcon(mName(m, i)), dts: [], items: [] }); }
      prev = Math.max(prev, j); if (!groups[j].dts.includes(dt)) groups[j].dts.push(dt); // un nombre repetido (2 colaciones) no hace retroceder el orden
    }); });
    const items = new Map(), missing = [], empty = [];
    groups.forEach((g) => dts.forEach((dt) => dt.meals.forEach((m, i) => {
      if (normName(mName(m, i)) !== g.k) return;
      const o = curOptOf(m), n = cnt.get(dt.id);
      if (!o) { missing.push(`${g.name} (${dt.name})`); return; }
      const ls = optLines(o).filter(lineHas); if (!ls.length) { empty.push(`${g.name} (${dt.name})`); return; }
      ls.forEach((l) => {
        const x = lineCalc(l), key = shopKey(l, x.f); if (!key) return;
        let it = items.get(key);
        if (!it) { it = { key, name: x.f ? x.f.name : String(l.foodName).trim(), f: x.f, groups: [], grams: 0, por: 0, noQty: false, by: new Map() }; items.set(key, it); g.items.push(it); }
        if (!it.groups.includes(g)) it.groups.push(g);
        const por = num(l.porciones) ?? 0; if (!por) it.noQty = true;
        it.grams += (x.gramos || 0) * n; it.por += por * n;
        const b = it.by.get(dt.id) || { dt, n, grams: 0, por: 0 }; b.grams += x.gramos || 0; b.por += por; it.by.set(dt.id, b);
      });
    })));
    const c = (k) => { const v = a.compras && a.compras[k]; return v || {}; };
    // Quitados de la lista por el coach (a.compras[clave].fuera): siguen en el Menú diario, pero no se compran ni se imprimen.
    const out = (it) => c(it.key).fuera === true, all = [...items.values()], list = all.filter((it) => !out(it)), removed = all.filter(out);
    groups.forEach((g) => { g.items = g.items.filter((it) => !out(it)); });
    const full = (it) => { const v = c(it.key); return ['marca', 'formato', 'lugar'].every((f) => String(v[f] || '').trim()); };
    return { wp, cnt, dts, groups: groups.filter((g) => g.items.length), list, removed, missing, empty, full, c };
  }
  // Total semanal: gramos (y kg) si el alimento tiene gramos por porción en la base; si no, porciones; sin alimento de la
  // base, sin dato.
  function shopQty(it, raw = false) {
    if (it.f && it.f.gpp) return { main: it.grams ? `${fmt(Math.round(it.grams))} ${gU(it.f)}` : '—', sub: it.grams >= 1000 ? `≈ ${fmt(it.grams / 1000, 1)} ${gU(it.f) === 'ml' ? 'L' : 'kg'}` : '' };
    if (it.f) return { main: it.por ? `${fmt(it.por, it.por % 1 ? 1 : 0)} × ${(raw ? String : esc)(it.f.porcion || 'porción')}` : '—', sub: '' };
    return { main: '—', sub: 'No está en la base de alimentos' };
  }
  const shopBy = (it) => [...it.by.values()].map((b) => { const v = it.f && it.f.gpp ? `${fmt(Math.round(b.grams))} ${gU(it.f)}` : `${fmt(b.por, b.por % 1 ? 1 : 0)} porc.`;
    return `<span class="shop-dc" title="${esc(b.dt.name)}: ${v} al día × ${b.n} ${b.n === 1 ? 'día' : 'días'}"><i style="background:${dcol(b.dt.color)}"></i>${v} × ${b.n}</span>`; }).join('');
  const shopWeekTxt = (d, raw = false) => d.dts.map((dt) => `${d.cnt.get(dt.id)} de ${raw ? dt.name : esc(dt.name)}`).join(' y ');
  const SHOP_STORES = ['Lider', 'Jumbo', 'Unimarc', 'Santa Isabel', 'Tottus', 'Feria'];
  // Hoja para imprimir: por tiempo de comida, con casilla, producto, marca, total semanal, formato y lugar (lo que falta
  // queda en blanco para escribirlo a mano) y unas filas libres al final.
  function shopSheet(a, inDoc = false) {
    // «Otros» va entero en una hoja, como en el PDF (kw: las filas en blanco van con la siguiente al pasar de hoja).
    const d = shopData(a), blank = (n, kw = false) => Array.from({ length: n }, (_, i) => `<tr${kw && i < n - 1 ? ' class="shop-kw"' : ''}><td><span class="shop-box"></span></td><td></td><td></td><td></td><td></td><td></td></tr>`).join('');
    const gRow = (icn, name, extra = '') => `<tr class="shop-g"><td colspan="6"><span class="shs-gi">${ic(icn, 13)}</span>${name}${extra}</td></tr>`;
    const rows = d && d.groups.length ? d.groups.map((g) => gRow(g.icon, esc(g.name), ` <span class="shs-gn">· ${g.items.length} ${g.items.length === 1 ? 'producto' : 'productos'}</span>`)
      + g.items.map((it) => { const v = d.c(it.key), q = shopQty(it);
        return `<tr><td><span class="shop-box"></span></td><td>${esc(it.name)}${it.groups.length > 1 ? `<div class="shs-also">También en ${it.groups.slice(1).map((x) => esc(x.name)).join(', ')}</div>` : ''}</td><td>${esc(v.marca || '')}</td><td class="r"><b>${q.main}</b>${q.sub ? `<div class="shs-also">${q.sub}</div>` : ''}</td><td>${esc(v.formato || '')}</td><td>${esc(v.lugar || '')}</td></tr>`; }).join('')).join('')
      + gRow('plus', 'Otros') + blank(4, true) : blank(22);
    const th = (icn, l, cls = '') => `<th${cls ? ` class="${cls}"` : ''}><span class="shop-hi">${ic(icn, 11)}</span>${l}</th>`;
    return `<div class="pd-day shop-sheet"><div class="pm-head"><div><div class="pm-eyebrow">${inDoc ? 'Lista de compras' : 'Lista de compras · semanal'}</div><h2 class="pd-h">${inDoc ? 'Compra semanal' : esc(a.q.nombre || 'Atleta')}</h2></div>
      <div class="pm-targets">Semana del ________ al ________${d && d.dts.length ? `<br>Para 7 días: ${shopWeekTxt(d)}` : ''}</div></div>
      <table class="shop-t"><thead><tr><th></th><th>Producto</th>${th('tag', 'Marca')}${th('scale', 'Total semanal', 'r')}${th('box', 'Formato comercial')}${th('store', 'Lugar')}</tr></thead><tbody>${rows}</tbody></table>
      ${d && d.groups.length ? '<div class="shop-note">Total semanal: lo que suma la alimentación indicada en los 7 días de la semana.</div>' : ''}</div>`;
  }
  function viewShop(a) {
    const d = shopData(a), printBtn = `<button class="btn sm primary" data-action="printShop">${ic('print', 14)} ${MODE === 'sync' ? 'Descargar para imprimir' : 'Imprimir'}</button>`;
    const prevBtn = `<button class="btn sm ghost" data-action="shopPrev" aria-pressed="${!!T.shopPrev}">${ic(T.shopPrev ? 'eyeOff' : 'eye', 14)} ${T.shopPrev ? 'Ocultar la hoja' : 'Ver la hoja'}</button>`;
    const head = `<div class="card-head">${chIc('cart')}<h3>Lista de compras</h3><span class="sub">Compra semanal · se arma sola con la alimentación actual</span><span class="spacer"></span>${prevBtn}${printBtn}</div>`;
    if (!d) return `<section class="card mt16 shop-card">${head}<div class="card-body"><div class="callout small">Agrega un tipo de día en el Menú diario.</div></div></section>`;
    const nFull = d.list.filter(d.full).length;
    const kl = (icn, l) => `<span class="k-ic">${ic(icn, 14)}</span>${l}`;
    const kpis = `<div class="card kpi-strip shop-kpis">
      ${kpiCell(kl('cart', 'Productos'), `${d.list.length}`, `${d.list.length ? 'Sin repetir: cada uno una sola vez, con el total de la semana' : 'Aún no hay alimentos en la lista'}${d.removed.length ? ` · ${d.removed.length} ${d.removed.length === 1 ? 'quitado' : 'quitados'} de la lista` : ''}`)}
      ${kpiCell(kl('utensils', 'Tiempos de comida'), `${d.groups.length}`, 'Entrenamiento y descanso juntos en cada tiempo de comida')}
      ${kpiCell(kl('cal', 'Compra para'), `7<small>días</small>`, d.dts.length ? shopWeekTxt(d) : '—')}
      ${kpiCell(kl('check', 'Completos'), `<span data-shop-full>${nFull}</span><small>de ${d.list.length}</small>`, 'Con marca, formato y lugar')}
    </div>`;
    const days = weekDaysField(a, d.wp, ' Toca un día para cambiar su tipo (es el mismo de Plan › Requerimientos y del Resumen); no cambia la etapa.');
    const notes = [!docActual(a) ? '<div class="callout warn small mt12">La marca «Actual ajustada» está desactivada en Descargar planificación; la lista usa igual la opción marcada como alimentación actual en cada comida.</div>' : '',
      d.missing.length ? `<div class="callout warn small mt12"><b>Sin opción de alimentación actual:</b> ${d.missing.map(esc).join(', ')}. No suman en la lista: márcala en el Menú diario (casilla «Basada en su alimentación actual»).</div>` : '',
      d.empty.length ? `<div class="callout small mt12"><b>La opción de alimentación actual no tiene alimentos:</b> ${d.empty.map(esc).join(', ')}.</div>` : ''].join('');
    const vals = (f) => [...new Set(PEOPLE().flatMap((x) => Object.values((x && x.compras) || {}).map((v) => String((v && v[f]) || '').trim())).filter(Boolean).concat(f === 'lugar' ? SHOP_STORES : []))].sort((x, y) => x.localeCompare(y, 'es'));
    const lists = `<datalist id="shop-marcas">${vals('marca').map((v) => `<option value="${esc(v)}">`).join('')}</datalist><datalist id="shop-formatos">${vals('formato').map((v) => `<option value="${esc(v)}">`).join('')}</datalist><datalist id="shop-lugares">${vals('lugar').map((v) => `<option value="${esc(v)}">`).join('')}</datalist>`;
    const fld = (it, f, icn, l, ph, list) => `<label class="shop-f"><span class="shop-li">${ic(icn, 13)}${l}</span>${I(`compras.${it.key}.${f}`, { cls: 'input shop-in', ph, attrs: `list="${list}" autocomplete="off" aria-label="${l} de ${esc(it.name)}"` })}</label>`;
    const row = (it) => { const q = shopQty(it), done = d.full(it);
      return `<tr class="shop-row${done ? ' is-full' : ''}" data-shop="${it.key}">
        <td class="shop-prod"><div class="shop-pn"><span class="shop-ok" title="Completo: marca, formato y lugar" aria-hidden="true">${ic('check', 11)}</span><b>${esc(it.name)}</b></div>
          ${it.groups.length > 1 ? `<div class="shop-also">${ic('link', 11)} El total incluye ${it.groups.slice(1).map((x) => esc(x.name)).join(', ')}</div>` : ''}
          ${it.noQty ? '<div class="shop-also warn">Falta la cantidad (porciones) en alguna comida</div>' : ''}</td>
        <td>${fld(it, 'marca', 'tag', 'Marca', 'Marca', 'shop-marcas')}</td>
        <td class="shop-qty"><span class="shop-li">${ic('scale', 13)}Total semanal</span><b>${q.main}</b>${q.sub ? `<small>${q.sub}</small>` : ''}<div class="shop-dd">${shopBy(it)}</div></td>
        <td>${fld(it, 'formato', 'box', 'Formato comercial', 'Ej.: bolsa de 1 kg × 2', 'shop-formatos')}</td>
        <td>${fld(it, 'lugar', 'store', 'Lugar', 'Ej.: Lider', 'shop-lugares')}</td>
        <td class="shop-act"><button type="button" class="btn xs ghost icon danger" data-action="shopDel" data-k="${it.key}" title="Quitar de la lista (el Menú diario no cambia)" aria-label="Quitar ${esc(it.name)} de la lista">${ic('trash', 14)}</button></td></tr>`; };
    const th = (icn, l, cls = '') => `<th${cls ? ` class="${cls}"` : ''}><span class="th-ic">${ic(icn, 13)}</span>${l}</th>`;
    const groups = d.groups.map((g) => `<section class="shop-grp">
      <div class="shop-gh"><span class="shop-gi" aria-hidden="true">${ic(g.icon, 18)}</span><h4>${esc(g.name)}</h4><span class="small muted">${g.items.length} ${g.items.length === 1 ? 'producto' : 'productos'}</span><span class="spacer"></span>
        <span class="shop-gdt">${g.dts.map((dt) => `<span><i style="background:${dcol(dt.color)}"></i>${esc(dt.name)}</span>`).join('')}</span></div>
      <div class="shop-tw"><table class="t shop-tbl"><thead><tr><th>Producto</th>${th('tag', 'Marca')}${th('scale', 'Total semanal', 'num')}${th('box', 'Formato comercial')}${th('store', 'Lugar')}<th class="shop-act"><span class="sr-only">Quitar de la lista</span></th></tr></thead>
        <tbody>${g.items.map(row).join('')}</tbody></table></div></section>`).join('');
    return `<section class="card mt16 shop-card">${head}<div class="card-body">
      ${kpis}
      ${(() => { const on = docOn(a, 'compras'); return `<div class="row mt16 ex-print no-print"><label class="chip${on ? '' : ' off'}"><input type="checkbox" data-action="docPart" data-k="compras" ${on ? 'checked' : ''}><span class="box"></span>${on ? 'Se imprime' : 'No se imprime'} en «Descargar planificación»</label>
        <a class="btn sm ghost" href="#/plan/minuta" data-action="exPreview" data-k="compras">${ic('eye', 14)} Ver en la vista previa</a>
        <span class="small muted">${on ? 'Va después de las minutas y la Fibra diaria, y antes del Intercambio de porciones, como en el Menú diario.' : 'Este atleta no la recibe en el documento.'}</span></div>`; })()}
      <div class="mt16">${days}</div>
      <div class="callout info small">Se arma sola con la <b>opción de alimentación actual</b> de cada comida y se actualiza al cambiar el Menú diario. Cada día de la semana suma su tipo de día. Marca, formato comercial y lugar los escribes tú: quedan guardados por producto.</div>
      ${notes}
      ${d.groups.length ? `<div class="shop-groups mt16">${groups}</div>` : `<div class="callout small mt16">${d.removed.length ? 'Todos los productos se quitaron de la lista.' : 'Aún no hay alimentos en las opciones de alimentación actual del Menú diario.'}</div>`}
      ${d.removed.length ? `<section class="shop-out mt16" aria-label="Productos quitados de la lista">
        <div class="shop-out-h"><span class="shop-out-ic" aria-hidden="true">${ic('eyeOff', 15)}</span><b>Quitados de la lista</b><span class="small muted">${d.removed.length} · siguen en el Menú diario, pero no se compran ni se imprimen</span></div>
        <div class="shop-out-list">${d.removed.map((it) => `<div class="shop-out-i" data-shop-out="${it.key}"><span class="shop-out-n"><b>${esc(it.name)}</b><span class="small muted">${esc(it.groups[0].name)}</span></span>
          <button type="button" class="btn xs ghost" data-action="shopRestore" data-k="${it.key}" aria-label="Volver a agregar ${esc(it.name)} a la lista">${ic('plus', 13)} Volver a agregar</button></div>`).join('')}</div></section>` : ''}
      ${lists}
      ${T.shopPrev ? `<div class="shop-prev mt16"><div class="mn-paper">${shopSheet(a)}</div></div>` : ''}
    </div></section>`;
  }
  // Al escribir marca, formato o lugar: marca la fila completa y actualiza «Completos» sin volver a dibujar (no se pierde el foco).
  function shopSync(el) {
    const tr = el.closest('.shop-row'); if (!tr) return;
    tr.classList.toggle('is-full', [...tr.querySelectorAll('.shop-in')].every((x) => x.value.trim()));
    const n = document.querySelector('[data-shop-full]'); if (n) n.textContent = document.querySelectorAll('.shop-row.is-full').length;
  }

  // ---------------- Intercambio de porciones (Plan › Menú diario) ----------------
  // Tablas de referencia rápida (js/foods.js › EXCHANGE_TABLES): cada fila es 1 porción del grupo y equivale a cualquier
  // otra fila del mismo grupo (frutas: 60 kcal · 15 g de carbohidratos). No son cálculos exactos. Son las mismas para todos
  // los atletas; si la etapa vigente es de pérdida, se recuerda que en déficit avanzado conviene pesar en gramos.
  const EXCHANGES = Array.isArray(window.EXCHANGE_TABLES) ? window.EXCHANGE_TABLES : [];
  const EX_NOTE_B = 'Referencia rápida, no un cálculo exacto.';
  const EX_NOTE = 'Sirve para intercambiar un alimento por otro sin pesar. En etapas más avanzadas de déficit se necesita pesar en gramos para una mayor exactitud; en etapas como mantenimiento, volumen o recomposición, esta tabla es útil.';
  // «1/2 taza de arándanos = 1 unidad chica de manzana»: dos filas del grupo como ejemplo de equivalencia.
  const exExample = (g) => { const x = g.items[0], y = g.items[5] || g.items[1]; return x && y ? `${x[2]} de ${String(x[0]).toLowerCase()} = ${y[2]} de ${String(y[0]).toLowerCase()}` : ''; };
  const exHalves = (g) => { const h = Math.ceil(g.items.length / 2); return [g.items.slice(0, h), g.items.slice(h)]; };
  // Intercambio de porciones en el documento (vista previa y HTML para imprimir): las mismas tablas, en dos columnas.
  // Las kcal y los macros de 1 porción solo van si el documento muestra calorías y macros (docMac).
  // ---------------- Intercambio de porciones de Población general ----------------
  // El material del coach (su PDF del listado de alimentos): título e introducción, los pasos 01–04 con las medidas caseras,
  // una tabla por grupo con los alimentos marcados «Lista» en la Base de alimentos (campo ex = 'L', en el orden de la
  // biblioteca), «Ideas de recetas» elegidas del recetario de Población general para cada usuario (a.exIdeas = [ids de
  // recetas], campo nuevo y opcional, sin migración) y los alimentos S.O.S. (ex = 'S'). Nombres, medidas y porciones salen
  // tal como estén en la base, así lo que el coach corrija allí también cambia aquí.
  const IX_INTRO = 'A continuación verás varias tablas que agrupan los alimentos según su aporte nutricional (**porciones de intercambio**). Así, por ejemplo, 1 porción de fruta puede traducirse en una manzana pequeña, una pera regular, ½ plátano, etc.';
  const IX_STEPS = [
    ['01', 'En tu plan, verás que por tiempo de comida requieres cierta cantidad de porciones de cada grupo. Ej: **1 FRT = 1 porción del grupo Frutas**.'],
    ['02', 'Escoge los alimentos según tus preferencias, pero manteniendo variedad en la semana.', true],
    ['03', '**Por ejemplo**, si al desayuno tienes 1 porción de cereales (CER), 1 de frutas (FRT) y otra de lácteos (LMG), se podría traducir en:', false, 'ex'],
    ['04', 'Todo se encuentra con medidas **métricas (gramos)** y **caseras**. Para estas últimas debes considerar:', true, 'meas'],
  ];
  const IX_EX = ['Avena, plátano, yogur natural', 'Pan integral c/ quesillo, manzana'];
  // Medidas caseras de referencia: las del material del coach y, del manual UDD, el plato hondo, el plato extendido y la cajita
  // de fósforos (tamaño de una porción de queso). El vaso mide 200 ml (decisión del coach; su material decía 300 ml y el manual, 180 cc).
  const IX_MEAS = [['taza', '1 taza (de té)', '200 ml'], ['vaso', '1 vaso (promedio)', '200 ml'], ['cuch', '1 cuchara sopera', '10 ml'], ['cdta', '1 cucharadita de té', '5 ml'],
    ['hondo', '1 plato hondo', '250 ml'], ['plano', '1 plato extendido', '22 cm de diámetro'], ['fosf', '1 cajita de fósforos', 'tamaño de 30 g de queso']];
  const IX_SVG = { taza: '<path d="M6 10h20v12a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z"/><path d="M26 13h3a3 3 0 0 1 0 6h-3"/>', vaso: '<path d="M9 6h18l-2.5 24h-13z"/><path d="M10 12h16"/>',
    cuch: '<ellipse cx="10" cy="18" rx="6" ry="4"/><path d="M16 18h16"/>', cdta: '<ellipse cx="12" cy="18" rx="4" ry="3"/><path d="M16 18h14"/>',
    hondo: '<path d="M4 14h28a14 11 0 0 1-28 0z"/><path d="M12 28.5h12"/>', plano: '<ellipse cx="18" cy="19" rx="15" ry="5.5"/><ellipse cx="18" cy="18.4" rx="8.5" ry="2.6"/>',
    fosf: '<rect x="5" y="15" width="26" height="12" rx="1.5"/><path d="M5 19.5h26"/><path d="M22 15l5.5-7.5"/><circle cx="28.3" cy="6.8" r="1.6"/>' };
  const ixSvg = (k, sz = 34, col = 'currentColor') => `<svg width="${sz}" height="${sz}" viewBox="0 0 36 36" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IX_SVG[k]}</svg>`;
  const ixB = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); // **negrita**
  const ixQty = (f) => { const m = f.porcion ? medScale(f.porcion, 1) : '', g = f.gpp ? `${fG(f.gpp)} ${gU(f)}` : ''; return m && g ? `${m} (${g})` : m || g; };
  const fD = (v) => fmt(v, Number.isInteger(+v) ? 0 : 1); // «3», «2,5»
  const ixPer = (g) => `${fmt(g.kcal)} kcal · ${fD(g.p)}g P · ${fD(g.g)}g L · ${fD(g.c)}g CHO`;
  const IX_SOS_SUB = (g) => `equivalentes a **1 porción de ${g ? g.name : 'su grupo'}** (para un gusto ocasional)`;
  // Datos del manual UDD en la hoja (pantalla, vista previa y PDF usan lo mismo): frutas y verduras en bloques por su potasio
  // por porción (f.pot), fibra y sodio como marcas junto al nombre (f.fib, f.sod) con su leyenda bajo la tabla, cuál es cuál en
  // una fila que junta alimentos de distinto potasio (f.potN) y las notas del manual para quesos, semillas y leguminosas.
  const IX_KG = ['FRT', 'VG', 'VLC'];
  const IX_KL = { b: 'Baja en potasio', m: 'Moderada en potasio', a: 'Alta en potasio', '': 'Sin clasificar por potasio' };
  const ixKCut = (gid, k) => (gid === 'FRT' ? { b: 'menos de 150 mg por porción', m: '150 a 300 mg por porción', a: '300 mg o más por porción' } : { b: 'menos de 200 mg por porción', m: '200 a 350 mg por porción', a: '350 mg o más por porción' })[k] || 'no está en el manual';
  const ixKOf = (f) => (['b', 'm', 'a'].includes(f.pot) ? f.pot : '');
  const ixKN = (k) => ({ b: 1, m: 2, a: 3 })[k] || 0;
  function ixBlocks(g, rows) {
    if (!IX_KG.includes(g.id) || !rows.some((f) => ixKOf(f))) return [{ k: null, rows }];
    return ['b', 'm', 'a', ''].map((k) => ({ k, rows: rows.filter((f) => ixKOf(f) === k) })).filter((b) => b.rows.length);
  }
  const ixMk = (f) => [f.fib === 'f' || f.fib === 'ff' ? f.fib : '', f.sod ? '$' : ''].filter(Boolean);
  const IX_LEG = { f: 'f = 2 a 3 g de fibra por porción', ff: 'ff = más de 3 g de fibra por porción', $: '$ = alto en sodio (400 mg o más por 100 g)' };
  function ixFoot(g, rows) {
    const mk = new Set(rows.flatMap(ixMk)), out = [], leg = ['f', 'ff', '$'].filter((m) => mk.has(m)).map((m) => IX_LEG[m]);
    if (leg.length) out.push(leg.join(' · '));
    if (['LBG', 'LMG', 'LAG'].includes(g.id) && rows.some((f) => /ques|ricota|cottage/i.test(f.name))) out.push('Quesos: casi no aportan carbohidratos (el aporte del grupo lo cubren sus proteínas y grasas). Si cuentas carbohidratos, no los sumes.');
    if (g.id === 'ARL' && rows.some((f) => /semilla|ch[ií]a|linaza|s[ée]samo|amapola|man[ií]|almendra|nue[zc]|avellana|pistacho|casta[ñn]a/i.test(f.name))) out.push('Las semillas y los frutos secos aportan proteína de bajo valor biológico.');
    if (g.id === 'LEG') out.push('Cada porción de leguminosas reemplaza una porción de cereales, panes o tubérculos (CER).');
    return out;
  }
  const ixKBars = (k, cls = 'ix-kb') => `<span class="${cls} l${ixKN(k)}" aria-hidden="true"><i></i><i></i><i></i></span>`;
  function ixData(a) {
    const pos = new Map(); PG_GROUPS().forEach((g) => g.items.forEach((it, k) => pos.set(it[0], k)));
    const L = FOODS().map((f, i) => ({ f, k: pos.has(f.id) ? pos.get(f.id) : 1e6 + i })).filter((x) => isPlain(x.f) && String(x.f.name || '').trim());
    const by = (ex) => L.filter((x) => x.f.ex === ex).sort((x, y) => x.k - y.k).map((x) => x.f);
    const lst = by('L'), groups = PG_GROUPS().map((g) => ({ g, rows: lst.filter((f) => pgCode(f.grp) === g.id) })).filter((x) => x.rows.length);
    const sos = by('S'), sg = [...new Set(sos.map((f) => pgCode(f.grp)))], sosG = sg.length === 1 ? pgGrp(sg[0]) : null;
    const all = recipesOf(), ideas = (Array.isArray(a.exIdeas) ? a.exIdeas : []).map((id) => all.find((r) => r.id === id)).filter(Boolean);
    return { groups, sos, sosG, ideas };
  }
  const ixHas = (a) => { const d = ixData(a); return !!(d.groups.length || d.sos.length); };
  const ixIdea = (r) => { const t = optTotals(r); return { cat: recCat(r), name: String(r.name || '').trim() || 'Sin nombre', kcal: t.kcal, p: t.p, por: pgPorOf(optLines(r)) }; };
  const ixPairs = (gs) => { const out = []; for (let i = 0; i < gs.length; i += 2) out.push(gs.slice(i, i + 2)); return out; };
  // Pantalla (Plan › Menú diario › Intercambio de porciones): la hoja tal como la ve la persona, con el botón para elegir recetas.
  function viewExchangePG(a) {
    const d = ixData(a), on = docOn(a, 'inter');
    const steps = IX_STEPS.map(([n, t, fill, x]) => `<div class="ix-step${fill ? ' fill' : ''}"><span class="n">${n}.</span><div>${ixB(t)}${x === 'ex' ? `<div class="ix-ex"><span>${IX_EX[0]}</span><span class="or">O TAMBIÉN EN →</span><span>${IX_EX[1]}</span></div>`
      : x === 'meas' ? `<div class="ix-meas">${IX_MEAS.map(([k, l, v]) => `<div>${ixSvg(k)}<b>${l}</b><span>${v}</span></div>`).join('')}</div>` : ''}</div></div>`).join('');
    const nm = (f) => `${esc(f.name)}${ixMk(f).map((m) => ` <span class="ix-mk" title="${esc(IX_LEG[m])}">${m}</span>`).join('')}${f.potN ? `<small class="ix-kn">${esc(f.potN)}</small>` : ''}`;
    const row = (f) => `<div class="ix-r"><span>${nm(f)}</span><span>${esc(ixQty(f))}</span></div>`;
    const blk = (g, b) => (b.k == null ? '' : `<div class="ix-kh">${ixKBars(b.k)}<b>${IX_KL[b.k]}</b><span>${ixKCut(g.id, b.k)}</span></div>`) + b.rows.map(row).join('');
    const foot = (g, rows) => { const n = ixFoot(g, rows); return n.length ? `<div class="ix-ft">${n.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : ''; };
    const grp = ({ g, rows }) => `<div class="ix-g" style="--gh:${g.col[0]};--gb:${g.col[1]};--gk:${g.col[2]}"><div class="ix-gh"><div class="t"><b>${esc(g.name)}</b><small>${ixPer(g)}</small></div>${gChip(g.id)}</div>${ixBlocks(g, rows).map((b) => blk(g, b)).join('')}${foot(g, rows)}</div>`;
    const card = (r) => { const x = ixIdea(r); return `<div class="ix-card"><div class="top"><b>${esc(x.cat)}</b><span>${fmt(x.kcal)} kcal · ${fmt(x.p)}g P</span></div><div class="nm">${esc(x.name)}</div><div class="ch">${porChips(x.por)}</div></div>`; };
    const nRec = recipesOf().length;
    const ideas = `<div class="ix-rec"><div class="ix-rec-h"><h3>Ideas de recetas</h3><span class="sub">Sugerencias del recetario para ti</span><span class="spacer"></span>
        <button class="btn sm no-print" data-action="exIdeas" ${nRec ? '' : 'disabled title="El recetario de Población general está vacío"'}>${ic('book', 14)} ${d.ideas.length ? 'Cambiar recetas' : 'Elegir recetas del recetario'}</button></div>
      ${d.ideas.length ? `<div class="ix-cards">${d.ideas.map(card).join('')}</div>` : `<div class="ix-empty small muted">Aún no hay recetas elegidas para ${esc(pgName(a))}. ${nRec ? 'Elige del recetario de Población general las que quieras sugerirle: salen aquí y en su documento.' : 'El recetario de Población general está vacío: guarda en el recetario una opción del Menú diario y después elígela aquí.'} Sin recetas, esta parte no va en el documento.</div>`}</div>`;
    const sos = d.sos.length ? `<div class="ix-sos"><h3>Alimentos S.O.S.<small>${ixB(IX_SOS_SUB(d.sosG))}</small></h3><div class="cols">${d.sos.map(row).join('')}</div></div>` : '';
    return `<div class="row mt16 ex-print no-print"><label class="chip${on ? '' : ' off'}"><input type="checkbox" data-action="docPart" data-k="inter" ${on ? 'checked' : ''}><span class="box"></span>${on ? 'Se imprime' : 'No se imprime'} en «Descargar planificación»</label>
      <a class="btn sm ghost" href="#/plan/minuta" data-action="exPreview">${ic('eye', 14)} Ver en la vista previa</a>
      <span class="small muted">${on ? 'Va después de la Lista de compras, en su propia hoja.' : 'Este usuario no la recibe en el documento.'}</span></div>
    <div class="callout info small mt12 no-print">Es la hoja que recibe la persona. Las tablas salen de la <a href="#/plan/alimentos">Base de alimentos</a>: los alimentos con «Lista» en la columna «Pestaña» (y los «S.O.S.»), con su nombre, medida y porción tal como estén ahí. Las ideas de recetas se eligen para cada usuario.</div>
    <div class="ix-wrap"><div class="ix-sheet">
      <h2>Porciones de intercambio</h2><div class="ix-bar"></div>
      <p class="ix-intro">${ixB(IX_INTRO)}</p>
      ${steps}
      ${d.groups.length ? `<div class="ix-grid">${d.groups.map(grp).join('')}</div>` : '<div class="ix-empty small muted mt16">Ningún alimento de la base está marcado «Lista» en la columna «Pestaña».</div>'}
      ${ideas}${sos}
    </div></div>`;
  }
  // Documento (vista previa y HTML para imprimir): la misma hoja; los grupos de a dos, cada par entero en una hoja.
  function ixDocHtml(a) {
    const d = ixData(a);
    const row = (f) => `<tr><td>${esc(f.name)}${ixMk(f).map((m) => ` <span class="ix-d-mk">${m}</span>`).join('')}${f.potN ? `<span class="ix-d-kn">${esc(f.potN)}</span>` : ''}</td><td>${esc(ixQty(f))}</td></tr>`;
    const chip = (id, n) => { const g = pgGrp(id); return g ? `<span class="ix-d-chip" style="background:${g.col[1]};color:${g.col[3] || g.col[2]}">${n != null ? `${n} ` : ''}${g.id}</span>` : ''; };
    const blk = (g, b) => (b.k == null ? '' : `<tr class="ix-d-kh"><td colspan="2">${ixKBars(b.k, 'ix-d-kb')}<b>${IX_KL[b.k]}</b> · ${ixKCut(g.id, b.k)}</td></tr>`) + b.rows.map(row).join('');
    const foot = (g, rows) => { const n = ixFoot(g, rows); return n.length ? `<tr class="ix-d-ft"><td colspan="2">${n.map(esc).join('<br>')}</td></tr>` : ''; };
    const grp = ({ g, rows }) => `<table class="ix-d-g"><thead><tr><th colspan="2" style="background:${g.col[0]};color:${g.col[2]};border-bottom-color:${g.col[2]}"><span class="ix-d-gt"><b>${esc(g.name)}</b><small>${ixPer(g)}</small></span>${chip(g.id)}</th></tr></thead><tbody>${ixBlocks(g, rows).map((b) => blk(g, b)).join('')}${foot(g, rows)}</tbody></table>`;
    const steps = IX_STEPS.map(([n, t, fill, x]) => `<div class="ix-d-step${fill ? ' fill' : ''}"><span class="n">${n}.</span><div>${ixB(t)}${x === 'ex' ? `<div class="ix-d-ex"><b>${IX_EX[0]}</b><span>O TAMBIÉN EN →</span><b>${IX_EX[1]}</b></div>`
      : x === 'meas' ? `<div class="ix-d-meas">${IX_MEAS.map(([k, l, v]) => `<div>${ixSvg(k, 30, '#222')}<b>${l}</b><span>${v}</span></div>`).join('')}</div>` : ''}</div></div>`).join('');
    const card = (r) => { const x = ixIdea(r); return `<div class="ix-d-card"><div class="top"><b>${esc(x.cat)}</b><span>${fmt(x.kcal)} kcal · ${fmt(x.p)}g P</span></div><div class="nm">${esc(x.name)}</div><div class="ch">${ppGroups().filter((g) => x.por[g.id]).map((g) => chip(g.id, fPor(Math.round(x.por[g.id] * 100) / 100))).join('')}</div></div>`; };
    const rows3 = []; for (let i = 0; i < d.ideas.length; i += 3) rows3.push(d.ideas.slice(i, i + 3));
    return `<div class="ix-d"><p class="ix-d-intro">${ixB(IX_INTRO)}</p>${steps}
      ${ixPairs(d.groups).map((p) => `<div class="ix-d-pair">${p.map(grp).join('')}</div>`).join('')}
      ${d.ideas.length ? `<div class="ix-d-rec"><div class="ix-d-rh"><b>Ideas de recetas</b><span>Sugerencias del recetario para ti</span></div>${rows3.map((r) => `<div class="ix-d-irow">${r.map(card).join('')}</div>`).join('')}</div>` : ''}
      ${d.sos.length ? `<div class="ix-d-sos"><div class="ix-d-sh"><b>Alimentos S.O.S.</b> <span>${ixB(IX_SOS_SUB(d.sosG))}</span></div><div class="ix-d-sc"><table>${d.sos.slice(0, Math.ceil(d.sos.length / 2)).map(row).join('')}</table><table>${d.sos.slice(Math.ceil(d.sos.length / 2)).map(row).join('')}</table></div></div>` : ''}</div>`;
  }
  // PDF: los mismos bloques con pdfmake (fichas redondeadas con canvas; íconos de las medidas en SVG).
  function ixPdfNodes(a, kit) {
    const d = ixData(a), out = [], W = kit.W;
    const rich = (t, o = {}) => t.split(/\*\*(.+?)\*\*/).map((x, i) => (i % 2 ? Object.assign({ text: x, bold: true }, o) : x)).filter((x) => x !== '');
    const chipW = (t, fs) => Math.round(String(t).length * fs * 0.62 + fs * 1.3);
    const chip = (id, n, fs = 7.5) => { const g = pgGrp(id); if (!g) return null; const t = `${n != null ? `${n} ` : ''}${g.id}`, w = chipW(t, fs), h = fs + 5;
      return { width: w, stack: [{ canvas: [{ type: 'rect', x: 0, y: 0, w, h, r: h / 2, color: g.col[1] }] }, { text: t, bold: true, fontSize: fs, color: g.col[3] || g.col[2], alignment: 'center', margin: [0, -h + 2.2, 0, 0] }] }; };
    const chipRows = (cs, max) => { const rows = []; let cur = [], w = 0; cs.filter(Boolean).forEach((c) => { if (cur.length && w + c.width + 3 > max) { rows.push(cur); cur = []; w = 0; } cur.push(c); w += c.width + 3; }); if (cur.length) rows.push(cur);
      return rows.map((r, i) => ({ columns: r.concat([{ width: '*', text: '' }]), columnGap: 3, margin: [0, i ? 3 : 0, 0, 0] })); };
    out.push({ text: rich(IX_INTRO), fontSize: 10, lineHeight: 1.2, margin: [0, 0, 0, 10] });
    IX_STEPS.forEach(([n, t, fill, x]) => {
      const st = [{ text: rich(t), fontSize: 9.5, lineHeight: 1.2 }];
      if (x === 'ex') st.push({ columns: [{ width: '*', text: IX_EX[0], bold: true, alignment: 'center' }, { width: 'auto', text: 'O TAMBIÉN EN', fontSize: 7.5, color: '#777', characterSpacing: 0.8, margin: [0, 1.5, 0, 0] }, { width: 11, svg: '<svg width="11" height="7" viewBox="0 0 11 7"><path d="M0 3.5h9.5M6.5 0.8l3 2.7-3 2.7" fill="none" stroke="#777" stroke-width="1"/></svg>', margin: [0, 2.5, 0, 0] }, { width: '*', text: IX_EX[1], bold: true, alignment: 'center' }], columnGap: 10, fontSize: 9.5, margin: [0, 8, 0, 2] });
      if (x === 'meas') for (let i = 0; i < IX_MEAS.length; i += 4) { const r = IX_MEAS.slice(i, i + 4);
        st.push({ columns: r.map(([k, l, v]) => ({ width: '*', stack: [{ columns: [{ width: '*', text: '' }, { width: 22, svg: ixSvg(k, 22, '#222') }, { width: '*', text: '' }] }, { text: l, bold: true, fontSize: 8.5, alignment: 'center', margin: [0, 3, 0, 0] }, { text: v, fontSize: 8.5, color: '#555', alignment: 'center' }] }))
          .concat(Array.from({ length: 4 - r.length }, () => ({ width: '*', text: '' }))), columnGap: 8, margin: [0, i ? 10 : 8, 0, 2] }); }
      out.push({ table: { widths: [28, '*'], body: [[{ text: `${n}.`, fontSize: 16, bold: true, color: DOC.acc }, { stack: st }]] }, unbreakable: true, margin: [0, 0, 0, 7],
        layout: { hLineWidth: () => 0.75, vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 0.75 : 0), hLineColor: () => (fill ? '#bcd0f2' : DOC.line), vLineColor: () => (fill ? '#bcd0f2' : DOC.line), fillColor: () => (fill ? DOC.cur : null), paddingLeft: (i) => (i ? 4 : 10), paddingRight: () => 10, paddingTop: () => 8, paddingBottom: () => 8 } });
    });
    const colW = (W - 14) / 2;
    const kBars = (k) => [0, 1, 2].map((i) => ({ type: 'rect', x: i * 3.6, y: 7 - (3 + i * 2), w: 2.6, h: 3 + i * 2, color: i < ixKN(k) ? '#333333' : '#c9c9c4' }));
    const gTab = ({ g, rows }) => { const c = chip(g.id, null, 8);
      return { table: { widths: ['*', 'auto'], headerRows: 1, dontBreakRows: true, body: [[{ colSpan: 2, fillColor: g.col[0], margin: [3, 2, 3, 2], columns: [{ width: '*', stack: [{ text: g.name, bold: true, fontSize: 9.5, color: g.col[2] }, { text: ixPer(g), fontSize: 7.5, color: g.col[2] }] }, Object.assign(c, { margin: [0, 4, 0, 0] })], columnGap: 6 }, {}]]
        .concat(ixBlocks(g, rows).flatMap((b) => (b.k == null ? [] : [[{ colSpan: 2, fillColor: '#f6f6f4', columns: [{ width: 12, canvas: kBars(b.k), margin: [0, 1.5, 0, 0] }, { width: '*', text: [{ text: IX_KL[b.k], bold: true }, `  ·  ${ixKCut(g.id, b.k)}`], fontSize: 7.5, color: '#333' }], columnGap: 3 }, {}]])
          .concat(b.rows.map((f) => [{ text: [f.name, ...ixMk(f).map((m) => ({ text: `  ${m}`, fontSize: 6.5, bold: true, color: '#555' })), ...(f.potN ? [{ text: `\n${f.potN}`, fontSize: 7, color: '#666' }] : [])], fontSize: 8.5 }, { text: ixQty(f), fontSize: 8.5, alignment: 'right', color: '#2b3b2f', noWrap: true }]))))
        .concat(ixFoot(g, rows).length ? [[{ colSpan: 2, stack: ixFoot(g, rows).map((t) => ({ text: t, fontSize: 7, color: '#555', lineHeight: 1.15 })) }, {}]] : []) },
        layout: { hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0.75 : i === 1 ? 1.2 : 0.5), vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 0.75 : 0), hLineColor: (i) => (i === 1 ? g.col[2] : DOC.line), vLineColor: () => DOC.line, paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => 3.5, paddingBottom: () => 3.5 } }; };
    ixPairs(d.groups).forEach((p) => out.push({ stack: [{ columns: [Object.assign({ width: colW }, gTab(p[0])), p[1] ? Object.assign({ width: colW }, gTab(p[1])) : { width: colW, text: '' }], columnGap: 14 }], unbreakable: true, margin: [0, 6, 0, 6] }));
    if (d.ideas.length) {
      const cw = (W - 16) / 3, card = (r) => { if (!r) return { text: '' }; const x = ixIdea(r);
        return { table: { widths: ['*'], body: [[{ stack: [{ columns: [{ width: '*', text: x.cat.toUpperCase(), fontSize: 7, bold: true, color: DOC.accInk, characterSpacing: 0.6 }, { width: 'auto', text: `${fmt(x.kcal)} kcal · ${fmt(x.p)}g P`, fontSize: 7.5, color: '#555' }] },
          { text: x.name, bold: true, fontSize: 9, margin: [0, 3, 0, 4] }, ...chipRows(ppGroups().filter((g) => x.por[g.id]).map((g) => chip(g.id, fPor(Math.round(x.por[g.id] * 100) / 100), 7)), cw - 14)] }]] },
          layout: { hLineWidth: () => 0.75, vLineWidth: () => 0.75, hLineColor: () => DOC.line, vLineColor: () => DOC.line, fillColor: () => DOC.soft, paddingLeft: () => 7, paddingRight: () => 7, paddingTop: () => 6, paddingBottom: () => 6 } }; };
      const rows = []; for (let i = 0; i < d.ideas.length; i += 3) rows.push(d.ideas.slice(i, i + 3));
      out.push({ stack: [{ columns: [{ width: '*', text: 'Ideas de recetas', bold: true, fontSize: 12.5, color: DOC.accInk }, { width: 'auto', text: 'Sugerencias del recetario para ti', fontSize: 8.5, color: '#666', margin: [0, 3, 0, 0] }], margin: [0, 10, 0, 6] },
        { columns: [0, 1, 2].map((k) => Object.assign({ width: cw }, card(rows[0][k]))), columnGap: 8 }], unbreakable: true });
      rows.slice(1).forEach((r) => out.push({ columns: [0, 1, 2].map((k) => Object.assign({ width: cw }, card(r[k]))), columnGap: 8, margin: [0, 8, 0, 0], unbreakable: true }));
    }
    if (d.sos.length) {
      const h = Math.ceil(d.sos.length / 2), col = (fs) => ({ width: '*', table: { widths: ['*', 'auto'], body: fs.length ? fs.map((f) => [{ text: f.name, fontSize: 8.5 }, { text: ixQty(f), fontSize: 8.5, alignment: 'right', color: '#7a4a00' }]) : [[{ text: '' }, { text: '' }]] },
        layout: { hLineWidth: (i, node) => (i === 0 ? 0 : 0.5), vLineWidth: () => 0, hLineColor: () => '#efd99a', paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 4, paddingBottom: () => 4 } });
      out.push({ table: { widths: ['*'], body: [[{ stack: [{ text: [{ text: 'Alimentos S.O.S.   ', bold: true, fontSize: 12.5, color: '#8a4b00' }, ...rich(IX_SOS_SUB(d.sosG), { color: '#8a4b00' })], fontSize: 8.5, color: '#8a4b00', margin: [0, 0, 0, 6] },
        { columns: [col(d.sos.slice(0, h)), col(d.sos.slice(h))], columnGap: 18 }] }]] }, unbreakable: true, margin: [0, 12, 0, 0],
        layout: { hLineWidth: () => 1, vLineWidth: () => 1, hLineColor: () => '#f1d77a', vLineColor: () => '#f1d77a', fillColor: () => '#fff9e6', paddingLeft: () => 10, paddingRight: () => 10, paddingTop: () => 8, paddingBottom: () => 8 } });
    }
    return out;
  }
  function exchangeDocHtml(a) {
    if (PGX()) return ixDocHtml(a);
    const mac = docMac(a), tb = (rows) => `<table class="pd-ex-t"><thead><tr><th>Alimento</th><th>Porción</th><th>Medida casera</th></tr></thead><tbody>${rows.map(([n, gr, m]) => `<tr><td><b>${esc(n)}</b></td><td>${fmt(gr)} g</td><td>${esc(m)}</td></tr>`).join('')}</tbody></table>`;
    return `<p class="pd-note"><b>${EX_NOTE_B}</b> ${EX_NOTE}</p>` + EXCHANGES.map((g) => { const [h1, h2] = exHalves(g);
      return `<div class="pd-day"><div class="pm-head"><div><div class="pm-eyebrow">Intercambio de porciones</div><h2 class="pd-h">${esc(g.name)}</h2></div>
        ${mac ? `<div class="pm-targets">1 porción = <b>${fmt(g.kcal)} kcal</b><br>Proteínas ${fmt(g.p)} g · Carbohidratos ${fmt(g.c)} g · Grasas ${fmt(g.g)} g</div>` : ''}</div>
        <div class="pd-ex-cols">${tb(h1)}${tb(h2)}</div>
        <p class="pd-foot">Cada fila es 1 porción y equivale a cualquier otra de esta tabla: por ejemplo, ${esc(exExample(g))}.</p></div>`; }).join('');
  }
  // ---------------- Fibra diaria (Plan › Menú diario › Fibra diaria) ----------------
  // Hoja nueva, por ahora en blanco (pedido del usuario: su contenido se definirá más adelante). Va después del último tipo
  // de día y antes de la Lista de compras, y es un apartado del documento (clave «fibra»): sale con su título en una hoja.
  function viewFiber(a) {
    const on = docOn(a, 'fibra');
    return `<div class="row mt16 ex-print no-print"><label class="chip${on ? '' : ' off'}"><input type="checkbox" data-action="docPart" data-k="fibra" ${on ? 'checked' : ''}><span class="box"></span>${on ? 'Se imprime' : 'No se imprime'} en «Descargar planificación»</label>
      <a class="btn sm ghost" href="#/plan/minuta" data-action="exPreview" data-k="fibra">${ic('eye', 14)} Ver en la vista previa</a>
      <span class="small muted">${on ? 'Va después de las minutas y antes de la Lista de compras, como en el Menú diario.' : 'Este atleta no la recibe en el documento.'}</span></div>
    <section class="card mt16 fib-card"><div class="card-head">${chIc('leaf')}<h3>Fibra diaria</h3><span class="sub">Hoja en blanco por ahora</span></div>
      <div class="card-body"><div class="fib-empty">${ic('leaf', 28)}<b>Esta hoja aún no tiene contenido</b><span class="small muted">Cuando se agregue, aparecerá aquí y en su hoja del documento. Mientras tanto, en «Descargar planificación» sale una hoja con el título «Fibra diaria»${on ? '' : ' (para este atleta está desmarcada)'}.</span></div></div>
    </section>`;
  }
  function viewExchange(a) {
    if (PGX()) return viewExchangePG(a);
    const cur = currentStage(a), loss = cur && stageKind(cur.s) === 'loss';
    const table = (rows) => `<table class="t ex-t"><thead><tr><th>Alimento</th><th class="num">Porción</th><th>Medida casera</th></tr></thead>
      <tbody>${rows.map(([n, gr, m]) => `<tr><td><b>${esc(n)}</b></td><td class="num nowrap">${fmt(gr)} g</td><td>${esc(m)}</td></tr>`).join('')}</tbody></table>`;
    const groups = EXCHANGES.map((g) => {
      const [h1, h2] = exHalves(g);
      return `<section class="card mt16 ex-group" aria-labelledby="ex-${esc(g.id)}">
        <div class="card-head">${chIc('swap')}<h3 id="ex-${esc(g.id)}">${esc(g.name)}</h3><span class="sub">${g.items.length} alimentos</span><span class="spacer"></span>
          <div class="ex-per"><span class="muted">1 porción =</span> <b class="kc">${fmt(g.kcal)} kcal</b> · <span class="kp">P ${fmt(g.p)} g</span> · <span class="kcarb">C ${fmt(g.c)} g</span> · <span class="kg">G ${fmt(g.g)} g</span></div></div>
        <div class="ex-cols">${table(h1)}${table(h2)}</div>
        <div class="card-body hint">Cada fila es <b>1 porción</b> y equivale a cualquier otra de esta tabla: por ejemplo, ${esc(exExample(g))}.</div>
      </section>`;
    }).join('');
    const on = docOn(a, 'inter');
    return `<div class="row mt16 ex-print no-print"><label class="chip${on ? '' : ' off'}"><input type="checkbox" data-action="docPart" data-k="inter" ${on ? 'checked' : ''}><span class="box"></span>${on ? 'Se imprime' : 'No se imprime'} en «Descargar planificación»</label>
      <a class="btn sm ghost" href="#/plan/minuta" data-action="exPreview">${ic('eye', 14)} Ver en la vista previa</a>
      <span class="small muted">${on ? 'Va después de la Lista de compras, en su propia hoja.' : 'Este atleta no la recibe en el documento.'}</span></div>
    <div class="callout mt16 ex-note"><b>${EX_NOTE_B}</b> ${EX_NOTE}
      ${loss ? `<div class="mt8"><span class="pill warn">Etapa vigente: E${cur.i + 1} · ${esc(cur.s.tipo)}</span> <span class="small">En déficit, sobre todo si es avanzado, conviene indicar los gramos.</span></div>` : ''}</div>
      ${groups || '<div class="card card-pad muted center mt16">Aún no hay tablas de intercambio.</div>'}`;
  }

  // ---------------- Resumen (Plan › Menú diario › Resumen) ----------------
  // Kcal y macros de cada tipo de día y lo que aporta cada comida (su opción ★, la que cuenta en el total del día),
  // sin el detalle de los alimentos. Las metas son las de la etapa elegida en el Menú diario (menuTargets).
  // Resumen del menú › Calorías de la semana: cada día con las kcal de su tipo de día según el menú (suma de las opciones ★),
  // con la meta de la etapa elegida marcada en cada barra y la línea de mantenimiento (GET) de la calculadora. Abajo, la
  // semana según el menú, según las metas y frente al mantenimiento. El tipo de cada día es el mismo de Requerimientos.
  function menuWeekCard(a) {
    const wp = weekPlan(a); if (!wp) return '';
    const rc = reqCalc(a), ms = menuStageOf(a), info = new Map(a.dayTypes.map((dt) => { const t = menuTargets(a, dt); return [dt.id, { kcal: dayTotals(dt).kcal, goal: t.ok ? t.kcal : null }]; }));
    const vals = wp.days.map((dt) => info.get(dt.id).kcal), goals = wp.days.map((dt) => info.get(dt.id).goal), used = a.dayTypes.filter((dt) => wp.days.includes(dt));
    const days = weekDaysField(a, wp, ' Toca un día para cambiar su tipo (es el mismo de Plan › Requerimientos); no cambia la etapa.');
    const head = `<div class="card-head">${chIc('bars')}<h3>Calorías de la semana</h3><span class="sub">Kcal del menú de cada día (opciones ★) según su tipo, frente a la meta de la etapa</span></div>`;
    if (!vals.some((v) => v > 0)) return `<section class="card mt16 wkc-card msum-week">${head}<div class="card-body">${days}<div class="callout small mt12">Aún no hay alimentos en las opciones principales (★) del menú.</div></div></section>`;
    const get = rc.get != null && isFinite(rc.get) ? rc.get : null, hasGoal = goals.every((g) => g != null);
    const max = Math.max(...vals, ...goals.filter((g) => g != null), get || 0) * 1.08, pc = (v) => clamp((v / max) * 100, 0, 100).toFixed(2);
    const hoy = dow(todayISO());
    const bars = wp.days.map((dt, d) => `<div class="wkc-col${d === hoy ? ' now' : ''}" title="${WEEK[d]}${d === hoy ? ' (hoy)' : ''} · ${esc(dt.name)}: ${fmt(vals[d])} kcal${goals[d] != null ? ` · meta ${fmt(goals[d])} kcal` : ''}"><span class="wkc-bar" style="height:${pc(vals[d])}%;--dc:${dcol(dt.color)}"></span>${goals[d] != null ? `<span class="wkm-goal" style="bottom:${pc(goals[d])}%"></span>` : ''}</div>`).join('');
    const ref = get != null ? `<div class="wkc-ref get up" style="bottom:${pc(get)}%"><span>${mAbbr(rc)} · ${fmt(get)}</span></div>` : '';
    const aria = `Calorías de la semana según el menú: ${wp.days.map((dt, d) => `${WEEK[d]} ${fmt(vals[d])}`).join(', ')}.`;
    const chart = `<div class="wkc" role="img" aria-label="${esc(aria)}"><div class="wkc-plot">${bars}${ref}</div>
      <div class="wkc-x" aria-hidden="true">${DOW_S.map((l, d) => (d === hoy ? `<span class="now"><b>${l}</b></span>` : `<span>${l}</span>`)).join('')}</div></div>`;
    const legend = `<div class="legend wkc-legend">${used.map((dt) => { const n = wp.days.filter((x) => x === dt).length, g = info.get(dt.id).goal;
      return `<span><i class="dot" style="background:${dcol(dt.color)};border-radius:3px;width:10px;height:10px"></i>${esc(dt.name)}: <b>${fmt(info.get(dt.id).kcal)}</b> kcal${g != null ? ` (meta ${fmt(g)})` : ''} × ${n} ${n === 1 ? 'día' : 'días'}</span>`; }).join('')}
      ${goals.some((g) => g != null) ? `<span><i class="wkm-l"></i>Meta de la etapa${ms ? ` (E${ms.i + 1})` : ''}</span>` : ''}${get != null ? `<span><i class="wkc-l get"></i>${mName(rc)}: <b>${fmt(get)}</b> kcal</span>` : ''}</div>`;
    const sum = vals.reduce((x, v) => x + v, 0), gSum = hasGoal ? goals.reduce((x, v) => x + v, 0) : null, peso = rc.e && rc.e.peso;
    const tile = (l, v, sub, c) => `<div class="target" style="--c:${c}"><div class="t-l">${l}</div><div class="t-v">${v}<small> kcal</small></div><div class="t-s">${sub}</div></div>`;
    const p = gSum ? adq(sum, gSum) : null, dGet = get != null ? sum - get * 7 : null;
    const tiles = `<div class="tg-wrap mt16"><div class="target-grid">
      ${tile('Semana según el menú', fmt(sum), `Suma de los 7 días · promedio ${fmt(sum / 7)} kcal/día`, 'var(--c-kcal)')}
      ${gSum != null ? tile('Semana según las metas', fmt(gSum), `${ms ? `E${ms.i + 1} «${esc(ms.s.tipo)}»` : 'Metas de la etapa'} · promedio ${fmt(gSum / 7)} kcal/día`, 'var(--accent)') : ''}
      ${gSum != null ? tile('Menú frente a la meta', fmtS(Math.round(sum - gSum), 0), `Adecuación <span class="adq ${adqCls(p)}">${fmt(p)}%</span>`, 'var(--accent)') : ''}
      ${dGet != null ? tile(Math.abs(dGet) < 70 ? 'Frente al mantenimiento' : dGet < 0 ? 'Déficit semanal del menú' : 'Superávit semanal del menú', fmtS(Math.round(dGet), 0), `Frente a ${rc.baseInfo ? 'mantenimiento' : 'GET'} × 7 (${fmt(get * 7)})${rc.kcalKg ? ` · ≈ ${fmtS(dGet / rc.kcalKg, 2)} kg/sem${peso ? ` (${fmtS((dGet / rc.kcalKg / peso) * 100, 2)} % del peso)` : ''}` : ''}`, 'var(--text-2)') : ''}
    </div></div>`;
    return `<section class="card mt16 wkc-card msum-week">${head}<div class="card-body">${days}${chart}${legend}${tiles}
      ${hasGoal ? '' : '<div class="callout small mt12">Faltan las metas de la etapa elegida en algún tipo de día: la semana según las metas no se puede sumar.</div>'}</div></section>`;
  }
  // ---------------- Plan de alimentación (Población general) ----------------
  // Tabla de porciones de intercambio por tiempo de comida (filas = comidas del tipo de día elegido, columnas = grupos de la
  // biblioteca) y, a la derecha, «Adecuación por tipo de día»: lo que aporta el plan de cada tipo de día frente a sus
  // requerimientos (los de la etapa elegida en «Metas de la etapa» del Menú diario), con la adecuación (95–105 %).
  // A la izquierda, qué significa la sigla de cada grupo (ppLegend), en el orden de las columnas.
  const ppLegend = (gs) => `<section class="card pp-leg" aria-label="Qué significa cada grupo de alimentos">
      <div class="card-head">${chIc('list')}<h3>Grupos de alimentos</h3></div>
      <ul>${gs.map((g) => `<li>${gChip(g.id, null, 'xs')}<span>${esc(g.name)}</span></li>`).join('')}</ul></section>`;
  // % de adecuación: verde entre 95 y 105 % (margen de aceptación), naranja hasta ±10 % y rojo fuera de eso. El color sale del
  // número que se ve (redondeado): un 94,6 % se escribe 95 % y va en verde.
  const pcCls = (p) => { const d = Math.abs(p - 100); return d <= 5 ? 'sum-ok' : d <= 10 ? 'pp-warn' : 'sum-bad'; };
  const ppPct = (v, tv, paren) => { const q = adq(v, tv), p = q == null ? null : Math.round(q); return p != null ? `<span class="adq ${pcCls(p)}" title="${Math.abs(p - 100) <= 5 ? 'Adecuado (95–105 %)' : p < 100 ? 'Bajo el requerimiento' : 'Sobre el requerimiento'}">${paren ? '(' : ''}${fmt(p)}%${paren ? ')' : ''}</span>` : ''; };
  function viewPortions(a) {
    const dt = activeDay(a), di = a.dayTypes.indexOf(dt), gs = ppGroups(), tot = ppTot(dt.meals), base = `dayTypes.${di}.meals`;
    if (!gs.length) return '<div class="callout warn">No se encontró la biblioteca de porciones de intercambio.</div>';
    // P, L y C en columnas propias (la letra sobre sus números); bajo el total, los requerimientos del tipo de día y su adecuación.
    const PLC = [['kp', 'p', 'P', 'Proteínas (g)'], ['kg', 'g', 'L', 'Lípidos (g)'], ['kcarb', 'c', 'C', 'Carbohidratos (g)']], tg = menuTargets(a, dt);
    const macs = (x, k) => `<td class="num pp-k"><b>${fmt(x.kcal)}</b></td>${PLC.map(([c, f], i) => `<td class="num pp-m${i ? '' : ' pp-m0'}"><span class="${k ? '' : c}">${fmt(x[f])}</span></td>`).join('')}`;
    const none = `<td class="num pp-k">—</td>${PLC.map((_, i) => `<td class="num pp-m${i ? '' : ' pp-m0'}">—</td>`).join('')}`;
    const adqs = ['kcal', 'p', 'g', 'c'].map((f, i) => `<td class="num ${i ? `pp-m${i === 1 ? ' pp-m0' : ''}` : 'pp-k'}">${ppPct(tot[f], tg[f]) || '—'}</td>`).join('');
    const gTitle = (g) => `${g.name} · 1 porción = ${fmt(g.kcal)} kcal · P ${fmt(g.p, 1)} g · L ${fmt(g.g, 1)} g · C ${fmt(g.c, 1)} g`;
    const fam = (g) => `style="--f:${(g.col || [])[1] || 'var(--muted)'}"`;
    const rows = dt.meals.map((m, i) => {
      const x = ppTot([m]), nm = String(m.name || '').trim() || `Comida ${i + 1}`;
      return `<tr class="pp-row">
        <td class="pp-tm"><input class="pp-name" data-bind="${base}.${i}.name" data-oneline value="${esc(m.name || '')}" placeholder="Comida ${i + 1}" autocomplete="off" aria-label="Nombre del tiempo de comida ${i + 1}" title="${esc(nm)}">
          <label class="pp-time" title="Hora (la misma del Menú diario y la Distribución)"><input data-bind="${base}.${i}.time" value="${esc(m.time || '')}" placeholder="Hora" autocomplete="off" aria-label="Hora de ${esc(nm)}">${ic('clock', 12)}</label></td>
        ${gs.map((g) => `<td class="pad0 pp-c${ppN(m, g.id) ? ' on' : ''}" ${fam(g)}>${I(`${base}.${i}.por.${g.id}`, { num: true, cls: `cell pp-in${fPor(ppN(m, g.id)).length > 3 ? ' lg' : ''}`, live: true, ph: '·', value: fPor(ppN(m, g.id)), attrs: `aria-label="${esc(nm)}: porciones de ${esc(g.name)} (${g.id})" title="${esc(gTitle(g))}"` })}</td>`).join('')}
        ${macs(x)}
        <td class="pp-x"><button class="btn xs ghost icon danger" data-action="delMeal" data-i="${i}" title="Eliminar ${esc(nm)}" aria-label="Eliminar ${esc(nm)}">${ic('x', 13)}</button></td></tr>`;
    }).join('');
    const table = `<div class="table-wrap pp-tw"><table class="t pp-t">
      <thead><tr><th class="pp-tm">Tiempo</th>${gs.map((g) => `<th class="num pp-g" title="${esc(gTitle(g))}">${gChip(g.id, null, 'xs')}</th>`).join('')}<th class="num pp-k">Kcal</th>${PLC.map(([c, , l, t], i) => `<th class="num pp-m${i ? '' : ' pp-m0'} ${c}" title="${t}">${l}</th>`).join('')}<th class="pp-x"><span class="sr-only">Eliminar</span></th></tr></thead>
      <tbody>${rows}
        <tr class="pp-new"><td class="pp-tm">${I('#ppNew.name', { cls: 'pp-name', ph: 'Nuevo tiempo…', attrs: 'autocomplete="off" aria-label="Nombre del tiempo de comida nuevo"' })}
          <label class="pp-time">${I('#ppNew.time', { ph: 'Hora', attrs: 'autocomplete="off" aria-label="Hora del tiempo de comida nuevo"' })}${ic('clock', 12)}</label></td>
          <td colspan="${gs.length + 5}"><button class="btn sm ghost pp-add" data-action="ppAddMeal">${ic('plus', 14)} Agregar tiempo de comida</button></td></tr></tbody>
      <tfoot><tr class="pp-tot"><td class="pp-tm">Total</td>${gs.map((g) => `<td class="num">${fPor(tot.n[g.id] || 0)}</td>`).join('')}${macs(tot)}<td></td></tr>
        <tr class="pp-tot pp-sub"><td class="pp-tm">Requerimientos</td><td colspan="${gs.length}">${tg.ok ? '' : `Faltan los de «${esc(dt.name)}»: anótalos en <a href="#/plan/planif">Planificación</a>`}</td>${tg.ok ? macs(tg, true) : none}<td></td></tr>
        <tr class="pp-tot pp-sub"><td class="pp-tm">Adecuación</td><td colspan="${gs.length}"></td>${tg.ok ? adqs : none}<td></td></tr></tfoot>
    </table></div>`;
    return `${porPrintRow(a)}<div class="pp-cq mt16"><div class="pp-wrap">
      ${ppLegend(gs)}
      <section class="card pp-card" aria-label="Plan de alimentación de ${esc(dt.name)}">
        <div class="card-head">${chIc('layers')}<h3>Plan de alimentación · <span class="sw" style="background:${dcol(dt.color)}"></span> ${esc(dt.name)}</h3><span class="sub">Porciones de intercambio de cada grupo por tiempo de comida</span></div>
        ${table}
        <div class="card-body small muted pp-note">Cada celda es el número de porciones del grupo (también medias: 0,5). Las kcal y los macros salen del aporte de 1 porción de cada grupo; pasa el mouse por un grupo para verlo. Los tiempos de comida son los del Menú diario de «${esc(dt.name)}»: cambiar su nombre o su hora, agregar uno o eliminarlo también lo cambia ahí.</div>
      </section>
      ${ppAdequacy(a)}
    </div></div>`;
  }
  // Hoja imprimible del Plan de alimentación: una hoja horizontal por tipo de día con porciones (apartados «por:<id>» del
  // documento, solo en Población general). Solo entran los grupos y los tiempos de comida con porciones; debajo, qué significa
  // cada sigla. Las kcal y los macros, solo con docMac (como la minuta). La usan la vista previa, el HTML y el PDF.
  const porDays = (a) => (PGX() ? a.dayTypes.filter((dt) => ppTot(dt.meals).any) : []);
  const porMac = (x) => `P ${fmt(x.p)} · L ${fmt(x.g)} · C ${fmt(x.c)}`;
  function porData(a, dt) {
    const tot = ppTot(dt.meals), t = menuTargets(a, dt), mac = docMac(a);
    return { mac, tot, gs: ppGroups().filter((g) => tot.n[g.id]),
      rows: dt.meals.map((m, i) => ({ name: String(m.name || '').trim() || `Comida ${i + 1}`, time: String(m.time || '').trim(), x: ppTot([m]) })).filter((r) => r.x.any),
      right: mac ? [t.ok ? `Requerimientos: ${fmt(t.kcal)} kcal · ${porMac(t)} g` : '', `Plan: ${fmt(tot.kcal)} kcal · ${porMac(tot)} g`].filter(Boolean) : [],
      note: `Cada número es la cantidad de porciones de ese grupo en el tiempo de comida.${docOn(a, 'inter') && ixHas(a) ? ' Los alimentos de cada grupo y cuánto es 1 porción están en «Intercambio de porciones».' : ''}` };
  }
  function porDocHtml(a, dt) {
    const d = porData(a, dt), ink = (g) => g.col[3] || g.col[2];
    const row = (cls, name, time, x) => `<tr${cls ? ` class="${cls}"` : ''}><td class="pf-m">${esc(name)}</td><td class="pf-h">${esc(time)}</td>${d.gs.map((g) => `<td class="pf-c"${x.n[g.id] ? ` style="background:${g.col[0]};color:${g.col[2]}"` : ''}>${fPor(x.n[g.id] || 0) || '–'}</td>`).join('')}${d.mac ? `<td class="pf-k">${fmt(x.kcal)}</td>${[x.p, x.g, x.c].map((v) => `<td class="pf-x">${fmt(v)}</td>`).join('')}` : ''}</tr>`;
    return `<div class="pm-head"><div><div class="pm-eyebrow">Plan de alimentación</div><h2 class="pd-h">${esc(dt.name)}</h2></div>${d.right.length ? `<div class="pm-targets">${d.right.map(esc).join('<br>')}</div>` : ''}</div>
      <table class="pf-t"><thead><tr><th class="pf-m">Tiempo de comida</th><th class="pf-h">Hora</th>${d.gs.map((g) => `<th class="pf-c" style="width:${Math.round((PF_CW(d) + 8) * 4 / 3)}px;background:${g.col[1]};color:${ink(g)}">${g.id}</th>`).join('')}${d.mac ? '<th class="pf-k">Kcal</th><th class="pf-x">P (g)</th><th class="pf-x">L (g)</th><th class="pf-x">C (g)</th>' : ''}</tr></thead>
        <tbody>${d.rows.map((r) => row('', r.name, r.time, r.x)).join('')}${row('pf-tot', 'Total del día', '', d.tot)}</tbody></table>
      <p class="pf-note">${esc(d.note)}</p>
      <div class="pf-leg"><b>Qué significa cada grupo</b><ul>${d.gs.map((g) => `<li><span class="pf-chip" style="background:${g.col[1]};color:${ink(g)}">${g.id}</span><span>${esc(g.name)}</span></li>`).join('')}</ul></div>`;
  }
  const porSheet = (a, dt, title = '') => `<div class="pf pm-scheme" style="${schemeStyle(dayScheme(dt))}">${title}${porDocHtml(a, dt)}</div>`;
  // PDF: la misma hoja. Devuelve el encabezado del tipo de día (con el destino del índice), la tabla y la lista de grupos.
  function porPdfNodes(a, dt, kit, id) {
    const d = porData(a, dt), sc = dayScheme(dt), ink = (g) => g.col[3] || g.col[2], hd = kit.dayHead('Plan de alimentación', dt.name, d.right.join('\n'));
    hd[0].columns[0].stack[0].color = sc.ink; hd[1] = landRule(2.5, sc.c, 5, 8); if (id) hd[0].columns[0].stack[1].id = id;
    const row = (name, time, x, tot) => { const f = tot ? { bold: true, fillColor: DOC.fill } : {};
      return [Object.assign({ text: name, bold: true }, f), Object.assign({ text: time, color: '#555' }, f)]
        .concat(d.gs.map((g) => (x.n[g.id] ? { text: fPor(x.n[g.id]), bold: true, alignment: 'center', fillColor: g.col[0], color: g.col[2] } : { text: '–', alignment: 'center', color: '#bbbbbb' })),
          d.mac ? [Object.assign({ text: fmt(x.kcal), alignment: 'right', bold: true }, f), ...[x.p, x.g, x.c].map((v) => Object.assign({ text: fmt(v), alignment: 'right' }, f))] : []); };
    const hc = (t, al, o = {}) => Object.assign({ text: t, bold: true, fontSize: 8.5, alignment: al, color: DOC.th, fillColor: DOC.fill }, o);
    const table = { table: { headerRows: 1, dontBreakRows: true, widths: ['*', 40].concat(d.gs.map(() => PF_CW(d)), d.mac ? [34, 27, 27, 27] : []),
      body: [[hc('Tiempo de comida', 'left'), hc('Hora', 'left')].concat(d.gs.map((g) => hc(g.id, 'center', { color: ink(g), fillColor: g.col[1] })), d.mac ? [hc('Kcal', 'right'), hc('P (g)', 'right'), hc('L (g)', 'right'), hc('C (g)', 'right')] : [])]
        .concat(d.rows.map((r) => row(r.name, r.time, r.x)), [row('Total del día', '', d.tot, true)]) },
      layout: { hLineWidth: (i, node) => (i === node.table.body.length - 1 ? 1 : 0.5), vLineWidth: () => 0.5, hLineColor: (i, node) => (i === node.table.body.length - 1 ? '#999999' : DOC.line), vLineColor: () => DOC.line, paddingLeft: () => 4, paddingRight: () => 4, paddingTop: () => 5, paddingBottom: () => 5 }, fontSize: 10 };
    const chip = (g) => ({ width: 30, table: { widths: [22], body: [[{ text: g.id, bold: true, fontSize: 7.5, alignment: 'center', color: ink(g), fillColor: g.col[1] }]] }, layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 2, paddingRight: () => 2, paddingTop: () => 1.5, paddingBottom: () => 1.5 } });
    const legRows = []; for (let i = 0; i < d.gs.length; i += 4) legRows.push([0, 1, 2, 3].map((k) => { const g = d.gs[i + k]; return g ? { columns: [chip(g), { width: '*', text: g.name, fontSize: 8.5, margin: [0, 1, 0, 0] }], columnGap: 4 } : { text: '' }; }));
    return hd.concat([table, { text: d.note, fontSize: 8.5, color: '#444', margin: [0, 6, 0, 0] },
      { unbreakable: true, margin: [0, 12, 0, 0], stack: [{ text: 'Qué significa cada grupo', bold: true, fontSize: 9.5, margin: [0, 0, 0, 5] },
        { table: { widths: ['*', '*', '*', '*'], body: legRows }, layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 8, paddingTop: () => 2, paddingBottom: () => 2 } }] }]);
  }
  // Ancho (pt) de la columna de cada grupo: hasta 80, menos si van muchos grupos (o las kcal y los macros).
  const PF_CW = (d) => Math.min(80, Math.floor(((d.mac ? 460 : 580) - d.gs.length * 8.5) / d.gs.length));
  // «Descargar PDF» de la pestaña: solo el Plan de alimentación, una hoja por cada tipo de día marcado.
  async function printPor() {
    const a = A(), days = docPorDays(a), name = a.q.nombre || 'Usuario'; if (!days.length) { toast('Marca al menos un tipo de día con porciones.'); return; }
    const title = `Plan de alimentación · ${name}`, base = `plan-de-alimentacion-${slug(name)}`;
    await savePdf({ base, images: [], okMsg: 'Plan de alimentación descargado en PDF.', failMsg: 'No se pudo descargar el plan de alimentación.',
      build: () => { const kit = pdfKit(); return Object.assign(pdfDoc(kit, title, title, days.flatMap((dt, i) => { const n = porPdfNodes(a, dt, kit); if (i) n[0].pageBreak = 'before'; return [Object.assign(n[0], { columns: [Object.assign(n[0].columns[0], { stack: [{ text: `Plan de alimentación · ${name}`, style: 'eyebrow', color: dayScheme(dt).ink }, n[0].columns[0].stack[1]] }), n[0].columns[1]] }), ...n.slice(1)]; })), { pageOrientation: 'landscape' }); },
      fallback: () => deliverDoc({ body: days.map((dt, i) => `<div class="pf-page${i ? ' pd-break' : ''}">${porSheet(a, dt)}</div>`).join(''), title, fname: `${base}.html`, what: 'Plan de alimentación descargado', fail: 'No se pudo descargar el plan de alimentación.' }) });
  }
  // Fila de la pestaña: qué tipos de día se imprimen, la vista previa y la descarga directa.
  function porPrintRow(a) {
    const ds = porDays(a), on = docPorDays(a), cur = activeDay(a), k = `por:${(on.includes(cur) ? cur : on[0] || ds[0] || cur).id}`, dl = MODE === 'sync';
    return `<div class="row mt16 ex-print no-print pp-print"><span class="small">Se imprime en «Descargar planificación»:</span>
      ${a.dayTypes.map((dt) => { const has = ds.includes(dt), o = on.includes(dt); return has ? `<label class="chip${o ? '' : ' off'}"><input type="checkbox" data-action="docPart" data-k="por:${esc(dt.id)}" ${o ? 'checked' : ''}><span class="box"></span><span class="color-dot" style="background:${dcol(dt.color)}"></span>${esc(dt.name)}</label>` : `<span class="chip off pp-nop" title="Aún no tiene porciones: no sale en el documento"><span class="color-dot" style="background:${dcol(dt.color)}"></span>${esc(dt.name)} · sin porciones</span>`; }).join('')}
      ${ds.length ? `<a class="btn sm ghost" href="#/plan/minuta" data-action="exPreview" data-k="${esc(k)}">${ic('eye', 14)} Ver en la vista previa</a>
      ${!dl || cdownloads ? `<button class="btn sm" data-action="printPor" ${on.length && !T.pdfBusy ? '' : 'disabled'} aria-busy="${T.pdfBusy ? 'true' : 'false'}">${ic('down', 14)} ${T.pdfBusy ? 'Generando PDF…' : 'Descargar PDF'}</button>` : ''}` : ''}</div>`;
  }
  function ppAdequacy(a) {
    const cur = activeDay(a), wp = weekPlan(a), ms = menuStageOf(a), cs = currentStage(a);
    const daysOf = (dt) => (wp ? wp.days.map((d, k) => (d === dt ? DOW_S[k] : '')).filter(Boolean) : []);
    const pct = ppPct;
    const item = (dt) => {
      const t = menuTargets(a, dt), x = ppTot(dt.meals), ds = daysOf(dt), dtxt = ds.length ? ds.join(' · ') : 'sin días en la semana';
      if (dt === cur) {
        const cell = (l, cls, v, tv, u) => `<div class="ppa-c"><span class="ppa-l">${l}</span><span class="ppa-v ${cls}">${fmt(v)}</span><span class="ppa-t">${t.ok ? `/ ${fmt(tv)}${u} ${pct(v, tv)}` : '/ —'}</span></div>`;
        return `<div class="ppa-on" style="--dc:${dcol(dt.color)}" aria-current="true">
          <div class="ppa-top"><span class="ppa-name"><span class="sw"></span>${esc(dt.name)}</span><span class="ppa-ed">Editando</span></div>
          <div class="ppa-days">Días: ${dtxt}</div>
          ${t.ok ? '' : `<div class="callout warn small ppa-miss">Faltan los requerimientos de «${esc(dt.name)}» en la etapa${ms ? ` E${ms.i + 1}` : ''}: anótalos en <a href="#/plan/planif">Plan › Planificación</a>.</div>`}
          <div class="ppa-grid">${cell('Kcal', 'kc', x.kcal, t.kcal, '')}${cell('Proteínas', 'kp', x.p, t.p, ' g')}${cell('Lípidos', 'kg', x.g, t.g, ' g')}${cell('Carbohidratos', 'kcarb', x.c, t.c, ' g')}</div>
          ${a.dayTypes.length > 1 ? `<div class="ppa-acts"><button class="btn xs" data-action="ppCopy">${ic('copy', 13)} Copiar a otro tipo de día</button></div>` : ''}
        </div>`;
      }
      return `<button type="button" class="ppa-row" data-action="ppDay" data-id="${dt.id}" style="--dc:${dcol(dt.color)}" title="Planificar ${esc(dt.name)}">
        <span class="ppa-name"><span class="sw"></span>${esc(dt.name)}</span><span class="ppa-days">${dtxt}</span>
        <span class="ppa-k">${x.any ? `${fmt(x.kcal)} kcal ${pct(x.kcal, t.kcal, true)}` : '<span class="muted">sin porciones</span>'}</span></button>`;
    };
    const stTxt = ms ? `Requerimientos de E${ms.i + 1} «${esc(ms.s.tipo)}», la etapa elegida en «Metas de la etapa» de un tipo de día${cs && cs.s !== ms.s ? ` <span class="pill warn">No es la vigente (E${cs.i + 1})</span>` : ''}.` : 'Aún no hay una etapa con fechas: sin requerimientos para comparar.';
    return `<section class="card pp-adq" aria-label="Adecuación por tipo de día">
      <div class="card-head">${chIc('target')}<h3>Adecuación por tipo de día</h3><span class="sub">Plan frente a los requerimientos · adecuado entre 95 y 105 %</span></div>
      <div class="card-body">
        <div class="ppa-list">${a.dayTypes.map(item).join('')}</div>
        <div class="ppa-foot"><button class="btn xs ghost" data-action="addDayType">${ic('plus', 13)} Tipo de día</button></div>
        ${wp ? `<div class="ppa-week">${weekDaysField(a, wp, ' Toca un día para cambiar su tipo (es la misma semana de Requerimientos y del Resumen del menú).')}</div>` : ''}
        <div class="small muted ppa-st">${stTxt}</div>
      </div></section>`;
  }

  function viewMenuSummary(a) {
    const ms = menuStageOf(a), cur = currentStage(a), days = a.dayTypes.map((dt) => ({ dt, t: menuTargets(a, dt), tot: dayTotals(dt) }));
    const pct = (v, t) => { const p = adq(v, t); return p != null ? `<span class="adq ${adqCls(p)}">${fmt(p)}%</span>` : '<span class="muted">—</span>'; };
    const mac = (x, d = 0) => `<td class="num kc">${fmt(x.kcal)}</td><td class="num kp">${fmt(x.p, d)}</td><td class="num kcarb">${fmt(x.c, d)}</td><td class="num kg">${fmt(x.g, d)}</td>`;
    const stageTxt = ms ? `Metas de <b>E${ms.i + 1} «${esc(ms.s.tipo)}»</b>, la etapa elegida en «Metas de la etapa» de cada tipo de día${cur && cur.s !== ms.s ? ` <span class="pill warn">No es la vigente (E${cur.i + 1})</span>` : ''}.` : 'Aún no hay una etapa con fechas: sin metas para comparar.';
    // 1) Tipos de día: total (suma de las opciones ★) frente a la meta de la etapa.
    const top = `<section class="card mt16 msum-top">
      <div class="card-head">${chIc('list')}<h3>Resumen del menú</h3><span class="sub">Total de cada tipo de día: suma de las opciones principales (★)</span></div>
      <div class="table-wrap" style="border:0;border-radius:0"><table class="t msum-t">
        <thead><tr><th>Tipo de día</th><th class="num m-hide">Comidas</th><th class="num">Kcal</th><th class="num m-hide">P (g)</th><th class="num m-hide">C (g)</th><th class="num m-hide">G (g)</th><th class="num">Meta kcal</th><th class="num"><span class="tl-full">Adecuación</span><span class="tl-short">Adec.</span></th></tr></thead>
        <tbody>${days.map(({ dt, t, tot }) => `<tr><td class="msum-dt"><span class="color-dot" style="background:${dcol(dt.color)}"></span> <b>${esc(dt.name)}</b></td><td class="num m-hide">${dt.meals.length}</td><td class="num kc">${fmt(tot.kcal)}</td><td class="num kp m-hide">${fmt(tot.p)}</td><td class="num kcarb m-hide">${fmt(tot.c)}</td><td class="num kg m-hide">${fmt(tot.g)}</td><td class="num">${t.ok ? fmt(t.kcal) : '—'}</td><td class="num">${t.ok ? pct(tot.kcal, t.kcal) : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody>
      </table></div>
      <div class="card-body small muted msum-note">${stageTxt}</div></section>`;
    // 2) Cada tipo de día: lo que aporta cada comida.
    const card = ({ dt, t, tot }) => {
      const rows = dt.meals.map((m, i) => {
        const sel = clamp(m.sel || 0, 0, Math.max(0, m.options.length - 1)), o = m.options[sel], x = o ? optTotals(o) : { kcal: 0, p: 0, c: 0, g: 0 }, empty = !o || !optLines(o).some(lineHas);
        return `<tr class="${empty ? 'msum-empty' : ''}"><td class="msum-i">${pad(i + 1)}</td>
          <td><button type="button" class="msum-meal" data-action="summaryMeal" data-day="${dt.id}" data-id="${m.id}" title="Ver ${esc(String(m.name || '').trim() || `Comida ${i + 1}`)} en el menú de ${esc(dt.name)}">${esc(String(m.name || '').trim() || `Comida ${i + 1}`)}</button>
            <div class="msum-sub">${[m.time ? esc(m.time) : '', m.options.length > 1 ? `★ Opción ${i + 1}.${sel + 1}` : '', empty ? 'sin alimentos' : ''].filter(Boolean).join(' · ')}</div></td>
          ${mac(x, 1)}<td class="num muted">${tot.kcal ? fmt((x.kcal / tot.kcal) * 100) + '%' : '—'}</td></tr>`;
      }).join('');
      const tRow = t.ok ? `<tr class="msum-meta"><td></td><td>Meta de la etapa</td>${mac(t)}<td></td></tr>
        <tr class="msum-adq"><td></td><td>Adecuación</td><td class="num">${pct(tot.kcal, t.kcal)}</td><td class="num">${pct(tot.p, t.p)}</td><td class="num">${pct(tot.c, t.c)}</td><td class="num">${pct(tot.g, t.g)}</td><td></td></tr>` : '';
      return `<section class="card msum-day">
        <div class="card-head"><span class="color-dot" style="background:${dcol(dt.color)}"></span><h3>${esc(dt.name)}</h3><span class="spacer"></span><span class="msum-kcal"><b>${fmt(tot.kcal)}</b> kcal</span></div>
        <div class="table-wrap" style="border:0;border-radius:0"><table class="t msum-t">
          <thead><tr><th></th><th>Comida</th><th class="num">Kcal</th><th class="num">P (g)</th><th class="num">C (g)</th><th class="num">G (g)</th><th class="num" title="Parte de las kcal del día"><span class="tl-full">% kcal</span><span class="tl-short">%</span></th></tr></thead>
          <tbody>${rows || '<tr><td colspan="7" class="muted center" style="padding:16px">Sin comidas.</td></tr>'}</tbody>
          <tfoot><tr><td></td><td><b>Total del día</b></td>${mac(tot)}<td class="num">${tot.kcal ? '100%' : '—'}</td></tr>${tRow}</tfoot>
        </table></div></section>`;
    };
    return `${top}${menuWeekCard(a)}<div class="msum-grid mt16">${days.map(card).join('')}</div>
      <div class="hint mt12">Cada comida aporta lo de su opción principal (★), la que cuenta en el total del día. Toca el nombre de una comida para ir a ella. El detalle de los alimentos está en cada tipo de día.</div>`;
  }

  // ---------------- Recetario (Plan › Menú diario › Recetario) ----------------
  // Copia independiente de una receta como opción de comida (lleva recipeId para saber de dónde vino).
  const recipeOption = (r) => ({ id: uid(), title: r.name || '', image: r.image || null, foods: clone(r.foods || []), notes: r.notes || '', recipeId: r.id, ...(isSteps(r) ? { steps: clone(r.steps) } : {}) });
  // Agrega la opción o a la comida m: si la comida solo tiene una opción vacía, ocupa su lugar. Queda a la vista y, con main,
  // como opción principal ★. Devuelve su posición.
  function addOptToMeal(m, o, main) {
    let k = 0;
    if (m.options.length === 1 && optEmpty(m.options[0])) { m.options = [o]; m.sel = 0; } else { m.options.push(o); k = m.options.length - 1; }
    m.active = k; if (main) m.sel = k;
    collapsed.delete(m.id); saveCollapsed();
    return k;
  }
  // Texto donde busca el recetario: nombre, tiempo de comida, notas y alimentos.
  const recipeText = (r) => normTxt([r.name, r.cat, r.notes, ...optAllLines(r).map((l) => (foodById(l.foodId) || {}).name || l.foodName || '')].join(' '));
  // Selector de recetas de una comida del Menú diario (mi: ruta de la comida). Primero, las recetas de ese tiempo de comida.
  function recipePickHtml(a, mi) {
    const m = getP(mi) || {}, all = recipesOf(), key = normTxt(m.name || '');
    const groups = recipeGroups(a, all), own = groups.filter((g) => key && normTxt(g.name) === key), rest = groups.filter((g) => !own.includes(g));
    const item = (r) => { const x = optTotals(r), foods = optLines(r).filter((l) => l.foodId || String(l.foodName || '').trim()).map((l) => (foodById(l.foodId) || {}).name || l.foodName);
      return `<button type="button" class="rp-item" data-action="pickRecipe" data-id="${r.id}" data-m="${mi}" data-text="${esc(recipeText(r))}">
        ${r.image ? `<img class="rp-img" src="${imgSrc(r.image)}" alt="" loading="lazy">` : `<span class="rp-img rp-noimg" aria-hidden="true">${ic('book', 18)}</span>`}
        <span class="rp-main"><span class="rp-name">${esc(r.name || 'Sin nombre')}${isSteps(r) ? ' <span class="opt-steps-tag">por pasos</span>' : ''}</span>
          <span class="rp-foods">${foods.length ? esc(foods.slice(0, 5).join(' · ')) + (foods.length > 5 ? ` y ${foods.length - 5} más` : '') : 'Sin alimentos'}</span></span>
        <span class="rp-mac"><b class="kc">${fmt(x.kcal)} kcal</b><span>${macTxt(x, 0)}</span>${PGX() ? `<span class="rp-por">${porChips(pgPorOf(optLines(r)), 'xs')}</span>` : ''}</span>
        <span class="rp-add">${ic('plus', 14)} Agregar</span></button>`; };
    const group = (g, mine) => `<section class="rp-group"><h4>${esc(g.name)}${mine ? ' <span class="muted">· este tiempo de comida</span>' : ''} <span class="muted">(${g.items.length})</span></h4>${g.items.map(item).join('')}</section>`;
    return `<div class="modal-head"><h3>Agregar del recetario · ${esc(m.name || 'Comida')}</h3><div class="muted small">Se agrega como opción nueva de esta comida (si la comida está vacía, ocupa su lugar). La copia es independiente de la receta.</div></div>
      <div class="modal-body">${all.length ? `
        <input class="input" type="search" data-rp-search placeholder="Buscar por nombre, alimento o nota…" aria-label="Buscar en el recetario" autocomplete="off">
        <label class="chk-line mt8"><input type="checkbox" id="m-main"> Usarla como opción principal (★, la que cuenta en el total del día)</label>
        <div class="rp-list mt12">${own.map((g) => group(g, true)).join('')}${rest.map((g) => group(g, false)).join('')}</div>
        <div class="muted center rp-none" hidden>Ninguna receta coincide con la búsqueda.</div>`
        : `<div class="muted">El recetario está vacío. En cualquier opción del menú, pulsa <b>«Guardar en recetario»</b> para guardarla; después podrás agregarla aquí en cualquier comida.</div>`}</div>
      <div class="modal-foot"><button class="btn ghost" data-action="closeModal">Cancelar</button></div>`;
  }
  // Filtra el selector de recetas mientras se escribe (sin redibujar el modal).
  function filterRecipePick(q) {
    const s = normTxt(String(q || '').trim()), root = $('#modal-root'); if (!root) return;
    let any = false;
    root.querySelectorAll('.rp-group').forEach((g) => { let n = 0; g.querySelectorAll('.rp-item').forEach((it) => { const on = !s || it.dataset.text.includes(s); it.hidden = !on; if (on) n++; }); g.hidden = !n; if (n) any = true; });
    const none = root.querySelector('.rp-none'); if (none) none.hidden = any;
  }
  // Pregunta del peak week de un botón (data-i = etapa, data-q = id) y foco en su campo al editarla.
  const qaOf = (el) => pwQAOf(stagesOf(A())[+el.dataset.i]).find((x) => x.id === el.dataset.q) || null;
  const qaFocus = (id, f) => setTimeout(() => { const t = document.querySelector(`.qa-item[data-qa="${id}"] [data-qa-f="${f}"]`); if (t) { t.scrollIntoView({ block: 'center' }); t.focus({ preventScroll: true }); } }, 0);
  // Después de redibujar, devuelve el foco al botón equivalente (o, si quedó desactivado en un extremo, a su par).
  function refocus(sel, alt) {
    setTimeout(() => { const b = document.querySelector(sel); const t = b && !b.disabled ? b : alt ? [...document.querySelectorAll(alt)].find((x) => !x.disabled) : null; if (t) t.focus({ preventScroll: true }); }, 0);
  }
  // Recetas guardadas desde las opciones del menú («Guardar en recetario»), agrupadas por tiempo de comida.
  // El recetario es del coach (S.recipes): sirve para todos los atletas. Cada receta guarda una copia de la opción
  // (nombre, imagen, alimentos y notas) y se agrega como opción nueva en cualquier comida de cualquier tipo de día.
  // En Población general, su propio recetario (S.pg.recipes): sus recetas usan su base de alimentos.
  const recipesOf = () => (PGX() ? (Array.isArray(S.pg.recipes) ? S.pg.recipes : (S.pg.recipes = [])) : Array.isArray(S.recipes) ? S.recipes : (S.recipes = []));
  const RECP = () => (PGX() ? '@pg.recipes' : '@recipes'); // ruta del recetario en los campos
  // Imagen de una opción para la minuta y los documentos: la suya o, si no tiene, la de su receta (la que se agregó desde el
  // Recetario, recipeId, o la que se guardó en él desde esta opción, srcOpt). Así una imagen que se suma a la receta después
  // también se ve en la minuta. Solo se lee: no cambia los datos.
  function optImage(o) {
    if (!o) return null;
    if (o.image) return o.image;
    const rs = recipesOf(), r = (o.recipeId && rs.find((x) => x.id === o.recipeId)) || rs.find((x) => x.srcOpt && x.srcOpt === o.id);
    return (r && r.image) || null;
  }
  const recCat = (r) => String(r.cat || '').trim() || 'Sin tiempo de comida';
  const normTxt = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Tiempos de comida conocidos: los de las comidas del atleta (en el orden de sus tipos de día) y los de las recetas.
  function recipeCatList(a) {
    const out = [], add = (n) => { n = String(n || '').trim(); if (n && !out.some((x) => normTxt(x) === normTxt(n))) out.push(n); };
    (a.dayTypes || []).forEach((dt) => dt.meals.forEach((m) => add(m.name)));
    recipesOf().forEach((r) => add(r.cat));
    return out;
  }
  // Grupos del recetario: en el orden de las comidas del atleta; los demás, alfabéticos; al final, «Sin tiempo de comida».
  function recipeGroups(a, list) {
    const order = recipeCatList(a), g = new Map();
    list.forEach((r) => { const c = recCat(r), key = normTxt(c); if (!g.has(key)) g.set(key, { name: c, items: [] }); g.get(key).items.push(r); });
    const idx = (x) => { const i = order.findIndex((o) => normTxt(o) === normTxt(x.name)); return x.name === 'Sin tiempo de comida' ? 1e6 : i < 0 ? 1e3 : i; };
    return [...g.values()].sort((x, y) => idx(x) - idx(y) || x.name.localeCompare(y.name, 'es'));
  }
  // Editor de una receta en el recetario: nombre, tiempo de comida, imagen, alimentos (la misma tabla del Menú diario, o las
  // listas de una opción por pasos) y notas. Los cambios se guardan solos, como en el Menú diario; las comidas donde ya se
  // agregó la receta no cambian (cada una tiene su copia).
  function recipeEditor(a, r) {
    const rp = `${RECP()}.${recipesOf().indexOf(r)}`, tot = optTotals(r), cats = recipeCatList(a);
    const paste = clip && clip.kind === 'food' && !isSteps(r) ? `<button class="btn sm" data-action="pasteLine" data-p="${rp}" title="Pegar: ${esc(clip.label)}">${ic('paste', 14)} Pegar alimento</button>` : '';
    return `<section class="card mt16 rec-edit" id="rec-edit" data-rec="${r.id}">
      <div class="card-head">${chIc('book')}<h3>Editar receta</h3><span class="spacer"></span>
        <button class="btn sm primary" data-action="recipeDone">${ic('check', 14)} Listo</button></div>
      <div class="meal-body">
        <div class="callout small">Los cambios se guardan solos. Las comidas donde ya agregaste esta receta no cambian: cada una tiene su propia copia.</div>
        <div class="rec-edit-top">
          ${F('Nombre de la receta', I(`${rp}.name`, { ph: 'Ej.: Avena con yogur, plátano y pan con huevo', attrs: 'aria-label="Nombre de la receta"' }))}
          ${F('Tiempo de comida', I(`${rp}.cat`, { ph: 'Ej.: Desayuno', attrs: 'list="rec-cats" aria-label="Tiempo de comida" autocomplete="off"' }) + `<datalist id="rec-cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`, 'El recetario agrupa las recetas por tiempo de comida.')}
        </div>
        ${r.image ? `<div class="img-drop img-has"><img src="${imgSrc(r.image)}" alt="Imagen de la receta"><div class="img-actions">${filePick(`${rp}.image`, false, 'btn xs', `${ic('image', 13)} Cambiar`)}<button class="btn xs danger" data-action="clearImage" data-p="${rp}.image">${ic('trash', 13)} Quitar</button></div></div>`
          : filePick(`${rp}.image`, false, 'img-drop', `<div class="img-cta">${ic('image', 22)}<span>Agregar imagen de la preparación</span><span class="small">JPG, PNG o foto de la cámara · se optimiza automáticamente</span></div>`)}
        ${isSteps(r) ? stepsEditor(r, rp, null, tot) : foodsTable(rp, r, tot, '', paste)}
        ${F('Notas', TA(`${rp}.notes`, { rows: 4, ph: 'Preparación, reemplazos, indicaciones…' }))}
        <div class="row rec-edit-foot"><button class="btn sm" data-action="recipeToMeal" data-id="${r.id}">${ic('plus', 14)} Agregar a una comida</button><span class="spacer"></span>
          <button class="btn sm primary" data-action="recipeDone">${ic('check', 14)} Listo</button></div>
      </div></section>`;
  }
  function viewRecetario(a) {
    const all = recipesOf();
    const ed = T.recEdit && all.find((r) => r.id === T.recEdit);
    if (ed) return recipeEditor(a, ed);
    if (!all.length) return `<div class="card empty mt16"><div class="e-ic">${ic('book', 30)}</div><h2>El recetario está vacío</h2>
      <p>Arma una comida en el menú de un tipo de día y, en esa opción, pulsa <b>«Guardar en recetario»</b>. Quedará aquí, ordenada por tiempo de comida, lista para agregarla en cualquier comida de cualquier tipo de día (también de otros atletas).</p>
      <div class="row mt16" style="justify-content:center"><button class="btn primary" data-action="menuView" data-v="dia">${ic('menu', 14)} Ir a las comidas</button></div></div>`;
    const q = normTxt(String(T.recipeQ || '').trim()), cf = T.recipeCat || '';
    const groupsAll = recipeGroups(a, all);
    const hit = (r) => (!cf || normTxt(recCat(r)) === cf) && (!q || normTxt([r.name, r.cat, r.notes, ...optAllLines(r).map((l) => (foodById(l.foodId) || {}).name || l.foodName || '')].join(' ')).includes(q));
    const shown = all.filter(hit), groups = recipeGroups(a, shown);
    const card = (r) => {
      const t = optTotals(r), foods = optLines(r).filter((l) => l.foodId || String(l.foodName || '').trim());
      const pg = PGX(), fl = foods.slice(0, 6).map((l) => { const f = foodById(l.foodId), nm = f ? f.name : l.foodName, k = num(l.porciones), pn = k ? `${fPor(Math.round(k * 100) / 100)} ${k === 1 ? 'porción' : 'porciones'}` : '';
        if (pg) { const qty = pgQty(l); return `<li class="rec-pgl">${f ? gChip(f.grp, null, 'xs') : ''}<span>${esc(nm)}${qty ? ` <span class="muted">· ${esc(qty)}</span>` : ''}${f && pn ? ` <span class="muted">· ${pn}</span>` : ''}</span></li>`; }
        const qty = String(l.cantidad || '').trim() || pn;
        return `<li>${esc(nm)}${qty ? ` <span class="muted">· ${esc(qty)}</span>` : ''}</li>`; }).join('');
      const pc = pg ? porChips(pgPorOf(optLines(r)), 'xs') : '';
      return `<article class="card rec-card" data-rec="${r.id}">
        ${r.image ? `<img class="rec-img" src="${imgSrc(r.image)}" alt="${esc(r.name || 'Receta')}">` : `<div class="rec-img rec-noimg" aria-hidden="true">${ic('book', 24)}</div>`}
        <div class="rec-body">
          <div class="rec-name">${esc(r.name || 'Sin nombre')}${isSteps(r) ? ' <span class="opt-steps-tag">por pasos</span>' : ''}</div>
          <div class="rec-mac"><span class="kc"><b>${fmt(t.kcal)}</b> kcal</span><span>${macTxt(t, 0)}</span></div>
          ${pc ? `<div class="rec-por" title="Porciones de intercambio de la receta, por grupo">${pc}</div>` : ''}
          ${fl ? `<ul class="rec-foods">${fl}${foods.length > 6 ? `<li class="muted">y ${foods.length - 6} más…</li>` : ''}</ul>` : '<div class="muted small">Sin alimentos.</div>'}
          ${String(r.notes || '').trim() ? `<div class="rec-notes">${esc(String(r.notes).trim().slice(0, 180))}${String(r.notes).trim().length > 180 ? '…' : ''}</div>` : ''}
        </div>
        <div class="rec-actions">
          <button class="btn sm primary" data-action="recipeToMeal" data-id="${r.id}">${ic('plus', 14)} Agregar a una comida</button>
          <button class="btn sm ghost" data-action="editRecipe" data-id="${r.id}" title="Editar alimentos, notas, nombre, tiempo de comida e imagen">${ic('edit', 14)} Editar</button>
          <button class="btn sm ghost icon danger" data-action="delRecipe" data-id="${r.id}" title="Eliminar del recetario" aria-label="Eliminar ${esc(r.name || 'receta')} del recetario">${ic('trash', 14)}</button>
        </div></article>`;
    };
    return `<div class="rec-head mt16">
        <div class="muted small">${all.length} ${all.length === 1 ? 'receta' : 'recetas'} en ${groupsAll.length} ${groupsAll.length === 1 ? 'tiempo de comida' : 'tiempos de comida'}. Es tu recetario: sirve para todos tus ${PGX() ? 'usuarios de Población general (es aparte del de los atletas, porque usa su propia base de alimentos)' : 'atletas'}. Al agregar una receta a una comida queda como opción nueva e independiente.</div>
        <div class="rec-filters">
          ${I('#recipeQ', { live: true, ph: 'Buscar por nombre, alimento o nota…', attrs: 'aria-label="Buscar en el recetario"' })}
          ${SEL('#recipeCat', [['', 'Todos los tiempos de comida'], ...groupsAll.map((g) => [normTxt(g.name), `${g.name} (${g.items.length})`])], { attrs: 'aria-label="Tiempo de comida"' })}
        </div>
      </div>
      ${groups.length ? groups.map((g) => `<section class="rec-group mt16"><div class="rec-group-head"><h3>${esc(g.name)}</h3><span class="sub">${g.items.length} ${g.items.length === 1 ? 'receta' : 'recetas'}</span></div>
        <div class="rec-grid">${g.items.map(card).join('')}</div></section>`).join('')
        : '<div class="card mt16"><div class="card-body muted center">Ninguna receta coincide con la búsqueda.</div></div>'}`;
  }

  // ---------------- Seguimiento ----------------
  function viewSeg() {
    const a = A(), tab = a.ui.trackTab || 'panel';
    const v = { panel: segPanel, diario: segDaily, semanal: segWeekly, guia: segGuide };
    return (v[tab] || segPanel)(a);
  }

  // Semanas de una etapa (las suyas, desde su fecha inicial). La primera etapa lleva antes su semana previa.
  function stageWeeks(a, s) {
    const tl = timeline(a), out = [];
    tl.forEach((w, k) => { if (w.s === s || (w.pre && w.forS === s)) out.push(k); });
    return out;
  }
  // Promedio de un dato diario dentro de las fechas de la etapa y cuántos días lo tienen.
  function stageDaily(a, s, fn) {
    const dly = a.tracking.daily || {}, vals = Object.keys(dly).filter((d) => d >= s.inicio && d <= s.fin).map((d) => fn(dly[d] || {})).filter((v) => v != null && isFinite(v));
    return { avg: vals.length ? mean(vals) : null, n: vals.length };
  }
  // Etapa que se consulta en Seguimiento: la misma para el Panel, el Registro diario y el Seguimiento semanal (a.ui.panelStage).
  // Devuelve las etapas con fechas, la elegida (por defecto la vigente) y sus semanas. Con withNone, también las semanas
  // del registro que no pertenecen a ninguna etapa, para que sus datos no queden ocultos.
  function trackScope(a, withNone) {
    const dated = stagesOf(a).map((s, i) => ({ s, i })).filter((x) => stageDated(x.s)), N = weekCount(a), tl = timeline(a);
    const all = Array.from({ length: N + 1 }, (_, k) => k), orphan = dated.length ? all.filter((k) => tl[k].gap) : [];
    if (!dated.length) return { dated, orphan, sel: null, none: false, ks: all };
    if (withNone && a.ui.panelStage === '__none' && orphan.length) return { dated, orphan, sel: null, none: true, ks: orphan };
    const sel = dated.find((x) => x.s.id === a.ui.panelStage) || currentStage(a) || dated[0];
    return { dated, orphan, sel, none: false, ks: stageWeeks(a, sel.s) };
  }
  const STAGE_ST = { now: 'en curso', next: 'próxima', done: 'terminada' };
  function stageSelect(a, sc, withNone) {
    if (!sc.dated.length) return '';
    return `<div class="row stage-pick"><span class="label">Etapa a consultar</span>
      <select class="select" data-bind="ui.panelStage" aria-label="Etapa a consultar">${sc.dated.map((x) => `<option value="${x.s.id}" ${sc.sel && x.s === sc.sel.s ? 'selected' : ''}>E${x.i + 1} · ${esc(x.s.tipo)} · ${fmtDate(x.s.inicio, true)} – ${fmtDate(x.s.fin, true)} (${STAGE_ST[stageState(x.s)]})</option>`).join('')}
        ${withNone && sc.orphan.length ? `<option value="__none" ${sc.none ? 'selected' : ''}>Sin etapa · ${sc.orphan.length} ${sc.orphan.length === 1 ? 'semana' : 'semanas'}</option>` : ''}</select></div>`;
  }
  // Rango de fechas de una semana: «28/09 – 04/10».
  const weekRangeTxt = (a, k, y) => { const w = wkOf(a, k); return `${fmtDate(w.start, y)} – ${fmtDate(w.end, y)}`; };
  const noStagesNote = (a, sc) => (sc.dated.length || isClientView() ? '' : `<div class="callout small" style="margin-bottom:12px">Aún no hay etapas con objetivo y fechas: se muestran todas las semanas. Defínelas en <a href="#/plan/planif">Plan › Planificación</a> para consultar el seguimiento por etapa.</div>`);
  // Cómo va una etapa en el Panel. Manda la media de 7 días al último pesaje de la etapa frente a los 7 días anteriores.
  // Ganancia por nivel y recuperación se evalúan por semana (ritmo al mes / aumento acumulado): manda la última semana
  // de la etapa, hasta hoy, con el mínimo de pesajes (o con alguno). La semana de ajuste tampoco se evalúa en el panel.
  // sk: semanas de la etapa (sin la previa); kRef: la semana de referencia; kEval: la que se evalúa en ganancia y recuperación.
  function stageNow(a, s) {
    const sk = stageWeeks(a, s).filter((k) => wkOf(a, k).s === s), cw = currentWeek(a), stt = stageState(s), loss = stageKind(s) === 'loss';
    const ro = stt === 'next' ? null : rolling7(a, s);
    const kRef = ro && ro.k >= 0 ? ro.k : sk.includes(cw) ? cw : stt === 'done' ? sk[sk.length - 1] : sk[0];
    const r = loss ? weekRange(a, kRef) : null, b = loss ? null : buscado(a, kRef);
    let st = stt === 'next' ? { key: 'none', label: 'Aún no empieza', msg: `Esta etapa empieza el ${fmtDate(s.inicio)}. Registra igual la semana previa: es la base para comparar la semana 1.` }
      : !ro ? { key: 'none', label: 'Sin pesajes', msg: 'Aún no hay pesajes en esta etapa.' }
      : !ro.ok ? { key: 'none', label: 'Faltan pesajes', msg: `La media de 7 días necesita al menos ${ro.m} pesajes en los últimos 7 días y en los 7 anteriores (hay ${ro.nA} y ${ro.nB}).${ro.pct == null ? ' Tampoco hay pesajes en las 4 semanas anteriores para comparar.'
        : `${ro.gap > 1 ? ` Como no hay pesajes en los 7 días anteriores, se comparó con el promedio de hace ${ro.gap} semanas, llevado a cambio por semana.` : ''} Con los datos que hay, el cambio es ${fmtS(ro.pct)} %: tómalo como referencia${((j) => (j.key !== 'none' ? ` (con estos datos quedaría «${j.label}»)` : ''))(judge(a, ro.pct, r, b, s))}.`}` }
      : judge(a, ro.pct, r, b, s);
    const kind = isGainLvl(s) ? 'gain' : stageKind(s) === 'rec' ? 'rec' : loss ? 'loss' : 'signed';
    const skPast = sk.filter((k) => wkOf(a, k).start <= todayISO()).reverse();
    const kEval = skPast.find((k) => weekWeights(a, k).length >= minWeighs(s)) ?? skPast.find((k) => weekWeights(a, k).length);
    if (stt !== 'next' && (kind === 'gain' || kind === 'rec') && kEval != null) st = status(a, kEval);
    else if (ro && ro.k >= 0 && adjWeek(a, wkOf(a, ro.k))) st = status(a, ro.k);
    return { sk, cw, stt, loss, ro, kRef, r, b, st, kind, kEval };
  }
  // Peso de partida de una etapa: el inicial anotado o, si no está, el promedio de los 7 días previos (o el de su primera semana).
  function stageP0(a, s, sk) {
    const own = num(s.pesoInicial), pre = weightsIn(a, addDays(s.inicio, -7), addDays(s.inicio, -1)), w1 = sk.length ? weekWeights(a, sk[0]) : [];
    const p0 = own ?? (pre.length ? mean(pre) : w1.length ? mean(w1) : null);
    return { p0, src: own != null ? 'peso inicial de la etapa' : pre.length ? 'promedio de los 7 días previos' : 'promedio de su primera semana',
      short: p0 == null ? '' : own != null ? 'anotado en la etapa' : pre.length ? 'media 7 días previos' : 'media de su 1.ª semana' };
  }
  // Fila de una semana en las tablas del Panel (por etapa y todo el proceso).
  // % logrado de una semana: con rango de pérdida (rg), una mini barra con el rango rayado y un punto con el color del
  // estado (0 a la izquierda; más pérdida, más a la derecha); sin rango, la pastilla de siempre.
  function logBar(rg, wl, ws) {
    if (!rg) return `<span class="pill ${pillCls[ws.key]}" title="${esc(ws.msg)}">${fmtS(wl)}%</span>`;
    const mx = Math.max(rg.max * 1.6, -wl + 0.15, 1.2), p = (v) => ((v / mx) * 100).toFixed(1);
    return `<span class="bul" title="${esc(`${ws.msg} Rango: ${pctTxt(rg.min)} – ${pctTxt(rg.max)} % de pérdida por semana.`)}"><span class="bul-t" aria-hidden="true"><i class="rg" style="left:${p(rg.min)}%;width:${p(rg.max - rg.min)}%"></i><i class="mk ${pillCls[ws.key]}" style="left:${p(clamp(-wl, 0, mx))}%"></i></span><span class="bul-v">${fmtS(wl)}%</span></span>`;
  }
  function panelWeekRow(a, k, cw) {
    const w = wkOf(a, k), n = weekWeights(a, k).length, avg = n ? weekAvg(a, k) : null, wl = logrado(a, k), ws = status(a, k), stp = weekSteps(a, k), wa = weekField(a, k, 'adh');
    const np = ((w.s && w.s.diasPeso) || []).length;
    return `<tr class="${k === cw ? 'today' : ''}"><td class="lbl nowrap">${weekLabel(a, k)}${k === cw ? ' <span class="pill gold">Actual</span>' : ''}</td>
      <td class="nowrap">${weekRangeTxt(a, k, true)}</td>
      <td class="num"><b>${avg != null ? fmt(avg, 2) : '—'}</b></td><td class="num nowrap">${w.pre || (!w.s && !w.legacy) ? '' : metaTxt(a, k)}</td>
      <td class="num nowrap">${wl != null ? `${logBar(weekRange(a, k), wl, ws)}${partialTag(a, k, 'div')}${rateNote(a, k)}` : '—'}</td>
      <td class="nowrap">${w.pre ? '<span class="muted small">Base de la semana 1</span>' : `<span class="pill ${pillCls[ws.key]}" title="${esc(ws.msg)}">${esc(ws.label)}</span>`}</td>
      <td class="num">${n}${np && !w.pre ? `<span class="muted"> / ${np}</span>` : ''}</td>
      <td class="num">${stp != null ? fmt(stp) : '—'}</td><td class="num">${wa.avg != null ? fmt(wa.avg, 1) : '—'}</td></tr>`;
  }
  const panelWeekHead = (meta) => `<thead><tr><th>Semana</th><th>Fechas</th><th class="num">Peso prom. (kg)</th><th class="num">${meta}</th><th class="num">% logrado</th><th>Estado</th><th class="num">Pesajes</th><th class="num">Pasos prom.</th><th class="num">Adherencia</th></tr></thead>`;
  // Informe en PDF de lo que se ve en el Panel (la etapa o todo el proceso), para enviarlo al cliente.
  const segPdfBtn = (a) => (MODE === 'sync' && !cdownloads ? '' : `<button class="btn sm" data-action="segPdf" ${T.pdfBusy ? 'disabled' : ''} aria-busy="${T.pdfBusy ? 'true' : 'false'}" title="${a.ui.panelAll ? 'Todo el proceso' : 'La etapa que se consulta'}: resumen, gráfico y semanas en un PDF para enviar al cliente (sin las indicaciones para el coach).">${ic('down', 14)} ${T.pdfBusy ? 'Generando PDF…' : 'Descargar PDF'}</button>`);
  // Qué se consulta en el Panel: una etapa (a.ui.panelStage) o todo el proceso (a.ui.panelAll).
  // Cifras clave en franja (Panel y Resumen del atleta): etiqueta, cifra, una ayuda visual opcional (pastilla de
  // variación, semanas en segmentos o escala en puntos) y la explicación en texto pequeño.
  const kpiCell = (lab, val, note, extra = '') => `<div class="kpi"><div class="k-label">${lab}</div><div class="k-value">${val}</div>${extra}<div class="k-note">${note}</div></div>`;
  const dpill = (txt, cls = '') => `<span class="dpill${cls ? ' ' + cls : ''}">${txt}</span>`;
  // Escala 0–5 en puntos: llenos hasta el promedio (medio punto si queda a mitad).
  const dscale = (x) => (x.avg == null ? '' : `<div class="dscale" style="--sc:${scaleColor(x.avg, 0, 5)}" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => `<i class="${x.avg >= i - 0.25 ? 'on' : x.avg >= i - 0.75 ? 'half' : ''}"></i>`).join('')}</div>`);
  // Semanas (o etapas) en segmentos: las pasadas llenas y la actual rayada.
  const wkSeg = (n, cur, done = cur) => `<div class="wk-seg" aria-hidden="true">${Array.from({ length: n }, (_, j) => `<i class="${j < done ? 'done' : j === cur ? 'cur' : ''}"></i>`).join('')}</div>`;
  const panelModeSeg = (a) => `<div class="seg sm" role="group" aria-label="Qué consultar en el Panel">${[['stage', 'Por etapa'], ['all', 'Todo el proceso']].map(([k, l]) => { const on = (a.ui.panelAll ? 'all' : 'stage') === k;
    return `<button class="${on ? 'active' : ''}" aria-pressed="${on}" data-action="panelMode" data-v="${k}">${l}</button>`; }).join('')}</div>`;
  // Panel del seguimiento: se consulta por etapa (las de Plan › Planificación, con sus fechas) o todo el proceso.
  // ---- Peso inicial frente al peso de un día (Panel: por etapa y todo el proceso; informe en PDF) ----
  // Por defecto, el último pesaje hasta hoy (en una etapa terminada, el último de la etapa); con las flechas, cualquier
  // otro pesaje (T.wdDay = { k, d, v }, transitorio: se olvida al cambiar de vista o al recargar). El cambio va como
  // pérdida o ganancia y se compara con lo esperado a esa fecha y al final de la etapa según su meta (expectedAt, la
  // misma franja del gráfico). En todo el proceso parte del peso inicial de E1 y la meta es la de la etapa de ese día.
  // El peso de un solo día varía (agua, sal, comida): las etapas se siguen evaluando con la media de 7 días.
  function wdDays(a, d0, d1) { const dly = a.tracking.daily || {}; return Object.keys(dly).filter((d) => d >= d0 && d <= d1 && num(dly[d].peso) != null).sort(); }
  function wdCtx(a) {
    const dated = stagesOf(a).map((s, i) => ({ s, i })).filter((x) => stageDated(x.s)); if (!dated.length) return null;
    let C;
    if (a.ui.panelAll) {
      const P = processWeight(a, dated);
      C = { all: true, P, dated, s: P.first.s, i: P.first.i, key: `${a.id}|all`, days: P.begun ? wdDays(a, P.first.s.inicio, P.end) : [], p0: P.P0, p0short: P.p0short };
    } else {
      const sel = trackScope(a, false).sel, s = sel.s, lim = todayISO() < s.fin ? todayISO() : s.fin, p = stageP0(a, s, stageNow(a, s).sk);
      C = { all: false, dated, s, i: sel.i, key: `${a.id}|${s.id}`, days: stageState(s) === 'next' ? [] : wdDays(a, s.inicio, lim), p0: p.p0, p0short: p.short };
    }
    if (!C.days.length || C.p0 == null) return null;
    const want = T.wdDay && T.wdDay.k === C.key ? T.wdDay.d : null;
    C.j = C.days.includes(want) ? C.days.indexOf(want) : C.days.length - 1; C.d = C.days[C.j];
    return C;
  }
  // Etapa que contiene un día (si dos se tocan, la que empezó después).
  const wdStageOf = (dated, d) => dated.filter((x) => d >= x.s.inicio && d <= x.s.fin).sort((x, y) => (x.s.inicio < y.s.inicio ? 1 : -1))[0] || null;
  // Peso del día d frente a p0 en la etapa s: kg, %, el cambio en el sentido de la meta (x: pérdida o ganancia, positivo =
  // hacia la meta), lo esperado a esa fecha (eD) y al final (eF) en el mismo sentido, el estado y el ritmo promedio.
  function wdEval(a, s, p0, d) {
    const r2 = (v) => Math.round(v * 100) / 100, pD = num(dailyOf(a, d).peso), dk = r2(r2(pD) - r2(p0)), pct = (dk / r2(p0)) * 100;
    const kind = stageKind(s), lvl = isGainLvl(s), obj = stageTarget(s);
    const up = kind === 'gain' || kind === 'rec' || (kind === 'signed' && obj != null && obj > 0), dn = kind === 'loss' || (kind === 'signed' && obj != null && obj < 0);
    const sg = up ? 1 : -1, x = sg * pct, toPct = (w) => (w / p0 - 1) * 100;
    const band = (e) => { if (!e) return null; if (e.v != null) return { v: toPct(e.v) }; const lo = sg * toPct(sg > 0 ? e.lo : e.hi), hi = sg * toPct(sg > 0 ? e.hi : e.lo);
      return Math.abs(hi - lo) < 1e-9 && Math.abs(lo) < 1e-9 ? null : { lo: Math.min(lo, hi), hi: Math.max(lo, hi) }; };
    const eD = band(expectedAt(a, s, p0, d)), eF = band(expectedAt(a, s, p0, s.fin));
    const st = !eD || eD.lo == null ? null : x < eD.lo - 1e-9 ? { key: 'slow', label: kind === 'rec' ? 'Bajo lo esperado' : 'Más lento de lo esperado' }
      : x > eD.hi + 1e-9 ? { key: 'warn', label: kind === 'rec' ? 'Sobre la meta' : 'Más rápido de lo esperado' } : { key: 'ok', label: 'Dentro de lo esperado' };
    const n = daysBetween(s.inicio, d), rate = n >= 7 ? (Math.pow(r2(pD) / r2(p0), (lvl ? SEM_MES * 7 : 7) / n) - 1) * 100 : null;
    const dir = kind === 'rec' ? 'Aumento' : up ? 'Ganancia' : dn ? 'Pérdida' : '';
    return { s, p0, pD, dk, pct, x, kind, lvl, up, dn, eD, eF, st, n, rate, dir };
  }
  const wdPv = (v) => `${pctTxt(Math.round(Math.abs(v) * 10) / 10)} %`;
  const wdWord = (pct) => (Math.abs(pct) < 0.05 ? 'Sin cambio' : `${pct < 0 ? 'Pérdida' : 'Ganancia'} ${wdPv(pct)}`);
  const wdRng = (e) => (e.v != null ? `${fmtS(e.v, 1)}\u00a0%` : `${pctTxt(Math.round(e.lo * 10) / 10)}\u00a0–\u00a0${wdPv(e.hi).replace(' ', '\u00a0')}`);
  const wdMetaNote = (E) => (E.up || E.dn ? `${E.kind === 'rec' ? 'Aumento' : E.up ? 'Ganancia' : 'Pérdida'} esperada según ${E.kind === 'loss' ? 'el rango' : E.lvl ? 'el ritmo' : 'la meta'} de la etapa: ${stageMetaShort(E.s)}.` : `Meta de la etapa: ${stageMetaShort(E.s)}.`);
  const durTxt = (n) => { const w = Math.floor(n / 7), r = n % 7; return w ? `${w} ${w === 1 ? 'semana' : 'semanas'}${r ? ` y ${r} ${r === 1 ? 'día' : 'días'}` : ''}` : `${n} ${n === 1 ? 'día' : 'días'}`; };
  const dayShort = (d) => `${WEEK[dow(d)].slice(0, 3).toLowerCase()} ${fmtDate(d, true)}`;
  // Frente al objetivo: barra con lo esperado a la fecha (rayado), la meta al final y un punto con lo que lleva.
  function wdGoal(E, d) {
    const { eD, eF, st, pct, kind } = E;
    if (eD && eD.lo != null) {
      const x = E.x, lo = Math.min(0, x), hiV = Math.max(eF && eF.lo != null ? eF.hi : eD.hi, eD.hi, x) * 1.12 + 0.2, span = hiV - lo, p = (v) => ((v - lo) / span) * 100;
      return `<div class="wd-st"><span class="st-dot ${st.key}" aria-hidden="true"></span>${st.label}</div>
        <div class="wd-bar" aria-hidden="true">${eF && eF.lo != null ? `<i class="end" style="left:${p(eF.lo).toFixed(1)}%;width:${(p(eF.hi) - p(eF.lo)).toFixed(1)}%"></i>` : ''}<i class="rg" style="left:${p(eD.lo).toFixed(1)}%;width:${Math.max(p(eD.hi) - p(eD.lo), 0.8).toFixed(1)}%"></i>${lo < 0 ? `<i class="zero" style="left:${p(0).toFixed(1)}%"></i>` : ''}<i class="mk ${st.key}" style="left:${p(x).toFixed(1)}%"></i></div>
        <div class="wd-leg"><span title="Esperado al ${fmtDate(d)}"><i class="sw rg"></i>A la fecha: ${wdRng(eD)}</span>${eF && eF.lo != null ? `<span title="Al final de la etapa, el ${fmtDate(E.s.fin)}"><i class="sw end"></i>Al final (${fmtDate(E.s.fin, true)}): ${wdRng(eF)}</span>` : ''}</div>`;
    }
    if (eD && eD.v != null) {
      const df = pct - eD.v;
      return `<div class="wd-leg"><span>Esperado al ${fmtDate(d, true)}: ${fmtS(eD.v, 1)} %${eF && eF.v != null ? ` · al final: ${fmtS(eF.v, 1)} %` : ''}</span><span>${Math.abs(df) < 0.05 ? 'Igual a lo esperado' : `${pctTxt(Math.round(Math.abs(df) * 10) / 10)} pp ${df > 0 ? 'sobre' : 'bajo'} lo esperado`}</span></div>`;
    }
    return `<div class="wd-leg"><span class="wd-wrap">${kind === 'loss' ? 'Elige el rango de pérdida' : E.lvl ? 'Elige el ritmo de ganancia' : 'Define la meta'} de la etapa en Plan › Planificación para compararlo.</span></div>`;
  }
  function wdCard(a) {
    const C = wdCtx(a); if (!C) return '';
    const { all, s, i, d, j, days, p0, p0short } = C, today = d === todayISO(), last = j === days.length - 1;
    const ds = all ? wdStageOf(C.dated, d) : { s, i }, dp0 = ds ? (all ? stageP0(a, ds.s, stageNow(a, ds.s).sk).p0 : p0) : null;
    const E = ds && dp0 != null ? wdEval(a, ds.s, dp0, d) : null;
    // Cambio que se muestra: el de la etapa (por etapa) o el de todo el proceso, desde el peso inicial de E1.
    const r2 = (v) => Math.round(v * 100) / 100, pD = num(dailyOf(a, d).peso), dk = r2(r2(pD) - r2(p0)), pct = (dk / r2(p0)) * 100, n = daysBetween(s.inicio, d);
    const rate = all ? (n >= 7 ? (Math.pow(r2(pD) / r2(p0), 7 / n) - 1) * 100 : null) : E.rate, perMes = !all && E.lvl;
    const nav = days.length > 1 ? `<div class="wd-nav" role="group" aria-label="Día que se compara">
        <button class="btn sm icon" data-action="wdDay" data-d="-1" ${j ? '' : 'disabled'} aria-label="Pesaje anterior" title="Pesaje anterior">${ic('chevL', 14)}</button>
        <span class="wd-dt" aria-live="polite">${dayShort(d)}${today ? ' · hoy' : ''}<small>pesaje ${j + 1} de ${days.length}</small></span>
        <button class="btn sm icon" data-action="wdDay" data-d="1" ${last ? 'disabled' : ''} aria-label="Pesaje siguiente" title="Pesaje siguiente">${ic('chevR', 14)}</button></div>` : '';
    const ended = all ? C.P.end < todayISO() : stageState(s) === 'done';
    const lab2 = today ? 'Peso de hoy' : last ? `Último pesaje${ended ? (all ? ' del proceso' : ' de la etapa') : ''}` : 'Peso del día';
    const dsName = ds ? `E${ds.i + 1}` : '';
    const goal = !all ? wdGoal(E, d) : !ds ? '<div class="wd-leg"><span class="wd-wrap">Ese día no pertenece a ninguna etapa: no hay meta con qué compararlo.</span></div>'
      : !E ? `<div class="wd-leg"><span class="wd-wrap">Falta el peso inicial de ${dsName} para compararlo con su meta.</span></div>` : wdGoal(E, d);
    const goalNote = !E ? '' : all ? `En ${dsName} · ${esc(ds.s.tipo)}, desde ${fmt(E.p0, 2)} kg: ${wdWord(E.pct).toLowerCase()} (${fmtS(E.dk, 2)} kg). ${esc(wdMetaNote(E))}` : esc(wdMetaNote(E));
    return `<div class="wd" role="group" aria-label="Peso inicial frente al peso del día">
      <div class="wd-head"><span class="wd-t">Peso inicial → peso del día · ${all ? 'todo el proceso' : `E${i + 1}`}</span><span class="spacer"></span>${nav}</div>
      <div class="wd-grid">
        <div class="wd-c"><div class="k-label">Peso inicial${all ? ` · E${i + 1}` : ''}</div><div class="k-value">${fmt(p0, 2)}<small>kg</small></div><div class="k-note">${dayShort(s.inicio)} · ${esc(p0short)}</div><span class="wd-arr" aria-hidden="true">${ic('arrowR', 18)}</span></div>
        <div class="wd-c"><div class="k-label">${lab2}</div><div class="k-value">${fmt(pD, 2)}<small>kg</small></div><div class="k-note">${dayShort(d)} · día ${n + 1} ${all ? `del proceso${ds ? ` · ${dsName}` : ''}` : 'de la etapa'}</div></div>
        <div class="wd-c"><div class="k-label">${all ? 'Cambio en el proceso' : 'Cambio · peso del día'}</div><div class="k-value">${fmtS(dk, 2)}<small>kg</small>${dpill(wdWord(pct), !all && E.st ? E.st.key : '')}</div><div class="k-note">${rate != null ? `≈ ${fmtS(rate, 2)} %${perMes ? '/mes' : '/sem'} en promedio, en ${durTxt(n)}.` : n ? `En ${durTxt(n)}.` : `Primer día ${all ? 'del proceso' : 'de la etapa'}.`}</div></div>
        <div class="wd-c wd-goal"><div class="k-label">Frente al objetivo${all && ds ? ` · ${dsName}` : ''}</div>${goal}${goalNote ? `<div class="k-note">${goalNote}</div>` : ''}</div>
        <div class="wd-foot">El peso de un solo día varía (agua, sal, comida): sirve para ver todo lo que lleva ${all ? 'el proceso' : 'la etapa'}, pero ${all ? 'cada etapa' : 'la etapa'} se evalúa con la media de 7 días.</div>
      </div>
    </div>`;
  }
  // Para el informe en PDF: la misma comparación (el día elegido en el Panel) en una tabla.
  function wdReport(a) {
    const C = wdCtx(a); if (!C) return null;
    const { all, s, i, d, p0 } = C, ds = all ? wdStageOf(C.dated, d) : { s, i }, dp0 = ds ? (all ? stageP0(a, ds.s, stageNow(a, ds.s).sk).p0 : p0) : null;
    const E = ds && dp0 != null ? wdEval(a, ds.s, dp0, d) : null, r2 = (v) => Math.round(v * 100) / 100, pD = num(dailyOf(a, d).peso), day = `${fmt(pD, 2)}\n${dayShort(d)}`;
    const exp = (e) => (!e ? '—' : e.v != null ? `${fmtS(e.v, 1)} %` : `${E.dir ? `${E.dir} ` : ''}${wdRng(e)}`);
    const row = (lab, P0, x, bold) => ({ bold, st: x && x.st ? x.st.key : 'none', cells: [lab, `${fmt(P0, 2)}\n${dayShort(x ? x.s.inicio : s.inicio)}`, day,
      ((dk) => `${fmtS(dk, 2)} kg\n${wdWord((dk / r2(P0)) * 100)}`)(r2(r2(pD) - r2(P0))), x ? exp(x.eD) : '—', x ? exp(x.eF) : '—', x && x.st ? x.st.label : x && x.eD && x.eD.v != null ? 'Sin rango' : '—'] });
    const rows = all ? [row(`Todo el proceso\ndesde E${i + 1}`, p0, null, true), ...(E ? [row(`E${ds.i + 1} · ${ds.s.tipo}\netapa de ese día`, dp0, E)] : [])] : [row(`E${i + 1} · ${s.tipo}`, p0, E)];
    return { d, table: { t: 'table', head: ['Desde', 'Peso inicial (kg)', 'Peso del día (kg)', 'Cambio', 'Esperado a la fecha', 'Meta al final', 'Estado'], right: [0, 1, 1, 1, 0, 0, 0], stCol: 6, noWrap: [1, 2, 3, 4, 5],
      widths: ['*', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto'], rows },
      note: `Peso inicial y peso del día: el pesaje del ${fmtDate(d)} frente al peso inicial${all ? ' de la primera etapa y al de la etapa de ese día' : ' de la etapa'}. «Esperado a la fecha» y «Meta al final» salen de la meta de la etapa (su rango o ritmo). El peso de un solo día varía por agua, sal y comida; por eso cada etapa se evalúa con la media de 7 días.` };
  }
  // Calorías del plan de la etapa (Panel › Por etapa; las mismas de «Etapas del proceso» en Todo el proceso): las kcal de
  // cada tipo de día con sus macros, el promedio de la semana y la diferencia con el mantenimiento (GET) estimado.
  function stageKcalCard(a, s, i) {
    const k = stageKcal(a, s); if (!k.types.length) return '';
    const mac = (t) => [['P', t.p], ['C', t.c], ['G', t.g]].filter((x) => x[1] != null).map(([l, v]) => `${l} ${fmt(v)} g`).join(' · ');
    const cells = k.types.map((y) => { const m = mac(stageTargets(a, s, y.dt));
      return kpiCell(`<span class="kdt" style="--dc:${dcol(y.dt.color)}">${esc(dtInitial(y.dt))}</span>${esc(y.dt.name)}`, `${fmt(y.kcal)}<small>kcal</small>`, m ? `${m}.` : 'Kcal del día en la etapa.'); });
    if (k.multi && k.avg != null) {
      const n = (a.dayTypes || []).map((dt) => [dt, k.days.filter((d) => d === dt).length]).filter((x) => x[1]);
      const lst = n.map(([dt, c]) => `${c} de ${esc(dt.name)}`), txt = lst.length > 1 ? `${lst.slice(0, -1).join(', ')} y ${lst[lst.length - 1]}` : lst[0];
      const src = { etapa: 'los días de entrenamiento de la etapa', own: 'la semana de Plan › Requerimientos', stage: `los días de entrenamiento de E${k.wp.st ? k.wp.st.i + 1 : ''}`, q: 'el cuestionario', qtxt: 'el cuestionario' }[k.wp.src];
      cells.push(kpiCell('Promedio de la semana', `${fmt(k.avg)}<small>kcal/día</small>`, `Cada día con su tipo: ${txt}${src ? ` (según ${src})` : ''}.`));
    }
    if (k.get) {
      const g = `GET de la etapa: ${fmt(k.get.v)} kcal (el cálculo va abajo).`;
      cells.push(kpiCell('vs. mantenimiento', k.diff != null ? `${fmtS(Math.round(k.diff), 0)}<small>kcal/día</small>${dpill(`${fmtS(k.pct, 0)} %`)}` : '—',
        k.diff != null ? `${k.diff < 0 ? 'Déficit' : k.diff > 0 ? 'Superávit' : 'Igual al mantenimiento'}: ${k.multi ? 'el promedio de la semana' : 'las kcal del plan'} frente al mantenimiento. ${g}` : `Falta anotar las kcal de algún tipo de día de la semana. ${g}`));
    }
    return `<section class="card mt16 kc-card">
      <div class="card-head">${chIc('flame')}<h3>Calorías del plan · E${i + 1}</h3><span class="sub">kcal/día de cada tipo de día en la etapa</span><span class="spacer"></span>${chGoHref('#/plan/planif', 'Abrir Plan › Planificación')}</div>
      <div class="kpi-strip kc-n${Math.min(cells.length, 4)}">${cells.join('')}</div>${maintBlock(a, s, i, k)}
    </section>`;
  }
  const OBS_WHY = { next: 'Se calcula desde la semana 2 de la etapa, cuando tenga al menos 6 pesajes en 2 semanas.', few: 'Faltan pesajes: se calcula desde la semana 2, con al menos 6 pesajes en 2 semanas o más.', kcal: 'Faltan las kcal del plan de algún tipo de día de la semana.' };
  // Bajo las calorías del plan de la etapa: el GET de la fórmula (con su cálculo), el mantenimiento observado (obsMaint) y,
  // con el observado, la comparación al cierre de la etapa (o a la fecha) y «Usar como base en Requerimientos».
  function maintBlock(a, s, i, k) {
    const o = obsMaint(a, s), G = k.get, cl = isClientView(); if (!G && o.v == null) return '';
    const r = (l, v, cls = '') => `<span class="gc-l ${cls}">${l}</span><span class="gc-v ${cls}">${v}</span>`;
    const fx = (f) => fmt(f, (String(f).split('.')[1] || '').length > 2 ? 3 : 2);
    const getCol = !G ? '' : `<div class="km-col"><div class="km-h"><i class="km-dots"></i>GET de la etapa · fórmula</div>
        <div class="get-calc">${r(a.req.ecuacion === 'manual' ? 'TMB (manual)' : `TMB · ${fmt(G.peso, 1)} kg`, fmt(G.tmb))}${r(`× factor ${fx(G.factor)}`, fmt(G.tmb * G.factor))}${G.pk ? r('+ pasos', fmtS(Math.round(G.pk), 0)) : ''}${r('GET', fmt(G.v), 'gc-tot')}</div>
        <div class="km-note">Cuánto debería gastar según la ecuación, con el ${esc(G.src)}. Es una estimación.</div></div>`;
    const pv = o.why === 'next' ? prevObs(a, s) : null, t = o.v != null ? obsTxt(o) : '';
    const obsCol = `<div class="km-col"><div class="km-h"><i class="km-dots obs"></i>Mantenimiento observado · últimas 4 semanas</div>${o.v != null
      ? `<div class="get-calc">${r('Kcal del plan (prom.)', fmt(o.avg))}${r(t[0].toUpperCase() + t.slice(1), fmtS(Math.round(o.tissue), 0), 'gc-obs')}${r('Observado', fmt(o.v), 'gc-tot')}</div>
        <div class="km-note">Cuánto parece que gastó del ${fmtDate(o.from, true)} al ${fmtDate(o.to, true)} (${o.n} pesajes; ${fmt(o.kk)} kcal por kg). Supone que comió lo del plan.</div>`
      : `<div class="km-note">${OBS_WHY[o.why] || ''}${pv ? (pv.o.closed ? ` Al cierre de E${pv.i + 1} su mantenimiento observado fue <b>${fmt(pv.o.v)} kcal</b>.` : ` En E${pv.i + 1}, a la fecha, su mantenimiento observado es <b>${fmt(pv.o.v)} kcal</b>.`) : ''}</div>`}</div>`;
    const gap = o.v != null && o.gF != null ? o.v - o.gF : null, isBase = a.req.getBase === 'obs:' + s.id;
    const resCol = o.v == null ? '' : `<div class="km-col km-res"><div class="km-h">${o.closed ? 'Al cierre' : 'A la fecha'} de E${i + 1}</div>
        ${o.gF != null ? `<div class="km-line"><span>Fórmula con el peso ${o.closed ? 'final' : 'actual'} (${fmt(o.pF, 1)} kg)</span><b>${fmt(o.gF)}</b></div>` : ''}
        <div class="km-line"><span>Observado</span><b class="obs">${fmt(o.v)}</b></div>
        ${gap != null ? `<div class="km-line"><span>Diferencia</span><b>${fmtS(Math.round(gap), 0)} kcal</b></div>` : ''}
        ${cl ? '' : `<div class="km-note">${gap == null ? '' : Math.abs(gap) <= 100 ? 'La fórmula y lo observado coinciden. ' : gap < 0 ? 'Gasta menos de lo que dice la fórmula: adaptación, menos actividad o error de la ecuación (o comió algo más que el plan). ' : 'Gasta más de lo que dice la fórmula (o comió algo menos que el plan). '}${o.closed ? `Para la etapa siguiente, toma ≈ ${fmt(Math.round(o.v / 10) * 10)} kcal como mantenimiento y ajusta con el peso de las semanas 2–3.` : ''}</div>
        ${isBase ? '<div class="km-on">✓ Es la base de la calculadora de Requerimientos</div>' : `<button type="button" class="btn sm mt8" data-action="setGetBase" data-v="obs:${esc(s.id)}">Usar como base en Requerimientos</button>`}`}</div>`;
    const cols = [getCol, obsCol, resCol].filter(Boolean);
    return `<div class="kc-maint km-n${cols.length}">${cols.join('')}</div>${cl ? '' : maintHow(a, s, i, k, o)}`;
  }
  // Ecuación de la TMB con los datos que usa: «Mifflin-St Jeor (1990): hombre, 29 años, 176 cm y 84,0 kg».
  function eqUsed(a, e) {
    const eq = EQS.find((x) => x.id === a.req.ecuacion); if (!eq) return 'manual / calorimetría (anotada en Requerimientos)';
    const d = { peso: `${fmt(e.peso, 1)} kg`, altura: `${fmt(e.altura)} cm`, edad: `${e.edad} años`, ffm: `${fmt(e.ffm, 1)} kg de masa libre de grasa (${fmt(e.grasa, 1)} % de grasa)` };
    const xs = [e.male ? 'hombre' : 'mujer', ...['edad', 'altura', 'peso', 'ffm'].filter((k) => eq.need.includes(k)).map((k) => d[k])];
    return `${esc(eq.name)}: ${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
  }
  // «Cómo se calcula» (Panel › Por etapa, bajo el mantenimiento; solo el coach): las cuentas con los números de la etapa.
  function maintHow(a, s, i, k, o) {
    const open = !!T.kmHow, G = k.get, E = `E${i + 1}`, fx = (f) => fmt(f, (String(f).split('.')[1] || '').length > 2 ? 3 : 2);
    const head = `<button type="button" class="km-how-t" data-action="toggleKmHow" aria-expanded="${open}">${ic('arrowDown', 14)}<span>Cómo se calcula</span><span class="km-how-s">${open ? '' : 'el GET, el mantenimiento observado y la comparación, con los números de ' + E}</span></button>`;
    if (!open) return `<div class="km-how">${head}</div>`;
    const step = (n, t, eq, note) => `<li class="km-step"><div class="km-sn">${n}</div><div class="km-sb"><b>${t}</b>${eq ? `<div class="km-eq">${eq}</div>` : ''}${note ? `<p>${note}</p>` : ''}</div></li>`;
    const st = [];
    if (G) { const e = stageE(a, s, G.peso);
      st.push(step(st.length + 1, 'GET de la etapa · fórmula', `TMB = ${eqUsed(a, e)} = <b>${fmt(G.tmb)} kcal</b><br>GET = ${fmt(G.tmb)} × factor ${fx(G.factor)}${G.pk ? ` + ${fmt(G.pk)} de los pasos` : ''} = <b>${fmt(G.v)} kcal</b>`,
        `Con el ${esc(G.src)} y el factor de actividad de Plan › Requerimientos${G.pk ? ' (los pasos suman porque está marcado «Sumar al GET»)' : ''}. Es lo que debería gastar según la ecuación: no mira cómo cambió su peso.`)); }
    if (k.avg != null) {
      const n = (a.dayTypes || []).map((dt) => [dt, (k.days || []).filter((d) => d === dt).length]).filter((x) => x[1]), ty = (dt) => k.types.find((y) => y.dt === dt);
      st.push(step(st.length + 1, 'Kcal del plan', k.multi && n.length > 1 ? `(${n.map(([dt, c]) => `${c} × ${fmt(ty(dt).kcal)}`).join(' + ')}) / 7 = <b>${fmt(k.avg)} kcal/día</b>` : `<b>${fmt(k.avg)} kcal/día</b>`,
        k.multi && n.length > 1 ? `El promedio de la semana, con cada día según su tipo (${n.map(([dt, c]) => `${c} de ${esc(dt.name)}`).join(' y ')}).` : 'Las kcal del plan de la etapa.'));
    }
    if (o.v != null) {
      const w0 = Math.floor(daysBetween(s.inicio, o.from) / 7) + 1, w1 = Math.floor(daysBetween(s.inicio, o.to) / 7) + 1, kd = Math.abs(o.kgSem / 7), down = o.kgSem < 0;
      st.push(step(st.length + 1, 'Cambio de peso', `${o.n} pesajes del ${fmtDate(o.from, true)} al ${fmtDate(o.to, true)} (semanas ${w0} a ${w1})<br>Tendencia: ${down ? 'baja' : 'sube'} <b>${fmt(kd, 3)} kg/día</b> = ${fmt(Math.abs(o.kgSem), 2)} kg/sem`,
        `${daysBetween(o.from, o.to) >= 27 ? `Las últimas 4 semanas de la etapa${o.closed ? '' : ', hasta hoy'}` : `Hasta 4 semanas: aquí, desde la semana 2 hasta ${o.closed ? 'el final de la etapa' : 'hoy'}`}. La semana 1 no se usa: al cambiar las calorías el peso se mueve por agua y glucógeno. Se usa la línea de tendencia de todos los pesajes, no el primero contra el último: así un pesaje alto o bajo no cambia el resultado.`));
      st.push(step(st.length + 1, 'Mantenimiento observado', `${fmt(kd, 3)} kg/día × ${fmt(o.kk)} kcal/kg = <b>${fmt(Math.abs(o.tissue))} kcal/día</b><br>${fmt(o.avg)} ${down ? '+' : '−'} ${fmt(Math.abs(o.tissue))} = <b class="obs">${fmt(o.v)} kcal/día</b>`,
        down ? 'Como bajó, comió menos de lo que gastó: la diferencia salió de sus reservas y se suma a las kcal del plan.' : 'Como subió, comió más de lo que gastó: lo que guardó se resta de las kcal del plan.'));
      if (o.gF != null) { const e = stageE(a, s, o.pF), g = o.v - o.gF;
        st.push(step(st.length + 1, o.closed ? `Al cierre de ${E}` : `A la fecha de ${E}`, `Fórmula con el peso ${o.closed ? 'final' : 'actual'} (${fmt(o.pF, 1)} kg, promedio de sus últimos 7 días): ${fmt(getOf(a, e).tmb)} × ${fx(G ? G.factor : num(a.req.factor) ?? 1.55)} = <b>${fmt(o.gF)} kcal</b><br>Observado − fórmula = ${fmt(o.v)} − ${fmt(o.gF)} = <b>${fmtS(Math.round(g), 0)} kcal</b>`,
          `Hasta ±100 kcal se toman como iguales. ${Math.abs(g) <= 100 ? 'Aquí coinciden.' : g < 0 ? 'Aquí gasta menos de lo que dice la ecuación.' : 'Aquí gasta más de lo que dice la ecuación.'}${o.closed ? ` Para la etapa siguiente, el observado redondeado (≈ ${fmt(Math.round(o.v / 10) * 10)} kcal) es el mejor punto de partida: «Usar como base en Requerimientos» lo lleva a la calculadora.` : ''}`)); }
      if (MAINT_CHECK.includes(s.tipo) && stageState(s) === 'now') {
        const pct = stageObjNum(s) ?? 0, add = ((pct / 100) * o.pF * o.kk) / 7, need = o.v + add, diff = need - o.avg;
        st.push(step(st.length + 1, 'Comprobación', `Kcal para la meta = observado ${pct ? `${fmtS(Math.round(add), 0)} (meta ${fmtS(pct, 2)} %/sem)` : '+ 0 (meta: mantener)'} = <b>${fmt(need)} kcal</b><br>Frente al plan: ${fmt(need)} − ${fmt(o.avg)} = <b>${fmtS(Math.round(diff), 0)} kcal</b>`,
          `${Math.abs(diff) <= 100 ? 'Hasta ±100 kcal: no hace falta ajustar.' : `Más de 100 kcal: sugiere ${diff < 0 ? 'bajar' : 'subir'} 100–150 kcal. Es un cambio chico a propósito: el observado es una estimación, y en 2 semanas el peso dice si alcanzó.`}`));
      }
    } else st.push(step(st.length + 1, 'Mantenimiento observado', '', `${OBS_WHY[o.why] || ''} Será: kcal del plan ± lo que aportó el cambio de peso (kg por día × ${fmt(num(a.req.kcalKg) ?? 7700)} kcal por kg) en las últimas semanas de la etapa (hasta 4, sin la semana 1).`));
    return `<div class="km-how open">${head}<div class="km-how-b"><ol class="km-steps">${st.join('')}</ol>
      <div class="km-lims"><b>Supuestos</b><ul>
        <li>Supone que comió lo del plan. Si comió más, el observado sale más bajo que su gasto real; si comió menos, más alto.</li>
        <li>${fmt(num(a.req.kcalKg) ?? 7700)} kcal por kg es el valor de la grasa (Plan › Requerimientos › Kcal por kg de tejido). Parte del cambio de peso es agua y glucógeno: por eso se deja fuera la semana 1 y se usan hasta 4 semanas.</li>
        <li>Es una estimación: el peso de las semanas 2–3 de la etapa siguiente la confirma (la comprobación del mantenimiento).</li></ul></div></div></div>`;
  }
  // Comprobación del mantenimiento (Panel › Por etapa): en una etapa de Mantenimiento, Descanso de la dieta o Reverse diet en
  // curso, ¿el peso confirma las kcal del plan? Desde la semana 2 (obsMaint). Si el mantenimiento que muestra el peso (más la
  // meta de la etapa, si tiene % semanal) se aleja más de 100 kcal del plan, sugiere ajustar 100–150 kcal. Solo para el coach.
  const MAINT_CHECK = ['Mantenimiento', DIET_BREAK, 'Reverse diet'];
  function maintCheck(a, s, i) {
    if (isClientView() || !MAINT_CHECK.includes(s.tipo) || stageState(s) !== 'now') return '';
    const o = obsMaint(a, s); if (o.why === 'kcal') return '';
    const wk = Math.floor(daysBetween(s.inicio, todayISO()) / 7) + 1, pv = prevObs(a, s), h = `<b>Comprobación del mantenimiento · E${i + 1}, semana ${wk}</b>`;
    const pvTxt = pv ? `Al cerrar E${pv.i + 1} su mantenimiento observado era <b>${fmt(pv.o.v)} kcal</b>` : '';
    if (o.v == null) return `<div class="callout info mt16 mc-call">${h}<div class="mt8">${pvTxt ? `${pvTxt}. ` : ''}Se comprueba desde la semana 2, con al menos 6 pesajes en 2 semanas: la semana 1 no cuenta, porque al cambiar las calorías el peso se mueve por glucógeno y agua.${o.n ? ` Por ahora hay ${o.n} ${o.n === 1 ? 'pesaje' : 'pesajes'} desde la semana 2.` : ''}</div></div>`;
    const pct = stageObjNum(s) ?? 0, need = o.v + ((pct / 100) * o.pF * o.kk) / 7, diff = need - o.avg, ok = Math.abs(diff) <= 100, rnd = (v) => fmt(Math.round(v / 10) * 10);
    const mv = Math.abs(o.kgSem) < 0.005 ? 'se mantiene' : `${o.kgSem > 0 ? 'sube' : 'baja'} <b>${fmt(Math.abs(o.kgSem), 2)} kg/sem</b> (${fmtS((o.kgSem / o.pF) * 100, 2)} %/sem)`;
    return `<div class="callout ${ok ? 'info' : 'warn'} mt16 mc-call">${h}
      <div class="mt8">${pvTxt ? `${pvTxt}, y E${i + 1} tiene` : `E${i + 1} tiene`} <b>${fmt(o.avg)} kcal/día</b> en el plan. Del ${fmtDate(o.from, true)} al ${fmtDate(o.to, true)} (${o.n} pesajes; la semana 1 no cuenta) el peso ${mv}.</div>
      <div class="mt8">Con estas kcal su mantenimiento parece ser <b>≈ ${rnd(o.v)} kcal</b>${pct ? `; para la meta de la etapa (${fmtS(pct, 2)} %/sem) serían ≈ ${rnd(need)} kcal` : ''}${ok ? ', a menos de 100 kcal del plan: no hace falta ajustar.' : `, unas ${fmt(Math.abs(Math.round(diff)))} kcal ${diff < 0 ? 'menos' : 'más'} que el plan. <b>Sugerencia: ${diff < 0 ? 'baja' : 'sube'} 100–150 kcal</b> y vuelve a revisar en 2 semanas.`}</div>
      ${ok ? '' : '<div class="small muted mt8">Si cambias las kcal, hazlo en una etapa nueva desde ese día: la comprobación usa las kcal de la etapa para todas sus semanas.</div>'}</div>`;
  }
  function segPanel(a) {
    const dated = stagesOf(a).map((s, i) => ({ s, i })).filter((x) => stageDated(x.s));
    if (!dated.length) return `<div class="card empty"><div class="e-ic">${ic('target', 30)}</div><h2>Aún no hay etapas con objetivo y fechas</h2>
      <p>El panel se consulta por etapa. ${isClientView() ? 'Tu coach definirá las etapas del proceso.' : 'Define el objetivo y las fechas de una etapa en <a href="#/plan/planif">Plan › Planificación</a>.'}</p></div>`;
    if (a.ui.panelAll) return segPanelAll(a, dated);
    const sc = trackScope(a, false), sel = sc.sel, s = sel.s, ks = sc.ks;
    const { sk, cw, stt, loss, ro, kRef, r, b, kind, kEval, st } = stageNow(a, s);
    const wRef = wkOf(a, kRef), gr = kind === 'gain' ? gainRange(s) : null, rr = kind === 'rec' ? recRange(s) : null;
    const gi = kind === 'gain' && kEval != null ? gainInfo(a, kEval) : null, ri = kind === 'rec' && kEval != null ? recInfo(a, kEval) : null;
    const r14 = stt === 'next' ? null : rolling14(a, s);
    const r14Txt = !r14 ? '' : `<div class="small muted mt8 trend14" title="Promedio de los últimos 14 días frente al de los 14 anteriores: decide los ajustes con esta tendencia de 2 semanas, no con una semana sola.">Tendencia 14 días: ${r14.pct == null ? 'faltan pesajes en los 14 días anteriores' : `<b>${fmtS(r14.pct)} %/sem</b>${kind === 'gain' ? ` (${fmtS(r14.month)} %/mes)` : ''}${r14.partial ? ` <span class="inc-pill" title="Hay ${r14.nA} y ${r14.nB} pesajes; se necesitan ${r14.m} en cada bloque de 14 días">Faltan datos</span>` : ''}`}</div>`;
    const l = ro ? ro.pct : null, part = !!(ro && ro.partial);
    const partTxt = part ? `Faltan datos: ${ro.nA} y ${ro.nB} pesajes (se necesitan ${ro.m} en cada bloque)${ro.gap > 1 ? `; se comparó con hace ${ro.gap} semanas` : ''}. Es una referencia.` : '';
    // Peso de partida: el inicial de la etapa o, si no está, el promedio de los 7 días previos (o el de su primera semana).
    const { p0, src: p0src } = stageP0(a, s, sk);
    const pL = ro ? ro.avg : null, ex = p0 != null && ro ? expectedAt(a, s, p0, ro.d) : null;
    const exTxt = !ex ? '' : ex.v != null ? `Esperado a la fecha: ${fmtS(ex.v - p0, 1)} kg.` : kind === 'rec' ? `Esperado a la fecha: al menos ${fmtS(ex.lo - p0, 1)} kg (máximo de la etapa: ${fmtS(ex.hi - p0, 1)} kg).`
      : ex.lo !== p0 ? `Esperado a la fecha según el ${kind === 'gain' ? 'ritmo' : 'rango'}: entre ${fmtS((kind === 'gain' ? ex.lo : ex.hi) - p0, 1)} y ${fmtS((kind === 'gain' ? ex.hi : ex.lo) - p0, 1)} kg.` : '';
    const kpi = kpiCell;
    const scTxt = (x) => (x.avg != null ? `<span class="sc-val" style="--sc:${scaleColor(x.avg, 0, 5)}">${fmt(x.avg, 1)}</span>` : '—');
    const adh = stageDaily(a, s, (d) => num(d.adh)), sue = stageDaily(a, s, (d) => num(d.sueno)), ene = stageDaily(a, s, (d) => num(d.energia)), sac = stageDaily(a, s, (d) => num(d.saciedad));
    const pasos = stageDaily(a, s, (d) => num(d.pasos)), pesajes = stageDaily(a, s, (d) => num(d.peso)), meta = num(s.pasos) ?? num(cfgOf(a).metaPasos);
    const nDias = (x) => (x.n ? `${x.n} ${x.n === 1 ? 'día anotado' : 'días anotados'} en la etapa. ` : '');
    const np = (s.diasPeso || []).length, past = sk.filter((k) => k <= cw), planned = np * past.length;
    const wNow = wkOf(a, cw);
    const metric = a.ui.chartMetric || 'abd';
    const metrics = bodyMetrics(absNav(sk.map((k) => weekMeasures(a, k))));
    const mdef = metrics.find((x) => x[0] === metric) || metrics[0];
    const mPts = sk.map((k) => ({ x: parseISO(weekStart(a, k)).getTime(), y: mdef[2](weekMeasures(a, k)), label: weekLabel(a, k), head: `${weekLabel(a, k)} · ${weekRangeTxt(a, k)}` })).filter((pt) => pt.y != null);
    const rows = ks.map((k) => panelWeekRow(a, k, cw)).join('');
    // Gráfico del peso con las calorías del plan de la etapa y sus pasos de cada día (paneles bajo las fechas).
    const wc = weightChart(a, ks, p0, s, chartShow(a)), kcAny = stageKcal(a, s).types.length > 0;
    const psAny = ks.some((k) => weekDays(a, k).some((d) => d <= todayISO() && num(dailyOf(a, d).pasos) != null));
    let diffCell;
    if (loss) {
      const x = l != null ? Math.round(-l * 100) / 100 : null, has = x != null && r;
      const v = !has ? '—' : x < r.min ? `${fmt(r.min - x, 2)} pp` : x > r.max ? `${fmt(x - r.max, 2)} pp` : 'Dentro';
      const sub = !has ? 'Pérdida semanal frente al rango' : x < r.min ? 'bajo el mínimo del rango' : x > r.max ? 'sobre el máximo del rango' : `pierde ${pctTxt(x)} % por semana`;
      diffCell = `<div><div class="label">Frente al rango</div><div class="big-num" style="font-size:28px">${v}</div><div class="small muted">${sub}${has && part ? ' · referencial, faltan datos' : ''}</div></div>`;
    } else if (kind === 'gain') {
      const x = gi ? Math.round(gi.pct * 100) / 100 : null, has = x != null && gr;
      const v = !has ? '—' : x < gr.min ? `${fmt(gr.min - x, 2)} pp` : x > gr.max ? `${fmt(x - gr.max, 2)} pp` : 'Dentro';
      const sub = !has ? 'Ritmo al mes frente al de la etapa' : x < gr.min ? 'bajo el mínimo del ritmo' : x > gr.max ? 'sobre el máximo del ritmo' : `sube ${pctTxt(x)} % al mes`;
      diffCell = `<div><div class="label">Frente al ritmo</div><div class="big-num" style="font-size:28px">${v}</div><div class="small muted">${sub}${has && gi.partial ? ' · referencial' : ''}</div></div>`;
    } else if (kind === 'rec') {
      diffCell = `<div><div class="label">Esperado a la fecha</div><div class="big-num" style="font-size:28px">${ri && ri.low != null ? `≥ +${pctTxt(ri.low)}%` : '—'}</div><div class="small muted">${ri && ri.low != null ? (ri.cum >= ri.low ? 'va al ritmo para llegar a la meta' : `le faltan ${fmt(ri.low - ri.cum, 1)} pp`) : 'Ritmo mínimo para llegar a la meta'}</div></div>`;
    } else diffCell = `<div><div class="label">Diferencia frente a la meta</div><div class="big-num" style="font-size:28px">${l != null && b != null ? fmtS(l - b) + ' pp' : '—'}</div><div class="small muted">Tolerancia ± ${fmt(num(cfgOf(a).tol), 2)} pp${l != null && b != null && part ? ' · referencial, faltan datos' : ''}</div></div>`;
    const metaCell = loss
      ? `<div><div class="label">Rango de la semana · E${sel.i + 1}</div><div class="big-num" style="font-size:28px">${r ? rangeTxt(r) : '—'}</div><div class="small muted">${r ? `${esc(r.label)}${r.desde ? ` · desde la semana ${r.desde}` : ''}` : 'Elige el rango en Plan › Planificación'}</div></div>`
      : kind === 'gain' ? `<div><div class="label">Ritmo de ganancia · E${sel.i + 1}</div><div class="big-num" style="font-size:28px">${gr ? gainRangeTxt(gr, true) : '—'}</div><div class="small muted">${gr ? esc(gr.label) : 'Elige el ritmo en Plan › Planificación'}</div></div>`
      : kind === 'rec' ? `<div><div class="label">Meta de la recuperación · E${sel.i + 1}</div><div class="big-num" style="font-size:28px">${rr ? `+${pctTxt(rr.min)} – ${pctTxt(rr.max)}%` : '—'}</div><div class="small muted">En ${stageDur(s)}, desde el peso con que terminó la preparación</div></div>`
      : `<div><div class="label">Objetivo semanal · E${sel.i + 1}</div><div class="big-num" style="font-size:28px">${b != null ? fmtS(b) + '%' : '—'}</div><div class="small muted">${esc(s.tipo)}</div></div>`;
    const wEval = kEval != null ? wkOf(a, kEval) : null;
    const changeCell = kind === 'gain'
      ? `<div><div class="label">Ritmo al mes · 4 semanas</div><div class="big-num" style="font-size:28px">${gi ? `${fmtS(gi.pct)}%` : '—'}${gi && gi.partial ? '<span class="inc-pill hero-inc">Referencia</span>' : ''}</div><div class="small muted">${gi ? `Semana ${wEval.j + 1} frente a la semana ${gi.jb + 1} (${gi.span} ${gi.span === 1 ? 'semana' : 'semanas'}), al mes${gi.span < 4 ? '. Se evalúa con 4 semanas de distancia' : ''}.` : 'Se mide desde la semana 2; se evalúa con 4 semanas de distancia.'}</div>${r14Txt}</div>`
      : kind === 'rec'
        ? `<div><div class="label">Aumento acumulado</div><div class="big-num" style="font-size:28px">${ri ? `${fmtS(ri.cum, 1)}%` : '—'}${ri && ri.few ? '<span class="inc-pill hero-inc">Faltan datos</span>' : ''}</div><div class="small muted">${ri ? `Promedio de la ${weekLabel(a, kEval).toLowerCase()} frente a ${fmt(ri.p0, 1)} kg, el peso con que terminó la preparación.` : 'Sin pesajes en la etapa o sin peso inicial.'}</div>${r14Txt}</div>`
        : `<div><div class="label">Cambio semanal · media 7 días</div><div class="big-num" style="font-size:28px">${l != null ? fmtS(l) + '%' : '—'}${part ? '<span class="inc-pill hero-inc">Faltan datos</span>' : ''}</div><div class="small muted">${ro ? `7 días al ${fmtDate(ro.d, true)} frente a los 7 anteriores${part ? `. ${partTxt}` : ''}` : 'Sin pesajes en la etapa'}</div>${r14Txt}</div>`;
    return `
    <div class="row panel-top">
      <div class="muted">Selecciona una etapa para consultar su progreso, compararlo con su objetivo y revisar su evolución, o mira todo el proceso.</div>
      <div class="row panel-pick">${panelModeSeg(a)}${stageSelect(a, sc, false)}${segPdfBtn(a)}</div>
    </div>
    <section class="card status-hero is-hero">
      <div><div class="k-label label"><span class="sh-chip">Cómo va la etapa${wRef.s === s ? ` · semana ${wRef.j + 1} de ${wRef.n}` : ''}</span></div><div class="status-big ${st.key}"><span class="st-dot" aria-hidden="true"></span>${st.label}</div><div class="muted small mt8">${st.msg}</div></div>
      ${changeCell}
      ${metaCell}
      ${diffCell}
    </section>
    <div class="card mt16 kpi-box">${wdCard(a)}<div class="kpi-strip">
      ${kpi(`Etapa · E${sel.i + 1}`, stt === 'now' && wNow.s === s ? `Semana ${wNow.j + 1}<small>/ ${wNow.n}</small>` : stt === 'next' ? 'Próxima' : stt === 'done' ? 'Terminada' : 'En curso', `${esc(s.tipo)} · ${fmtDate(s.inicio)} – ${fmtDate(s.fin)} · ${stageDur(s)}.`, stt === 'now' && wNow.s === s ? wkSeg(wNow.n, wNow.j) : '')}
      ${kpi('Peso actual · media 7 días', pL != null ? `${fmt(pL, 2)}<small>kg</small>` : '—', ro ? `Promedio de los 7 días al ${fmtDate(ro.d)} (${ro.nA} ${ro.nA === 1 ? 'pesaje' : 'pesajes'}). La media, no el peso de un día.` : 'Aún no hay pesajes en esta etapa.')}
      ${kpi('Cambio en la etapa', pL != null && p0 != null ? `${fmtS(pL - p0, 1)}<small>kg</small>${dpill(`${fmtS(((pL - p0) / p0) * 100, 1)} %`)}` : '—', `${p0 != null ? `Desde ${fmt(p0, 1)} kg (${p0src})${pL != null ? `: ${fmtS(((pL - p0) / p0) * 100, 1)} %` : ''}. ` : ''}${exTxt}`)}
      ${kpi('Pesajes · etapa', `${pesajes.n}${planned ? `<small>/ ${planned}</small>` : ''}`, np ? `Meta de la etapa: ${np} por semana (${(s.diasPeso || []).slice().sort((x, y) => x - y).map((d) => DOW_N[d].slice(0, 3)).join(', ')}), en ${past.length} ${past.length === 1 ? 'semana transcurrida' : 'semanas transcurridas'}.` : 'Días con peso registrado dentro de la etapa.')}
      ${kpi('Pasos · promedio diario', pasos.avg != null ? `${fmt(pasos.avg)}${meta ? dpill(`${fmt((pasos.avg / meta) * 100)} % de la meta`, pasos.avg >= meta ? 'ok' : '') : ''}` : '—', nDias(pasos) + (meta ? `Meta diaria: ${fmt(meta)} pasos.` : ''))}
      ${kpi('Adherencia · promedio', adh.avg != null ? `${scTxt(adh)}<small>/ 5</small>` : '—', nDias(adh) + 'Si baja de 4, el problema es la adherencia, no la dieta.', dscale(adh))}
      ${kpi('Sueño / energía · promedio', `${scTxt(sue)} / ${scTxt(ene)}`, 'Promedio de la etapa. Escalas 0–5: bajo 3 sostenido es señal de alerta.', sue.avg != null || ene.avg != null ? `<div class="dpair"><span>Sueño</span>${dscale(sue)}<span>Energía</span>${dscale(ene)}</div>` : '')}
      ${kpi('Saciedad · promedio', sac.avg != null ? `${scTxt(sac)}<small>/ 5</small>` : '—', nDias(sac) + 'Saciedad percibida (escala 0 a 5).', dscale(sac))}
    </div></div>
    ${maintCheck(a, s, sel.i)}
    ${stageKcalCard(a, s, sel.i)}
    ${weightSummary(a, dated, s.id)}
    <section class="card mt16">
      <div class="card-head">${chIc('list')}<h3>Semanas de la etapa</h3><span class="sub">${sk.length} ${sk.length === 1 ? 'semana' : 'semanas'} · ${fmtDate(s.inicio)} – ${fmtDate(s.fin)}</span><span class="spacer"></span>${chGoTab('semanal', 'Abrir el Seguimiento semanal')}</div>
      <div class="table-wrap" style="border:0;border-radius:0"><table class="t">${panelWeekHead(loss ? 'Rango de pérdida' : kind === 'gain' ? 'Ritmo de ganancia' : kind === 'rec' ? 'Meta total' : '% buscado')}
        <tbody>${rows}</tbody></table></div>
      <div class="card-body hint" style="padding-top:10px">% logrado: promedio de la semana frente al de los 7 días anteriores (la semana 1, frente a la semana previa a la etapa). Una semana se evalúa con al menos ${minWeighs(s)} pesajes; con menos, el % se calcula igual con los que hay y se marca «Faltan datos» (es una referencia).${loss ? ' Bajo el rango: lento · dentro: adecuado · sobre el rango: rápido.' : ''}${kind === 'gain' ? ' En una ganancia el ritmo se mide al mes: cada semana frente a la de 4 semanas antes (debajo del % semanal); antes de 4 semanas se muestra como referencia.' : ''}${kind === 'rec' ? ' En la recuperación cuenta el aumento acumulado desde el peso con que terminó la preparación (debajo del % semanal).' : ''}${kind === 'loss' || kind === 'gain' ? ' La semana 1 de una pérdida o ganancia es de ajuste (agua, glucógeno y volumen de comida): no se evalúa.' : s.tipo === DIET_BREAK ? ' Meta: mantener el peso, salvo que la etapa tenga otra escrita. La semana 1 es de ajuste (al subir las calorías el peso sube un poco por agua y glucógeno): no se evalúa.' : ''}</div>
    </section>
    <section class="card mt16">
      <div class="card-head">${chIc('chart')}<h3>Evolución del peso · E${sel.i + 1}</h3><span class="spacer"></span>
        ${chartPick(a, [LG_DOTS, LG_MA7, LG_MA14, ['goal', loss ? 'Rango de pérdida' : kind === 'gain' ? 'Ritmo de ganancia' : kind === 'rec' ? 'Meta de la recuperación' : 'Trayectoria objetivo', bandMode(s) === 'line' ? '<i class="dash"></i>' : '<i class="band"></i>'],
          ...(kcAny ? [['kcal', 'Kcal por tipo de día', '<i class="kstep"></i>']] : []), ...(psAny ? [['pasos', 'Pasos diarios', '<i class="pstep"></i>']] : [])])}</div>
      <div class="card-body">${wc}${((sk, sp) => (wc !== NO_WEIGHTS && (sk || sp) ? `<div class="hint mt8">${sk ? KCAL_NOTE(a, true, true, obsMaint(a, s).v != null) + ' ' : ''}${sp ? PASOS_DAY_NOTE(meta) + ' ' : ''}Pasa el mouse o toca el gráfico para ver ${sk && sp ? 'el peso, las calorías y los pasos' : sk ? 'el peso y las calorías' : 'el peso y los pasos'} de ese día.</div>` : ''))(kcAny && chartShow(a)('kcal'), psAny && chartShow(a)('pasos'))}</div>
    </section>
    <section class="card mt16">
      <div class="card-head">${chIc('ruler')}<h3>Composición corporal por semana · E${sel.i + 1}</h3><span class="spacer"></span>
        ${SEL('ui.chartMetric', metrics.map((x) => [x[0], x[1]]), { attrs: 'style="width:auto;height:32px"' })}</div>
      <div class="card-body">${mPts.length ? chartSVG([bodySeries(mPts, mdef)], { fmtY: (v) => fmt(v, 1), height: 220, unit: bodyUnit(mdef), key: 'body' }) : '<div class="muted center" style="padding:30px">Registra pliegues o perímetros en el “Registro diario de peso” dentro de las fechas de esta etapa para ver la tendencia (se grafica el promedio de cada semana).</div>'}</div>
    </section>`;
  }

  // Medidas del gráfico de composición corporal: [clave, nombre, valor de la semana]. navP: la suma abdominal lleva el ombligo.
  // Serie de composición corporal del gráfico (pts por semana, con head = nombre de la semana). En el PDF sigue con su color.
  const bodySeries = (pts, mdef) => ({ pts, color: 'var(--c-c)', scrColor: 'var(--accent)', type: 'line', area: true, last: true, name: mdef[1].replace(/ \(.*\)$/, '') });
  const bodyUnit = (mdef) => (mdef[1].match(/\((\w+)\)$/) || [])[1] || '';
  const bodyMetrics = (navP) => [['abd', navP ? 'Suma abdominal (cm)' : 'Suma abdominal sin ombligo (cm)', (x) => sumAbd(x, navP)], ['pl', 'Σ 4 pliegues (mm)', (x) => sumPl(x)], ['pecho', 'Pecho (cm)', (x) => num(x.pecho)], ['brazo', 'Brazos (cm)', (x) => num(x.brazo)], ['ombligo', 'Ombligo (cm)', (x) => num(x.ombligo)], ['cadera', 'Cadera (cm)', (x) => num(x.cadera)], ['muslo', 'Muslos (cm)', (x) => num(x.muslo)]];
  // Meta de una etapa en pocas palabras: «Conservador · 0,3 – 0,5 %/sem», «Intermedio · 0,5 – 1,5 %/mes», «+5 – 10 % total»…
  function stageMetaShort(s) {
    const k = stageKind(s);
    if (k === 'rec') { const r = recRange(s); return r ? `+${pctTxt(r.min)} – ${pctTxt(r.max)} % total` : 'Sin meta'; }
    if (isGainLvl(s)) { const r = gainRange(s); return r ? `${r.label} · ${gainRangeTxt(r, true)}` : 'Sin ritmo'; }
    if (k === 'loss') {
      const r = stageRange(s, 0); if (!r) return 'Sin rango';
      const tr = tramosOf(s).filter((x) => rangeOf(x));
      return `${r.label} · ${rangeTxt(r)}/sem${tr.length ? ` (cambia desde la sem. ${tr.map((x) => num(x.desde)).join(' y ')})` : ''}`;
    }
    if (s.tipo === DIET_BREAK && num(s.objetivo) == null) return 'Mantener el peso · 0 %/sem';
    const v = stageTarget(s); return v == null ? 'Sin meta' : `${fmtS(v)} %/sem`;
  }
  // El proceso completo: etapas por fecha de inicio, la etapa de referencia del «Cómo va» (la en curso o la última que
  // empezó) y el peso: de partida (el de E1, stageP0) y actual (media de 7 días al último pesaje del proceso, hasta hoy).
  function processWeight(a, dated) {
    const today = todayISO(), byStart = dated.slice().sort((x, y) => (x.s.inicio < y.s.inicio ? -1 : x.s.inicio > y.s.inicio ? 1 : 0));
    const first = byStart[0], lastEnd = byStart.map((x) => x.s.fin).sort().pop(), end = today < lastEnd ? today : lastEnd, begun = today >= first.s.inicio;
    const ref = dated.find((x) => stageState(x.s) === 'now') || dated.filter((x) => stageState(x.s) === 'done').sort((x, y) => (x.s.fin > y.s.fin ? -1 : 1))[0] || first;
    // El proceso como una sola etapa: del inicio de la primera al fin de la última (hasta hoy).
    const proc = { inicio: first.s.inicio, fin: lastEnd, diasPeso: ref.s.diasPeso };
    const ro = begun ? rolling7(a, proc) : null, p0 = stageP0(a, first.s, stageNow(a, first.s).sk);
    return { today, byStart, first, lastEnd, end, begun, ref, proc, ro, P0: p0.p0, p0src: p0.src, p0short: p0.short, pL: ro ? ro.avg : null };
  }
  // Resumen del peso: peso inicial, final y diferencia de cada etapa que ya empezó y de todo el proceso. Los pesos van con
  // 2 decimales y la diferencia se calcula con los valores que se ven, para que la resta cuadre. Lo usan el Panel
  // (weightSummary) y el informe en PDF (segReport). null si ninguna etapa empezó.
  function weightSummaryData(a, dated) {
    const P = processWeight(a, dated), started = P.byStart.filter((x) => x.s.inicio <= P.today);
    if (!started.length) return null;
    const r2 = (v) => (v == null ? null : Math.round(v * 100) / 100);
    const mk = (p0, src, pF, dF) => { const d = p0 != null && pF != null ? r2(r2(pF) - r2(p0)) : null; return { p0, src, pF, dF, d, pct: d != null ? (d / r2(p0)) * 100 : null }; };
    let sum = 0, nSum = 0;
    const rows = started.map((x) => {
      const s = x.s, n = stageNow(a, s), p = stageP0(a, s, n.sk), r = mk(p.p0, p.short, n.ro ? n.ro.avg : null, n.ro && n.ro.d);
      if (r.d != null) { sum += r.d; nSum++; }
      // ritmo promedio de la etapa: su cambio repartido por semana (desde la primera semana completa)
      const w = n.ro ? (daysBetween(s.inicio, n.ro.d) + 1) / 7 : 0;
      return Object.assign(r, { x, n, now: stageState(s) === 'now', rate: r.p0 != null && r.pF != null && w >= 1 ? weeklyPct(r.pF, r.p0, w) : null,
        dates: `${fmtDate(s.inicio, true)} – ${fmtDate(s.fin, true)} · ${stageDur(s)}` });
    });
    const total = Object.assign(mk(P.P0, P.p0short ? `${P.p0short} de E${P.first.i + 1}` : '', P.pL, P.ro && P.ro.d),
      { dates: `${fmtDate(P.first.s.inicio, true)} – ${P.ro ? fmtDate(P.ro.d, true) : 'hoy'} · ${started.length} ${started.length === 1 ? 'etapa' : 'etapas'}` });
    const sumOff = total.d != null && nSum === started.length && Math.abs(r2(sum) - total.d) >= 0.01 ? r2(sum) : null;
    return { P, rows, total, sumOff, title: total.d != null && total.d > 0 ? 'Resumen de aumento de peso' : 'Resumen de pérdida de peso',
      hint: `Peso inicial: el anotado en la etapa o, si falta, el promedio de los 7 días previos (o el de su primera semana). Peso final: media de 7 días al último pesaje de la etapa (en la etapa en curso, el peso actual); es la media, no el peso de un día. Todo el proceso: desde el peso inicial de E${P.first.i + 1} hasta la media de 7 días más reciente.${sumOff != null ? ` La suma de las etapas (${fmtS(sumOff, 2)} kg) no es igual al total porque hay días entre etapas o pesos iniciales anotados que no coinciden con el final de la etapa anterior.` : ''}` };
  }
  function weightSummary(a, dated, selId) {
    const W = weightSummaryData(a, dated); if (!W) return '';
    const cells = (r) => `<td class="num">${r.p0 != null ? `<b>${fmt(r.p0, 2)}</b><div class="muted small wsum-src">${r.src}</div>` : '—'}</td>
        <td class="num">${r.pF != null ? `<b>${fmt(r.pF, 2)}</b><div class="muted small wsum-src">media 7 días al ${fmtDate(r.dF, true)}</div>` : '—'}</td>
        <td class="num">${r.d != null ? `<b>${fmtS(r.d, 2)} kg</b><div class="muted small">${fmtS(r.pct, 1)} %</div>` : '—'}</td>`;
    const rows = W.rows.map((r) => `<tr class="${r.x.s.id === selId ? 'is-sel' : ''}"><td><b>E${r.x.i + 1} · ${esc(r.x.s.tipo)}</b>${r.now ? ' <span class="pill gold">En curso</span>' : ''}<div class="muted small">${r.dates}</div></td>${cells(r)}</tr>`).join('');
    return `<section class="card mt16">
      <div class="card-head">${chIc('scale')}<h3>${W.title}</h3><span class="sub">Peso inicial, final y diferencia por etapa y de todo el proceso</span></div>
      <div class="table-wrap" style="border:0;border-radius:0"><table class="t wsum"><thead><tr><th>Etapa</th><th class="num">Peso inicial (kg)</th><th class="num">Peso final (kg)</th><th class="num">Diferencia</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr class="wsum-total"><td><b>Todo el proceso</b><div class="muted small">${W.total.dates}</div></td>${cells(W.total)}</tr></tfoot></table></div>
      <div class="card-body hint" style="padding-top:10px">${W.hint}</div>
    </section>`;
  }
  // Semanas de «Todo el proceso»: desde la previa a la primera etapa hasta la que contiene hoy (o la última).
  function processWeeks(a, today) { const tl = timeline(a), kEnd = tl.reduce((m, w, k) => (w.start <= today ? k : m), 0); return tl.map((w, k) => k).filter((k) => k <= kEnd); }
  // Gráfico del peso de todo el proceso: la meta de cada etapa que ya empezó (desde su propio peso de partida), el peso
  // diario y las medias de 7 y 14 días, con una línea en el inicio de cada etapa. svg: null sin pesajes.
  // show(k): qué se dibuja (por defecto, todo); marks se devuelve igual, para el gráfico de composición corporal.
  // Calorías de cada tipo de día en cada etapa (requerimientos de la etapa, en gramos o en g/kg) para el panel bajo el
  // gráfico del proceso. Con 2 o más tipos de día, también el promedio de la semana: cada día con su tipo según los días de
  // entrenamiento de la etapa (o, si no tiene, la semana del plan). → { rows: [{ name, color, dash?, nolab?, segs: [{ a, b, v, tag }] }] } o null.
  // Nota de las calorías del plan (bajo el gráfico y en el informe). lines: el gráfico las muestra (nombra sus líneas).
  // one: el gráfico de una sola etapa (Panel por etapa). Los pasos de Requerimientos solo cuentan si está marcado «Sumar al GET».
  const KCAL_NOTE = (a, lines = true, one = false, obs = false) => `Calorías del plan: las kcal diarias de cada tipo de día ${one ? 'de la etapa' : 'en cada etapa'} (Plan › Planificación)${(a.dayTypes || []).length > 1 ? `; ${lines ? 'la línea discontinua es ' : ''}el promedio de la semana, con cada día según su tipo (los días de entrenamiento de la etapa)` : ''}. Mantenimiento (GET${lines ? ', línea de puntos' : ''}): estimado con la ecuación${a.req && a.req.sumarPasos ? ', el factor de actividad y los pasos' : ' y el factor de actividad'} de Plan › Requerimientos y el peso de inicio de ${one ? 'la etapa' : 'cada etapa'}; es una estimación.${obs ? ` Mantenimiento observado${lines ? ' (línea de puntos de color, sobre las semanas que usa)' : ''}: las kcal promedio del plan más lo que aportó el cambio de peso en las últimas 4 semanas de ${one ? 'la etapa' : 'cada etapa'} (sin la 1.ª), con ${fmt(num(a.req && a.req.kcalKg) ?? 7700)} kcal por kg; supone que comió lo del plan.` : ''}`;
  function kcalSteps(a, byStart) {
    const t = (d) => parseISO(d).getTime(), ok = byStart.filter((x) => x.s.inicio && x.s.fin).map((x) => Object.assign({ k: stageKcal(a, x.s) }, x));
    const seg = (x, v, txt) => ({ a: t(x.s.inicio), b: t(addDays(x.s.fin, 1)), v: v != null ? Math.round(v) : null, txt, tag: `E${x.i + 1} · ${x.s.tipo}` });
    const rows = (a.dayTypes || []).map((dt) => ({ name: dt.name, color: dcol(dt.color), segs: ok.map((x) => { const y = x.k.types.find((z) => z.dt === dt); return y ? seg(x, y.kcal) : null; }).filter(Boolean) })).filter((r) => r.segs.length);
    if (!rows.length) return null;
    const multi = (a.dayTypes || []).length > 1, avg = ok.filter((x) => multi && x.k.avg != null).map((x) => seg(x, x.k.avg));
    if (avg.length) rows.push({ name: 'Promedio de la semana', color: 'var(--text-2)', kind: 'avg', segs: avg });
    const get = ok.filter((x) => x.k.get).map((x) => seg(x, x.k.get.v));
    if (get.length) rows.push({ name: 'Mantenimiento (GET)', color: 'var(--chart-label)', kind: 'get', segs: get });
    // Mantenimiento observado: sobre las semanas que usa (obsMaint), con su cifra bajo la línea.
    const obs = ok.map((x) => ({ x, o: obsMaint(a, x.s) })).filter((z) => z.o.v != null).map((z) => ({ a: t(z.o.from), b: t(addDays(z.o.to, 1)), v: Math.round(z.o.v), txt: `${fmt(Math.round(z.o.v))} kcal (${obsTxt(z.o)})`, tag: `E${z.x.i + 1} · ${z.x.s.tipo}` }));
    if (obs.length) rows.push({ name: 'Mantenimiento observado', color: 'var(--vz-5)', kind: 'get', lab: 'Observado', below: true, segs: obs });
    const dif = ok.filter((x) => x.k.diff != null).map((x) => seg(x, null, `${fmtS(Math.round(x.k.diff), 0)} kcal (${fmtS(x.k.pct, 0)} %)`));
    if (dif.length) rows.push({ name: multi ? 'Promedio vs mantenimiento' : 'Plan vs mantenimiento', kind: 'diff', segs: dif });
    return { rows };
  }
  // Pasos diarios de una etapa: el promedio de los días con pasos anotados en sus fechas (Registro diario; el mismo del Panel
  // por etapa), su meta (la de la etapa o, si no tiene, la del proceso) y los días transcurridos hasta hoy.
  function stageSteps(a, s, today = todayISO()) {
    const p = stageDaily(a, s, (d) => num(d.pasos)), meta = num(s.pasos) ?? num(cfgOf(a).metaPasos);
    const days = s.inicio && s.inicio <= today ? daysBetween(s.inicio, s.fin && s.fin < today ? s.fin : today) + 1 : 0;
    return { avg: p.avg, n: p.n, days, meta, pct: p.avg != null && meta ? (p.avg / meta) * 100 : null };
  }
  const PASOS_NOTE = (lines = true, metas = '') => `Pasos diarios: el promedio de los pasos anotados en cada etapa (Registro diario) frente a la meta de pasos de la etapa${lines ? ' (línea de puntos)' : ''}${metas}.`;
  // Filas del panel de pasos del gráfico del proceso (mismo formato que kcalSteps): el promedio de cada etapa con pasos y su meta.
  function pasosSteps(a, byStart, today) {
    const t = (d) => parseISO(d).getTime(), ok = byStart.filter((x) => x.s.inicio && x.s.fin).map((x) => Object.assign({ p: stageSteps(a, x.s, today) }, x));
    const seg = (x, v, txt) => ({ a: t(x.s.inicio), b: t(addDays(x.s.fin, 1)), v: v != null ? Math.round(v) : null, txt, tag: `E${x.i + 1} · ${x.s.tipo}` });
    const has = ok.filter((x) => x.p.avg != null); if (!has.length) return null;
    const rows = [{ name: 'Promedio de la etapa', color: 'var(--vz-3)', segs: has.map((x) => seg(x, x.p.avg)) }];
    const meta = ok.filter((x) => x.p.meta).map((x) => seg(x, x.p.meta));
    if (meta.length) rows.push({ name: 'Meta de pasos', color: 'var(--chart-label)', kind: 'get', lab: 'Meta', segs: meta });
    const pct = has.filter((x) => x.p.pct != null).map((x) => seg(x, null, `${fmt(x.p.pct)} %`));
    if (pct.length) rows.push({ name: 'De la meta', kind: 'diff', segs: pct });
    rows.push({ name: 'Días con pasos', kind: 'diff', segs: has.map((x) => seg(x, null, `${x.p.n} de ${x.p.days}`)) });
    return { rows };
  }
  // Panel de pasos del gráfico de una etapa (Panel por etapa): los pasos de cada día anotado (barras) en las semanas ks hasta
  // hoy, su media de 7 días (con al menos 3 días anotados) y la meta de la etapa. En la tarjeta flotante, también el promedio
  // de la etapa y los días con pasos. null sin pasos anotados.
  const PASOS_DAY_NOTE = (meta) => `Pasos diarios: los pasos anotados cada día en el Registro diario (barras) y su media de 7 días (línea, con al menos 3 días anotados)${meta ? `, frente a la meta de la etapa (${fmt(meta)} pasos, línea de puntos)` : ''}.`;
  function pasosDaily(a, x, ks, today) {
    const t = (d) => parseISO(d).getTime(), s = x.s, tag = `E${x.i + 1} · ${s.tipo}`, ps = (d) => num(dailyOf(a, d).pasos);
    const one = (d, v) => ({ a: t(d), b: t(addDays(d, 1)), v, tag: d >= s.inicio && d <= s.fin ? tag : 'Semana previa' });
    const days = ks.flatMap((k) => weekDays(a, k)).filter((d) => d <= today && ps(d) != null);
    if (!days.length) return null;
    const ma = days.map((d) => { const v = Array.from({ length: 7 }, (_, j) => ps(addDays(d, -j))).filter((y) => y != null); return v.length >= 3 ? one(d, Math.round(mean(v))) : null; }).filter(Boolean);
    const p = stageSteps(a, s, today), whole = (v, txt) => ({ a: t(s.inicio), b: t(addDays(s.fin, 1)), v, txt, tag });
    const rows = [{ name: 'Pasos del día', color: 'var(--vz-3)', kind: 'bar', segs: days.map((d) => one(d, ps(d))) }];
    if (ma.length) rows.push({ name: 'Media de 7 días', color: 'var(--vz-3)', kind: 'ma', segs: ma });
    if (p.meta) rows.push({ name: 'Meta de pasos', color: 'var(--chart-label)', kind: 'get', lab: 'Meta', segs: [whole(p.meta)] });
    if (p.avg != null) rows.push({ name: 'Promedio de la etapa', kind: 'diff', segs: [whole(null, `${fmt(p.avg)} pasos${p.pct != null ? ` · ${fmt(p.pct)} % de la meta` : ''}`)] });
    if (p.n) rows.push({ name: 'Días con pasos', kind: 'diff', segs: [whole(null, `${p.n} de ${p.days}`)] });
    return { rows, tall: true, sub: 'pasos de cada día, su media de 7 días y la meta', subS: 'por día' }; // tall: más alto, por las barras
  }
  function processChart(a, byStart, ks, today, show = () => true) {
    const tt = (d) => parseISO(d).getTime(), marks = byStart.map((x) => ({ x: tt(x.s.inicio), label: `E${x.i + 1}`, long: `E${x.i + 1} · ${x.s.tipo}`, title: `E${x.i + 1} · ${x.s.tipo} · desde el ${fmtDate(x.s.inicio)}` }));
    const lines = weightLines(a, ks, Math.min(...byStart.map((x) => minWeighs(x.s))), show);
    const goals = !show('goal') ? [] : byStart.filter((x) => x.s.inicio <= today).map((x) => { const p0 = stageP0(a, x.s, stageNow(a, x.s).sk).p0; return p0 != null ? stageGoalSeries(a, x.s, p0, ks, `E${x.i + 1} · `) : null; }).filter(Boolean);
    return { marks, svg: lines ? chartSVG([...goals, ...lines], { fmtY: (v) => fmt(v, 1), height: 300, unit: 'kg', key: 'weight', marks: show('marks') ? marks : [], xFrom: show('marks') && marks.length ? Math.min(...marks.map((m) => m.x)) : null, steps: show('kcal') ? kcalSteps(a, byStart) : null, pasos: show('pasos') ? pasosSteps(a, byStart, today) : null }) : null };
  }
  // Composición corporal por semana (la medida elegida en el Panel, a.ui.chartMetric) en las semanas ks.
  function bodyChart(a, ks, marks) {
    const metrics = bodyMetrics(absNav(ks.map((k) => weekMeasures(a, k)))), mdef = metrics.find((x) => x[0] === (a.ui.chartMetric || 'abd')) || metrics[0];
    const pts = ks.map((k) => ({ x: parseISO(weekStart(a, k)).getTime(), y: mdef[2](weekMeasures(a, k)), label: weekName(a, k), head: `${weekName(a, k)} · ${weekRangeTxt(a, k)}` })).filter((pt) => pt.y != null);
    return { metrics, mdef, svg: pts.length ? chartSVG([bodySeries(pts, mdef)], { fmtY: (v) => fmt(v, 1), height: 220, marks, unit: bodyUnit(mdef), key: 'body' }) : null };
  }
  // Panel de todo el proceso: desde la semana previa a la primera etapa hasta la semana de hoy (o la última, si el proceso
  // ya terminó). Las semanas y las etapas nuevas se suman solas, porque salen de las fechas de las etapas (timeline).
  // Cada semana se evalúa con la meta de su etapa; el «Cómo va» es el de la etapa en curso (o la última que empezó).
  function segPanelAll(a, dated) {
    const cw = currentWeek(a);
    const { today, byStart, first, lastEnd, end, begun, ref, proc, ro, P0, p0src, pL } = processWeight(a, dated);
    const ks = processWeeks(a, today);
    const nowR = stageNow(a, ref.s), wRef = wkOf(a, nowR.kRef), st = nowR.st, r14 = ro ? rolling14(a, proc) : null;
    const dkg = pL != null && P0 != null ? pL - P0 : null, dpct = dkg != null ? (dkg / P0) * 100 : null;
    const wks = ro ? (daysBetween(first.s.inicio, ro.d) + 1) / 7 : 0, rate = dkg != null && wks >= 1 ? weeklyPct(pL, P0, wks) : null;
    const anyGain = byStart.some((x) => isGainLvl(x.s));
    const kpi = kpiCell;
    const scTxt = (x) => (x.avg != null ? `<span class="sc-val" style="--sc:${scaleColor(x.avg, 0, 5)}">${fmt(x.avg, 1)}</span>` : '—');
    const rng = { inicio: first.s.inicio, fin: end }, dly = (fn) => stageDaily(a, rng, fn);
    const adh = dly((d) => num(d.adh)), sue = dly((d) => num(d.sueno)), ene = dly((d) => num(d.energia)), sac = dly((d) => num(d.saciedad)), pasos = dly((d) => num(d.pasos)), pesajes = dly((d) => num(d.peso));
    const nDias = (x) => (x.n ? `${x.n} ${x.n === 1 ? 'día anotado' : 'días anotados'} en el proceso. ` : '');
    const planned = ks.reduce((n, k) => { const w = wkOf(a, k); return n + (w.s && w.start <= today ? (w.s.diasPeso || []).length : 0); }, 0);
    const meta = num(ref.s.pasos) ?? num(cfgOf(a).metaPasos);
    // Semanas evaluadas (con su meta de etapa) hasta hoy.
    const evals = ks.filter((k) => { const w = wkOf(a, k); return w.s && w.start <= today; }).map((k) => status(a, k));
    const judged = evals.filter((x) => x.key !== 'none'), inGoal = judged.filter((x) => x.key === 'ok').length, byLab = {};
    judged.forEach((x) => { byLab[x.label] = (byLab[x.label] || 0) + 1; });
    const cnt = { done: 0, now: 0, next: 0 }; byStart.forEach((x) => { cnt[stageState(x.s)]++; });
    const procWk = begun ? Math.ceil((daysBetween(first.s.inicio, end) + 1) / 7) : 0;
    const eName = (x) => `E${x.i + 1} · ${esc(x.s.tipo)}`;
    const KC = new Map(byStart.map((x) => [x.s, stageKcal(a, x.s)])), anyKc = [...KC.values()].some((k) => k.types.length), anyGet = [...KC.values()].some((k) => k.get);
    const OB = new Map(byStart.map((x) => [x.s, obsMaint(a, x.s, today)])), anyObs = [...OB.values()].some((o) => o.v != null), anyMt = anyGet || anyObs;
    // Mantenimiento: el GET de la etapa y el observado (con su diferencia en la pastilla; verde hasta ±100 kcal).
    const maintCell = (k) => { const o = OB.get(k.s), G = k.get, d = G && o.v != null ? Math.round(o.v - G.v) : null;
      return `<td class="num nowrap"><div class="mt-pair">${G ? `<span>GET</span><b>${fmt(G.v)}</b>` : ''}<span>Observado</span><b class="${o.v != null ? 'obs' : 'muted'}">${o.v != null ? fmt(o.v) : '—'}</b></div>${d != null ? `<div><span class="gc-cmp ${Math.abs(d) <= 100 ? 'near' : 'far'}" title="Observado frente al GET de la etapa">${fmtS(d, 0)} kcal vs GET</span></div>` : o.v == null ? `<div class="muted small">${{ next: 'aún no empieza', few: 'faltan pesajes', kcal: 'faltan kcal' }[o.why] || ''}</div>` : ''}</td>`; };
    const kcCells = (k) => (!anyKc ? '' : `<td class="num nowrap kc-cell">${k.types.length ? k.types.map((y) => `<div><span class="kdt" style="--dc:${dcol(y.dt.color)}" title="${esc(y.dt.name)}">${esc(dtInitial(y.dt))}</span>${fmt(y.kcal)}</div>`).join('') + (k.multi && k.avg != null ? `<div class="muted small">prom. ${fmt(k.avg)}</div>` : '') : '—'}</td>`
      + (anyMt ? maintCell(k) : '') + (anyGet ? `<td class="num nowrap">${k.diff != null ? `<b>${fmtS(Math.round(k.diff), 0)}</b><div class="muted small">${fmtS(k.pct, 0)} %</div>` : '—'}</td>` : ''));
    const PS = new Map(byStart.map((x) => [x.s, stageSteps(a, x.s, today)])), anyPs = [...PS.values()].some((p) => p.avg != null);
    const psCell = (p) => (!anyPs ? '' : `<td class="num nowrap">${p.avg != null ? `${fmt(p.avg)}<div class="muted small">${p.pct != null ? `${fmt(p.pct)} % de ${fmt(p.meta)}` : `${p.n} ${p.n === 1 ? 'día' : 'días'}`}</div>` : '—'}</td>`);
    const stRows = byStart.map((x) => {
      const s = x.s, n = stageNow(a, s), { p0 } = stageP0(a, s, n.sk), pF = n.ro ? n.ro.avg : null;
      const d = pF != null && p0 != null ? pF - p0 : null;
      const w = n.ro ? (daysBetween(s.inicio, n.ro.d) + 1) / 7 : 0, rt = d != null && w >= 1 ? weeklyPct(pF, p0, w) : null;
      const pes = stageDaily(a, s, (v) => num(v.peso)), ad = stageDaily(a, s, (v) => num(v.adh));
      const pl = ((s.diasPeso || []).length) * n.sk.filter((k) => wkOf(a, k).start <= today).length;
      return `<tr class="${n.stt === 'now' ? 'today' : ''}"><td class="nowrap"><button type="button" class="stg-link" data-action="panelGoStage" data-id="${esc(s.id)}" title="Ver esta etapa en el Panel">${eName(x)}</button>${n.stt === 'now' ? ' <span class="pill gold">En curso</span>' : ''}</td>
        <td class="nowrap">${fmtDate(s.inicio, true)} – ${fmtDate(s.fin, true)}<div class="muted small">${stageDur(s)}</div></td>
        <td class="stg-meta">${((m) => { const c = m.indexOf(' · '), nb = (x) => esc(x.replace(/ – /g, '\u00a0–\u00a0').replace(/ %/g, '\u00a0%'));
          return c < 0 ? nb(m) : `${esc(m.slice(0, c))}<div class="muted small">${nb(m.slice(c + 3))}</div>`; })(stageMetaShort(s))}</td>${kcCells(KC.get(s))}${psCell(PS.get(s))}
        <td class="num nowrap">${rt != null ? `${fmtS(rt)} %/sem${isGainLvl(s) ? `<div class="muted small">${fmtS((Math.pow(1 + rt / 100, SEM_MES) - 1) * 100)} %/mes</div>` : ''}` : '—'}</td>
        <td class="nowrap"><span class="pill ${n.stt === 'next' ? '' : pillCls[n.st.key]}" title="${esc(n.st.msg)}">${esc(n.stt === 'next' ? 'Próxima' : n.st.label)}</span></td>
        <td class="num">${pes.n}${pl ? `<span class="muted"> / ${pl}</span>` : ''}</td><td class="num">${ad.avg != null ? fmt(ad.avg, 1) : '—'}</td></tr>`;
    }).join('');
    // Todas las semanas, agrupadas por etapa (la semana previa va con la primera; los días entre etapas, «Sin etapa»).
    let prevG = null;
    const wkRows = ks.map((k) => {
      const w = wkOf(a, k), s = w.s || (w.pre ? w.forS : null), g = s ? s.id : '__gap', x = s && dated.find((y) => y.s === s);
      const head = g === prevG ? '' : `<tr class="grp-row"><td colspan="9">${x ? `<b>${eName(x)}</b> <span class="muted">· ${fmtDate(s.inicio, true)} – ${fmtDate(s.fin, true)} · ${esc(stageMetaShort(s))}</span>` : '<b>Sin etapa</b> <span class="muted">· días entre etapas</span>'}</td></tr>`;
      prevG = g;
      return head + panelWeekRow(a, k, cw);
    }).join('');
    const pc = processChart(a, byStart, ks, today, chartShow(a)), bc = bodyChart(a, ks, pc.marks), metrics = bc.metrics;
    return `
    <div class="row panel-top">
      <div class="muted">Todo el proceso: cada semana desde la previa a la primera etapa hasta hoy, evaluada con la meta de su etapa. Las semanas y etapas nuevas se suman solas.</div>
      <div class="row panel-pick">${panelModeSeg(a)}${segPdfBtn(a)}</div>
    </div>
    <section class="card status-hero is-hero">
      <div><div class="k-label label"><span class="sh-chip">Cómo va · E${ref.i + 1} ${esc(String(ref.s.tipo))}${wRef.s === ref.s ? ` · semana ${wRef.j + 1} de ${wRef.n}` : ''}</span></div><div class="status-big ${st.key}"><span class="st-dot" aria-hidden="true"></span>${st.label}</div><div class="muted small mt8">${st.msg}</div>
        <button type="button" class="btn sm ghost mt8" data-action="panelGoStage" data-id="${esc(ref.s.id)}">Ver la etapa E${ref.i + 1} ›</button></div>
      <div><div class="label">Cambio total del proceso</div><div class="big-num" style="font-size:28px">${dkg != null ? `${fmtS(dkg, 1)} kg` : '—'}</div><div class="small muted">${dkg != null ? `${fmtS(dpct, 1)} %: desde ${fmt(P0, 1)} kg (${p0src} de E${first.i + 1}) hasta la media de 7 días al ${fmtDate(ro.d, true)}.` : begun ? 'Faltan pesajes o el peso de partida de la primera etapa.' : `El proceso empieza el ${fmtDate(first.s.inicio)}.`}</div></div>
      <div><div class="label">Ritmo promedio</div><div class="big-num" style="font-size:28px">${rate != null ? `${fmtS(rate)}%<small>/sem</small>` : '—'}</div><div class="small muted">${rate != null ? `Cambio total repartido en ${fmt(wks, 1)} semanas${anyGain ? ` (${fmtS((Math.pow(1 + rate / 100, SEM_MES) - 1) * 100)} %/mes)` : ''}.` : 'Se calcula desde la primera semana del proceso.'}</div></div>
      <div><div class="label">Tendencia 14 días</div><div class="big-num" style="font-size:28px">${r14 && r14.pct != null ? `${fmtS(r14.pct)}%<small>/sem</small>` : '—'}${r14 && r14.pct != null && r14.partial ? '<span class="inc-pill hero-inc">Faltan datos</span>' : ''}</div><div class="small muted">${r14 ? (r14.pct != null ? `Últimos 14 días al ${fmtDate(r14.d, true)} frente a los 14 anteriores, aunque crucen etapas.` : 'Faltan pesajes en los 14 días anteriores.') : 'Sin pesajes todavía.'}</div></div>
    </section>
    <div class="card mt16 kpi-box">${wdCard(a)}<div class="kpi-strip">
      ${kpi(`Proceso · ${byStart.length} ${byStart.length === 1 ? 'etapa' : 'etapas'}`, begun ? `Semana ${procWk}` : 'Próximo', `Desde el ${fmtDate(first.s.inicio)}${cnt.done ? ` · ${cnt.done} ${cnt.done === 1 ? 'terminada' : 'terminadas'}` : ''}${cnt.now ? ' · 1 en curso' : ''}${cnt.next ? ` · ${cnt.next} ${cnt.next === 1 ? 'próxima' : 'próximas'}` : ''}.`, byStart.length > 1 ? wkSeg(byStart.length, cnt.now ? cnt.done : -1, cnt.done) : '')}
      ${kpi('Peso actual · media 7 días', pL != null ? `${fmt(pL, 2)}<small>kg</small>` : '—', ro ? `Promedio de los 7 días al ${fmtDate(ro.d)} (${ro.nA} ${ro.nA === 1 ? 'pesaje' : 'pesajes'}).` : 'Aún no hay pesajes en el proceso.')}
      ${kpi('Semanas en la meta', judged.length ? `${inGoal}<small>/ ${judged.length}</small>${dpill(`${fmt((inGoal / judged.length) * 100)} %`)}` : '—', judged.length ? `Evaluadas: ${Object.keys(byLab).map((l) => `${byLab[l]} ${esc(l.toLowerCase())}`).join(', ')}.${evals.length > judged.length ? ` ${evals.length - judged.length} sin evaluar (ajuste, faltan pesajes o en curso).` : ''}` : 'Aún no hay semanas evaluadas.')}
      ${kpi('Pesajes · proceso', `${pesajes.n}${planned ? `<small>/ ${planned}</small>` : ''}`, 'Días con peso desde el inicio de la primera etapa. La meta suma los días de pesaje de cada etapa en las semanas transcurridas.')}
      ${kpi('Pasos · promedio diario', pasos.avg != null ? `${fmt(pasos.avg)}${meta ? dpill(`${fmt((pasos.avg / meta) * 100)} % de la meta`, pasos.avg >= meta ? 'ok' : '') : ''}` : '—', nDias(pasos) + (meta ? `Meta de E${ref.i + 1}: ${fmt(meta)} pasos.` : ''))}
      ${kpi('Adherencia · promedio', adh.avg != null ? `${scTxt(adh)}<small>/ 5</small>` : '—', nDias(adh) + 'Si baja de 4, el problema es la adherencia, no la dieta.', dscale(adh))}
      ${kpi('Sueño / energía · promedio', `${scTxt(sue)} / ${scTxt(ene)}`, 'Promedio del proceso. Escalas 0–5: bajo 3 sostenido es señal de alerta.', sue.avg != null || ene.avg != null ? `<div class="dpair"><span>Sueño</span>${dscale(sue)}<span>Energía</span>${dscale(ene)}</div>` : '')}
      ${kpi('Saciedad · promedio', sac.avg != null ? `${scTxt(sac)}<small>/ 5</small>` : '—', nDias(sac) + 'Saciedad percibida (escala 0 a 5).', dscale(sac))}
    </div></div>
    ${weightSummary(a, dated, null)}
    <section class="card mt16">
      <div class="card-head">${chIc('layers')}<h3>Etapas del proceso</h3><span class="sub">${byStart.length} ${byStart.length === 1 ? 'etapa' : 'etapas'} · ${fmtDate(first.s.inicio)} – ${fmtDate(lastEnd)}</span><span class="spacer"></span>${chGoHref('#/plan/planif', 'Abrir Plan › Planificación')}</div>
      <div class="table-wrap" style="border:0;border-radius:0"><table class="t"><thead><tr><th>Etapa</th><th>Fechas</th><th>Meta</th>${anyKc ? `<th class="num">Kcal/día del plan</th>${anyMt ? '<th class="num" title="GET de la etapa (fórmula) y mantenimiento observado (últimas 4 semanas de la etapa)">Mantenimiento</th>' : ''}${anyGet ? '<th class="num" title="Promedio de la semana frente al mantenimiento (GET) estimado de la etapa">vs. mantenimiento</th>' : ''}` : ''}${anyPs ? '<th class="num" title="Promedio de los pasos diarios anotados en la etapa y % de su meta">Pasos/día</th>' : ''}<th class="num">Ritmo prom.</th><th>Estado</th><th class="num">Pesajes</th><th class="num">Adherencia</th></tr></thead>
        <tbody>${stRows}</tbody></table></div>
      <div class="card-body hint" style="padding-top:10px">${anyKc ? `Kcal/día del plan: las de cada tipo de día en la etapa${a.dayTypes.length > 1 ? ' y su promedio de la semana' : ''}.${anyMt ? ` Mantenimiento: ${anyGet ? 'el GET de la etapa (fórmula con su peso de inicio) y ' : ''}el observado (kcal del plan corregidas por el cambio de peso de las últimas 4 semanas de la etapa, sin la 1.ª)${anyGet ? '; la pastilla es su diferencia (verde: hasta ±100 kcal)' : ''}. El cálculo de cada uno está en Por etapa.` : ''}${anyGet ? ' vs. mantenimiento: ese promedio frente al GET (kcal/día y %).' : ''} ` : ''}${anyPs ? 'Pasos/día: el promedio de los pasos anotados en la etapa (Registro diario) y el % de su meta de pasos. ' : ''}Ritmo prom.: el cambio de peso de la etapa (ver el resumen de arriba) repartido por semana. Estado: el «Cómo va» de cada etapa. Toca una etapa para verla en detalle.</div>
    </section>
    <section class="card mt16">
      <div class="card-head">${chIc('chart')}<h3>Evolución del peso · todo el proceso</h3><span class="spacer"></span>
        ${chartPick(a, [LG_DOTS, LG_MA7, LG_MA14, ['goal', 'Meta de cada etapa', '<i class="band"></i>'], ['marks', 'Inicio de etapa', '<i class="vmark"></i>'], ['kcal', 'Kcal por tipo de día', '<i class="kstep"></i>'], ...(anyPs ? [['pasos', 'Pasos por etapa', '<i class="pstep"></i>']] : [])])}</div>
      <div class="card-body">${pc.svg || NO_WEIGHTS}${((sk, sp) => (pc.svg && (sk || sp) ? `<div class="hint mt8">${sk ? KCAL_NOTE(a, true, false, byStart.some((x) => obsMaint(a, x.s, today).v != null)) + ' ' : ''}${sp ? PASOS_NOTE() + ' ' : ''}Pasa el mouse o toca el gráfico para ver ${((l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0]))(['el peso', ...(sk ? ['las calorías'] : []), ...(sp ? ['los pasos'] : [])])} de ese día.</div>` : ''))(chartShow(a)('kcal'), anyPs && chartShow(a)('pasos'))}</div>
    </section>
    <section class="card mt16">
      <div class="card-head">${chIc('list')}<h3>Todas las semanas</h3><span class="sub">${ks.length} ${ks.length === 1 ? 'semana' : 'semanas'} · ${fmtDate(weekStart(a, ks[0]), true)} – ${fmtDate(wkOf(a, ks[ks.length - 1]).end, true)}</span><span class="spacer"></span>${chGoTab('semanal', 'Abrir el Seguimiento semanal')}</div>
      <div class="table-wrap" style="border:0;border-radius:0"><table class="t">${panelWeekHead('Meta')}<tbody>${wkRows}</tbody></table></div>
      <div class="card-body hint" style="padding-top:10px">% logrado: promedio de la semana frente al de los 7 días anteriores (la semana 1 de cada etapa, frente a la semana anterior a ella). Cada semana se evalúa con la meta de su etapa; la semana 1 de una pérdida, una ganancia o un descanso de la dieta es de ajuste y no se evalúa. Las semanas siguientes se agregan solas a medida que pasan.</div>
    </section>
    <section class="card mt16">
      <div class="card-head">${chIc('ruler')}<h3>Composición corporal por semana · todo el proceso</h3><span class="spacer"></span>
        ${SEL('ui.chartMetric', metrics.map((x) => [x[0], x[1]]), { attrs: 'style="width:auto;height:32px"' })}</div>
      <div class="card-body">${bc.svg || '<div class="muted center" style="padding:30px">Registra pliegues o perímetros en el “Registro diario de peso” para ver la tendencia (se grafica el promedio de cada semana).</div>'}</div>
    </section>`;
  }

  // Peso diario, media de 7 días y meta de las semanas indicadas: franja del rango de pérdida o trayectoria del % buscado,
  // desde p0 (peso de partida de la etapa s, al día de su inicio).
  function weightChart(a, ks, p0, s, show = () => true) {
    if (!ks) ks = Array.from({ length: weekCount(a) + 1 }, (_, k) => k);
    const lines = weightLines(a, ks, minWeighs(s), show); if (!lines) return NO_WEIGHTS;
    // Bajo las fechas, las calorías del plan de la etapa y sus pasos de cada día (como en el gráfico de todo el proceso).
    const x = s ? { s, i: stagesOf(a).indexOf(s) } : null;
    return chartSVG([...(s && p0 != null && show('goal') ? [stageGoalSeries(a, s, p0, ks)] : []), ...lines], { fmtY: (v) => fmt(v, 1), height: 300, unit: 'kg', key: 'weight',
      steps: x && show('kcal') ? kcalSteps(a, [x]) : null, pasos: x && show('pasos') ? pasosDaily(a, x, ks, todayISO()) : null });
  }
  const NO_WEIGHTS = '<div class="muted center" style="padding:40px">Aún no hay pesajes en estas fechas. Regístralos en “Registro diario de peso”.</div>';
  // ---- Qué se ve en el gráfico del peso (Panel y PDF) ----
  // a.ui.chartOff: claves ocultas (campo opcional de ui, sin migración): 'dots' peso diario, 'ma7' media de 7 días,
  // 'ma14' media de 14 días, 'goal' meta de la etapa (franja o trayectoria) y 'marks' inicio de cada etapa (todo el proceso).
  // Siempre queda al menos una serie del peso; si la lista las ocultara todas, se muestran.
  const WEIGHT_SERIES = ['dots', 'ma7', 'ma14'];
  const chartOff = (a) => (a && a.ui && Array.isArray(a.ui.chartOff) ? a.ui.chartOff : []);
  function chartShow(a) {
    let off = chartOff(a); if (WEIGHT_SERIES.every((k) => off.includes(k))) off = off.filter((k) => !WEIGHT_SERIES.includes(k));
    return (k) => !off.includes(k);
  }
  // Leyenda que también elige: cada elemento se toca para mostrarlo u ocultarlo. items: [clave, nombre, muestra].
  function chartPick(a, items) {
    const show = chartShow(a), hidden = items.some(([k]) => !show(k));
    return `<div class="legend lg-pick" role="group" aria-label="Qué mostrar en el gráfico (también en el PDF)">${items.map(([k, l, i]) => `<button type="button" aria-pressed="${show(k)}" data-action="chartSeries" data-k="${k}" title="${show(k) ? 'Ocultar' : 'Mostrar'} en el gráfico y en el PDF">${i}${esc(l)}</button>`).join('')}${hidden ? '<button type="button" class="lg-all" data-action="chartAll" title="Mostrar todo en el gráfico y en el PDF">Ver todo</button>' : ''}</div>`;
  }
  const LG_DOTS = ['dots', 'Peso diario', '<i class="dot" style="background:var(--chart-dots)"></i>'], LG_MA7 = ['ma7', 'Media de 7 días', '<i style="background:var(--accent)"></i>'], LG_MA14 = ['ma14', 'Media de 14 días', '<i class="dash14"></i>'];
  // Peso diario y medias móviles de 7 y 14 días en las semanas ks (m: mínimo de pesajes de la media de 7 días). null sin pesajes.
  // show(k): qué series se dibujan (por defecto, todas).
  function weightLines(a, ks, m, show = () => true) {
    const t = (d) => parseISO(d).getTime(), daily = [];
    ks.forEach((k) => weekDays(a, k).forEach((d) => { const v = num(dailyOf(a, d).peso); if (v != null) daily.push({ x: t(d), y: v, label: `${fmtDate(d)} · ${fmt(v, 1)} kg` }); }));
    if (!daily.length) return null;
    const d0 = weekStart(a, ks[0]), d1 = wkOf(a, ks[ks.length - 1]).end;
    const mv = movingAvg(a, d0, d1, m).map((p) => ({ x: t(p.d), y: p.v, label: `${fmtDate(p.d)} · media 7 días ${fmt(p.v, 2)} kg (${p.n} ${p.n === 1 ? 'pesaje' : 'pesajes'})` }));
    const mv14 = movingAvg(a, d0, d1, 2 * m, 14).map((p) => ({ x: t(p.d), y: p.v, label: `${fmtDate(p.d)} · media 14 días ${fmt(p.v, 2)} kg (${p.n} pesajes)` }));
    return [['dots', { pts: daily, color: 'var(--chart-dots)', type: 'dots', name: 'Peso diario' }], ['ma14', { pts: mv14, color: 'var(--vz-1)', type: 'mline', dash: true, name: 'Media 14 días', tipDec: 2 }], ['ma7', { pts: mv, color: 'var(--accent)', type: 'mline', name: 'Media 7 días', last: true, lastLab: 'Media 7 días', lastDay: true, lastDec: 2, tipDec: 2 }]].filter(([k]) => show(k)).map(([, x]) => x);
  }
  // Meta de la etapa s en el gráfico, desde p0 (su peso de partida) y semana a semana en las semanas ks que son suyas:
  // franja del rango de pérdida o del ritmo de ganancia, meta de la recuperación o trayectoria del % buscado.
  // tag: prefijo de las etiquetas («E2 · »), para el gráfico de todo el proceso.
  function stageGoalSeries(a, s, p0, ks, tag = '') {
    const t = (d) => parseISO(d).getTime(), mode = bandMode(s), rb0 = mode === 'rec' ? recBandAt(s, p0, s.inicio) : null;
    const band = [{ x: t(s.inicio), y: p0, y2: rb0 ? rb0.hi : p0, label: `${tag}Inicio · ${fmt(p0, 1)} kg` }], line = [{ x: t(s.inicio), y: p0, label: `${tag}Inicio · ${fmt(p0, 1)} kg` }];
    let lo = p0, hi = p0, v = p0;
    ks.filter((k) => wkOf(a, k).s === s).forEach((k) => {
      const w = wkOf(a, k), f = w.days.length / 7, x = t(addDays(w.end, 1)), wl = weekLabel(a, k).toLowerCase();
      if (mode === 'rec') { const rb = recBandAt(s, p0, w.end); if (rb) band.push({ x, y: rb.lo, y2: rb.hi, label: `${tag}Fin de la ${wl} · meta ${fmt(rb.lo, 1)} – ${fmt(rb.hi, 1)} kg` }); }
      else if (mode === 'band') { const r = bandRates(a, k); if (r) { lo *= Math.pow(1 + r.lo / 100, f); hi *= Math.pow(1 + r.hi / 100, f); } band.push({ x, y: lo, y2: hi, label: `${tag}Fin de la ${wl} · rango ${fmt(lo, 1)} – ${fmt(hi, 1)} kg` }); }
      else { v *= Math.pow(1 + (buscado(a, k) || 0) / 100, f); line.push({ x, y: v, label: `${tag}Objetivo al fin de la ${wl} · ${fmt(v, 2)} kg` }); }
    });
    const name = tag + (mode === 'line' ? 'Trayectoria objetivo' : mode === 'rec' ? 'Meta de la recuperación' : stageKind(s) === 'loss' ? 'Rango de pérdida' : 'Ritmo de ganancia');
    return mode === 'line' ? { pts: line, color: 'var(--muted)', type: 'dash', name } : { pts: band, color: 'var(--ok)', type: 'band', name };
  }

  // marks: líneas verticales con nombre ({ x, label, title }), p. ej. el inicio de cada etapa. xFrom: el eje x parte a más
  // tardar en esa fecha (para que se vea la línea de la primera etapa aunque los datos visibles empiecen después).
  // Gráficos de línea del Panel (peso y composición corporal): la meta como franja rayada, la marca «Hoy», el último
  // valor de las series con `last`, el nombre de cada etapa en una pastilla (marks) y una tarjeta flotante con los datos
  // del día al pasar el mouse o tocar (cxShow; los datos quedan en CX, no en el HTML). Se dibuja al ancho real de su
  // recuadro (fitBox, abajo); bajo 560 px va más bajo, con márgenes chicos y el subtítulo corto en las calorías.
  // Con CH_PRINT > 0 (mientras se arma el informe en PDF) es el mismo dibujo, siempre ancho, sin «Hoy» ni tarjeta flotante;
  // printSvg cambia sus colores por los de PRINT_COLORS.
  // marks: líneas verticales con nombre ({ x, label, long?, title }), p. ej. el inicio de cada etapa. xFrom: el eje x parte
  // a más tardar en esa fecha (para que se vea la línea de la primera etapa aunque los datos visibles empiecen después).
  // Serie: { pts: [{ x, y, y2?, head? }], color, type: 'dots' | 'mline' | 'line' | 'dash' | 'band', dash?, name?,
  //   last? (marca el último valor), lastDec?, tipDec? (decimales en la tarjeta), area? (área rayada bajo la línea),
  //   scrColor? (color solo en la pantalla) }.
  // unit: unidad de la tarjeta flotante y del último valor. head: título de la tarjeta (si no, el día).
  let CH_PRINT = 0;
  const CX = new Map(); let cxN = 0;
  // Gráficos al ancho real (pedido del usuario: al cambiar el zoom del navegador, el gráfico cambia de tamaño como el resto).
  // En la pantalla cada gráfico se dibuja con el ancho que mide su recuadro: 1 unidad del SVG = 1 px, así la letra, los
  // márgenes y el alto quedan en px como en el resto de la app. El recuadro (.chart-box[data-fit]) sabe cómo dibujarse
  // (FIT) y con qué ancho se dibujó (data-w); chartFit lo vuelve a dibujar si su ancho cambió: al terminar render y, con
  // el ResizeObserver, al cambiar el zoom, la ventana o el panel lateral. fitGuess recuerda el último ancho de cada clase
  // de gráfico (key) para acertar desde el primer dibujo. El informe en PDF (CH_PRINT) no cambia: siempre 1000 de ancho.
  const FIT = new Map(), fitGuess = new Map(); let fitN = 0, fitRaf = 0;
  const fitRO = window.ResizeObserver ? new ResizeObserver((es) => {
    if (!fitRaf && es.some((e) => Math.abs(Math.round(e.contentRect.width) - +e.target.dataset.w) > 1)) fitRaf = requestAnimationFrame(() => { fitRaf = 0; chartFit(); });
  }) : null;
  function fitBox(key, draw) { const fid = `f${++fitN}`; FIT.set(fid, { key, draw }); return draw(fitGuess.get(key) || 1000, fid); }
  const fitAttrs = (fid, W) => (fid ? ` data-fit="${fid}" data-w="${W}"` : '');
  function chartFit() {
    const live = new Set();
    document.querySelectorAll('.chart-box[data-fit]').forEach((box) => {
      const fid = box.dataset.fit, f = FIT.get(fid), w = Math.round(box.getBoundingClientRect().width); live.add(fid);
      if (!f || w < 120) return; // oculto (pestaña o sección cerrada): se dibuja al verse
      fitGuess.set(f.key, w);
      if (Math.abs(w - +box.dataset.w) <= 1) return;
      if (box.dataset.cx) CX.delete(box.dataset.cx);
      box.outerHTML = f.draw(w, fid);
    });
    FIT.forEach((_, k) => { if (!live.has(k)) FIT.delete(k); });
    if (fitRO) { fitRO.disconnect(); document.querySelectorAll('.chart-box[data-fit]').forEach((b) => fitRO.observe(b)); }
  }
  function chartSVG(series, opts = {}) {
    if (CH_PRINT > 0) return chartDraw(series, opts, 1000, null);
    return fitBox(opts.key || 'chart', (w, fid) => chartDraw(series, opts, w, fid));
  }
  function chartDraw(series, opts, W, fid) {
    const { height = 280, fmtY = (v) => v, marks = [], xFrom = null, unit = '', steps = null, pasos = null } = opts, prn = !fid;
    const narrow = !prn && W < 560, fs = 12;
    const H = narrow ? Math.round(height * 0.8) : height, L = narrow ? 48 : 52, B = narrow ? 32 : 30; let R = narrow ? 10 : 18;
    const all = series.flatMap((x) => x.pts.flatMap((p) => (p.y2 != null ? [p, { x: p.x, y: p.y2 }] : [p])));
    if (!all.length) return '';
    let x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x));
    if (xFrom != null && xFrom < x0 && xFrom < x1) x0 = xFrom;
    if (x0 === x1) { x0 -= 86400000 * 3; x1 += 86400000 * 3; }
    // Último valor (series con `last`): va a la derecha del final de la línea, donde ya no hay datos, sin recuadro que tape
    // las líneas. Si no cabe (la etapa terminó y la línea llega al borde), el gráfico deja ese espacio a la derecha.
    // lastDay: junto a la cifra va también el último pesaje (la serie de puntos, si se ve), con su marca; el de más peso
    // va arriba, como en el gráfico.
    const fv = fs + 1, fsub = fs - 1, unitT = unit ? ' ' + unit : '', dotS = series.find((x) => x.type === 'dots' && x.pts.length);
    const endLabs = series.filter((x) => x.last && x.pts.length).map((x) => {
      const p = x.pts.reduce((m, q) => (q.x > m.x ? q : m)), dPt = x.lastDay && dotS ? dotS.pts.reduce((m, q) => (q.x > m.x ? q : m)) : null;
      const rows = [{ lab: x.lastLab ? (narrow ? x.lastLab.replace(' días', ' d') : x.lastLab) : '', val: `${x.lastDec != null ? fmt(p.y, x.lastDec) : fmtY(p.y)}${unitT}`, mk: 'line', c: x.scrColor || x.color, v: p.y, b: 700 }];
      if (dPt) { const dd = iso(new Date(dPt.x)); rows.push({ lab: !prn && dd === todayISO() ? (narrow ? 'Pesaje hoy' : 'Pesaje de hoy') : `Pesaje ${fmtDate(dd, true)}`, val: `${fmt(dPt.y, 2)}${unitT}`, mk: 'dot', c: dotS.color, v: dPt.y, b: 600 }); }
      rows.sort((a, b) => b.v - a.v); const mk = rows.length > 1 ? 14 : 0;
      const w = mk + Math.max(...rows.map((r) => Math.max(r.val.length * fv * 0.6, r.lab.length * fsub * 0.56))) + 6, rh = (r) => (r.lab ? fsub + fv + 7 : fv + 6);
      return { x, p, dPt, rows, mk, rh, w, h: rows.reduce((t, r) => t + rh(r), 0) + (rows.length - 1) * 6, f: (Math.max(p.x, dPt ? dPt.x : -Infinity) - x0) / ((x1 - x0) || 1) };
    });
    const GAP = 10; endLabs.forEach((e) => { if (e.f > 0) R = Math.max(R, Math.ceil(W - L - (W - 3 - GAP - e.w - L) / e.f)); });
    const tNow = parseISO(todayISO()).getTime(), hasNow = !prn && tNow > x0 && tNow < x1;
    // Inicio de cada etapa. Su nombre y «Hoy» van en una franja sobre el área de datos, así no tapan nada.
    const mk = marks.filter((m) => m.x >= x0 && m.x <= x1).sort((p, q) => p.x - q.x), Tp = hasNow || mk.length ? 30 : 14;
    let y0 = Math.min(...all.map((p) => p.y)), y1 = Math.max(...all.map((p) => p.y));
    const padY = (y1 - y0) * 0.12 || 1; y0 -= padY; y1 += padY;
    const sx = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
    const sy = (y) => Tp + (1 - (y - y0) / (y1 - y0)) * (H - Tp - B);
    // Lugar de cada cifra del final: a la derecha del último punto y a la altura más cercana a él donde no tape nada
    // (franja de la meta, líneas, pesajes, inicio de etapa, «Hoy» ni otra cifra). Se prueba justo después del punto y
    // después de cada línea vertical que lo impida; si a la derecha no hay un hueco libre, el gráfico deja ese espacio
    // en el margen derecho, donde no hay datos.
    const vLines = [...mk.map((m) => m.x), ...(hasNow ? [tNow] : [])], sorted = series.filter((s) => s.pts.length).map((s) => ({ s, pts: [...s.pts].sort((p, q) => p.x - q.x) }));
    const yRange = (pts, f, a, b) => { let lo = Infinity, hi = -Infinity; const put = (Y) => { lo = Math.min(lo, Y); hi = Math.max(hi, Y); };
      pts.forEach((q, i) => { const X = sx(q.x), Y = sy(q[f]); if (X >= a && X <= b) put(Y);
        if (i) { const X0 = sx(pts[i - 1].x), Y0 = sy(pts[i - 1][f]); [a, b].forEach((c) => { if ((X0 - c) * (X - c) < 0) put(Y0 + ((Y - Y0) * (c - X0)) / (X - X0)); }); } });
      return lo <= hi ? [lo, hi] : null; };
    const busy = (a, b, done) => { // tramos de y ocupados entre las x a y b (null: lo cruza una línea vertical)
      if (vLines.some((v) => sx(v) >= a - 2 && sx(v) <= b + 2)) return null;
      const iv = [];
      sorted.forEach(({ s, pts }) => {
        if (s.type === 'dots') { pts.forEach((q) => { const X = sx(q.x); if (X >= a - 4 && X <= b + 4) iv.push([sy(q.y) - 6, sy(q.y) + 6]); }); return; }
        const r1 = yRange(pts, 'y', a, b), r2 = s.type === 'band' ? yRange(pts, 'y2', a, b) : null; if (!r1 && !r2) return;
        const lo = Math.min(r1 ? r1[0] : Infinity, r2 ? r2[0] : Infinity), hi = Math.max(r1 ? r1[1] : -Infinity, r2 ? r2[1] : -Infinity);
        iv.push([lo - 5, s.area ? H - B : hi + 5]); });
      done.forEach((o) => { if (o[0] < b && o[1] > a) iv.push([o[2] - 4, o[3] + 4]); });
      return iv.sort((p, q) => p[0] - q[0]); };
    const placeEnd = () => { const done = [];
      for (const e of endLabs) {
        const px = sx(e.p.x), py = sy(e.p.y), dx = e.dPt ? sx(e.dPt.x) : px, dy = e.dPt ? sy(e.dPt.y) : py, base = Math.max(px, dx) + GAP;
        const ideal = (py + dy) / 2 - e.h / 2, yT = Tp - 2, yB = H - B - 2; let best = null;
        // justo después del punto, después o antes de cada línea vertical (inicio de etapa, «Hoy») y después del final de cada serie
        const cands = [base, ...vLines.flatMap((v) => [sx(v) + 6, sx(v) - 6 - e.w]), ...sorted.map(({ pts }) => sx(pts[pts.length - 1].x) + 6)]
          .filter((x) => x >= Math.max(px, dx) - e.w * 0.5 && x >= L + 4 && x + e.w <= W - 3);
        [...new Set(cands)].forEach((lx) => { const iv = busy(lx - 3, lx + e.w + 3, done); if (!iv) return;
          let y = yT; const gaps = []; iv.forEach(([a, b]) => { if (a > y) gaps.push([y, a]); y = Math.max(y, b); }); if (y < yB) gaps.push([y, yB]);
          gaps.forEach(([g0, g1]) => { if (g1 - g0 < e.h) return; const ly = clamp(ideal, g0, g1 - e.h), cost = Math.abs(ly - ideal) + 0.5 * Math.abs(lx - base);
            if (!best || cost < best.cost) best = { lx, ly, cost }; }); });
        // Margen derecho (después de todos los datos): se usa si no hay hueco o si ahí la cifra queda más cerca de su punto
        // que en el mejor hueco (p. ej., la franja de la meta solo sigue unos días después de hoy).
        const need = e.w + 9 - R; if (need > 0 && (!best || 0.5 * (W - R + 6 - base) + need < best.cost)) return Math.max(R + 1, Math.ceil(e.w + 9));
        if (!best) return Math.max(R + 1, e.w + GAP + 6);
        Object.assign(e, best); done.push([e.lx - 3, e.lx + e.w + 3, e.ly, e.ly + e.h]); }
      return 0; };
    for (let k = 0, nR; k < 3 && (nR = placeEnd()); k++) R = nR;
    endLabs.forEach((e) => { if (e.lx == null) { const px = sx(e.p.x), py = sy(e.p.y), dx = e.dPt ? sx(e.dPt.x) : px, dy = e.dPt ? sy(e.dPt.y) : py;
      e.lx = Math.max(px, dx) + GAP; e.ly = clamp((py + dy) / 2 - e.h / 2, Tp - 2, H - B - e.h); } });
    const id = `cx${++cxN}`; let nPat = 0, defs = '';
    const hatch = (color, op) => { const pid = `${id}-h${nPat++}`; defs += `<pattern id="${pid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${color}" fill-opacity=".05"/><line x1="0" y1="0" x2="0" y2="6" stroke="${color}" stroke-opacity="${op}" stroke-width="1.6"/></pattern>`; return `url(#${pid})`; };
    const pill = (cx, y, txt, bg, ink, anchor = 'middle', size = fs) => { const w = txt.length * size * 0.6 + 16, h = size + 9, x = anchor === 'start' ? cx : cx - w / 2;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="${h / 2}" fill="${bg}"/><text x="${(x + w / 2).toFixed(1)}" y="${(y + size + 2.5).toFixed(1)}" text-anchor="middle" font-size="${size}" font-weight="600" fill="${ink}">${esc(txt)}</text>`; };
    let g = '';
    for (let i = 0; i <= 4; i++) { const y = y0 + ((y1 - y0) * i) / 4; g += `<line x1="${L}" x2="${W - R}" y1="${sy(y)}" y2="${sy(y)}" stroke="var(--chart-grid)" stroke-width="1"/><text x="${L - 10}" y="${sy(y) + 4}" text-anchor="end" font-size="${fs}" fill="var(--chart-label)">${fmtY(y)}</text>`; }
    const ticks = prn ? 7 : clamp(Math.round((W - L - R) / 120), 4, 10); // una fecha cada ~120 px
    // Fechas del eje: la primera y la última siempre; una de en medio que chocaría con su vecina no se escribe.
    const tks = Array.from({ length: ticks + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / ticks; return { x, tx: clamp(sx(x), L + 14, W - R - 14) }; }), tGap = fs * 3.6;
    let tPrev = -1e9; tks.forEach((t, i) => { const end = i === ticks;
      if (!end && (t.tx - tPrev < tGap || tks[ticks].tx - t.tx < tGap)) return; if (end && t.tx - tPrev < tGap && i) return; tPrev = t.tx;
      g += `<text x="${t.tx}" y="${H - 9}" text-anchor="middle" font-size="${fs}" fill="var(--chart-label)">${fmtDate(iso(new Date(t.x)), true)}</text>`; });
    // Inicio de cada etapa: línea punteada y su nombre en una pastilla en la franja de arriba, a la derecha de la línea
    // («E2 · Mini cut» si cabe antes de la siguiente línea o de «Hoy»; si no, «E2»). «Hoy» va centrado sobre su línea. Si dos
    // pastillas chocan, se corren lo justo (en orden, como un bloque) para no tocarse; «Hoy» pesa el doble, así que se mueve
    // menos. Las líneas parten bajo la franja: ninguna cruza una pastilla.
    const wOf = (t) => t.length * fs * 0.6 + 16, xNow = hasNow ? sx(tNow) : null, wNow = wOf('Hoy'), PG = 6;
    const lane = mk.map((m, i) => { const x = sx(m.x), nxt = Math.min(i + 1 < mk.length ? sx(mk[i + 1].x) : W - 2, xNow != null && xNow > x ? xNow - wNow / 2 : Infinity);
      const txt = m.long && wOf(m.long) <= nxt - x - 10 ? m.long : m.label; return { m, x, txt, w: wOf(txt), p: x + 5, k: 1 }; });
    if (hasNow) lane.push({ now: true, x: xNow, txt: 'Hoy', w: wNow, p: xNow - wNow / 2, k: 2 });
    lane.sort((p, q) => p.x - q.x || (p.now ? -1 : q.now ? 1 : 0));
    const blocks = [], fitB = (bk) => { let o = 0, sw = 0, sk = 0; bk.its.forEach((q) => { q.o = o; sw += (q.p - o) * q.k; sk += q.k; o += q.w + PG; });
      bk.len = o - PG; bk.s = Math.max(2, Math.min(sw / sk, W - 2 - bk.len)); };
    lane.forEach((it) => { blocks.push({ its: [it] }); fitB(blocks[blocks.length - 1]);
      while (blocks.length > 1) { const p = blocks[blocks.length - 2], q = blocks[blocks.length - 1]; if (p.s + p.len + PG <= q.s) break; p.its.push(...q.its); blocks.pop(); fitB(p); } });
    blocks.forEach((bk) => bk.its.forEach((q) => { q.bx = bk.s + q.o; }));
    lane.forEach((o) => { const x = o.x.toFixed(1);
      if (o.now) g += `<line x1="${x}" x2="${x}" y1="${Tp - 4}" y2="${H - B}" stroke="var(--text-2)" stroke-opacity=".45" stroke-width="1" stroke-dasharray="2 4"/>${pill(o.bx, 4, 'Hoy', 'var(--surface-3)', 'var(--text)', 'start')}`;
      else g += `<g class="chart-mark"><line x1="${x}" x2="${x}" y1="${Tp - 4}" y2="${H - B}" stroke="var(--chart-label)" stroke-opacity=".55" stroke-width="1" stroke-dasharray="3 4"/>${pill(o.bx, 4, o.txt, 'var(--surface-3)', 'var(--text-2)', 'start')}${o.m.title ? `<title>${esc(o.m.title)}</title>` : ''}</g>`; });
    // Paneles bajo las fechas, con el mismo eje x. steps: calorías del plan (una línea escalonada por tipo de día, el promedio
    // de la semana discontinuo y el GET de puntos). pasos: el promedio de pasos diarios de cada etapa y su meta de puntos.
    // Las líneas de inicio de etapa y de hoy siguen hasta abajo, para leer el peso, las kcal y los pasos en la misma fecha.
    const DOW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], dl = (t) => { const dd = new Date(t); return `${DOW[dd.getDay()]} ${fmtDate(iso(dd))}`; };
    let KH = 0, kB = H - B; const kGroups = [];
    const PANELS = [steps && Object.assign({ title: 'Calorías del plan', sub: 'kcal/día de cada tipo de día y mantenimiento', subS: 'kcal/día', u: 'kcal', pad: 120, nT: 4, ph: prn ? 180 : narrow ? 160 : 150 }, steps),
      pasos && Object.assign({ title: 'Pasos diarios', sub: 'promedio de los días anotados en cada etapa y su meta', subS: 'promedio por etapa', u: 'pasos', pad: 800, nT: 3, ph: (prn ? 150 : narrow ? 140 : 130) + (pasos.tall ? 25 : 0) }, pasos)].filter((P) => P && P.rows.length);
    PANELS.forEach((P) => {
      const kTop = H + KH + 8, kT0 = kTop + fs + 16; KH += P.ph; kB = H + KH - 12;
      const vs = P.rows.flatMap((r) => r.segs.map((q) => q.v)).filter((v) => v != null); let k0 = Math.min(...vs), k1 = Math.max(...vs);
      const bars = P.rows.some((r) => r.kind === 'bar'), kp = Math.max((k1 - k0) * 0.3, P.pad); k0 = bars ? 0 : Math.max(0, k0 - kp); k1 += kp; // barras: desde 0
      const sk = (v) => kT0 + (1 - (v - k0) / (k1 - k0)) * (kB - kT0), cx = (v) => clamp(sx(v), L, W - R);
      g += `<line x1="${L}" x2="${W - R}" y1="${kTop}" y2="${kTop}" stroke="var(--chart-grid)" stroke-width="1"/><text x="${L}" y="${kTop + fs + 6}" font-size="${fs}" font-weight="600" fill="var(--text-2)">${P.title} <tspan font-weight="400" fill="var(--chart-label)">· ${prn || W - L - R >= 480 ? P.sub : P.subS}</tspan></text>`;
      // Líneas guía: kcal, hasta 4 tramos; pasos, hasta 3 líneas (al menos 2 cifras en el eje).
      const st = P.u === 'pasos' ? [500, 1000, 2000, 2500, 5000, 10000].find((x) => Math.floor(k1 / x) - Math.ceil(k0 / x) + 1 <= P.nT) || 10000 : [50, 100, 200, 250, 500, 1000].find((x) => (k1 - k0) / x <= P.nT) || 1000;
      for (let v = Math.ceil(k0 / st) * st; v <= k1; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${sk(v).toFixed(1)}" y2="${sk(v).toFixed(1)}" stroke="var(--chart-grid)" stroke-width="1" stroke-dasharray="2 4"/><text x="${L - 8}" y="${(sk(v) + 4).toFixed(1)}" text-anchor="end" font-size="${fs}" fill="var(--chart-label)">${fmt(v)}</text>`;
      mk.forEach((m) => { const x = sx(m.x).toFixed(1); g += `<line x1="${x}" x2="${x}" y1="${kT0 - 6}" y2="${kB}" stroke="var(--chart-label)" stroke-opacity=".55" stroke-width="1" stroke-dasharray="3 4"/>`; });
      if (hasNow) { const x = sx(tNow).toFixed(1); g += `<line x1="${x}" x2="${x}" y1="${kT0 - 6}" y2="${kB}" stroke="var(--text-2)" stroke-opacity=".45" stroke-width="1" stroke-dasharray="2 4"/>`; }
      const day = 86400000, labRows = P.rows.filter((r) => !r.kind), halo = prn ? '' : ' stroke="var(--surface)" stroke-width="3" paint-order="stroke"';
      // atrás las barras de cada día, luego la referencia (GET o meta), el promedio y encima los tipos de día (o los pasos) y la media
      const Z = { bar: -1, get: 0, avg: 1, ma: 3 };
      // Cajas de las cifras de los tipos de día (las mismas posiciones de abajo) y de las etiquetas ya escritas: la del
      // mantenimiento observado va bajo su línea, o sobre ella si choca, o no se escribe (queda en la tarjeta flotante).
      const lbBox = [], hit = (b) => lbBox.some((o) => b[0] < o[1] && b[1] > o[0] && b[2] < o[3] && b[3] > o[2]);
      labRows.forEach((o) => o.segs.filter((q) => q.b > x0 && q.a < x1).forEach((q) => {
        const w = fmt(q.v).length * fs * 0.62, x = (cx(q.a) + cx(q.b)) / 2; if (cx(q.b) - cx(q.a) < w + 10) return;
        const up = labRows.every((o2) => o2 === o || !o2.segs.some((z) => z.tag === q.tag && z.v > q.v)), y = up ? sk(q.v) - 7 : sk(q.v) + fs + 4;
        lbBox.push([x - w / 2 - 3, x + w / 2 + 3, y - fs, y + 3]); }));
      P.rows.filter((r) => !r.below && !['diff', 'bar', 'ma'].includes(r.kind)).forEach((r) => r.segs.filter((q) => q.v != null && q.b > x0 && q.a < x1).forEach((q) => lbBox.push([cx(q.a), cx(q.b), sk(q.v) - 2, sk(q.v) + 2]))); // y sus líneas
      [...P.rows].filter((r) => r.kind !== 'diff').sort((p, q) => (Z[p.kind] ?? 2) - (Z[q.kind] ?? 2)).forEach((r) => {
        const daily = r.kind === 'bar' || r.kind === 'ma'; // un valor por día, en la misma x que el peso de ese día
        const sg = r.segs.filter((q) => (daily ? q.a >= x0 && q.a <= x1 : q.b > x0 && q.a < x1)).sort((p, q) => p.a - q.a); if (!sg.length) return;
        if (r.kind === 'bar') { const bw = clamp((sx(x0 + day) - sx(x0)) * 0.62, 1.5, 12);
          sg.forEach((q) => { const y = sk(q.v); g += `<rect x="${(sx(q.a) - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, kB - y).toFixed(1)}" rx="${Math.min(2, bw / 2).toFixed(1)}" fill="${r.color}" fill-opacity="${prn ? 0.4 : 0.35}"/>`; }); return; }
        if (r.kind === 'ma') { g += `<path d="${sg.map((q, i) => `${i ? 'L' : 'M'}${sx(q.a).toFixed(1)},${sk(q.v).toFixed(1)}`).join(' ')}" fill="none" stroke="${r.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`; return; }
        let d = ''; sg.forEach((q, i) => { const y = sk(q.v).toFixed(1); d += i && q.a - sg[i - 1].b <= day ? `V${y} H${cx(q.b).toFixed(1)}` : `${i ? ' ' : ''}M${cx(q.a).toFixed(1)},${y} H${cx(q.b).toFixed(1)}`; });
        const line = r.kind === 'avg' ? 'stroke-width="1.75" stroke-dasharray="5 4" stroke-opacity=".8"' : r.kind === 'get' ? 'stroke-width="2.4" stroke-dasharray="0.1 5.5"' : 'stroke-width="3"';
        g += `<path d="${d}" fill="none" stroke="${r.color}" ${line} stroke-linejoin="round" stroke-linecap="round"/>`;
        if (r.kind === 'get') sg.forEach((q) => { // «GET 2.650» (o «Meta 10.000») al final de la etapa, sobre la línea, si cabe junto a la otra cifra
          const txt = `${r.lab || 'GET'} ${fmt(q.v)}`, w = txt.length * (fs - 1) * 0.6; if (cx(q.b) - cx(q.a) < (r.below ? w + 12 : w * 2 + 50)) return;
          const xr = cx(q.b) - 6, y = (r.below ? [sk(q.v) + fs + 3, sk(q.v) - 6] : [sk(q.v) - 6]).find((yy) => !r.below || !hit([xr - w, xr, yy - fs + 1, yy + 2]));
          if (y == null) return; lbBox.push([xr - w, xr, y - fs + 1, y + 2]);
          g += `<text x="${xr.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="end" font-size="${fs - 1}" fill="${r.below ? r.color : 'var(--chart-label)'}"${halo}>${txt}</text>`; });
        if (!r.kind) sg.forEach((q) => { // cifra sobre la línea (bajo ella si otro tipo de día tiene más kcal en esa etapa)
          const txt = fmt(q.v), w = txt.length * fs * 0.62, x = (cx(q.a) + cx(q.b)) / 2; if (cx(q.b) - cx(q.a) < w + 10) return;
          const up = labRows.every((o) => o === r || !o.segs.some((z) => z.tag === q.tag && z.v > q.v));
          g += `<text x="${x.toFixed(1)}" y="${(up ? sk(q.v) - 7 : sk(q.v) + fs + 4).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="600" fill="${r.color}"${halo}>${txt}</text>`; });
      });
      kGroups.push({ t: P.title, r: P.rows.map((r) => ({ n: r.name, c: r.color, kind: r.kind || '', s: r.segs.map((q) => ({ x0: +sx(q.a).toFixed(1), x1: +sx(q.b).toFixed(1), v: q.txt || `${fmt(q.v)} ${P.u}`, tag: q.tag, d: r.kind === 'bar' ? dl(q.a) : undefined })) })) });
    });
    let top = '';
    const col = (x) => x.scrColor || x.color;
    const body = series.map((x) => {
      if (!x.pts.length) return '';
      const c = col(x), pts = [...x.pts].sort((p, q) => p.x - q.x);
      const path = (f) => pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p[f]).toFixed(1)}`).join(' '), d = path('y');
      if (x.last) { const e = endLabs.find((q) => q.x === x), p = e.p, px = sx(p.x), py = sy(p.y), dx = e.dPt ? sx(e.dPt.x) : px, dy = e.dPt ? sy(e.dPt.y) : py;
        const lx = e.lx, ly = e.ly, tx = lx + e.mk;
        // Ahí no hay datos (ver placeEnd). En la pantalla, un halo del color del fondo bajo cada letra; al imprimir, un recuadro
        // del color de la hoja (svg-to-pdfkit no dibuja el halo).
        const ha = prn ? '' : ' stroke="var(--surface)" stroke-width="3" stroke-linejoin="round" paint-order="stroke"';
        let yy = ly, rws = '';
        e.rows.forEach((r) => { const h = e.rh(r);
          if (e.mk) rws += r.mk === 'line' ? `<line x1="${lx.toFixed(1)}" x2="${(lx + 9).toFixed(1)}" y1="${(yy + fsub / 2 + 1).toFixed(1)}" y2="${(yy + fsub / 2 + 1).toFixed(1)}" stroke="${r.c}" stroke-width="2.5" stroke-linecap="round"/>`
            : `<circle cx="${(lx + 4.5).toFixed(1)}" cy="${(yy + fsub / 2 + 1).toFixed(1)}" r="3.5" fill="${r.c}"/>`;
          if (r.lab) rws += `<text x="${tx.toFixed(1)}" y="${(yy + fsub + 1).toFixed(1)}" font-size="${fsub}" fill="var(--text-2)"${ha}>${esc(r.lab)}</text>`;
          rws += `<text x="${tx.toFixed(1)}" y="${(yy + h - 5).toFixed(1)}" font-size="${fv}" font-weight="${r.b}" fill="var(--text)"${ha}>${esc(r.val)}</text>`; yy += h + 6; });
        // El último pesaje, un poco más grande; el círculo de la media va encima (si están muy cerca, la media manda).
        top += (e.dPt ? `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="4" fill="${dotS.color}" stroke="var(--surface)" stroke-width="1.5"/>` : '')
          + `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5.5" fill="var(--surface)" stroke="${c}" stroke-width="2.5"/>`
          + `<g class="chart-endlab">${prn ? `<rect x="${(lx - 3).toFixed(1)}" y="${ly.toFixed(1)}" width="${(e.w + 3).toFixed(1)}" height="${e.h}" rx="6" fill="var(--surface)"/>` : ''}${rws}</g>`; }
      if (x.type === 'band') { // franja entre y (abajo) e y2 (arriba), rayada
        const back = [...pts].reverse().map((p) => `L${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
        return `<path d="${path('y2')} ${back} Z" fill="${hatch('var(--text)', prn ? 0.15 : 0.2)}" stroke="none"/><path d="${d}" fill="none" stroke="var(--text-2)" stroke-opacity=".45" stroke-width="1" stroke-dasharray="3 4"/><path d="${path('y2')}" fill="none" stroke="var(--text-2)" stroke-opacity=".45" stroke-width="1" stroke-dasharray="3 4"/>`;
      }
      if (x.type === 'mline') return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${x.dash ? 2 : 2.75}" ${x.dash ? 'stroke-dasharray="6 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      const area = x.area ? `<path d="${d} L${sx(pts[pts.length - 1].x).toFixed(1)},${H - B} L${sx(pts[0].x).toFixed(1)},${H - B} Z" fill="${hatch(c, 0.22)}" stroke="none"/>` : '';
      const dots = x.type === 'dash' ? '' : pts.map((p) => `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="${x.type === 'dots' ? 2.8 : 3.5}" fill="${x.type === 'line' ? 'var(--surface)' : c}" stroke="${c}" stroke-width="${x.type === 'line' ? 2 : 0}"/>`).join('');
      if (x.type === 'dots') return dots;
      return `${area}<path d="${d}" fill="none" stroke="${c}" stroke-width="${x.type === 'dash' ? 1.5 : 2.5}" ${x.type === 'dash' ? 'stroke-dasharray="5 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>${dots}`;
    }).join('');
    // Datos de la tarjeta flotante (en unidades del SVG): una fila por serie con nombre; la meta (franja o trayectoria) se interpola.
    if (!prn) CX.set(id, { W, H, Tp, B, gB: kB, k: kGroups, unit, day: sx(x0 + 86400000) - sx(x0), s: series.filter((x) => x.pts.length && x.name).map((x) => ({ n: x.name, c: col(x), t: x.type,
      p: [...x.pts].sort((p, q) => p.x - q.x).map((p) => ({ x: +sx(p.x).toFixed(1), y: +sy(p.y).toFixed(1), v: x.tipDec != null ? fmt(p.y, x.tipDec) : fmtY(p.y), r0: p.y, r1: p.y2, d: p.head || dl(p.x) })) })) });
    if (CX.size > 30) CX.delete(CX.keys().next().value);
    return `<div class="chart-box"${prn ? '' : ` data-cx="${id}"`}${fitAttrs(fid, W)}><svg viewBox="0 0 ${W} ${H + KH}" role="img" aria-label="Gráfico"><defs>${defs}</defs>${g}${body}${top}</svg></div>`;
  }
  // Tarjeta flotante de los gráficos: con el mouse sigue al puntero; al tocar se muestra en ese día y sigue al dedo si se
  // desliza de lado. Se cierra al salir del gráfico o al tocar fuera.
  function cxHide(box) { box.classList.remove('cx-on'); box.querySelectorAll('.cx-tip, .cx-guide, .cx-dot').forEach((e) => e.remove()); }
  function cxShow(box, clientX) {
    const d = CX.get(box.dataset.cx), svg = box.querySelector('svg'); if (!d || !svg) return;
    const r = svg.getBoundingClientRect(), k = r.width / d.W, vx = (clientX - r.left) / k;
    let best = null; // día más cercano entre las series de datos (no las metas)
    d.s.forEach((x) => { if (x.t !== 'band' && x.t !== 'dash') x.p.forEach((p) => { const dx = Math.abs(p.x - vx); if (!best || dx < best.dx) best = { dx, x: p.x, d: p.d }; }); });
    (d.k || []).forEach((G) => G.r.forEach((x) => { if (x.kind === 'bar') x.s.forEach((q) => { const dx = Math.abs(q.x0 - vx); if (!best || dx < best.dx) best = { dx, x: q.x0, d: q.d }; }); })); // días con pasos sin pesaje
    if (!best) return;
    const u = d.unit ? ' ' + esc(d.unit) : '', rows = [], dots = [];
    const at = (ps, f) => { const i = ps.findIndex((p) => p.x >= best.x); if (i < 0 || (i === 0 && ps[0].x > best.x)) return null; const p1 = ps[i], p0 = ps[Math.max(0, i - 1)], t = p1.x === p0.x ? 0 : (best.x - p0.x) / (p1.x - p0.x); return f(p0) + (f(p1) - f(p0)) * t; };
    d.s.forEach((x) => {
      if (x.t === 'band' || x.t === 'dash') {
        const lo = at(x.p, (p) => p.r0); if (lo == null) return;
        const hi = x.t === 'band' ? at(x.p, (p) => p.r1 ?? p.r0) : lo;
        rows.push(`<div class="cx-r"><i class="${x.t}"></i>${esc(x.n)}<b>${x.t === 'band' ? `${fmt(Math.min(lo, hi), 1)} – ${fmt(Math.max(lo, hi), 1)}` : fmt(lo, 2)}${u}</b></div>`); return;
      }
      const gap = x.p.length > 1 ? (x.p[x.p.length - 1].x - x.p[0].x) / (x.p.length - 1) : d.day;
      const tol = x.t === 'line' ? Math.max(4, gap * 0.6) : d.day * 0.5; // series diarias: solo el mismo día
      let q = null; x.p.forEach((p) => { if (!q || Math.abs(p.x - best.x) < Math.abs(q.x - best.x)) q = p; });
      if (!q || Math.abs(q.x - best.x) > tol) return;
      rows.push(`<div class="cx-r"><i style="background:${x.c}"></i>${esc(x.n)}<b>${esc(q.v)}${u}</b></div>`);
      dots.push(`<span class="cx-dot" style="left:${(q.x * k).toFixed(1)}px;top:${(q.y * k).toFixed(1)}px;background:${x.c}"></span>`);
    });
    const kIc = (x) => (x.kind === 'avg' ? '<i class="dash"></i>' : x.kind === 'get' ? `<i class="dots"${x.c && x.c !== 'var(--chart-label)' ? ` style="border-top-color:${x.c}"` : ''}></i>` : x.kind === 'diff' ? '<i></i>' : x.kind === 'ma' ? `<i class="ln" style="border-color:${x.c}"></i>` : `<i style="background:${x.c}${x.kind === 'bar' ? ';opacity:.5' : ''}"></i>`);
    let tagged = false; // la etapa va en el título del primer bloque (calorías del plan o pasos)
    const kHtml = (d.k || []).map((G) => {
      const kc = G.r.map((x) => ({ x, q: x.s.find((q) => best.x >= q.x0 && best.x < q.x1) })).filter((z) => z.q); if (!kc.length) return '';
      const head = `${esc(G.t)}${tagged ? '' : ` · ${esc(kc[0].q.tag)}`}`; tagged = true;
      return `<div class="cx-sep">${head}</div>${kc.map(({ x, q }) => `<div class="cx-r${x.kind === 'diff' ? ' cx-diff' : ''}">${kIc(x)}${esc(x.n)}<b>${esc(q.v)}</b></div>`).join('')}`;
    }).join('');
    cxHide(box); box.classList.add('cx-on');
    box.insertAdjacentHTML('beforeend', `<span class="cx-guide" style="left:${(best.x * k).toFixed(1)}px;top:${(d.Tp * k).toFixed(1)}px;height:${(((d.gB ?? d.H - d.B) - d.Tp) * k).toFixed(1)}px"></span>${dots.join('')}<div class="cx-tip" role="status"><div class="cx-h">${esc(best.d)}</div>${rows.reverse().join('')}${kHtml}</div>`);
    const tip = box.querySelector('.cx-tip'), tw = tip.offsetWidth, px = best.x * k;
    tip.style.left = `${px + 16 + tw > r.width ? Math.max(0, px - 16 - tw) : px + 16}px`;
  }
  const cxBox = (ev) => (ev.target && ev.target.closest ? ev.target.closest('.chart-box[data-cx]') : null);
  document.addEventListener('pointermove', (ev) => { const box = cxBox(ev); if (box && (ev.pointerType !== 'touch' || box.classList.contains('cx-on'))) cxShow(box, ev.clientX); });
  document.addEventListener('pointerdown', (ev) => { const box = cxBox(ev); document.querySelectorAll('.chart-box.cx-on').forEach((b) => { if (b !== box) cxHide(b); }); if (box && ev.pointerType !== 'mouse') cxShow(box, ev.clientX); });
  document.addEventListener('pointerout', (ev) => { const box = cxBox(ev); if (box && ev.pointerType === 'mouse' && !box.contains(ev.relatedTarget)) cxHide(box); });

  // Grupos de columnas visibles en el registro diario y semanas plegadas (preferencias de este navegador).
  const DAILY_GROUPS = [['esc', 'Escalas'], ['ham', 'Hambre'], ['pl', 'Pliegues'], ['per', 'Perímetros']];
  const dailyShow = (() => { try { return Object.assign({ esc: true, ham: true, pl: true, per: true }, JSON.parse(lsGet('prepcoach-dailycols') || '{}')); } catch { return { esc: true, ham: true, pl: true, per: true }; } })();
  const wkFold = (() => { try { return JSON.parse(lsGet('prepcoach-wkfold') || '{}'); } catch { return {}; } })();
  // Semanas plegadas en el registro diario (por la fecha en que empieza la semana).
  const isFolded = (a, k) => { const f = wkFold[weekStart(a, k)]; return f !== undefined ? f : k > currentWeek(a) + 1; };

  // Escala como menú desplegable (conserva valores antiguos fuera de rango o con decimales).
  // Con `color` cada número lleva su color de la escala (rojo = peor, verde = mejor; `color.rev` lo invierte;
  // `color.hunger` usa la clasificación del hambre después de las comidas).
  function scaleSel(path, min, max, label, color) {
    const cur = vstr(getP(path)), opts = [''];
    for (let v = min; v <= max; v++) opts.push(String(v));
    if (cur !== '' && !opts.includes(cur)) opts.push(cur);
    const col = (v) => (!color ? null : color.hunger ? hungerColor(num(v)) : scaleColor(num(v), min, max, color.rev));
    const c = cur !== '' ? col(cur) : null;
    const tip = color && color.hunger && HUNGER_DEF[cur] ? ` title="${cur} · ${esc(HUNGER_DEF[cur])}"` : '';
    return `<select class="cell${c ? ' sc-c' : ''}" data-bind="${path}" data-type="num" aria-label="${esc(label)} (${min}-${max})"${tip}${c ? ` style="--sc:${c}"` : ''}>${opts.map((v) => {
      const oc = v !== '' ? col(v) : null, ot = color && color.hunger && HUNGER_DEF[v] ? ` title="${esc(HUNGER_DEF[v])}"` : '';
      return `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}${oc ? ` style="color:${oc}"` : ''}${ot}>${v === '' ? '—' : esc(v)}</option>`;
    }).join('')}</select>`;
  }

  // Etapa de la semana: por defecto la que dicen las fechas de las etapas (Plan › Planificación); se puede marcar otra
  // a mano (queda la alerta «No coincide» con opción de volver a las fechas de las etapas).
  function etapaCell(a, k, cls = 'cell', tag = false) {
    const own = wk(a, k).etapa || '', der = stageOfWeek(a, k), mm = etapaMismatch(a, k);
    if (wkOf(a, k).pre) return '<span class="muted">Previa a la etapa</span>';
    if (isClientView()) return `${esc(weekEtapa(a, k))}${mm ? ' <span class="busc-tag manual" style="display:inline-block;margin:0 0 0 6px">No coincide</span>' : ''}`;
    const opts = [['', der ? der.tipo : 'Sin etapa'], ...(own && !ETAPAS.includes(own) ? [own] : []), ...ETAPAS.filter((x) => !(x === (der && der.tipo) && !own))];
    return `${SEL(`${wkP(a, k)}.etapa`, opts, { cls, attrs: `aria-label="Etapa de la ${esc(weekLabel(a, k).toLowerCase())}"` })}${mm
      ? `<button type="button" class="busc-tag manual" data-action="resetEtapa" data-k="${k}" title="No coincide con las etapas de Plan › Planificación: según sus fechas esta semana es «${esc(mm.tipo)}». Toca para usar esa etapa.">No coincide ↺</button>`
      : tag && !own && der ? '<span class="busc-tag" title="Etapa según las fechas de Plan › Planificación">Etapa</span>' : ''}`;
  }
  // Aviso arriba del registro y del seguimiento semanal cuando hay semanas marcadas con otra etapa.
  function mismatchCallout(a) {
    const mm = mismatchWeeks(a); if (!mm.length) return '';
    return `<div class="callout alert-callout" role="alert" style="margin-bottom:12px"><b>Las etapas no coinciden con Plan › Planificación.</b>
      ${mm.slice(0, 6).map((x) => `${weekName(a, x.k)} está marcada como «${esc(x.own)}», pero según las fechas corresponde a «${esc(x.s.tipo)}»`).join('; ')}${mm.length > 6 ? '…' : ''}.
      ${isClientView() ? '' : `<div class="mt8"><button class="btn sm" data-action="applyStageDates">Usar las fechas de las etapas</button></div>`}</div>`;
  }

  // Tipo de día de la minuta que corresponde a una fecha: el del calendario de alimentación (Menú diario); si no está,
  // lo anotado en «Entreno» (sí / no); si tampoco, los días de entrenamiento de la etapa (Plan › Planificación). null si no se sabe.
  function dayTypeFor(a, d) {
    const dts = a.dayTypes || []; if (!dts.length) return null;
    const cd = calType(a, d); if (cd) return { dt: cd, src: 'Marcado a mano en el calendario de alimentación (Plan › Menú diario)' };
    const { train, rest } = trainRest(a);
    const e = dailyOf(a, d).entreno;
    if (e === 'si' || e === 'no') return { dt: e === 'si' ? train : rest, src: 'Según lo anotado en «Entreno»' };
    const s = stageOfDay(a, d);
    if (s && (s.diasEntreno || []).length) return { dt: s.diasEntreno.includes(dow(d)) ? train : rest, src: 'Según los días de entrenamiento de la etapa (Plan › Planificación)' };
    return null;
  }
  // Tipo de día y días de pesaje que define la etapa.
  function dayTags(a, d) {
    const t = [], s = stageOfDay(a, d), td = dayTypeFor(a, d);
    if (td) t.push(`<span class="day-tag dtype" style="--dc:${esc(dcol(td.dt.color) || 'var(--muted)')}" title="${esc(td.src)}">${esc(td.dt.name)}</span>`);
    if (s && (s.diasPeso || []).includes(dow(d))) t.push('<span class="day-tag peso" title="Día de reporte de peso (Plan › Planificación)">Pesaje</span>');
    return t.length ? `<span class="day-tags">${t.join('')}</span>` : '';
  }
  // Celda de hambre: muestra la comida de ese tipo de día en esa posición. Si el tipo de día tiene menos comidas,
  // la celda queda vacía (salvo que ya tenga un valor anotado, que se conserva visible).
  function hungerCell(a, d, h, first) {
    const td = dayTypeFor(a, d), m = td && td.dt.meals[h - 1], path = `tracking.daily.${d}.h${h}`, cls = `pad0 sc-td h-td${first ? ' g-start' : ''}`;
    if (td && !m && getP(path) == null) return `<td class="${cls} h-na" title="${esc(td.dt.name)}: ${td.dt.meals.length} comidas"><span class="muted">—</span></td>`;
    const name = m ? (String(m.name || '').trim() || `Comida ${h}`) : `Comida ${h}`;
    return `<td class="${cls}">${td ? `<span class="h-meal" title="${esc(name)}${m && m.time ? ' · ' + esc(m.time) : ''}">${esc(name)}</span>` : ''}${scaleSel(path, 1, 7, `Hambre · ${name}`, { hunger: true })}</td>`;
  }
  function segDaily(a) {
    const N = weekCount(a), today = todayISO(), cfg = cfgOf(a), meals = mealCols(a), sh = dailyShow;
    const entry = (path, unit) => `<div class="entry-wrap">${I(path, { cls: 'entry', num: true, live: true, ph: '—', attrs: `aria-label="${unit}"` })}<span>${unit}</span></div>`;
    const numCell = (d, f, label) => `<td class="pad0 m-td">${I(`tracking.daily.${d}.${f}`, { cls: 'cell', num: true, live: true, ph: '—', attrs: `aria-label="${esc(label)}"` })}</td>`;
    const nCols = 5 + (sh.esc ? SCALES.length : 0) + (sh.ham ? meals.idx.length : 0) + (sh.pl ? SKINFOLDS.length + 1 : 0) + (sh.per ? PERIMS.length + 1 : 0);
    const sc = trackScope(a, true), cwk = currentWeek(a); // semanas de la etapa que se consulta
    let rows = '';
    for (let j = 0; j < sc.ks.length; j++) {
      const k = sc.ks[j];
      const days = weekDays(a, k), avg = weekAvg(a, k), n = weekWeights(a, k).length, steps = weekSteps(a, k);
      const l = logrado(a, k), folded = isFolded(a, k), wst = status(a, k);
      const trained = days.filter((d) => dailyOf(a, d).entreno === 'si').length, skw = stageOfWeek(a, k); // metas de pesajes y entrenos: las de la etapa
      // Semana actual: la que contiene hoy (si hoy no cae en ninguna semana de la lista, no se marca ninguna).
      const now = today >= days[0] && today <= days[days.length - 1], nowTag = now ? `<span class="pill gold wk-now-pill" title="Hoy, ${esc(fmtDate(today))}, es el día ${days.indexOf(today) + 1} de ${days.length} de esta semana">${ic('target', 12)} Semana actual · día ${days.indexOf(today) + 1} de ${days.length}</span>` : '';
      rows += `<tr class="week-row${now ? ' wk-now' : ''}" id="wk-${k}"><td colspan="${nCols}"><div class="wk-head">
        <div class="wk-title"><button type="button" class="wk-fold" data-action="foldWeek" data-k="${k}" aria-expanded="${!folded}" title="${folded ? 'Mostrar' : 'Ocultar'} los días de esta semana">${ic(folded ? 'chevR' : 'arrowDown', 14)}</button>
          <b>${weekLabel(a, k)}</b><span>${fmtDate(days[0])} – ${fmtDate(days[days.length - 1])}${wkOf(a, k).pre ? ' · base para comparar la semana 1' : isBase(a, k) ? ' · peso de partida' : ''}</span>${nowTag}<span class="wk-etapa">${etapaCell(a, k, 'cell wk-etapa-sel')}</span></div>
        <div class="wk-stats">
          <span class="wk-stat"><small>Promedio</small><b>${avg != null ? fmt(avg, 2) + ' kg' : '—'}</b></span>
          <span class="wk-stat"><small>Pesajes</small><b>${n}/${(skw && (skw.diasPeso || []).length) || 7}</b></span>
          <span class="wk-stat"><small>Entrenos</small><b>${trained}/${(skw && (skw.diasEntreno || []).length) || 7}</b></span>
          <span class="wk-stat"><small>Pasos prom.</small><b>${steps != null ? fmt(steps) : '—'}</b>${stepsIncomplete(a, k) ? `<span class="inc-pill" title="Promedio parcial: faltan ${stepsIncomplete(a, k)} días por ingresar">Incompleto · ${weekStepsDays(a, k)}/7</span>` : ''}</span>
          ${!isBase(a, k) ? `<span class="wk-stat"><small>Cambio</small>${l != null ? `<span class="pill ${pillCls[wst.key]}" title="${esc(wst.label)} · ${esc(wst.msg)}">${fmtS(l)}%</span>${partialTag(a, k)}` : '<b>—</b>'}</span>` : ''}
        </div></div></td></tr>`;
      if (folded) continue;
      rows += days.map((d) => {
        const dd = dailyOf(a, d), pl = sumPl(dd), ab = sumAbd(dd);
        return `<tr class="${[d === today ? 'today' : '', now ? 'in-now' : ''].filter(Boolean).join(' ')}"${d === today ? ' aria-current="date"' : ''}>
        <td class="day-cell sticky-col"><span class="day-name">${dayName(d)}</span><span class="day-date">${fmtDate(d, true)}</span>${d === today ? '<span class="pill gold">Hoy</span>' : ''}${dayTags(a, d)}</td>
        <td class="entry-td">${entry(`tracking.daily.${d}.peso`, 'kg')}</td>
        <td class="entry-td">${entry(`tracking.daily.${d}.pasos`, 'pasos')}</td>
        <td class="pad0 train-td">${SEL(`tracking.daily.${d}.entreno`, [['', '—'], ['si', 'Sí'], ['no', 'No']], { cls: 'cell', attrs: 'aria-label="Entrenamiento"' })}</td>
        ${sh.esc ? SCALES.map(([f, lab, mn, mx, rev], i) => `<td class="pad0 sc-td${i === 0 ? ' g-start' : ''}">${scaleSel(`tracking.daily.${d}.${f}`, mn, mx, lab, { rev: !!rev })}</td>`).join('') : ''}
        ${sh.ham ? meals.idx.map((h, i) => hungerCell(a, d, h, i === 0)).join('') : ''}
        ${sh.pl ? SKINFOLDS.map(([f, lab], i) => numCell(d, f, lab).replace('m-td', i === 0 ? 'm-td g-start' : 'm-td')).join('') + `<td class="num computed">${pl != null ? fmt(pl, 1) : '—'}</td>` : ''}
        ${sh.per ? PERIMS.map(([f, lab], i) => numCell(d, f, lab).replace('m-td', i === 0 ? 'm-td g-start' : 'm-td')).join('') + `<td class="num computed">${ab != null ? fmt(ab, 1) : '—'}</td>` : ''}
        <td class="pad0 com-td g-start">${I(`tracking.daily.${d}.nota`, { cls: 'cell', ph: 'Sueño, digestión, sensaciones…' })}</td></tr>`;
      }).join('');
    }
    const grp = (on, span, label) => (on ? `<th colspan="${span}" class="g-start">${label}</th>` : '');
    return `${mismatchCallout(a)}${noStagesNote(a, sc)}
    <div class="row seg-scope" style="justify-content:space-between;margin-bottom:12px;gap:10px;flex-wrap:wrap">
      <div class="muted small">${sc.sel ? `Se muestran las ${sc.ks.filter((k) => !wkOf(a, k).pre).length} semanas de <b>E${sc.sel.i + 1} · ${esc(sc.sel.s.tipo)}</b> (${fmtDate(sc.sel.s.inicio)} – ${fmtDate(sc.sel.s.fin)})${sc.ks.some((k) => wkOf(a, k).pre) ? ', con su semana previa' : ''}.` : sc.none ? 'Semanas del registro que no pertenecen a ninguna etapa.' : ''}</div>
      ${stageSelect(a, sc, true)}
    </div>
    <div class="row" style="justify-content:space-between;margin-bottom:12px">
      <div class="muted">Peso en ayunas, después de ir al baño y sin tomar agua. Escalas, hambre, pliegues y perímetros se anotan el día que se miden; el seguimiento semanal muestra sus promedios. En «Hambre» aparecen las comidas del tipo de día de cada fila: Entrenamiento si en «Entreno» marcas Sí, Descanso si marcas No; sin anotar, se usan los días de entrenamiento de la etapa. Un día en blanco no rompe nada.</div>
      <button class="btn sm" data-action="goToday">${sc.ks.includes(cwk) ? 'Ir a la semana actual' : 'Ir a la etapa y semana actual'}</button>
    </div>
    <div class="col-toggles" role="group" aria-label="Columnas visibles">
      <span class="label">Mostrar columnas</span>
      ${DAILY_GROUPS.map(([g, l]) => `<label class="chip"><input type="checkbox" data-action="toggleDailyCol" data-g="${g}" ${sh[g] ? 'checked' : ''}><span class="box"></span>${l}</label>`).join('')}
      <span class="legend-group">
        ${sh.esc ? `<span class="small muted">Escalas: <span class="scale-legend" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((v) => `<i style="background:${scaleColor(v, 0, 5)}">${v}</i>`).join('')}</span> · en estrés, al revés</span>` : ''}
        ${sh.ham ? `<span class="small muted">Hambre: <span class="scale-legend" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 7].map((v) => `<i style="background:${hungerColor(v)}" title="${v} · ${esc(HUNGER_DEF[v])}">${v}</i>`).join('')}</span> · ideal 4–5</span>` : ''}
      </span>
    </div>
    <div class="table-wrap week-table-wrap"><table class="t daily-table">
      <thead>
        <tr class="grp"><th class="sticky-col"></th><th colspan="3">Registro</th>${grp(sh.esc, SCALES.length, 'Escalas (0-5)')}${grp(sh.ham, meals.idx.length, 'Hambre después de las comidas (1-7)')}${grp(sh.pl, SKINFOLDS.length + 1, 'Pliegues (mm)')}${grp(sh.per, PERIMS.length + 1, 'Perímetros (cm)')}<th class="g-start"></th></tr>
        <tr><th class="sticky-col">Día</th><th class="entry-th">Peso en ayunas</th><th class="entry-th">Pasos</th><th class="train-th">Entreno</th>
          ${sh.esc ? SCALES.map(([, lab], i) => `<th class="${i === 0 ? 'g-start' : ''}">${lab}</th>`).join('') : ''}
          ${sh.ham ? meals.idx.map((h, i) => `<th class="${i === 0 ? 'g-start' : ''}" title="La comida de cada fila depende del tipo de día (Entrenamiento o Descanso)">Comida ${h}</th>`).join('') : ''}
          ${sh.pl ? SKINFOLDS.map(([, lab], i) => `<th class="${i === 0 ? 'g-start' : ''}">${lab}</th>`).join('') + '<th class="num">Σ</th>' : ''}
          ${sh.per ? PERIMS.map(([, lab], i) => `<th class="${i === 0 ? 'g-start' : ''}">${lab}</th>`).join('') + '<th class="num">Σ abd.</th>' : ''}
          <th class="g-start">Comentarios del día</th></tr>
      </thead>
      <tbody>${rows}</tbody></table></div>`;
  }

  function segWeekly(a) {
    const N = weekCount(a), cfg = cfgOf(a), cw = currentWeek(a), meals = mealCols(a);
    const c = (k, f, ph = '') => `<td class="pad0">${I(`${wkP(a, k)}.${f}`, { cls: 'cell', num: true, live: true, ph })}</td>`;
    // Promedio semanal de un campo diario, con aviso si faltan días.
    const avgCell = (k, f, first) => {
      const r = weekField(a, k, f), m = scaleMeta(f), c = m && r.avg != null ? metaColor(m, r.avg) : null;
      return `<td class="num computed avg-td${first ? ' g-start' : ''}">${r.avg != null ? `<b${c ? ` class="sc-val" style="--sc:${c}"` : ''}>${fmt(r.avg, 1)}</b>${incMini(r.n)}` : '<span class="muted">—</span>'}</td>`;
    };
    const ro = isClientView(); // el cliente no cambia etapa, % buscado ni macros: los define el coach
    // Macros = requerimientos de la etapa de cada semana (Plan › Planificación): la semana actual y las futuras muestran
    // los de su etapa (y la actual guarda una copia, para que quede registrada al terminar); las pasadas muestran lo registrado.
    const pmCache = new Map(), pmOf = (k) => { const st = stageOfWeek(a, k); if (!pmCache.has(st)) pmCache.set(st, planMacros(a, ro ? undefined : st)); return pmCache.get(st); };
    let snap = false;
    const macCell = (k, f, live) => {
      const stored = wk(a, k)[f] || '', usePlan = k >= cw || !stored, v = usePlan ? live : stored;
      if (k === cw && !ro && live && stored !== live) { setP(`${wkP(a, k)}.${f}`, live); snap = true; }
      const parts = String(v || '').match(/Kcal:\s*([\d.]+).*?P:\s*([\d.]+).*?CHO:\s*([\d.]+).*?G:\s*([\d.]+)/);
      const body = parts ? `<span class="kc"><b>${fmt(+parts[1])}</b> kcal</span><span><span class="kp">P ${fmt(+parts[2])}</span> · <span class="kcarb">C ${fmt(+parts[3])}</span> · <span class="kg">G ${fmt(+parts[4])}</span></span>` : (v ? esc(v) : '<span class="muted">Faltan los requerimientos de la etapa</span>');
      const tag = usePlan ? `<span class="mac-tag" title="Requerimientos de la etapa de esta semana (Plan › Planificación)">${ic('target', 11)} Etapa${k < cw ? ' actual' : ''}</span>` : `<span class="mac-tag past" title="Macros registrados durante esa semana">Registrado</span>`;
      return `<td class="computed mac mac-sync">${body}${tag}</td>`;
    };
    // % buscado: muestra el valor de la etapa de esa semana (Plan › Planificación);
    // si se escribe otro valor queda como ajuste manual de esa semana, con opción de volver al de la etapa.
    const buscadoCell = (k) => {
      const own = num(wk(a, k).buscado), cfgV = stageTarget(stageOfWeek(a, k));
      const v = own != null ? own : cfgV;
      return `<td class="pad0 busc-td${own != null ? ' manual' : ''}" style="min-width:96px">${I(`${wkP(a, k)}.buscado`, { cls: 'cell', num: true, live: true, value: v != null ? v : '', ph: '—', attrs: own == null ? 'data-cfg="1"' : '' })}
        ${own != null ? `<button type="button" class="busc-tag manual" data-action="resetBuscado" data-k="${k}" title="Ajuste manual de esta semana. Toca para volver al valor de la etapa (${cfgV != null ? fmtS(cfgV) + '%' : '—'})">Manual ↺</button>` : `<span class="busc-tag" title="Valor de la etapa (Plan › Planificación)">Etapa</span>`}</td>`;
    };
    // Rango de pérdida de la semana (etapas de pérdida): se define en la etapa (Plan › Planificación). Un % puesto a mano
    // antes en esa semana se conserva como ajuste manual, con opción de volver al rango de la etapa.
    const rangeCell = (k) => {
      const r = weekRange(a, k), own = num(wk(a, k).buscado);
      const tag = own != null ? (ro ? '<span class="busc-tag manual">Manual</span>' : `<button type="button" class="busc-tag manual" data-action="resetBuscado" data-k="${k}" title="Ajuste manual de esta semana (${fmtS(own)} % ± tolerancia). Toca para volver al rango de la etapa.">Manual ↺</button>`)
        : r ? `<span class="busc-tag" title="Rango de la etapa${r.desde ? ` desde la semana ${r.desde}` : ''} (Plan › Planificación)">${esc(r.desde ? `${r.label} · desde sem. ${r.desde}` : r.label)}</span>` : '<span class="busc-tag manual" title="Elige el rango de pérdida de la etapa en Plan › Planificación">Sin rango</span>';
      return `<td class="computed busc-td range-td${own != null ? ' manual' : ''}"><span class="nowrap">${r ? rangeTxt(r) : '—'}</span>${tag}</td>`;
    };
    // Ritmo de ganancia (por nivel) o meta de la recuperación: se definen en la etapa.
    const lvlCell = (k) => { const s0 = wkOf(a, k).s, g = gainRange(s0), lab = stageKind(s0) === 'rec' ? 'Recuperación' : g ? g.label : 'Sin ritmo';
      return `<td class="computed busc-td range-td"><span class="nowrap">${metaTxt(a, k)}</span><span class="busc-tag${stageKind(s0) !== 'rec' && !g ? ' manual' : ''}" title="Se define en la etapa (Plan › Planificación)">${esc(lab)}</span></td>`; };
    const roText = (v) => `<td class="computed small" style="white-space:pre-wrap;min-width:170px">${v ? esc(v) : '<span class="muted">—</span>'}</td>`;
    const sc = trackScope(a, true); // semanas de la etapa que se consulta
    let body = '';
    for (let j = 0; j < sc.ks.length; j++) {
      const k = sc.ks[j];
      const w = wk(a, k), wo = wkOf(a, k), lossW = !!(wo.s && stageKind(wo.s) === 'loss'), avg = weekWeights(a, k).length ? weekAvg(a, k) : null, l = logrado(a, k), st = status(a, k), steps = weekSteps(a, k);
      const hasDailySteps = weekDays(a, k).some((d) => num(dailyOf(a, d).pasos) != null);
      body += `<tr class="${k === cw ? 'today' : ''}">
        <td class="lbl sticky-col">${weekLabel(a, k)}${k === cw ? ' <span class="pill gold">Actual</span>' : ''}</td>
        <td class="nowrap">${fmtDate(weekStart(a, k))}</td><td>${dayName(weekStart(a, k))}</td>
        <td class="${ro ? 'computed nowrap' : 'pad0'}${etapaMismatch(a, k) ? ' etapa-warn' : ''}" style="min-width:${ro ? 0 : 190}px">${etapaCell(a, k, 'cell', true)}</td>
        <td class="num computed"><b>${avg != null ? fmt(avg, 2) : '—'}</b></td>
        ${isBase(a, k) ? '<td class="computed"></td>' : lossW ? rangeCell(k) : wo.s && (isGainLvl(wo.s) || stageKind(wo.s) === 'rec') ? lvlCell(k) : ro ? `<td class="num computed">${buscado(a, k) != null ? fmtS(buscado(a, k)) + '%' : '—'}</td>` : buscadoCell(k)}
        <td class="num computed nowrap">${l != null ? `<span class="pill ${pillCls[st.key]}" title="${esc(st.msg)}">${fmtS(l)}%</span>${partialTag(a, k, 'div')}${rateNote(a, k)}` : '—'}</td>
        <td class="computed nowrap">${isBase(a, k) ? '<span class="muted small">Base</span>' : `<span class="pill ${pillCls[st.key]}" title="${esc(st.msg)}">${esc(st.label)}</span>`}</td>
        ${wo.pre ? '<td class="computed"></td><td class="computed"></td>' : macCell(k, 'macrosE', pmOf(k).E) + macCell(k, 'macrosD', pmOf(k).D)}
        <td class="center">${!ro && k < cw && (w.macrosE || w.macrosD) && (w.macrosE !== pmOf(k).E || w.macrosD !== pmOf(k).D) && (pmOf(k).E || pmOf(k).D) ? `<button class="btn xs ghost" data-action="fillMacros" data-k="${k}" title="Reemplazar lo registrado por los requerimientos de la etapa de esa semana">${ic('copy', 13)}</button>` : ''}</td>
        ${hasDailySteps ? `<td class="num computed nowrap">${fmt(steps)}${stepsIncomplete(a, k) ? `<div class="inc-pill" title="Promedio parcial: faltan ${stepsIncomplete(a, k)} días por ingresar">Incompleto · ${weekStepsDays(a, k)}/7</div>` : ''}</td>` : c(k, 'pasos')}
        ${SCALES.map(([f], i) => avgCell(k, f, i === 0)).join('')}
        ${meals.idx.map((h, i) => avgCell(k, 'h' + h, i === 0)).join('')}
        <td class="g-start"><div class="photo-thumbs">${(w.fotos || []).map((src, i) => `<img src="${imgSrc(src)}" data-action="viewPhoto" data-k="${k}" data-i="${i}" alt="Foto">`).join('')}${filePick(`${wkP(a, k)}.fotos`, true, 'btn xs ghost icon', ic('camera', 13), 'title="Agregar foto"')}</div></td>
      </tr>`;
    }
    if (snap) save(); // deja registrada la copia de la semana actual
    return `${mismatchCallout(a)}${noStagesNote(a, sc)}
    <div class="row seg-scope" style="justify-content:space-between;margin-bottom:12px;gap:10px;flex-wrap:wrap">
      <div class="muted small">${sc.sel ? `Se muestran las ${sc.ks.filter((k) => !wkOf(a, k).pre).length} semanas de <b>E${sc.sel.i + 1} · ${esc(sc.sel.s.tipo)}</b> (${fmtDate(sc.sel.s.inicio)} – ${fmtDate(sc.sel.s.fin)})${sc.ks.some((k) => wkOf(a, k).pre) ? ', con su semana previa' : ''}.` : sc.none ? 'Semanas del registro que no pertenecen a ninguna etapa.' : ''}</div>
      ${stageSelect(a, sc, true)}
    </div>
    <div class="muted" style="margin-bottom:6px">Peso y % logrado se calculan desde el registro diario: el promedio de la semana frente al de los 7 días anteriores (la semana 1, frente a la semana previa a la etapa). Una semana se evalúa con al menos 3 pesajes (o los días de pesaje de la etapa, si son menos); con menos, el % se calcula igual con los que hay y se marca «Faltan datos»: tómalo como referencia. En las etapas de pérdida la meta es el rango de la etapa: bajo el rango, lento; dentro, adecuado; sobre el rango, rápido. La semana 1 de una pérdida, de una ganancia o de un descanso de la dieta es de ajuste (agua, glucógeno y volumen de comida) y no se evalúa. En la ganancia de masa muscular el ritmo se mide al mes, cada semana frente a la de 4 semanas antes; en la recuperación post competencia, con el aumento acumulado. Si no hay pasos diarios registrados, puedes ingresar el promedio semanal a mano.</div>
    <div class="muted" style="margin-bottom:12px">Escalas y hambre son el <b>promedio de los días anotados</b> en el Registro diario. Si a la semana le faltan días, el promedio lleva <span class="inc-mini">4/7</span> (días con dato de 7).</div>
    <div class="table-wrap week-table-wrap">
      <table class="t wk-table">
        <thead>
          <tr class="grp"><th class="sticky-col" colspan="1"></th><th colspan="10" style="border-left:0"></th><th></th><th colspan="${SCALES.length}" class="g-start">Escalas · promedio semanal (0-5)</th><th colspan="${meals.idx.length}" class="g-start">Hambre después de las comidas · promedio semanal (1-7)</th><th class="g-start"></th></tr>
          <tr><th class="sticky-col">Semana</th><th>Fecha</th><th>Día</th><th>Etapa del proceso</th><th class="num">Peso</th><th class="num">Meta semanal</th><th class="num">% logrado</th><th>Estado</th><th>Macros días de entrenamiento</th><th>Macros días de descanso</th><th></th>
            <th class="num">Prom. pasos</th>
            ${SCALES.map(([, lab], i) => `<th class="num${i === 0 ? ' g-start' : ''}">${lab}</th>`).join('')}
            ${meals.idx.map((h, i) => `<th class="num${i === 0 ? ' g-start' : ''}">${meals.head(h)}</th>`).join('')}
            <th class="g-start">Foto de referencia</th></tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
  }

  function segGuide() {
    const hunger = [
      [7, 'Satisfecho hasta el punto de la incomodidad, posiblemente con náuseas.'],
      [6, 'Incómodamente satisfecho, necesitarías entre 1 y 2 horas para digerir si tuvieras que entrenar.'],
      [5, 'Satisfecho, pero no incómodamente.'],
      [4, 'Satisfecho, pero podría comer un poco más.'],
      [3, 'Hambriento, pero no hasta el punto de sentirme incómodo.'],
      [2, 'Hambre incómoda, distraído, irritable.'],
      [1, 'Hambre extrema, poca energía, muy centrado en la comida, débil.'],
    ];
    return `<div class="grid g2" style="align-items:start">
      <section class="card"><div class="card-head">${chIc('menu')}<h3>Hambre después de las comidas (1-7)</h3><span class="sub">Califica de forma general</span></div>
        <div class="card-body"><ul class="scale-list">${hunger.map(([n, t]) => `<li><b class="hunger-num" style="--sc:${hungerColor(n)}">${n}</b><span>${t}</span></li>`).join('')}</ul>
          <div class="hint mt8">El color indica qué tan cerca está del punto ideal (4–5): verde satisfecho, naranjo incómodo y rojo en los extremos.</div></div></section>
      <section class="card"><div class="card-head">${chIc('list')}<h3>Escalas 0-5</h3></div>
        <div class="card-body prose">
          <p><b>Adherencia a la alimentación:</b> 5 = cumplí el plan completo · 3 = me salí en una comida · 0 = no seguí nada.</p>
          <p><b>Calidad del sueño / descanso:</b> 5 = dormí bien y desperté descansado · 0 = pésima noche.</p>
          <p><b>Nivel de estrés:</b> va al revés: 0 = tranquilo, 5 = muy estresado.</p>
          <p><b>Nivel de saciedad:</b> 0 = hambre todo el día · 5 = muy saciado.</p>
          <p><b>Nivel de energía durante los entrenamientos:</b> 5 = muy bien.</p>
          <p><b>Pesajes:</b> lo ideal es pesarse todos los días; como mínimo, 3 pesajes semanales con uno en fin de semana (por ejemplo lunes, miércoles y sábado), por la mañana, en ayunas, después de ir al baño y sin tomar agua.</p>
        </div></section>
      <section class="card"><div class="card-head">${chIc('ruler')}<h3>Instrucciones de medición</h3></div>
        <div class="card-body prose">
          <p>Intenta medirte siempre a la misma hora. Lo mejor es medirse por la mañana en ayunas.</p>
          <ul><li><b>Estómago:</b> apriétalo como si fueras a recibir un golpe.</li><li><b>Piernas:</b> de pie y apretadas. Mide el punto más grueso.</li>
          <li><b>Brazos:</b> flexiona el bíceps y mide el punto más grueso.</li><li><b>Pecho / espalda:</b> toma aire, aprieta pecho y dorsales, y coloca la cinta sobre la línea de los pezones.</li></ul>
          <p>Practica cada medición hasta que puedas repetir el mismo número de forma fiable tres veces seguidas.</p>
        </div></section>
      <section class="card"><div class="card-head">${chIc('info')}<h3>Consideraciones</h3></div>
        <div class="card-body prose">
          <p>Fíjate en las tendencias semanales, no en los cambios puntuales. Las fluctuaciones son normales.</p>
          <ul>
            <li>Una disminución de 2 a 2,5 cm en al menos dos zonas del abdomen puede corresponder aproximadamente a una pérdida de ~1,8 kg de grasa (estimación, no regla estricta).</li>
            <li>Con ~18% de grasa en hombres (o ~26% en mujeres), la grasa abdominal suele disminuir primero en la parte superior, luego la media y finalmente la inferior; al ganar peso ocurre lo contrario.</li>
            <li>En muchas mujeres la grasa se almacena preferentemente en las piernas, por lo que la disminución de muslos puede ser más significativa que la del abdomen.</li>
            <li>Al final de una dieta, la parte superior y media del abdomen pueden estabilizarse; si la inferior disminuye, probablemente indica pérdida de grasa lumbar.</li>
            <li>Reducciones en extremidades, pecho y espalda durante una definición no indican necesariamente pérdida muscular. En volumen todas las medidas aumentan y parte será grasa.</li>
            <li>Si las medidas abdominales disminuyen mientras pecho y extremidades se mantienen estables, es una clara señal de pérdida de grasa con mantenimiento o ganancia muscular.</li>
          </ul>
        </div></section>
    </div>`;
  }

  // ---------------- Configuración: etapas del proceso ----------------
  // Variables del gráfico de cada etapa: [id, etiqueta, grupo, valor del día]. 'obj' es la trayectoria objetivo.
  const STAGE_VARS = [
    ['peso', 'Peso', 'peso', (d) => num(d.peso)], ['ma14', 'Media 14 días', 'peso', null], ['obj', 'Trayectoria objetivo', 'peso', null],
    ['pl', 'Σ 4 pliegues', 'pl', (d) => sumPl(d)],
    ['abd', 'Suma abdominal', 'per', (d) => sumAbd(d)], ['pecho', 'Pecho', 'per', (d) => num(d.pecho)], ['brazo', 'Brazos', 'per', (d) => num(d.brazo)],
    ['cadera', 'Cadera', 'per', (d) => num(d.cadera)], ['muslo', 'Muslos', 'per', (d) => num(d.muslo)],
    ['pasos', 'Pasos', 'pasos', (d) => num(d.pasos)],
    ...SCALES.map(([f, l]) => [f, l, 'esc', (d) => num(d[f])]),
  ];
  // Un panel por unidad (nunca dos escalas en un mismo eje); dentro del panel, color fijo por variable.
  const VAR_GROUPS = [['peso', 'Peso', 'kg'], ['pl', 'Pliegues', 'mm'], ['per', 'Perímetros', 'cm'], ['pasos', 'Pasos diarios', 'pasos'], ['esc', 'Escalas', '0–5']];
  const varColor = (id) => { if (id === 'obj') return 'var(--muted)'; const v = STAGE_VARS.find((x) => x[0] === id), same = STAGE_VARS.filter((x) => x[2] === v[2] && x[0] !== 'obj'); return `var(--vz-${same.indexOf(v) % 5 + 1})`; };
  const stageChartCfg = (s) => { if (!isPlain(s.chart)) s.chart = { vars: ['peso', 'obj'], modo: 'semana' }; if (!Array.isArray(s.chart.vars)) s.chart.vars = []; return s.chart; };

  // Series de una etapa: valores diarios o promedio de cada semana de la etapa (bloques de 7 días desde su inicio).
  function stageSeries(a, s) {
    const ch = stageChartCfg(s), days = daysBetween(s.inicio, s.fin), dly = a.tracking.daily || {}, weekly = ch.modo !== 'dia';
    const keys = Object.keys(dly).filter((d) => d >= s.inicio && d <= s.fin).sort();
    const daily = (fn) => keys.map((d) => ({ d, t: daysBetween(s.inicio, d), v: fn(dly[d] || {}) })).filter((p) => p.v != null && isFinite(p.v));
    const byWeek = (pts) => {
      const g = {}; pts.forEach((p) => { (g[Math.floor(p.t / 7)] = g[Math.floor(p.t / 7)] || []).push(p.v); });
      return Object.keys(g).map(Number).sort((x, y) => x - y).map((k) => ({ t: Math.min(k * 7 + 3, days), v: mean(g[k]), k, n: g[k].length }));
    };
    const tip = (p, l, u) => (p.k != null ? `Semana ${p.k + 1} de la etapa · ${l}: ${fmt(p.v, 1)} ${u} (${p.n} día${p.n === 1 ? '' : 's'})` : `${fmtDate(p.d)} · ${l}: ${fmt(p.v, 1)} ${u}`);
    const out = [];
    const navS = absNav(keys.map((d) => dly[d] || {}));
    STAGE_VARS.forEach(([id, label0, grp, fn0]) => {
      if (!ch.vars.includes(id)) return;
      const label = id === 'abd' && !navS ? 'Suma abdominal sin ombligo' : label0, fn = id === 'abd' ? (d) => sumAbd(d, navS) : fn0;
      const unit = VAR_GROUPS.find((g) => g[0] === grp)[2];
      if (id === 'ma14') {
        // Media de 14 días: en el gráfico diario, cada día con peso; en el semanal, al último día de cada semana.
        const m = 2 * minWeighs(s), mv = movingAvg(a, s.inicio, s.fin, m, 14), byD = {}; mv.forEach((p) => { byD[p.d] = p; });
        let pts = mv.map((p) => ({ t: daysBetween(s.inicio, p.d), v: p.v, d: p.d }));
        if (weekly) { pts = []; for (let j = 0; j * 7 <= days; j++) { const e = Math.min(j * 7 + 6, days); let d = addDays(s.inicio, e); while (d >= addDays(s.inicio, j * 7) && !byD[d]) d = addDays(d, -1); if (byD[d]) pts.push({ t: e, v: byD[d].v, d }); } }
        out.push({ id, label, grp, unit, dash: true, pts: pts.map((p) => ({ ...p, tip: `${fmtDate(p.d)} · media de 14 días: ${fmt(p.v, 2)} kg` })) });
        return;
      }
      if (id === 'obj') {
        // Pérdida: franja del rango (con sus cambios de rango); ganancia por nivel: franja del ritmo; recuperación: franja de
        // la meta; demás: trayectoria del % buscado.
        const tg = stageTarget(s), mode = bandMode(s), loss = stageKind(s) === 'loss', pw = daily(STAGE_VARS[0][3]), w1 = pw.filter((p) => p.t < 7), own = num(s.pesoInicial);
        const pre = weightsIn(a, addDays(s.inicio, -7), addDays(s.inicio, -1));
        const p0 = own ?? (pre.length ? mean(pre) : w1.length ? mean(w1.map((p) => p.v)) : eff(a).peso), t0 = own != null || pre.length || !w1.length ? 0 : Math.min(3, days);
        const okMeta = loss ? !!rangeOf(s) : mode === 'band' ? !!gainRange(s) : mode === 'rec' ? !!recRange(s) : tg != null;
        if (p0 == null || !okMeta) { out.push({ id, label, grp, unit, pts: [], dash: true, note: loss ? 'Falta el peso inicial o el rango' : mode === 'band' ? 'Falta el peso inicial o el ritmo' : 'Falta el peso inicial o el objetivo' }); return; }
        const acc = (t, rate) => { let f = 1; for (let j = 0; j * 7 < t; j++) f *= Math.pow(1 + rate(j) / 100, Math.min(7, t - j * 7) / 7); return f; };
        const g = gainRange(s), rLo = (j) => { if (g) return monthToWeek(g.min); const r = stageRange(s, j); return r ? -r.max : 0; }, rHi = (j) => { if (g) return monthToWeek(g.max); const r = stageRange(s, j); return r ? -r.min : 0; };
        const ts = []; for (let t = 0; t < days; t += 7) ts.push(t); ts.push(days);
        if (mode === 'rec') {
          const pts = ts.map((t) => { const b = recBandAt(s, p0, addDays(s.inicio, t)); return { t, v: b.lo, v2: b.hi }; });
          out.push({ id, label: 'Meta', grp, unit, dash: true, band: true, pts: pts.map((p) => ({ ...p, tip: `Meta ${fmtDate(addDays(s.inicio, p.t))}: ${fmt(p.v, 1)} – ${fmt(p.v2, 1)} kg` })) });
        } else if (mode === 'band') {
          const pts = ts.map((t) => ({ t, v: p0 * acc(t, rLo) / acc(t0, rLo), v2: p0 * acc(t, rHi) / acc(t0, rHi) }));
          out.push({ id, label: 'Rango', grp, unit, dash: true, band: true, pts: pts.map((p) => ({ ...p, tip: `Rango ${fmtDate(addDays(s.inicio, p.t))}: ${fmt(p.v, 1)} – ${fmt(p.v2, 1)} kg` })) });
        } else {
          const f = (t) => p0 * Math.pow(1 + tg / 100, (t - t0) / 7);
          out.push({ id, label, grp, unit, dash: true, pts: ts.map((t) => ({ t, v: f(t), tip: `Objetivo ${fmtDate(addDays(s.inicio, t))}: ${fmt(f(t), 2)} kg` })) });
        }
        return;
      }
      const raw = daily(fn), pts = weekly ? byWeek(raw) : raw;
      out.push({ id, label, grp, unit, pts: pts.map((p) => ({ ...p, tip: tip(p, label, unit) })) });
    });
    return out;
  }
  // Gráfico de la etapa: un panel por unidad con el mismo eje de tiempo, etiqueta directa al final de cada línea.
  // Cada panel se dibuja al ancho real de su recuadro (fitBox); bajo 560 px la etiqueta solo lleva el valor (el color
  // de cada variable está en los botones de arriba) y el panel va más bajo.
  function stageChartSVG(a, s, series) {
    return VAR_GROUPS.filter(([g]) => series.some((x) => x.grp === g)).map(([g, gl, unit]) => {
      const ser = series.filter((x) => x.grp === g), all = ser.flatMap((x) => x.pts.flatMap((p) => (p.v2 != null ? [p.v, p.v2] : [p.v])));
      if (!all.length) return `<div class="sm-panel"><div class="sm-title">${gl} <span class="muted">· ${unit}</span></div><div class="muted small" style="padding:14px 0">Sin datos en estas fechas. Se anotan en «Registro diario de peso».</div></div>`;
      return `<div class="sm-panel"><div class="sm-title">${gl} <span class="muted">· ${unit}</span></div>
        ${fitBox('stage', (W, fid) => stagePanelSvg(s, g, gl, ser, all, W, fid))}</div>`;
    }).join('');
  }
  function stagePanelSvg(s, g, gl, ser, all, W, fid) {
    const days = Math.max(1, daysBetween(s.inicio, s.fin)), narrow = W < 560, L = 52, R = narrow ? 100 : 190, Tp = 12, B = 26;
    const sx = (t) => L + (t / days) * (W - L - R);
    const ticks = Math.min(clamp(Math.round((W - L - R) / 120), 2, 8), days);
    const H = Math.round((g === 'peso' ? 220 : 170) * (narrow ? 0.85 : 1));
    let y0 = Math.min(...all), y1 = Math.max(...all);
    if (g === 'esc') { y0 = 0; y1 = 5; } else { const pad = (y1 - y0) * 0.12 || Math.max(1, Math.abs(y1) * 0.02); y0 -= pad; y1 += pad; if (g === 'pasos') y0 = Math.max(0, y0); }
    const sy = (v) => Tp + (1 - (v - y0) / (y1 - y0)) * (H - Tp - B);
    const dec = g === 'pasos' ? 0 : 1;
    let grid = '';
    const nT = g === 'esc' ? 5 : 4;
    for (let i = 0; i <= nT; i++) { const v = y0 + ((y1 - y0) * i) / nT; grid += `<line x1="${L}" x2="${W - R}" y1="${sy(v)}" y2="${sy(v)}" stroke="var(--chart-grid)" stroke-width="1"/><text x="${L - 8}" y="${sy(v) + 4}" text-anchor="end" font-size="12" fill="var(--chart-label)">${fmt(v, g === 'esc' ? 0 : dec)}</text>`; }
    for (let i = 0; i <= ticks; i++) { const t = Math.round((days * i) / ticks); grid += `<text x="${clamp(sx(t), L + 16, W - R - 16)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--chart-label)">${fmtDate(addDays(s.inicio, t), true)}</text>`; }
    // Etiquetas al final de cada línea, separadas para que no se pisen.
    const labs = ser.filter((x) => x.pts.length).map((x) => { const lp = x.pts[x.pts.length - 1]; return { x, lp, y: sy(lp.v2 != null ? (lp.v + lp.v2) / 2 : lp.v), v: lp.v }; }).sort((p, q) => p.y - q.y);
    for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 15) labs[i].y = labs[i - 1].y + 15;
    const over = labs.length ? labs[labs.length - 1].y - (H - B) : 0; if (over > 0) labs.forEach((l) => { l.y -= over; });
    const marks = ser.map((x) => {
      if (!x.pts.length) return '';
      const col = varColor(x.id), d = x.pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.t).toFixed(1)},${sy(p.v).toFixed(1)}`).join(' ');
      if (x.band) {
        const top = x.pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.t).toFixed(1)},${sy(p.v2).toFixed(1)}`).join(' '), back = [...x.pts].reverse().map((p) => `L${sx(p.t).toFixed(1)},${sy(p.v).toFixed(1)}`).join(' ');
        return `<defs><pattern id="sh-${s.id}-${g}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--text)" fill-opacity=".05"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--text)" stroke-opacity=".2" stroke-width="1.6"/></pattern></defs><path d="${top} ${back} Z" fill="url(#sh-${s.id}-${g})" stroke="none"/><path d="${d}" fill="none" stroke="var(--text-2)" stroke-opacity=".45" stroke-width="1" stroke-dasharray="3 4"/><path d="${top}" fill="none" stroke="var(--text-2)" stroke-opacity=".45" stroke-width="1" stroke-dasharray="3 4"/>`
          + x.pts.map((p) => `<circle cx="${sx(p.t).toFixed(1)}" cy="${sy((p.v + p.v2) / 2).toFixed(1)}" r="10" fill="transparent"><title>${esc(p.tip)}</title></circle>`).join('');
      }
      const line = `<path d="${d}" fill="none" stroke="${col}" stroke-width="${x.dash ? 1.5 : 2}" ${x.dash ? 'stroke-dasharray="5 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      const pts = x.dash ? '' : x.pts.map((p) => `<circle cx="${sx(p.t).toFixed(1)}" cy="${sy(p.v).toFixed(1)}" r="${s.chart.modo === 'dia' ? 3 : 4}" fill="${col}" stroke="var(--surface)" stroke-width="2"/>`).join('');
      const hit = x.pts.map((p) => `<circle cx="${sx(p.t).toFixed(1)}" cy="${sy(p.v).toFixed(1)}" r="10" fill="transparent"><title>${esc(p.tip)}</title></circle>`).join('');
      return line + pts + hit;
    }).join('');
    const tags = labs.map((l) => { const name = l.x.id === 'obj' ? (l.x.band ? l.x.label : 'Objetivo') : l.x.id === 'ma14' ? '14 días' : l.x.label, val = l.x.band ? `${fmt(l.lp.v, dec)}–${fmt(l.lp.v2, dec)}` : fmt(l.v, dec);
      return `<rect x="${W - R + 10}" y="${l.y - 4}" width="10" height="${l.x.band ? 8 : l.x.dash ? 2 : 8}" rx="2" fill="${l.x.band ? 'var(--text-2)' : varColor(l.x.id)}"${l.x.band ? ' fill-opacity=".35"' : ''}/><text x="${W - R + 26}" y="${l.y + 4}" font-size="12" fill="var(--text-2)">${narrow ? '' : esc(name) + ' '}${val}${narrow ? `<title>${esc(name)}</title>` : ''}</text>`; }).join('');
    return `<div class="chart-box"${fitAttrs(fid, W)}><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(gl)}: ${esc(ser.map((x) => x.label).join(', '))}">${grid}${marks}${tags}</svg></div>`;
  }
  // Tabla con los mismos datos del gráfico (también sirve cuando los colores no se distinguen bien).
  function stageTable(s, series) {
    const ser = series.filter((x) => x.pts.length); if (!ser.length) return '';
    const weekly = s.chart.modo !== 'dia', ts = [...new Set(ser.flatMap((x) => x.pts.map((p) => p.t)))].sort((x, y) => x - y);
    const head = (t) => { if (weekly) { const p = ser.flatMap((x) => x.pts).find((q) => q.t === t && q.k != null); return p ? `Semana ${p.k + 1}` : fmtDate(addDays(s.inicio, t)); } return fmtDate(addDays(s.inicio, t)); };
    return `<details class="mt8 stage-table"><summary>Ver los datos en una tabla</summary><div class="table-wrap mt8"><table class="t"><thead><tr><th>${weekly ? 'Semana' : 'Fecha'}</th>${ser.map((x) => `<th class="num">${esc(x.label)} <span class="muted">(${esc(x.unit)})</span></th>`).join('')}</tr></thead>
      <tbody>${ts.map((t) => `<tr><td class="nowrap">${head(t)}</td>${ser.map((x) => { const p = x.pts.find((q) => q.t === t); return `<td class="num">${p ? (p.v2 != null ? `${fmt(p.v, 1)} – ${fmt(p.v2, 1)}` : fmt(p.v, x.grp === 'pasos' ? 0 : 1)) : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  }
  function stageChartBlock(a, s, i) {
    const ch = stageChartCfg(s);
    const chips = VAR_GROUPS.map(([g, gl]) => `<div class="vgroup"><span class="vgroup-l">${gl}</span>${STAGE_VARS.filter((v) => v[2] === g).map(([id, l0]) => { const l = id === 'obj' ? (stageKind(s) === 'loss' ? 'Rango de pérdida' : isGainLvl(s) ? 'Ritmo de ganancia' : stageKind(s) === 'rec' ? 'Meta de la recuperación' : l0) : l0;
      const on = ch.vars.includes(id);
      return `<button type="button" class="vchip${on ? ' on' : ''}" data-action="toggleStageVar" data-i="${i}" data-v="${id}" aria-pressed="${on}"><span class="sw${id === 'obj' ? ' dash' : ''}" style="--sw:${varColor(id)}"></span>${l}</button>`;
    }).join('')}</div>`).join('');
    let body;
    if (!stageDated(s)) body = '<div class="muted center" style="padding:24px">Define la fecha inicial y la final para ver el gráfico.</div>';
    else if (!ch.vars.length) body = '<div class="muted center" style="padding:24px">Elige una o más variables para graficar.</div>';
    else { const ser = stageSeries(a, s); body = stageChartSVG(a, s, ser) + stageTable(s, ser); }
    return `<div class="stage-chart mt16">
      <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div class="label" style="margin:0">Gráfico de la etapa</div>
        <div class="seg sm">${[['semana', 'Promedio semanal'], ['dia', 'Diario']].map(([k, l]) => `<button class="${(ch.modo === 'dia' ? 'dia' : 'semana') === k ? 'active' : ''}" data-action="setStageMode" data-i="${i}" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div class="vchips mt8" role="group" aria-label="Variables del gráfico">${chips}</div>
      <div class="hint mt8">Elige las variables que quieras cruzar. Cada unidad va en su propio panel, con las mismas fechas, para compararlas sin mezclar escalas.</div>
      <div class="mt12">${body}</div></div>`;
  }
  const dayPicker = (i, f, s) => `<div class="dow-pick" role="group">${DOW_L.map((l, d) => { const on = (s[f] || []).includes(d);
    return `<button type="button" class="dow${on ? ' on' : ''}" data-action="toggleStageDay" data-i="${i}" data-f="${f}" data-d="${d}" aria-pressed="${on}" title="${DOW_N[d]}" aria-label="${DOW_N[d]}">${l}</button>`; }).join('')}</div>`;
  const calcLine = (t) => `${fmt(t.kcal)} kcal · P ${fmt(t.p)} g · C ${fmt(t.c)} g · G ${fmt(t.g)} g`;
  // Requerimientos de la etapa: kcal y macros de cada tipo de día, anotados a mano o traídos de la calculadora.
  // Los macros se anotan en gramos totales (al lado se ve su equivalencia en g/kg) o en g/kg de peso (al lado, los gramos).
  function stageReqs(a, s, i) {
    const base = `tracking.config.stages.${i}.reqs`, rc = reqCalc(a), gkg = s.macroMode === 'gkg', ref = stageRefPeso(a, s), peso = ref.v;
    const input = (dt, f, lab) => I(`${base}.${dt.id}.${f}`, { cls: 'cell', num: true, live: true, ph: '—', attrs: `aria-label="${esc(lab)} · ${esc(dt.name)}"` });
    const mcell = (dt, f, lab, side, tip) => `<td class="pad0"><div class="mcell">${input(dt, f, lab)}<span class="mc-side" title="${tip}">${side}</span></div></td>`;
    const perKg = (v) => (v != null && peso ? `${fmt(v / peso, 2)} g/kg` : '— g/kg');
    const grams = (v) => (v != null ? `${fmt(v)} g` : '— g');
    const kgTip = peso ? `Equivalencia con ${fmt(peso, 1)} kg de peso de referencia` : 'Falta el peso de referencia';
    const rows = a.dayTypes.map((dt) => {
      const t = stageTargets(a, s, dt), lbl = `<td class="lbl"><span class="color-dot" style="background:${esc(dcol(dt.color) || 'var(--muted)')}"></span> ${esc(dt.name)}</td>`;
      const st = `<td class="center">${t.ok ? '<span class="pill ok">Completo</span>' : '<span class="pill warn">Falta</span>'}</td>`;
      if (gkg) {
        return `<tr>${lbl}${mcell(dt, 'pk', 'Proteínas (g/kg)', grams(t.p), kgTip)}${mcell(dt, 'ck', 'Carbohidratos (g/kg)', grams(t.c), kgTip)}${mcell(dt, 'gk', 'Grasas (g/kg)', grams(t.g), kgTip)}
          <td class="num computed nowrap">${t.kcal != null ? `<b title="Proteínas × 4 + carbohidratos × 4 + grasas × 9">${fmt(t.kcal)} kcal</b>` : '<span class="muted">—</span>'}</td>${st}</tr>`;
      }
      // Suma de kcal de los macros: se va armando a medida que se escribe cada uno (las kcal de la etapa se anotan a mano).
      const parts = [['p', 4, 'proteínas'], ['c', 4, 'carbohidratos'], ['g', 9, 'grasas']], got = parts.filter(([f]) => t[f] != null);
      const sum = got.length ? got.reduce((x, [f, k]) => x + t[f] * k, 0) : null, has = got.length === 3;
      const diff = has && t.kcal ? Math.round(sum - t.kcal) : null, off = diff != null && Math.abs(diff) / t.kcal > 0.03;
      const sub = !has ? `Parcial: faltan ${parts.filter(([f]) => t[f] == null).map(([, , l]) => l).join(' y ')}`
        : diff == null ? 'Anota las kcal para comparar' : diff === 0 ? 'Igual a las kcal anotadas' : `${fmt(Math.abs(diff))} kcal ${diff > 0 ? 'más' : 'menos'} que las anotadas`;
      return `<tr>${lbl}<td class="pad0">${input(dt, 'kcal', 'Kcal')}</td>
        ${mcell(dt, 'p', 'Proteínas (g)', perKg(t.p), kgTip)}${mcell(dt, 'c', 'Carbohidratos (g)', perKg(t.c), kgTip)}${mcell(dt, 'g', 'Grasas (g)', perKg(t.g), kgTip)}
        <td class="num computed macro-sum" title="Proteínas × 4 + carbohidratos × 4 + grasas × 9">${sum != null ? `<b${off ? ' class="warn-text"' : ''}>${fmt(sum)} kcal</b><div class="ms-sub${off ? ' warn-text' : ''}">${sub}</div>` : '<span class="muted">—</span>'}</td>${st}</tr>`;
    }).join('');
    const head = gkg
      ? '<th>Tipo de día</th><th class="num">Proteínas (g/kg)</th><th class="num">Carbohidratos (g/kg)</th><th class="num">Grasas (g/kg)</th><th class="num">Kcal (calculadas)</th><th></th>'
      : '<th>Tipo de día</th><th class="num">Kcal</th><th class="num">Proteínas (g)</th><th class="num">Carbohidratos (g)</th><th class="num">Grasas (g)</th><th class="num">Suma de macros</th><th></th>';
    const mode = `<div class="seg sm" role="group" aria-label="Cómo se anotan los macros de la etapa ${i + 1}">${[['g', 'Gramos totales'], ['gkg', 'g/kg de peso']].map(([k, l]) => { const on = (gkg ? 'gkg' : 'g') === k;
      return `<button type="button" class="${on ? 'active' : ''}" data-action="setMacroMode" data-i="${i}" data-v="${k}" aria-pressed="${on}">${l}</button>`; }).join('')}</div>`;
    const pesoTxt = peso != null ? `Peso de referencia: <b>${fmt(peso, 1)} kg</b> <span class="muted">(${ref.src}${ref.auto ? '; anota el peso inicial de la etapa para fijarlo' : ''})</span>`
      : gkg ? '<span class="warn-text">Falta el peso de referencia: anota el peso inicial de la etapa o el peso en Requerimientos.</span>'
      : '<span class="muted">Sin peso de referencia: la equivalencia en g/kg aparece al anotar el peso inicial de la etapa o el peso en Requerimientos.</span>';
    const calc = a.dayTypes.map((dt) => [dt, calcTargets(a, dt, rc)]).filter(([, t]) => t.ok);
    const prev = i > 0 ? stagesOf(a)[i - 1] : null, prevHas = stageReqsAny(a, prev);
    const copyBtn = prev ? `<button class="btn sm" data-action="copyPrevReqs" data-i="${i}" ${prevHas ? '' : 'disabled'} title="${prevHas ? `Copia las kcal y los macros de E${i}${prev.tipo ? ` «${esc(prev.tipo)}»` : ''} en esta etapa` : `E${i} aún no tiene requerimientos anotados`}">${ic('copy', 14)} Copiar de la etapa anterior (E${i})</button>` : '';
    return `<div class="stage-objs stage-reqs mt16">
      <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div class="label" style="margin:0">Requerimientos de la etapa <span class="muted">· por tipo de día</span></div>
        <div class="row req-btns">${copyBtn}<button class="btn sm" data-action="pullReqs" data-i="${i}" ${calc.length ? '' : 'disabled'}>${ic('calc', 14)} Traer los requerimientos de la calculadora</button></div></div>
      <div class="req-mode mt8"><span class="small muted">Macros en</span>${mode}<span class="small">${pesoTxt}</span></div>
      <div class="table-wrap mt8"><table class="t req-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>
      <div class="hint mt8">${gkg ? 'Anota cada macro en gramos por kilo de peso: al lado aparecen los gramos del día y las kcal se calculan solas (proteínas × 4 + carbohidratos × 4 + grasas × 9). ' : 'Las kcal se anotan a mano. Al lado de cada macro aparece su equivalencia en gramos por kilo de peso, y «Suma de macros» va sumando sus kcal a medida que los escribes (proteínas × 4 + carbohidratos × 4 + grasas × 9) para compararlas con las kcal anotadas. '}${calc.length
        ? `La calculadora (<a href="#/plan/req">Plan › Requerimientos</a>) da ahora, en ${ENERGY_L[rc.objetivo].toLowerCase()}: ${calc.map(([dt, t]) => `<b>${esc(dt.name)}</b> ${calcLine(t)}`).join(' · ')}. Al traerlos quedan copiados aquí${gkg ? ' (con sus mismos g/kg)' : ''}: si después cambias la calculadora, esta etapa no cambia hasta que los traigas de nuevo.`
        : `La calculadora (<a href="#/plan/req">Plan › Requerimientos</a>) aún no tiene resultados: complétala para poder traerlos, o anota los requerimientos a mano.`}</div>
    </div>`;
  }
  // Peak week · backloading: se configura POR DÍA. Cada día de la etapa (1…n, hasta 21) tiene su nombre (p. ej. «Low»), sus
  // requerimientos (gramos o g/kg, como las demás etapas, en s.reqs['pwd<n>'], así sirven stageTargets, el modo g/kg y el rango),
  // líquido, sodio, potasio, pasos, entrenamiento y comentarios (s.pwDia = { n.º de día: { name, liq, na, k, pasos, entreno, coment } }).
  // Un día se copia a otros (todo, y después cada uno se edita por separado). El color de cada día sale de su nombre.
  const pwLen = (s) => (stageDated(s) ? daysBetween(s.inicio, s.fin) + 1 : 0);
  const PW_MAX = 21;
  const pwKey = (n) => `pwd${n}`;
  const pwDayOf = (s, n) => (isPlain(s.pwDia) && isPlain(s.pwDia[n]) ? s.pwDia[n] : {});
  const PW_FIELDS = ['name', 'liq', 'na', 'k', 'pasos', 'entreno', 'coment'];
  // Antes (hasta diciembre de 2026): tipos de día de la etapa (s.pwDays) y qué tipo tocaba cada día (s.pwSeq) con una nota (s.pwNote).
  // Solo se leen para pasarlos a los días (migración pwPorDia) y para los tipos que no tenían día (s.pwOld = ids).
  const pwSeqOf = (s, n) => (isPlain(s.pwSeq) ? s.pwSeq[n] || '' : '');
  const pwNoteOf = (s, n) => (isPlain(s.pwNote) ? String(s.pwNote[n] || '').trim() : '');
  // Valor escrito con su unidad: «6» → «6 L», «3500» → «3.500 mg», «3000-3500» → «3.000-3.500 mg»; un texto («a sorbos») va tal cual.
  const pwUnit = (v, u) => { const t = String(v == null ? '' : v).trim(); return !t ? '' : /^[\d.,\s–-]+$/.test(t) ? `${t.replace(/\d{4,}/g, (m) => fmt(+m))} ${u}` : t; };
  // Rango de carbohidratos de un día del peak week (opcional): mínimo y máximo en gramos (cmin, cmax) o en g/kg (ckmin, ckmax),
  // según cómo se anotan los macros de la etapa. Las kcal del día siguen saliendo de la cantidad de referencia (Carbohidratos); el rango
  // es una indicación, con las kcal de sus extremos. → { lo, hi, ok, any, klo, khi, out } (gramos).
  function pwRange(a, s, id) {
    const r = isPlain(s.reqs) && isPlain(s.reqs[id]) ? s.reqs[id] : {}, t = stageTargets(a, s, { id }), gkg = s.macroMode === 'gkg';
    const raw = gkg ? [num(r.ckmin), num(r.ckmax)] : [num(r.cmin), num(r.cmax)], gr = (x) => (x == null ? null : gkg ? (t.peso != null ? x * t.peso : null) : x);
    let lo = gr(raw[0]), hi = gr(raw[1]); const any = raw.some((x) => x != null);
    if (lo == null || hi == null) return { lo, hi, ok: false, any };
    if (lo > hi) [lo, hi] = [hi, lo];
    const kc = (c) => (t.kcal != null && t.c != null ? t.kcal + (c - t.c) * 4 : t.p != null && t.g != null ? t.p * 4 + c * 4 + t.g * 9 : null);
    return { lo, hi, ok: true, any, klo: kc(lo), khi: kc(hi), out: t.c != null && (t.c < lo - 0.5 || t.c > hi + 0.5) };
  }
  // ¿El día n tiene algo anotado (nombre, requerimientos, rango o indicaciones)?
  const pwFilled = (v) => v != null && String(v).trim() !== '';
  const pwHas = (s, n) => PW_FIELDS.some((f) => pwFilled(pwDayOf(s, n)[f])) || (isPlain(s.reqs) && isPlain(s.reqs[pwKey(n)]) && Object.values(s.reqs[pwKey(n)]).some((v) => num(v) != null));
  // Color de cada día según su nombre: los días con el mismo nombre (sin mayúsculas ni tildes) comparten color, en orden de aparición.
  function pwColorOf(s) {
    const m = new Map(), n = Math.min(pwLen(s), PW_MAX);
    for (let k = 1; k <= n; k++) { const key = normName(pwDayOf(s, k).name); if (key && !m.has(key)) m.set(key, DAY_COLORS[m.size % DAY_COLORS.length]); }
    return (name) => m.get(normName(name)) || null;
  }
  // Nombres sugeridos para un día (más los que ya se usan en la etapa).
  const PW_NAMES = ['Low', 'Depleción', 'Carga de carbohidratos', 'Ajuste', 'Día de competencia'];
  // Pasa todo de una fuente (un día o un tipo de día de antes) al día n: reemplaza lo que el día tenía.
  function pwPut(s, n, src, reqs) {
    if (!isPlain(s.pwDia)) s.pwDia = {}; if (!isPlain(s.reqs)) s.reqs = {};
    const o = {}; PW_FIELDS.forEach((f) => { if (pwFilled(src[f])) o[f] = src[f]; }); s.pwDia[n] = o;
    if (isPlain(reqs) && Object.keys(reqs).length) s.reqs[pwKey(n)] = clone(reqs); else delete s.reqs[pwKey(n)];
  }
  // Migración pwPorDia: cada día con tipo asignado recibe todo lo de su tipo, y su nota va a los comentarios. Los tipos con datos
  // que no tenían ningún día quedan en s.pwOld (se ofrecen para copiarlos a los días). No se borra nada de antes.
  function pwToDays(s) {
    const types = pwDaysOf(s); if (!types.length && !isPlain(s.pwNote)) return;
    const n = Math.min(pwLen(s), PW_MAX), used = new Set();
    for (let k = 1; k <= n; k++) {
      const d = types.find((x) => x.id === pwSeqOf(s, k)), note = pwNoteOf(s, k);
      if ((!d && !note) || pwHas(s, k)) continue;
      if (d) used.add(d.id);
      pwPut(s, k, d || {}, d && isPlain(s.reqs) ? s.reqs[d.id] : null);
      if (note) s.pwDia[k].coment = pwFilled(s.pwDia[k].coment) ? `${s.pwDia[k].coment}\n${note}` : note;
    }
    const left = types.filter((d) => !used.has(d.id) && (['liq', 'na', 'k', 'pasos', 'entreno', 'coment'].some((f) => pwFilled(d[f])) || (isPlain(s.reqs) && isPlain(s.reqs[d.id]) && Object.values(s.reqs[d.id]).some((v) => num(v) != null))));
    if (left.length) s.pwOld = left.map((d) => d.id);
  }
  const pwOldOf = (s) => (Array.isArray(s.pwOld) ? pwDaysOf(s).filter((d) => s.pwOld.includes(d.id)) : []);
  // Día que se ve en el editor (T.pwSel = { idEtapa: n }, transitorio): el elegido, o hoy si cae en la etapa, o el día 1.
  function pwSel(s) {
    const n = Math.min(pwLen(s), PW_MAX), v = T.pwSel && T.pwSel[s.id];
    if (v >= 1 && v <= n) return v;
    const t = todayISO(); return stageDated(s) && t >= s.inicio && t <= s.fin ? daysBetween(s.inicio, t) + 1 : 1;
  }
  const pwDate = (s, n) => { const day = addDays(s.inicio, n - 1); return `${DOW_N[dow(day)].slice(0, 3).toLowerCase()} ${fmtDate(day, true)}`; };
  // Preguntas y respuestas del peak week · backloading (s.pwQA = [{ id, q, a, t? }], t = tabla { head, rows }), propias de la etapa.
  // Las de base son texto general del coach; en la tabla de la pregunta 4 van los g/kg y los gramos se calculan con el peso de la etapa.
  const pwQAOf = (s) => (s && Array.isArray(s.pwQA) ? s.pwQA : []);
  const PW_QA_BASE = [
    { q: '¿Cómo se calcularon los carbohidratos de cada día?', a: 'En base a la ingesta de la semana de descanso porque fueron los días que mejor respondió el físico sin pasarse. Además, calcular por g/kg, por ejemplo 3 - 12 g/kg podría llevar a comer más y también es importante evitar cambios bruscos que generan respuestas impredecibles de líquidos, estrés. Por eso, en este caso, el mejor dato es la cantidad de cho consumidas en la semana de descanso y las sensaciones físicas de esa semana.' },
    { q: 'Proteínas y grasas', a: 'Se mantienen estables durante toda la semana para evitar sumar variables' },
    { q: '¿Por qué no hacer depleción?', a: 'Para mí esta es la pregunta más importante porque es lo que se muestra en redes como un protocolo clásico. Primero, es importante destacar que sí funciona y desde ese estudio se estableció que para hacer una carga se debe “vaciar el músculo” para llenarlo. Sin embargo en estudios posteriores lograron aumentar el glucógeno muscular sin depleción previa. Además, al llevar varias semanas en déficit el músculo tiene el glucógeno parcialmente bajo entonces el estímulo para guardar más glucógeno ya existe. También al no hacer una depleción agresiva evitamos posible aumento del estrés, empeoramiento del entrenamiento, daño muscular que frenaría el almacenamiento. En este sentido, lo que más pesa es aumentar la ingesta de carbohidratos con poco daño muscular. Y por último, tenemos una referencia bastante válida de cómo responde tu cuerpo a los carbohidratos calculados en esta pauta por la semana de descanso. Para esta primera vez que intentamos una carga con un objetivo visual es importante llegar al domingo lleno y estable y evitar cambios bruscos que generen variables impredecibles.' },
    { q: '¿Cuántos cho son para el sábado y domingo?', a: 'La cantidad a consumir será definida por cómo te veas visualmente el viernes porque la respuesta a la carga es individual, por eso es importante sacarte las fotos a la misma hora, en ayuno, en el mismo lugar, con la misma luz.',
      t: { head: ['Aspecto visual', 'CHO del sábado', 'CHO del domingo'], rows: [['Pasado', 3.5, 3], ['Lleno y duro', 4.1, 4.1], ['Plano', 4.5, 5.1]] } },
  ];
  // Párrafos de una respuesta: una línea en blanco separa párrafos; un salto de línea simple se respeta.
  const qaParas = (t) => String(t || '').trim().split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const qaRows = (v) => Math.min(16, Math.max(3, String(v || '').split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 95)), 0) + 1));
  const qaTable = (x) => (x && isPlain(x.t) && Array.isArray(x.t.head) && Array.isArray(x.t.rows) ? x.t : null);
  function pwQABlock(a, s, i) {
    const p = `tracking.config.stages.${i}`, qs = pwQAOf(s), ed = T.qaEdit;
    const tView = (t) => `<div class="table-wrap qa-tw"><table class="t qa-t"><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${t.head.map((_, c) => `<td>${esc(r[c] == null ? '' : r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const item = (x, j) => {
      const qp = `${p}.pwQA.${j}`, on = ed === x.id, nm = String(x.q || '').trim(), lab = nm || `Pregunta ${j + 1}`, ans = qaParas(x.a), t = qaTable(x), dd = `data-i="${i}" data-q="${esc(x.id)}"`;
      const acts = `<span class="qa-acts">${qs.length > 1 ? `<span class="mv-pair"><button type="button" class="btn sm ghost icon" data-action="qaMove" ${dd} data-d="-1" ${j === 0 ? 'disabled' : ''} title="Subir" aria-label="Subir «${esc(lab)}»">${ic('arrowUp', 14)}</button><button type="button" class="btn sm ghost icon" data-action="qaMove" ${dd} data-d="1" ${j === qs.length - 1 ? 'disabled' : ''} title="Bajar" aria-label="Bajar «${esc(lab)}»">${ic('arrowDown', 14)}</button></span>` : ''}
        ${on ? '' : `<button type="button" class="btn sm ghost icon" data-action="qaEdit" ${dd} title="Editar" aria-label="Editar «${esc(lab)}»">${ic('edit', 14)}</button>`}
        <button type="button" class="btn sm ghost icon danger" data-action="qaDel" ${dd} title="Eliminar" aria-label="Eliminar «${esc(lab)}»">${ic('trash', 14)}</button></span>`;
      if (on) {
        const nc = t ? t.head.length : 0;
        const tEd = t ? `<div class="qa-tbe"><div class="qa-tbe-h"><span class="pw-sec-t" style="margin:0">Tabla</span><span class="spacer"></span><button type="button" class="btn xs ghost danger" data-action="qaTabDel" ${dd}>${ic('trash', 13)} Quitar tabla</button></div>
          <div class="table-wrap"><table class="t qa-tbe-t"><thead><tr>${t.head.map((_, c) => `<th><div class="qa-tbe-c">${I(`${qp}.t.head.${c}`, { cls: 'input sm', ph: `Columna ${c + 1}`, attrs: `aria-label="Título de la columna ${c + 1}"` })}${nc > 1 ? `<button type="button" class="btn xs ghost icon" data-action="qaTabDelCol" ${dd} data-c="${c}" title="Quitar columna" aria-label="Quitar la columna ${c + 1}">${ic('x', 12)}</button>` : ''}</div></th>`).join('')}<th class="qa-tbe-x"></th></tr></thead>
          <tbody>${t.rows.map((r, ri) => `<tr>${t.head.map((_, c) => `<td>${I(`${qp}.t.rows.${ri}.${c}`, { cls: 'input sm', attrs: `aria-label="Fila ${ri + 1}, columna ${c + 1}"` })}</td>`).join('')}<td class="qa-tbe-x">${t.rows.length > 1 ? `<button type="button" class="btn xs ghost icon danger" data-action="qaTabDelRow" ${dd} data-r="${ri}" title="Quitar fila" aria-label="Quitar la fila ${ri + 1}">${ic('trash', 12)}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
          <div class="row mt8" style="gap:6px"><button type="button" class="btn xs" data-action="qaTabRow" ${dd}>${ic('plus', 12)} Fila</button><button type="button" class="btn xs" data-action="qaTabCol" ${dd}>${ic('plus', 12)} Columna</button></div></div>`
          : `<button type="button" class="btn sm ghost" data-action="qaTabAdd" ${dd}>${ic('plus', 14)} Agregar tabla a la respuesta</button>`;
        return `<article class="qa-item is-edit" data-qa="${esc(x.id)}">
          <div class="qa-h"><span class="qa-n">${j + 1}</span><span class="qa-ht">Editando la pregunta ${j + 1}</span>${acts}</div>
          ${F('Pregunta', I(`${qp}.q`, { ph: 'Escribe la pregunta', attrs: `data-qa-f="q" aria-label="Pregunta ${j + 1}"` }))}
          ${F('Respuesta', TA(`${qp}.a`, { rows: qaRows(x.a), ph: 'Escribe la respuesta', attrs: `data-qa-f="a" aria-label="Respuesta a la pregunta ${j + 1}"` }), 'Deja una línea en blanco para separar párrafos.')}
          ${tEd}
          <div class="qa-foot"><button type="button" class="btn sm primary" data-action="qaDone" ${dd}>${ic('check', 14)} Listo</button></div></article>`;
      }
      return `<article class="qa-item" data-qa="${esc(x.id)}">
        <div class="qa-h"><span class="qa-n">${j + 1}</span><h4 class="qa-q${nm ? '' : ' muted'}">${esc(lab)}</h4>${acts}</div>
        ${ans.length ? `<div class="qa-a">${ans.map((x2) => `<p>${esc(x2).replace(/\n/g, '<br>')}</p>`).join('')}</div>` : `<div class="qa-none"><span class="muted small">Sin respuesta.</span><button type="button" class="btn xs" data-action="qaEdit" ${dd} data-f="a">${ic('plus', 12)} Agregar respuesta</button></div>`}
        ${t ? tView(t) : ''}</article>`;
    };
    return `<div class="pw-qa mt16">
      <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div class="label" style="margin:0">Preguntas y respuestas <span class="muted">· ${qs.length ? `${qs.length} ${qs.length === 1 ? 'pregunta' : 'preguntas'}` : 'ninguna todavía'}</span></div>
        <div class="row req-btns"><button class="btn sm" data-action="qaAdd" data-i="${i}">${ic('plus', 14)} Agregar pregunta</button></div></div>
      ${qs.length ? `<div class="qa-list mt8">${qs.map(item).join('')}</div>`
        : `<div class="callout small mt8"><b>Aún no hay preguntas.</b> Responde aquí las dudas del atleta sobre el protocolo (por qué no hay depleción, cómo se calcularon los carbohidratos…).
          <div class="row mt8" style="gap:8px;flex-wrap:wrap"><button class="btn sm primary" data-action="qaAdd" data-i="${i}">${ic('plus', 14)} Agregar pregunta</button><button class="btn sm" data-action="qaBase" data-i="${i}">Agregar las ${PW_QA_BASE.length} preguntas de base</button></div></div>`}
      <div class="hint mt8">Salen en el documento (Descargar planificación), después de los objetivos de la etapa.</div>
    </div>`;
  }
  // Peak week por día: arriba, una ficha por día (nombre, kcal y rango; tocarla abre ese día); debajo, todo lo del día elegido,
  // con «Copiar a otros días» y «Vaciar día».
  function stagePeakBlock(a, s, i) {
    const p = `tracking.config.stages.${i}`, gkg = s.macroMode === 'gkg', ref = stageRefPeso(a, s), peso = ref.v, n = pwLen(s);
    const perKg = (v) => (v != null && peso ? `${fmt(v / peso, 2)} g/kg` : '— g/kg'), grams = (v) => (v != null ? `${fmt(v)} g` : '— g');
    const mode = `<div class="seg sm" role="group" aria-label="Cómo se anotan los macros de la etapa ${i + 1}">${[['g', 'Gramos totales'], ['gkg', 'g/kg de peso']].map(([k, l]) => { const on = (gkg ? 'gkg' : 'g') === k;
      return `<button type="button" class="${on ? 'active' : ''}" data-action="setMacroMode" data-i="${i}" data-v="${k}" aria-pressed="${on}">${l}</button>`; }).join('')}</div>`;
    const pesoTxt = peso != null ? `Peso de referencia: <b>${fmt(peso, 1)} kg</b> <span class="muted">(${ref.src})</span>` : '<span class="muted">Sin peso de referencia: anota el peso inicial de la etapa para ver los g/kg.</span>';
    // Tipos de día de antes sin día asignado (migración pwPorDia) y requerimientos de antes por Entrenamiento/Descanso.
    const old = pwOldOf(s);
    const oldBox = old.length ? `<div class="callout warn small mt8"><b>Tipos de día de antes, sin día asignado:</b> ${old.map((d, j) => { const t = stageTargets(a, s, { id: d.id });
        return `<span class="pw-old"><b>${esc(d.name || `Tipo de día ${j + 1}`)}</b>${t.kcal != null ? ` · ${fmt(t.kcal)} kcal` : ''}${n && n <= PW_MAX ? ` <button class="btn xs" data-action="pwCopy" data-i="${i}" data-old="${esc(d.id)}">${ic('copy', 12)} Copiar a días…</button>` : ''}</span>`; }).join('')}
      <div class="mt8">Ahora cada día se configura por separado. Copia cada uno a los días que correspondan, o quítalos de la lista.</div>
      <div class="row mt8"><button class="btn sm ghost" data-action="pwOldOff" data-i="${i}">Quitar de la lista</button></div></div>` : '';
    const legacy = stageReqsAny(a, s) ? `<div class="callout warn small mt8"><b>Esta etapa tiene requerimientos de antes por ${a.dayTypes.filter((dt) => isPlain((s.reqs || {})[dt.id])).map((dt) => esc(dt.name)).join(' y ')}.</b> Se conservan y los sigue usando el Menú diario si eliges esta etapa en «Metas de la etapa».
      ${n && n <= PW_MAX ? `<div class="row mt8"><button class="btn sm" data-action="pwFromReqs" data-i="${i}">${ic('copy', 14)} Pasarlos a los días vacíos</button><span class="small muted">Según los días de entrenamiento de la etapa (o la semana de Requerimientos).</span></div>` : ''}</div>` : '';
    const head = `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div class="label" style="margin:0">Días del peak week <span class="muted">· ${n && n <= PW_MAX ? `${Array.from({ length: n }, (_, k) => k + 1).filter((k) => pwHas(s, k)).length} de ${n} configurados` : 'por día'}</span></div></div>`;
    const foot = `<div class="hint mt8">Cada día tiene sus propios requerimientos e indicaciones, y salen en el documento (Descargar planificación). El Menú diario sigue con sus tipos de día. Los pasos de cada día son una indicación para el atleta: la meta de pasos de la etapa (la del Panel), los días de entrenamiento y de pesaje y el gráfico no cambian.</div>`;
    if (!n || n > PW_MAX) return `<div class="stage-objs stage-reqs stage-pw mt16">${head}${legacy}${oldBox}
      <div class="callout small mt8">${!n ? 'Define las fechas de la etapa para configurar cada día.' : `La etapa dura ${n} días: la configuración por día se usa en etapas de hasta 3 semanas.`}</div>${foot}${pwQABlock(a, s, i)}</div>`;
    const colOf = pwColorOf(s), sel = pwSel(s), cnt = Array.from({ length: n }, (_, k) => k + 1);
    // Fichas de los días
    const tiles = `<div class="pw-seq mt8" role="group" aria-label="Días de la etapa ${i + 1}">${cnt.map((k) => { const d = pwDayOf(s, k), nm = String(d.name || '').trim(), c = colOf(nm), t = stageTargets(a, s, { id: pwKey(k) }), rg = pwRange(a, s, pwKey(k)), has = pwHas(s, k);
        return `<button type="button" class="pw-sd${has ? ' on' : ''}${k === sel ? ' sel' : ''}" style="--dc:${c ? esc(dcol(c)) : 'var(--border-2)'}" data-action="pwPick" data-i="${i}" data-n="${k}" aria-pressed="${k === sel}">
          <span class="pw-sd-h"><b>Día ${k}</b><span>${pwDate(s, k)}</span></span>
          <span class="pw-sd-n${nm ? '' : ' muted'}">${esc(nm || (has ? 'Sin nombre' : 'Sin configurar'))}</span>
          <span class="pw-sd-k">${t.kcal != null ? `${fmt(t.kcal)} kcal` : '&nbsp;'}${rg.ok && rg.klo != null ? `<span class="pw-sd-r">rango ${fmt(rg.klo)}–${fmt(rg.khi)}</span>` : ''}</span></button>`; }).join('')}</div>`;
    // Editor del día elegido
    const k = sel, d = pwDayOf(s, k), id = pwKey(k), t = stageTargets(a, s, { id }), rp = `${p}.reqs.${id}`, dp = `${p}.pwDia.${k}`, nm = String(d.name || '').trim(), lab = `Día ${k}${nm ? ` (${nm})` : ''}`, c = colOf(nm);
    const box = (f, l, side) => `<div class="field pw-f"><label>${l}</label><div class="mcell">${I(`${rp}.${f}`, { cls: 'input', num: true, live: true, ph: '—', attrs: `aria-label="${esc(l)} · ${esc(lab)}"` })}${side != null ? `<span class="mc-side">${side}</span>` : ''}</div></div>`;
    let req;
    if (gkg) req = box('pk', 'Proteínas (g/kg)', grams(t.p)) + box('ck', 'Carbohidratos (g/kg)', grams(t.c)) + box('gk', 'Grasas (g/kg)', grams(t.g))
      + `<div class="field pw-f pw-sum"><label>Kcal (calculadas)</label><div class="pw-sum-v">${t.kcal != null ? `<b>${fmt(t.kcal)} kcal</b>` : '<span class="muted">—</span>'}</div></div>`;
    else {
      const parts = [['p', 4, 'proteínas'], ['c', 4, 'carbohidratos'], ['g', 9, 'grasas']], got = parts.filter(([f]) => t[f] != null);
      const sum = got.length ? got.reduce((x, [f, q]) => x + t[f] * q, 0) : null, all = got.length === 3, diff = all && t.kcal ? Math.round(sum - t.kcal) : null, off = diff != null && Math.abs(diff) / t.kcal > 0.03;
      const sub = !all ? `Faltan ${parts.filter(([f]) => t[f] == null).map(([, , l]) => l).join(' y ')}` : diff == null ? 'Anota las kcal para comparar' : diff === 0 ? 'Igual a las kcal anotadas' : `${fmt(Math.abs(diff))} kcal ${diff > 0 ? 'más' : 'menos'} que las anotadas`;
      req = box('kcal', 'Kcal', null) + box('p', 'Proteínas (g)', perKg(t.p)) + box('c', 'Carbohidratos (g)', perKg(t.c)) + box('g', 'Grasas (g)', perKg(t.g))
        + `<div class="field pw-f pw-sum"><label>Suma de macros</label><div class="pw-sum-v">${sum != null ? `<b${off ? ' class="warn-text"' : ''}>${fmt(sum)} kcal</b><span class="ms-sub${off ? ' warn-text' : ''}">${sub}</span>` : '<span class="muted">—</span>'}</div></div>`;
    }
    const rg = pwRange(a, s, id), rk = gkg ? ['ckmin', 'ckmax'] : ['cmin', 'cmax'];
    const rIn = (f, ph, l) => I(`${rp}.${f}`, { cls: 'input', num: true, live: true, ph, attrs: `aria-label="${l} · ${esc(lab)}"` });
    const rTxt = rg.ok ? [gkg ? `${fmt(rg.lo)}–${fmt(rg.hi)} g` : peso ? `${fmt(rg.lo / peso, 2)}–${fmt(rg.hi / peso, 2)} g/kg` : '', rg.klo != null ? `≈ ${fmt(rg.klo)}–${fmt(rg.khi)} kcal` : ''].filter(Boolean).join(' · ') : '';
    const rMsg = !rg.any ? '' : !rg.ok ? (gkg && peso == null ? 'Falta el peso de referencia para calcular los gramos.' : 'Anota el mínimo y el máximo.') : rg.out ? `La cantidad de referencia (${fmt(t.c)} g) queda fuera del rango.` : '';
    const rng = `<div class="pw-rng"><div class="field pw-f"><label>Rango de carbohidratos (${gkg ? 'g/kg' : 'g'}) <span class="muted">· opcional</span></label><div class="pw-rng-in">${rIn(rk[0], 'Mín.', 'Carbohidratos mínimos')}<span class="muted">a</span>${rIn(rk[1], 'Máx.', 'Carbohidratos máximos')}</div></div>
      <div class="pw-rng-v">${rTxt ? `<b>${rTxt}</b>` : ''}${rMsg ? `<span class="warn-text">${rMsg}</span>` : ''}<span class="muted">${rg.any ? 'Las kcal del día usan la cantidad de referencia (Carbohidratos); el rango sale en el documento junto a ella.' : 'Para cuando la cantidad depende de cómo se vea el físico (por ejemplo, de pasado a plano).'}</span></div></div>`;
    const txt = (f, l, ph) => F(l, I(`${dp}.${f}`, { ph, attrs: `aria-label="${l} · ${esc(lab)}"` }));
    const names = [...new Set([...PW_NAMES, ...cnt.map((q) => String(pwDayOf(s, q).name || '').trim()).filter(Boolean)])];
    const has = pwHas(s, k), st = !has ? '<span class="pill">Sin configurar</span>' : t.ok ? '<span class="pill ok">Completo</span>' : '<span class="pill warn">Faltan requerimientos</span>';
    const nav = (dir) => { const q = k + dir, on = q >= 1 && q <= n; return `<button type="button" class="btn sm ghost icon" data-action="pwPick" data-i="${i}" data-n="${q}" ${on ? '' : 'disabled'} title="${dir < 0 ? 'Día anterior' : 'Día siguiente'}" aria-label="${dir < 0 ? 'Día anterior' : 'Día siguiente'}">${ic(dir < 0 ? 'chevL' : 'chevR', 15)}</button>`; };
    const editor = `<article class="pw-day mt12" style="--dc:${c ? esc(dcol(c)) : 'var(--border-2)'}" aria-label="${esc(lab)}">
      <div class="pw-head"><span class="pw-dn"><b>Día ${k}</b><span class="muted">${pwDate(s, k)}</span></span>
        <span class="pw-nm"><span class="color-dot" style="background:${c ? esc(dcol(c)) : 'var(--muted)'}"></span>${I(`${dp}.name`, { cls: 'input pw-name', ph: 'Nombre del día (p. ej. Low)', attrs: `list="pw-names-${i}" data-rr aria-label="Nombre del día ${k}"` })}</span>${st}
        <span class="pw-acts">${nav(-1)}${nav(1)}
          <button type="button" class="btn sm" data-action="pwCopy" data-i="${i}" data-n="${k}" ${has ? '' : 'disabled'} title="Copiar todo lo de este día a otros días">${ic('copy', 14)}<span class="pw-al"> Copiar a otros días</span></button>
          <button type="button" class="btn sm ghost icon danger" data-action="pwClear" data-i="${i}" data-n="${k}" ${has ? '' : 'disabled'} title="Vaciar día" aria-label="Vaciar el día ${k}">${ic('trash', 14)}</button></span></div>
      <datalist id="pw-names-${i}">${names.map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>
      <div class="pw-sec"><div class="pw-sec-t">Requerimientos</div><div class="pw-grid pw-req${gkg ? ' is-gkg' : ''}">${req}</div>${rng}</div>
      <div class="pw-sec"><div class="pw-sec-t">Hidratación y electrolitos</div><div class="pw-grid pw-hid">${txt('liq', 'Líquido (L)', 'Litros al día')}${txt('na', 'Sodio (mg)', 'mg al día')}${txt('k', 'Potasio (mg)', 'mg al día')}</div></div>
      <div class="pw-grid pw-txt">${F('Entrenamiento', TA(`${dp}.entreno`, { rows: 2, ph: 'Qué entrena ese día (o descanso)', attrs: `aria-label="Entrenamiento · ${esc(lab)}"` }))}${txt('pasos', 'Pasos', 'Pasos al día')}${F('Comentarios', TA(`${dp}.coment`, { rows: 2, ph: 'Indicaciones para el atleta', attrs: `aria-label="Comentarios · ${esc(lab)}"` }))}</div>
    </article>`;
    return `<div class="stage-objs stage-reqs stage-pw mt16">${head}${legacy}${oldBox}
      <div class="req-mode mt8"><span class="small muted">Macros en</span>${mode}<span class="small">${pesoTxt}</span></div>
      ${tiles}${editor}${foot}${pwQABlock(a, s, i)}</div>`;
  }
  // Rango de pérdida semanal de una etapa de pérdida, y sus cambios de rango desde una semana de la etapa.
  function stageRangeBlock(a, s, i) {
    const p = `tracking.config.stages.${i}`, n = stageDated(s) ? Math.ceil((daysBetween(s.inicio, s.fin) + 1) / 7) : null;
    const pers = (path, r) => (r.rango === 'pers' ? `<span class="range-pers">${suffix(I(`${path}.rmin`, { num: true, live: true, ph: 'Mín.', attrs: 'aria-label="Pérdida semanal mínima"' }), '%')}<span class="muted">a</span>${suffix(I(`${path}.rmax`, { num: true, live: true, ph: 'Máx.', attrs: 'aria-label="Pérdida semanal máxima"' }), '%')}</span>` : '');
    const g = num(s.grasaInicial), sug = g == null ? '' : g > 12 ? ` Con ${fmt(g, 1)} % de grasa inicial, la referencia es moderado.` : g <= 10 ? ` Con ${fmt(g, 1)} % de grasa inicial, la referencia es conservador.` : ` Con ${fmt(g, 1)} % de grasa inicial, elige según el atleta.`;
    const tr = Array.isArray(s.tramos) ? s.tramos : [];
    return `<div class="stage-objs stage-range mt16">
      <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div class="label" style="margin:0">Rango de pérdida semanal <span class="muted">· % del peso corporal</span></div>
        <button class="btn sm" data-action="addTramo" data-i="${i}" ${n && n < 2 ? 'disabled' : ''}>${ic('plus', 14)} Cambiar el rango desde una semana</button></div>
      <div class="range-rows mt8">
        <div class="range-row"><span class="range-when">${tr.length ? 'Desde la semana 1' : 'Toda la etapa'}</span>${SEL(`${p}.rango`, RANGO_OPTS, { attrs: `aria-label="Rango de pérdida de la etapa ${i + 1}"` })}${pers(p, s)}</div>
        ${tr.map((t, j) => `<div class="range-row"><span class="range-when">Desde la semana ${I(`${p}.tramos.${j}.desde`, { num: true, live: true, cls: 'input range-wk', attrs: `aria-label="Semana desde la que rige el cambio ${j + 1}"` })}</span>${SEL(`${p}.tramos.${j}.rango`, RANGO_OPTS, { attrs: `aria-label="Rango del cambio ${j + 1}"` })}${pers(`${p}.tramos.${j}`, t)}
          <button class="btn sm ghost icon danger" data-action="delTramo" data-i="${i}" data-j="${j}" title="Quitar este cambio de rango" aria-label="Quitar el cambio de rango ${j + 1}">${ic('trash', 14)}</button></div>`).join('')}
      </div>
      <div class="hint mt8">Bajo el rango: lento (no necesariamente malo) · dentro: adecuado · sobre el rango: rápido. Moderado 0,5 – 1 % y conservador 0,3 – 0,5 % de pérdida por semana; referencia: sobre 12–13 % de grasa, moderado; 10 % o menos, conservador.${sug}${n ? ` La etapa tiene ${n} ${n === 1 ? 'semana' : 'semanas'}; un cambio de rango rige desde esa semana hasta el final o hasta el siguiente cambio.` : ''}</div>
    </div>`;
  }
  // Ritmo de ganancia de una etapa de ganancia de masa muscular: por nivel de entrenamiento (al mes), personalizado o % semanal fijo.
  function stageGainBlock(s, i) {
    const p = `tracking.config.stages.${i}`, lv = s.nivel || '';
    const pers = lv === 'pers' ? `<span class="range-pers">${suffix(I(`${p}.gmin`, { num: true, live: true, ph: 'Mín.', attrs: 'aria-label="Aumento mínimo al mes"' }), '%')}<span class="muted">a</span>${suffix(I(`${p}.gmax`, { num: true, live: true, ph: 'Máx.', attrs: 'aria-label="Aumento máximo al mes"' }), '%')}<span class="muted small">al mes</span></span>` : '';
    const sem = lv === 'sem' ? `<span class="range-pers">${suffix(I(`${p}.objetivo`, { num: true, live: true, ph: 'Ej.: 0,25', attrs: 'aria-label="Aumento semanal buscado"' }), '% / sem')}</span>` : '';
    return `<div class="stage-objs stage-range mt16">
      <div class="label" style="margin:0">Ritmo de ganancia <span class="muted">· % del peso corporal al mes, según el nivel de entrenamiento</span></div>
      <div class="range-rows mt8"><div class="range-row"><span class="range-when">Toda la etapa</span>${SEL(`${p}.nivel`, NIVEL_OPTS, { attrs: `aria-label="Ritmo de ganancia de la etapa ${i + 1}"` })}${pers}${sem}</div></div>
      <div class="hint mt8">${lv === 'sem' ? 'Con % semanal fijo, cada semana se compara con ese % (± la tolerancia), como antes. Se recomienda elegir el nivel: en una ganancia el cambio de una semana es más chico que la variación normal del peso.'
        : 'Principiante: sube carga o repeticiones de una semana a otra (1–2 % al mes). Intermedio: progresa de un mes a otro en las cargas altas (0,5–1,5 % al mes). Avanzado: progresa muy lento, cerca de su potencial (hasta 0,5 % al mes). Si el atleta no tiene buenos hábitos de alimentación, el ritmo intermedio suele ser más práctico.'}
        ${lv === 'sem' ? '' : 'El ritmo se mide con 4 semanas de distancia: cada semana frente a la de 4 semanas antes (antes de eso, como referencia).'} La semana 1 es de ajuste (agua, glucógeno y volumen de comida) y no se evalúa.</div>
    </div>`;
  }
  // Meta de la recuperación post competencia: aumento total en la etapa, desde el peso con que terminó la preparación.
  function stageRecBlock(s, i) {
    const p = `tracking.config.stages.${i}`, n = stageDated(s) ? Math.ceil((daysBetween(s.inicio, s.fin) + 1) / 7) : null, r = recRange(s);
    return `<div class="stage-objs stage-range mt16">
      <div class="label" style="margin:0">Aumento total buscado <span class="muted">· % del peso con que terminó la preparación</span></div>
      <div class="range-rows mt8"><div class="range-row"><span class="range-when">En toda la etapa</span><span class="range-pers">${suffix(I(`${p}.recMin`, { num: true, live: true, ph: '5', attrs: 'aria-label="Aumento total mínimo"' }), '%')}<span class="muted">a</span>${suffix(I(`${p}.recMax`, { num: true, live: true, ph: '10', attrs: 'aria-label="Aumento total máximo"' }), '%')}</span></div></div>
      <div class="hint mt8">Al terminar la temporada: salir del déficit de inmediato y subir de forma controlada un 5–10 % del peso de tarima en 4–8 semanas, para recuperar hormonas, apetito y energía; después, una etapa de ganancia a ritmo de temporada baja. Anota en «Peso inicial» el peso con que terminó la preparación. Cada semana se compara el aumento acumulado: lento si va bajo el ritmo mínimo para llegar a la meta, «sobre la meta» si ya pasó el máximo.${!r ? ' <b>El máximo no puede ser menor que el mínimo.</b>' : ''}${n && (n < 4 || n > 8) ? ` Esta etapa dura ${n} ${n === 1 ? 'semana' : 'semanas'} (referencia: 4–8).` : ''}</div>
    </div>`;
  }
  // Lista de objetivos de una etapa (se pueden agregar y quitar). Salen en el documento que se descarga.
  // Objetivos escritos de una etapa (sin los que están en blanco).
  const stageObjs = (s) => ((s && Array.isArray(s.objetivos)) ? s.objetivos : []).map((x) => String(x || '')).filter((x) => x.trim());
  function stageObjetivos(s, i) {
    if (!Array.isArray(s.objetivos)) s.objetivos = [''];
    const n = s.objetivos.length, filled = s.objetivos.filter((x) => String(x || '').trim()).length;
    const prev = i > 0 ? stagesOf(A())[i - 1] : null, pn = stageObjs(prev).length;
    const copyBtn = prev ? `<button class="btn sm" data-action="copyPrevObjs" data-i="${i}" ${pn ? '' : 'disabled'} title="${pn ? `Copia ${pn === 1 ? 'el objetivo' : `los ${pn} objetivos`} de E${i}${prev.tipo ? ` «${esc(prev.tipo)}»` : ''} en esta etapa` : `E${i} aún no tiene objetivos escritos`}">${ic('copy', 14)} Copiar de la etapa anterior (E${i})</button>` : '';
    return `<div class="stage-objs mt16">
      <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div class="label" style="margin:0">Objetivos de la etapa <span class="muted">· ${filled} ${filled === 1 ? 'definido' : 'definidos'}</span></div>
        <div class="row req-btns">${copyBtn}<button class="btn sm" data-action="addObjetivo" data-i="${i}">${ic('plus', 14)} Agregar objetivo</button></div></div>
      ${n ? `<ol class="pf-list mt8">${s.objetivos.map((_, j) => `<li class="pf-item"><span class="meal-idx" aria-hidden="true">${j + 1}</span>
        ${TA(`tracking.config.stages.${i}.objetivos.${j}`, { rows: 2, ph: `Objetivo ${j + 1}`, attrs: `aria-label="Objetivo ${j + 1} de la etapa ${i + 1}"` })}
        ${n > 1 ? `<span class="mv-pair mv-col"><button type="button" class="btn sm ghost icon" data-action="moveObjetivo" data-i="${i}" data-j="${j}" data-d="-1" ${j === 0 ? 'disabled' : ''} title="Subir" aria-label="Subir el objetivo ${j + 1}">${ic('arrowUp', 14)}</button><button type="button" class="btn sm ghost icon" data-action="moveObjetivo" data-i="${i}" data-j="${j}" data-d="1" ${j === n - 1 ? 'disabled' : ''} title="Bajar" aria-label="Bajar el objetivo ${j + 1}">${ic('arrowDown', 14)}</button></span>` : ''}
        <button class="btn sm ghost icon danger" data-action="delObjetivo" data-i="${i}" data-j="${j}" title="Eliminar objetivo" aria-label="Eliminar objetivo ${j + 1}">${ic('trash', 14)}</button></li>`).join('')}</ol>`
        : '<div class="muted small mt8">Sin objetivos. Pulsa «Agregar objetivo».</div>'}
    </div>`;
  }
  function stageCard(a, s, i) {
    const p = `tracking.config.stages.${i}`, full = stageFull(s);
    const opts = [['', 'Sin determinar'], ...(s.tipo && !ETAPAS.includes(s.tipo) ? [s.tipo] : []), ...ETAPAS];
    const col = collapsed.has(s.id), stt = stageState(s), cur = currentStage(a), isCur = !!cur && cur.s === s;
    const pill = !s.tipo ? '<span class="pill">No se usa</span>'
      : stt === 'now' ? '<span class="pill ok">En curso</span>' : stt === 'next' ? `<span class="pill${isCur ? ' gold' : ''}">Próxima</span>` : stt === 'done' ? '<span class="pill">Terminada</span>' : '<span class="pill warn">Sin fechas</span>';
    const nObj = (s.objetivos || []).filter((x) => String(x || '').trim()).length;
    const brief = !s.tipo ? '' : [stageObjTxt(s), `${nObj} ${nObj === 1 ? 'objetivo' : 'objetivos'}`, isPeak(s) ? (() => { const c = Array.from({ length: Math.min(pwLen(s), PW_MAX) }, (_, k) => k + 1).filter((k) => pwHas(s, k)).length; return `${c} ${c === 1 ? 'día configurado' : 'días configurados'}`; })() : stageHasReqs(a, s) ? 'con requerimientos' : 'sin requerimientos'].filter(Boolean).join(' · ');
    const date = (k, label) => `<div class="field"><label for="st-${s.id}-${k}">${label}</label>${D(`${p}.${k}`, `st-${s.id}-${k}`)}</div>`;
    const sub = !s.tipo ? 'Elige un objetivo para usar esta etapa' : stageDated(s) ? `${fmtDate(s.inicio)} – ${fmtDate(s.fin)} · ${stageDur(s)}` : 'Sin fechas: aún no se refleja en el registro';
    let fields = '';
    if (!s.tipo) fields = '<div class="callout small mt16"><b>Etapa sin determinar.</b> No se usa en ninguna parte del proceso (calendario, registro, seguimiento, requerimientos ni documento), aunque tenga fechas. Elige un objetivo cuando quieras activarla.</div>';
    else {
      const ar = stageRefPeso(a, s, true), auto = ar.v, autoTxt = ar.src;
      const nE = (s.diasEntreno || []).length, nP = (s.diasPeso || []).length;
      fields = `
        <div class="grid ${stageKind(s) === 'loss' || stageKind(s) === 'rec' || MUSCLE_GAIN.includes(s.tipo) ? 'g3' : 'g4'} mt16">
          ${F('Peso inicial', suffix(I(`${p}.pesoInicial`, { num: true, live: true, ph: auto != null ? fmt(auto, 1) : '—' }), 'kg'), auto != null ? `Vacío: se usa el ${autoTxt}.` : 'Se usa para la trayectoria objetivo.')}
          ${F('% de grasa inicial', suffix(I(`${p}.grasaInicial`, { num: true, ph: 'Si corresponde' }), '%'), 'Opcional.')}
          ${F('Meta de pasos diarios', I(`${p}.pasos`, { num: true, ph: 'Ej.: 10000' }), 'Se muestra en el panel de la semana.')}
          ${stageKind(s) === 'loss' || stageKind(s) === 'rec' || MUSCLE_GAIN.includes(s.tipo) ? '' : (() => { const of = stageObjField(s); return F(of.label, suffix(I(`${p}.objetivo`, { num: true, live: true, ph: of.ph }), '% / sem'), of.hint); })()}
        </div>
        ${stageKind(s) === 'loss' ? stageRangeBlock(a, s, i) : MUSCLE_GAIN.includes(s.tipo) ? stageGainBlock(s, i) : stageKind(s) === 'rec' ? stageRecBlock(s, i) : ''}
        <div class="grid g2 mt16">
          <div class="field"><label>Días de entrenamiento</label>${dayPicker(i, 'diasEntreno', s)}<div class="hint">${nE ? `${nE} ${nE === 1 ? 'día' : 'días'} por semana.` : 'Toca los días que entrena.'} Se marcan en el registro diario.</div></div>
          <div class="field"><label>Días de reporte de peso</label>${dayPicker(i, 'diasPeso', s)}<div class="hint">${nP ? `${nP} ${nP === 1 ? 'pesaje' : 'pesajes'} por semana.` : 'Toca los días de pesaje.'}${nP && nP < 3 ? ' Mínimo recomendado: 3.' : ''}${nP && nP <= 3 && !(s.diasPeso || []).some((d) => d >= 5) ? ' <span class="wk-hint">Si se pesa solo 3 días, incluye uno de fin de semana: ahí los hábitos suelen cambiar.</span>' : ''} Se marcan en el registro diario.</div></div>
        </div>
        ${stageChartBlock(a, s, i)}`;
    }
    return `<section class="card mt16 stage-card${col ? ' is-col' : ''}${s.tipo ? '' : ' is-off'}" id="stage-${s.id}">
      <div class="card-head stage-head" data-action="toggleStage" data-id="${s.id}">
        <button type="button" class="wk-fold" aria-expanded="${!col}" aria-controls="stage-body-${s.id}" title="${col ? 'Mostrar' : 'Contraer'} la etapa" aria-label="${col ? 'Mostrar' : 'Contraer'} la etapa ${i + 1}">${ic(col ? 'chevR' : 'arrowDown', 14)}</button>
        <span class="sec-num" title="Etapa ${i + 1}">E${i + 1}</span><h3>${esc(s.tipo || 'Sin determinar')}</h3>${pill}<span class="sub">${sub}${col && brief ? ` · ${brief}` : ''}</span><span class="spacer"></span>
        <button class="btn xs ghost danger" data-action="delStage" data-i="${i}" title="Eliminar etapa" aria-label="Eliminar etapa ${i + 1}">${ic('trash', 13)}</button></div>
      ${col ? '' : `<div class="card-body" id="stage-body-${s.id}">
        <div class="grid g3">${F('Objetivo', SEL(`${p}.tipo`, opts))}${date('inicio', 'Fecha inicial')}${date('fin', 'Fecha final')}</div>
        ${s.tipo ? stageObjetivos(s, i) : ''}
        ${s.tipo ? (isPeak(s) ? stagePeakBlock(a, s, i) : stageReqs(a, s, i)) : ''}
        ${fields}
      </div>`}</section>`;
  }
  // Configuración del proceso: va al inicio de Plan › Planificación.
  function processConfig(a) {
    const st = stagesOf(a), al = stageAlerts(a), dated = st.filter(stageDated), nW = timeline(a).filter((w) => w.s).length;
    const d0 = dated.length ? dated.map((x) => x.inicio).sort()[0] : null, d1 = dated.length ? dated.map((x) => x.fin).sort().pop() : null;
    return `<div class="pf-block" id="config-proceso">
      <div class="pf-block-head row" style="justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap"><div><h2>Configuración del proceso</h2><p class="muted small">Etapas del atleta con sus fechas, metas, objetivos y gráficos. Lo que definas aquí manda en el resto de la app.</p></div>
        ${st.length ? (st.every((x) => collapsed.has(x.id))
          ? `<button class="btn sm ghost" data-action="expandStages">${ic('arrowDown', 14)} Mostrar todas</button>`
          : `<button class="btn sm ghost" data-action="collapseStages">${ic('arrowUp', 14)} Contraer todas</button>`) : ''}</div>
    ${al.length ? `<div class="callout alert-callout" role="alert"><b>Revisa las fechas de las etapas</b><ul class="alert-list">${al.map((x) => `<li>${x}</li>`).join('')}</ul>
      <div class="row mt8" style="gap:8px;flex-wrap:wrap">${mismatchWeeks(a).length ? '<button class="btn sm" data-action="applyStageDates">Usar las fechas de las etapas en todas las semanas</button>' : ''}${manualBuscadoWeeks(a).length ? '<button class="btn sm" data-action="resetAllBuscado">Usar el objetivo de las etapas en todas las semanas</button>' : ''}</div></div>` : ''}
    <section class="card${al.length ? ' mt16' : ''}"><div class="card-head">${chIc('cal')}<h3>Calendario del seguimiento</h3><span class="sub">${dated.length ? 'Se arma con las fechas de las etapas' : 'Define las fechas de una etapa para armarlo'}</span></div>
      <div class="card-body grid g3">
        ${F('Primer día', `<input class="input" value="${d0 ? fmtDate(d0) : '—'}" disabled>`, d0 ? `Inicio de la primera etapa. Antes va su semana previa (desde el ${fmtDate(addDays(d0, -7))}), base para comparar la semana 1.` : 'Inicio de la primera etapa.')}
        ${F('Último día', `<input class="input" value="${d1 ? fmtDate(d1) : '—'}" disabled>`, dated.length ? `${nW} ${nW === 1 ? 'semana' : 'semanas'} de etapa. Cada etapa cuenta sus semanas desde su fecha inicial.` : '')}
        ${F('Tolerancia (± puntos porcentuales)', suffix(I('tracking.config.tol', { num: true }), 'pp'), 'Para las etapas que no son de pérdida (mantenimiento, ganancia…): margen para considerar que una semana va «en ritmo». Las de pérdida usan su rango.')}
      </div></section>
    ${st.map((s, i) => stageCard(a, s, i)).join('')}
    <div class="row mt16"><button class="btn primary" data-action="addStage">${ic('plus', 15)} Agregar siguiente etapa</button></div>
    <div class="callout mt16 small"><b>Qué manda cada dato de la etapa.</b>
      <ul class="alert-list">
        <li><b>Fechas:</b> arman las semanas del registro diario y del seguimiento semanal. Cada etapa cuenta sus semanas desde su fecha inicial (la semana 1 empieza ese día) y se compara con los 7 días anteriores.</li>
        <li><b>Requerimientos de la etapa:</b> las metas de calorías y macros del menú diario, la distribución y el documento son las de la etapa que eliges en el Menú diario (por defecto, la vigente); el plan del cliente usa la vigente; los de cada etapa, los macros de sus semanas en el seguimiento semanal. Se anotan a mano o se traen de la calculadora (Plan › Requerimientos), que no se aplica sola.</li>
        <li><b>Rango de pérdida (pérdida de grasa, mini cut y preparación):</b> moderado 0,5 – 1 %, conservador 0,3 – 0,5 % o personalizado, y puede cambiar desde una semana de la etapa. Bajo el rango la semana es lenta, dentro es adecuada y sobre el rango es rápida.</li>
        <li><b>Ritmo de ganancia (ganancia de masa muscular):</b> según el nivel de entrenamiento: principiante 1–2 %, intermedio 0,5–1,5 % y avanzado hasta 0,5 % del peso al mes, o personalizado. Se mide cada semana frente a la de 4 semanas antes; antes de eso, como referencia.</li>
        <li><b>Recuperación post competencia:</b> aumento total buscado en la etapa (por defecto 5–10 % del peso con que terminó la preparación, en 4–8 semanas); se evalúa con el aumento acumulado.</li>
        <li><b>Semana de ajuste:</b> la semana 1 de una pérdida o de una ganancia no se evalúa, porque el peso cambia por agua, glucógeno y volumen de comida. Si el peso no se movió hacia donde debía, se sugiere el ajuste inicial (factor de actividad ± 0,2 o kcal ± 10 %). Si la etapa sigue a otra del mismo sentido, no hay semana de ajuste.</li>
        <li><b>Objetivo semanal (% del peso), en las demás etapas:</b> de aumento en reverse diet (y en la ganancia con «% semanal fijo»); con signo en mantenimiento y las demás (0 = mantener), con la tolerancia de arriba.</li>
        <li><b>Días de entrenamiento:</b> definen el tipo de día (entrenamiento o descanso) del calendario de alimentación y las comidas de «Hambre» del registro diario.</li>
        <li><b>Días de reporte de peso y meta de pasos:</b> son las metas que muestran el panel y el registro diario.</li>
        <li><b>Peso inicial:</b> punto de partida de la trayectoria objetivo y del seguimiento.</li>
        <li><b>Objetivos escritos:</b> salen en el documento que se descarga.</li>
      </ul>
      Una etapa «Sin determinar» o sin fechas no se usa. El número que manda en el seguimiento es el % de cambio de la media de 7 días (el promedio de los últimos 7 días frente a los 7 anteriores), con al menos 3 pesajes en cada bloque: bajar más rápido que el rango no es mejor, en una etapa de definición se paga con músculo. Para decidir un ajuste, mira además la tendencia de 14 días del panel (2 semanas de datos, no una sola).</div></div>`;
  }


  // ---------------- Acceso del cliente (lado del coach) ----------------
  const fmtDT = (s) => { if (!s) return '—'; const d = new Date(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function randomToken(n = 24) {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', b = new Uint8Array(n);
    crypto.getRandomValues(b); return Array.from(b, (x) => abc[x % abc.length]).join('');
  }
  const clientLink = (a) => (a.portal.token ? `${MODE === 'sync' ? SHARE_URL : location.origin + location.pathname}#c${a.portal.token}` : '');
  function resolveName(u) {
    if (!cuser || T.names[u] !== undefined) return;
    T.names[u] = '';
    cuser.profiles([u]).then((ps) => { T.names[u] = (ps[u] && ps[u].name) || ''; scheduleRender(); }).catch(() => {});
  }

  function segAccess(a) {
    const p = a.portal, u = linkedUid(a), link = clientLink(a), sync = MODE === 'sync';
    if (u) resolveName(u);
    const who = u ? (T.names[u] || 'Tu cliente') : '';
    const st = !p.token ? { k: 'none', t: 'Sin enlace', d: 'Genera un enlace personal para invitar a tu cliente a su portal.' }
      : !u ? { k: 'warn', t: 'Esperando al cliente', d: 'El enlace está listo. Cuando tu cliente lo abra con su cuenta de claude.ai, quedará conectado automáticamente.' }
        : { k: 'ok', t: 'Conectado', d: `${esc(who)} anota y revisa su seguimiento. Ambos ven los cambios en tiempo real.` };
    const upToDate = u && planOf(planSnapshot(a)) === p.planHash;
    const step = (n, title, body) => `<section class="card"><div class="card-head"><span class="sec-num">${n}</span><h3>${title}</h3></div><div class="card-body">${body}</div></section>`;
    return `
    ${sync ? '' : `<div class="callout info" style="margin-bottom:16px">El acceso del cliente funciona en la versión publicada de PrepCoach (Artifact), donde los datos se sincronizan. Aquí puedes revisar cómo se verá con la <b>vista previa</b>.</div>`}
    <section class="card status-hero" style="grid-template-columns: 1.4fr 1fr 1fr">
      <div><div class="label">Estado del acceso</div><div class="status-big ${st.k === 'none' ? 'none' : st.k}">${st.t}</div><div class="muted small mt8">${st.d}</div></div>
      <div><div class="label">Cliente</div><div style="font-size:18px;font-weight:650;margin-top:4px">${u ? esc(who) : '—'}</div><div class="small muted">${u ? 'Conectado el ' + fmtDT(p.linkedAt) : 'Sin cuenta vinculada'}</div></div>
      <div><div class="label">Plan publicado</div><div style="margin-top:6px">${u ? (upToDate ? `<span class="pill ok">Al día · ${fmtDT(p.planAt)}</span>` : `<span class="pill warn">Cambios sin publicar</span>`) : '<span class="pill">—</span>'}</div></div>
    </section>
    ${T.conflicts[a.id] ? `<div class="callout warn mt16"><b>Otra cuenta intentó usar este enlace.</b> ${u ? 'No puede ver ni anotar nada: el portal sigue vinculado solo a tu cliente. Revisa en «Compartir» quién tiene acceso y quita a quien no reconozcas.' : 'Si no fue tu cliente, genera un enlace nuevo: el actual dejará de funcionar.'}</div>` : ''}
    <div class="grid g2 mt16" style="align-items:start">
      ${step('01', 'Enlace personal', p.token ? `
        <div class="hint" style="margin-bottom:8px">Envíaselo a tu cliente por WhatsApp o email. Es único para ${esc(a.q.nombre || 'este atleta')}.</div>
        <div class="row" style="flex-wrap:nowrap"><input class="input" id="client-link" readonly value="${esc(link)}" style="font-size:12.5px"><button class="btn primary sm" data-action="copyLink">${ic('copy', 14)} Copiar</button></div>
        ${!u ? `<button class="btn sm ghost mt12" data-action="regenLink">Generar un enlace nuevo</button>` : ''}`
        : `<p class="muted" style="margin:0 0 12px">Aún no hay enlace para ${esc(a.q.nombre || 'este atleta')}.</p><button class="btn primary" data-action="genLink">${ic('send', 15)} Generar enlace</button>`)}
      ${step('02', 'Dale permiso en «Compartir»', `
        <ol class="steps">
          <li>Abre el menú <b>Compartir</b> de este Artifact (arriba, en claude.ai).</li>
          <li>Invita el <b>email de tu cliente</b> con el rol <b>Editor</b>. Es el único rol que le permite anotar datos.</li>
          <li>No actives el enlace público: con él, las personas de fuera pierden el permiso de escritura.</li>
          <li>Tu cliente debe iniciar sesión en claude.ai (una cuenta gratuita sirve) y abrir el enlace del paso 1.</li>
        </ol>`)}
      ${step('03', 'Plan de alimentación', `
        <p class="muted" style="margin:0 0 12px">Tu cliente ve el plan que publiques, en solo lectura. Así puedes ajustarlo con calma y publicarlo cuando esté listo.</p>
        <div class="row">
          <button class="btn primary sm" data-action="publishPlanNow" ${u && sync ? '' : 'disabled'}>${ic('up', 14)} ${upToDate ? 'Volver a publicar' : 'Publicar plan'}</button>
          <button class="btn sm" data-action="previewClient">${ic('user', 14)} Vista previa como cliente</button>
        </div>
        ${!u ? '<div class="hint mt8">Podrás publicar cuando tu cliente esté conectado. Al conectarse se publica automáticamente.</div>' : ''}`)}
      ${step('04', 'Qué ve y qué puede hacer', `
        <ul class="steps">
          <li><b>Su seguimiento:</b> panel, registro diario de peso, seguimiento semanal e instrucciones. Anota peso, pasos, pliegues, perímetros, escalas, fotos y comentarios; tú ves todo al instante y también puedes anotar.</li>
          <li><b>Su plan:</b> comidas, opciones, cantidades, imágenes y notas, sin poder editarlo. Puede descargar su minuta.</li>
          <li><b>No ve:</b> requerimientos, cuestionario, distribución, configuración, la base de alimentos ni a tus otros atletas.</li>
        </ul>`)}
    </div>
    ${u ? `<section class="card mt16"><div class="card-body row" style="justify-content:space-between">
      <div><b>Quitar el acceso</b><div class="small muted">El seguimiento queda guardado en tu app. Quita también al cliente del menú Compartir.</div></div>
      <button class="btn danger" data-action="revokeAccess">${ic('x', 14)} Quitar acceso</button></div></section>` : ''}
    <div class="callout small mt16"><b>Privacidad.</b> Cada cliente solo puede leer y escribir su propio portal; tus atletas, requerimientos y base de alimentos quedan reservados para ti. Ten en cuenta que el rol Editor de claude.ai también permite publicar versiones de un Artifact: invita solo a clientes de confianza y, si alguien deja de trabajar contigo, quítale el acceso aquí y en Compartir.</div>`;
  }

  // ---------------- Portal del cliente ----------------
  function viewClientStatus() {
    const msg = {
      loading: ['Cargando tu portal…', 'Conectando con tu coach.'],
      nolink: ['Esta app es privada', 'Para entrar a tu portal, abre el enlace personal que te envió tu coach.'],
      noid: ['No pudimos identificar tu cuenta', 'Inicia sesión en claude.ai y vuelve a abrir tu enlace. Si ya iniciaste sesión, pide a tu coach que te invite por email como Editor.'],
      denied: ['Aún no tienes permiso para anotar', 'Pide a tu coach que te invite por email con el rol Editor desde «Compartir» y vuelve a abrir tu enlace.'],
      pending: ['Tu solicitud llegó a tu coach', 'Tu portal se activará en cuanto tu coach abra PrepCoach. Esta página se actualizará sola. Si tarda, pídele un enlace nuevo.'],
    }[CL.state] || ['Cargando…', ''];
    return `<div class="card empty"><div class="e-ic">${ic(CL.state === 'pending' ? 'clock' : 'user', 30)}</div><h2>${msg[0]}</h2><p>${msg[1]}</p></div>`;
  }

  function viewClient() {
    if (CLIENT && CL.state !== 'ready') return viewClientStatus();
    // 'cliente/pg': espacio reservado del portal para clientes de Población general (en blanco por ahora; no aparece en el menú de los atletas).
    const a = A(), tab = route()[1] === 'seg' ? 'seg' : route()[1] === 'pg' ? 'pg' : 'plan';
    const segTab = (CLIENT_SEG_TABS.find(([k]) => k === a.ui.trackTab) || CLIENT_SEG_TABS[0]);
    return `<div class="plan-layout ${sbCollapsed ? 'sb-collapsed' : ''}">
      ${clientSidebar(tab, segTab[0])}
      <div class="plan-main" id="plan-main">
        ${T.preview ? `<div class="callout info row" style="justify-content:space-between;margin-bottom:16px"><span><b>Vista previa</b> del portal de ${esc(a.q.nombre || 'tu cliente')}. Muestra el plan actual, que puede tener cambios sin publicar.</span><button class="btn sm" data-action="exitPreview">Salir de la vista previa</button></div>` : ''}
        <div class="page-head"><div class="plan-head">
          <button class="btn sm sb-toggle" data-action="openDrawer" aria-controls="plan-sidebar" aria-expanded="false">${ic('sidebar', 15)}<span>Secciones</span></button>
          <div><div class="eyebrow">Portal de ${esc(a.q.nombre || 'atleta')}</div><div class="page-title">${tab === 'seg' ? `Mi seguimiento <span class="title-sub">· ${segTab[1]}</span>` : tab === 'pg' ? 'Población general' : 'Mi plan de alimentación'}</div></div>
        </div></div>
        ${tab === 'seg' ? ({ panel: segPanel, diario: segDaily, semanal: segWeekly, guia: segGuide })[segTab[0]](a) : tab === 'pg' ? '<div class="pg-blank" aria-label="Espacio en blanco"></div>' : viewClientPlan(a)}
      </div>
    </div>`;
  }

  function clientSidebar(tab, segTab) {
    const a = A(), cur = activeDay(a), cw = currentWeek(a);
    const initials = (a.q.nombre || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
    const item = (k, l, icn, sub) => `<a class="sb-item ${k === tab ? 'active' : ''}" href="#/cliente/${k}" ${k === tab ? 'aria-current="page"' : ''} title="${l}"><span class="sb-ic">${ic(icn, 17)}</span><span class="sb-text">${l}</span></a>${k === tab ? sub : ''}`;
    const daysSub = a.dayTypes.length > 1 ? `<div class="sb-sub" role="group" aria-label="Tipos de día">${a.dayTypes.map((d) => `<button class="sb-subitem ${d.id === cur.id ? 'active' : ''}" data-action="clientDay" data-id="${d.id}"><span class="sw" style="background:${dcol(d.color)}"></span><span class="sb-text">${esc(d.name)}</span></button>`).join('')}</div>` : '';
    const segSub = `<div class="sb-sub" role="group" aria-label="Vistas de seguimiento">${CLIENT_SEG_TABS.map(([v, l]) => `<button class="sb-subitem ${v === segTab ? 'active' : ''}" data-action="trackTab" data-v="${v}"><span class="sb-text">${l}</span></button>`).join('')}</div>`;
    return `<aside class="sidebar" id="plan-sidebar" aria-label="Secciones del portal">
      <div class="sb-head">
        <div class="sb-athlete"><span class="avatar sm">${esc(initials)}</span>
          <div class="sb-ath-text"><b>${esc(a.q.nombre || 'Mi portal')}</b><span>${esc(weekEtapa(a, cw))} · ${esc(posTxt(a, cw))}</span></div></div>
        <button class="btn xs ghost icon sb-close" data-action="closeDrawer" aria-label="Cerrar panel">${ic('x', 15)}</button>
      </div>
      <nav class="sb-nav">
        <div class="sb-group"><div class="sb-label">Mi plan</div>${item('plan', 'Plan de alimentación', 'menu', daysSub)}</div>
        <div class="sb-group"><div class="sb-label">Mi seguimiento</div>${item('seg', 'Seguimiento', 'chart', segSub)}</div>
      </nav>
      <button class="sb-collapse" data-action="toggleSidebar" aria-label="${sbCollapsed ? 'Expandir' : 'Contraer'} panel lateral" title="${sbCollapsed ? 'Expandir' : 'Contraer'} panel">${ic(sbCollapsed ? 'chevR' : 'chevL', 16)}<span class="sb-text">Contraer panel</span></button>
    </aside>
    <div class="sb-backdrop" data-action="closeDrawer" aria-hidden="true"></div>`;
  }

  function viewClientPlan(a) {
    if (CLIENT && !CL.plan) return `<div class="card empty"><div class="e-ic">${ic('menu', 30)}</div><h2>Tu plan aún no está publicado</h2><p>Tu coach te avisará cuando esté listo. Mientras tanto puedes anotar tu seguimiento.</p><a class="btn primary" href="#/cliente/seg">Ir a mi seguimiento</a></div>`;
    const dt = activeDay(a), di = a.dayTypes.indexOf(dt), t = dayTargets(a, dt);
    const canDl = CLIENT ? !!cdownloads : true;
    return `
    <div class="daytype-head">
      ${a.dayTypes.length > 1 ? `<div class="seg">${a.dayTypes.map((d) => `<button class="${d.id === dt.id ? 'active' : ''}" data-action="clientDay" data-id="${d.id}"><span class="sw" style="background:${dcol(d.color)}"></span>${esc(d.name)}</button>`).join('')}</div>` : ''}
      <span class="spacer"></span>
      ${CLIENT && CL.planAt ? `<span class="small muted">Actualizado el ${fmtDT(CL.planAt)}</span>` : ''}
      ${canDl ? `<button class="btn sm" data-action="printMenu" ${T.pdfBusy ? 'disabled' : ''} aria-busy="${T.pdfBusy ? 'true' : 'false'}">${ic('down', 14)} ${T.pdfBusy ? 'Generando PDF…' : 'Descargar minuta'}</button>` : ''}
    </div>
    ${t.ok ? targetTiles(t, t.peso) : ''}
    <div class="meals mt16">${dt.meals.map((m, i) => mealCardRO(a, dt, di, m, i, t)).join('') || '<div class="card card-pad muted center">Este día aún no tiene comidas.</div>'}</div>
    ${dt.notes ? `<section class="card mt16"><div class="card-head">${chIc('edit')}<h3>Indicaciones del día</h3></div><div class="card-body prose"><p style="white-space:pre-wrap">${esc(dt.notes)}</p></div></section>` : ''}`;
  }

  function mealCardRO(a, dt, di, m, i, t) {
    const mi = `dayTypes.${di}.meals.${i}`, oi = clamp(m.active || 0, 0, Math.max(0, m.options.length - 1)), o = m.options[oi];
    if (!o) return '';
    const tot = optTotals(o), col = collapsed.has(m.id);
    const rows = o.foods.map((l) => {
      const x = lineCalc(l); if (!x.f) return '';
      return `<tr><td><b>${esc(x.f.name)}</b>${x.f.porcion ? `<div class="small muted">Porción de intercambio: ${esc(x.f.porcion)}</div>` : ''}</td><td>${l.cantidad ? esc(l.cantidad) : '<span class="muted">—</span>'}</td>
        <td class="num">${fmt(num(l.porciones), 2)}</td>
        <td class="m kc">${fmt(x.kcal)}</td><td class="m kp">${fmt(x.p, 1)}</td><td class="m kcarb">${fmt(x.c, 1)}</td><td class="m kg">${fmt(x.g, 1)}</td></tr>`;
    }).join('');
    return `<section class="card meal ${col ? 'collapsed' : ''}">
      <div class="meal-top" data-action="toggleMeal" data-id="${m.id}">
        <button type="button" class="meal-chev" aria-expanded="${!col}" aria-label="${col ? 'Mostrar' : 'Ocultar'} ${esc(m.name)}">${ic('arrowDown', 16)}</button>
        <span class="meal-idx">${pad(i + 1)}</span>
        <div><div class="meal-name">${esc(m.name)}</div><div class="meal-time">${esc(m.time || '')}${m.options.length > 1 ? ` · ${m.options.length} opciones` : ''}</div></div>
        <span class="spacer"></span>
        <div class="meal-target"><div>Aporte: <b class="kc">${fmt(tot.kcal)} kcal</b> · <span class="kp">P ${fmt(tot.p)}</span> · <span class="kcarb">C ${fmt(tot.c)}</span> · <span class="kg">G ${fmt(tot.g)}</span></div></div>
      </div>
      <div class="meal-content" ${col ? 'hidden' : ''}>
        ${m.options.length > 1 ? `<div class="opt-tabs">${m.options.map((x, k) => `<button class="opt-tab ${k === oi ? 'active' : ''}" data-action="viewOpt" data-m="${mi}" data-k="${k}">Opción ${k + 1}</button>`).join('')}<span class="spacer"></span><span class="small muted">Elige la opción que prefieras</span></div>` : ''}
        <div class="meal-body">
          ${isCurOpt(a, m, o) ? `<div class="cur-pill" title="${CUR_NOTE}">${CUR_LABEL}</div>` : ''}
          ${String(m.indic || '').trim() ? `<div class="callout small" style="white-space:pre-wrap"><b>Indicaciones:</b> ${esc(m.indic)}</div>` : ''}
          ${o.image ? `<div class="img-drop img-has"><img src="${imgSrc(o.image)}" alt="${esc(o.title || m.name)}"></div>` : ''}
          ${o.title ? `<div class="opt-title">${esc(o.title)}</div>` : ''}
          ${isSteps(o) ? `<div class="sp-ro">${(optPrint(o).steps || []).map((x) => `<div class="sp-ro-col"><div class="sp-ro-h">${esc(stepHead(x))}</div><ul>${x.srcs.map(([n, q]) => `<li><span>${esc(n)}</span>${q ? `<b>${esc(q)}</b>` : ''}</li>`).join('')}</ul></div>`).join('') || '<div class="muted">Sin alimentos.</div>'}</div>
          <div class="small muted mt8">Elige una opción de cada lista. Aporte de referencia: ${optMacros(o)}.</div>` : `<div class="table-wrap"><table class="t foods-table">
            <thead><tr><th>Alimento</th><th>Cantidad</th><th class="num">Porciones</th><th class="num">Kcal</th><th class="num">P (g)</th><th class="num">C (g)</th><th class="num">G (g)</th></tr></thead>
            <tbody>${rows || '<tr><td colspan="7" class="muted center" style="padding:16px">Sin alimentos.</td></tr>'}</tbody>
            <tfoot><tr><td colspan="3"><b>Aporte total</b></td><td class="m kc">${fmt(tot.kcal)}</td><td class="m kp">${fmt(tot.p, 1)}</td><td class="m kcarb">${fmt(tot.c, 1)}</td><td class="m kg">${fmt(tot.g, 1)}</td></tr></tfoot>
          </table></div>`}
          ${o.notes ? `<div class="callout small" style="white-space:pre-wrap"><b>Notas:</b> ${esc(o.notes)}</div>` : ''}
        </div>
      </div>
    </section>`;
  }

  // ---------------- Base de alimentos ----------------
  function viewFoods() {
    const q = T.foodQ.trim().toLowerCase();
    const L = FOODS(), FP = FOODS_P(), pg = PGX();
    // Población general: base por porciones de intercambio, en grupos (los de PG_GROUPS, en su orden) con filtro por grupo.
    const fg = pg ? T.foodGrp || '' : '', inG = (f) => !fg || (fg === '-' ? !pgGrp(f.grp) : pgCode(f.grp) === fg);
    // Filtro por potasio (manual UDD): solo frutas y verduras; se ofrece con «Todos» o con un grupo de frutas o verduras.
    const isKG = (f) => IX_KG.includes(pgCode(f.grp)), kOn = pg && (!fg || IX_KG.includes(fg)), fk = kOn ? T.foodK || '' : '';
    const inK = (f) => !fk || (isKG(f) && (fk === '-' ? !ixKOf(f) : ixKOf(f) === fk));
    const list = L.map((f, i) => [f, i]).filter(([f]) => (!q || f.name.toLowerCase().includes(q)) && inG(f) && inK(f));
    if (!pg) list.sort((x, y) => x[0].name.localeCompare(y[0].name, 'es'));
    const c = (i, k, n = true) => `<td class="pad0 f-n">${I(`${FP}.${i}.${k}`, { cls: 'cell', num: n })}</td>`;
    // Ficha del alimento nuevo: no entra en la base hasta pulsar «Guardar alimento».
    const d = T.foodDraft, dg = pg && d ? pgGrp(d.grp) : null;
    const ff = (k, label, o = {}) => `<div class="field ff-${k}"><label for="ff-${k}">${label}</label>${I(`#foodDraft.${k}`, { ...o, attrs: `id="ff-${k}" autocomplete="off"` })}</div>`;
    const fs = (k, label, opts) => `<div class="field ff-${k}"><label for="ff-${k}">${label}</label>${SEL(`#foodDraft.${k}`, opts, { attrs: `id="ff-${k}"` })}</div>`;
    const draft = !d ? '' : `<div class="card food-form" role="group" aria-labelledby="ff-title">
        <div class="card-head"><span class="sec-num">${ic('plus', 12)}</span><h3 id="ff-title">Nuevo alimento</h3><span class="sub">Valores por porción de intercambio</span></div>
        <div class="card-body">
          <div class="ff-grid${pg ? ' ff-pg' : ''}">
            ${ff('name', 'Nombre del alimento', { ph: 'Ej.: Pechuga de pollo' })}
            ${pg ? fs('grp', 'Grupo', [['', 'Sin grupo'], ...PG_GROUPS().map((g) => [g.id, `${g.id} · ${g.name}`])]) : ''}
            ${ff('porcion', pg ? 'Medida casera' : 'Porción de intercambio', { ph: 'Ej.: 1 taza' })}
            ${ff('gpp', pg ? 'Porción' : 'g por porción', { num: true, ph: 'Por unidad' })}
            ${pg ? fs('uni', 'Unidad', [['', 'g'], ['ml', 'ml']]) : ''}
            ${ff('kcal', 'Kcal', { num: true, ph: dg ? fmt(dg.kcal) : '0' })}
            ${ff('p', 'Proteína (g)', { num: true, ph: dg ? fmt(dg.p, 1) : '0' })}
            ${pg ? ff('g', 'Lípidos (g)', { num: true, ph: dg ? fmt(dg.g, 1) : '0' }) : ''}
            ${ff('c', 'Carbohidratos (g)', { num: true, ph: dg ? fmt(dg.c, 1) : '0' })}
            ${pg ? '' : ff('g', 'Grasa total (g)', { num: true, ph: dg ? fmt(dg.g, 1) : '0' })}
          </div>
          <div class="ff-foot">
            <span class="hint">${pg ? 'Si dejas las kcal y los macros vacíos, se usan los de 1 porción del grupo. Sin porción se mide por unidad.' : 'Al guardar se agrega a la base en orden alfabético. Sin “g por porción” se mide por unidad.'}</span>
            <span class="spacer"></span>
            <button class="btn sm" data-action="cancelFood">Cancelar</button>
            <button class="btn sm primary" data-action="saveFood">${ic('check', 14)} Guardar alimento</button>
          </div>
        </div>
      </div>`;
    const row = ([f, i]) => `<tr${f.id === T.foodSaved ? ' class="food-new"' : ''}>
      <td class="pad0" style="min-width:260px">${I(`${FP}.${i}.name`, { cls: 'cell' })}</td>
      ${pg ? `<td class="pad0 f-grp">${SEL(`${FP}.${i}.grp`, [['', '—'], ...PG_GROUPS().map((g) => [g.id, g.id])], { cls: 'cell', attrs: `data-fgrp="${FP}.${i}" aria-label="Grupo de ${esc(f.name)}" title="${esc((pgGrp(f.grp) || { name: 'Sin grupo' }).name)}"` })}</td>` : ''}
      <td class="pad0" style="min-width:150px">${I(`${FP}.${i}.porcion`, { cls: 'cell' })}</td>
      ${c(i, 'gpp')}${pg ? `<td class="pad0 f-uni">${SEL(`${FP}.${i}.uni`, [['', 'g'], ['ml', 'ml']], { cls: 'cell', attrs: `aria-label="Unidad de la porción de ${esc(f.name)}"` })}</td>
      <td class="pad0 f-ex">${SEL(`${FP}.${i}.ex`, EX_TAB, { cls: 'cell', attrs: `aria-label="Dónde sale ${esc(f.name)} en la pestaña Intercambio de porciones"` })}</td>
      ${isKG(f) ? `<td class="pad0 f-k">${SEL(`${FP}.${i}.pot`, [['', '—'], ['b', 'Baja'], ['m', 'Moderada'], ['a', 'Alta']], { cls: 'cell', attrs: `aria-label="Potasio por porción de ${esc(f.name)}"` })}</td>` : '<td class="f-k muted center" title="El manual clasifica por potasio solo frutas y verduras">·</td>'}
      <td class="pad0 f-mk"><div class="f-mk2">${SEL(`${FP}.${i}.fib`, [['', '—'], ['f', 'f'], ['ff', 'ff']], { cls: 'cell', attrs: `aria-label="Fibra de ${esc(f.name)}: f = 2 a 3 g por porción, ff = más de 3 g" title="f = 2 a 3 g de fibra por porción · ff = más de 3 g"` })}${SEL(`${FP}.${i}.sod`, [['', '—'], ['1', '$']], { cls: 'cell', num: true, attrs: `aria-label="Sodio de ${esc(f.name)}: $ = alto en sodio" title="$ = alto en sodio (400 mg o más por 100 g)"` })}</div></td>` : ''}${c(i, 'kcal')}${c(i, 'p')}${pg ? `${c(i, 'g')}${c(i, 'c')}` : `${c(i, 'c')}${c(i, 'g')}`}
      <td class="num computed">${fmt((f.p || 0) * 4 + (f.c || 0) * 4 + (f.g || 0) * 9)}</td>
      <td><button class="btn xs ghost icon danger" data-action="delFood" data-id="${f.id}" title="Eliminar">${ic('trash', 13)}</button></td></tr>`;
    const nCol = pg ? 14 : 9;
    // En Población general, una fila de título por grupo con lo que aporta 1 porción; los alimentos, en el orden de la biblioteca.
    const body = !pg ? list.map(row).join('') : [...PG_GROUPS(), null].map((g) => {
      const rs = list.filter(([f]) => (g ? pgCode(f.grp) === g.id : !pgGrp(f.grp))); if (!rs.length) return '';
      return `<tr class="grp-row"><td colspan="${nCol}">${g ? `${gChip(g.id, null, 'xs')} <b>${esc(g.name)}</b> <span class="muted">· 1 porción = ${fmt(g.kcal)} kcal · P ${fmt(g.p, 1)} g · L ${fmt(g.g, 1)} g · C ${fmt(g.c, 1)} g · ${rs.length} ${rs.length === 1 ? 'alimento' : 'alimentos'}</span>` : `<b>Sin grupo</b> <span class="muted">· ${rs.length} ${rs.length === 1 ? 'alimento' : 'alimentos'}</span>`}</td></tr>${rs.map(row).join('')}`;
    }).join('');
    const nG = (id) => L.filter((f) => (id === '-' ? !pgGrp(f.grp) : pgCode(f.grp) === id)).length;
    const chip = (v, label, n) => `<button type="button" class="chip fg-chip ${fg === v ? 'on' : ''}" data-action="foodGrp" data-v="${v}" aria-pressed="${fg === v}">${label} <span class="fg-n">${n}</span></button>`;
    const chips = !pg || !L.length ? '' : `<div class="chips fg-chips" role="group" aria-label="Filtrar por grupo">${chip('', 'Todos', L.length)}${PG_GROUPS().filter((g) => nG(g.id)).map((g) => chip(g.id, gChip(g.id, null, 'xs'), nG(g.id))).join('')}${nG('-') ? chip('-', 'Sin grupo', nG('-')) : ''}</div>`;
    const kL = L.filter((f) => isKG(f) && inG(f)), nK = (k) => kL.filter((f) => (k === '-' ? !ixKOf(f) : ixKOf(f) === k)).length;
    const kChip = (v, label, n) => `<button type="button" class="chip fg-chip ${fk === v ? 'on' : ''}" data-action="foodK" data-v="${v}" aria-pressed="${fk === v}">${label} <span class="fg-n">${n}</span></button>`;
    // Población general: alimentos de la biblioteca que quedaron en otro grupo (p. ej., cambiados sin querer).
    const off = pg ? pgGrpOff() : [];
    const offBox = !off.length ? '' : `<div class="callout warn grp-off" role="status">
        <b>${off.length === 1 ? '1 alimento de la biblioteca está en otro grupo' : `${off.length} alimentos de la biblioteca están en otro grupo`}.</b> Si lo cambiaste sin querer, vuelve a dejarlo en su grupo; si fue a propósito, déjalo así.
        <ul class="go-list">${off.map(({ f, g }) => { const c = pgCode(f.grp);
          return `<li><span class="go-n">«${esc(f.name)}»</span><span class="go-g">ahora en ${c ? gChip(c, null, 'xs') : '<b>Sin grupo</b>'} · en la biblioteca: ${gChip(g.id, null, 'xs')} <span class="muted">${esc(g.name)}</span></span>
            <span class="go-b"><button class="btn xs primary" data-action="foodGrpBack" data-id="${esc(f.id)}">Volver a ${g.id}</button><button class="btn xs ghost" data-action="foodGrpKeep" data-id="${esc(f.id)}">Dejarlo en ${c || 'Sin grupo'}</button></span></li>`; }).join('')}</ul>
      </div>`;
    const kChips = !kOn || !kL.length ? '' : `<div class="chips fg-chips fk-chips" role="group" aria-label="Filtrar frutas y verduras por potasio"><span class="small muted">Potasio (frutas y verduras):</span>${kChip('', 'Todos', kL.length)}${['b', 'm', 'a'].map((k) => kChip(k, `${ixKBars(k)} ${IX_KL[k].replace(' en potasio', '')}`, nK(k))).join('')}${nK('-') ? kChip('-', 'Sin clasificar', nK('-')) : ''}</div>`;
    return `
    <div class="row" style="margin-bottom:14px">
      <div style="flex:1;max-width:420px">${I('#foodQ', { live: true, ph: 'Buscar alimento…' })}</div>
      <span class="muted small">${list.length} de ${L.length} alimentos · valores por porción de intercambio</span><span class="spacer"></span>
      <span class="undo-ctl">${undoCtl()}</span>
      <button class="btn primary sm" data-action="addFood">${ic('plus', 14)} Nuevo alimento</button>
    </div>
    ${offBox}<div class="food-hist-w">${foodHistHtml()}</div>${draft}
    ${pg ? `<div class="callout info small" style="margin-bottom:12px">${L.length ? '<b>Base de alimentos de Población general: biblioteca de porciones de intercambio.</b> Cada alimento lleva su grupo (con el color del material), su porción en g o ml y su medida casera; las kcal y los macros son los de 1 porción de su grupo. «Pestaña» dice si sale en la lista de la pestaña Intercambio de porciones o entre los alimentos S.O.S. El potasio (frutas y verduras), la fibra (f, ff) y el sodio ($) vienen del Manual de Porciones de Intercambio para Chile (UDD 2019) y salen en la pestaña. ' : '<b>La base de alimentos de Población general está vacía.</b> '}Es aparte de la de los atletas: lo que agregues aquí solo se usa en los planes de Población general${L.length ? '' : ', y el buscador del menú no tendrá alimentos para elegir hasta que agregues alguno con «Nuevo alimento»'}.</div>` : ''}
    ${chips}${kChips}
    ${!L.length ? '' : `<div class="table-wrap week-table-wrap"><table class="t food-table${pg ? ' food-pg' : ''}"><thead><tr><th>Alimento</th>${pg ? '<th>Grupo</th><th>Medida casera</th><th class="num">Porción</th><th>Unidad</th><th title="Dónde sale en la pestaña Intercambio de porciones">Pestaña</th><th title="Potasio por porción (manual UDD): frutas baja &lt; 150, moderada 150–300, alta ≥ 300 mg; verduras &lt; 200, 200–350, ≥ 350 mg">Potasio</th><th title="f = 2 a 3 g de fibra por porción · ff = más de 3 g · $ = alto en sodio (400 mg o más por 100 g)">Fibra · sodio</th>' : '<th>Porción de intercambio</th><th class="num">g por porción</th>'}<th class="num">Kcal</th><th class="num">Proteína (g)</th>${pg ? '<th class="num">Lípidos (g)</th><th class="num">Carbohidratos (g)</th>' : '<th class="num">Carbohidratos (g)</th><th class="num">Grasa total (g)</th>'}<th class="num" title="4·P + 4·C + 9·${pg ? 'L' : 'G'}">Kcal calc.</th><th></th></tr></thead>
    <tbody>${body || `<tr><td colspan="${nCol}" class="muted center" style="padding:18px">Ningún alimento coincide con la búsqueda.</td></tr>`}</tbody></table></div>`}
    <div class="hint mt8">${pg ? 'Los alimentos sin porción se miden por unidad (su medida casera). Al cambiar el grupo de un alimento con los valores de su grupo, pasa a los del grupo nuevo. Para cambios de producto, edita aquí y el menú se recalcula.' : 'Los alimentos sin “g por porción” se miden por unidad. Para cambios de producto, edita aquí y el menú se recalcula.'}</div>`;
  }

  // ---------------- Minuta: vista previa y descarga ----------------
  // Pestaña propia bajo «Menú diario»: muestra tal cual lo que saldrá en el archivo o la impresión del tipo de día elegido.
  function viewMinuta() {
    const a = A(), dl = MODE === 'sync', parts = docParts(a), nOn = parts.filter(([k]) => docOn(a, k)).length;
    // Cabecera ordenada en un recuadro: a la izquierda qué se imprime (apartados y etapas), a la derecha cómo se imprime
    // (calorías y macros, «Actual ajustada» y notas), y arriba el resumen y el botón de descarga.
    const partIc = (k) => { if (/^(min|por):/.test(k)) { const dt = a.dayTypes.find((x) => x.id === k.slice(4)); return `<span class="sw" style="background:${dt ? dcol(dt.color) : 'var(--muted)'}"></span>`; }
      return `<span class="mn-chip-ic">${ic({ planif: 'target', cal: 'cal', fibra: 'leaf', compras: 'cart', inter: 'swap', dist: 'clock', seg: 'chart' }[k] || 'list', 13)}</span>`; };
    const chip = (on, input, icon, l) => `<label class="chip mn-chip${on ? '' : ' off'}">${input}<span class="box">${on ? ic('check', 10) : ''}</span>${icon}${l}</label>`;
    const stages = (() => { const all = docStagesAll(a), off = docStageOff(a), nOnSt = all.filter((x) => !off.includes(x.s.id)).length;
      if (!((docOn(a, 'planif') || docOn(a, 'cal')) && all.length > 1)) return '';
      return `<div class="mn-grp"><div class="mn-h"><span>Etapas en la Planificación y el calendario</span><span class="small muted">${nOnSt === all.length ? 'Se imprimen todas' : `Se ${nOnSt === 1 ? 'imprime' : 'imprimen'} ${nOnSt} de ${all.length}`}</span></div>
        <div class="mn-chips" role="group" aria-label="Etapas que se imprimen en la Planificación y el calendario">${all.map((x) => { const on = !off.includes(x.s.id);
          return chip(on, `<input type="checkbox" data-action="docStage" data-id="${esc(x.s.id)}" ${on ? 'checked' : ''}>`, `<span class="mn-chip-n">E${x.n}</span>`, esc(x.s.tipo)); }).join('')}</div></div>`; })();
    const opt = (on, input, title, desc) => `<label class="mn-opt${on ? ' on' : ''}">${input}<span class="box">${on ? ic('check', 10) : ''}</span><span class="mn-opt-t"><b>${title}</b><span class="small muted">${desc}</span></span></label>`;
    return `
    <section class="card mn-panel no-print">
      <div class="card-head">${chIc('down')}<h3>Contenido del documento</h3>
        <span class="sub">${nOn ? `Se imprimen <b>${nOn} de ${parts.length}</b> apartados` : '<span class="warn-text">Marca al menos un apartado para descargar la planificación</span>'}</span><span class="spacer"></span>
        <button class="btn primary" data-action="printPlan" ${(!dl || cdownloads) && !T.pdfBusy && nOn ? '' : 'disabled'} aria-busy="${T.pdfBusy ? 'true' : 'false'}">${ic('down', 15)} ${T.pdfBusy ? 'Generando PDF…' : minutaLabel()}</button>
      </div>
      <div class="card-body mn-panel-body">
        <div class="mn-col">
          <div class="mn-grp"><div class="mn-h"><span>Apartados</span>${nOn < parts.length ? '<button class="btn xs ghost" data-action="docAll" data-v="1">Marcar todos</button>' : '<button class="btn xs ghost" data-action="docAll" data-v="0">Desmarcar todos</button>'}</div>
            <div class="mn-chips" role="group" aria-label="Apartados que se imprimen">${parts.map(([k, l]) => chip(docOn(a, k), `<input type="checkbox" data-action="docPart" data-k="${esc(k)}" ${docOn(a, k) ? 'checked' : ''}>`, partIc(k), esc(l))).join('')}</div>
            <div class="hint">Marca o desmarca cada apartado aquí o en la casilla sobre su hoja, en la vista previa.</div></div>
          ${stages}
        </div>
        <div class="mn-col">
          <div class="mn-grp"><div class="mn-h"><span>Opciones del documento</span></div>
            ${opt(docMac(a), `<input type="checkbox" data-action="docMacros" ${docMac(a) ? 'checked' : ''}>`, 'Calorías y macros en la minuta y la distribución',
              docMac(a) ? `Cada opción y cada día muestran sus kcal y macros.${menuStageNote(a) ? ` ${menuStageNote(a)}` : ''}` : 'El atleta solo ve los alimentos y sus cantidades, sin kcal ni macros.')}
            ${opt(docActual(a), `<input type="checkbox" data-action="docActual" ${docActual(a) ? 'checked' : ''}>`, `Opción 1 como «${CUR_SHORT}»`,
              docActual(a) ? `La 1.ª opción de cada comida sale como «Opción 1 · ${CUR_SHORT}» (${CUR_LABEL.toLowerCase()}) y el encabezado de la minuta explica qué significa. Si una comida no parte de su alimentación actual, desmárcala en su opción 1 del Menú diario.` : 'Ninguna opción sale marcada.')}
            <div class="mn-opt mn-opt-notes${T.docNotes ? ' on' : ''}"><span class="mn-opt-ic">${ic('edit', 14)}</span><span class="mn-opt-t"><b>Notas que se imprimen</b><span class="small muted">${T.docNotes ? 'Toca una nota marcada en la vista previa para editarla, o «+» para agregarla. Se guarda en su lugar (Planificación, Menú diario o Distribución). Las marcas no salen en el PDF.' : 'Objetivos de cada etapa, notas de cada opción y del día en la minuta, e indicaciones, «Cómo organizarte» y «Tip» en la distribución.'}</span></span>
              <button type="button" class="btn sm${T.docNotes ? ' primary' : ''}" data-action="docNotesMode" aria-pressed="${!!T.docNotes}">${ic(T.docNotes ? 'check' : 'edit', 14)} ${T.docNotes ? 'Listo' : 'Editar notas'}</button></div>
          </div>
        </div>
      </div>
    </section>
    <div class="callout small mn-info no-print">Vista previa hoja por hoja, <b>del mismo tamaño que el PDF</b>: cada hoja mide A4 (vertical u horizontal), todas a la misma escala, con la letra, los márgenes y el pie de página del PDF. Lo que no cabe en una hoja sigue en la siguiente y cada hoja lleva su número. ${porDays(a).length ? 'El Plan de alimentación va en hojas horizontales, una por cada tipo de día con porciones. ' : ''}Las minutas van en hojas horizontales, una por tipo de día; solo entran las opciones que tienen alimentos. La primera hoja lleva la portada y el <b>índice</b>, con la hoja de cada apartado; al pie de cada hoja, «Volver al índice» regresa a él.</div>
    <div class="mn-stage"><div class="mn-sheets" id="minuta-preview" role="document" aria-label="Vista previa de la planificación">${planDocBody(a, (v) => imgSrc(v), true)}</div></div>`;
  }

  // =====================================================================
  // Impresión de minuta
  // =====================================================================
  // Colores fijos del documento impreso (PDF, vista previa y HTML para imprimir): neutros y el azul de acento del modo claro.
  // acc: barras y filetes; accInk: texto en azul; fill: títulos de sección y encabezados de tabla; soft: recuadros de notas;
  // line: bordes; th: texto de los encabezados de tabla; cur: fila de la semana actual.
  const DOC = { acc: '#2f6bd8', accInk: '#2456b5', fill: '#f1f1ef', soft: '#f6f6f4', line: '#e1e1dc', th: '#5f5f5f', cur: '#e9f0fc' };
  // Esquema de color de cada minuta según su tipo de día (Entrenamiento durazno, Descanso azul…), para distinguirlas a simple
  // vista. Usa los tonos de la pantalla (dcol): el color guardado (dt.color) no cambia.
  const hexRgb = (h) => { const m = String(h || '').replace('#', '').match(/^([0-9a-f]{6})$/i); const n = m ? parseInt(m[1], 16) : 0xe9a262; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mixHex = (h, to, t) => { const a = hexRgb(h), b = hexRgb(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function dayScheme(dt) {
    const a = A(), list = (a && a.dayTypes) || [dt], idx = Math.max(0, list.indexOf(dt));
    let c = /^#[0-9a-f]{6}$/i.test(dt.color || '') ? dt.color : DAY_COLORS[idx % DAY_COLORS.length];
    if (list.slice(0, idx).some((d) => (d.color || '').toLowerCase() === c.toLowerCase())) c = DAY_COLORS[idx % DAY_COLORS.length];
    c = dcol(c);
    return { c, band: mixHex(c, '#000000', 0.62), light: mixHex(c, '#ffffff', 0.35), soft: mixHex(c, '#ffffff', 0.95), soft2: mixHex(c, '#ffffff', 0.88), line: mixHex(c, '#ffffff', 0.55), ink: mixHex(c, '#000000', 0.45) };
  }
  const schemeStyle = (sc) => `--pm-c:${sc.c};--pm-band:${sc.band};--pm-light:${sc.light};--pm-soft:${sc.soft};--pm-soft2:${sc.soft2};--pm-line:${sc.line};--pm-ink:${sc.ink}`;
  const MINUTA_BASE = 'font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;background:#fff;font-size:12px';
  const MINUTA_RULES = `h1,h2,h3{margin:0}.pm-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:16px}
    h1{font-size:22px}.pm-eyebrow{font-size:11px;color:var(--pm-ink,#2456b5);font-weight:700}.pm-targets{text-align:right;font-size:11px;color:#333}
    .pm-meal{margin-bottom:18px}.pm-meal h2{display:flex;align-items:baseline;justify-content:space-between;gap:12px;font-size:14px;line-height:1.3;color:#fff;background:var(--pm-band,#111);border-radius:3px;padding:6px 10px;margin-bottom:10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pm-meal h2 span{flex:none;font-weight:700;color:var(--pm-light,#d0d0d0);font-size:12px}
    .pm-step td{font-weight:700;font-size:11px;color:var(--pm-ink,#2456b5);padding-top:7px}
    .pm-cur{display:inline-block;margin:0 0 6px;padding:1px 7px;border-radius:4px;background:var(--pm-band,#1d1d1f);color:#fff;font-size:10.5px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    #pd-sec-por,.pf-page{page:pf}.pf{color:#111}.pf-t{width:100%;border-collapse:collapse;table-layout:auto;font-size:13.33px;line-height:1.35}.pf-t th,.pf-t td{padding:6.67px 5.33px;border:.67px solid #e1e1dc;text-align:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pf-t th{background:#f1f1ef;color:#5f5f5f;font-size:11.33px;font-weight:700}.pf-t .pf-m{text-align:left;font-weight:700}.pf-t .pf-h{width:42.67px;text-align:left;color:#555;white-space:nowrap}.pf-t td.pf-c{color:#bbb;font-weight:700}.pf-t .pf-k{width:45.33px;white-space:nowrap;text-align:right;font-weight:700}.pf-t .pf-x{width:36px;text-align:right;white-space:nowrap}.pf-t .pf-tot td{border-top:1.33px solid #999}.pf-t .pf-tot td:not(.pf-c){background:#f1f1ef;font-weight:700}.pf-note{margin:8px 0 0;font-size:11.33px;line-height:1.35;color:#444}.pf-leg{margin-top:16px;break-inside:avoid;font-size:11.33px;line-height:1.35}.pf-leg>b{display:block;font-size:12.67px;margin-bottom:6.67px}.pf-leg ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5.33px 10.67px}.pf-leg li{display:flex;gap:8px;align-items:center}.pf-chip{flex:none;min-width:34.67px;padding:2px 2.67px;text-align:center;font-size:10px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pd-ex-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px}.ix-d{color:#111}.ix-d-intro{font-size:13.33px;line-height:1.3;margin:0 0 13.33px}.ix-d-step{display:grid;grid-template-columns:37px 1fr;gap:5px;align-items:start;border:1px solid #e1e1dc;padding:10.67px 13.33px;margin-bottom:9.33px;font-size:12.67px;line-height:1.3;break-inside:avoid}.ix-d-step.fill{background:#e9f0fc;border-color:#bcd0f2}.ix-d-step .n{font-size:21.33px;font-weight:700;color:#2f6bd8;line-height:1}.ix-d-ex{display:flex;justify-content:space-around;align-items:center;gap:13px;margin-top:10.67px;text-align:center}.ix-d-ex span{font-size:10px;color:#777;letter-spacing:.06em}.ix-d-meas{display:grid;grid-template-columns:repeat(4,1fr);gap:10.67px;margin-top:10.67px;text-align:center;font-size:11.33px}.ix-d-meas svg{display:block;margin:0 auto 4px}.ix-d-meas b{display:block}.ix-d-meas span{color:#555}.ix-d-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18.67px;align-items:start;margin:8px 0;break-inside:avoid}.ix-d-g{width:100%;border-collapse:collapse;border:1px solid #e1e1dc;font-size:11.33px}.ix-d-g th{text-align:left;padding:4.67px 8px;border-bottom:1.6px solid;font-weight:400}.ix-d-g th .ix-d-chip{float:right;margin-top:5px}.ix-d-gt b{display:block;font-size:12.67px}.ix-d-gt small{font-size:10px}.ix-d-g td{padding:4.67px 8px;border-top:.67px solid #e1e1dc;border-bottom:0;text-align:left}.ix-d-g td:last-child{text-align:right;color:#2b3b2f;white-space:nowrap}.ix-d-g tr.ix-d-kh td{background:#f6f6f4;font-size:10px;color:#333;padding:3.33px 8px;text-align:left;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ix-d-g tr.ix-d-ft td{white-space:normal;font-size:9.33px;color:#555;line-height:1.3;text-align:left;padding:5.33px 8px}.ix-d-kb{display:inline-flex;align-items:flex-end;gap:1.33px;height:9.33px;margin-right:5.33px;vertical-align:-1px}.ix-d-kb i{width:3.47px;background:#c9c9c4;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ix-d-kb i:nth-child(1){height:4px}.ix-d-kb i:nth-child(2){height:6.67px}.ix-d-kb i:nth-child(3){height:9.33px}.ix-d-kb.l1 i:nth-child(-n+1),.ix-d-kb.l2 i:nth-child(-n+2),.ix-d-kb.l3 i{background:#333}.ix-d-mk{font-size:8.67px;font-weight:700;color:#555;margin-left:1px}.ix-d-kn{display:block;font-size:9.33px;color:#666}.ix-d-chip{display:inline-block;border-radius:999px;padding:2px 7px;font-size:10px;font-weight:700;line-height:1.2;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ix-d-rh{display:flex;justify-content:space-between;align-items:baseline;margin:13.33px 0 8px}.ix-d-rh b{font-size:16.67px;color:#2456b5}.ix-d-rh span{font-size:11.33px;color:#666}.ix-d-irow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10.67px;margin-bottom:10.67px;break-inside:avoid}.ix-d-card{border:1px solid #e1e1dc;background:#f6f6f4;padding:8px 9.33px}.ix-d-card .top{display:flex;justify-content:space-between;gap:6px;font-size:10px;color:#555}.ix-d-card .top b{font-size:9.33px;color:#2456b5;text-transform:uppercase;letter-spacing:.06em}.ix-d-card .nm{font-weight:700;font-size:12px;margin:4px 0 5.33px}.ix-d-card .ch{display:flex;flex-wrap:wrap;gap:4px}.ix-d-card .ix-d-chip{font-size:9.33px}.ix-d-sos{border:1.33px solid #f1d77a;background:#fff9e6;padding:10.67px 13.33px;margin-top:16px;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ix-d-sh{color:#8a4b00;font-size:11.33px;margin-bottom:8px}.ix-d-sh b{font-size:16.67px}.ix-d-sc{display:grid;grid-template-columns:1fr 1fr;gap:0 24px}.ix-d-sc table{width:100%;border-collapse:collapse;font-size:11.33px}.ix-d-sc td{padding:5.33px 0;border-bottom:.67px solid #efd99a;text-align:left}.ix-d-sc td:last-child{text-align:right;color:#7a4a00}.ix-d-step,.ix-d-g th,.ix-d-card{-webkit-print-color-adjust:exact;print-color-adjust:exact}.pd-ex-t th,.pd-ex-t td{padding:4px 6px}.pd-ex-t th:nth-child(2),.pd-ex-t td:nth-child(2){text-align:right;white-space:nowrap}.pd-ex-t th:nth-child(3),.pd-ex-t td:nth-child(3){text-align:left}
    .pm-opt.is-cur{background:var(--pm-soft2,#eeeeec);border-width:2px;border-left-width:6px}.pm-legend{font-size:11px;color:#333;margin:-6px 0 12px}.pm-legend .pm-cur{margin:0 4px 0 0}
    .pm-opt{break-inside:avoid;margin:0 0 14px;padding:10px 12px 12px;border:1.5px solid var(--pm-c,#d4d4d0);border-left-width:5px;border-radius:8px;background:var(--pm-soft,#fafafa);-webkit-print-color-adjust:exact;print-color-adjust:exact}.pm-opt h3{font-size:12.5px;margin-bottom:6px}
    .pm-opt img{max-height:180px;max-width:280px;object-fit:cover;border-radius:6px;display:block;margin-bottom:6px}
    table{width:100%;border-collapse:collapse;font-size:11px}th,td{border-bottom:1px solid #e3e3e3;padding:3px 5px;text-align:right}
    th:nth-child(-n+2),td:nth-child(-n+2){text-align:left}th{background:#f3f3f3;font-weight:600}tfoot td{font-weight:700;border-top:1px solid #999}
    .pm-total{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 14px;margin-top:6px;padding:5px 8px;border:1px solid var(--pm-line,#e1e1dc);background:var(--pm-soft2,#f6f6f4);border-radius:4px;font-size:11.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pm-tl{font-size:11px;font-weight:700;color:var(--pm-ink,#2456b5)}
    .pm-scheme .pm-head{border-bottom-color:var(--pm-band,#111)}.pm-scheme .pd-h,.pm-scheme h1{border-left:6px solid var(--pm-c,#2f6bd8);padding-left:8px}
    .pm-notes{font-size:11px;color:#333;margin-top:5px}.pm-day{border-top:1px solid #ccc;padding-top:8px}
    .pd-cover{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-bottom:3px solid #111;padding-bottom:12px;margin-bottom:6px}
    .pd-cover h1{font-size:26px}.pd-meta{text-align:right;font-size:11px;color:#333}
    .pd-sec{margin-top:22px}.pd-break{break-before:page}
    .pd-sec-title{display:flex;align-items:center;gap:9px;font-size:14px;font-weight:700;background:#f1f1ef;border-left:4px solid #2f6bd8;padding:7px 10px;margin-bottom:16px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pd-sec-title span{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#2f6bd8;color:#fff;font-size:11px;letter-spacing:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pd-day{margin-bottom:22px}.pd-h{font-size:19px}
    .pd-kv{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.pd-kv div{flex:1 1 150px;border:1px solid #ddd;border-radius:4px;padding:7px 10px}.pd-kv div:first-child{flex-basis:100%}
    .pd-kv span{display:block;font-size:11px;color:#5f5f5f;font-weight:600;margin-bottom:2px}.pd-kv b{font-size:13px}
    .pd-qa{margin:14px 0 16px}.pd-qa-t{font-size:12.5px;font-weight:700;color:#2456b5;border-bottom:1px solid #2f6bd8;padding-bottom:3px;margin:0 0 8px}
    .pd-qa-i{margin:0 0 10px}.pd-qa-q{font-size:12px;font-weight:700;margin:0 0 3px;break-after:avoid}.pd-qa-i p{margin:0 0 5px;font-size:11.5px;line-height:1.45}.pd-qa-i .pd-info{margin-top:4px}
    .pd-sub{font-size:13px;margin:0 0 6px}.pd-goals{margin:0;padding-left:22px;font-size:12px}.pd-goals li{margin-bottom:6px;padding-left:2px}
    .pd-empty{font-size:11.5px;color:#666;font-style:italic;margin:0 0 6px}.pd-mute{color:#999}
    .pd-dist{table-layout:fixed}.pd-dist th,.pd-dist td{text-align:left;vertical-align:top;padding:5px 6px;overflow-wrap:anywhere}.pd-dist th:first-child{width:30px}.pd-dist th:nth-child(2){width:17%}.pd-dist th:nth-child(3){width:52px}.pd-dist th:nth-child(4){width:36%}.pd-ex{font-size:10.5px;color:#444;margin-top:2px}.pd-dist td:first-child{color:#666}.pd-dist td:nth-child(3){white-space:nowrap}
    .pd-note{font-size:11.5px;color:#222;border:1px solid #e1e1dc;background:#f6f6f4;border-radius:4px;padding:8px 10px;margin-top:8px;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pd-scroll{overflow-x:auto}.pd-wk{min-width:600px;font-size:10px}.pd-wk th,.pd-wk td{padding:3px 4px}.pd-wk th{vertical-align:bottom}.pd-wk td{white-space:nowrap}.pd-wk th:nth-child(3),.pd-wk td:nth-child(3){text-align:left}
    .pd-pill{display:inline-block;padding:1px 7px;border-radius:99px;font-size:10px;font-weight:700;background:#eee;color:#555;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pd-pill.ok{background:#e0f3e8;color:#17663f}.pd-pill.warn{background:#fdefd6;color:#8a5200}.pd-pill.bad{background:#fbe2e2;color:#a12626}.pd-pill.slow{background:#e3eefc;color:#1f5aa6}
    .pd-foot{font-size:10.5px;color:#666;margin:8px 0 0}
    .pd-toc{margin-top:26px}.pd-toc-h{font-size:18px;margin-bottom:3px}.pd-toc-note{font-size:11px;color:#666;margin:0 0 10px}
    .pd-toc ol{list-style:none;margin:0;padding:0}.pd-toc li{border-bottom:1px solid #e3e3e3}.pd-toc li:last-child{border-bottom:0}
    .pd-toc a,.pd-toc button{display:flex;align-items:baseline;gap:10px;width:100%;padding:8px 2px;border:0;background:none;font:inherit;font-size:14px;font-weight:700;color:#111;text-align:left;text-decoration:none;cursor:pointer}
    .pd-toc li.sub a,.pd-toc li.sub button{padding-left:32px;font-size:12.5px;font-weight:500;color:#333}
    .pd-toc a:hover,.pd-toc button:hover{color:#2456b5}.pd-toc-n{flex:none;width:20px;color:#2456b5}
    .pd-back{margin-left:auto;font-size:10px;font-weight:600;letter-spacing:0;text-transform:none;color:#2456b5}
    .pd-stage{margin-bottom:16px;break-inside:avoid}.pd-qa-i{break-inside:avoid}.pd-stage.pd-flow,.pd-qa-i.pd-flow{break-inside:auto}.pd-stage-h{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;border-bottom:1.5px solid #2f6bd8;padding-bottom:5px;margin-bottom:6px}
    .pd-stage-h b{font-size:15px}.pd-stage-h span:last-child{margin-left:auto;font-size:11.5px;color:#333}
    .pd-stage-n{display:inline-grid;place-items:center;min-width:24px;height:20px;border-radius:4px;background:#111;color:#fff;font-size:10.5px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pd-info{width:100%;table-layout:fixed;border-collapse:collapse;margin:6px 0 4px;font-size:11.5px;break-inside:avoid}
    .pd-info th,.pd-info td{border:1px solid #e1e1dc;padding:5px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
    .pd-info th{background:#f1f1ef;color:#5f5f5f;font-size:10.5px;font-weight:600;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pd-info td{font-weight:600;color:#111}.pd-info .r{text-align:right;font-variant-numeric:tabular-nums}
    .pd-info .pd-csub{display:block;font-size:10px;font-weight:400;color:#555}.pd-info tr.soft td{font-weight:400;color:#333;font-size:10.5px}.pd-tnote{font-size:10px;color:#555;margin:2px 0 8px}
    .pd-stage .pd-scroll+.pd-scroll .pd-info{margin-top:0}.pd-stage .pd-goals,.pd-stage .pd-empty{margin-top:8px}
    .pd-cal-legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:11.5px;margin-bottom:12px}.pd-cal-legend span{display:inline-flex;align-items:center;gap:6px}
    .pd-cal-legend i{display:inline-grid;place-items:center;width:16px;height:16px;border-radius:3px;font-style:normal;font-size:9px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .pd-cal{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 16px}
    .pd-cal-m{table-layout:fixed;font-size:10px;break-inside:avoid}.pd-cal-m th,.pd-cal-m td{text-align:center!important;padding:2px 1px;border:1px solid #e3e3e3}
    .pd-cal-m thead tr:first-child th{font-size:11.5px;background:#fff;border:0;padding-bottom:4px}.pd-cal-m thead tr:last-child th{font-size:9px;color:#666;background:#f6f6f6}
    .pd-cal-m td.on{font-weight:600;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pd-cal-m td i{font-style:normal;font-size:7.5px;font-weight:700;margin-left:2px}
    .shop-t{font-size:11.5px;table-layout:fixed;width:100%}.shop-t th,.shop-t td{text-align:left;border-bottom:1px solid #cfcfcb;padding:4px 7px;height:26px;vertical-align:middle;overflow-wrap:anywhere}
    .shop-t th{height:auto;padding:6px 7px;background:${DOC.fill};color:${DOC.th};font-weight:600;white-space:nowrap}.shop-t .r{text-align:right}
    .shop-t th:nth-child(1),.shop-t td:nth-child(1){width:24px;padding-right:0}.shop-t th:nth-child(2){width:27%}.shop-t th:nth-child(3){width:17%}.shop-t th:nth-child(4){width:15%}.shop-t th:nth-child(5){width:20%}
    .shop-hi{display:inline-block;vertical-align:-1px;margin-right:4px;color:${DOC.acc}}.shop-hi svg{display:block}
    .shop-g td{height:auto;padding:12px 7px 5px;border-bottom:1.5px solid ${DOC.acc};font-weight:700;font-size:12.5px;color:#111;break-after:avoid;page-break-after:avoid}
    .shs-gi{display:inline-block;vertical-align:-2px;margin-right:6px;color:${DOC.acc}}.shs-gi svg{display:block}.shs-gn{font-weight:400;color:#777;font-size:11px}
    .shop-t tr{break-inside:avoid;page-break-inside:avoid}.shs-also{font-size:9.5px;color:#777;margin-top:1px}
    .shop-note{font-size:10px;color:#666;margin-top:10px}
    .shop-box{display:inline-block;width:12px;height:12px;border:1.3px solid #8a8a86;border-radius:3px;vertical-align:-2px}`;
  const MINUTA_CSS = `@page pf{size:A4 landscape}body{margin:24px;${MINUTA_BASE}}
    ${MINUTA_RULES}`;
  // Vista previa dentro de la app: las mismas reglas del archivo, limitadas a la hoja .mn-paper para que no afecten al resto.
  (() => {
    const scoped = MINUTA_RULES.replace(/([^{}]+)\{([^{}]*)\}/g, (_, sel, decl) => `${sel.split(',').map((s) => `.mn-paper ${s.trim()}`).join(',')}{${decl}}`);
    const st = document.createElement('style'); st.id = 'minuta-preview-css'; st.textContent = `.mn-paper{${MINUTA_BASE}}${scoped}`; document.head.appendChild(st);
  })();
  async function inlineImage(v) {
    if (!v || String(v).startsWith('data:')) return v;
    try { const r = await fetch(imgSrc(v)); if (!r.ok) return ''; return await blobToDataURL(await r.blob()); } catch { return ''; }
  }
  // Solo se imprimen las opciones que tienen al menos un alimento; las comidas sin ninguna opción con alimentos se omiten.
  const minutaHasFood = (o) => optAllLines(o).some(lineHas);
  const minutaMeals = (dt) => dt.meals.map((m) => ({ m, opts: m.options.filter(minutaHasFood) })).filter((x) => x.opts.length);
  // Opción «Tu alimentación actual, ajustada»: la que parte de lo que la persona come hoy con los ajustes del plan. Por defecto
  // es la 1.ª opción de cada comida en el Menú diario; si se mueve (moveOpt), la marca la sigue (actual: true en su nuevo
  // lugar). Se marca en la minuta (vista previa, PDF, HTML y portal). Se desactiva en una comida (casilla en el Menú diario:
  // la 1.ª queda con actual: false) o en todo el atleta (a.ui.docActual === false, en Descargar planificación).
  // Es la del Menú diario, no la 1.ª que se imprime: la minuta omite las opciones sin alimentos y las numera de nuevo.
  const CUR_LABEL = 'Tu alimentación actual, ajustada';
  const CUR_NOTE = 'parte de lo que comes hoy, con los cambios del plan. Las demás opciones son alternativas para variar.';
  // En la minuta horizontal (vista previa y PDF) la marca reemplaza el título «Opción 1» en el mismo renglón, para no sumar
  // altura: así la minuta sigue cabiendo en las mismas hojas. La línea de arriba explica qué significa.
  const CUR_SHORT = 'Actual ajustada';
  // La explicación va en el encabezado de la minuta, a la derecha del título (donde van las metas): ahí no suma altura.
  const CUR_HEAD_NOTE = ' = tu alimentación actual, con los cambios del plan. Las demás opciones son alternativas para variar.';
  // Texto del encabezado derecho de la minuta en el PDF: las metas (si se imprimen) y la explicación de la marca. Se arma de
  // nuevo en cada llamada (pdfmake modifica los nodos que recibe).
  const minutaHeadRight = (a, dt, pm, targets) => {
    const out = targets ? [targets] : [];
    if (anyCurOpt(a, pm)) out.push(targets ? '\n' : '', { text: ` ${CUR_SHORT} `, bold: true, color: '#ffffff', background: dayScheme(dt).band }, CUR_HEAD_NOTE);
    return out.length ? out : '';
  };
  const docActual = (a) => !(a && a.ui && a.ui.docActual === false);
  // Opción marcada en una comida (sin mirar la casilla general): la que tiene actual: true o, si no hay, la 1.ª salvo que
  // tenga actual: false.
  const curOptOf = (m) => (m && m.options.find((o) => o.actual === true)) || (m && m.options[0] && m.options[0].actual !== false ? m.options[0] : null);
  // Deja marcada la opción cur (null = ninguna) de la forma más simple: en la 1.ª, sin el campo; en otro lugar, actual: true,
  // y la 1.ª con actual: false (así no toma la marca si después se desmarca la otra).
  function setCurOpt(m, cur) {
    m.options.forEach((o, k) => { if (o === cur) { if (k) o.actual = true; else delete o.actual; } else if (k) delete o.actual; else o.actual = false; });
  }
  const isCurOpt = (a, m, o) => docActual(a) && !!m && !!o && curOptOf(m) === o;
  const anyCurOpt = (a, pm) => pm.some(({ m, opts }) => opts.some((o) => isCurOpt(a, m, o)));
  const minutaLabel = () => 'Descargar planificación';
  // Contenido de la minuta: lo usan el archivo descargado, la impresión y la vista previa (imgOf resuelve cada imagen).
  function minutaBody(a, dt, pmeals, imgOf, head = null) {
    const t = menuTargets(a, dt), tot = dayTotals(dt), mac = docMac(a);
    const meals = pmeals.map(({ m, opts }, i) => `<div class="pm-meal"><h2>${esc(String(m.name || '').trim() || `Comida ${i + 1}`)}${m.time ? ` <span>${esc(m.time)}</span>` : ''}</h2>
      ${opts.map((o, k) => { const ot = optTotals(o), cur = isCurOpt(a, m, o); return `<div class="pm-opt${cur ? ' is-cur' : ''}">
        <h3>Opción ${k + 1}${o.title ? ' — ' + esc(o.title) : ''}</h3>${cur ? `<div class="pm-cur">${CUR_LABEL}</div>` : ''}
        ${optImage(o) && imgOf(optImage(o)) ? `<img src="${imgOf(optImage(o))}" alt="">` : ''}
        <table><thead><tr><th>Alimento</th><th>Cantidad</th></tr></thead><tbody>
        ${((pr) => (pr.steps ? pr.steps.map((x) => `<tr class="pm-step"><td colspan="2">${esc(stepHead(x))}</td></tr>${x.srcs.map(([n, q]) => `<tr><td>${esc(n)}</td><td>${esc(q || '—')}</td></tr>`).join('')}`).join('')
          : pr.foods.map(([n, q]) => `<tr><td>${esc(n)}</td><td>${esc(q || '—')}</td></tr>`).join('')))(optPrint(o))}
        </tbody></table>
        ${mac ? `<div class="pm-total"><span class="pm-tl">Aporte total</span><b>${fmt(ot.kcal)} kcal</b><span>Proteína ${fmt(ot.p, 1)} g</span><span>Carbohidratos ${fmt(ot.c, 1)} g</span><span>Grasa ${fmt(ot.g, 1)} g</span></div>` : ''}
        ${o.notes ? `<div class="pm-notes"><b>Notas:</b> ${esc(o.notes).replace(/\n/g, '<br>')}</div>` : ''}</div>`; }).join('')}</div>`).join('');
    return `<div class="pm-scheme" style="${schemeStyle(dayScheme(dt))}"><div class="pm-head"><div>${head ? `<div class="pm-eyebrow">${esc(head.eyebrow)}</div><h2 class="pd-h">${esc(head.title)}</h2>` : `<div class="pm-eyebrow">Minuta · ${esc(dt.name)}</div><h1>${esc(a.q.nombre || '')}</h1>`}</div>
      ${mac ? `<div class="pm-targets">${tgtTxt(t, true)}<br>Menú (opciones ★): ${fmt(tot.kcal)} kcal · P ${fmt(tot.p)} · C ${fmt(tot.c)} · G ${fmt(tot.g)}</div>` : ''}</div>
      ${anyCurOpt(a, pmeals) ? `<div class="pm-legend"><span class="pm-cur">${CUR_LABEL}</span> ${CUR_NOTE}</div>` : ''}
      ${meals}${dt.notes ? `<div class="pm-notes pm-day"><b>Notas generales:</b><br>${esc(dt.notes).replace(/\n/g, '<br>')}</div>` : ''}</div>`;
  }
  // Minuta del tipo de día activo (botón del portal del cliente): también se descarga en PDF.
  async function printMenu() {
    const a = A(), dt = activeDay(a), pmeals = minutaMeals(dt);
    if (!pmeals.length) { toast('No hay opciones con alimentos para incluir en la minuta.'); return; }
    const base = `minuta-${slug(dt.name)}-${slug(a.q.nombre || 'atleta')}`, images = pmeals.flatMap(({ opts }) => opts.map(optImage)).filter(Boolean);
    await savePdf({ base, images, build: (imgOf) => minutaPdfDef(a, dt, pmeals, imgOf), okMsg: 'Minuta descargada en PDF.', failMsg: 'No se pudo descargar la minuta.',
      fallback: async () => { const imgs = await htmlImages(images); await deliverDoc({ body: minutaBody(a, dt, pmeals, (v) => imgs.get(v)), title: `Minuta ${dt.name} · ${a.q.nombre || ''}`, fname: `${base}.html`, what: 'Minuta descargada', fail: 'No se pudo descargar la minuta.' }); } });
  }
  // Entrega un documento: en el Artifact se descarga como HTML listo para imprimir o guardar en PDF (el visor no permite imprimir);
  // en local se imprime directamente.
  async function deliverDoc({ body, title, fname, what, fail }) {
    if (MODE === 'sync') {
      const doc = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${MINUTA_CSS}</style></head><body><div id="print-root">${body}</div></body></html>`;
      try { await cdownloads.save({ filename: fname, data: doc }); toast(`${what}. Ábrela en el navegador para imprimir o guardar como PDF.`); }
      catch (e) { if (e && e.code !== 'declined') toast(fail); }
      return;
    }
    const root = document.createElement('div'); root.id = 'print-root'; root.className = 'mn-paper'; root.innerHTML = body;
    document.body.appendChild(root);
    document.body.classList.add('printing');
    const done = () => { document.body.classList.remove('printing'); root.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  }

  // ---- Planificación completa: 1) planificación de la etapa, 2) minuta ejemplo de cada tipo de día, 3) distribución de comidas, 4) resumen del seguimiento semanal ----
  // Meses del calendario de alimentación que tienen al menos un día asignado ('aaaa-mm'), y días por tipo en ellos.
  // Si en la Planificación se desmarcaron etapas, solo entran los días dentro de las fechas de las etapas que se imprimen.
  function calDocData(a) {
    const all = docStagesAll(a), sel = docStages(a), part = sel.length < all.length;
    const ranges = sel.filter((x) => stageDated(x.s)).map((x) => [x.s.inicio, x.s.fin]);
    const inSel = (d) => !part || ranges.some(([i, f]) => d >= i && d <= f);
    const days = planDays(a).filter(([d]) => inSel(d)); // lo marcado a mano y lo que dan los días de entrenamiento de las etapas
    const typeOf = (d) => (inSel(d) ? planType(a, d) : null); // tipo de día que se pinta en el calendario (fuera de las etapas elegidas, en blanco)
    const months = [...new Set(days.map(([d]) => d.slice(0, 7)))];
    const counts = {}; days.forEach(([, dt]) => { counts[dt.id] = (counts[dt.id] || 0) + 1; });
    const grid = (ym) => { // semanas del mes (lunes a domingo) con la fecha ISO o null
      const [y, m] = ym.split('-').map(Number), lead = (new Date(y, m - 1, 1, 12).getDay() + 6) % 7, nd = new Date(y, m, 0).getDate();
      const cells = Array(lead).fill(null).concat(Array.from({ length: nd }, (_, i) => `${ym}-${pad(i + 1)}`));
      while (cells.length % 7) cells.push(null);
      return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
    };
    return { months, counts, grid, typeOf, part, label: (ym) => `${CAL_M[+ym.slice(5) - 1]} ${ym.slice(0, 4)}` };
  }
  // Etapas para el documento: las que tienen objetivo y además fechas u objetivos escritos.
  // Etapas que se imprimen en la Planificación (y cuyas fechas muestra el calendario): todas menos las desmarcadas (a.ui.docStageOff, ids).
  // Conservan su número (E2…).
  const docStageOff = (a) => (Array.isArray(a.ui.docStageOff) ? a.ui.docStageOff : []);
  function docStages(a) { const off = docStageOff(a); return docStagesAll(a).filter((x) => !off.includes(x.s.id)); }
  function docStagesAll(a) {
    const dias = (arr) => (arr || []).slice().sort((x, y) => x - y).map((d) => DOW_N[d].slice(0, 3)).join(', ');
    return stagesOf(a).map((s, i) => ({ s, n: i + 1, objs: (s.objetivos || []).map((x) => String(x || '').trim()).filter(Boolean) }))
      .filter((x) => x.s.tipo && (stageDated(x.s) || x.objs.length)).map((x) => {
        const s = x.s, reqs = [], info = [];
        if (isPeak(s)) { // días del peak week con algo anotado, cada uno con lo suyo
          const n = pwLen(s), days = n && n <= PW_MAX ? Array.from({ length: n }, (_, j) => j + 1).filter((k) => pwHas(s, k)).map((k) => { const d = pwDayOf(s, k), id = pwKey(k);
            return { n: k, date: pwDate(s, k), name: String(d.name || '').trim(), t: stageTargets(a, s, { id }), rg: pwRange(a, s, id), liq: pwUnit(d.liq, 'L'), na: pwUnit(d.na, 'mg'), k: pwUnit(d.k, 'mg'), pasos: pwUnit(d.pasos, '').trim(), entreno: String(d.entreno || '').trim(), coment: String(d.coment || '').trim() }; }) : [];
          x.pw = { days };
          x.qa = pwQAOf(s).map((q) => ({ q: String(q.q || '').trim(), a: qaParas(q.a), t: qaTable(q) })).filter((q) => q.q || q.a.length);
        } else (a.dayTypes || []).forEach((dt) => { const t = stageTargets(a, s, dt); if (t.ok) reqs.push([dt.name, t]); });
        if (stageFull(s)) {
          const ot = stageObjTxt(s); if (ot) info.push(['Objetivo', ot]);
          if (num(s.pesoInicial) != null) info.push(['Peso inicial', `${fmt(num(s.pesoInicial), 1)} kg`]);
          if (num(s.grasaInicial) != null) info.push(['% de grasa inicial', `${fmt(num(s.grasaInicial), 1)} %`]);
          if (num(s.pasos) != null) info.push(['Meta de pasos', fmt(num(s.pasos))]);
          if ((s.diasEntreno || []).length) info.push(['Entrenamiento', dias(s.diasEntreno)]);
          if ((s.diasPeso || []).length) info.push(['Pesaje', dias(s.diasPeso)]);
        }
        return Object.assign(x, { range: stageDated(s) ? `${fmtDate(s.inicio)} – ${fmtDate(s.fin)} · ${stageDur(s)}` : 'Sin fechas', reqs, info });
      });
  }
  // Tablas de los datos que van bajo los títulos del documento (vista previa y PDF): { head, rows, right }.
  // right: columnas alineadas a la derecha. Todas las columnas tienen el mismo ancho, salvo que la tabla traiga w (% por columna).
  // Opcionales: una celda { v, sub } lleva una segunda línea más chica (sub); soft = filas en letra normal; note = nota bajo la tabla.
  // Requerimientos de una etapa: una fila por tipo de día.
  const reqTable = (x) => (x.reqs.length ? { head: ['Requerimientos', 'Calorías', 'Proteínas', 'Carbohidratos', 'Grasas'], right: [0, 1, 1, 1, 1],
    rows: x.reqs.map(([n, t]) => [n, `${fmt(t.kcal)} kcal`, `${fmt(t.p)} g`, `${fmt(t.c)} g`, `${fmt(t.g)} g`]) } : null);
  // Datos sueltos (peso inicial, días…): una columna por dato, con su nombre arriba.
  const kvTable = (kv) => (kv.length ? { head: kv.map(([l]) => l), rows: [kv.map(([, v]) => v)] } : null);
  // Tablas de una etapa: requerimientos, el objetivo (a todo el ancho, porque es un texto largo) y los demás datos.
  // Peak week · backloading: requerimientos e hidratación de cada día, y su entrenamiento, pasos y comentarios.
  const pwTables = (x) => { const P = x.pw, out = [], v = (q, u) => (q != null ? `${fmt(q)} ${u}` : '—');
    // Con rango de carbohidratos, la cantidad de referencia y debajo, entre paréntesis, el rango (y sus kcal en la columna de calorías).
    const sub = (main, r, lo, hi, u) => (r && r.ok && lo != null ? { v: main, sub: `(${fmt(lo)}–${fmt(hi)}${u})` } : main), anyR = P.days.some((d) => d.rg.ok);
    // Primera columna: el nombre del día y debajo su número y fecha. w: ancho de cada columna en % (la del día, más ancha).
    const dc = (d) => (d.name ? { v: d.name, sub: `Día ${d.n} · ${d.date}` } : { v: `Día ${d.n}`, sub: d.date });
    if (P.days.length) out.push({ head: ['Día', 'Calorías', 'Proteínas', 'Carbohidratos', 'Grasas', 'Líquido', 'Sodio', 'Potasio'], right: [0, 1, 1, 1, 1, 1, 1, 1], w: [20, 12, 11, 13, 10, 11, 11.5, 11.5],
      rows: P.days.map((d) => [dc(d), sub(v(d.t.kcal, 'kcal'), d.rg, d.rg.klo, d.rg.khi, ''), v(d.t.p, 'g'), sub(v(d.t.c, 'g'), d.rg, d.rg.lo, d.rg.hi, ' g'), v(d.t.g, 'g'), d.liq || '—', d.na || '—', d.k || '—']),
      note: anyR ? 'Entre paréntesis: el rango de carbohidratos del día y sus calorías.' : '' });
    // Pasos de cada día: columna propia solo si alguno los tiene (sin la palabra «pasos»: la dice el título de la columna).
    const tx = P.days.filter((d) => d.entreno || d.coment || d.pasos), wp = tx.some((d) => d.pasos);
    if (tx.length) out.push(wp ? { head: ['Día', 'Entrenamiento', 'Pasos', 'Comentarios'], w: [20, 33, 14, 33], rows: tx.map((d) => [dc(d), d.entreno || '—', d.pasos || '—', d.coment || '—']) }
      : { head: ['Día', 'Entrenamiento', 'Comentarios'], w: [20, 40, 40], rows: tx.map((d) => [dc(d), d.entreno || '—', d.coment || '—']) });
    return out; };
  const stageTables = (x) => [...(x.pw ? pwTables(x) : [reqTable(x)]), kvTable(x.info.filter(([l]) => l === 'Objetivo')), kvTable(x.info.filter(([l]) => l !== 'Objetivo'))].filter(Boolean);
  // Resumen del seguimiento semanal: inicio, semana actual, peso inicial, último promedio y cambio total.
  function docSegInfo(a) {
    const cw = currentWeek(a), cfg = cfgOf(a), ks = Array.from({ length: cw + 1 }, (_, k) => k);
    const withAvg = ks.filter((k) => weekAvg(a, k) != null), p0 = weekAvg(a, 0), kLast = withAvg.length ? withAvg[withAvg.length - 1] : null, pL = kLast != null ? weekAvg(a, kLast) : null;
    const out = [['Inicio', fmtDate(cfg.inicio)], ['Semana actual', `${weekEtapa(a, cw)} · ${posTxt(a, cw)}`]];
    if (p0 != null) out.push(['Peso inicial', `${fmt(p0, 2)} kg`]);
    if (pL != null && kLast > 0) out.push([`Último promedio (${weekName(a, kLast)})`, `${fmt(pL, 2)} kg`]);
    if (p0 && pL != null && kLast > 0) out.push(['Cambio total', `${fmtS(pL - p0, 2)} kg (${fmtS(((pL - p0) / p0) * 100, 1)}%)`]);
    return out;
  }
  // Tabla de datos en HTML (vista previa del documento).
  const infoCellHtml = (v) => (isPlain(v) ? `${esc(v.v)}<span class="pd-csub">${esc(v.sub)}</span>` : esc(v).replace(/\n/g, '<br>'));
  const infoTableHtml = (tb) => (!tb ? '' : `<div class="pd-scroll"><table class="pd-info">${tb.w ? `<colgroup>${tb.w.map((n) => `<col style="width:${n}%">`).join('')}</colgroup>` : ''}<thead><tr>${tb.head.map((h, i) => `<th class="${tb.right && tb.right[i] ? 'r' : ''}">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${tb.rows.map((r, ri) => `<tr${(tb.soft || []).includes(ri) ? ' class="soft"' : ''}>${r.map((v, i) => `<td class="${tb.right && tb.right[i] ? 'r' : ''}">${infoCellHtml(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>${tb.note ? `<div class="pd-tnote">${esc(tb.note)}</div>` : ''}</div>`);
  // ---- Apartados del documento: el coach elige cuáles se imprimen (a.ui.docOff = claves que no van) ----
  // Cada minuta (una por tipo de día) es un apartado propio; en el documento van juntas bajo «Minuta ejemplo».
  const DOC_SECS = [['planif', 'Planificación'], ['cal', 'Calendario de alimentación'], ['por', 'Plan de alimentación'], ['min', 'Minuta ejemplo'], ['fibra', 'Fibra diaria'], ['compras', 'Lista de compras'], ['inter', 'Intercambio de porciones'], ['dist', 'Distribución de las comidas'], ['seg', 'Resumen del seguimiento semanal']];
  const docOff = (a) => (Array.isArray(a.ui.docOff) ? a.ui.docOff : (a.ui.docOff = []));
  const docOn = (a, k) => !docOff(a).includes(k);
  // ¿La minuta y la distribución impresas muestran kcal y macros? Por defecto no: el atleta solo ve los alimentos.
  const docMac = (a) => !!(a && a.ui && a.ui.docMacros);
  // Qué no se parte entre dos hojas (PDF y vista previa): una etapa con hasta 12 objetivos y una pregunta que no es muy larga.
  const stageWhole = (x) => x.objs.length <= 12;
  const qaWhole = (q) => q.a.join('').length < 2200 && (!q.t || q.t.rows.length < 16);
  function docParts(a) {
    return DOC_SECS.flatMap(([k, l]) => (k === 'min' ? a.dayTypes.map((dt) => [`min:${dt.id}`, `Minuta · ${dt.name}`]) : k === 'por' ? porDays(a).map((dt) => [`por:${dt.id}`, `Plan de alimentación · ${dt.name}`]) : [[k, l]]));
  }
  // Plan de alimentación (solo Población general): los tipos de día con porciones que se imprimen.
  const docPorDays = (a) => porDays(a).filter((dt) => docOn(a, `por:${dt.id}`));
  const docMinDays = (a) => a.dayTypes.filter((dt) => docOn(a, `min:${dt.id}`));
  // Secciones que se imprimen, en orden y numeradas de nuevo (1, 2, 3…): { key, title, n }.
  function docSecs(a) {
    let n = 0;
    return DOC_SECS.filter(([k]) => (k === 'min' ? docMinDays(a).length > 0 : k === 'por' ? docPorDays(a).length > 0 : k === 'inter' ? docOn(a, k) && (PGX() ? ixHas(a) : EXCHANGES.length > 0) : docOn(a, k))).map(([key, title]) => ({ key, title, n: ++n }));
  }
  function planDocBody(a, imgOf, sheets = false) {
    const nl = (s) => esc(s).replace(/\n/g, '<br>'), mac = docMac(a), edNotes = sheets && !!T.docNotes;
    // 1 · Planificación: cada etapa con sus fechas, metas y objetivos
    const ds = docStages(a);
    // Modo «Editar notas»: cada objetivo escrito se edita al tocarlo y al final va «+ Agregar objetivo» (se guardan en la etapa).
    const goalsEdit = (x) => {
      const si = x.n - 1, where = `Plan › Planificación › E${x.n} › Objetivos de la etapa`;
      const items = (Array.isArray(x.s.objetivos) ? x.s.objetivos : []).map((o, j) => [String(o || '').trim(), j]).filter(([o]) => o);
      return `${items.length ? `<ol class="pd-goals">${items.map(([o, j], k) => `<li>${noteSpot(true, `tracking.config.stages.${si}.objetivos.${j}`, `Objetivo ${k + 1} · E${x.n}`, where, nl(o))}</li>`).join('')}</ol>` : ''}
        <div class="nt-edit nt-add pd-goal-add" role="button" tabindex="0" data-action="addObjNote" data-i="${si}" data-w="${esc(where)}" title="Agregar un objetivo a E${x.n} (se guarda en ${esc(where)})">+ Agregar objetivo</div>`;
    };
    // Las preguntas y respuestas van después de la etapa (no dentro): como en el PDF, la etapa no se parte, pero las preguntas sí
    // pueden seguir en la hoja siguiente.
    const planif = ds.length ? ds.map((x) => `<div class="pd-stage${stageWhole(x) ? '' : ' pd-flow'}">
        <div class="pd-stage-h"><span class="pd-stage-n">E${x.n}</span><b>${esc(x.s.tipo)}</b><span>${x.range}</span></div>
        ${stageTables(x).map(infoTableHtml).join('')}
        ${edNotes ? goalsEdit(x) : x.objs.length ? `<ol class="pd-goals">${x.objs.map((o) => `<li>${nl(o)}</li>`).join('')}</ol>` : '<p class="pd-empty">Sin objetivos definidos para esta etapa.</p>'}
      </div>${x.qa && x.qa.length ? `<div class="pd-qa"><div class="pd-qa-t">Preguntas y respuestas</div>${x.qa.map((q, k) => `<div class="pd-qa-i${qaWhole(q) ? '' : ' pd-flow'}"><div class="pd-qa-q">${k + 1}. ${esc(q.q || 'Pregunta')}</div>${q.a.map((t) => `<p>${nl(t)}</p>`).join('')}${q.t ? infoTableHtml({ head: q.t.head.map(String), rows: q.t.rows.map((r) => q.t.head.map((_, c) => String(r[c] == null ? '' : r[c]))) }) : ''}</div>`).join('')}</div>` : ''}`).join('') : '<p class="pd-empty">Aún no se han definido etapas en Plan › Planificación.</p>';
    // 2 · Calendario de alimentación: los meses con días asignados
    const cd = calDocData(a);
    const calHtml = cd.months.length ? `<div class="pd-cal-legend">${a.dayTypes.filter((dt) => cd.counts[dt.id]).map((dt) => `<span><i style="background:${dayScheme(dt).light}">${esc(dtInitial(dt))}</i>${esc(dt.name)} <b>${cd.counts[dt.id]} ${cd.counts[dt.id] === 1 ? 'día' : 'días'}</b></span>`).join('')}</div>
      <div class="pd-cal">${cd.months.map((ym) => `<table class="pd-cal-m"><thead><tr><th colspan="7">${cd.label(ym)}</th></tr><tr>${DOW_L.map((l) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
        ${cd.grid(ym).map((w) => `<tr>${w.map((d) => { if (!d) return '<td></td>'; const dt = cd.typeOf(d); return dt ? `<td class="on" style="background:${dayScheme(dt).light}">${+d.slice(8)}<i>${esc(dtInitial(dt))}</i></td>` : `<td>${+d.slice(8)}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`).join('')}</div>`
      : `<p class="pd-empty">${cd.part ? 'Las etapas elegidas para imprimir no tienen días con tipo de alimentación en sus fechas.' : 'Aún no hay días con tipo de alimentación: define los días de entrenamiento de la etapa o márcalos en el calendario del Menú diario.'}</p>`;
    // 3 · Minuta ejemplo de cada tipo de día
    const minutas = docMinDays(a).map((dt, i) => {
      const pm = minutaMeals(dt);
      return `<div class="pd-day${i ? ' pd-break' : ''}" id="pd-min-${esc(dt.id)}">${pm.length
        ? minutaBody(a, dt, pm, imgOf, { eyebrow: 'Minuta ejemplo', title: dt.name })
        : `<div class="pm-head"><div><div class="pm-eyebrow">Minuta ejemplo</div><h2 class="pd-h">${esc(dt.name)}</h2></div></div><p class="pd-empty">Este tipo de día aún no tiene opciones con alimentos en el Menú diario.</p>`}</div>`;
    }).join('');
    // 4 · Distribución de comidas: horario e indicaciones de cada comida, por tipo de día
    const dist = a.dayTypes.map((dt) => {
      const t = menuTargets(a, dt);
      return `<div class="pd-day"><div class="pm-head"><div><div class="pm-eyebrow">Distribución de comidas</div><h2 class="pd-h">${esc(dt.name)}</h2></div>
        ${t.ok && mac ? `<div class="pm-targets">Objetivo del día: <b>${fmt(t.kcal)} kcal</b><br>Proteínas ${fmt(t.p)} g · Carbohidratos ${fmt(t.c)} g · Grasas ${fmt(t.g)} g</div>` : ''}</div>
        ${dt.meals.length ? `<table class="pd-dist"><thead><tr><th>#</th><th>Tiempo de comida</th><th>Hora</th><th>Comida de ejemplo</th><th>Indicaciones</th></tr></thead><tbody>
          ${dt.meals.map((m, i) => { const eo = exOpt(m), ef = optFoods(eo), et = String((eo && eo.title) || '').trim();
            return `<tr><td>${pad(i + 1)}</td><td><b>${esc(m.name || `Comida ${i + 1}`)}</b></td><td>${esc(m.time || '—')}</td><td>${et || ef.length ? `${et ? `<b>${esc(et)}</b>` : ''}${ef.length ? `<div class="pd-ex">${ef.map(([fn, c]) => esc(c ? `${fn} (${c})` : fn)).join(' · ')}</div>` : ''}` : '<span class="pd-mute">—</span>'}</td><td>${edNotes ? noteSpot(true, `dayTypes.${a.dayTypes.indexOf(dt)}.meals.${i}.indic`, 'Indicaciones', `Distribución › ${dt.name} › ${String(m.name || '').trim() || `Comida ${i + 1}`}`, String(m.indic || '').trim() ? nl(String(m.indic).trim()) : '') : String(m.indic || '').trim() ? nl(String(m.indic).trim()) : '<span class="pd-mute">—</span>'}</td></tr>`; }).join('')}
        </tbody></table>
        ${mac ? `<p class="pd-foot">Día de ejemplo: <b>${optMacros({ foods: dt.meals.flatMap((m) => optLines(exOpt(m))) })}</b></p>` : ''}` : '<p class="pd-empty">Este tipo de día aún no tiene comidas.</p>'}</div>`;
    }).join('');
    const noteOf = (k) => String((a.distNotes && a.distNotes[k] != null) ? a.distNotes[k] : DIST_NOTES[k]).trim();
    const notes = [['org', 'Cómo organizarte'], ['tip', 'Tip']].filter(([k]) => noteOf(k) || edNotes)
      .map(([k, l]) => noteSpot(edNotes, `distNotes.${k}`, l, `Distribución › recuadro «${l}»`, noteOf(k) ? `<b>${l}.</b> ${nl(noteOf(k))}` : '', 'pd-note')).join('');
    // 5 · Resumen del seguimiento semanal: desde la semana inicial hasta la actual
    const cw = currentWeek(a), cfg = cfgOf(a), ks = Array.from({ length: cw + 1 }, (_, k) => k);
    const withAvg = ks.filter((k) => weekAvg(a, k) != null), any = withAvg.some((k) => weekWeights(a, k).length) || ks.some((k) => weekSteps(a, k) != null || SCALES.some(([f]) => weekField(a, k, f).avg != null));
    const p0 = weekAvg(a, 0), kLast = withAvg.length ? withAvg[withAvg.length - 1] : null, pL = kLast != null ? weekAvg(a, kLast) : null;
    const sc = (k, f) => { const v = weekField(a, k, f).avg; return v != null ? fmt(v, 1) : '—'; };
    const seg = any ? `${infoTableHtml(kvTable(docSegInfo(a)))}
      <div class="pd-scroll"><table class="pd-wk"><thead><tr><th>Semana</th><th>Inicio</th><th>Etapa</th><th>Peso (kg)</th><th>Meta</th><th>% logrado</th><th>Estado</th><th>Pasos</th>${SCALES.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
        ${ks.map((k) => { const avg = weekAvg(a, k), b = buscado(a, k), l = logrado(a, k), st = status(a, k), steps = weekSteps(a, k);
          return `<tr><td><b>${esc(weekLabel(a, k))}</b></td><td>${fmtDate(weekStart(a, k), true)}</td><td>${esc(weekEtapa(a, k))}</td><td>${avg != null ? fmt(avg, 2) : '—'}</td><td>${isBase(a, k) ? '' : metaTxt(a, k)}</td><td>${l != null ? fmtS(l) + '%' : '—'}</td><td><span class="pd-pill ${st.key}">${esc(st.label)}</span></td><td>${steps != null ? fmt(steps) : '—'}</td>${SCALES.map(([f]) => `<td>${sc(k, f)}</td>`).join('')}</tr>`; }).join('')}
      </tbody></table></div>
      `
      : '<p class="pd-empty">Aún no hay registros de seguimiento.</p>';
    // Nota para el coach (no se imprime): en la vista previa va bajo la hoja, fuera de ella, para no ocupar lugar en la página.
    const segNote = any ? `<p class="pg-aside pd-screen-only"><span class="pd-screen-tag">No se imprime</span> Peso: promedio de los días registrados en la semana. % logrado: frente al promedio de los 7 días anteriores; si faltan pesajes se calcula con los que hay y el estado dice «Faltan pesajes» o «Faltan datos» (es una referencia). En las etapas de pérdida la meta es un rango de pérdida semanal: bajo el rango, lento; dentro, adecuado; sobre el rango, rápido. La semana 1 de una pérdida o ganancia es de ajuste y no se evalúa; la ganancia de masa muscular se evalúa al mes (4 semanas) y la recuperación post competencia, con el aumento acumulado. Escalas (0-5): promedio de los días anotados; en Estrés el valor alto es el desfavorable.</p>` : '';
    // Fibra diaria: hoja en blanco por ahora (solo su título).
    const fibraHtml = '';
    const sec = (n, title, html, brk = true, key = '') => `<section class="pd-sec${brk ? ' pd-break' : ''}"${key ? ` id="pd-sec-${key}"` : ''}><div class="pd-sec-title"><span>${n}</span>${title}${key ? '<a class="pd-back" href="#pd-indice">Volver al índice</a>' : ''}</div>${html}</section>`;
    const cover = `<header class="pd-cover"><div><div class="pm-eyebrow">Planificación nutricional</div><h1>${esc(a.q.nombre || 'Atleta')}</h1></div>
        <div class="pd-meta">Generada el ${fmtDate(todayISO())}<br>${a.dayTypes.map((d) => esc(d.name)).join(' · ')}</div></header>`;
    const secs = docSecs(a), num = (k) => (secs.find((x) => x.key === k) || {}).n;
    // Índice: los apartados que se imprimen y, dentro de la minuta, cada tipo de día.
    const subs = { min: docMinDays(a), por: docPorDays(a) }, subL = { min: 'Minuta', por: 'Plan de alimentación' };
    const tocItems = secs.flatMap((x) => [{ k: subs[x.key] ? `${x.key}:${(subs[x.key][0] || {}).id}` : x.key, id: `pd-sec-${x.key}`, n: x.n, label: x.title }]
      .concat((subs[x.key] || []).map((dt) => ({ k: `${x.key}:${dt.id}`, id: `pd-${x.key}-${dt.id}`, sub: true, label: `${subL[x.key]} · ${dt.name}` }))));
    const tocHtml = (link) => `<nav class="pd-toc" id="pd-indice" aria-label="Índice"><h2 class="pd-toc-h">Índice</h2><p class="pd-toc-note">${sheets ? 'En el PDF, cada línea lleva el número de su hoja y te lleva a ella. Al pie de cada hoja, «Volver al índice» te trae de vuelta aquí.' : 'Toca un apartado para ir a él; «Volver al índice» te trae de vuelta aquí.'}</p>
      <ol>${tocItems.map((e) => `<li${e.sub ? ' class="sub"' : ''}>${link(e, `${e.sub ? '' : `<span class="pd-toc-n">${e.n}</span>`}<span>${esc(e.label)}</span>`)}</li>`).join('')}</ol></nav>`;
    if (sheets) {
      // Vista previa hoja por hoja (vertical para Planificación, Calendario, Distribución y Seguimiento; horizontal para cada minuta).
      // Se ven todos los apartados; cada uno lleva su casilla «Imprimir». Los que no se imprimen quedan atenuados y sin número,
      // y la portada va en la primera hoja que sí se imprime, igual que en el PDF.
      const N = (k) => num(k) || '–';
      const pick = (k, label) => { const on = docOn(a, k);
        return `<label class="mn-pick no-print${on ? '' : ' off'}"><input type="checkbox" data-action="docPart" data-k="${esc(k)}" ${on ? 'checked' : ''} aria-label="Imprimir ${esc(label)}"><span class="box" aria-hidden="true"></span><b>${on ? 'Se imprime' : 'No se imprime'}</b><span class="mn-pick-l">${esc(label)}</span></label>`; };
      const part = (k, label, inner) => `<div class="mn-part${docOn(a, k) ? '' : ' is-off'}${/^(min|por):/.test(k) ? ' is-land' : ''}" data-part="${esc(k)}">${pick(k, label)}${inner}</div>`;
      // Cada hoja mide lo mismo que en el PDF (A4 a 96 ppp: 794 × 1123 px vertical, 1123 × 794 horizontal) con sus márgenes y
      // su pie; todas a la misma escala (--ps). Lo que no cabe pasa a otra hoja igual (paginatePreview).
      const foot = `<div class="pg-foot"><span class="pg-ft">Planificación nutricional · ${esc(a.q.nombre || 'Atleta')}</span><button type="button" class="pg-back" data-action="docJump" data-k="indice">Volver al índice</button><span class="pg-n"></span></div>`;
      const frame = (html, land = false) => `<div class="mn-sheet pg-wrap ${land ? 'pg-l' : 'pg-p'}"><div class="mn-paper pg${land ? ' mn-land' : ''}"><div class="pg-body">${html}</div>${foot}</div></div>`;
      const sheet = (k, html) => frame(html);
      const front = `<div class="mn-part mn-front" data-part="indice">${frame(`${cover}${secs.length ? tocHtml((e, inner) => `<button type="button" data-action="docJump" data-k="${esc(e.k)}">${inner}<span class="pd-toc-pg" data-k="${esc(e.k)}"></span></button>`) : ''}`)}</div>`;
      const porAll = porDays(a), porHead = docPorDays(a)[0] || porAll[0];
      const por = porAll.map((dt) => part(`por:${dt.id}`, `Plan de alimentación · ${dt.name}`, frame(porSheet(a, dt, dt === porHead ? `<div class="pd-sec-title"><span>${N('por')}</span>Plan de alimentación</div>` : ''), true))).join('');
      const minHead = (docMinDays(a)[0] || a.dayTypes[0] || {}).id;
      const land = a.dayTypes.map((dt) => {
        const k = `min:${dt.id}`, pm = minutaMeals(dt), t = menuTargets(a, dt), tot = dayTotals(dt);
        const head = `${dt.id === minHead ? `<div class="pd-sec-title"><span>${N('min')}</span>Minuta ejemplo</div>` : ''}<div class="pm-head"><div><div class="pm-eyebrow">Minuta ejemplo</div><h2 class="pd-h">${esc(dt.name)}</h2></div>
          ${(pm.length && mac) || anyCurOpt(a, pm) ? `<div class="pm-targets">${pm.length && mac ? `${tgtTxt(t, true)}<br>Menú (opciones ★): ${fmt(tot.kcal)} kcal · P ${fmt(tot.p)} · C ${fmt(tot.c)} · G ${fmt(tot.g)}` : ''}${anyCurOpt(a, pm) ? `<div class="mg-legend"><span class="mg-cur">${CUR_SHORT}</span>${CUR_HEAD_NOTE}</div>` : ''}</div>` : ''}</div>`;
        const body = pm.length ? minutaGridHTML(dt, pm, imgOf, mac, edNotes ? { base: `dayTypes.${a.dayTypes.indexOf(dt)}` } : null) : '<p class="pd-empty">Este tipo de día aún no tiene opciones con alimentos en el Menú diario.</p>';
        return part(k, `Minuta · ${dt.name}`, frame(`<div class="mg-fit pm-scheme" style="${schemeStyle(dayScheme(dt))}">${head}${body}</div>`, true));
      }).join('');
      return front + part('planif', 'Planificación', sheet('planif', sec(N('planif'), 'Planificación', planif, false)))
        + part('cal', 'Calendario de alimentación', sheet('cal', sec(N('cal'), 'Calendario de alimentación', calHtml, false)))
        + por + land
        + part('fibra', 'Fibra diaria', sheet('fibra', sec(N('fibra'), 'Fibra diaria', fibraHtml, false)))
        + part('compras', 'Lista de compras', sheet('compras', sec(N('compras'), 'Lista de compras', shopSheet(a, true), false)))
        + part('inter', 'Intercambio de porciones', sheet('inter', sec(N('inter'), 'Intercambio de porciones', exchangeDocHtml(a), false)))
        + part('dist', 'Distribución de las comidas', sheet('dist', sec(N('dist'), 'Distribución de las comidas', dist + notes, false)))
        + part('seg', 'Resumen del seguimiento semanal', sheet('seg', sec(N('seg'), 'Resumen del seguimiento semanal', seg, false)) + segNote);
    }
    // Documento para imprimir (respaldo en HTML si no se puede generar el PDF): solo los apartados marcados.
    const porHtml = docPorDays(a).map((dt, i) => `<div class="pf-page${i ? ' pd-break' : ''}" id="pd-por-${esc(dt.id)}">${porSheet(a, dt)}</div>`).join('');
    const html = { planif, cal: calHtml, por: porHtml, min: minutas, fibra: fibraHtml, compras: shopSheet(a, true), inter: exchangeDocHtml(a), dist: dist + notes, seg };
    return cover + tocHtml((e, inner) => `<a href="#${esc(e.id)}">${inner}</a>`) + secs.map((x) => sec(x.n, x.title, html[x.key], true, x.key)).join('');
  }
  // Minuta horizontal en HTML para la vista previa: misma estructura que el PDF (fila por comida, columna por opción).
  // Nota que se imprime, editable en la vista previa de «Descargar planificación» (modo «Editar notas», T.docNotes).
  // ed: true en ese modo. path: dato donde se guarda (el mismo del Menú diario o la Distribución). Sin texto, en modo
  // edición se ve «+ label» para agregarla; fuera de ese modo, una nota vacía no se muestra.
  function noteSpot(ed, path, label, where, html, cls = '') {
    if (!ed) return html ? `<div class="${cls}">${html}</div>` : '';
    return `<div class="${cls} nt-edit${html ? '' : ' nt-add'}" role="button" tabindex="0" data-action="editNote" data-p="${esc(path)}" data-l="${esc(label)}" data-w="${esc(where)}" title="Editar: ${esc(label)} (se guarda en ${esc(where)})">${html || `+ ${esc(label)}`}</div>`;
  }
  function minutaGridHTML(dt, pm, imgOf, mac = true, ed = null) {
    // Una sola cuadrícula: la columna de los tiempos de comida toma el ancho del título más largo y el resto queda para las opciones.
    // Cada opción es una tarjeta, como en el Recetario, con la imagen arriba de todo (miniatura centrada) o, si así la minuta no
    // cabe en una hoja, junto al título de la opción (clase mg-side de la hoja): los alimentos van debajo, con todo el ancho de
    // la tarjeta. fitPreviewSheets elige, igual que el PDF.
    const rows = pm.map(({ m, opts }, i) => {
      const cells = opts.map((o, k) => {
        const ot = optTotals(o), src = optImage(o), img = src ? imgOf(src) || '' : '', cur = isCurOpt(A(), m, o);
        const pr = optPrint(o), row = ([n, c]) => `<tr><td>${esc(n)}</td><td${c ? '' : ' class="mg-miss"'}>${esc(c ? qtyKeep(c) : '—')}</td></tr>`;
        const foods = pr.steps ? '' : pr.foods.map(row).join('');
        const steps = pr.steps ? pr.steps.map((x) => `<div class="mg-step">${esc(stepHead(x))}</div><table class="mg-ft"><tbody>${x.srcs.map(row).join('')}</tbody></table>`).join('') : '';
        return `<div class="mg-opt${cur ? ' is-cur' : ''}${img ? ' has-img' : ''}">${img ? `<img class="mg-img" src="${img}" alt="">` : ''}
          <div class="mg-hd">${cur ? `<div class="mg-on is-cur"><span class="mg-cn">Opción ${k + 1} </span><span class="mg-cur"><span class="mg-cn">Opción ${k + 1} · </span>${CUR_SHORT}</span></div>` : `<div class="mg-on">Opción ${k + 1}</div>`}${o.title ? `<div class="mg-dish">${esc(o.title)}</div>` : ''}</div>
          <div class="mg-ls">${pr.steps ? steps : `<table class="mg-ft"><tbody>${foods}</tbody></table>`}</div>
          ${mac ? `<div class="mg-tot">${pr.steps ? 'Referencia: ' : ''}${fmt(ot.kcal)} kcal · P ${fmt(ot.p, 1)} g · C ${fmt(ot.c, 1)} g · G ${fmt(ot.g, 1)} g</div>` : ''}
          ${noteSpot(ed, ed ? `${ed.base}.meals.${dt.meals.indexOf(m)}.options.${m.options.indexOf(o)}.notes` : '', 'Notas de la opción', `Menú diario › ${String(m.name || '').trim() || `Comida ${i + 1}`} › Opción ${m.options.indexOf(o) + 1}`, o.notes ? `<b>Notas:</b> ${esc(o.notes).replace(/\n/g, '<br>')}` : '', 'mg-notes')}</div>`;
      }).join('');
      return `<div class="mg-row"><div class="mg-meal"><b>${esc(String(m.name || '').trim() || `Comida ${i + 1}`)}</b>${m.time ? `<span>${esc(m.time)}</span>` : ''}</div>
        <div class="mg-opts" style="grid-template-columns:repeat(${opts.length},minmax(0,1fr))">${cells}</div></div>`;
    }).join('');
    return `<div class="mg-grid">${rows}</div>` + noteSpot(ed, ed ? `${ed.base}.notes` : '', 'Notas generales del día', `Menú diario › ${dt.name} › Notas generales del día`, dt.notes ? `<b>Notas generales:</b> ${esc(dt.notes).replace(/\n/g, '<br>')}` : '', 'mg-notes mg-day');
  }
  // Hojas A4 a 96 ppp con los márgenes del PDF (40 pt arriba, 46 pt abajo, 36 pt a los lados): vertical 794 × 1123 px y
  // horizontal 1123 × 794 px. Todas se ven a la misma escala (--ps): la que hace caber una hoja horizontal en el ancho
  // disponible, nunca más grande que el tamaño real.
  const LAND_PX = { w: 1123, h: 794, avail: 794 - 53 - 61 };
  function scalePreviewSheets() {
    const box = document.getElementById('minuta-preview'); if (!box) return;
    box.style.setProperty('--ps', Math.min(1, box.clientWidth / LAND_PX.w));
  }
  // Igual que en el PDF: letra e imagen más grandes con las que la minuta completa cabe en la hoja.
  function fitPreviewSheets() {
    document.querySelectorAll('#minuta-preview .mn-land').forEach((el) => {
      const fit = el.querySelector('.mg-fit'); if (!fit) return;
      const hasImg = !!fit.querySelector('.mg-img');
      const ok = (f, ih, md) => { el.style.setProperty('--mg-fs', f); el.style.setProperty('--mg-ih', ih); el.classList.toggle('mg-side', md === 'side'); return fit.offsetHeight <= LAND_PX.avail; };
      for (const [md, ih, fonts] of MINUTA_FITS) {
        if ((md === 'none') === hasImg) continue;
        let lo = 0, hi = fonts.length - 1, best = -1;
        while (lo <= hi) { const mid = (lo + hi) >> 1; if (ok(fonts[mid], ih, md)) { best = mid; hi = mid - 1; } else lo = mid + 1; }
        if (best >= 0) { ok(fonts[best], ih, md); return; }
      }
      // Ni con la letra mínima (7) cabe en una hoja: como en el PDF, continúa en otra hoja horizontal con letra 8 (las imágenes
      // no se quitan: van como miniatura junto al título, minutaLast). paginatePreview pasa las comidas que no caben a la hoja siguiente.
      ok(...minutaLast(hasImg));
    });
  }
  // Lo que no cabe en una hoja pasa a otra igual, con los criterios del PDF: un título no queda solo al pie (PG_KEEP), una fila
  // de tabla no se parte y la tabla repite su encabezado, una etapa de la Planificación o un mes del calendario no se parten si
  // caben enteros en una hoja (PG_WHOLE) y en una grilla (meses de a tres) se corta al comienzo de una fila.
  const PG_KEEP = '.pd-sec-title,.pm-head,.pd-stage-h,.mg-step,tr.shop-g,tr.shop-kw,.pd-toc-h,.pd-toc-note,.pd-qa-t,.pd-qa-q,.ix-d-rh';
  const PG_SPLIT = '.pg-body,.pd-sec,.mg-fit,.mg-grid,.pd-day,.pd-scroll,.pd-cal,.pd-stage,.pd-goals,.pd-toc,.pd-toc ol,.pd-qa,.pd-qa-i,.ix-d,.ix-d-rec,.pf';
  const PG_WHOLE = '.pd-stage:not(.pd-flow),.pd-day:not(.shop-sheet),.mg-row,.pd-ex-cols,.pd-cal-m,.pm-head,.pd-qa-i:not(.pd-flow),.ix-d-step,.ix-d-pair,.ix-d-irow,.ix-d-sos';
  let pgTol = 1; // 1 px de la hoja, en la escala de la pantalla
  // Caja de un elemento; una fila de la minuta (.mg-row) no tiene caja propia (display: contents): se miden sus hijos.
  function pgRect(el) {
    if (getComputedStyle(el).display !== 'contents') return el.getBoundingClientRect();
    let t = Infinity, b = -Infinity;
    [...el.children].forEach((k) => { const r = pgRect(k); if (r.bottom > r.top) { t = Math.min(t, r.top); b = Math.max(b, r.bottom); } });
    return t === Infinity ? { top: 0, bottom: 0 } : { top: t, bottom: b };
  }
  function pgSplit(el, lim, force) {
    // .pg-body tiene el alto de la hoja (lo que sobra queda oculto): cuenta hasta dónde llega su contenido.
    const lc = el.classList.contains('pg-body') ? el.lastElementChild : null;
    if (pgRect(lc || el).bottom <= lim + pgTol) return null;
    const tbl = el.tagName === 'TABLE', box = tbl ? el.tBodies[0] : el;
    if (!box || !(tbl || el.matches(PG_SPLIT)) || (!force && el.matches(PG_WHOLE))) return 'all';
    const kids = [...box.children], R = pgRect;
    let i = kids.findIndex((k) => R(k).bottom > lim + pgTol);
    if (i < 0) return null;
    let r = pgSplit(kids[i], lim, force && i === 0), from = i + 1;
    if (r === 'all' || r === null) {
      r = null; from = i;
      const top = R(kids[i]).top; while (from > 0 && Math.abs(R(kids[from - 1]).top - top) < 2) from--; // misma fila de una grilla
      while (from > 0 && kids[from - 1].matches(PG_KEEP)) from--;
      if (from === 0) { if (!force) return 'all'; from = 1; } // la primera cosa de la hoja no se mueve (quedaría en un ciclo)
    }
    const rest = el.cloneNode(false); rest.removeAttribute('id');
    // Una grilla (comidas de la minuta, meses del calendario) conserva el ancho de sus columnas en las dos hojas.
    const gc = getComputedStyle(el); if (gc.display === 'grid') { el.style.gridTemplateColumns = gc.gridTemplateColumns; rest.style.gridTemplateColumns = gc.gridTemplateColumns; }
    let rb = rest;
    if (tbl) {
      const cg = el.querySelector(':scope > colgroup'), shop = el.classList.contains('shop-t'); if (cg) rest.append(cg.cloneNode(true));
      // Lista de compras: como en el PDF, la hoja siguiente no repite los títulos de las columnas (quedan ocultos, solo dan el
      // ancho) sino el del tiempo de comida que continúa.
      if (el.tHead) { const th = el.tHead.cloneNode(true); if (shop) th.classList.add('pg-ghost'); rest.append(th); }
      rb = document.createElement('tbody'); rest.append(rb);
      if (shop && !r && kids[from] && !kids[from].matches('.shop-g')) { const g = kids.slice(0, from).reverse().find((k) => k.matches('.shop-g')); if (g) rb.append(g.cloneNode(true)); }
    }
    if (r) rb.append(r);
    kids.slice(from).forEach((k) => rb.append(k));
    return rest;
  }
  function paginatePreview() {
    const box = document.getElementById('minuta-preview'); pgTol = Math.max(0.2, parseFloat(box && box.style.getPropertyValue('--ps')) || 1);
    document.querySelectorAll('#minuta-preview .pg-wrap').forEach((first) => {
      let cur = first, n = 0;
      while (cur && n++ < 40) {
        const body = cur.querySelector('.pg-body'), br = body.getBoundingClientRect();
        const rest = pgSplit(body, br.top + br.height, true);
        if (!rest || rest === 'all') break;
        const nw = cur.cloneNode(false), pg = cur.querySelector('.pg').cloneNode(false);
        pg.append(rest, cur.querySelector('.pg-foot').cloneNode(true)); nw.append(pg); cur.after(nw); cur = nw;
      }
    });
    // Número de cada hoja (solo las que se imprimen, como en el PDF) y, en el índice, la hoja de cada apartado.
    const all = [...document.querySelectorAll('#minuta-preview .pg-wrap')], on = all.filter((w) => !w.closest('.mn-part.is-off'));
    all.forEach((w) => { const i = on.indexOf(w), n = w.querySelector('.pg-n'), b = w.querySelector('.pg-back');
      if (n) n.textContent = i < 0 ? 'No se imprime' : `${i + 1} / ${on.length}`; if (b) b.hidden = i < 1; });
    document.querySelectorAll('#minuta-preview .pd-toc-pg').forEach((s) => {
      const w = document.querySelector(`#minuta-preview .mn-part[data-part="${CSS.escape(s.dataset.k)}"] .pg-wrap`), i = on.indexOf(w);
      s.textContent = i < 0 ? '' : String(i + 1);
    });
  }
  function layoutPreviewSheets() { scalePreviewSheets(); fitPreviewSheets(); paginatePreview(); }
  // Los cortes dependen de la letra: si Inter termina de cargar después de dibujar, se vuelve a dibujar la vista previa.
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => { if (document.getElementById('minuta-preview')) render(); });
  // ---- La planificación se descarga en PDF (hojas A4, texto real y seleccionable) ----
  // El generador de PDF (pdfmake) pesa ~2 MB: se carga solo al pulsar el botón, la primera vez.
  const PDF_LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/pdfmake.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/vfs_fonts.js'];
  let pdfLibP = null;
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('No se pudo cargar ' + src)); }; document.head.appendChild(s); });
  function loadPdfLib() {
    if (!pdfLibP) pdfLibP = (async () => { for (const u of PDF_LIBS) await loadScript(u); if (!window.pdfMake || !window.pdfMake.vfs) throw new Error('pdfmake no disponible'); return window.pdfMake; })().catch((e) => { pdfLibP = null; throw e; });
    return pdfLibP;
  }
  // Imagen lista para el PDF: data URL en JPEG o PNG (otros formatos se convierten a JPEG). null si no se puede leer.
  async function pdfImage(v) {
    try {
      const d = await inlineImage(v); if (!d) return null;
      if (/^data:image\/(jpeg|jpg|png)[;,]/i.test(d)) return d;
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = d; });
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/jpeg', 0.88);
    } catch { return null; }
  }
  // La letra del PDF (Roboto de pdfmake) no trae las fracciones ⅓ ⅔ ⅛ ⅜ ⅝ ⅞: salían como un cuadrado. Antes de armar el
  // archivo se escriben 1/3, 2/3… («1⅓» → «1 1/3»). ½, ¼ y ¾ sí están en la letra y no cambian.
  const PDF_FR = { '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };
  function pdfGlyphs(def) {
    const has = /[⅓⅔⅛⅜⅝⅞]/, seen = new Set();
    const fix = (s) => s.replace(/(\d)?([⅓⅔⅛⅜⅝⅞])/g, (m, d, f) => (d ? d + ' ' : '') + PDF_FR[f]);
    const walk = (o) => {
      if (!o || typeof o !== 'object' || seen.has(o) || ArrayBuffer.isView(o) || o instanceof ArrayBuffer) return; seen.add(o);
      // Las claves con «_» son de pdfmake (las agrega al armar un documento con los mismos nodos): no se recorren.
      Object.keys(o).forEach((k) => { if (k[0] === '_') return; const v = o[k]; if (typeof v === 'string') { if (has.test(v)) o[k] = fix(v); } else walk(v); });
    };
    walk(def); return def;
  }
  const pdfBlob = (pdfMake, def) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error('El PDF tardó demasiado en generarse')), 45000);
    try { pdfMake.createPdf(pdfGlyphs(def)).getBlob((b) => { clearTimeout(to); res(b); }); } catch (e) { clearTimeout(to); rej(e); }
  });
  // ---- Piezas comunes de los PDF (planificación completa y minuta del cliente) ----
  function pdfKit() {
    const ACC = DOC.accInk, BAR = DOC.acc, W = 523;
    const str = (v) => String(v == null ? '' : v);
    const rule = (w, c, mt, mb) => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: W, y2: 0, lineWidth: w, lineColor: c }], margin: [0, mt, 0, mb] });
    const head = (eyebrow, title, right) => ({ columns: [{ width: '*', stack: [{ text: eyebrow, style: 'eyebrow' }, { text: title, style: 'h2', margin: [0, 1, 0, 0] }] }, { width: 'auto', text: right || '', style: 'meta', alignment: 'right', margin: [0, 6, 0, 0] }], columnGap: 12 });
    const dayHead = (eyebrow, title, right) => [head(eyebrow, title, right), rule(1.2, '#111', 5, 8)];
    const secTitle = (n, t, brk, id) => Object.assign({ table: { widths: [2, '*'], body: [[{ text: '', fillColor: BAR }, Object.assign({ text: [{ text: String(n), color: ACC }, `   ${t}`], style: 'sec', fillColor: DOC.fill, margin: [4, 3, 0, 3] }, id ? { id } : {})]] }, layout: 'noBorders', margin: [0, brk ? 0 : 14, 0, 12] }, brk ? { pageBreak: 'before' } : {});
    const lines = { hLineWidth: (i) => (i === 0 ? 0 : 0.5), vLineWidth: () => 0, hLineColor: () => '#e3e3e3', paddingLeft: () => 4, paddingRight: () => 4, paddingTop: () => 3, paddingBottom: () => 3 };
    const th = (t, al) => ({ text: t, style: 'th', fillColor: '#f3f3f3', alignment: al || 'left' });
    const box = (content, mt = 6) => ({ table: { widths: ['*'], body: [[Object.assign({ fillColor: DOC.soft, margin: [3, 2, 3, 2] }, content)]] }, layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => DOC.line, vLineColor: () => DOC.line }, margin: [0, mt, 0, 0] });
    const empty = (t) => ({ text: t, italics: true, color: '#666', fontSize: 8.5, margin: [0, 0, 0, 6] });
    return { ACC, BAR, W, str, rule, head, dayHead, secTitle, lines, th, box, empty };
  }
  // Comidas de un tipo de día (solo las opciones con alimentos) y sus notas generales.
  function pdfDayMeals(kit, dt, pm, imgOf) {
    const { str, rule, lines, th } = kit, out = [], sc = dayScheme(dt), BAR = sc.c;
    const box = (content, mt = 6) => ({ table: { widths: ['*'], body: [[Object.assign({ fillColor: sc.soft2, margin: [3, 2, 3, 2] }, content)]] }, layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => sc.line, vLineColor: () => sc.line }, margin: [0, mt, 0, 0] });
    const optBlock = (m, o, i, k) => {
      const ot = optTotals(o), src = optImage(o), img = src ? imgOf(src) || null : null;
      const foods = o.foods.filter((l) => l.foodId || str(l.foodName).trim()).map((l) => { const x = lineCalc(l); return [str(x.f ? x.f.name : l.foodName), str(lineQty(l)) || '—']; });
      const stack = [{ text: `Opción ${k + 1}${o.title ? ' — ' + o.title : ''}`, bold: true, fontSize: 9.5, margin: [0, 0, 0, 5] }];
      if (img) stack.push({ image: img, fit: [210, 135], margin: [0, 0, 0, 6] });
      stack.push({ table: { headerRows: 1, widths: ['*', '*'], body: [[th('Alimento'), th('Cantidad')]].concat(foods) }, layout: lines, fontSize: 8.5 });
      stack.push(box({ text: [{ text: 'Aporte total    ', style: 'eyebrow', color: sc.ink }, { text: `${fmt(ot.kcal)} kcal`, bold: true }, `     Proteína ${fmt(ot.p, 1)} g     Carbohidratos ${fmt(ot.c, 1)} g     Grasa ${fmt(ot.g, 1)} g`], fontSize: 8.5 }));
      if (o.notes) stack.push({ text: [{ text: 'Notas: ', bold: true }, str(o.notes)], fontSize: 8.5, color: '#333', margin: [0, 5, 0, 0] });
      return { table: { widths: ['*'], body: [[{ stack }]] }, layout: { hLineWidth: () => 1, vLineWidth: (j) => (j === 0 ? 4 : 1), hLineColor: () => BAR, vLineColor: () => BAR, paddingLeft: () => 10, paddingRight: () => 10, paddingTop: () => 8, paddingBottom: () => 8, fillColor: () => sc.soft }, margin: [0, 0, 0, 12] };
    };
    pm.forEach(({ m, opts }, i) => {
      // Título de la comida (como en el Menú diario) en una banda oscura, bien distinta de sus opciones.
      const title = [{ table: { widths: ['*'], body: [[{ fillColor: sc.band, margin: [5, 3, 5, 3], columns: [
        { width: '*', text: str(m.name).trim() || `Comida ${i + 1}`, bold: true, color: '#fff', fontSize: 11 },
        { width: 'auto', text: str(m.time), bold: true, color: sc.light, fontSize: 9, margin: [0, 2, 0, 0] }], columnGap: 10 }]] }, layout: 'noBorders', margin: [0, 6, 0, 9] }];
      // El título de la comida no se separa de su primera opción al cambiar de hoja.
      opts.forEach((o, k) => out.push({ unbreakable: true, stack: (k === 0 ? title : []).concat([optBlock(m, o, i, k)]) }));
    });
    if (dt.notes) out.push(rule(0.5, '#ccc', 2, 6), { text: [{ text: 'Notas generales\n', bold: true }, str(dt.notes)], fontSize: 8.5, color: '#333', margin: [0, 0, 0, 8] });
    return out;
  }
  // Minuta en una hoja horizontal: una fila por comida (tiempo de comida a la izquierda) y una columna por opción.
  // Letra e imágenes se ajustan para que la minuta completa quepa en una hoja, según cuántas comidas y opciones tenga:
  // se prueban tamaños de mayor a menor y se usa el primero que el generador confirma que ocupa una sola hoja.
  const PDF_LAND_W = 770; // ancho útil de A4 horizontal con los márgenes del documento
  // Tamaños que se prueban para que la minuta quepa en una hoja, de mayor a menor: [modo, alto de la imagen (pt), letras].
  // 'top': la imagen arriba de todo en cada tarjeta (miniatura centrada); 'side': junto al título de la opción, con los alimentos
  // debajo a todo el ancho (suma poco alto), solo si con la imagen arriba la minuta no cabe en una hoja. Las imágenes nunca se
  // quitan. 'none': minuta sin imágenes. La letra nunca baja de 7 (pedido del usuario: mejor más hojas que letra ilegible).
  const MINUTA_FITS = [['top', 72, [9.5, 9, 8.5, 8]], ['top', 58, [9.5, 9, 8.5, 8]], ['top', 46, [9, 8.5, 8, 7.5]], ['top', 38, [8.5, 8, 7.5]],
    ['side', 44, [9.5, 9, 8.5, 8, 7.5]], ['side', 36, [9, 8.5, 8, 7.5, 7]], ['side', 30, [8.5, 8, 7.5, 7]], ['side', 24, [8, 7.5, 7]],
    ['none', 0, [9.5, 9, 8.5, 8, 7.5, 7]]];
  // Si nada cabe en una hoja con letra 7: [letra, imagen, modo]. La minuta sigue en otra hoja horizontal con letra 8 (ya ocupa
  // 2 hojas: achicar más no sirve) y, si tiene imágenes, con la miniatura junto al título.
  const minutaLast = (hasImg) => (hasImg ? [8, 36, 'side'] : [8, 0, 'none']);
  function minutaGridData(kit, pm, imgOf) {
    const { str } = kit;
    return pm.map(({ m, opts }) => ({ m, opts: opts.map((o) => { const pr = optPrint(o, str), src = optImage(o); return { o, ot: optTotals(o), img: src ? imgOf(src) || null : null, foods: pr.foods, steps: pr.steps, cur: isCurOpt(A(), m, o) }; }) }));
  }
  const MG = { MW: 92, GAP: 6 };
  // Tarjetas de la minuta: radio de las esquinas, espacio entre tarjetas, margen interior y grosor del borde (pt).
  const CARD = { R: 4, GAP: 6, PAD: 6, LW: 0.8 };
  // Ancho de la franja de tiempos de comida: el del título (u hora) más largo, para dejar el resto a las opciones.
  const mgMealW = (data, fs) => Math.round(Math.min(170, Math.max(52, Math.max(...data.map(({ m }) => Math.max(String(m.name || 'Comida 10').trim().length * (fs + 1.5) * 0.57, String(m.time || '').length * fs * 0.6))) + 14)));
  // Imagen recortada para llenar w × h (como object-fit: cover), con las esquinas redondeadas que se indiquen
  // [arriba izq., arriba der., abajo der., abajo izq.]. Va como SVG: pdfmake no redondea imágenes.
  function mgImgSvg(src, w, h, rr) {
    const W = +w.toFixed(2), H = +h.toFixed(2), [a, b, c, d] = rr.map((r) => Math.max(0, Math.min(r, W / 2, H / 2)));
    const arc = (r, x, y) => (r ? ` A${r},${r} 0 0 1 ${x},${y}` : '');
    const path = `M${a},0 H${W - b}${arc(b, W, b)} V${H - c}${arc(c, W - c, H)} H${d}${arc(d, 0, H - d)} V${a}${arc(a, a, 0)} Z`;
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><clipPath id="c"><path d="${path}"/></clipPath></defs><image x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" xlink:href="${src}" clip-path="url(#c)"/></svg>`, width: W, height: H };
  }
  // hs: alto de cada fila (medido con mk = true en fitMinutaPage); con él, cada tarjeta y cada tiempo de comida se dibujan como
  // un rectángulo redondeado del alto de su fila (un canvas que no suma altura). Sin hs (la minuta no cabe en una hoja), las
  // tarjetas van con el fondo de la celda, en esquina recta.
  function pdfMinutaGrid(kit, dt, data, fs, imgH, mac = true, mode = 'top', hs = null, mk = false) {
    const { str } = kit, sc = dayScheme(dt), MW = mgMealW(data, fs), AV = PDF_LAND_W - MW - 4 - 0.01, { R, GAP, PAD, LW } = CARD;
    const bg = (w, h, fill, line) => ({ canvas: [Object.assign({ type: 'rect', x: 0, y: 0, w, h: h - 0.2, r: R, color: fill }, line ? { lineColor: line, lineWidth: LW } : {})], margin: [0, 0, 0, -(h - 0.2)] });
    const mark = (id) => ({ id, canvas: [{ type: 'rect', x: 0, y: 0, w: 0, h: 0, color: '#ffffff' }] });
    const rows = data.map(({ m, opts }, i) => {
      const n = opts.length, cw = (AV - GAP * (n - 1)) / n, H = hs && hs[i];
      const cells = opts.map((d, k) => {
        const fill = d.cur ? sc.soft2 : sc.soft, line = d.cur ? sc.c : sc.line;
        // La imagen, recortada para llenar su recuadro: arriba de todo, centrada (1,4 : 1), o junto al título de la opción (1,25 : 1).
        // Al lado (side): la miniatura junto al título, a lo más el 38 % del ancho de la tarjeta (si no, el título no cabe).
        const img = !!(d.img && imgH), sm = mode === 'side', side = img && sm, inner = cw - 2 * PAD;
        const tw = side ? Math.min(Math.round(imgH * 1.25), Math.round(inner * 0.38)) : Math.min(inner, Math.round(imgH * 1.4)), th = side ? +(tw / 1.25).toFixed(2) : imgH;
        const st = [];
        if (H) st.push(bg(cw, H, fill, line));
        if (img && !side) st.push(Object.assign(mgImgSvg(d.img, tw, imgH, [3, 3, 3, 3]), { alignment: 'center', margin: [0, PAD, 0, 0] }));
        // Arriba: «Opción N» y el nombre de la comida (centrados bajo la imagen; con la miniatura al lado, a su derecha y alineados a
        // la izquierda); abajo, los alimentos con su cantidad en columnas separadas, con todo el ancho de la tarjeta.
        // La opción de la alimentación actual: en vez de «Opción N», una franja oscura «Opción N · Actual ajustada» en el mismo
        // renglón (sin sumar altura), y la tarjeta con un tinte más fuerte y el borde del color del día.
        // (La franja va como fondo del texto: el fondo de una celda se dibujaría debajo de la tarjeta y no se vería.)
        const al = sm ? 'left' : 'center';
        // Con la miniatura al lado (título más angosto): «Opción N» y la franja «Actual ajustada» a su lado, o debajo si no cabe.
        const band = (t) => ({ text: `\u00a0\u00a0${t.replace(/ /g, '\u00a0')}\u00a0\u00a0`, fontSize: fs, bold: true, color: '#ffffff', background: sc.band });
        const on = { text: `Opción ${k + 1}`, bold: true, color: sc.ink, fontSize: fs + 0.5 };
        const hd = [Object.assign(d.cur ? (sm ? { text: [on, ' ', band(CUR_SHORT)] } : band(`Opción ${k + 1} · ${CUR_SHORT}`)) : on, { alignment: al }, d.cur ? { lineHeight: 1.2 } : {})];
        if (d.o.title) hd.push({ text: d.o.title, bold: true, fontSize: fs + 0.5, alignment: al, margin: [0, 1, 0, 0] });
        const body = side ? [{ columns: [Object.assign(mgImgSvg(d.img, tw, th, [3, 3, 3, 3]), { width: tw }), { width: '*', stack: hd }], columnGap: 6 }] : hd;
        const ftable = (rows, mt) => ({ margin: [0, mt, 0, 0], table: { widths: ['*', 'auto'], body: rows.map(([nm, c]) => [{ text: nm, fontSize: fs }, { text: c ? qtyKeep(c) : '—', bold: true, fontSize: fs, alignment: 'right', color: c ? '#111' : '#999' }]) },
          layout: { hLineWidth: (j, node) => (j === 0 || j === node.table.body.length ? 0 : 0.5), vLineWidth: () => 0, hLineColor: () => sc.line, paddingLeft: () => 1, paddingRight: () => 1, paddingTop: () => 1, paddingBottom: () => 1 } });
        if (d.steps) d.steps.forEach((x) => { body.push({ text: stepHead(x), bold: true, color: sc.ink, fontSize: fs, alignment: 'left', margin: [0, 4, 0, 0] }); body.push(ftable(x.srcs, 1)); });
        else if (d.foods.length) body.push(ftable(d.foods, 4));
        if (mac) body.push({ text: `${d.steps ? 'Referencia: ' : ''}${fmt(d.ot.kcal)} kcal · P ${fmt(d.ot.p, 1)} g · C ${fmt(d.ot.c, 1)} g · G ${fmt(d.ot.g, 1)} g`, fontSize: fs - 0.5, bold: true, color: sc.ink, alignment: 'center', margin: [0, 3, 0, 0] });
        if (d.o.notes) body.push({ text: [{ text: 'Notas: ', bold: true }, str(d.o.notes)], fontSize: fs - 0.5, color: '#333', margin: [0, 2, 0, 0] });
        st.push({ stack: body, margin: [PAD, img && !side ? 4 : 5, PAD, 5] });
        return H ? { stack: st } : { stack: st, fillColor: fill };
      });
      const mealTxt = { margin: [4, 5, 4, 5], stack: [{ text: str(m.name).trim() || `Comida ${i + 1}`, bold: true, color: '#fff', fontSize: fs + 1.5, alignment: 'center' }, m.time ? { text: str(m.time), bold: true, color: sc.light, fontSize: fs, alignment: 'center', margin: [0, 2, 0, 0] } : ''] };
      const meal = H ? { stack: [bg(MW, H, sc.band), mealTxt] } : mk ? { stack: [mark(`mgm-${i}`), mealTxt], fillColor: sc.band } : { stack: [mealTxt], fillColor: sc.band };
      // Tarjetas con un espacio entre ellas: columnas [tarjeta, espacio, tarjeta…], sin líneas.
      const body = [];
      cells.forEach((c, k) => { if (k) body.push({ text: '' }); body.push(c); });
      const widths = []; cells.forEach((c, k) => { if (k) widths.push(GAP); widths.push(cw); });
      const opt = { table: { widths, body: [body] }, layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 } };
      return [meal, opt];
    });
    const tbl = (body, x) => Object.assign({ lineHeight: 1.05, table: { widths: [MW, '*'], dontBreakRows: !mk, body }, layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: (j) => (j ? 4 : 0), paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => MG.GAP } }, x);
    // Para medir (mk), cada fila va sola en su hoja, con una marca al comienzo y otra al final, y sin dontBreakRows (en una fila
    // que no se parte, pdfmake guarda posiciones relativas a la fila). El alto de una fila no depende de dónde quede.
    if (mk) return rows.flatMap((r, i) => [tbl([r], i ? { pageBreak: 'before' } : {}), mark(`mgm-e${i}`)]);
    const out = [tbl(rows)];
    if (dt.notes) out.push({ text: [{ text: 'Notas generales: ', bold: true }, str(dt.notes)], fontSize: fs, color: '#333', margin: [0, 4, 0, 0] });
    return out;
  }
  // Cuenta las hojas que ocupa un documento (para elegir el tamaño que deja la minuta en una sola hoja).
  const pdfPages = (pdfMake, def) => new Promise((res) => {
    try { pdfMake.createPdf(pdfGlyphs(def)).getBuffer((buf) => { let n = 0; const sstr = new TextDecoder('latin1').decode(buf); const re = /\/Type\s*\/Page(?!s)/g; while (re.exec(sstr)) n++; res(n || 1); }); } catch { res(99); }
  });
  // Alto de cada fila de la minuta (para dibujar las tarjetas redondeadas): cada fila se arma sola en una hoja con marcas al
  // comienzo y al final (mk) y se leen sus posiciones con pageBreakBefore. null si algo falla.
  const mgMeasure = (pdfMake, kit, nodes, n) => new Promise((res) => {
    const pos = {};
    const def = Object.assign(pdfDoc(kit, 't', 't', nodes), { pageOrientation: 'landscape', pageBreakBefore: (nd) => { if (nd.id && nd.id.startsWith('mgm-')) pos[nd.id] = nd.startPosition; return false; } });
    try {
      pdfMake.createPdf(pdfGlyphs(def)).getBuffer(() => {
        const hs = Array.from({ length: n }, (_, i) => { const a = pos[`mgm-${i}`], b = pos[`mgm-e${i}`]; return a && b && a.pageNumber === b.pageNumber ? b.top - a.top - MG.GAP : null; });
        res(hs.every((h) => h > 4) ? hs : null);
      });
    } catch { res(null); }
  });
  // Elige letra, imagen y modo para una hoja: makeNodes(fs, imgH, mode) devuelve el contenido completo de esa hoja (encabezado +
  // minuta); makeNodes(fs, imgH, mode, null, true), la minuta preparada para medir. → { fs, ih, mode, hs }.
  async function fitMinutaPage(kit, data, makeNodes) {
    const pdfMake = window.pdfMake, hasImg = data.some((d) => d.opts.some((o) => o.img)), last = minutaLast(hasImg);
    if (!pdfMake) return { fs: last[0], ih: last[1], mode: last[2], hs: null };
    const done = async (fs, ih, mode) => ({ fs, ih, mode, hs: await mgMeasure(pdfMake, kit, makeNodes(fs, ih, mode, null, true), data.length) });
    const fits = async (f, ih, md) => (await pdfPages(pdfMake, Object.assign(pdfDoc(kit, 't', 't', makeNodes(f, ih, md)), { pageOrientation: 'landscape' }))) === 1;
    for (const [md, ih, fonts] of MINUTA_FITS) {
      if ((md === 'none') === hasImg) continue;
      // búsqueda binaria: la letra más grande de este grupo que deja la minuta en una sola hoja
      let lo = 0, hi = fonts.length - 1, best = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (await fits(fonts[mid], ih, md)) { best = mid; hi = mid - 1; } else lo = mid + 1; }
      if (best >= 0) return done(fonts[best], ih, md);
    }
    return done(...last); // minuta muy extensa: continúa en otra hoja horizontal
  }

  const landRule = (w, c, mt, mb) => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: PDF_LAND_W, y2: 0, lineWidth: w, lineColor: c }], margin: [0, mt, 0, mb] });
  // Documento A4 con pie de página (texto a la izquierda, número de hoja a la derecha). Con índice (idx), desde la 2.ª hoja
  // el pie lleva al centro el enlace «Volver al índice».
  const pdfDoc = (kit, title, footerText, content, idx = false) => ({
    pageSize: 'A4', pageMargins: [36, 40, 36, 46],
    info: { title, author: 'PrepCoach' },
    footer: (cur, total) => ({ columns: [{ width: '*', text: footerText, alignment: 'left' }]
      .concat(idx && cur > 1 ? [{ width: 'auto', text: 'Volver al índice', linkToDestination: 'indice', bold: true, fontSize: 9, color: kit.ACC, decoration: 'underline', margin: [0, -1.5, 0, 0] }] : [])
      .concat([{ width: '*', text: `${cur} / ${total}`, alignment: 'right' }]), columnGap: 12, fontSize: 7.5, color: '#888', margin: [36, 16, 36, 0] }),
    defaultStyle: { font: 'Roboto', fontSize: 9, color: '#111', lineHeight: 1.15 },
    styles: { eyebrow: { fontSize: 8, bold: true, color: kit.ACC }, h1: { fontSize: 21, bold: true }, h2: { fontSize: 14, bold: true }, h3: { fontSize: 10.5, bold: true }, meta: { fontSize: 8, color: '#333' }, sec: { fontSize: 11, bold: true }, th: { fontSize: 7.5, bold: true } },
    content,
  });
  // Minuta de un solo tipo de día (la que descarga el cliente desde su portal).
  async function minutaPdfDef(a, dt, pm, imgOf) {
    const kit = pdfKit(), name = a.q.nombre || 'Atleta', t = menuTargets(a, dt), tot = dayTotals(dt), data = minutaGridData(kit, pm, imgOf), mac = docMac(a);
    const head = () => [
      { columns: [{ width: '*', stack: [{ text: `Minuta · ${kit.str(dt.name)}`, style: 'eyebrow', color: dayScheme(dt).ink }, { text: name, style: 'h1', margin: [0, 2, 0, 0] }] },
        { width: 'auto', text: minutaHeadRight(a, dt, pm, mac ? `${tgtTxt(t)}\nMenú (opciones principales): ${fmt(tot.kcal)} kcal · P ${fmt(tot.p)} · C ${fmt(tot.c)} · G ${fmt(tot.g)}` : ''), style: 'meta', alignment: 'right', margin: [0, 10, 0, 0] }], columnGap: 12 },
      landRule(2.5, dayScheme(dt).c, 5, 8)];
    const F = await fitMinutaPage(kit, data, (f, h, md, hs, mk) => (mk ? pdfMinutaGrid(kit, dt, data, f, h, mac, md, null, true) : head().concat(pdfMinutaGrid(kit, dt, data, f, h, mac, md))));
    return Object.assign(pdfDoc(kit, `Minuta ${dt.name} · ${name}`, `Minuta ${dt.name} · ${name}`, head().concat(pdfMinutaGrid(kit, dt, data, F.fs, F.ih, mac, F.mode, F.hs))), { pageOrientation: 'landscape' });
  }
  // Mismo contenido y orden que la vista previa (planDocBody), descrito para pdfmake.
  async function planPdfDef(a, imgOf) {
    const kit = pdfKit(), { W, str, rule, dayHead, secTitle, lines, th, box, empty } = kit, name = a.q.nombre || 'Atleta';
    // Tabla de datos bajo un título (misma estructura que infoTableHtml): nombres arriba, valores abajo.
    // Celda { v, sub }: segunda línea más chica; filas soft: letra normal (notas del día a día); note: nota bajo la tabla.
    const LINE = DOC.line, infoTable = (tb, mt = 5) => { if (!tb) return { text: '' };
      const cell = (v) => (isPlain(v) ? [str(v.v), { text: `\n${str(v.sub)}`, fontSize: 7.5, bold: false, color: '#555' }] : str(v));
      const t = { table: { headerRows: 1, dontBreakRows: true,
        widths: tb.w ? tb.w.map((n) => `${n}%`) : tb.head.map(() => '*'),
        body: [tb.head.map((h, i) => ({ text: str(h), fontSize: 7.5, bold: true, color: DOC.th, fillColor: DOC.fill, alignment: tb.right && tb.right[i] ? 'right' : 'left' }))]
          .concat(tb.rows.map((r, ri) => { const soft = (tb.soft || []).includes(ri); return r.map((v, i) => ({ text: cell(v), fontSize: soft ? 8 : 8.5, bold: !soft, color: soft ? '#333' : undefined, alignment: tb.right && tb.right[i] ? 'right' : 'left' })); })) },
        layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => LINE, vLineColor: () => LINE, paddingLeft: () => 5, paddingRight: () => 5, paddingTop: () => 3, paddingBottom: () => 3 } };
      return tb.note ? { margin: [0, mt, 0, 0], stack: [t, { text: str(tb.note), fontSize: 7.5, color: '#555', margin: [0, 2, 0, 0] }] } : Object.assign({ margin: [0, mt, 0, 0] }, t); };

    // 1 · Planificación: cada etapa con sus fechas, metas y objetivos
    const ds = docStages(a);
    const planif = ds.length ? ds.map((x) => [{ unbreakable: stageWhole(x), margin: [0, 0, 0, 12], stack: [
      { table: { widths: [22, 'auto', '*'], body: [[{ text: `E${x.n}`, bold: true, color: '#fff', fillColor: '#111', alignment: 'center', fontSize: 9 }, { text: str(x.s.tipo), bold: true, fontSize: 11 }, { text: x.range, alignment: 'right', color: '#333', fontSize: 9, margin: [0, 1, 0, 0] }]] },
        layout: { hLineWidth: (k) => (k === 1 ? 1 : 0), vLineWidth: () => 0, hLineColor: () => DOC.acc, paddingLeft: (k) => (k ? 6 : 3), paddingRight: () => 3, paddingTop: () => 3, paddingBottom: () => 3 } },
      ...stageTables(x).map((tb, i) => infoTable(tb, i ? 4 : 6)),
      x.objs.length ? { ol: x.objs.map((o) => ({ text: o, margin: [0, 0, 0, 3] })), margin: [4, 5, 0, 0], fontSize: 9.5 } : empty('Sin objetivos definidos para esta etapa.'),
    ] }, ...(x.qa && x.qa.length ? [
      // Cada pregunta va entera en una hoja, salvo que sea más larga que media hoja (entonces puede seguir en la siguiente).
      // El título «Preguntas y respuestas» va con la primera, para que no quede solo al pie de una hoja.
      ...x.qa.map((q, k) => ({ unbreakable: qaWhole(q), margin: [0, 0, 0, 7], stack: [...(k ? [] : [{ text: 'Preguntas y respuestas', bold: true, fontSize: 10.5, color: DOC.accInk, margin: [0, 0, 0, 5] }]), { text: `${k + 1}. ${q.q || 'Pregunta'}`, bold: true, fontSize: 9.5, margin: [0, 0, 0, 2] },
        ...q.a.map((t) => ({ text: t, fontSize: 9, lineHeight: 1.2, margin: [0, 0, 0, 3] })),
        ...(q.t ? [infoTable({ head: q.t.head.map(String), rows: q.t.rows.map((r) => q.t.head.map((_, c) => String(r[c] == null ? '' : r[c]))) }, 2)] : [])] }))] : [])]).flat() : [empty('Aún no se han definido etapas en Plan › Planificación.')];

    // 2 · Calendario de alimentación: los meses con días asignados, de a tres por fila
    const cd = calDocData(a);
    const calMonth = (ym) => ({ table: { widths: Array(7).fill('*'), body: [
        [{ text: cd.label(ym), colSpan: 7, bold: true, fontSize: 9, alignment: 'center', margin: [0, 1, 0, 2] }, {}, {}, {}, {}, {}, {}],
        DOW_L.map((l) => ({ text: l, fontSize: 6.5, bold: true, color: '#666', alignment: 'center' })),
      ].concat(cd.grid(ym).map((w) => w.map((d) => { if (!d) return { text: '' }; const dt = cd.typeOf(d);
        return dt ? { text: [{ text: String(+d.slice(8)) }, { text: ' ' + dtInitial(dt), fontSize: 5.5, bold: true }], fillColor: dayScheme(dt).light, alignment: 'center' } : { text: String(+d.slice(8)), color: '#555', alignment: 'center' }; }))) },
      layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#ddd', vLineColor: () => '#ddd', paddingLeft: () => 1, paddingRight: () => 1, paddingTop: () => 2, paddingBottom: () => 2 }, fontSize: 7.5 });
    const calPdf = [];
    if (cd.months.length) {
      const used = a.dayTypes.filter((dt) => cd.counts[dt.id]);
      calPdf.push({ table: { widths: used.flatMap(() => [12, 'auto']), body: [used.flatMap((dt) => [{ text: dtInitial(dt), fillColor: dayScheme(dt).light, bold: true, fontSize: 7, alignment: 'center' }, { text: `${str(dt.name)} · ${cd.counts[dt.id]} ${cd.counts[dt.id] === 1 ? 'día' : 'días'}`, fontSize: 8.5, margin: [2, 0, 10, 0] }])] }, layout: 'noBorders', margin: [0, 0, 0, 10] });
      for (let i = 0; i < cd.months.length; i += 3) {
        const row = cd.months.slice(i, i + 3).map((ym) => Object.assign({ width: '*' }, calMonth(ym)));
        while (row.length < 3) row.push({ width: '*', text: '' });
        calPdf.push({ columns: row, columnGap: 12, margin: [0, 0, 0, 12], unbreakable: true });
      }
    } else calPdf.push(empty(cd.part ? 'Las etapas elegidas para imprimir no tienen días con tipo de alimentación en sus fechas.' : 'Aún no hay días con tipo de alimentación: define los días de entrenamiento de la etapa o márcalos en el calendario del Menú diario.'));

    // Apartados que se imprimen (marcados en la vista previa), numerados de nuevo; la portada va con el primero.
    const secs = docSecs(a), num = (k) => (secs.find((x) => x.key === k) || {}).n, mac = docMac(a);
    const coverNodes = () => [{ columns: [{ width: '*', stack: [{ text: 'Planificación nutricional', style: 'eyebrow' }, { text: name, style: 'h1', margin: [0, 2, 0, 0] }] }, { width: 'auto', text: `Generada el ${fmtDate(todayISO())}\n${a.dayTypes.map((d) => str(d.name)).join(' · ')}`, style: 'meta', alignment: 'right', margin: [0, 10, 0, 0] }], columnGap: 12 }, rule(2, '#111', 6, 0)];
    // 3 · Minuta ejemplo de cada tipo de día (solo las marcadas)
    const minutas = [], minDays = docMinDays(a);
    for (let di = 0; di < minDays.length; di++) {
      const dt = minDays[di];
      const pm = minutaMeals(dt), t = menuTargets(a, dt), tot = dayTotals(dt);
      const tgt = pm.length && mac ? `${tgtTxt(t)}\nMenú (opciones principales): ${fmt(tot.kcal)} kcal · P ${fmt(tot.p)} · C ${fmt(tot.c)} · G ${fmt(tot.g)}` : '';
      const hd = dayHead('Minuta ejemplo', dt.name, minutaHeadRight(a, dt, pm, tgt));
      hd[0].columns[0].stack[1].id = `min-${dt.id}`; // destino del índice
      // Cada minuta ocupa su propia hoja horizontal (la primera comparte hoja con el título de la sección).
      if (di) { hd[0].pageBreak = 'before'; hd[0].pageOrientation = 'landscape'; }
      const dsc = dayScheme(dt); hd[0].columns[0].stack[0].color = dsc.ink; hd[1] = landRule(2.5, dsc.c, 5, 8);
      minutas.push(...hd);
      if (!pm.length) { minutas.push(empty('Este tipo de día aún no tiene opciones con alimentos en el Menú diario.')); continue; }
      const data = minutaGridData(kit, pm, imgOf);
      // Para medir, la hoja se arma igual que en el documento (la primera minuta lleva además el título de la sección).
      const testHead = () => { const h = dayHead('Minuta ejemplo', dt.name, minutaHeadRight(a, dt, pm, tgt)); h[0].columns[0].stack[0].color = dsc.ink; h[1] = landRule(2.5, dsc.c, 5, 8); if (di) return h; const st = secTitle(num('min'), 'Minuta ejemplo', true); delete st.pageBreak; return [st].concat(h); };
      const F = await fitMinutaPage(kit, data, (f, h, md, hs, mk) => (mk ? pdfMinutaGrid(kit, dt, data, f, h, mac, md, null, true) : testHead().concat(pdfMinutaGrid(kit, dt, data, f, h, mac, md))));
      minutas.push(...pdfMinutaGrid(kit, dt, data, F.fs, F.ih, mac, F.mode, F.hs));
    }

    // Intercambio de porciones: las tablas en dos columnas (las kcal y macros de 1 porción, solo con docMac)
    const inter = PGX() ? ixPdfNodes(a, kit) : [Object.assign(box({ text: [{ text: `${EX_NOTE_B} `, bold: true }, EX_NOTE], fontSize: 8.5 }, 0), { margin: [0, 0, 0, 12] })];
    (PGX() ? [] : EXCHANGES).forEach((g) => {
      const [h1, h2] = exHalves(g), tbl = (rows) => ({ table: { headerRows: 1, widths: ['*', 'auto', 'auto'], body: [[th('Alimento'), th('Porción', 'right'), th('Medida casera')]].concat(rows.map(([n, gr, m]) => [{ text: n, bold: true }, { text: `${fmt(gr)} g`, alignment: 'right', noWrap: true }, { text: m, noWrap: true }])) }, layout: Object.assign({}, lines, { paddingTop: () => 4, paddingBottom: () => 4 }), fontSize: 9 });
      inter.push({ margin: [0, 0, 0, 16], stack: dayHead('Intercambio de porciones', g.name, mac ? `1 porción = ${fmt(g.kcal)} kcal\nProteínas ${fmt(g.p)} g · Carbohidratos ${fmt(g.c)} g · Grasas ${fmt(g.g)} g` : '')
        .concat([{ columns: [tbl(h1), tbl(h2)], columnGap: 18 }, { text: `Cada fila es 1 porción y equivale a cualquier otra de esta tabla: por ejemplo, ${exExample(g)}.`, fontSize: 8, color: '#444', margin: [0, 6, 0, 0] }]) });
    });

    // Lista de compras (como la hoja de la pestaña): por tiempo de comida con su ícono, casilla, producto, marca, total
    // semanal, formato y lugar (lo vacío queda para escribir a mano) y 4 filas «Otros». Cada tiempo de comida es una tabla
    // con su título como encabezado: el título nunca queda solo al pie de una hoja y, si la tabla sigue en la hoja
    // siguiente, se repite. «Otros» va entero (título y sus 4 filas), para que no pase una fila en blanco suelta.
    const sd = shopData(a), sIc = (n, sz = 9, col = DOC.acc) => ({ svg: `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`, width: sz });
    const sBox = () => ({ svg: '<svg width="8" height="8" viewBox="0 0 8 8"><rect x="0.5" y="0.5" width="7" height="7" rx="1.3" fill="none" stroke="#8a8a86" stroke-width="0.9"/></svg>', width: 8, margin: [0, 1, 0, 0] }); // un nodo por celda: pdfmake guarda la posición en el nodo
    const sW = [9, '*', 78, 62, 92, 64];
    const sTh = (icn, t) => ({ columns: [sIc(icn, 8), { text: t, width: 'auto' }], columnGap: 3, style: 'th', fillColor: '#f3f3f3' });
    const sGroup = (icn, name, n) => [{ colSpan: 6, columns: [sIc(icn, 10), { text: [{ text: name, bold: true, fontSize: 10, color: '#111' }].concat(n != null ? [{ text: `  · ${n} ${n === 1 ? 'producto' : 'productos'}`, fontSize: 8, color: '#777' }] : []), width: '*' }], columnGap: 6, margin: [0, 7, 0, 1] }, {}, {}, {}, {}, {}];
    const sBlank = () => [sBox(), { text: ' ', margin: [0, 4, 0, 4] }, '', '', '', ''];
    const sLay = (head) => Object.assign({}, lines, { hLineWidth: (i) => (i === 0 ? 0 : head && i === 1 ? 1.2 : 0.5), hLineColor: (i) => (head && i === 1 ? DOC.acc : '#e3e3e3'), paddingTop: () => 3, paddingBottom: () => 3 });
    const sTable = (body, keep) => ({ table: { headerRows: 1, keepWithHeaderRows: keep, dontBreakRows: true, widths: sW, body }, layout: sLay(true), fontSize: 8.5 });
    const sTables = [{ table: { widths: sW, body: [[{ text: '', style: 'th', fillColor: '#f3f3f3' }, th('Producto'), sTh('tag', 'Marca'), th('Total semanal', 'right'), sTh('box', 'Formato comercial'), sTh('store', 'Lugar')]] }, layout: Object.assign({}, lines, { hLineWidth: () => 0 }), fontSize: 8.5 }];
    if (sd && sd.groups.length) {
      sd.groups.forEach((g) => sTables.push(sTable([sGroup(g.icon, str(g.name), g.items.length)].concat(g.items.map((it) => { const v = sd.c(it.key), q = shopQty(it, true);
        return [sBox(), { stack: [{ text: str(it.name) }].concat(it.groups.length > 1 ? [{ text: `También en ${it.groups.slice(1).map((x) => str(x.name)).join(', ')}`, fontSize: 7, color: '#777' }] : []) },
          str(v.marca), { stack: [{ text: q.main, bold: true, noWrap: true }].concat(q.sub ? [{ text: q.sub, fontSize: 7, color: '#777' }] : []), alignment: 'right' }, str(v.formato), str(v.lugar)]; })), 1)));
      sTables.push(sTable([sGroup('plus', 'Otros', null)].concat([0, 1, 2, 3].map(sBlank)), 4));
    } else sTables.push({ table: { dontBreakRows: true, widths: sW, body: Array.from({ length: 22 }, sBlank) }, layout: sLay(false), fontSize: 8.5 });
    const compras = dayHead('Lista de compras', 'Compra semanal', `Semana del ________ al ________${sd && sd.dts.length ? `\nPara 7 días: ${shopWeekTxt(sd, true)}` : ''}`).concat(sTables)
      .concat(sd && sd.groups.length ? [{ text: 'Total semanal: lo que suma la alimentación indicada en los 7 días de la semana.', fontSize: 7.5, color: '#666', margin: [0, 8, 0, 0] }] : []);

    // 4 · Distribución de las comidas
    const dist = [];
    a.dayTypes.forEach((dt) => {
      const t = menuTargets(a, dt);
      dist.push({ unbreakable: dt.meals.length <= 12, margin: [0, 0, 0, 16], stack: dayHead('Distribución de comidas', dt.name, t.ok && mac ? `Objetivo del día: ${fmt(t.kcal)} kcal\nProteínas ${fmt(t.p)} g · Carbohidratos ${fmt(t.c)} g · Grasas ${fmt(t.g)} g` : '').concat(dt.meals.length
        ? [{ table: { headerRows: 1, widths: [16, 84, 30, 180, '*'], body: [[th('#'), th('Tiempo de comida'), th('Hora'), th('Comida de ejemplo'), th('Indicaciones')]].concat(dt.meals.map((m, i) => { const eo = exOpt(m), ef = optFoods(eo), et = str(eo && eo.title).trim();
            return [{ text: pad(i + 1), color: '#666' }, { text: str(m.name) || `Comida ${i + 1}`, bold: true }, str(m.time) || '—',
              et || ef.length ? { stack: [].concat(et ? [{ text: et, bold: true }] : [], ef.length ? [{ text: ef.map(([fn, c]) => (c ? `${fn} (${c})` : fn)).join(' · '), fontSize: 7.5, color: '#444', margin: [0, 1, 0, 0] }] : []) } : { text: '—', color: '#999' },
              str(m.indic).trim() ? str(m.indic).trim() : { text: '—', color: '#999' }]; })) }, layout: Object.assign({}, lines, { paddingTop: () => 4, paddingBottom: () => 4 }), fontSize: 8.5 }]
          .concat(mac ? [{ text: [{ text: 'Día de ejemplo: ' }, { text: optMacros({ foods: dt.meals.flatMap((m) => optLines(exOpt(m))) }), bold: true }], fontSize: 8, color: '#444', margin: [0, 5, 0, 0] }] : [])
        : [empty('Este tipo de día aún no tiene comidas.')]) });
    });
    const noteOf = (k) => str((a.distNotes && a.distNotes[k] != null) ? a.distNotes[k] : DIST_NOTES[k]).trim();
    [['org', 'Cómo organizarte'], ['tip', 'Tip']].filter(([k]) => noteOf(k)).forEach(([k, l]) => dist.push(Object.assign(box({ text: [{ text: l + '. ', bold: true }, noteOf(k)], fontSize: 8.5 }, 0), { margin: [0, 0, 0, 6], unbreakable: true })));

    // 5 · Resumen del seguimiento semanal
    const cw = currentWeek(a), cfg = cfgOf(a), ks = Array.from({ length: cw + 1 }, (_, k) => k);
    const withAvg = ks.filter((k) => weekAvg(a, k) != null), any = withAvg.some((k) => weekWeights(a, k).length) || ks.some((k) => weekSteps(a, k) != null || SCALES.some(([f]) => weekField(a, k, f).avg != null));
    const p0 = weekAvg(a, 0), kLast = withAvg.length ? withAvg[withAvg.length - 1] : null, pL = kLast != null ? weekAvg(a, kLast) : null;
    const PILL = { ok: ['#17663f', '#e0f3e8'], warn: ['#8a5200', '#fdefd6'], bad: ['#a12626', '#fbe2e2'], slow: ['#1f5aa6', '#e3eefc'], none: ['#555', '#eeeeee'] };
    const r = (t) => ({ text: t, alignment: 'right' });
    const seg = any ? [
      Object.assign(infoTable(kvTable(docSegInfo(a)), 0), { margin: [0, 0, 0, 10] }),
      { table: { headerRows: 1, widths: [38, 22, '*', 28, 34, 34, 46, 26, 40, 24, 24, 34, 32],
        body: [[th('Semana'), th('Inicio'), th('Etapa'), th('Peso (kg)', 'right'), th('Meta', 'right'), th('% logrado', 'right'), th('Estado', 'center'), th('Pasos', 'right')].concat(SCALES.map(([, l]) => th(l, 'right')))].concat(ks.map((k) => {
          const avg = weekAvg(a, k), b = buscado(a, k), l = logrado(a, k), st = status(a, k), steps = weekSteps(a, k), pc = PILL[st.key] || PILL.none;
          return [{ text: weekLabel(a, k), bold: true }, fmtDate(weekStart(a, k), true), str(weekEtapa(a, k)), r(avg != null ? fmt(avg, 2) : '—'), r(isBase(a, k) ? '' : metaTxt(a, k)), r(l != null ? fmtS(l) + '%' : '—'),
            { text: st.label, bold: true, color: pc[0], fillColor: pc[1], alignment: 'center' }, r(steps != null ? fmt(steps) : '—')].concat(SCALES.map(([f]) => { const v = weekField(a, k, f).avg; return r(v != null ? fmt(v, 1) : '—'); }));
        })) }, layout: Object.assign({}, lines, { paddingLeft: () => 3, paddingRight: () => 3 }), fontSize: 7.5 },
    ] : [empty('Aún no hay registros de seguimiento.')];

    // Primera hoja: portada e índice. Cada línea del índice lleva a su apartado (y, en la minuta, a cada tipo de día),
    // con el número de hoja; al pie de cada hoja, «Volver al índice» regresa aquí.
    const toc = secs.flatMap((x) => [{ id: `sec-${x.key}`, n: x.n, label: x.title }]
      .concat(x.key === 'min' ? minDays.map((dt) => ({ id: `min-${dt.id}`, sub: true, label: `Minuta · ${dt.name}` })) : x.key === 'por' ? docPorDays(a).map((dt) => ({ id: `por-${dt.id}`, sub: true, label: `Plan de alimentación · ${dt.name}` })) : []));
    const tocNodes = [
      { text: 'Índice', id: 'indice', style: 'h2', margin: [0, 26, 0, 3] },
      { text: 'Toca un apartado para ir a él. Al pie de cada hoja, «Volver al índice» te trae de vuelta aquí.', fontSize: 8.5, color: '#666', margin: [0, 0, 0, 10] },
      { table: { widths: [20, '*', 'auto'], body: toc.map((e) => [
          { text: e.sub ? '' : String(e.n), linkToDestination: e.id, bold: true, color: kit.ACC },
          { text: e.label, linkToDestination: e.id, bold: !e.sub, color: e.sub ? '#333' : '#111', fontSize: e.sub ? 10 : 11, margin: [e.sub ? 14 : 0, 0, 0, 0] },
          { pageReference: e.id, alignment: 'right', color: '#555' }]) },
        layout: { hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0 : 0.5), vLineWidth: () => 0, hLineColor: () => '#e3e3e3', paddingLeft: () => 2, paddingRight: () => 2, paddingTop: () => 7, paddingBottom: () => 7 }, fontSize: 11 },
    ];
    // Plan de alimentación (Población general): una hoja horizontal por tipo de día; la primera comparte hoja con el título.
    const por = docPorDays(a).flatMap((dt, i) => { const n = porPdfNodes(a, dt, kit, `por-${dt.id}`); if (i) { n[0].pageBreak = 'before'; n[0].pageOrientation = 'landscape'; } return n; });
    // Cada apartado parte en hoja nueva: horizontales el Plan de alimentación y la minuta, verticales los demás.
    // Fibra diaria: hoja en blanco por ahora (solo el título del apartado).
    const nodes = { planif, cal: calPdf, por, min: minutas, fibra: [], compras, inter, dist, seg }, content = coverNodes().concat(tocNodes);
    secs.forEach((x) => { const st = secTitle(x.n, x.title, true, `sec-${x.key}`); st.pageOrientation = x.key === 'min' || x.key === 'por' ? 'landscape' : 'portrait'; content.push(st, ...nodes[x.key]); });
    return pdfDoc(kit, `Planificación · ${name}`, `Planificación nutricional · ${name}`, content, true);
  }
  // Genera un PDF y lo entrega. Si no se puede generar (sin conexión o generador bloqueado), entrega la versión HTML con fallback().
  async function savePdf({ base, images, build, okMsg, failMsg, fallback }) {
    const dl = MODE === 'sync';
    if (dl && !cdownloads) { toast('En esta vista no se pueden descargar archivos.'); return; }
    if (T.pdfBusy) return;
    T.pdfBusy = true; render();
    let blob = null;
    try {
      const pdfMake = await loadPdfLib(), imgs = new Map();
      for (const v of images) if (v && !imgs.has(v)) imgs.set(v, await pdfImage(v));
      blob = await pdfBlob(pdfMake, await build((v) => imgs.get(v)));
    } catch (e) { console.error('PDF', e); }
    T.pdfBusy = false; render();
    if (!blob) { toast('No se pudo generar el PDF. Se entrega en HTML: ábrelo e imprímelo como PDF.'); await fallback(); return; }
    if (dl) {
      try { await cdownloads.save({ filename: `${base}.pdf`, data: blob }); toast(okMsg); }
      catch (e) { if (e && e.code !== 'declined') toast(failMsg); }
      return;
    }
    // Fuera del Artifact (uso local): descarga directa del navegador.
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `${base}.pdf`; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast(okMsg);
  }
  const htmlImages = async (images) => { const m = new Map(); for (const v of images) if (v && !m.has(v)) m.set(v, MODE === 'sync' ? await inlineImage(v) : imgSrc(v)); return m; };
  async function printPlan() {
    const a = A(), base = `planificacion-${slug(a.q.nombre || 'atleta')}`;
    if (!docSecs(a).length) { toast('Marca al menos un apartado para descargar la planificación.'); return; }
    const images = docMinDays(a).flatMap((dt) => minutaMeals(dt).flatMap(({ opts }) => opts.map(optImage))).filter(Boolean);
    await savePdf({ base, images, build: (imgOf) => planPdfDef(a, imgOf), okMsg: 'Planificación descargada en PDF.', failMsg: 'No se pudo descargar la planificación.',
      fallback: async () => { const imgs = await htmlImages(images); await deliverDoc({ body: planDocBody(a, (v) => imgs.get(v)), title: `Planificación · ${a.q.nombre || ''}`, fname: `${base}.html`, what: 'Planificación descargada', fail: 'No se pudo descargar la planificación.' }); } });
  }

  // ---- Informe del seguimiento para el cliente (PDF) ----
  // Lo que muestra el Panel (la etapa que se consulta o todo el proceso) en hojas A4: cifras, resumen del peso, gráfico y
  // semanas, sin los mensajes de cada estado (son indicaciones para el coach). Se arma como bloques neutros que se dibujan
  // en PDF (segReportPdf) o, si el generador no carga, en HTML para imprimir (segReportHtml).
  const ST_INK = { ok: '#146640', warn: '#9a5b00', bad: '#b3261e', slow: '#2b62a8', none: '#555555' };
  // Colores del modo claro para los gráficos impresos (en papel no hay variables CSS): media de 7 días en azul, de 14 días
  // en celeste, la meta rayada en gris y las pastillas como en la pantalla.
  const PRINT_COLORS = { '--accent': DOC.acc, '--chart-dots': '#8f8f8f', '--vz-1': '#7eaae8', '--ok': '#1a8f5c', '--muted': '#777777', '--chart-grid': '#e4e4e4', '--chart-label': '#666666',
    '--bg': '#ffffff', '--surface': '#ffffff', '--surface-3': '#ececea', '--text': '#1d1d1f', '--text-2': '#555555', '--c-c': DOC.acc, '--vz-3': '#2f9e62', '--vz-5': '#e2457c' };
  // Leyenda de los gráficos impresos: cada elemento con su muestra, como en la pantalla (punto, línea, línea punteada,
  // franja…), en un SVG chico de 18 × 10 pt que sirve para el PDF (nodo svg) y para el HTML. Mismos colores que printSvg.
  const LEGEND_SVG = {
    dots: `<circle cx="9" cy="5" r="2.3" fill="${PRINT_COLORS['--chart-dots']}"/>`,
    ma7: `<line x1="0" y1="5" x2="18" y2="5" stroke="${PRINT_COLORS['--accent']}" stroke-width="2"/>`,
    ma14: `<line x1="0" y1="5" x2="18" y2="5" stroke="${PRINT_COLORS['--vz-1']}" stroke-width="1.6" stroke-dasharray="3.5 2"/>`,
    band: `<defs><pattern id="lg-h" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.4" height="2.4" fill="#1d1d1f" fill-opacity=".05"/><line x1="0" y1="0" x2="0" y2="2.4" stroke="#1d1d1f" stroke-opacity=".3" stroke-width=".8"/></pattern></defs><rect x="0" y="1.5" width="18" height="7" fill="url(#lg-h)"/><line x1="0" y1="1.5" x2="18" y2="1.5" stroke="#555555" stroke-opacity=".6" stroke-width=".6" stroke-dasharray="2 1.6"/><line x1="0" y1="8.5" x2="18" y2="8.5" stroke="#555555" stroke-opacity=".6" stroke-width=".6" stroke-dasharray="2 1.6"/>`,
    goal: `<line x1="0" y1="5" x2="18" y2="5" stroke="${PRINT_COLORS['--muted']}" stroke-width="1.2" stroke-dasharray="3 2.5"/>`,
    vmark: `<line x1="9" y1="0" x2="9" y2="10" stroke="${PRINT_COLORS['--chart-label']}" stroke-width="1" stroke-dasharray="2 1.8"/>`,
    comp: `<line x1="0" y1="5" x2="18" y2="5" stroke="${PRINT_COLORS['--c-c']}" stroke-width="1.6"/><circle cx="9" cy="5" r="2.4" fill="#ffffff" stroke="${PRINT_COLORS['--c-c']}" stroke-width="1.3"/>` };
  LEGEND_SVG.kavg = `<line x1="0" y1="5" x2="18" y2="5" stroke="${PRINT_COLORS['--text-2']}" stroke-width="1.3" stroke-dasharray="3.5 2.5"/>`;
  LEGEND_SVG.pbar = `<rect x="2" y="2" width="4" height="8" fill="${PRINT_COLORS['--vz-3']}" fill-opacity=".45"/><rect x="7.5" y="5" width="4" height="5" fill="${PRINT_COLORS['--vz-3']}" fill-opacity=".45"/><rect x="13" y="3.5" width="4" height="6.5" fill="${PRINT_COLORS['--vz-3']}" fill-opacity=".45"/>`;
  LEGEND_SVG.kget = `<line x1="1" y1="5" x2="17" y2="5" stroke="${PRINT_COLORS['--chart-label']}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="0.1 3.6"/>`;
  LEGEND_SVG.kobs = `<line x1="1" y1="5" x2="17" y2="5" stroke="${PRINT_COLORS['--vz-5']}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="0.1 3.6"/>`;
  const legendSvg = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="10" viewBox="0 0 18 10">${String(k).startsWith('kc:') ? `<line x1="0" y1="5" x2="18" y2="5" stroke="${esc(k.slice(3))}" stroke-width="2.2"/>` : LEGEND_SVG[k] || ''}</svg>`;
  // SVG de chartSVG listo para imprimir: sin las zonas invisibles para el puntero ni las etiquetas emergentes, y con colores fijos.
  function printSvg(html) {
    const m = String(html || '').match(/<svg[\s\S]*<\/svg>/); if (!m) return null;
    return m[0].replace(/<title>[\s\S]*?<\/title>/g, '').replace(/<circle[^>]*fill="transparent"[^>]*>\s*<\/circle>/g, '')
      .replace(/var\((--[\w-]+)\)/g, (x, v) => PRINT_COLORS[v] || '#666666').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  }
  // Mientras se arma el informe, CH_PRINT > 0: los gráficos salen como en la pantalla, sin «Hoy» ni tarjeta flotante.
  function segReport(a) { CH_PRINT++; try { return segReportData(a); } finally { CH_PRINT--; } }
  function segReportData(a) {
    const dated = stagesOf(a).map((s, i) => ({ s, i })).filter((x) => stageDated(x.s));
    if (!dated.length) return null;
    const name = a.q.nombre || 'Atleta', today = todayISO(), cw = currentWeek(a), all = !!a.ui.panelAll, r2 = (v) => Math.round(v * 100) / 100;
    const stat = (label, value, note = '', ink) => ({ label, value, note, ink });
    const kg = (v) => (v != null ? `${fmt(v, 2)} kg` : '—'), sc5 = (x) => (x.avg != null ? fmt(x.avg, 1) : '—');
    const avgs = (rng) => { const f = (fn) => stageDaily(a, rng, fn); return { adh: f((d) => num(d.adh)), sue: f((d) => num(d.sueno)), ene: f((d) => num(d.energia)), sac: f((d) => num(d.saciedad)), pasos: f((d) => num(d.pasos)), pes: f((d) => num(d.peso)) }; };
    const dayStats = (v, metaPasos, nPlan, planTxt) => [
      stat('Pesajes', `${v.pes.n}${nPlan ? ` / ${nPlan}` : ''}`, nPlan ? planTxt : 'días con peso'),
      stat('Pasos · promedio diario', v.pasos.avg != null ? fmt(v.pasos.avg) : '—', metaPasos ? `meta: ${fmt(metaPasos)} pasos` : `${v.pasos.n} días anotados`),
      stat('Adherencia · promedio', v.adh.avg != null ? `${fmt(v.adh.avg, 1)} / 5` : '—', `${v.adh.n} días anotados`),
      stat('Sueño / energía', `${sc5(v.sue)} / ${sc5(v.ene)}`, 'promedio, escala 0 a 5'),
      stat('Saciedad · promedio', v.sac.avg != null ? `${fmt(v.sac.avg, 1)} / 5` : '—', 'escala 0 a 5')];
    // Tabla de semanas (las mismas columnas del Panel). El % parcial va con * (ver la nota).
    const weekHead = ['Semana', 'Fechas', 'Peso prom. (kg)', 'Meta', '% de cambio', 'Estado', 'Pesajes', 'Pasos prom.', 'Adherencia'];
    const weekRow = (k) => {
      const w = wkOf(a, k), n = weekWeights(a, k).length, avg = n ? weekAvg(a, k) : null, x = logradoInfo(a, k), ws = status(a, k), stp = weekSteps(a, k), wa = weekField(a, k, 'adh'), np = ((w.s && w.s.diasPeso) || []).length;
      return { cur: k === cw, st: w.pre ? 'none' : ws.key, cells: [`${weekLabel(a, k)}${k === cw ? ' (actual)' : ''}`, weekRangeTxt(a, k, true), avg != null ? fmt(avg, 2) : '—', w.pre || (!w.s && !w.legacy) ? '' : metaTxt(a, k),
        x ? `${fmtS(x.pct)} %${x.partial ? ' *' : ''}` : '—', w.pre ? 'Base de la semana 1' : ws.label, `${n}${np && !w.pre ? ` / ${np}` : ''}`, stp != null ? fmt(stp) : '—', wa.avg != null ? fmt(wa.avg, 1) : '—'] };
    };
    const weekTable = (rows) => ({ t: 'table', head: weekHead, right: [0, 0, 1, 1, 1, 0, 1, 1, 1], stCol: 5, noWrap: [0, 1, 3, 4], widths: ['auto', 'auto', 'auto', 'auto', 'auto', '*', 'auto', 'auto', 'auto'], rows });
    const stShort = (s) => { const m = stageMetaShort(s), c = m.indexOf(' · '); return c < 0 ? [m, ''] : [m.slice(0, c), m.slice(c + 3)]; };
    // Lo que se ve en el gráfico del Panel es lo que va al PDF (a.ui.chartOff), y la leyenda lleva solo eso.
    const show = chartShow(a), LG_KEY = { dots: 'dots', ma7: 'ma7', ma14: 'ma14', band: 'goal', goal: 'goal', vmark: 'marks' };
    const legend = (...goal) => [{ k: 'dots', label: 'Peso diario' }, { k: 'ma7', label: 'Media de 7 días' }, { k: 'ma14', label: 'Media de 14 días' }, ...goal].filter((x) => show(LG_KEY[x.k]));
    const compLegend = [{ k: 'comp', label: 'Promedio de cada semana' }];
    const kinds = new Set(), notes = (extra) => [
      'Peso promedio: el promedio de los pesajes de la semana. % de cambio: el promedio de la semana frente al de los 7 días anteriores (la semana 1, frente a la semana previa a la etapa).',
      'Peso actual o final: la media de los últimos 7 días, que es más fiable que el peso de un solo día (el agua, la sal y la comida lo mueven de un día a otro).',
      ...(kinds.has('loss') ? ['En una pérdida, cada semana se compara con el rango de la etapa: Lento = bajo el rango (no es necesariamente malo), Adecuado = dentro, Rápido = sobre el rango.'] : []),
      ...(kinds.has('gain') ? ['En una ganancia el ritmo se mide al mes: cada semana frente a la de 4 semanas antes.'] : []),
      'La primera semana de una pérdida, una ganancia o un descanso de la dieta es de ajuste: el peso se mueve por agua y glucógeno, así que no se evalúa.',
      'Una semana con menos pesajes de los necesarios no se evalúa; su % va con * y es solo una referencia. Escalas de 0 a 5 (5 = mejor).', ...(extra || [])];
    // Calorías del plan por etapa (las mismas del panel bajo el gráfico): cada tipo de día, promedio, mantenimiento y ritmo.
    // Pasos/día: el promedio de los pasos anotados en cada etapa y el % de su meta (el mismo panel del gráfico y la misma columna).
    // xs: las etapas ({ s, i }); WS: weightSummaryData (ritmo de cada etapa); one: el informe de una sola etapa.
    const kcalPart = (xs, WS, one = false) => {
      const KS = xs.map((x) => ({ x, k: stageKcal(a, x.s), p: stageSteps(a, x.s, today), o: obsMaint(a, x.s, today), w: WS && WS.rows.find((r) => r.x.s === x.s) })).filter((z) => z.k.types.length || z.p.avg != null);
      const kAny = KS.some((z) => z.k.types.length), kPs = KS.some((z) => z.p.avg != null), kDts = (a.dayTypes || []).filter((dt) => KS.some((z) => z.k.types.some((y) => y.dt === dt)));
      const kMulti = kAny && (a.dayTypes || []).length > 1, kGet = KS.some((z) => z.k.get) && kAny, kOT = kAny && KS.some((z) => z.o.v != null), kObs = kOT && show('kcal'); // kOT: columna «Observado» de la tabla
      const por = one ? 'de la etapa' : 'por etapa', kTitle = kAny && kPs ? `Calorías del plan y pasos ${por}` : kAny ? `Calorías del plan ${por}` : `Pasos ${por}`;
      const kTable = KS.length ? { t: 'table', head: ['Etapa', ...kDts.map((dt) => `${dt.name} (kcal)`), ...(kMulti ? ['Promedio semanal'] : []), ...(kGet ? ['Mantenimiento (GET)', 'Diferencia'] : []), ...(kOT ? ['Mant. observado'] : []), ...(kPs ? ['Pasos/día'] : []), 'Ritmo prom.'],
        noWrap: ((j) => [...(kOT ? [j - 1] : []), ...(kPs ? [j] : []), j + (kPs ? 1 : 0)])(1 + kDts.length + (kMulti ? 1 : 0) + (kGet ? 2 : 0) + (kOT ? 1 : 0)), // observado, pasos y ritmo: cada línea en un renglón
        right: [0, ...kDts.map(() => 1), ...(kMulti ? [1] : []), ...(kGet ? [1, 1] : []), ...(kOT ? [1] : []), ...(kPs ? [1] : []), 1], widths: ['*', ...kDts.map(() => 'auto'), ...(kMulti ? ['auto'] : []), ...(kGet ? ['auto', 'auto'] : []), ...(kOT ? ['auto'] : []), ...(kPs ? ['auto'] : []), 'auto'],
        rows: KS.map(({ x, k, p, o, w }) => ({ st: 'none', cells: [`E${x.i + 1} · ${x.s.tipo}\n${fmtDate(x.s.inicio, true)} – ${fmtDate(x.s.fin, true)}`, ...kDts.map((dt) => { const y = k.types.find((z) => z.dt === dt); return y ? fmt(y.kcal) : '—'; }),
          ...(kMulti ? [k.avg != null ? `${fmt(k.avg)}${k.nTrain != null ? `\n${k.nTrain} entr. · ${7 - k.nTrain} desc.` : ''}` : '—'] : []),
          ...(kGet ? [k.get ? `${fmt(k.get.v)}\ncon ${fmt(k.get.peso, 1)} kg` : '—', k.diff != null ? `${fmtS(Math.round(k.diff), 0)} kcal\n${fmtS(k.pct, 0)} %` : '—'] : []),
          ...(kOT ? [o.v != null ? `${fmt(o.v)}\n${obsTxt(o)}` : '—'] : []),
          ...(kPs ? [p.avg != null ? `${fmt(p.avg)}\n${p.pct != null ? `${fmt(p.pct)} % meta` : `${p.n} días`}` : '—'] : []),
          w && w.rate != null ? `${fmtS(w.rate)} %/sem` : x.s.inicio > today ? 'Próxima' : '—'] })) } : null;
      const kLegend = show('kcal') && kAny ? [...kDts.map((dt) => ({ k: `kc:${dcol(dt.color)}`, label: dt.name })), ...(kMulti ? [{ k: 'kavg', label: 'Promedio de la semana' }] : []), ...(kGet ? [{ k: 'kget', label: 'Mantenimiento (GET)' }] : []), ...(kObs ? [{ k: 'kobs', label: 'Mantenimiento observado' }] : [])] : [];
      const pLegend = show('pasos') && kPs ? [{ k: `kc:${PRINT_COLORS['--vz-3']}`, label: 'Pasos · promedio de la etapa' }, { k: 'kget', label: 'Meta de pasos' }] : [];
      return { KS, kAny, kPs, kMulti, kObs, kOT, kTable, kTitle, kLegend, pLegend };
    };
    if (!all) {
      const sc = trackScope(a, false), sel = sc.sel, s = sel.s, ks = sc.ks, N = stageNow(a, s), P0 = stageP0(a, s, N.sk), ro = N.ro, wRef = wkOf(a, N.kRef);
      kinds.add(N.kind);
      const pF = ro ? ro.avg : null, d = P0.p0 != null && pF != null ? r2(r2(pF) - r2(P0.p0)) : null;
      const wk = ro ? (daysBetween(s.inicio, ro.d) + 1) / 7 : 0, rt = d != null && wk >= 1 ? weeklyPct(pF, P0.p0, wk) : null;
      const gi = N.kind === 'gain' && N.kEval != null ? gainInfo(a, N.kEval) : null, ri = N.kind === 'rec' && N.kEval != null ? recInfo(a, N.kEval) : null;
      const change = N.kind === 'gain' ? stat('Ritmo al mes', gi ? `${fmtS(gi.pct)} %` : '—', gi ? `semana ${wkOf(a, N.kEval).j + 1} frente a la ${gi.jb + 1}${gi.partial ? ' (referencia)' : ''}` : 'se mide desde la semana 2')
        : N.kind === 'rec' ? stat('Aumento acumulado', ri ? `${fmtS(ri.cum, 1)} %` : '—', ri ? `desde ${fmt(ri.p0, 1)} kg` : '')
        : stat('Cambio semanal', ro && ro.pct != null ? `${fmtS(ro.pct)} %` : '—', ro && ro.pct != null ? `media de 7 días al ${fmtDate(ro.d, true)} frente a los 7 anteriores${ro.partial ? ' (referencia: faltan pesajes)' : ''}` : 'sin datos suficientes');
      const [mL, mR] = stShort(s), v = avgs(s), np = (s.diasPeso || []).length, past = N.sk.filter((k) => k <= cw).length, meta = num(s.pasos) ?? num(cfgOf(a).metaPasos);
      const goalLg = bandMode(s) === 'line' ? { k: 'goal', label: 'Trayectoria de la meta' } : { k: 'band', label: stageKind(s) === 'loss' ? 'Rango de pérdida' : stageKind(s) === 'rec' ? 'Meta de la recuperación' : 'Ritmo de ganancia' };
      const bc = bodyChart(a, N.sk, []), WD = wdReport(a);
      // Paneles bajo el gráfico (los mismos de la pantalla): calorías del plan de la etapa y pasos de cada día, con su leyenda.
      const KP = kcalPart([sel], weightSummaryData(a, dated), true), psAny = ks.some((k) => weekDays(a, k).some((dd) => dd <= today && num(dailyOf(a, dd).pasos) != null));
      const pLg = show('pasos') && psAny ? [{ k: 'pbar', label: 'Pasos de cada día' }, { k: `kc:${PRINT_COLORS['--vz-3']}`, label: 'Pasos · media de 7 días' }, ...(meta ? [{ k: 'kget', label: 'Meta de pasos' }] : [])] : [];
      const kNote = `${KP.kAny ? `${KCAL_NOTE(a, show('kcal'), true, KP.kOT)} Diferencia: ${KP.kMulti ? 'el promedio de la semana' : 'las kcal del plan'} frente al GET (negativo = déficit). ` : ''}${pLg.length ? `${PASOS_DAY_NOTE(meta)} ` : ''}${KP.kPs ? 'Pasos/día: el promedio de los pasos anotados en la etapa y el % de su meta. ' : ''}${KP.kTable ? 'Ritmo prom.: el cambio de peso de la etapa por semana.' : ''}`.trim();
      const blocks = [
        { t: 'stats', items: [
          stat('Estado de la etapa', N.stt === 'next' ? 'Aún no empieza' : N.st.label, N.stt === 'now' && wRef.s === s ? `semana ${wRef.j + 1} de ${wRef.n}` : N.stt === 'done' ? 'etapa terminada' : `empieza el ${fmtDate(s.inicio)}`, ST_INK[N.stt === 'next' ? 'none' : N.st.key]),
          stat('Meta', mL, mR), stat('Duración', stageDur(s), `${fmtDate(s.inicio)} – ${fmtDate(s.fin)}`),
          stat('Peso inicial', kg(P0.p0), P0.short), stat(N.stt === 'done' ? 'Peso final' : 'Peso actual', kg(pF), ro ? `media de 7 días al ${fmtDate(ro.d, true)}` : 'sin pesajes'),
          stat('Diferencia', d != null ? `${fmtS(d, 2)} kg` : '—', d != null ? `${fmtS((d / r2(P0.p0)) * 100, 1)} %${rt != null ? ` · ${fmtS(rt)} % por semana` : ''}` : ''),
          change, ...dayStats(v, meta, np * past, 'días con peso / días de pesaje de la etapa')] },
        ...(WD ? [{ t: 'h', text: 'Peso inicial y peso del día' }, WD.table] : []),
        { t: 'h', text: 'Evolución del peso' }, { t: 'chart', svg: printSvg(weightChart(a, ks, P0.p0, s, show)), legend: legend(goalLg), legend2: KP.kLegend, legend3: pLg },
        ...(KP.kTable ? [{ t: 'h', text: KP.kTitle }, KP.kTable] : []),
        { t: 'h', text: 'Semanas de la etapa' }, weekTable(ks.map(weekRow)),
        ...(bc.svg ? [{ t: 'h', text: `Composición corporal · ${bc.mdef[1]}` }, { t: 'chart', svg: printSvg(bc.svg), small: true, legend: compLegend }] : []),
        { t: 'note', items: notes([...(WD ? [WD.note] : []), ...(kNote ? [kNote] : [])]) }];
      return { name, date: today, eyebrow: `Informe de progreso · E${sel.i + 1} · ${s.tipo}`, sub: `${fmtDate(s.inicio)} – ${fmtDate(s.fin)} · ${stageDur(s)}`,
        title: `Progreso E${sel.i + 1} · ${name}`, fname: `progreso-e${sel.i + 1}-${slug(name)}`, blocks };
    }
    // Todo el proceso
    const P = processWeight(a, dated), WS = weightSummaryData(a, dated), ks = processWeeks(a, today), nowR = stageNow(a, P.ref.s), wRef = wkOf(a, nowR.kRef);
    P.byStart.forEach((x) => kinds.add(isGainLvl(x.s) ? 'gain' : stageKind(x.s) === 'loss' ? 'loss' : 'other'));
    const r14 = P.ro ? rolling14(a, P.proc) : null, dkg = P.pL != null && P.P0 != null ? r2(r2(P.pL) - r2(P.P0)) : null;
    const wks = P.ro ? (daysBetween(P.first.s.inicio, P.ro.d) + 1) / 7 : 0, rate = dkg != null && wks >= 1 ? weeklyPct(P.pL, P.P0, wks) : null;
    const evals = ks.filter((k) => { const w = wkOf(a, k); return w.s && w.start <= today; }).map((k) => status(a, k)), judged = evals.filter((x) => x.key !== 'none');
    const planned = ks.reduce((n, k) => { const w = wkOf(a, k); return n + (w.s && w.start <= today ? (w.s.diasPeso || []).length : 0); }, 0);
    const v = avgs({ inicio: P.first.s.inicio, fin: P.end }), procWk = P.begun ? Math.ceil((daysBetween(P.first.s.inicio, P.end) + 1) / 7) : 0;
    const pc = processChart(a, P.byStart, ks, today, show), bc = bodyChart(a, ks, pc.marks), WD = wdReport(a);
    const { KS, kAny, kPs, kMulti, kObs, kOT, kTable, kTitle, kLegend, pLegend } = kcalPart(P.byStart, WS);
    let prevG = null; const wkRows = [];
    ks.forEach((k) => { const w = wkOf(a, k), s = w.s || (w.pre ? w.forS : null), g = s ? s.id : '__gap', x = s && dated.find((y) => y.s === s);
      if (g !== prevG) wkRows.push({ group: x ? `E${x.i + 1} · ${s.tipo} · ${fmtDate(s.inicio, true)} – ${fmtDate(s.fin, true)} · ${stageMetaShort(s)}` : 'Sin etapa · días entre etapas' });
      prevG = g; wkRows.push(weekRow(k)); });
    const sumRows = WS ? WS.rows.map((r) => ({ st: r.n.st.key, cells: [`E${r.x.i + 1} · ${r.x.s.tipo}${r.now ? ' (en curso)' : ''}\n${r.dates}`, stageMetaShort(r.x.s).replace(' · ', '\n'), r.p0 != null ? `${fmt(r.p0, 2)}\n${r.src}` : '—', r.pF != null ? `${fmt(r.pF, 2)}\nal ${fmtDate(r.dF, true)}` : '—',
      r.d != null ? `${fmtS(r.d, 2)} kg\n${fmtS(r.pct, 1)} %` : '—', r.rate != null ? `${fmtS(r.rate)} %/sem` : '—', r.n.st.label] }))
      .concat([{ bold: true, st: 'none', cells: [`Todo el proceso\n${WS.total.dates}`, '', WS.total.p0 != null ? `${fmt(WS.total.p0, 2)}\n${WS.total.src}` : '—', WS.total.pF != null ? `${fmt(WS.total.pF, 2)}\nal ${fmtDate(WS.total.dF, true)}` : '—', WS.total.d != null ? `${fmtS(WS.total.d, 2)} kg\n${fmtS(WS.total.pct, 1)} %` : '—', rate != null ? `${fmtS(rate)} %/sem` : '—', ''] }]) : [];
    const blocks = [
      { t: 'stats', items: [
        stat('Estado actual', P.begun ? nowR.st.label : 'Aún no empieza', `E${P.ref.i + 1} · ${P.ref.s.tipo}${wRef.s === P.ref.s ? ` · semana ${wRef.j + 1} de ${wRef.n}` : ''}`, ST_INK[P.begun ? nowR.st.key : 'none']),
        stat('Proceso', P.begun ? `Semana ${procWk}` : 'Próximo', `${P.byStart.length} ${P.byStart.length === 1 ? 'etapa' : 'etapas'} desde el ${fmtDate(P.first.s.inicio)}`),
        stat('Semanas en la meta', judged.length ? `${judged.filter((x) => x.key === 'ok').length} de ${judged.length}` : '—', 'semanas evaluadas dentro de la meta de su etapa'),
        stat('Peso actual', kg(P.pL), P.ro ? `media de 7 días al ${fmtDate(P.ro.d, true)}` : 'sin pesajes'),
        stat('Cambio total', dkg != null ? `${fmtS(dkg, 2)} kg` : '—', dkg != null ? `${fmtS((dkg / r2(P.P0)) * 100, 1)} % desde ${fmt(P.P0, 2)} kg` : ''),
        stat('Ritmo promedio', rate != null ? `${fmtS(rate)} % por semana` : '—', rate != null ? `en ${fmt(wks, 1)} semanas` : ''),
        stat('Tendencia 14 días', r14 && r14.pct != null ? `${fmtS(r14.pct)} % por semana` : '—', r14 && r14.pct != null ? `últimos 14 días frente a los 14 anteriores${r14.partial ? ' (referencia)' : ''}` : 'faltan pesajes'),
        ...dayStats(v, num(P.ref.s.pasos) ?? num(cfgOf(a).metaPasos), planned, 'días con peso / días de pesaje de las etapas')] },
      ...(WD ? [{ t: 'h', text: 'Peso inicial y peso del día' }, WD.table] : []),
      ...(WS ? [{ t: 'h', text: WS.title }, { t: 'table', head: ['Etapa', 'Meta', 'Peso inicial (kg)', 'Peso final (kg)', 'Diferencia', 'Ritmo prom.', 'Estado'], right: [0, 0, 1, 1, 1, 1, 0], stCol: 6, widths: ['*', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto'], rows: sumRows },
        { t: 'note', items: [WS.hint] }] : []),
      { t: 'h', text: 'Evolución del peso · todo el proceso' }, { t: 'chart', svg: printSvg(pc.svg), legend: legend(...((m) => (m.has('line') && m.size > 1 ? [{ k: 'band', label: 'Meta (rango o ritmo)' }, { k: 'goal', label: 'Meta (trayectoria)' }] : [{ k: m.has('line') ? 'goal' : 'band', label: 'Meta de cada etapa' }]))(new Set(P.byStart.filter((x) => x.s.inicio <= today).map((x) => (bandMode(x.s) === 'line' ? 'line' : 'band')))), { k: 'vmark', label: 'Inicio de etapa' }), legend2: kLegend, legend3: pLegend },
      ...(kTable ? [{ t: 'h', text: kTitle }, kTable] : []),
      { t: 'h', text: 'Todas las semanas' }, weekTable(wkRows),
      ...(bc.svg ? [{ t: 'h', text: `Composición corporal · ${bc.mdef[1]}` }, { t: 'chart', svg: printSvg(bc.svg), small: true, legend: compLegend }] : []),
      { t: 'note', items: notes([...(WD ? [WD.note] : [])].concat(kTable ? [`${kAny ? `${KCAL_NOTE(a, show('kcal'), false, kOT)} Diferencia: ${kMulti ? 'el promedio de la semana' : 'las kcal del plan'} frente al GET (negativo = déficit). ` : ''}${kPs ? `${PASOS_NOTE(show('pasos'), ((m) => (m.length ? `: ${m.join('; ')}` : ''))([...new Set(KS.filter((z) => z.p.meta).map((z) => z.p.meta))].map((v) => { const es = KS.filter((z) => z.p.meta === v).map((z) => `E${z.x.i + 1}`); return `${es.length > 1 ? `${es.slice(0, -1).join(', ')} y ${es[es.length - 1]}` : es[0]}, ${fmt(v)}`; })))} ` : ''}Ritmo prom.: el cambio de peso de la etapa por semana.`] : [])) }];
    return { name, date: today, eyebrow: 'Informe de progreso · todo el proceso', sub: `${P.byStart.length} ${P.byStart.length === 1 ? 'etapa' : 'etapas'} · ${fmtDate(P.first.s.inicio)} – ${fmtDate(P.lastEnd)}`,
      title: `Progreso del proceso · ${name}`, fname: `progreso-proceso-${slug(name)}`, blocks };
  }
  function segReportPdf(rep) {
    const kit = pdfKit(), { W, rule, lines, th } = kit;
    const sec = (text) => ({ table: { widths: [2, '*'], body: [[{ text: '', fillColor: kit.BAR }, { text, style: 'sec', fillColor: DOC.fill, margin: [4, 3, 0, 3] }]] }, layout: 'noBorders', margin: [0, 12, 0, 6] });
    // Cifras clave en una franja con divisiones (como .kpi-strip en la pantalla), de a tres por fila.
    const stats = (items) => {
      const body = []; for (let i = 0; i < items.length; i += 3) body.push([0, 1, 2].map((j) => { const x = items[i + j];
        return x ? { stack: [{ text: x.label, fontSize: 7.5, bold: true, color: '#666' }, { text: x.value, bold: true, fontSize: 12.5, color: x.ink || '#111', margin: [0, 2, 0, 1] }, x.note ? { text: x.note, fontSize: 7.5, color: '#666' } : { text: '' }] } : { text: '' }; }));
      return { table: { widths: ['*', '*', '*'], body, dontBreakRows: true }, layout: { hLineWidth: () => 0.6, vLineWidth: () => 0.6, hLineColor: () => DOC.line, vLineColor: () => DOC.line, paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 5, paddingBottom: () => 6 }, margin: [0, 6, 0, 0] };
    };
    // Con título: va como primera fila de la tabla, así nunca queda solo al pie de una hoja y se repite si la tabla sigue en otra.
    const table = (b, title) => ({ fontSize: 7.6, table: { headerRows: title ? 2 : 1, keepWithHeaderRows: 1, dontBreakRows: true, widths: b.widths,
      body: (title ? [[Object.assign(sec(title), { colSpan: b.head.length, margin: [-4, 6, -4, 3] })].concat(b.head.slice(1).map(() => ({ text: '' })))] : [])
        .concat([b.head.map((h, i) => th(h, b.right[i] ? 'right' : 'left'))]).concat(b.rows.map((r) => (r.group
      ? [{ text: r.group, colSpan: b.head.length, bold: true, fillColor: DOC.fill, fontSize: 7.8 }].concat(b.head.slice(1).map(() => ({ text: '' })))
      : r.cells.map((c, i) => ({ ...((b.noWrap || []).includes(i) && String(c).includes('\n') ? { stack: String(c).split('\n').map((t) => ({ text: t, noWrap: true })) } : { text: c, noWrap: (b.noWrap || []).includes(i) }), alignment: b.right[i] ? 'right' : 'left', bold: !!r.bold || i === b.stCol, color: i === b.stCol ? ST_INK[r.st] || '#111' : '#111', fillColor: r.cur ? DOC.cur : r.bold ? '#f1f1f1' : undefined }))))) },
      layout: Object.assign({}, lines, { hLineWidth: (i) => (i === 0 || (title && i === 1) ? 0 : 0.5) }) });
    const content = [
      { columns: [{ width: '*', stack: [{ text: rep.eyebrow, style: 'eyebrow' }, { text: rep.name, style: 'h1', margin: [0, 2, 0, 0] }, { text: rep.sub, style: 'meta', margin: [0, 2, 0, 0] }] },
        { width: 'auto', text: `Informe al ${fmtDate(rep.date)}`, style: 'meta', alignment: 'right', margin: [0, 12, 0, 0] }], columnGap: 12 }, rule(2, '#111', 6, 2)];
    rep.blocks.forEach((b, i) => {
      const nx = rep.blocks[i + 1];
      if (b.t === 'h') { if (nx && (nx.t === 'chart' || nx.t === 'table')) return; content.push(sec(b.text)); }
      else if (b.t === 'stats') content.push(stats(b.items));
      else if (b.t === 'table') { const h = rep.blocks[i - 1]; content.push(table(b, h && h.t === 'h' ? h.text : null)); }
      else if (b.t === 'note') content.push({ unbreakable: true, stack: b.items.map((x) => ({ text: x, margin: [0, 0, 0, 1.5] })), fontSize: 7.3, color: '#555', margin: [0, 6, 0, 0] });
      else if (b.t === 'chart') { const h = rep.blocks[i - 1], lgRow = (items, mt) => ({ margin: [0, mt, 0, 0], columnGap: 14, columns: items.map((x) => ({ width: 'auto', columnGap: 4, columns: [{ width: 18, svg: legendSvg(x.k), margin: [0, 0.5, 0, 0] }, { width: 'auto', text: x.label, noWrap: true, fontSize: 7.5, color: '#444' }] })) });
        content.push({ unbreakable: true, stack: [h && h.t === 'h' ? sec(h.text) : { text: '' }, b.svg ? { svg: b.svg, width: W } : { text: 'Aún no hay pesajes en estas fechas.', italics: true, color: '#666' }, lgRow(b.legend, 4), ...[b.legend2, b.legend3].filter((l) => l && l.length).map((l) => lgRow(l, 3))] }); }
    });
    return pdfDoc(kit, rep.title, `${rep.eyebrow} · ${rep.name}`, content);
  }
  function segReportHtml(rep) {
    const css = `<style>.sr{font:13px/1.4 -apple-system,"Segoe UI",Roboto,sans-serif;color:#111;max-width:860px;margin:0 auto}.sr .eb{font-size:11px;font-weight:700;color:#2456b5}.sr h1{font-size:26px;margin:2px 0}.sr .sub{color:#333;font-size:12px}.sr .hd{display:flex;justify-content:space-between;gap:12px;border-bottom:3px solid #111;padding-bottom:8px;margin-bottom:10px}.sr h2{font-size:14px;background:#f1f1ef;border-left:3px solid #2f6bd8;padding:4px 8px;margin:20px 0 8px}.sr .st{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#e1e1dc;border:1px solid #e1e1dc}.sr .st>div{background:#fff;padding:8px 10px}.sr .st .l{font-size:11px;font-weight:700;color:#666}.sr .st .v{font-size:17px;font-weight:700}.sr .st .n{font-size:11px;color:#666}.sr table{width:100%;border-collapse:collapse;font-size:11px}.sr th{background:#f3f3f3;font-size:10px;text-align:left}.sr th,.sr td{padding:4px 6px;border-bottom:1px solid #e3e3e3;vertical-align:top;white-space:pre-line}.sr table .r{text-align:right}.sr table .l{text-align:left}.sr .g td{background:#f1f1ef;font-weight:700}.sr .c td{background:#e9f0fc}.sr .b td{font-weight:700;background:#f1f1f1}.sr .nt{font-size:11px;color:#555}.sr .lg{font-size:11px;color:#444;display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:4px}.sr .lg span{display:inline-flex;align-items:center;gap:5px}.sr .lg svg{width:18px;height:10px;flex:none}.sr svg{width:100%;height:auto}@media print{.sr .st,.sr .st>div,.sr h2,.sr .g td,.sr .c td{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>`;
    const blocks = rep.blocks.map((b) => {
      if (b.t === 'h') return `<h2>${esc(b.text)}</h2>`;
      if (b.t === 'stats') return `<div class="st">${b.items.map((x) => `<div><div class="l">${esc(x.label)}</div><div class="v"${x.ink ? ` style="color:${x.ink}"` : ''}>${esc(x.value)}</div><div class="n">${esc(x.note || '')}</div></div>`).join('')}</div>`;
      if (b.t === 'table') return `<table><thead><tr>${b.head.map((h, i) => `<th class="${b.right[i] ? 'r' : 'l'}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => (r.group ? `<tr class="g"><td class="l" colspan="${b.head.length}">${esc(r.group)}</td></tr>`
        : `<tr class="${r.cur ? 'c' : r.bold ? 'b' : ''}">${r.cells.map((c, i) => `<td class="${b.right[i] ? 'r' : 'l'}"${i === b.stCol ? ` style="color:${ST_INK[r.st] || '#111'};font-weight:700"` : ''}>${esc(c)}</td>`).join('')}</tr>`)).join('')}</tbody></table>`;
      if (b.t === 'chart') return `${b.svg || '<p class="nt">Aún no hay pesajes en estas fechas.</p>'}<div class="lg">${b.legend.concat(b.legend2 || [], b.legend3 || []).map((x) => `<span>${legendSvg(x.k)}${esc(x.label)}</span>`).join('')}</div>`;
      if (b.t === 'note') return `<div class="nt">${b.items.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`;
      return '';
    }).join('');
    return `${css}<div class="sr"><div class="hd"><div><div class="eb">${esc(rep.eyebrow)}</div><h1>${esc(rep.name)}</h1><div class="sub">${esc(rep.sub)}</div></div><div class="sub">Informe al ${esc(fmtDate(rep.date))}</div></div>${blocks}</div>`;
  }
  async function segPdf() {
    const a = A(), rep = segReport(a);
    if (!rep) { toast('Define el objetivo y las fechas de una etapa para descargar el informe.'); return; }
    await savePdf({ base: rep.fname, images: [], build: () => segReportPdf(rep), okMsg: 'Informe del seguimiento descargado en PDF.', failMsg: 'No se pudo descargar el informe.',
      fallback: () => deliverDoc({ body: segReportHtml(rep), title: rep.title, fname: `${rep.fname}.html`, what: 'Informe descargado', fail: 'No se pudo descargar el informe.' }) });
  }

  // =====================================================================
  // Modales y avisos
  // =====================================================================
  let modalCb = null;
  function openModal(html, cb = null, wide = false) {
    modalCb = cb;
    $('#modal-root').innerHTML = `<div class="modal-back" data-action="closeModalBack"><div class="modal ${wide ? 'wide' : ''}">${html}</div></div>`;
    const f = $('#modal-root input'); if (f) f.focus();
  }
  function closeModal() { $('#modal-root').innerHTML = ''; modalCb = null; }
  // Diálogo «Apariencia»: modo oscuro o claro.
  function themeModalHtml() {
    const light = THEME.mode === 'light';
    const prev = (p) => `<span class="tp-prev" aria-hidden="true" style="--p-bg:${p.bg};--p-card:${p.card};--p-acc:${p.acc};--p-ink:${p.ink};--p-btn:${p.btn}"><span class="tp-card"><span class="tp-line"></span><span class="tp-bars"><i></i><i></i><i></i><i></i><i></i></span></span><span class="tp-pill"></span><span class="tp-pill"></span></span>`;
    const opt = (attrs, on, p, icon, name, desc) => `<button type="button" class="theme-opt" role="radio" aria-checked="${on}" ${attrs}>${prev(p)}
      <span class="to-name">${icon ? ic(icon, 14) : ''}${name}<span class="to-check">${ic('check', 14)}</span></span><span class="to-desc">${desc}</span></button>`;
    return `<div class="modal-head"><h3>Apariencia</h3><div class="muted small">Solo cambian los colores. Se guarda en este navegador.</div></div>
      <div class="modal-body">
        <div class="theme-sec"><span class="label" id="tm-l">Modo</span>
          <div class="theme-opts" role="radiogroup" aria-labelledby="tm-l">
            ${opt('data-action="setThemeMode" data-mode="dark"', !light, THEME_PREV.dark, 'moon', 'Oscuro', 'Fondo grafito con acento azul')}
            ${opt('data-action="setThemeMode" data-mode="light"', light, THEME_PREV.light, 'sun', 'Claro', 'Fondo gris claro con recuadros blancos')}
          </div></div>
      </div>
      <div class="modal-foot"><button class="btn primary" data-action="closeModal">Listo</button></div>`;
  }
  function refreshThemeModal(focusSel) {
    renderHeader();
    const m = $('#modal-root .modal'); if (!m) return;
    m.innerHTML = themeModalHtml();
    m.querySelector(`.theme-opt${focusSel}`)?.focus();
  }
  function confirmModal(title, text, onOk, okLabel = 'Eliminar') {
    openModal(`<div class="modal-head"><h3>${title}</h3></div><div class="modal-body"><div class="muted">${text}</div></div>
      <div class="modal-foot"><button class="btn ghost" data-action="closeModal">Cancelar</button><button class="btn primary" data-action="modalOk">${okLabel}</button></div>`, onOk);
  }
  function promptModal(title, fields, onOk, okLabel = 'Guardar') {
    openModal(`<div class="modal-head"><h3>${title}</h3></div><div class="modal-body">${fields}</div>
      <div class="modal-foot"><button class="btn ghost" data-action="closeModal">Cancelar</button><button class="btn primary" data-action="modalOk">${okLabel}</button></div>`, onOk);
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  // =====================================================================
  // Imágenes
  // =====================================================================
  let pendingImg = null;
  // Selector de imagen: un <label> con un input de archivo real dentro. Tocar el recuadro abre el selector de forma nativa,
  // lo que funciona también en el teléfono y dentro de la app (donde un clic programado sobre un input oculto puede bloquearse).
  const filePick = (path, push, cls, inner, attrs = '') => `<label class="${cls} file-pick" ${attrs}><input type="file" accept="image/*" class="file-pick-in" data-img-path="${path}"${push ? ' data-img-push' : ''} aria-label="Elegir imagen">${inner}</label>`;
  async function handleImageFile(file, target) {
    if (!file || !target) return;
    try {
      toast('Subiendo imagen…');
      const data = await storeImage(await compressImage(file));
      if (target.push) { const arr = getP(target.path) || []; arr.push(data); setP(target.path, arr); } else setP(target.path, data);
      commit(); toast('Imagen agregada.');
    } catch (e) {
      const c = e && e.code;
      toast(c === 'no_assets' || c === 'not_granted' ? 'En esta vista no se pueden subir imágenes.' : c === 'quota_or_state' ? 'El almacenamiento de imágenes está lleno.' : c === 'too_large' ? 'La imagen es demasiado grande.' : 'No se pudo cargar la imagen. Intenta con otro archivo JPG o PNG.');
    }
  }
  // Alternativas al selector: arrastrar una imagen sobre el recuadro o pegarla (Ctrl/Cmd+V) con el recuadro seleccionado.
  const pickTarget = (lbl) => { const i = lbl && lbl.querySelector('.file-pick-in'); return i ? { path: i.dataset.imgPath, push: i.hasAttribute('data-img-push') } : null; };
  document.addEventListener('dragover', (ev) => { const l = ev.target.closest && ev.target.closest('.file-pick'); if (!l) return; ev.preventDefault(); l.classList.add('drag-over'); });
  document.addEventListener('dragleave', (ev) => { const l = ev.target.closest && ev.target.closest('.file-pick'); if (l) l.classList.remove('drag-over'); });
  document.addEventListener('drop', (ev) => {
    const l = ev.target.closest && ev.target.closest('.file-pick'); if (!l) return;
    ev.preventDefault(); l.classList.remove('drag-over');
    const f = [...(ev.dataTransfer && ev.dataTransfer.files || [])].find((x) => /^image\//.test(x.type));
    if (f) handleImageFile(f, pickTarget(l)); else toast('Arrastra un archivo de imagen (JPG o PNG).');
  });
  document.addEventListener('paste', (ev) => {
    const l = document.activeElement && document.activeElement.closest && document.activeElement.closest('.file-pick'); if (!l) return;
    const it = [...(ev.clipboardData && ev.clipboardData.items || [])].find((x) => x.kind === 'file' && /^image\//.test(x.type));
    if (it) { ev.preventDefault(); handleImageFile(it.getAsFile(), pickTarget(l)); }
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target;
    if (!el.classList || !el.classList.contains('file-pick-in')) return;
    const file = el.files && el.files[0], target = { path: el.dataset.imgPath, push: el.hasAttribute('data-img-push') };
    el.value = '';
    handleImageFile(file, target);
  });
  function compressImage(file, max = 1400, q = 0.82) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/jpeg', q);
        };
        img.onerror = rej; img.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  const blobToDataURL = (b) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
  // En modo sincronizado la imagen se sube al almacenamiento del Artifact y se guarda su id.
  async function storeImage(blob) {
    if (MODE !== 'sync') return blobToDataURL(blob);
    if (!cassets) throw { code: 'no_assets' };
    return (await cassets.upload(blob, { type: 'image/jpeg' })).id;
  }
  const imgSrc = (v) => (!v || String(v).startsWith(FB_REF) ? '' : String(v).startsWith('data:') ? v : '/_blob/' + v); // «pcimg:…»: imagen de la nube aún sin bajar

  // =====================================================================
  // Acciones
  // =====================================================================
  const dtIndex = () => A().dayTypes.indexOf(activeDay(A()));
  let copyCtx = null;
  // Portapapeles interno del menú: una opción completa o un alimento suelto, para pegarlo en cualquier comida.
  let clip = null; // { kind: 'opt' | 'food', pg, data, label, from } · pg: se copió en Población general (otra base de alimentos)
  function mealOptions(dt, name) {
    const k = String(name || '').trim().toLowerCase(), hit = dt.meals.find((m) => m.name.trim().toLowerCase() === k);
    return dt.meals.map((m, i) => `<option value="${m.id}" ${hit && m.id === hit.id ? 'selected' : ''}>${pad(i + 1)} · ${esc(m.name)}${m.time ? ' · ' + esc(m.time) : ''}</option>`).join('')
      + `<option value="__new" ${hit ? '' : 'selected'}>➕ Nueva comida: ${esc(name)}</option>`;
  }
  const commit = () => { save(); render(); };
  // Mover comidas: posición en la pantalla de una tarjeta de comida (Menú diario o Distribución) y animación «FLIP»:
  // la tarjeta, ya en su lugar nuevo, parte desde donde estaba (y0) y se desliza. Sin animación si el sistema pide
  // reducir el movimiento.
  const mealTop = (id) => { const c = document.querySelector(`[data-meal-id="${id}"]`); return c ? c.getBoundingClientRect().top : null; };
  function mvSlide(c, y0, front) {
    if (!c || y0 == null || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dy = y0 - c.getBoundingClientRect().top; if (Math.abs(dy) < 2) return;
    if (front) { c.style.position = 'relative'; c.style.zIndex = '2'; }
    c.style.transition = 'none'; c.style.transform = `translateY(${dy}px)`; c.getBoundingClientRect();
    c.style.transition = 'transform .3s cubic-bezier(.2, .7, .2, 1)'; c.style.transform = '';
  }

  const actions = {
    newAthlete() {
      promptModal('Nuevo atleta', F('Nombre y apellido', '<input class="input" id="m-name" placeholder="Ej.: Sebastián Muñoz">'), () => {
        const n = $('#m-name').value.trim() || 'Nuevo atleta';
        const at = newAthlete(n); S.athletes.push(at); S.activeId = at.id; closeModal(); save(); go('cuestionario');
      }, 'Crear');
    },
    switchAthlete(el) { S.activeId = el.dataset.id; closeModal(); commit(); },
    pickAthlete(el) { S.activeId = el.dataset.id; save(); go('atleta'); },
    newPGClient() {
      promptModal('Nuevo usuario · Población general', F('Nombre y apellido', '<input class="input" id="m-name" placeholder="Ej.: Camila Rojas">'), () => {
        const n = $('#m-name').value.trim() || 'Nuevo usuario', c = { id: uid(), nombre: n, creado: todayISO(), q: newQ(n) };
        pgPlan(c); S.pg.clients.push(c); S.pg.activeId = c.id; closeModal(); save(); go('pg/cuestionario');
      }, 'Crear');
    },
    pickPG(el) { S.pg.activeId = el.dataset.id; save(); go('pg'); },
    delPGClient(el) {
      const c = S.pg.clients.find((x) => x.id === el.dataset.id); if (!c) return;
      confirmModal('Eliminar usuario', `Se eliminará <b>${esc(pgName(c))}</b> de Población general, con su cuestionario y su plan. Esta acción no se puede deshacer.`, () => {
        S.pg.clients = S.pg.clients.filter((x) => x.id !== c.id);
        if (S.pg.activeId === c.id) S.pg.activeId = null;
        closeModal(); commit();
      });
    },
    logout() { logout(); },
    togglePass(el) {
      const inp = $('#login-pass'); if (!inp) return;
      const show = inp.type === 'password'; inp.type = show ? 'text' : 'password';
      el.setAttribute('aria-pressed', String(show)); el.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      el.innerHTML = ic(show ? 'eyeOff' : 'eye', 16); inp.focus();
    },
    dupAthlete(el) {
      const src = S.athletes.find((x) => x.id === el.dataset.id); const c = clone(src);
      c.id = uid(); c.q.nombre = (c.q.nombre || 'Atleta') + ' (copia)'; c.tracking.daily = {}; c.tracking.weeks = {}; c.createdAt = todayISO();
      c.portal = newPortal(); // la copia no hereda el acceso del cliente original
      c.dayTypes.forEach((dt) => dt.meals.forEach((m) => { delete m.listo; })); // ni las comidas marcadas como listas
      S.athletes.push(c); S.activeId = c.id; closeModal(); toast('Plan duplicado (sin seguimiento).'); commit();
    },
    delAthlete(el) {
      const x = S.athletes.find((a) => a.id === el.dataset.id);
      confirmModal('Eliminar atleta', `Se eliminará <b>${esc(x.q.nombre || 'Sin nombre')}</b> con su cuestionario, planificación y seguimiento. Esta acción no se puede deshacer.`, () => {
        S.athletes = S.athletes.filter((a) => a.id !== x.id);
        if (S.activeId === x.id) S.activeId = S.athletes[0]?.id || null;
        closeModal(); commit();
      });
    },
    async exportJSON() {
      const fname = `prepcoach-respaldo-${todayISO()}.json`;
      if (MODE === 'sync' || cdownloads) {
        if (!cdownloads) { toast('En esta vista no se pueden descargar archivos.'); return; }
        try { await cdownloads.save({ filename: fname, data: JSON.stringify(S) }); toast('Respaldo descargado.'); }
        catch (e) { if (e && e.code !== 'declined') toast('No se pudo descargar el respaldo.'); }
        return;
      }
      const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const l = document.createElement('a');
      l.href = url; l.download = fname; l.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    importJSON() { $('#json-input').click(); },
    // ---- Nube en tiempo real (Firebase) ----
    fbStart() {
      closeModal();
      const st = fbState(), wasIn = !!st.email;
      const fail = (e) => {
        if (!wasIn && !FB.user) { st.on = false; fbPersist(); FB.status = 'off'; } else fbSetStatus(FB.user ? FB.status : 'auth');
        render(); toast(e === 'load' ? 'No se pudo cargar la nube (¿sin internet?). Vuelve a intentar.' : fbAuthMsg(e));
      };
      st.on = true; fbPersist(); FB.status = FB.user ? FB.status : 'busy'; render();
      if (!FB.baseOk) fbBaseLoad().then(() => fbSync());
      const go = () => { FB.welcome = true; fbWatchAuth(); if (FB.user) { fbListen(); return; } fbSignIn().catch((e) => { FB.welcome = false; fail(e); }); };
      if (FB.app) go(); else fbLoad().then(go, () => fail('load'));
    },
    fbMenu() {
      const st = fbState(), when = FB.at ? new Date(FB.at).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' }) : '—';
      const msg = FB.status === 'denied' ? `La cuenta ${st.email || ''} no tiene permiso para los datos de PrepCoach: entra con tu cuenta de coach.` : FB.err;
      openModal(`<div class="modal-head"><h3>${ic('cloud', 18)} Sincronización en tiempo real</h3></div><div class="modal-body">
        <div class="gd-info fb-info"><div><span class="muted small">Estado</span><b>${esc(FB.prog || FB_TXT[FB.status] || '')}</b></div><div><span class="muted small">Cuenta</span><b>${esc(st.email || '—')}</b></div><div><span class="muted small">Última sincronización</span><b>${esc(when)}</b></div><div><span class="muted small">Este equipo</span><b>${esc(devName())}</b></div></div>
        ${msg ? `<div class="callout small" style="margin-top:10px">${esc(msg)}</div>` : ''}
        <p class="muted small" style="margin:10px 0 0">Cada cambio se sube un par de segundos después y aparece solo en tus otros equipos. Sin internet sigues trabajando: los cambios se suben al volver la conexión. Si dos equipos cambian el mismo dato, queda el cambio más reciente y la otra versión se guarda en la nube${st.lost ? ` (versiones guardadas: ${st.lost})` : ''}.</p></div>
        <div class="modal-foot"><button class="btn ghost danger" data-action="fbOff">Salir en este equipo</button><span class="spacer"></span><button class="btn" data-action="closeModal">Cerrar</button>
        ${FB.user && FB.status !== 'denied' ? '<button class="btn primary" data-action="fbNow">Sincronizar ahora</button>' : '<button class="btn primary" data-action="fbSignInBtn">Entrar con Google</button>'}</div>`, null, true);
    },
    fbSignInBtn() {
      closeModal();
      if (!FB.app) { fbBoot(); toast('Cargando la nube… vuelve a tocar «Entrar con Google» en un momento.'); return; }
      fbWatchAuth(); fbSignIn().catch((e) => toast(fbAuthMsg(e)));
    },
    fbNow() { closeModal(); FB.err = ''; if (FB.user && !FB.unsub) fbListen(); else fbSync(); },
    fbResolve() { if (FB.pending) fbAsk(); else fbSync(); },
    fbPick(el) {
      const p = FB.pending; closeModal(); if (!p) return;
      const cloud = el.dataset.v === 'cloud';
      if (cloud) saveFile(`prepcoach-respaldo-${todayISO()}-este-equipo.json`, JSON.stringify(S));
      p.ids.forEach((id) => { FB.force[id] = cloud ? 'rem' : 'loc'; });
      FB.pending = null; fbState().linked = true; fbPersist(); fbSetStatus('busy'); fbSync();
      toast(cloud ? 'Listo: se usan los datos de la nube. Los de este equipo se descargaron como respaldo.' : 'Listo: se subieron los datos de este equipo. La versión de la nube quedó guardada allá.');
    },
    fbOff() {
      closeModal();
      confirmModal('Salir de la nube en este equipo', 'Este equipo deja de sincronizarse. Tus datos quedan guardados aquí y en la nube; puedes volver a activarlo cuando quieras.', async () => {
        closeModal();
        const st = fbState(); fbStop(); clearTimeout(FB.timer); FB.timer = null; FB.pending = null; st.on = false; fbPersist();
        try { if (FB.auth) await FB.au.signOut(FB.auth); } catch { /* nada */ }
        FB.user = null; FB.status = 'off'; FB.err = ''; render(); toast('Listo: este equipo ya no se sincroniza.');
      }, 'Salir');
    },
    // Activar la nube en este equipo (fbStart). Se precarga la nube: al tocar «Activar», Google abre su ventana al tiro.
    cloudMenu() {
      fbLoad().catch(() => {});
      const old = driveOld().on;
      openModal(`<div class="modal-head"><h3>${ic('cloud', 18)} Sincronizar tus equipos</h3></div><div class="modal-body">
        <div class="fb-rec"><div><b>${ic('cloud', 15)} Nube en tiempo real</b><p>Tus cambios aparecen en tus otros equipos (computador, celular…) en un par de segundos, sin elegir versiones. En cada equipo entras una sola vez con tu cuenta de Google y la sesión queda abierta. Sin internet sigues trabajando: los cambios se suben al volver la conexión.</p></div><button class="btn primary" data-action="fbStart">Activar en este equipo</button></div>
        <p class="muted small" style="margin:0">Si este equipo ya tiene datos distintos de los de la nube, la app te pregunta una sola vez cuáles usar; los que no elijas quedan como respaldo.${old ? ' La sincronización con Google Drive se quitó: tu archivo de Drive queda como copia.' : ''}</p></div>
        <div class="modal-foot"><span class="spacer"></span><button class="btn" data-action="closeModal">Cerrar</button></div>`, null, true);
    },
    // Oculta el aviso «Google Drive ya no sincroniza» en este equipo (el resto de su clave no cambia).
    driveNoteOff() { driveNoteHide(); },
    // Cuestionario › Importar desde documento (.docx): elegir el archivo, revisar y completar.
    qImport() {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'; inp.hidden = true;
      inp.addEventListener('change', () => { const f = inp.files[0]; inp.remove(); if (f) qImpFile(f); }); inp.addEventListener('cancel', () => inp.remove());
      document.body.appendChild(inp); inp.click();
    },
    qImpCancel() { T.qImp = null; render(); window.scrollTo(0, 0); },
    qImpFilter(el) { if (T.qImp) { T.qImp.filter = el.dataset.v; render(); } },
    qImpPick(el) { if (T.qImp) { T.qImp.pick[el.dataset.k] = el.dataset.v; render(); refocus(`[data-action="qImpPick"][data-k="${el.dataset.k}"][data-v="${el.dataset.v}"]`); } },
    qImpAll(el) { const X = T.qImp; if (!X) return; X.items.forEach((it) => { if (it.has && !it.same) X.pick[it.k] = el.dataset.v; }); render(); },
    // Edición en la revisión: el lápiz abre una respuesta «Tal cual»; «Editar tabla» abre una tabla completa.
    qImpEdit(el) {
      const X = T.qImp, it = X && X.items.find((x) => x.k === el.dataset.k); if (!it) return;
      it.open = true; render();
      // El cursor queda al final del texto, para seguir escribiendo sin borrar lo que dice.
      setTimeout(() => { const t = document.querySelector(`tr[data-qi="${it.k}"] .qi-ed :is(input, select, textarea, button)`); if (!t) return; t.focus({ preventScroll: true });
        if (/^(INPUT|TEXTAREA)$/.test(t.tagName)) { const n = t.value.length; try { t.setSelectionRange(n, n); } catch { /* sin cursor */ } } }, 0);
    },
    qImpGrid(el) {
      const X = T.qImp, it = X && X.items.find((x) => x.k === el.dataset.k); if (!it) return;
      it.open = !it.open; render(); refocus(`[data-action="qImpGrid"][data-k="${it.k}"]`);
    },
    // «Volver a lo leído»: deja la respuesta como se leyó del documento (en la frecuencia, solo esa fila).
    qImpReset(el) {
      const X = T.qImp; if (!X) return; const [k, j] = el.dataset.k.split(':');
      const it = X.items.find((x) => x.k === k); if (!it) return;
      if (j != null) { const x = it.frec[+j]; x.e = { v: x.r.v || '', frec: x.frec }; } else it.e = qiE(it);
      render(); refocus(j != null ? `[data-qi="frec"] [data-bind^="#qImp.items.${X.items.indexOf(it)}.frec.${j}."]` : `[data-qi="${k}"] :is(.qi-ed, table) :is(input, select, textarea, button)`);
    },
    qImpDay(el) {
      const X = T.qImp, it = X && X.items.find((x) => x.k === el.dataset.k); if (!it) return;
      const d = +el.dataset.d; it.e.on = it.e.on.includes(d) ? it.e.on.filter((x) => x !== d) : [...it.e.on, d].sort((x, y) => x - y);
      render(); refocus(`[data-action="qImpDay"][data-d="${d}"]`);
    },
    qImpSup(el) {
      const X = T.qImp, it = X && X.items.find((x) => x.k === el.dataset.k); if (!it) return;
      const i = X.items.indexOf(it), l = it.e.list;
      if (el.dataset.j != null) { l.splice(+el.dataset.j, 1); render(); refocus(`[data-action="qImpSup"][data-k="${it.k}"]:not([data-j])`); return; }
      l.push({ cual: '', dia: '', horario: '', cantidad: '', marca: '' }); render(); refocus(`[data-bind="#qImp.items.${i}.e.list.${l.length - 1}.cual"]`);
    },
    qImpApply() {
      const X = T.qImp, a = qCtx().o; if (!X || !a || X.aid !== a.id) return;
      const old = JSON.parse(JSON.stringify(a.q)), go = X.items.filter((it) => qiWill(X, it));
      const ed = go.filter((it) => qiEdited(it)).length;
      go.forEach((it) => qiApply(a.q, it));
      T.qImp = null; T.qUndo = { aid: a.id, q: old, file: X.file, n: go.length, ed };
      commit(); window.scrollTo(0, 0);
    },
    qImpUndo() { const U = T.qUndo, a = qCtx().o; if (!U || !a || U.aid !== a.id) return; a.q = U.q; T.qUndo = null; commit(); toast('Se deshizo la importación: el cuestionario quedó como antes.'); },
    qImpUndoHide() { T.qUndo = null; render(); },
    // Ir a una sección del cuestionario (el del atleta o el de Población general, según el enlace).
    goQ(el, ev) { ev.preventDefault(); const r = (el.getAttribute('href') || '#/cuestionario').slice(2); if (curRoute !== r) go(r); setTimeout(() => document.getElementById(el.dataset.id)?.scrollIntoView({ behavior: 'smooth' }), 60); },
    print() { window.print(); },
    toggleQDay(el) {
      const q = qCtx().o.q, d = +el.dataset.d, on = qTrainDays(q);
      q.diasEntreno = on.includes(d) ? on.filter((x) => x !== d) : [...on, d].sort((x, y) => x - y); commit();
    },
    addSup() { qCtx().o.q.suplementos.push({ cual: '', dia: '', horario: '', cantidad: '', marca: '' }); commit(); },
    delSup(el) { qCtx().o.q.suplementos.splice(+el.dataset.i, 1); commit(); },

    setEq(el, ev) { if (ev.target.closest('input')) return; A().req.ecuacion = el.dataset.id; commit(); },
    setFactor(el) { A().req.factor = parseFloat(el.dataset.v); commit(); },
    setObj(el) { A().req.objetivo = el.dataset.v; commit(); },
    toggleKmHow() { T.kmHow = !T.kmHow; render(); },
    toggleGbHow() { T.gbHow = !T.gbHow; render(); },
    // Base de la calculadora de Requerimientos: la fórmula (sin el campo) o el mantenimiento observado de una etapa.
    setGetBase(el) { const a = A(), v = el.dataset.v, fromPanel = !!el.closest('.kc-maint'); if (v === 'formula') delete a.req.getBase; else a.req.getBase = v;
      commit(); if (fromPanel) toast('Listo: es la base de la calculadora de Plan › Requerimientos.'); },
    // Calorías de la semana: cada toque pasa el día al siguiente tipo de día (solo en la calculadora, no en la etapa).
    cycleWeekDay(el) {
      const a = A(), dts = a.dayTypes || [], wp = weekPlan(a); if (!wp || dts.length < 2) return;
      const d = +el.dataset.d, ids = wp.days.map((x) => x.id);
      ids[d] = dts[(dts.indexOf(wp.days[d]) + 1) % dts.length].id; a.req.semana = ids; commit();
    },
    resetWeekPlan() { delete A().req.semana; commit(); },
    setVolUnit(el) { const r = A().req; if (r.volUnit === el.dataset.v) return; const p = num(r.pctVol); const k = 30.44 / 7; if (p != null) r.pctVol = Math.round((el.dataset.v === 'sem' ? p / k : p * k) * 1000) / 1000; r.volUnit = el.dataset.v; commit(); },
    useQ() {
      const a = A(), q = a.q, r = a.req;
      r.peso = num(q.peso); r.altura = num(q.altura) != null && num(q.altura) < 3 ? num(q.altura) * 100 : num(q.altura); r.edad = num(q.edad); r.sexo = q.sexo || ''; r.grasa = num(q.grasa); r.pasos = stepsFromQ(a);
      toast('Datos copiados desde el cuestionario.'); commit();
    },

    setDay(el) { A().activeDay = el.dataset.id; A().ui.menuView = 'dia'; commit(); },
    menuView(el) { const v = el.dataset.v; T.recEdit = null; A().ui.menuView = MENU_VIEWS.includes(v) ? v : 'dia'; save(); go('plan/menu'); },
    // Distribución de comidas (ruta plan/dist), dentro del Menú diario; distDay elige su tipo de día sin salir de ella.
    goDist() { T.recEdit = null; go('plan/dist'); },
    distDay(el) { A().activeDay = el.dataset.id; commit(); },
    // Requerimientos › Ecuaciones de TMB: plegar o desplegar la tabla (se recuerda, como las comidas contraídas).
    toggleEqs() { if (collapsed.has('req-eq')) collapsed.delete('req-eq'); else collapsed.add('req-eq'); saveCollapsed(); render(); },
    // Lista de compras: se imprime sola (no va en Descargar planificación).
    shopPrev() { T.shopPrev = !T.shopPrev; render(); },
    // Lista de compras: quitar un producto solo de la lista (a.compras[clave].fuera = true; el Menú diario no cambia) y
    // volver a agregarlo. El foco pasa al producto siguiente (o al anterior) para seguir quitando.
    shopDel(el) {
      const a = A(), k = el.dataset.k, tr = el.closest('.shop-row'), name = (tr && tr.querySelector('.shop-pn b') && tr.querySelector('.shop-pn b').textContent) || 'El producto';
      const near = tr && (tr.nextElementSibling || tr.previousElementSibling), nk = near && near.dataset.shop;
      if (!isPlain(a.compras)) a.compras = {};
      if (!isPlain(a.compras[k])) a.compras[k] = {};
      a.compras[k].fuera = true; commit();
      const f = nk && document.querySelector(`[data-action="shopDel"][data-k="${CSS.escape(nk)}"]`); if (f) f.focus({ preventScroll: true });
      toast(`«${name}» se quitó de la lista. El Menú diario no cambia; puedes volver a agregarlo abajo.`);
    },
    shopRestore(el) {
      const a = A(), k = el.dataset.k, v = a.compras && a.compras[k]; if (v) delete v.fuera; commit();
      const tr = document.querySelector(`.shop-row[data-shop="${CSS.escape(k)}"]`);
      if (tr) { tr.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); tr.classList.add('mv-flash'); const b = tr.querySelector('[data-action="shopDel"]'); if (b) b.focus({ preventScroll: true }); }
    },
    printPor() { printPor(); },
    printShop() { const a = A(); deliverDoc({ body: shopSheet(a), title: `Lista de compras · ${a.q.nombre || ''}`, fname: `lista-de-compras-${slug(a.q.nombre || 'atleta')}.html`, what: 'Lista de compras descargada', fail: 'No se pudo preparar la lista de compras.' }); },
    // Resumen del menú: tocar una comida lleva a ella en su tipo de día.
    summaryMeal(el) {
      const a = A(), id = el.dataset.id; a.activeDay = el.dataset.day; a.ui.menuView = 'dia'; collapsed.delete(id); saveCollapsed(); save(); go('plan/menu');
      setTimeout(() => document.getElementById('meal-' + id)?.scrollIntoView({ block: 'start' }), 60);
    },
    // Calendario de alimentación (Menú diario)
    fcMonth(el) { T.fcMonth = fcShift(fcMonth(), +el.dataset.d || 0); render(); },
    fcToday() { T.fcMonth = null; render(); },
    fcBrush(el) { T.fcBrush = el.dataset.id; render(); },
    fcFold() { fcFolded = !fcFolded; lsSet('prepcoach-calfold', fcFolded ? '1' : '0'); render(); },
    fcClear() {
      const a = A(), ym = fcMonth(), cal = calOf(a), ks = Object.keys(cal).filter((d) => d.startsWith(`${ym}-`)), mn = `${CAL_M[+ym.slice(5) - 1].toLowerCase()} de ${ym.slice(0, 4)}`;
      confirmModal('Quitar marcas del mes', `Se quitarán los <b>${ks.length}</b> días marcados a mano en ${mn}: volverán a lo que definan las etapas. Los demás meses no cambian.`, () => { ks.forEach((d) => { delete cal[d]; }); closeModal(); commit(); }, 'Quitar');
    },
    addDayType() {
      promptModal('Nuevo tipo de día', `${F('Nombre', '<input class="input" id="m-name" placeholder="Ej.: Recarga, Día alto, Competencia">')}
        ${F('Copiar comidas desde', `<select class="select" id="m-copy"><option value="">Comidas por defecto</option>${A().dayTypes.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>`)}`, () => {
        const a = A(); const n = $('#m-name').value.trim() || 'Nuevo día'; const from = a.dayTypes.find((d) => d.id === $('#m-copy').value);
        const dt = from ? Object.assign(clone(from), { id: uid(), name: n }) : newDayType(n, '', 0, trainMeals());
        dt.color = DAY_COLORS[a.dayTypes.length % DAY_COLORS.length];
        if (from) dt.meals.forEach((m) => { const ei = m.options.findIndex((o) => o.id === m.ej); m.id = uid(); m.options.forEach((o) => { o.id = uid(); }); m.ej = ei >= 0 ? m.options[ei].id : null; });
        a.dayTypes.push(dt); a.activeDay = dt.id; closeModal(); commit();
      }, 'Crear');
    },
    editDayType(el) {
      const dt = A().dayTypes.find((d) => d.id === el.dataset.id);
      promptModal('Editar tipo de día', `${F('Nombre', `<input class="input" id="m-name" value="${esc(dt.name)}">`)}
        ${F('Color', `<div class="chips">${DAY_COLORS.map((c) => `<label class="chip"><input type="radio" name="m-color" value="${c}" ${c === dt.color ? 'checked' : ''}><span class="color-dot" style="background:${dcol(c)}"></span></label>`).join('')}</div>`)}`, () => {
        dt.name = $('#m-name').value.trim() || dt.name; dt.color = ($('input[name="m-color"]:checked') || {}).value || dt.color; closeModal(); commit();
      });
    },
    dupDayType(el) {
      const a = A(); const src = a.dayTypes.find((d) => d.id === el.dataset.id); const c = clone(src);
      c.id = uid(); c.name = src.name + ' (copia)'; c.color = DAY_COLORS[a.dayTypes.length % DAY_COLORS.length];
      c.meals.forEach((m) => { const ei = m.options.findIndex((o) => o.id === m.ej); m.id = uid(); delete m.listo; m.options.forEach((o) => { o.id = uid(); }); m.ej = ei >= 0 ? m.options[ei].id : null; });
      a.dayTypes.push(c); a.activeDay = c.id; commit();
    },
    delDayType(el) {
      const a = A(); const dt = a.dayTypes.find((d) => d.id === el.dataset.id);
      confirmModal('Eliminar tipo de día', `Se eliminará <b>${esc(dt.name)}</b> con sus comidas y menú.`, () => {
        a.dayTypes = a.dayTypes.filter((d) => d.id !== dt.id); a.activeDay = a.dayTypes[0].id;
        const cal = calOf(a); Object.keys(cal).forEach((d) => { if (cal[d] === dt.id) delete cal[d]; });
        closeModal(); commit();
      });
    },
    addMeal() {
      const a = A(), dt = activeDay(a); dt.meals.push(newMeal(`Comida ${dt.meals.length + 1}`, '', 0)); commit();
      // En «Distribución de comidas» la comida nueva queda al final de la lista: se lleva la vista hasta ella, con el nombre listo para escribir.
      if ((planRoute() || [])[0] === 'dist') setTimeout(() => { const el = $(`[data-bind="dayTypes.${a.dayTypes.indexOf(dt)}.meals.${dt.meals.length - 1}.name"]`); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); el?.select(); }, 0);
    },
    // «Traer nombre del menú»: el nombre de la comida pasa a ser la descripción de su opción principal en el Menú diario.
    nameFromMenu(el) {
      const m = activeDay(A()).meals[+el.dataset.i], t = m && mealMenuName(m);
      if (!t) { toast('Esta comida aún no tiene descripción en el Menú diario.'); return; }
      m.name = t; commit(); toast(`Nombre traído del menú: «${t}».`);
    },
    // Desde la imagen de una comida en «Distribución»: abre esa comida en el Menú diario (ahí se agrega o cambia la imagen).
    pickExample(el) { openModal(examplePicker(activeDay(A()), +el.dataset.i), null, true); },
    setExample(el) {
      const m = activeDay(A()).meals[+el.dataset.i], o = m && m.options[+el.dataset.k]; if (!o) return;
      m.ej = o.id; closeModal(); commit();
    },
    openMealInMenu(el) {
      const id = el.dataset.id; closeModal(); collapsed.delete(id); saveCollapsed(); go('plan/menu');
      setTimeout(() => document.getElementById('meal-' + id)?.scrollIntoView({ block: 'start' }), 60);
    },
    delMeal(el) {
      const dt = activeDay(A()); const m = dt.meals[+el.dataset.i];
      confirmModal('Eliminar comida', `Se eliminará <b>${esc(m.name)}</b> y todas sus opciones de menú.`, () => { dt.meals.splice(+el.dataset.i, 1); closeModal(); commit(); });
    },
    // Subir o bajar una comida (Menú diario y Distribución): se intercambia con la vecina y las dos cambian de número
    // (01 ⇄ 02, opción 1.1 ⇄ 2.1) en todas partes. Para que el cambio se vea: las dos se deslizan a su lugar nuevo
    // (mvSlide) y la movida queda resaltada un momento (.mv-flash; sin aviso, que taparía sus flechas). Si su encabezado
    // quedaría fuera de la pantalla (comidas abiertas y altas), la página la sigue. El foco sigue en su flecha.
    moveMeal(el) {
      const dt = activeDay(A()); const i = +el.dataset.i, d = +el.dataset.d, j = i + d;
      if (j < 0 || j >= dt.meals.length) return;
      const m = dt.meals[i], nb = dt.meals[j], y0 = mealTop(m.id), yn = mealTop(nb.id);
      [dt.meals[i], dt.meals[j]] = [dt.meals[j], dt.meals[i]]; commit();
      const card = document.querySelector(`[data-meal-id="${m.id}"]`);
      if (card && y0 != null) {
        const y1 = card.getBoundingClientRect().top, hh = Math.min(card.offsetHeight, 96);
        // Arriba puede haber barras fijas: se considera a la vista si no sube más allá de donde estaba o del 30 % superior.
        if (y1 < Math.min(y0, innerHeight * 0.3) || y1 + hh > innerHeight - 8) window.scrollBy(0, y1 - y0);
        mvSlide(card, y0, true); mvSlide(document.querySelector(`[data-meal-id="${nb.id}"]`), yn);
        card.classList.add('mv-flash');
      }
      refocus(`[data-action="moveMeal"][data-i="${j}"][data-d="${d}"]`, `[data-action="moveMeal"][data-i="${j}"]`);
    },

    copyTo(el) {
      const a = A(), from = activeDay(a), src = getP(el.dataset.m), k = +el.dataset.k;
      const def = a.dayTypes.find((d) => d.id !== from.id) || from;
      copyCtx = { src, k };
      promptModal('Copiar a otro tipo de día', `
        <div class="callout small">La copia queda <b>independiente</b>: lo que cambies después en una no afecta a la otra.</div>
        ${F('Qué copiar', `<select class="select" id="m-what"><option value="opt">Solo la opción ${esc(String(k + 1))}${src.options[k].title ? ' · ' + esc(src.options[k].title.slice(0, 40)) : ''}</option><option value="all">La comida completa (${src.options.length} ${src.options.length === 1 ? 'opción' : 'opciones'})</option></select>`)}
        ${F('Tipo de día de destino', `<select class="select" id="m-day">${a.dayTypes.map((d) => `<option value="${d.id}" ${d.id === def.id ? 'selected' : ''}>${esc(d.name)}${d.id === from.id ? ' (este mismo día)' : ''}</option>`).join('')}</select>`)}
        ${F('Comida de destino', `<select class="select" id="m-meal">${mealOptions(def, src.name)}</select>`, 'Se agrega como opción nueva de esa comida. Si la comida está vacía, la copia ocupa su lugar.')}`, () => {
        const dest = a.dayTypes.find((d) => d.id === $('#m-day').value), mid = $('#m-meal').value;
        const opts = ($('#m-what').value === 'all' ? src.options : [src.options[k]]).map((o) => Object.assign(clone(o), { id: uid() }));
        let target;
        if (mid === '__new') {
          target = Object.assign(newMeal(src.name, src.time, 0), { pP: src.pP, pC: src.pC, pG: src.pG, options: opts, sel: 0, active: 0 });
          dest.meals.push(target);
        } else {
          target = dest.meals.find((m) => m.id === mid);
          const o0 = target.options[0], empty = target.options.length === 1 && optEmpty(o0);
          if (empty) { target.options = opts; target.sel = 0; target.active = 0; } else { opts.forEach((o) => { if (o.actual === true) delete o.actual; }); target.active = target.options.length; target.options.push(...opts); }
          collapsed.delete(target.id); saveCollapsed();
        }
        copyCtx = null; closeModal(); commit();
        toast(`Copiado a ${dest.name} · ${target.name}${mid === '__new' ? '. Ajusta sus porcentajes en Distribución.' : ''}`);
      }, 'Copiar');
    },
    // ---- Recetario ----
    // Guarda la opción visible de una comida como receta (o actualiza la receta que salió de esa opción).
    saveRecipe(el) {
      const a = A(), m = getP(el.dataset.m), o = m && m.options[+el.dataset.k]; if (!o) return;
      if (!String(o.title || '').trim() && !optAllLines(o).some(lineHas)) { toast('La opción está vacía: ponle nombre o agrega alimentos antes de guardarla.'); return; }
      const ex = recipesOf().find((r) => r.srcOpt === o.id), cats = recipeCatList(a);
      promptModal('Guardar en el recetario', `
        <div class="callout small">El recetario es tuyo: la receta queda disponible para todos tus ${PGX() ? 'usuarios de Población general' : 'atletas'}, en cualquier comida de cualquier tipo de día. Se guarda una copia (nombre, imagen, alimentos y notas): si después cambias esta opción, la receta no cambia hasta que la guardes de nuevo.</div>
        ${ex ? F('Esta opción ya está en el recetario', `<select class="select" id="r-mode"><option value="upd">Actualizar «${esc(ex.name)}»</option><option value="new">Guardarla como receta nueva</option></select>`) : ''}
        ${F('Nombre de la receta', `<input class="input" id="r-name" value="${esc(String(o.title || '').trim())}" placeholder="Ej.: Avena con yogur, plátano y pan con huevo">`)}
        ${F('Tiempo de comida', `<input class="input" id="r-cat" list="r-cats" value="${esc(ex ? ex.cat || '' : String(m.name || '').trim())}" placeholder="Ej.: Desayuno"><datalist id="r-cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`, 'El recetario agrupa las recetas por tiempo de comida.')}`, () => {
        const name = $('#r-name').value.trim() || String(o.title || '').trim() || String(m.name || '').trim() || 'Receta', cat = $('#r-cat').value.trim();
        const data = { name, cat, image: o.image || null, foods: clone(o.foods || []), notes: o.notes || '', srcOpt: o.id, updatedAt: todayISO(), ...(isSteps(o) ? { steps: clone(o.steps) } : {}) };
        const upd = ex && $('#r-mode') && $('#r-mode').value === 'upd';
        if (upd) { Object.assign(ex, data); if (!isSteps(o)) delete ex.steps; } else recipesOf().push(Object.assign({ id: uid(), createdAt: todayISO() }, data));
        closeModal(); commit(); toast(`«${name}» ${upd ? 'actualizada' : 'guardada'} en el recetario${cat ? ` · ${cat}` : ''}.`);
      }, 'Guardar');
    },
    // Agrega una receta como opción nueva en la comida que se elija, de cualquier tipo de día del atleta activo.
    // Plan › Menú diario: en una comida, «Del recetario» abre las recetas (las de ese tiempo de comida primero) para agregarla ahí.
    mealFromRecipe(el) { openModal(recipePickHtml(A(), el.dataset.m), null, true); },
    pickRecipe(el) {
      const r = recipesOf().find((x) => x.id === el.dataset.id), m = getP(el.dataset.m); if (!r || !m || !Array.isArray(m.options)) return;
      const k = addOptToMeal(m, recipeOption(r), !!($('#m-main') && $('#m-main').checked)), dt = A().dayTypes.find((d) => d.meals.includes(m));
      closeModal(); commit();
      toast(`«${r.name}» agregada a ${m.name || 'la comida'} (opción ${dt ? dt.meals.indexOf(m) + 1 : ''}.${k + 1})${m.sel === k ? ' como opción principal ★' : ''}.`);
    },
    recipeToMeal(el) {
      const a = A(), r = recipesOf().find((x) => x.id === el.dataset.id); if (!r) return;
      const nm = String(r.cat || '').trim() || 'Comida', key = normTxt(nm);
      const def = a.dayTypes.find((d) => d.id === a.activeDay && d.meals.some((m) => normTxt(m.name) === key)) || a.dayTypes.find((d) => d.meals.some((m) => normTxt(m.name) === key)) || activeDay(a);
      copyCtx = { src: { name: nm } }; // para recargar las comidas al cambiar el tipo de día
      promptModal(`Agregar «${esc(r.name)}» a una comida`, `
        ${F('Tipo de día', `<select class="select" id="m-day">${a.dayTypes.map((d) => `<option value="${d.id}" ${d.id === def.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>`)}
        ${F('Tiempo de comida', `<select class="select" id="m-meal">${mealOptions(def, nm)}</select>`, 'Se agrega como opción nueva de esa comida (si la comida está vacía, ocupa su lugar). La copia es independiente de la receta.')}
        <label class="chk-line"><input type="checkbox" id="m-main"> Usarla como opción principal (★, la que cuenta en el total del día)</label>`, () => {
        const dest = a.dayTypes.find((d) => d.id === $('#m-day').value), mid = $('#m-meal').value;
        const o = recipeOption(r);
        let target, k = 0;
        if (mid === '__new') { target = Object.assign(newMeal(nm, '', 0), { options: [o], sel: 0, active: 0 }); dest.meals.push(target); }
        else { target = dest.meals.find((m) => m.id === mid); k = addOptToMeal(target, o, $('#m-main').checked); }
        copyCtx = null; closeModal(); commit();
        toast(`«${r.name}» agregada a ${dest.name} · ${target.name} (opción ${dest.meals.indexOf(target) + 1}.${k + 1})${mid === '__new' ? '. Ajusta sus porcentajes en Distribución.' : '.'}`);
      }, 'Agregar');
    },
    // Editar una receta del recetario: abre el editor completo (alimentos, notas, nombre, tiempo de comida e imagen).
    editRecipe(el) {
      const r = recipesOf().find((x) => x.id === el.dataset.id); if (!r) return;
      T.recEdit = r.id; ddClose(); render();
      setTimeout(() => { const ed = $('#rec-edit'); if (ed) { ed.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); } }, 0);
    },
    // Volver del editor al recetario, con la receta a la vista.
    recipeDone() {
      const id = T.recEdit; T.recEdit = null; ddClose(); render();
      setTimeout(() => { const c = document.querySelector(`.rec-card[data-rec="${id}"]`); if (c) { c.scrollIntoView({ block: 'center' }); c.classList.add('mv-flash'); } }, 0);
    },
    delRecipe(el) {
      const r = recipesOf().find((x) => x.id === el.dataset.id); if (!r) return;
      confirmModal('Eliminar receta', `Se eliminará <b>${esc(r.name || 'la receta')}</b> del recetario. Las comidas donde ya la agregaste no cambian.`, () => {
        const rs = recipesOf(), ri = rs.indexOf(r); if (ri >= 0) rs.splice(ri, 1); closeModal(); commit();
      });
    },
    // Objetivos de la etapa (pestaña Planificación)
    // Copia en la etapa lo que la calculadora (Plan › Requerimientos) da en este momento para cada tipo de día.
    pullReqs(el) {
      const a = A(), i = +el.dataset.i, s = stagesOf(a)[i]; if (!s) return;
      const rc = reqCalc(a), got = a.dayTypes.map((dt) => [dt, calcTargets(a, dt, rc)]).filter(([, t]) => t.ok);
      if (!got.length) { toast('La calculadora aún no tiene resultados: completa Plan › Requerimientos.'); return; }
      const apply = () => {
        if (!isPlain(s.reqs)) s.reqs = {};
        const r2 = (v) => Math.round(v * 100) / 100;
        got.forEach(([dt, t]) => { s.reqs[dt.id] = Object.assign(roundReq(t), s.macroMode === 'gkg' && t.peso ? { pk: r2(t.p / t.peso), ck: r2(t.c / t.peso), gk: r2(t.g / t.peso) } : {}); });
        closeModal(); toast(`Requerimientos traídos a E${i + 1} «${s.tipo}».`); commit();
      };
      if (stageHasReqs(a, s)) confirmModal('Traer requerimientos', `Se reemplazarán los requerimientos anotados en <b>E${i + 1} «${esc(s.tipo)}»</b> por los de la calculadora:<br>${got.map(([dt, t]) => `<b>${esc(dt.name)}</b>: ${calcLine(t)}`).join('<br>')}`, apply, 'Reemplazar');
      else apply();
    },
    // Peak week por día: elegir el día que se edita (T.pwSel, transitorio), copiarlo a otros, vaciarlo.
    pwPick(el) {
      const i = +el.dataset.i, s = stagesOf(A())[i], n = +el.dataset.n; if (!s || n < 1 || n > Math.min(pwLen(s), PW_MAX)) return;
      const dir = n - pwSel(s); T.pwSel = Object.assign(T.pwSel || {}, { [s.id]: n }); render();
      // El foco sigue en la ficha tocada o, con las flechas del día, en la flecha del mismo sentido (en un extremo, la otra).
      if (el.classList.contains('pw-sd')) refocus(`.pw-sd[data-i="${i}"][data-n="${n}"]`);
      else refocus(`.pw-day [data-action="pwPick"][data-i="${i}"][data-n="${n + dir}"]`, `.pw-day [data-action="pwPick"][data-i="${i}"]`);
    },
    // Copiar un día (data-n) o un tipo de día de antes (data-old) a los días que se marquen: se copia todo y reemplaza lo que tenían.
    pwCopy(el) {
      const a = A(), i = +el.dataset.i, s = stagesOf(a)[i]; if (!s) return;
      const n = Math.min(pwLen(s), PW_MAX), from = el.dataset.old ? null : +el.dataset.n, od = el.dataset.old ? pwDaysOf(s).find((d) => d.id === el.dataset.old) : null; if (!n || (!from && !od)) return;
      const src = od || pwDayOf(s, from), reqs = isPlain(s.reqs) ? s.reqs[od ? od.id : pwKey(from)] : null, nm = String(src.name || '').trim();
      const what = od ? `«${esc(nm || 'Tipo de día')}»` : `el día ${from}${nm ? ` («${esc(nm)}»)` : ''}`;
      const row = (k) => { const d = pwDayOf(s, k), t = stageTargets(a, s, { id: pwKey(k) }), x = String(d.name || '').trim(), has = pwHas(s, k);
        return `<label class="pw-cp"><input type="checkbox" class="pw-cp-in" value="${k}"><span><b>Día ${k}</b> · ${pwDate(s, k)}</span><span class="pw-cp-now${has ? '' : ' muted'}">${has ? `${esc(x || 'Sin nombre')}${t.kcal != null ? ` · ${fmt(t.kcal)} kcal` : ''}` : 'vacío'}</span></label>`; };
      promptModal(`Copiar ${what}`, `<div class="callout small">Se copia todo: nombre, requerimientos (con el rango de carbohidratos), hidratación, pasos, entrenamiento y comentarios. Lo que tenían los días elegidos se reemplaza. Después, cada día se puede cambiar por separado.</div>
        <div class="row mt12" style="justify-content:space-between;gap:8px"><span class="label" style="margin:0">Copiar a</span><button type="button" class="btn xs" data-action="pwCopyAll">Marcar todos</button></div>
        <div class="pw-cp-list mt8">${Array.from({ length: n }, (_, q) => q + 1).filter((k) => k !== from).map(row).join('')}</div>`, () => {
        const ks = [...document.querySelectorAll('#modal-root .pw-cp-in:checked')].map((x) => +x.value); if (!ks.length) { toast('Marca al menos un día.'); return; }
        const sr = clone(src), rq = isPlain(reqs) ? clone(reqs) : null; ks.forEach((k) => pwPut(s, k, sr, rq));
        closeModal(); commit(); toast(`${od ? `«${nm || 'Tipo de día'}»` : `Día ${from}`} copiado ${ks.length === 1 ? `al día ${ks[0]}` : `a los días ${ks.join(', ').replace(/, (\d+)$/, ' y $1')}`}.`);
      }, 'Copiar');
    },
    // Intercambio de porciones (Población general): recetas del recetario que se sugieren a este usuario (a.exIdeas).
    exIdeas() {
      const a = A(), all = recipesOf(); if (!all.length) return;
      const cur = new Set(Array.isArray(a.exIdeas) ? a.exIdeas : []), groups = recipeGroups(a, all);
      const item = (r) => { const x = ixIdea(r); return `<label class="ix-pick"><input type="checkbox" class="ix-pick-in" value="${r.id}" ${cur.has(r.id) ? 'checked' : ''}><span class="box"></span><span class="ix-pick-n"><b>${esc(x.name)}</b><span class="small muted">${fmt(x.kcal)} kcal · ${fmt(x.p)}g P</span></span><span class="ix-pick-ch">${porChips(x.por, 'xs')}</span></label>`; };
      promptModal('Ideas de recetas', `<div class="small muted">Marca las recetas que quieres sugerirle a ${esc(pgName(a))}. Salen en la pestaña Intercambio de porciones y en su documento, en el orden del recetario. Si después cambias una receta en el recetario, la idea también cambia.</div>
        ${groups.map((g) => `<div class="ix-pick-g"><div class="label">${esc(g.name)}</div>${g.items.map(item).join('')}</div>`).join('')}`, () => {
        const ids = [...document.querySelectorAll('#modal-root .ix-pick-in:checked')].map((x) => x.value), order = groups.flatMap((g) => g.items.map((r) => r.id));
        a.exIdeas = order.filter((id) => ids.includes(id)); closeModal(); commit();
        toast(a.exIdeas.length ? `${a.exIdeas.length} ${a.exIdeas.length === 1 ? 'receta elegida' : 'recetas elegidas'} como ideas.` : 'Sin ideas de recetas: esa parte no va en el documento.');
      }, 'Guardar');
    },
    // Plan de alimentación (Población general)
    ppDay(el) { const a = A(); if (!a.dayTypes.some((d) => d.id === el.dataset.id)) return; a.activeDay = el.dataset.id; commit(); },
    ppAddMeal() {
      const a = A(), dt = activeDay(a), n = T.ppNew || {}, name = String(n.name || '').trim() || `Comida ${dt.meals.length + 1}`, time = String(n.time || '').trim();
      const m = newMeal(name, time, 0); ppInsert(dt, m); T.ppNew = { name: '', time: '' }; commit();
      toast(`Se agregó «${name}»${time ? ` (${time})` : ''} a «${dt.name}».`);
      setTimeout(() => { const g = ppGroups()[0]; $(`[data-bind="dayTypes.${a.dayTypes.indexOf(dt)}.meals.${dt.meals.indexOf(m)}.por.${g ? g.id : ''}"]`)?.focus(); }, 0);
    },
    ppCopy() {
      const a = A(), src = activeDay(a), others = a.dayTypes.filter((d) => d !== src); if (!others.length) return;
      if (!ppTot(src.meals).any) { toast(`«${src.name}» aún no tiene porciones para copiar.`); return; }
      const row = (d) => { const x = ppTot(d.meals); return `<label class="pw-cp"><input type="checkbox" class="pw-cp-in" value="${d.id}"><span><span class="sw" style="background:${dcol(d.color)}"></span> <b>${esc(d.name)}</b></span><span class="pw-cp-now${x.any ? '' : ' muted'}">${x.any ? `${fmt(x.kcal)} kcal` : 'sin porciones'}</span></label>`; };
      promptModal(`Copiar la planificación de «${esc(src.name)}»`, `<div class="callout small">Cada tiempo de comida recibe las porciones del de igual nombre en «${esc(src.name)}»; los que tienen porciones y no están se agregan según su hora, y en los que no están en «${esc(src.name)}» las porciones quedan en blanco. Las porciones que tenía se reemplazan; sus opciones del menú no cambian. Después, cada tipo de día se puede ajustar por separado.</div>
        <div class="row mt12" style="justify-content:space-between;gap:8px"><span class="label" style="margin:0">Copiar a</span>${others.length > 1 ? '<button type="button" class="btn xs" data-action="pwCopyAll">Marcar todos</button>' : ''}</div>
        <div class="pw-cp-list mt8">${others.map(row).join('')}</div>`, () => {
        const ids = [...document.querySelectorAll('#modal-root .pw-cp-in:checked')].map((x) => x.value); if (!ids.length) { toast('Marca al menos un tipo de día.'); return; }
        const ts = a.dayTypes.filter((d) => ids.includes(d.id)); ts.forEach((d) => ppPut(src, d));
        closeModal(); commit(); toast(`Planificación de «${src.name}» copiada a ${ts.map((d) => `«${d.name}»`).join(', ').replace(/, ([^,]+)$/, ' y $1')}.`);
      }, 'Copiar');
    },
    pwCopyAll() { const xs = [...document.querySelectorAll('#modal-root .pw-cp-in')], on = !xs.every((x) => x.checked); xs.forEach((x) => { x.checked = on; }); },
    pwClear(el) {
      const i = +el.dataset.i, s = stagesOf(A())[i], k = +el.dataset.n; if (!s || !pwHas(s, k)) return;
      confirmModal('Vaciar día', `Se borrará todo lo anotado en el <b>día ${k}</b>${pwDayOf(s, k).name ? ` («${esc(pwDayOf(s, k).name)}»)` : ''}: nombre, requerimientos e indicaciones.`, () => {
        if (isPlain(s.pwDia)) delete s.pwDia[k]; if (isPlain(s.reqs)) delete s.reqs[pwKey(k)]; closeModal(); commit();
      }, 'Vaciar');
    },
    // Tipos de día de antes sin día asignado: se quitan de la lista (sus datos de antes quedan guardados en la etapa).
    pwOldOff(el) { const s = stagesOf(A())[+el.dataset.i]; if (!s) return; confirmModal('Quitar de la lista', 'Los tipos de día de antes dejarán de aparecer en esta etapa. Lo que ya copiaste a los días no cambia.', () => { delete s.pwOld; closeModal(); commit(); }, 'Quitar'); },
    // Requerimientos de antes (por tipo de día del Menú diario) → los días vacíos de la etapa, según el tipo de cada día de la semana
    // (días de entrenamiento de la etapa o, si no tiene, la semana de Requerimientos). Los de antes se conservan.
    pwFromReqs(el) {
      const a = A(), s = stagesOf(a)[+el.dataset.i]; if (!s) return;
      const n = Math.min(pwLen(s), PW_MAX), own = (s.diasEntreno || []).length, { train, rest } = trainRest(a), wp = own ? null : weekPlan(a); let c = 0;
      for (let k = 1; k <= n; k++) {
        const wd = dow(addDays(s.inicio, k - 1)), dt = own ? (s.diasEntreno.includes(wd) ? train : rest) : wp && wp.days[wd];
        if (!dt || pwHas(s, k) || !isPlain((s.reqs || {})[dt.id])) continue;
        pwPut(s, k, { name: dt.name }, s.reqs[dt.id]); c++;
      }
      commit(); toast(c ? `Requerimientos pasados a ${c} ${c === 1 ? 'día' : 'días'}.` : 'No hay días vacíos para completar.');
    },
    // Preguntas y respuestas del peak week (T.qaEdit = id de la que se edita, transitorio)
    qaAdd(el) {
      const s = stagesOf(A())[+el.dataset.i]; if (!s) return;
      const x = { id: uid(), q: '', a: '' }; s.pwQA = [...pwQAOf(s), x]; T.qaEdit = x.id; commit(); qaFocus(x.id, 'q');
    },
    qaBase(el) {
      const a = A(), s = stagesOf(a)[+el.dataset.i]; if (!s) return;
      const peso = stageRefPeso(a, s).v, cell = (v) => { const g = `${fmt(v, v % 1 ? 1 : 0)} g/kg`; return peso ? `${fmt(Math.round(v * peso))} g (${g})` : g; };
      s.pwQA = [...pwQAOf(s), ...PW_QA_BASE.map((b) => Object.assign({ id: uid(), q: b.q, a: b.a }, b.t ? { t: { head: b.t.head.slice(), rows: b.t.rows.map((r) => r.map((v, c) => (c ? cell(v) : v))) } } : {}))];
      commit(); toast(`Se agregaron ${PW_QA_BASE.length} preguntas.${peso ? ` Los gramos de la tabla salen del peso de referencia de la etapa (${fmt(peso, 1)} kg).` : ''}`);
    },
    qaEdit(el) { T.qaEdit = el.dataset.q; render(); qaFocus(el.dataset.q, el.dataset.f || 'q'); },
    qaDone(el) { T.qaEdit = null; render(); refocus(`[data-action="qaEdit"][data-q="${el.dataset.q}"]`); },
    qaMove(el) {
      const i = +el.dataset.i, s = stagesOf(A())[i], qs = pwQAOf(s), j = qs.findIndex((x) => x.id === el.dataset.q), k = j + +el.dataset.d;
      if (j < 0 || k < 0 || k >= qs.length) return; [qs[j], qs[k]] = [qs[k], qs[j]]; commit();
      refocus(`[data-action="qaMove"][data-q="${el.dataset.q}"][data-d="${el.dataset.d}"]`, `[data-action="qaMove"][data-q="${el.dataset.q}"]`);
    },
    qaDel(el) {
      const s = stagesOf(A())[+el.dataset.i], qs = pwQAOf(s), j = qs.findIndex((x) => x.id === el.dataset.q); if (j < 0) return;
      const nm = String(qs[j].q || '').trim();
      confirmModal('Eliminar pregunta', `Se eliminará ${nm ? `<b>${esc(nm)}</b>` : `la pregunta ${j + 1}`} con su respuesta.`, () => {
        qs.splice(j, 1); if (T.qaEdit === el.dataset.q) T.qaEdit = null; closeModal(); commit();
      });
    },
    qaTabAdd(el) { const x = qaOf(el); if (!x) return; x.t = { head: ['', ''], rows: [['', ''], ['', '']] }; commit(); },
    qaTabDel(el) { const x = qaOf(el); if (!x) return; confirmModal('Quitar tabla', 'Se quitará la tabla de esta respuesta.', () => { delete x.t; closeModal(); commit(); }, 'Quitar'); },
    qaTabRow(el) { const x = qaOf(el), t = qaTable(x); if (!t) return; t.rows.push(t.head.map(() => '')); commit(); },
    qaTabCol(el) { const x = qaOf(el), t = qaTable(x); if (!t) return; t.head.push(''); t.rows.forEach((r) => r.push('')); commit(); },
    qaTabDelRow(el) { const x = qaOf(el), t = qaTable(x); if (!t || t.rows.length < 2) return; t.rows.splice(+el.dataset.r, 1); commit(); },
    qaTabDelCol(el) { const x = qaOf(el), t = qaTable(x), c = +el.dataset.c; if (!t || t.head.length < 2) return; t.head.splice(c, 1); t.rows.forEach((r) => r.splice(c, 1)); commit(); },
    // Copia en la etapa las kcal y los macros de la etapa anterior (con su forma de anotarlos: gramos o g/kg).
    copyPrevReqs(el) {
      const a = A(), i = +el.dataset.i, st = stagesOf(a), s = st[i], p = st[i - 1]; if (!s || !p) return;
      if (!stageReqsAny(a, p)) { toast(`E${i} aún no tiene requerimientos anotados.`); return; }
      const dts = a.dayTypes.filter((dt) => isPlain(p.reqs[dt.id])), name = (x, n) => `E${n}${x.tipo ? ` «${esc(x.tipo)}»` : ''}`;
      const apply = () => {
        if (!isPlain(s.reqs)) s.reqs = {};
        dts.forEach((dt) => { s.reqs[dt.id] = JSON.parse(JSON.stringify(p.reqs[dt.id])); });
        if (p.macroMode === 'gkg') s.macroMode = 'gkg'; else delete s.macroMode;
        closeModal(); toast(`Requerimientos de E${i} copiados en E${i + 1}${p.macroMode === 'gkg' ? ' (en g/kg)' : ''}.`); commit();
      };
      if (stageReqsAny(a, s)) confirmModal('Copiar de la etapa anterior', `Se reemplazarán los requerimientos anotados en <b>${name(s, i + 1)}</b> por los de <b>${name(p, i)}</b>:<br>${dts.map((dt) => `<b>${esc(dt.name)}</b>: ${stageReqLine(a, p, dt)}`).join('<br>')}`, apply, 'Reemplazar');
      else apply();
    },
    // Macros de la etapa en gramos totales o en g/kg: al cambiar, los valores anotados se convierten con el peso de referencia.
    setMacroMode(el) {
      const a = A(), s = stagesOf(a)[+el.dataset.i], v = el.dataset.v === 'gkg' ? 'gkg' : 'g'; if (!s || (s.macroMode === 'gkg' ? 'gkg' : 'g') === v) return;
      const peso = stageRefPeso(a, s).v, r2 = (x) => Math.round(x * 100) / 100;
      if (!isPlain(s.reqs)) s.reqs = {};
      [...a.dayTypes, ...pwDaysOf(s), ...Object.keys(s.reqs).filter((k) => /^pwd\d+$/.test(k)).map((id) => ({ id }))].forEach((dt) => {
        const r = isPlain(s.reqs[dt.id]) ? s.reqs[dt.id] : (s.reqs[dt.id] = {});
        if (v === 'gkg') { if (peso) [['p', 'pk'], ['c', 'ck'], ['g', 'gk'], ['cmin', 'ckmin'], ['cmax', 'ckmax']].forEach(([f, k]) => { const x = num(r[f]); if (x != null) r[k] = r2(x / peso); }); return; }
        const t = stageTargets(a, s, dt);
        ['p', 'c', 'g'].forEach((f) => { if (t[f] != null) r[f] = Math.round(t[f]); });
        if (peso) [['ckmin', 'cmin'], ['ckmax', 'cmax']].forEach(([k, f]) => { const x = num(r[k]); if (x != null) r[f] = Math.round(x * peso); }); // rango de carbohidratos del peak week
        if (t.ok) r.kcal = r.p * 4 + r.c * 4 + r.g * 9;
      });
      s.macroMode = v;
      if (v === 'gkg' && !peso) toast('Falta el peso de referencia: anota el peso inicial de la etapa para calcular los gramos.');
      commit();
    },
    // Etapas del proceso (Plan › Planificación › Configuración del proceso)
    addStage(el) {
      const st = stagesOf(A()), ends = st.filter(stageDated).map((x) => x.fin).sort();
      const s = newStage(el.dataset.tipo || '', { inicio: ends.length ? addDays(ends[ends.length - 1], 1) : '', diasPeso: [0, 2, 5] });
      st.push(s); commit();
      setTimeout(() => document.getElementById(`stage-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    },
    delStage(el) {
      const st = stagesOf(A()), i = +el.dataset.i, x = st[i]; if (!x) return;
      confirmModal('Eliminar etapa', `Se eliminará la etapa <b>${i + 1} · ${esc(x.tipo || 'sin objetivo')}</b> con su configuración. Los pesajes y registros del seguimiento no se borran.`, () => {
        st.splice(i, 1); closeModal(); commit();
      }, 'Eliminar');
    },
    toggleStageDay(el) {
      const s = stagesOf(A())[+el.dataset.i]; if (!s) return;
      const f = el.dataset.f, d = +el.dataset.d, arr = Array.isArray(s[f]) ? s[f] : [];
      s[f] = arr.includes(d) ? arr.filter((x) => x !== d) : [...arr, d].sort((x, y) => x - y); commit();
    },
    toggleStageVar(el) {
      const s = stagesOf(A())[+el.dataset.i]; if (!s) return;
      const ch = stageChartCfg(s), v = el.dataset.v;
      ch.vars = ch.vars.includes(v) ? ch.vars.filter((x) => x !== v) : [...ch.vars, v]; commit();
    },
    setStageMode(el) { const s = stagesOf(A())[+el.dataset.i]; if (!s) return; stageChartCfg(s).modo = el.dataset.v === 'dia' ? 'dia' : 'semana'; commit(); },
    resetEtapa(el) { const a = A(), w = a.tracking.weeks[wkKey(a, +el.dataset.k)]; if (w) delete w.etapa; commit(); },
    applyStageDates() {
      const a = A(), mm = mismatchWeeks(a);
      mm.forEach((x) => { const w = a.tracking.weeks[wkKey(a, x.k)]; if (w) delete w.etapa; });
      toast(`${mm.length} ${mm.length === 1 ? 'semana vuelve' : 'semanas vuelven'} a la etapa de sus fechas.`); commit();
    },
    addTramo(el) {
      const s = stagesOf(A())[+el.dataset.i]; if (!s) return;
      if (!Array.isArray(s.tramos)) s.tramos = [];
      const n = stageDated(s) ? Math.ceil((daysBetween(s.inicio, s.fin) + 1) / 7) : 10, last = tramosOf(s).pop(), base = (last || s).rango;
      s.tramos.push({ desde: clamp(last ? num(last.desde) + 1 : 5, 2, Math.max(2, n)), rango: base === 'mod' ? 'cons' : base === 'cons' ? 'mod' : '', rmin: null, rmax: null });
      commit();
    },
    delTramo(el) { const s = stagesOf(A())[+el.dataset.i]; if (s && Array.isArray(s.tramos)) { s.tramos.splice(+el.dataset.j, 1); commit(); } },
    addObjetivo(el) {
      const i = +el.dataset.i, s = stagesOf(A())[i]; if (!s) return;
      if (!Array.isArray(s.objetivos)) s.objetivos = [];
      s.objetivos.push(''); commit();
      setTimeout(() => { const t = $(`[data-bind="tracking.config.stages.${i}.objetivos.${s.objetivos.length - 1}"]`); t?.scrollIntoView({ block: 'center' }); t?.focus({ preventScroll: true }); }, 0);
    },
    // Copia en la etapa los objetivos escritos de la etapa anterior. Si ya tiene objetivos, se elige: sumarlos (sin repetir) o reemplazarlos.
    copyPrevObjs(el) {
      const a = A(), i = +el.dataset.i, st = stagesOf(a), s = st[i], p = st[i - 1]; if (!s || !p) return;
      const from = stageObjs(p), own = stageObjs(s), name = (x, n) => `E${n}${x.tipo ? ` «${esc(x.tipo)}»` : ''}`;
      if (!from.length) { toast(`E${i} aún no tiene objetivos escritos.`); return; }
      const done = (list, msg) => { s.objetivos = list; closeModal(); commit(); toast(msg); };
      if (!own.length) { done(from.slice(), `${from.length === 1 ? 'Objetivo copiado' : `${from.length} objetivos copiados`} de E${i} en E${i + 1}.`); return; }
      const nuevos = from.filter((x) => !own.some((y) => y.trim() === x.trim()));
      promptModal('Copiar objetivos de la etapa anterior', `
        <div class="muted small" style="margin-bottom:8px">Objetivos de <b>${name(p, i)}</b>:</div>
        <ol class="copy-objs">${from.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
        ${F(`${name(s, i + 1)} ya tiene ${own.length} ${own.length === 1 ? 'objetivo' : 'objetivos'}`, `<select class="select" id="m-objs"><option value="add">Agregarlos a los actuales${nuevos.length < from.length ? ` (solo ${nuevos.length === 1 ? 'el que no está' : `los ${nuevos.length} que no están`})` : ''}</option><option value="rep">Reemplazar los actuales</option></select>`)}`, () => {
        if ($('#m-objs').value === 'rep') done(from.slice(), `Objetivos de E${i + 1} reemplazados por los de E${i}.`);
        else done(own.concat(nuevos), nuevos.length ? `${nuevos.length === 1 ? 'Se agregó 1 objetivo' : `Se agregaron ${nuevos.length} objetivos`} de E${i}.` : `E${i + 1} ya tenía todos los objetivos de E${i}.`);
      }, 'Copiar');
    },
    // Subir o bajar un objetivo de la etapa: el número (1, 2, 3…) sale de su posición, así que se actualiza solo.
    moveObjetivo(el) {
      const i = +el.dataset.i, s = stagesOf(A())[i], j = +el.dataset.j, d = +el.dataset.d, k = j + d;
      if (!s || !Array.isArray(s.objetivos) || k < 0 || k >= s.objetivos.length) return;
      [s.objetivos[j], s.objetivos[k]] = [s.objetivos[k], s.objetivos[j]]; commit();
      refocus(`[data-action="moveObjetivo"][data-i="${i}"][data-j="${k}"][data-d="${d}"]`, `[data-action="moveObjetivo"][data-i="${i}"][data-j="${k}"]`);
    },
    delObjetivo(el) {
      const s = stagesOf(A())[+el.dataset.i]; if (!s) return;
      const j = +el.dataset.j, txt = String(s.objetivos[j] || '').trim();
      const del = () => { s.objetivos.splice(j, 1); closeModal(); commit(); };
      if (!txt) { del(); return; }
      confirmModal('Eliminar objetivo', `Se eliminará el objetivo ${j + 1} de «${esc(s.tipo || 'esta etapa')}»: «${esc(txt.length > 90 ? txt.slice(0, 90) + '…' : txt)}».`, del);
    },
    openCal(el) {
      const path = el.dataset.calPath, d = parseISO(getP(path)) || new Date();
      CAL = { path, y: d.getFullYear(), m: d.getMonth(), anchor: el }; calDraw();
      setTimeout(() => document.querySelector('#cal-pop .cal-d.sel, #cal-pop .cal-d.today')?.focus(), 0);
    },
    calNav(el) { if (!CAL) return; const d = new Date(CAL.y, CAL.m + +el.dataset.d, 1); CAL.y = d.getFullYear(); CAL.m = d.getMonth(); calDraw(); },
    calPick(el) { if (!CAL) return; if (STAGE_DATE_RE.test(CAL.path)) setStageDate(CAL.path, el.dataset.v || ''); else setP(CAL.path, el.dataset.v || ''); CAL = null; calDraw(); commit(); },
    calClose() { CAL = null; calDraw(); },
    toggleStage(el, ev) {
      if (ev && ev.target && ev.target.closest && ev.target.closest('[data-action="delStage"], input, select, textarea')) return;
      const id = el.dataset.id; if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id); saveCollapsed(); render();
    },
    collapseStages() { stagesOf(A()).forEach((x) => collapsed.add(x.id)); saveCollapsed(); render(); },
    expandStages() { stagesOf(A()).forEach((x) => collapsed.delete(x.id)); saveCollapsed(); render(); },
    // Casilla «Lista» de una comida del Menú diario (solo para el coach).
    mealDone(el) { const mi = el.dataset.m, m = getP(mi); if (!m) return; if (m.listo) delete m.listo; else m.listo = true; commit(); refocus(`[data-action="mealDone"][data-m="${mi}"]`); },
    toggleMeal(el, ev) { if (ev && ev.target && ev.target.closest && ev.target.closest('input, textarea, select')) return; const id = el.dataset.id; collapsed.has(id) ? collapsed.delete(id) : collapsed.add(id); saveCollapsed(); render(); },
    collapseAll() { activeDay(A()).meals.forEach((m) => collapsed.add(m.id)); saveCollapsed(); render(); },
    expandAll() { activeDay(A()).meals.forEach((m) => collapsed.delete(m.id)); saveCollapsed(); render(); },
    viewOpt(el) { getP(el.dataset.m).active = +el.dataset.k; commit(); },
    addOpt(el) { const m = getP(el.dataset.m); m.options.push(newOption()); m.active = m.options.length - 1; commit(); },
    // Opción por pasos (si la comida solo tiene una opción vacía, la reemplaza).
    addStepsOpt(el) {
      const m = getP(el.dataset.m), o = newStepsOption();
      if (m.options.length === 1 && optEmpty(m.options[0])) { m.options = [o]; m.sel = 0; m.active = 0; } else { m.options.push(o); m.active = m.options.length - 1; }
      collapsed.delete(m.id); saveCollapsed(); commit();
      toast('Opción por pasos creada: anota las fuentes de cada lista y marca con ★ la de referencia.');
    },
    addStep(el) {
      const o = getP(el.dataset.p); if (!isSteps(o)) return; o.steps.push(newStep()); commit();
      setTimeout(() => { const ins = document.querySelectorAll(`[data-bind="${el.dataset.p}.steps.${o.steps.length - 1}.name"]`); ins[0]?.select(); }, 0);
    },
    delStep(el) {
      const o = getP(el.dataset.p), i = +el.dataset.i, st = o && o.steps && o.steps[i]; if (!st) return;
      const go = () => { o.steps.splice(i, 1); closeModal(); commit(); };
      if (stepItems(st).some((it) => (it.foods || []).some(lineHas))) confirmModal('Quitar lista', `Se quitará la lista <b>${esc(st.name || 'sin nombre')}</b> con sus fuentes.`, go, 'Quitar');
      else go();
    },
    addStepItem(el) {
      const st = getP(el.dataset.p); if (!st) return; if (!Array.isArray(st.items)) st.items = [];
      st.items.push(newStepItem()); commit();
      setTimeout(() => { const ins = document.querySelectorAll(`[data-food^="${el.dataset.p}.items.${st.items.length - 1}.foods."]`); ins[0]?.focus(); }, 0);
    },
    delStepItem(el) {
      const st = getP(el.dataset.p), k = +el.dataset.k; if (!st || !stepItems(st)[k]) return;
      const go = () => { const s0 = stepSelIdx(st); st.items.splice(k, 1); st.sel = s0 > k ? s0 - 1 : s0 === k ? 0 : s0; closeModal(); commit(); };
      if ((st.items[k].foods || []).some(lineHas)) confirmModal('Quitar fuente', `Se quitará la fuente ${k + 1} de <b>${esc(st.name || 'la lista')}</b> con sus alimentos.`, go, 'Quitar');
      else go();
    },
    stepPick(el) { const st = getP(el.dataset.p); if (st) { st.sel = +el.dataset.k; commit(); } },
    // Lo copiado se pega una sola vez: después de pegar, se suelta (para pegarlo de nuevo, se vuelve a copiar).
    pasteLine(el) { if (!clip || clip.kind !== 'food') return; const it = getP(el.dataset.p); if (!it) return; it.foods.push(clone(clip.copy)); clip = null; commit(); toast('Alimento pegado.'); },
    copyOpt(el) {
      const dt = activeDay(A()), m = getP(el.dataset.m), k = +el.dataset.k, o = m.options[k];
      const n = dt.meals.indexOf(m) + 1;
      clip = { kind: 'opt', pg: PGX(), data: clone(o), srcId: o.id, label: o.title ? o.title.slice(0, 50) : `Opción ${n}.${k + 1} · ${isSteps(o) ? `por pasos, ${o.steps.length} ${o.steps.length === 1 ? 'lista' : 'listas'}` : `${o.foods.length} ${o.foods.length === 1 ? 'alimento' : 'alimentos'}`}`, from: `${dt.name} · ${m.name}` };
      render(); toast('Opción copiada. Pulsa «Pegar opción» en la comida donde la quieras.');
    },
    copyLine(el) {
      const dt = activeDay(A()), o = getP(el.dataset.p), l = o.foods[+el.dataset.i], m = dt.meals.find((x) => x.options.includes(o));
      const f = l.foodId ? foodById(l.foodId) : null;
      clip = { kind: 'food', pg: PGX(), data: l, copy: clone(l), label: `${f ? f.name : l.foodName || 'Alimento'}${l.cantidad ? ' · ' + l.cantidad : ''}`, from: `${dt.name} · ${m ? m.name : ''}` };
      render(); toast('Alimento copiado. Pulsa «Pegar alimento» en la comida donde lo quieras.');
    },
    pasteClip(el) {
      if (!clip) return;
      const m = getP(el.dataset.m);
      const dt = A().dayTypes.find((d) => d.meals.includes(m)), n = dt ? dt.meals.indexOf(m) + 1 : '';
      if (clip.kind === 'opt') {
        // Si la opción visible está vacía (p. ej., recién creada con «+ Opción»), la copia ocupa su lugar; si no, va como opción nueva.
        const c = Object.assign(clone(clip.data), { id: uid() }); if (c.actual === true) delete c.actual; const ai = clamp(m.active || 0, 0, m.options.length - 1), slot = !!m.options[ai] && optEmpty(m.options[ai]);
        if (slot) { m.options[ai] = c; m.active = ai; } else { m.options.push(c); m.active = m.options.length - 1; }
        toast(`Opción pegada en ${m.name} · Opción ${n}.${m.active + 1}.`);
      } else {
        const oi = clamp(m.active || 0, 0, m.options.length - 1);
        if (isSteps(m.options[oi])) { toast('Esta opción es por pasos: pega el alimento con el botón Pegar de la fuente donde lo quieras.'); return; }
        m.options[oi].foods.push(clone(clip.copy));
        toast(`Alimento pegado en ${m.name} · Opción ${n}.${oi + 1}.`);
      }
      clip = null; // se pega una sola vez
      collapsed.delete(m.id); saveCollapsed(); commit();
    },
    clearClip() { clip = null; render(); },
    dupOpt(el) { const m = getP(el.dataset.m); const c = clone(m.options[+el.dataset.k]); c.id = uid(); delete c.actual; m.options.splice(+el.dataset.k + 1, 0, c); m.active = +el.dataset.k + 1; if (m.sel > +el.dataset.k) m.sel++; commit(); },
    // Eliminar una opción, nombrándola («opción 1.3») y su comida. Si estaba marcada como alimentación actual, ninguna otra
    // hereda la marca (se puede marcar otra en su casilla).
    delOpt(el) {
      const a = A(), m = getP(el.dataset.m); const k = +el.dataset.k, n = el.dataset.n || String(k + 1), o = m.options[k];
      const wasCur = isCurOpt(a, m, o), cur = curOptOf(m), title = String((o && o.title) || '').trim();
      confirmModal(`Eliminar opción ${esc(n)}`, `Se eliminará la <b>opción ${esc(n)}</b>${title ? ` «${esc(title)}»` : ''} de <b>${esc(m.name || 'esta comida')}</b>, con sus alimentos, imagen y notas.${wasCur ? ` Es la que se marca como «${CUR_LABEL}»: ninguna otra opción queda marcada; puedes marcar otra en su casilla.` : ''}`, () => {
        m.options.splice(k, 1); if (m.sel >= m.options.length || m.sel === k) m.sel = 0; else if (m.sel > k) m.sel--; m.active = clamp(k - 1, 0, m.options.length - 1);
        setCurOpt(m, cur === o ? null : cur);
        closeModal(); commit();
      }, `Eliminar opción ${esc(n)}`);
    },
    // Casilla «Basada en su alimentación actual» (marca de la minuta), en todas las opciones: marca esa opción (si otra la
    // tenía, la marca pasa a esta: solo hay una por comida) o deja la comida sin ninguna.
    optActual(el) {
      const m = getP(el.dataset.m), o = getP(el.dataset.p); if (!m || !o) return;
      const prev = curOptOf(m), dt = A().dayTypes.find((d) => d.meals.includes(m)), mn = dt ? dt.meals.indexOf(m) + 1 : 0;
      setCurOpt(m, el.checked ? o : null); commit();
      if (el.checked && prev && prev !== o && mn) toast(`La marca «actual» pasó de la opción ${mn}.${m.options.indexOf(prev) + 1} a la ${mn}.${m.options.indexOf(o) + 1}.`);
    },
    // Mover la opción visible dentro de su comida: se intercambia con la vecina, así que las dos cambian de número. La ★,
    // la pestaña visible y la marca de alimentación actual siguen a su opción; la comida de ejemplo de la Distribución
    // (m.ej) y el recetario van por id, así que no cambian.
    moveOpt(el) {
      const mi = el.dataset.m, m = getP(mi), k = +el.dataset.k, d = +el.dataset.d, j = k + d;
      if (!m || j < 0 || j >= m.options.length) return;
      const cur = curOptOf(m), main = m.options[m.sel || 0];
      [m.options[k], m.options[j]] = [m.options[j], m.options[k]];
      m.sel = Math.max(0, m.options.indexOf(main)); m.active = j; setCurOpt(m, cur); commit();
      refocus(`[data-action="moveOpt"][data-m="${mi}"][data-d="${d}"]`, `[data-action="moveOpt"][data-m="${mi}"]`);
    },
    docActual() { const a = A(); if (docActual(a)) a.ui.docActual = false; else delete a.ui.docActual; save(); render(); },
    setMain(el) { getP(el.dataset.m).sel = +el.dataset.k; commit(); },
    addLine(el) { getP(el.dataset.p).foods.push({ foodId: null, foodName: '', cantidad: '', porciones: 1 }); commit(); setTimeout(() => { const ins = document.querySelectorAll(`[data-food^="${el.dataset.p}.foods."]`); ins[ins.length - 1]?.focus(); }, 0); },
    delLine(el) { getP(el.dataset.p).foods.splice(+el.dataset.i, 1); commit(); },
    clearQty(el) { setP(`${el.dataset.p}.cantidad`, ''); commit(); },
    // Subir o bajar un alimento dentro de su opción (o fuente): el foco queda en el mismo botón, en la nueva posición.
    moveLine(el) {
      const p = el.dataset.p, arr = (getP(p) || {}).foods, i = +el.dataset.i, d = +el.dataset.d, j = i + d;
      if (!Array.isArray(arr) || j < 0 || j >= arr.length) return;
      [arr[i], arr[j]] = [arr[j], arr[i]]; commit();
      refocus(`[data-action="moveLine"][data-p="${p}"][data-i="${j}"][data-d="${d}"]`, `[data-action="moveLine"][data-p="${p}"][data-i="${j}"]`);
    },
    pickImage(el, ev) { if (ev.target.closest('.img-actions') && el.classList.contains('img-drop')) return; pendingImg = { path: el.dataset.p, push: false }; $('#file-input').click(); },
    clearImage(el) { setP(el.dataset.p, null); commit(); },
    printMenu() { printMenu(); },
    printPlan() { printPlan(); },
    // Apartados que se imprimen: la casilla de cada apartado (en la lista de arriba o sobre su hoja en la vista previa).
    // Etapa que se imprime (o no) en la Planificación del documento. Queda al menos una.
    docStage(el) {
      const a = A(), off = docStageOff(a), id = el.dataset.id, all = docStagesAll(a);
      if (!off.includes(id) && all.filter((x) => !off.includes(x.s.id)).length <= 1) { el.checked = true; toast('Deja al menos una etapa. Para no imprimir la Planificación o el calendario, desmárcalos en «Imprimir».'); return; }
      a.ui.docStageOff = off.includes(id) ? off.filter((x) => x !== id) : off.concat(id);
      save(); render();
    },
    docPart(el) {
      const a = A(), off = docOff(a), k = el.dataset.k;
      a.ui.docOff = off.includes(k) ? off.filter((x) => x !== k) : off.concat(k);
      save(); render();
    },
    docMacros() { const a = A(); a.ui.docMacros = !docMac(a); save(); render(); },
    docNotesMode() { T.docNotes = !T.docNotes; render(); },
    // Edita una nota desde la vista previa del documento; se guarda en su dato (Menú diario o Distribución).
    editNote(el) {
      const path = el.dataset.p, label = el.dataset.l || 'Nota', where = el.dataset.w || ''; if (!path) return;
      const k = path.startsWith('distNotes.') ? path.slice(10) : null, cur = getP(path);
      const val = cur != null ? String(cur) : k ? String(DIST_NOTES[k] || '') : '';
      const obj = path.match(/^tracking\.config\.stages\.(\d+)\.objetivos\.(\d+)$/);
      promptModal(`Editar · ${esc(label)}`, `<div class="muted small" style="margin-bottom:8px">Se guarda en <b>${esc(where)}</b>: el cambio también se ve ahí.${k ? ' Si la dejas vacía, este recuadro no se imprime.' : obj ? ' Si lo dejas vacío, el objetivo se quita de la etapa.' : ' Si la dejas vacía, no se imprime.'}</div>
        <textarea class="textarea" id="m-note" rows="8" style="width:100%">${esc(val)}</textarea>`, () => {
        const v = $('#m-note').value.replace(/\s+$/, '');
        if (obj && !v.trim()) { // objetivo vacío: se quita de la lista (si es el único, queda en blanco como al crear la etapa)
          const s = stagesOf(A())[+obj[1]], list = s && Array.isArray(s.objetivos) ? s.objetivos : null;
          if (list && list.length > 1) list.splice(+obj[2], 1); else if (list) list[0] = '';
          closeModal(); commit(); toast('Objetivo quitado.'); return;
        }
        setP(path, v); closeModal(); commit(); toast(`${label}: guardado.`);
      }, 'Guardar');
      setTimeout(() => { const t = $('#m-note'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 30);
    },
    // Agrega un objetivo a una etapa desde la vista previa del documento (ocupa el primer espacio en blanco, si hay).
    addObjNote(el) {
      const a = A(), i = +el.dataset.i, s = stagesOf(a)[i], where = el.dataset.w || ''; if (!s) return;
      promptModal(`Agregar objetivo · E${i + 1}`, `<div class="muted small" style="margin-bottom:8px">Se guarda en <b>${esc(where)}</b>: también se ve ahí.</div>
        <textarea class="textarea" id="m-note" rows="5" style="width:100%" placeholder="Ej.: Llegar a 10.000 pasos diarios."></textarea>`, () => {
        const v = $('#m-note').value.replace(/\s+$/, ''); if (!v.trim()) { closeModal(); return; }
        if (!Array.isArray(s.objetivos)) s.objetivos = [];
        const blank = s.objetivos.findIndex((x) => !String(x || '').trim());
        if (blank >= 0) s.objetivos[blank] = v; else s.objetivos.push(v);
        closeModal(); commit(); toast(`Objetivo agregado a E${i + 1}.`);
      }, 'Agregar');
      setTimeout(() => $('#m-note')?.focus(), 30);
    },
    // Desde Menú diario › Intercambio de porciones: abre Descargar planificación en su hoja.
    exPreview(el, ev) { if (ev) ev.preventDefault(); const k = (el && el.dataset.k) || 'inter'; go('plan/minuta'); setTimeout(() => { const t = document.querySelector(`.mn-part[data-part="${CSS.escape(k)}"]`); if (t) t.scrollIntoView({ block: 'start' }); }, 120); },
    docJump(el) { const t = document.querySelector(`.mn-part[data-part="${CSS.escape(el.dataset.k)}"]`); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); },
    docAll(el) { const a = A(); a.ui.docOff = el.dataset.v === '1' ? [] : docParts(a).map(([k]) => k); save(); render(); },

    trackTab(el) {
      A().ui.trackTab = el.dataset.v; closeDrawer(false);
      if (isClientView()) { if (!CLIENT) save(); go('cliente/seg'); return; }
      save(); if (route()[0] === 'seg' || (route()[0] === 'pg' && route()[1] === 'seg')) { render(); window.scrollTo(0, 0); } else go('seg');
    },
    clientDay(el) { A().activeDay = el.dataset.id; if (!CLIENT) save(); go('cliente/plan'); },

    // Acceso del cliente
    genLink() { A().portal.token = randomToken(); delete T.conflicts[A().id]; commit(); },
    regenLink() {
      confirmModal('Generar un enlace nuevo', 'El enlace anterior dejará de funcionar. Tendrás que enviarle el nuevo a tu cliente.', () => {
        A().portal.token = randomToken(); delete T.conflicts[A().id]; closeModal(); commit();
      }, 'Generar');
    },
    copyLink() {
      const v = clientLink(A()), inp = $('#client-link');
      const fallback = () => { inp?.focus(); inp?.select(); toast('Selecciona el enlace y cópialo con Ctrl+C.'); };
      try { navigator.clipboard.writeText(v).then(() => toast('Enlace copiado.'), fallback); } catch { fallback(); }
    },
    publishPlanNow() {
      const a = A(); toast('Publicando plan…');
      publishPlan(a).then(() => { render(); toast(`Plan publicado para ${a.q.nombre || 'tu cliente'}.`); }).catch(syncError);
    },
    previewClient() { T.preview = true; closeDrawer(false); curRoute = 'cliente/plan'; render(); window.scrollTo(0, 0); },
    // Al salir de la vista previa se vuelve a Acceso del cliente, desde donde se abrió.
    exitPreview() { T.preview = false; go('acceso'); },
    revokeAccess() {
      const a = A(), u = linkedUid(a);
      confirmModal('Quitar acceso al cliente', `${esc(a.q.nombre || 'Tu cliente')} dejará de ver su portal y no podrá anotar datos. El seguimiento queda guardado en tu app. Quítalo también del menú <b>Compartir</b>.`, async () => {
        closeModal();
        a.portal = newPortal(); delete T.claims[u];
        ensureTrackSubs();
        try {
          await flush(); // guarda el seguimiento de vuelta en el atleta antes de borrar el portal
          await Promise.all([cdb.doc(planPath(u)).delete(), cdb.doc(trackPath(u)).delete(), cdb.doc('portal/' + u).delete()]);
          toast('Acceso quitado.');
        } catch (e) { syncError(e); }
        render();
      }, 'Quitar acceso');
    },
    sbDay(el) { A().activeDay = el.dataset.id; A().ui.menuView = 'dia'; save(); go('plan/' + el.dataset.t); },
    toggleSidebar() { sbCollapsed = !sbCollapsed; lsSet('prepcoach-sb', sbCollapsed ? '1' : '0'); render(); },
    openDrawer() { openDrawer(); },
    closeDrawer() { closeDrawer(); },
    // Panel: por etapa o todo el proceso; desde todo el proceso, tocar una etapa la abre en el Panel por etapa.
    panelMode(el) { A().ui.panelAll = el.dataset.v === 'all'; save(); render(); },
    wdDay(el) {
      const C = wdCtx(A()); if (!C) return;
      const j = clamp(C.j + +el.dataset.d, 0, C.days.length - 1); T.wdDay = { k: C.key, d: C.days[j], v: lastView }; render();
      const b = $(`.wd-nav [data-d="${el.dataset.d}"]`); if (b && !b.disabled) b.focus(); else $('.wd-nav button:not([disabled])')?.focus();
    },
    segPdf() { segPdf(); },
    // Gráfico del peso: mostrar u ocultar una serie (siempre queda al menos una del peso) o volver a mostrar todo.
    chartSeries(el) {
      const a = A(), k = el.dataset.k, off = chartOff(a).slice(), i = off.indexOf(k);
      if (i >= 0) off.splice(i, 1);
      else {
        if (WEIGHT_SERIES.includes(k) && WEIGHT_SERIES.every((x) => x === k || off.includes(x))) { toast('Deja visible al menos una: peso diario, media de 7 días o media de 14 días.'); return; }
        off.push(k);
      }
      a.ui.chartOff = off; save(); render();
    },
    chartAll() { A().ui.chartOff = []; save(); render(); },
    panelGoStage(el) { const a = A(); a.ui.panelAll = false; a.ui.panelStage = el.dataset.id; save(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    goToday() {
      const a = A(), k = currentWeek(a);
      // Si la semana actual no está en la etapa que se consulta, se pasa a la etapa (o a «Sin etapa») que la contiene.
      if (!trackScope(a, true).ks.includes(k)) { const w = wkOf(a, k); a.ui.panelStage = w.s ? w.s.id : w.pre ? w.forS.id : '__none'; save(); render(); }
      if (isFolded(A(), k)) { wkFold[weekStart(A(), k)] = false; lsSet('prepcoach-wkfold', JSON.stringify(wkFold)); render(); }
      setTimeout(() => document.getElementById(`wk-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    },
    foldWeek(el) { const a = A(), k = +el.dataset.k; wkFold[weekStart(a, k)] = !isFolded(a, k); lsSet('prepcoach-wkfold', JSON.stringify(wkFold)); render(); },
    toggleDailyCol(el) { dailyShow[el.dataset.g] = el.checked; lsSet('prepcoach-dailycols', JSON.stringify(dailyShow)); render(); },
    resetAllBuscado() {
      const a = A(), mb = manualBuscadoWeeks(a);
      confirmModal('Usar la meta de las etapas', `Se quitará el % buscado manual de <b>${mb.length}</b> ${mb.length === 1 ? 'semana' : 'semanas'}: usarán la meta de su etapa (rango de pérdida u objetivo semanal).`, () => {
        mb.forEach((x) => { const w = a.tracking.weeks[wkKey(a, x.k)]; if (w) delete w.buscado; }); closeModal(); commit();
      }, 'Usar la de las etapas');
    },
    resetBuscado(el) { const a = A(), w = a.tracking.weeks[wkKey(a, +el.dataset.k)]; if (w) delete w.buscado; commit(); },
    fillMacros(el) {
      const a = A(), k = +el.dataset.k, pm = planMacros(a, stageOfWeek(a, k));
      setP(`${wkP(a, k)}.macrosE`, pm.E); setP(`${wkP(a, k)}.macrosD`, pm.D);
      commit();
    },
    addPhoto(el) { pendingImg = { path: `${wkP(A(), +el.dataset.k)}.fotos`, push: true }; $('#file-input').click(); },
    viewPhoto(el) {
      const k = el.dataset.k, i = +el.dataset.i, src = wk(A(), +k).fotos[i];
      openModal(`<div class="lightbox"><img src="${imgSrc(src)}" alt="Foto de referencia"></div><div class="modal-foot"><span class="muted small" style="margin-right:auto">${esc(weekName(A(), +k))} · ${fmtDate(weekStart(A(), +k))}</span><button class="btn danger" data-action="delPhoto" data-k="${k}" data-i="${i}">${ic('trash', 14)} Eliminar</button><button class="btn" data-action="closeModal">Cerrar</button></div>`, null, true);
    },
    delPhoto(el) { const w = wk(A(), +el.dataset.k); if (Array.isArray(w.fotos)) w.fotos.splice(+el.dataset.i, 1); closeModal(); commit(); },

    addFood() {
      // Abre la ficha «Nuevo alimento» sobre la tabla; el alimento entra en la base solo al pulsar «Guardar alimento».
      if (!T.foodDraft) { T.foodDraft = { name: '', porcion: '', gpp: null, kcal: null, p: null, c: null, g: null, grp: PGX() && pgGrp(T.foodGrp) ? T.foodGrp : '', uni: '' }; render(); }
      setTimeout(() => { const el = $('#ff-name'); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); }, 0);
    },
    cancelFood() { T.foodDraft = null; render(); },
    foodGrp(el) { T.foodGrp = el.dataset.v || ''; render(); },
    foodK(el) { T.foodK = el.dataset.v || ''; render(); },
    // Deshacer: el último cambio de esta base (en este equipo) o uno de la lista «Últimos cambios».
    foodUndo() { const b = undoBase(), e = [...UNDO].reverse().find((x) => x.b === b); if (e) undoRun(e); else toast('No hay cambios para deshacer en esta base.'); },
    foodUndoOne(el) { const e = UNDO.find((x) => `${x.t}-${x.id}` === el.dataset.k); if (e) undoRun(e); },
    foodHist() { T.foodHist = !T.foodHist; render(); if (T.foodHist) setTimeout(() => $('.food-hist')?.scrollIntoView({ block: 'nearest' }), 0); },
    foodHistClear() {
      const b = undoBase();
      confirmModal('Vaciar la lista de cambios', 'Se borra la lista de últimos cambios de esta base en este equipo, y ya no se podrán deshacer. Los alimentos no cambian.', () => {
        UNDO = UNDO.filter((x) => x.b !== b); undoSave(); UL = null; closeModal(); render();
      }, 'Vaciar lista');
    },
    // Alimento de la biblioteca en otro grupo: volver a su grupo (con sus kcal y macros, si tenía los del grupo en que quedó) o dejarlo.
    foodGrpBack(el) {
      const x = pgGrpOff().find((o) => o.f.id === el.dataset.id); if (!x) return;
      const { f, g } = x, before = ucp(f), o = pgGrp(f.grp), K = ['kcal', 'p', 'c', 'g'];
      const mac = o ? K.every((k) => +f[k] === +o[k]) : K.every((k) => !+f[k]);
      if (mac) K.forEach((k) => { f[k] = g[k]; });
      f.grp = g.id; delete f.grpKeep;
      undoPush(undoEditOf('pg', f, before)); foodFlash(f.id); commit();
      toast(`«${f.name}» volvió a ${g.id} (${g.name})${mac ? `, con los valores de 1 porción del grupo (${fmt(g.kcal)} kcal)` : ''}.`);
    },
    foodGrpKeep(el) {
      const x = pgGrpOff().find((o) => o.f.id === el.dataset.id); if (!x) return;
      const before = ucp(x.f), c = pgCode(x.f.grp); x.f.grpKeep = c || '-';
      undoPush(undoEditOf('pg', x.f, before)); commit();
      toast(`«${x.f.name}» queda en ${c || 'Sin grupo'}. No se volverá a avisar mientras siga ahí.`);
    },
    saveFood() {
      const d = T.foodDraft; if (!d) return;
      const name = String(d.name || '').trim();
      const bad = (msg) => { toast(msg); const el = $('#ff-name'); el?.classList.add('invalid'); el?.focus(); };
      if (!name) return bad('Escribe el nombre del alimento para guardarlo.');
      if (FOODS().some((x) => x.name.trim().toLowerCase() === name.toLowerCase())) return bad(`Ya existe «${name}» en la base. Usa otro nombre o edita el existente.`);
      const f = { id: uid(), name, porcion: String(d.porcion || '').trim(), gpp: d.gpp ?? null, kcal: d.kcal ?? 0, p: d.p ?? 0, c: d.c ?? 0, g: d.g ?? 0 };
      // Población general: su grupo y la unidad de la porción; sin kcal ni macros anotados, los de 1 porción del grupo.
      const gr = PGX() ? pgGrp(d.grp) : null;
      if (gr) { f.grp = gr.id; if (['kcal', 'p', 'c', 'g'].every((k) => d[k] == null)) Object.assign(f, { kcal: gr.kcal, p: gr.p, c: gr.c, g: gr.g }); }
      if (PGX() && d.uni === 'ml') f.uni = 'ml';
      // Se agrega a la base y se muestra en su lugar alfabético (con la búsqueda limpia), resaltado unos segundos.
      FOODS().push(f); T.foodDraft = null; T.foodQ = ''; T.foodSaved = f.id;
      undoPush({ kind: 'new', b: undoBase(), id: f.id, name, to: ucp(f), t: Date.now() }); commit();
      toast(`«${name}» se guardó en la base de alimentos.`);
      setTimeout(() => {
        const row = $(`[data-bind="${FOODS_P()}.${FOODS().indexOf(f)}.name"]`)?.closest('tr');
        row?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        setTimeout(() => { if (T.foodSaved === f.id) { T.foodSaved = null; row?.classList.remove('food-new'); } }, 4000);
      }, 0);
    },
    delFood(el) {
      const L = FOODS(), f = L.find((x) => x.id === el.dataset.id); if (!f) return;
      const used = foodUsed(f.id);
      confirmModal('Eliminar alimento', `Se eliminará <b>${esc(f.name)}</b> de la base.${used ? ' <br><br><span style="color:var(--warn)">Está en uso en algún menú: esas líneas quedarán sin datos.</span>' : ''} Si fue un error, lo recuperas con «Deshacer».`, () => {
        const i = L.indexOf(f);
        if (i >= 0) { undoPush({ kind: 'del', b: undoBase(), id: f.id, name: f.name, from: ucp(f), i, t: Date.now() }); L.splice(i, 1); }
        closeModal(); commit();
      });
    },

    // Apariencia: el cambio se aplica al momento y el diálogo se actualiza en el sitio.
    openTheme() { openModal(themeModalHtml()); setTimeout(() => $('#modal-root .theme-opt[aria-checked="true"]')?.focus(), 0); },
    setThemeMode(el) { setTheme({ mode: el.dataset.mode }); refreshThemeModal(`[data-mode="${el.dataset.mode}"]`); },
    closeModal() { closeModal(); },
    closeModalBack(el, ev) { if (ev.target === el) closeModal(); },
    modalOk() { if (modalCb) modalCb(); },
  };

  // =====================================================================
  // Eventos
  // =====================================================================
  function readBound(el) {
    const path = el.dataset.bind;
    if (el.type === 'checkbox' && el.hasAttribute('data-multi')) {
      const arr = new Set(getP(path) || []); el.checked ? arr.add(el.value) : arr.delete(el.value); setP(path, [...arr]);
    } else if (el.type === 'checkbox') setP(path, el.checked);
    else if (el.type === 'radio') { if (el.checked) setP(path, el.value); }
    else if (el.dataset.type === 'num') setP(path, num(el.value));
    else setP(path, el.value);
  }

  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.hasAttribute && el.hasAttribute('data-rp-search')) { filterRecipePick(el.value); return; }
    if (el.dataset.bind) {
      if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') return; // se maneja en change
      // Campos de una sola línea que se muestran en varias (nombre de la comida): sin saltos de línea.
      if (el.hasAttribute('data-oneline') && /[\r\n]/.test(el.value)) el.value = el.value.replace(/\s*[\r\n]+\s*/g, ' ');
      const fr = foodRef(el.dataset.bind); // Base de alimentos: el cambio queda en la lista para deshacer
      if (fr) undoTyping(el, fr, () => readBound(el)); else readBound(el);
      if (el.dataset.bind[0] !== '#') save();
      if (el.classList.contains('shop-in')) shopSync(el);
      if (el.dataset.bind.startsWith('#foodDraft.')) el.classList.remove('invalid');
      if (el.hasAttribute('data-live')) scheduleRender();
      else if (el.dataset.bind === 'q.nombre') renderHeader();
    } else if (el.dataset.food) {
      const f = foodByName(el.value); const line = getP(el.dataset.food);
      line.foodName = el.value; line.foodId = f ? f.id : null; save();
      el.classList.remove('invalid');
      if (!FD.el || FD.key !== el.dataset.food) ddOpen(el);
      FD.typed = true; ddUpdate();
    } else if (el.dataset.date) {
      const masked = maskDate(el.value), path = el.dataset.date;
      if (masked !== el.value) { el.value = masked; try { el.setSelectionRange(masked.length, masked.length); } catch { /* sin cursor */ } }
      const put = (v) => (STAGE_DATE_RE.test(path) ? setStageDate(path, v) : setP(path, v));
      if (!masked) { el.classList.remove('invalid'); if (getP(path)) { put(''); save(); scheduleRender(); } return; }
      const isoV = masked.length === 10 ? parseDMY(masked) : null;
      el.classList.toggle('invalid', masked.length === 10 && !isoV);
      if (isoV && isoV !== getP(path)) { put(isoV); save(); scheduleRender(); }
    } else if (el.dataset.mg) {
      const g = num(el.value), tot = parseFloat(el.dataset.tot);
      setP(el.dataset.mg, g != null && tot ? Math.round((g / tot) * 100 * 10000) / 10000 : null); save(); scheduleRender();
    } else if (el.dataset.grams) {
      const g = num(el.value), gpp = parseFloat(el.dataset.gpp);
      setP(`${el.dataset.grams}.porciones`, g != null && gpp ? Math.round((g / gpp) * 1000) / 1000 : null); save(); scheduleRender();
    } else if (el.dataset.med) {
      // Medida casera escrita («¾ taza», «1,5»): las porciones son su número dividido por el de 1 porción («½ taza»).
      const v = qtyAt(el.value.trim()), b = qtyAt(String(el.dataset.base || '').trim());
      if (!el.value.trim()) { setP(`${el.dataset.med}.porciones`, null); save(); scheduleRender(); }
      else if (v) { setP(`${el.dataset.med}.porciones`, Math.round((v.v / (b ? b.v : 1)) * 1000) / 1000); save(); scheduleRender(); }
    }
  });
  // Envío del inicio de sesión (con una pausa breve tras varios intentos fallidos).
  let loginFails = 0, loginLockUntil = 0;
  document.addEventListener('submit', (ev) => {
    if (ev.target.id !== 'login-form') return;
    ev.preventDefault();
    const err = $('#login-error'), user = $('#login-user').value, pass = $('#login-pass').value;
    const show = (msg) => { err.textContent = msg; err.hidden = false; const c = $('.login-card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); };
    if (Date.now() < loginLockUntil) { show(`Demasiados intentos. Espera ${Math.ceil((loginLockUntil - Date.now()) / 1000)} segundos.`); return; }
    if (!user.trim() || !pass) { show('Escribe tu usuario y tu contraseña.'); return; }
    if (tryLogin(user, pass, $('#login-remember').checked)) {
      loginFails = 0; curRoute = 'inicio'; lsSet('prepcoach-route', 'inicio');
      render(); window.scrollTo(0, 0);
      return;
    }
    loginFails++;
    if (loginFails >= 5) { loginLockUntil = Date.now() + 30000; loginFails = 0; }
    show('Usuario o contraseña incorrectos.');
    $('#login-pass').value = ''; $('#login-pass').focus();
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.id === 'athlete-select') { S.activeId = el.value; commit(); return; }
    if (el.id === 'pg-select') { S.pg.activeId = el.value; commit(); return; }
    if (el.id === 'm-day' && copyCtx) { const d = A().dayTypes.find((x) => x.id === el.value); $('#m-meal').innerHTML = mealOptions(d, copyCtx.src.name); return; }
    if (el.dataset.date) {
      // Al salir del campo: si la fecha quedó incompleta o no existe, se avisa y se vuelve al valor guardado.
      if (el.value && !parseDMY(el.value)) {
        toast('Fecha no válida. Escríbela como dd/mm/aaaa, por ejemplo 08/10/1999.');
        const v = getP(el.dataset.date); el.value = v ? fmtDate(v) : ''; el.classList.remove('invalid');
      }
      return;
    }
    if (el.dataset.bind && (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'date')) {
      // Un campo transitorio (#…, como la revisión de un documento importado) no cambia los datos: no se guarda.
      const fr = foodRef(el.dataset.bind), before = fr && ucp(fr.f); // Base de alimentos: para deshacer
      if (el.dataset.fgrp) pgGrpSwap(el);
      readBound(el); if (fr) undoPush(undoEditOf(fr.b, fr.f, before));
      if (el.dataset.bind[0] !== '#') save(); render();
    } else if (el.dataset.bind && el.hasAttribute('data-rr')) {
      // Campo que se muestra en otros lugares (nombre de un día del peak week): se redibuja al salir, un instante después para no
      // interferir con un clic en curso.
      setTimeout(scheduleRender, 150);
    } else if (el.dataset.med || el.dataset.grams) {
      // Medida casera o gramos (Población general): al salir, se escriben como quedaron (¾ taza, 52,5), un instante después.
      setTimeout(scheduleRender, 150);
    } else if (el.dataset.food) {
      // al salir del campo: si no coincide exacto, intenta una coincidencia única por texto
      const line = getP(el.dataset.food);
      if (!line.foodId && el.value) {
        const m = foodMatches(el.value);
        if (m.length === 1) { line.foodId = m[0].id; line.foodName = m[0].name; save(); }
      }
      // se refresca un instante después para no interferir con un clic en curso
      setTimeout(scheduleRender, 150);
    }
  });
  document.addEventListener('focusin', (ev) => { const el = ev.target; if (el.dataset && el.dataset.food) ddOpen(el); });
  // Al salir de un campo de la Base de alimentos, lo escrito ahí queda como un solo cambio (volver a entrar abre otro).
  document.addEventListener('focusout', (ev) => { if (UL && UL.el === ev.target) UL = null; });
  document.addEventListener('focusout', (ev) => {
    if (!ev.target.dataset || !ev.target.dataset.food) return;
    setTimeout(() => { const a = document.activeElement; if (!(a && a.dataset && a.dataset.food === FD.key)) ddClose(); }, 0);
  });
  document.addEventListener('keydown', (ev) => {
    const el = ev.target; if (!el.dataset || !el.dataset.food || !FD.el) return;
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault(); if (!FD.items.length) return;
      FD.idx = (FD.idx + (ev.key === 'ArrowDown' ? 1 : -1) + FD.items.length) % FD.items.length; ddDraw();
    } else if (ev.key === 'Enter') {
      if (FD.items[FD.idx]) { ev.preventDefault(); ddPick(FD.items[FD.idx]); }
    } else if (ev.key === 'Escape') { ev.stopPropagation(); ddClose(); }
  });
  window.addEventListener('scroll', () => { if (FD.el) ddPos(); }, { passive: true, capture: true });
  window.addEventListener('resize', () => { if (FD.el) ddPos(); scalePreviewSheets(); if (CAL) { CAL = null; calDraw(); }
    if (!fitRO) chartFit(); });
  document.addEventListener('change', (ev) => {
    if (!CAL || !ev.target.closest || !ev.target.closest('#cal-pop')) return;
    if (ev.target.id === 'cal-m') CAL.m = +ev.target.value; else if (ev.target.id === 'cal-y') CAL.y = +ev.target.value; else return;
    calDraw();
  });
  document.addEventListener('pointerdown', (ev) => {
    if (CAL && !ev.target.closest('#cal-pop') && !ev.target.closest('[data-action="openCal"]')) { CAL = null; calDraw(); }
  });
  document.addEventListener('keydown', (ev) => { if (CAL && ev.key === 'Escape') { CAL = null; calDraw(); } });
  // Calendario de alimentación: con el mouse se toca o se arrastra sobre los días; en pantallas táctiles y con
  // teclado, cada toque (o Enter) cambia un día. Tocar un día que ya tiene el tipo elegido lo deja sin asignar.
  let fcPaint = null, fcSkipClick = false;
  function fcApply(el) {
    const a = A(); if (!a || !fcPaint) return;
    const d = el.dataset.fc, cal = calOf(a), dt = fcPaint.val ? a.dayTypes.find((x) => x.id === fcPaint.val) : null;
    if (dt) cal[d] = dt.id; else delete cal[d];
    // Se actualiza el mismo botón (si se reemplazara, el navegador perdería el «soltar» del mouse).
    const tmp = document.createElement('div'); tmp.innerHTML = fcDayBtn(a, d, todayISO()); const nb = tmp.firstElementChild;
    el.className = nb.className; el.setAttribute('style', nb.getAttribute('style') || ''); el.title = nb.title;
    el.setAttribute('aria-label', nb.getAttribute('aria-label')); el.innerHTML = nb.innerHTML;
  }
  const fcStart = (el) => { const a = A(), b = fcBrushOf(a); fcPaint = { val: b === 'clear' || (a.calendar || {})[el.dataset.fc] === b ? null : b }; fcApply(el); };
  document.addEventListener('pointerdown', (ev) => {
    if (fcPaint) fcEnd(); // por si un «soltar» anterior no llegó
    fcSkipClick = false;
    const el = ev.target.closest && ev.target.closest('[data-fc]');
    if (!el || ev.pointerType === 'touch' || ev.button > 0) return;
    ev.preventDefault(); fcStart(el);
  });
  document.addEventListener('pointerover', (ev) => { if (!fcPaint) return; const el = ev.target.closest && ev.target.closest('[data-fc]'); if (el) fcApply(el); });
  function fcEnd() { if (!fcPaint) return; fcPaint = null; fcSkipClick = true; setTimeout(() => { fcSkipClick = false; }, 0); save(); render(); }
  document.addEventListener('pointerup', fcEnd); document.addEventListener('pointercancel', fcEnd);
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest && ev.target.closest('[data-fc]'); if (!el) return;
    if (fcSkipClick) { fcSkipClick = false; return; }
    fcStart(el); fcPaint = null; save(); render();
  });
  document.addEventListener('click', (ev) => {
    const link = ev.target.closest('a[href^="#/"]');
    if (link && !link.dataset.action) { ev.preventDefault(); go(link.getAttribute('href').slice(2)); return; }
    const el = ev.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (fn) { if (el.tagName === 'A') ev.preventDefault(); fn(el, ev); }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && $('#modal-root').innerHTML) closeModal();
    else if (ev.key === 'Escape' && document.body.classList.contains('drawer-open')) closeDrawer();
    if (ev.key === 'Enter' && $('#modal-root .modal') && ev.target.tagName === 'INPUT') { ev.preventDefault(); actions.modalOk(); }
    else if (ev.key === 'Enter' && ev.target.hasAttribute && ev.target.hasAttribute('data-oneline')) { ev.preventDefault(); ev.target.blur(); }
    // Enter en cualquier campo de la ficha «Nuevo alimento» la guarda.
    else if (ev.key === 'Enter' && ev.target.dataset?.bind?.startsWith('#foodDraft.')) { ev.preventDefault(); actions.saveFood(); }
    else if (ev.key === 'Enter' && ev.target.dataset?.bind?.startsWith('#ppNew.')) { ev.preventDefault(); actions.ppAddMeal(); }
    // Enter o espacio sobre una nota editable de la vista previa la abre (igual que tocarla).
    else if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList?.contains('nt-edit') && actions[ev.target.dataset.action]) { ev.preventDefault(); actions[ev.target.dataset.action](ev.target); }
  });

  $('#file-input').addEventListener('change', async (ev) => {
    const file = ev.target.files[0]; ev.target.value = '';
    if (!file || !pendingImg) return;
    const target = pendingImg; pendingImg = null;
    handleImageFile(file, target);
  });
  $('#json-input').addEventListener('change', async (ev) => {
    const file = ev.target.files[0]; ev.target.value = ''; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.athletes) || !Array.isArray(data.foods)) throw new Error('formato');
      confirmModal('Importar respaldo', `El respaldo contiene <b>${data.athletes.length}</b> atleta(s) y <b>${data.foods.length}</b> alimentos. Reemplazará todos los datos actuales.`, () => {
        S = migrate(data); closeModal(); save(); go('inicio'); toast('Respaldo importado.');
      }, 'Importar');
    } catch { toast('El archivo no es un respaldo válido de PrepCoach.'); }
  });

  // Alimentos que se sumaron a la base inicial después de que el coach ya tenía su base (desde la posición 150 de
  // SEED_FOODS): se agregan una sola vez a la base guardada, salvo que ya exista uno con el mismo nombre o id.
  // La marca (foodsSeedN) recuerda hasta qué posición se revisó, para no volver a agregar los que el coach borre.
  const SEED_BASE = 150;
  function addSeedFoods(s) {
    const seed = window.SEED_FOODS || [], from = Math.max(SEED_BASE, num(s.foodsSeedN) ?? SEED_BASE);
    if (from >= seed.length) return;
    const key = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
    for (let i = from; i < seed.length; i++) {
      const [name, porcion, gpp, kcal, p, c, g] = seed[i], id = 's' + i;
      if (s.foods.some((f) => f.id === id || key(f.name) === key(name))) continue;
      s.foods.push({ id, name, porcion, gpp, kcal, p, c, g });
    }
    s.foodsSeedN = seed.length;
  }
  // Biblioteca de porciones de intercambio de Población general (js/foods.js › PG_EXCHANGE2): se agrega a su base de alimentos
  // (s.pg.foods) cada alimento con su grupo (grp), su porción en g o ml (gpp; uni: 'ml'), su medida casera (porcion), las kcal y
  // macros de 1 porción del grupo y dónde sale en la pestaña «Intercambio de porciones» (ex: 'L' = en la tabla de su grupo,
  // 'S' = en «Alimentos S.O.S.»; sin ex, solo en la base). s.pg.exSeed2 = { grupo: alimentos ya cargados }: los que se sumen al
  // final de un grupo entran en la próxima carga y uno que el coach borró no vuelve. Ids fijos, así dos equipos que cargan a la
  // vez agregan lo mismo y la nube los junta sin repetir. No se agrega si ya hay uno del mismo grupo con el mismo nombre.
  // Paso desde la biblioteca anterior (PG_EXCHANGE, bandera s.pg.exSeed; una sola vez, s.pg.exLib = 2): ver pgLibV2.
  function pgSeedFoods(s) {
    const lib = PG_GROUPS(); if (!lib.length || !isPlain(s.pg) || !Array.isArray(s.pg.foods)) return;
    const pg = s.pg, v1 = isPlain(pg.exSeed) ? pg.exSeed : {};
    if (pg.exLib !== 2) { if (Object.keys(v1).length) pgLibV2(pg); pg.exLib = 2; }
    pgRemap(pg);
    if (pg.exUdd !== 1) { pgLibUdd(pg); pg.exUdd = 1; }
    const done = isPlain(pg.exSeed2) ? pg.exSeed2 : (pg.exSeed2 = {});
    const key = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
    const gk = (g, n) => `${pgCode(g || '')}|${key(n)}`;
    const ids = new Set(pg.foods.map((f) => f && f.id)), names = new Set(pg.foods.filter(isPlain).map((f) => gk(f.grp, f.name)));
    lib.forEach((gr) => {
      const from = Math.max(0, Math.round(+done[gr.id] || 0));
      gr.items.slice(from).forEach((it) => {
        const [id, name, gpp, med, uni, ex] = it;
        if (ex === 'X' || ids.has(id) || names.has(gk(gr.id, name))) return;
        const o = /^pgx-([A-Z]+)-(\d+)$/.exec(id); if (o && +v1[o[1]] > +o[2]) return; // de la biblioteca anterior: el coach lo borró
        const f = { id, name, porcion: med || '', gpp: gpp ?? null, kcal: gr.kcal, p: gr.p, c: gr.c, g: gr.g, grp: gr.id };
        if (uni === 'ml') f.uni = 'ml'; if (ex) f.ex = ex;
        pgMarks(f, it);
        pg.foods.push(f); ids.add(id); names.add(gk(gr.id, name));
      });
      if (done[gr.id] !== gr.items.length && from <= gr.items.length) done[gr.id] = gr.items.length;
    });
  }
  // Paso de la biblioteca anterior (PG_EXCHANGE, 13 grupos) a la del PDF nuevo (una sola vez). Cada alimento de la biblioteca
  // anterior conserva su id (así siguen los menús y recetas que lo usan) y toma el nombre, la porción, la unidad y la medida
  // corregidos solo si el coach no los había cambiado; si sigue en su grupo, pasa al grupo del PDF (p. ej., Queso fresco:
  // de Lácteos enteros a LMG). Todo alimento (también los del coach) con el aporte de 1 porción de su grupo anterior pasa al
  // del grupo nuevo (cambiaron Frutas, Verduras de consumo general y Alimentos ricos en lípidos).
  function pgLibV2(pg) {
    const V1 = Array.isArray(window.PG_EXCHANGE) ? window.PG_EXCHANGE : [], lib = PG_GROUPS();
    const g1 = (id) => V1.find((g) => g.id === id), g2 = (id) => lib.find((g) => g.id === id);
    const it2 = new Map(); lib.forEach((g) => g.items.forEach((it) => it2.set(it[0], { g, it })));
    const K = ['kcal', 'p', 'c', 'g'], same = (f, g) => !!g && K.every((k) => +f[k] === +g[k]);
    pg.foods.forEach((f) => {
      if (!isPlain(f) || !f.grp) return;
      const m = /^pgx-([A-Z]+)-(\d+)$/.exec(f.id || ''), o = m && g1(m[1]) ? g1(m[1]).items[+m[2]] : null, n = it2.get(f.id);
      const og = g1(PG_GOLD[f.grp] || f.grp);
      let ng = pgCode(f.grp);
      if (o && n && f.grp === m[1]) ng = n.g.id;
      if (same(f, og) && g2(ng)) K.forEach((k) => { f[k] = g2(ng)[k]; });
      f.grp = ng;
      if (!o || !n) return;
      const [, name, gpp, med, uni, ex] = n.it;
      if (f.name === o[0]) f.name = name;
      if ((f.porcion || '') === (o[2] || '')) f.porcion = med || '';
      if ((f.gpp ?? null) === (o[1] ?? null)) f.gpp = gpp ?? null;
      if ((f.uni || '') === (o[3] || '')) { if (uni === 'ml') f.uni = 'ml'; else delete f.uni; }
      if (ex && f.ex === undefined) f.ex = ex;
    });
  }
  // Siglas anteriores → las del PDF, en la base y en las porciones del Plan de alimentación de cada usuario. Se hace siempre
  // (es idempotente): un equipo con la versión anterior de la app pudo escribir una sigla antigua.
  function pgRemap(pg) {
    (pg.foods || []).forEach((f) => { if (isPlain(f) && PG_GMAP[f.grp]) f.grp = PG_GMAP[f.grp]; });
    (Array.isArray(pg.clients) ? pg.clients : []).forEach((c) => { if (!isPlain(c) || !Array.isArray(c.dayTypes)) return;
      c.dayTypes.forEach((dt) => { if (!isPlain(dt) || !Array.isArray(dt.meals)) return; dt.meals.forEach((m) => { if (!isPlain(m) || !isPlain(m.por)) return;
        Object.keys(PG_GMAP).forEach((o) => { if (!(o in m.por)) return; const n = PG_GMAP[o]; if (num(m.por[n]) == null) m.por[n] = m.por[o]; delete m.por[o]; }); }); }); });
  }
  // Datos del Manual de Porciones de Intercambio para Chile (UDD 2019) en un alimento de la biblioteca (posiciones 6–9 de su
  // fila en PG_EXCHANGE2): potasio por porción (pot: 'b' | 'm' | 'a'), fibra (fib: 'f' | 'ff'), sodio alto (sod: 1) y, en una
  // fila que junta alimentos de distinto potasio, cuál es cuál (potN). Solo pone los que el alimento aún no tiene (undefined):
  // si el coach vació uno (''), queda vacío.
  function pgMarks(f, it) {
    const [, , , , , , k, fib, na, note] = it;
    if (k && f.pot === undefined) f.pot = k;
    if (fib && f.fib === undefined) f.fib = fib;
    if (na && f.sod === undefined) f.sod = 1;
    if (note && f.potN === undefined) f.potN = note;
  }
  // Cruce con el manual UDD (una sola vez, bandera s.pg.exUdd = 1; no exLib, que la versión anterior de la app volvería a 2).
  // [id, campo, valor anterior]: el valor nuevo es el de PG_EXCHANGE2 y se pone solo si el alimento sigue con el anterior (el
  // coach no lo cambió). Arroz cocido 130 g, mandarinas, queso fresco, ricota, aceitunas, legumbres cocidas 140 g, cerdo (la
  // cazuela pasa a CAG) y los gramos o medidas vacíos que el manual tiene. Un alimento marcado 'X' (retirado: el huevo de CAG)
  // sale de la base si no se cambió ni se usa en un menú o receta; si se usa, sigue en la base pero sale de la pestaña. Todos
  // los alimentos de la biblioteca reciben potasio, fibra y sodio (pgMarks). Determinista: dos equipos que migran a la vez
  // llegan a lo mismo.
  const PG_UDD_FIX = [
    ['pgx-CR-27', 'gpp', 80], ['pgx-CR-8', 'gpp', null], ['pgx-CR-22', 'porcion', ''], ['pgx-CR-24', 'porcion', ''], ['pgx-CR-25', 'porcion', ''],
    ['pgx-CR-26', 'porcion', ''], ['pgx2-CBG-10', 'name', 'Cerdo (pulpa o cazuela cocido)'], ['pgx-CBG-0', 'porcion', ''], ['pgx-CBG-1', 'porcion', ''],
    ['pgx-CBG-4', 'porcion', ''], ['pgx-CBG-7', 'porcion', ''], ['pgx-CBG-8', 'porcion', ''], ['pgx-CBG-9', 'porcion', ''], ['pgx-CBG-10', 'porcion', ''],
    ['pgx-CBG-11', 'porcion', ''], ['pgx-CBG-22', 'porcion', ''], ['pgx-CAG-0', 'porcion', ''],
    ['pgx-CAG-1', 'name', 'Cerdo (Chuleta de cerdo, pernil, costillar de cerdo)'], ['pgx-CAG-1', 'porcion', ''], ['pgx-CAG-2', 'porcion', ''],
    ['pgx-CAG-4', 'porcion', ''], ['pgx-CAG-5', 'porcion', ''], ['pgx-CAG-6', 'porcion', ''], ['pgx-CAG-9', 'porcion', ''], ['pgx-CAG-10', 'porcion', ''],
    ['pgx-CAG-11', 'porcion', ''], ['pgx-CAG-13', 'gpp', null], ['pgx-CAG-14', 'gpp', null], ['pgx-LEG-6', 'gpp', 150], ['pgx-LEG-8', 'gpp', 120],
    ['pgx-LEG-9', 'gpp', 110], ['pgx-LEG-5', 'gpp', 100], ['pgx-LEG-10', 'porcion', ''], ['pgx-FRT-4', 'gpp', 100], ['pgx-FRT-4', 'porcion', '3 unidades'],
    ['pgx-VG-4', 'porcion', ''], ['pgx-LE-4', 'gpp', 30], ['pgx-LE-4', 'porcion', '1 rebanada 1,5 cm'], ['pgx2-LMG-0', 'gpp', 25],
    ['pgx2-LMG-0', 'porcion', '2 cucharadas'], ['pgx-LE-7', 'porcion', ''], ['pgx-LE-8', 'porcion', ''], ['pgx-LE-9', 'porcion', ''], ['pgx-LE-10', 'porcion', ''],
    ['pgx2-ARL-0', 'porcion', '11 unidades'], ['pgx-ACG-10', 'porcion', '6 unidades'], ['pgx-AZ-5', 'porcion', ''],
  ];
  function pgLibUdd(pg) {
    const it = new Map(); PG_GROUPS().forEach((g) => g.items.forEach((x) => it.set(x[0], { g, x })));
    const byId = new Map(pg.foods.filter(isPlain).map((f) => [f.id, f]));
    const val = (f, k) => (k === 'gpp' ? (f.gpp ?? null) : (f[k] ?? ''));
    PG_UDD_FIX.forEach(([id, k, old]) => {
      const f = byId.get(id), n = it.get(id); if (!f || !n) return;
      const nv = k === 'name' ? n.x[1] : k === 'gpp' ? (n.x[2] ?? null) : (n.x[3] || '');
      if (val(f, k) === old) f[k] = nv;
    });
    const used = new Set(), opt = (o) => optAllLines(o).forEach((l) => { if (l && l.foodId) used.add(l.foodId); });
    (Array.isArray(pg.clients) ? pg.clients : []).forEach((c) => (isPlain(c) && Array.isArray(c.dayTypes) ? c.dayTypes : []).forEach((dt) =>
      (isPlain(dt) && Array.isArray(dt.meals) ? dt.meals : []).forEach((m) => (isPlain(m) && Array.isArray(m.options) ? m.options : []).forEach((o) => { if (isPlain(o)) opt(o); }))));
    (Array.isArray(pg.recipes) ? pg.recipes : []).forEach((r) => { if (isPlain(r)) opt(r); });
    for (let i = pg.foods.length - 1; i >= 0; i--) {
      const f = pg.foods[i], n = isPlain(f) && it.get(f.id); if (!n || n.x[5] !== 'X') continue;
      const [, name, gpp, med] = n.x, same = f.name === name && (f.gpp ?? null) === (gpp ?? null) && (f.porcion || '') === (med || '') && pgCode(f.grp) === n.g.id
        && ['kcal', 'p', 'c', 'g'].every((k) => +f[k] === +n.g[k]);
      if (same && !used.has(f.id)) pg.foods.splice(i, 1);
      else if (f.ex === 'L' || f.ex === 'S') f.ex = '';
    }
    pg.foods.forEach((f) => { const n = isPlain(f) && it.get(f.id); if (n && n.x[5] !== 'X') pgMarks(f, n.x); });
  }
  // Base de Población general: al cambiar el grupo de un alimento que tenía los valores de 1 porción de su grupo (o ninguno),
  // pasa a los del grupo nuevo; si el coach los había cambiado, se conservan.
  function pgGrpSwap(el) {
    const f = getP(el.dataset.fgrp), o = pgGrp(f && f.grp), n = pgGrp(el.value); if (!f || !n || n === o) return;
    const K = ['kcal', 'p', 'c', 'g'];
    if (o ? K.every((k) => +f[k] === +o[k]) : K.every((k) => !+f[k])) { K.forEach((k) => { f[k] = n[k]; }); toast(`«${f.name}» quedó con los valores de 1 porción de ${n.id} (${fmt(n.kcal)} kcal).`); }
  }
  // Alimentos de la biblioteca de Población general que están en otro grupo que el de la biblioteca (pedido del usuario: cambió
  // uno sin querer y no sabía cuál). No se avisa de uno que el coach dejó a propósito en ese grupo (f.grpKeep = el grupo elegido).
  function pgGrpOff() {
    const lib = new Map(); PG_GROUPS().forEach((g) => g.items.forEach((x) => lib.set(x[0], g)));
    return (S.pg.foods || []).filter((f) => isPlain(f) && lib.has(f.id) && pgCode(f.grp) !== lib.get(f.id).id && f.grpKeep !== (pgCode(f.grp) || '-'))
      .map((f) => ({ f, g: lib.get(f.id) }));
  }

  // ---------------- Deshacer en la Base de alimentos ----------------
  // Pedido del usuario: un botón para volver atrás un cambio hecho por error. Cada cambio de la tabla (un campo; el grupo con sus
  // kcal y macros; un alimento nuevo o eliminado; volver a su grupo) queda en una lista de este equipo, los últimos UNDO_MAX, en
  // localStorage prepcoach-undo (clave nueva; no va a la nube). Cada entrada guarda el alimento antes y después (copias). Se
  // deshace del último al primero o uno en particular, y solo si el alimento sigue como quedó: si cambió después (aquí o en otro
  // equipo), se avisa y no se toca.
  const UNDO_KEY = 'prepcoach-undo', UNDO_MAX = 40;
  let UNDO = (() => { try { const x = JSON.parse(lsGet(UNDO_KEY) || 'null'); return Array.isArray(x && x.items) ? x.items.filter(isPlain) : []; } catch { return []; } })();
  let UL = null; // campo de texto en edición: lo escrito en él va en una sola entrada
  const undoSave = () => { if (UNDO.length > UNDO_MAX) UNDO = UNDO.slice(-UNDO_MAX); lsSet(UNDO_KEY, JSON.stringify({ v: 1, items: UNDO })); };
  const ucp = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const ujs = (v) => JSON.stringify(v ?? null);
  const undoBase = () => (FOODS_P() === '@pg.foods' ? 'pg' : 'ath');
  const undoFoods = (b) => (b === 'pg' ? (S.pg && S.pg.foods) || [] : S.foods || []);
  // El alimento de un campo de la tabla (@foods.3.kcal o @pg.foods.3.grp).
  function foodRef(path) {
    const m = /^@(pg\.)?foods\.(\d+)\.\w+$/.exec(path || ''); if (!m) return null;
    const b = m[1] ? 'pg' : 'ath', f = undoFoods(b)[+m[2]];
    return isPlain(f) && f.id ? { b, f } : null;
  }
  const undoKeys = (e) => [...new Set([...Object.keys(e.from || {}), ...Object.keys(e.to || {})])].filter((k) => ujs(e.from[k]) !== ujs(e.to[k]));
  function undoEditOf(b, f, before) {
    const e = { kind: 'edit', b, id: f.id, name: f.name || before.name || '', from: ucp(before), to: ucp(f), t: Date.now() };
    return undoKeys(e).length ? e : null;
  }
  function undoPush(e) { if (e) { UNDO.push(e); undoSave(); } }
  // Escribir en un campo de texto de la tabla: una entrada por campo mientras se escribe (se reemplaza en cada tecla).
  function undoTyping(el, fr, apply) {
    if (!UL || UL.el !== el || UL.id !== fr.f.id) UL = { el, b: fr.b, id: fr.f.id, before: ucp(fr.f), e: null };
    apply();
    if (UL.e) { const j = UNDO.indexOf(UL.e); if (j >= 0) UNDO.splice(j, 1); }
    UL.e = undoEditOf(UL.b, fr.f, UL.before); if (UL.e) UNDO.push(UL.e); undoSave(); undoRefresh();
  }
  const U_LBL = (pg) => ({ name: 'nombre', grp: 'grupo', porcion: pg ? 'medida casera' : 'porción', gpp: pg ? 'porción' : 'g por porción', uni: 'unidad', ex: 'pestaña',
    pot: 'potasio', fib: 'fibra', sod: 'sodio', potN: 'nota de potasio', kcal: 'kcal', p: 'proteína', c: 'carbohidratos', g: pg ? 'lípidos' : 'grasa', grpKeep: 'aviso de grupo' });
  function undoVal(k, v) {
    if (v == null || v === '') return k === 'uni' ? 'g' : '—';
    if (k === 'ex') return (EX_TAB.find((x) => x[0] === v) || [, v])[1];
    if (k === 'pot') return { b: 'Baja', m: 'Moderada', a: 'Alta' }[v] || v;
    if (k === 'sod') return '$';
    if (k === 'grp' || k === 'grpKeep') return pgCode(v) || String(v);
    return typeof v === 'number' ? fmt(v, v % 1 ? 1 : 0) : `«${String(v).length > 28 ? String(v).slice(0, 27) + '…' : v}»`;
  }
  // Qué fue el cambio, en palabras (texto sin HTML: la vista lo escapa): «Grupo de «Plátano»: FRT → VG (con sus kcal y macros)».
  function undoTxt(e) {
    const nm = `«${e.name || 'alimento'}»`;
    if (e.kind === 'new') return `Alimento nuevo ${nm}`;
    if (e.kind === 'del') return `Alimento eliminado ${nm}`;
    const L = U_LBL(e.b === 'pg'), ks = undoKeys(e), mac = ['kcal', 'p', 'c', 'g'];
    if (ks.includes('grp')) return `Grupo de ${nm}: ${undoVal('grp', e.from.grp)} → ${undoVal('grp', e.to.grp)}${ks.some((k) => mac.includes(k)) ? ' (con sus kcal y macros)' : ''}`;
    if (ks.length === 1 && ks[0] === 'grpKeep') return `${nm} se dejó en ${undoVal('grp', e.to.grpKeep)}`;
    if (ks.includes('name')) return `Nombre: ${undoVal('name', e.from.name)} → ${undoVal('name', e.to.name)}`;
    const shown = ks.slice(0, 2).map((k) => `${L[k] || k} ${undoVal(k, e.from[k])} → ${undoVal(k, e.to[k])}`).join(' · ');
    return `${nm}: ${shown}${ks.length > 2 ? ` y ${ks.length - 2} más` : ''}`;
  }
  const foodUsed = (id) => PEOPLE().some((a) => (a.dayTypes || []).some((d) => d.meals.some((m) => m.options.some((o) => optAllLines(o).some((l) => l.foodId === id)))));
  // Deshace una entrada. Devuelve el mensaje si no se pudo (y la entrada queda en la lista), o '' si se deshizo.
  function undoApply(e) {
    const L = undoFoods(e.b), i = L.findIndex((f) => isPlain(f) && f.id === e.id), f = L[i];
    if (e.kind === 'edit') {
      if (!f) return `«${e.name}» ya no está en la base.`;
      const ks = undoKeys(e);
      if (ks.some((k) => ujs(f[k]) !== ujs(e.to[k]))) return `«${f.name}» cambió después (aquí o en otro equipo), así que ese cambio no se deshizo.`;
      ks.forEach((k) => { if (k in e.from) f[k] = ucp(e.from[k]); else delete f[k]; });
    } else if (e.kind === 'new') {
      if (!f) return '';
      if (foodUsed(f.id)) return `«${f.name}» ya está en un menú: elimínalo a mano si quieres quitarlo (esas líneas quedarían sin datos).`;
      L.splice(i, 1);
    } else if (e.kind === 'del') {
      if (f) return `«${f.name}» ya está en la base.`;
      L.splice(Math.min(Math.max(+e.i || 0, 0), L.length), 0, ucp(e.from));
    }
    return '';
  }
  // Resalta en la tabla el alimento que cambió (como al guardar uno nuevo).
  function foodFlash(id) {
    T.foodSaved = id;
    setTimeout(() => {
      const L = FOODS(), row = $(`[data-bind="${FOODS_P()}.${L.findIndex((f) => f && f.id === id)}.name"]`)?.closest('tr');
      row?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      setTimeout(() => { if (T.foodSaved === id) { T.foodSaved = null; row?.classList.remove('food-new'); } }, 4000);
    }, 0);
  }
  function undoRun(e) {
    const msg = undoApply(e); if (msg) { toast(msg); return; }
    UNDO.splice(UNDO.indexOf(e), 1); undoSave(); UL = null;
    const back = e.kind === 'del' ? 'volvió a la base' : e.kind === 'new' ? 'salió de la base' : 'quedó como antes';
    if (e.kind !== 'new') foodFlash(e.id);
    commit(); toast(`Deshecho (${undoTxt(e)}): «${e.name}» ${back}.`);
  }
  // Botones «Deshacer» y «Últimos cambios» de la Base de alimentos, y la lista. Se actualizan en el lugar mientras se escribe
  // (undoRefresh), sin redibujar la tabla.
  const undoHist = () => UNDO.filter((e) => e.b === undoBase()).reverse();
  function undoCtl() {
    const hist = undoHist(), last = hist[0];
    return `<button class="btn sm" data-action="foodUndo" ${last ? `title="Deshacer: ${esc(undoTxt(last))}"` : 'disabled title="No hay cambios para deshacer"'}>${ic('undo', 14)} Deshacer</button>
      <button class="btn sm ghost" data-action="foodHist" aria-expanded="${T.foodHist ? 'true' : 'false'}">${ic('clock', 14)} Últimos cambios${hist.length ? ` <span class="fg-n">${hist.length}</span>` : ''}</button>`;
  }
  function foodHistHtml() {
    if (!T.foodHist) return '';
    const hist = undoHist();
    return `<div class="card food-hist">
        <div class="card-head">${chIc('clock')}<h3>Últimos cambios</h3><span class="sub">De esta base, en este equipo · el más reciente primero</span><span class="spacer"></span>
          ${hist.length ? '<button class="btn xs ghost" data-action="foodHistClear">Vaciar lista</button>' : ''}<button class="btn xs ghost icon" data-action="foodHist" aria-label="Cerrar los últimos cambios" title="Cerrar">${ic('x', 13)}</button></div>
        <div class="card-body">${hist.length ? `<ol class="fh-list">${hist.slice(0, 20).map((e) => `<li><span class="fh-t">${agoTxt(e.t)}</span><span class="fh-d">${esc(undoTxt(e))}</span>
          <button class="btn xs" data-action="foodUndoOne" data-k="${esc(`${e.t}-${e.id}`)}">${ic('undo', 12)} Deshacer</button></li>`).join('')}</ol>`
          : '<p class="muted small" style="margin:0">Todavía no hay cambios. Cada cambio que hagas en esta tabla aparecerá aquí y lo podrás deshacer.</p>'}
          <p class="hint" style="margin:10px 0 0">Se guardan los últimos ${UNDO_MAX} cambios de este equipo (un cambio hecho en otro equipo no aparece aquí). Solo se deshace si el alimento sigue como quedó.</p></div>
      </div>`;
  }
  function undoRefresh() {
    const c = $('.undo-ctl'); if (c) c.innerHTML = undoCtl();
    const h = $('.food-hist-w'); if (h) h.innerHTML = foodHistHtml();
  }
  function agoTxt(t) {
    const s = (Date.now() - t) / 1000, d = new Date(t), hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    if (s < 60) return 'hace un momento';
    if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
    return iso(d) === todayISO() ? `hoy ${hm}` : `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${hm}`;
  }
  // Completa campos que falten en datos antiguos o importados.
  function migrate(s) {
    s.foods = s.foods || newState().foods; s.athletes = (s.athletes || []).map(migrateAthlete);
    s.recipes = Array.isArray(s.recipes) ? s.recipes : []; // recetario (antes no existía)
    addSeedFoods(s);
    s.pg = s.pg && typeof s.pg === 'object' ? s.pg : { clients: [] }; // Población general: datos propios, sin relación con los atletas
    if (!Array.isArray(s.pg.clients)) s.pg.clients = [];
    // Cuestionario inicial de cada usuario (campo nuevo): parte en blanco con su nombre y la fecha en que se creó; uno que ya
    // existe se completa con los campos que falten, como el de los atletas.
    s.pg.clients.forEach((c) => { if (!isPlain(c)) return; const had = isPlain(c.q);
      c.q = Object.assign(newQ(c.nombre || ''), had ? c.q : {}); if (!had && c.creado) c.q.fechaInicio = c.creado;
      if (Array.isArray(c.dayTypes)) migrateAthlete(c); }); // su Plan (si ya lo tiene) se completa como el de un atleta
    // Base de alimentos y recetario de Población general (campos nuevos): aparte de los de los atletas; la base parte vacía.
    if (!Array.isArray(s.pg.foods)) s.pg.foods = [];
    pgSeedFoods(s); // biblioteca de porciones de intercambio (una sola vez)
    if (!Array.isArray(s.pg.recipes)) s.pg.recipes = [];
    if (s.pg.activeId && !s.pg.clients.some((c) => c && c.id === s.pg.activeId)) s.pg.activeId = null; // usuario elegido en Población general
    if (!s.athletes.find((a) => a.id === s.activeId)) s.activeId = s.athletes[0]?.id || null;
    return s;
  }
  // Si el tiempo de comida quedó con el nombre del plato (antes se podía «traer nombre del menú»),
  // se recupera el tiempo de comida de la plantilla cuando la posición y la hora coinciden.
  function fixMealNames(a) {
    for (const dt of a.dayTypes || []) {
      const tpl = /entren/i.test(dt.name) ? trainMeals() : /descans/i.test(dt.name) ? restMeals() : null;
      (dt.meals || []).forEach((m, i) => {
        const dish = mealMenuName(m), nm = String(m.name || '').trim();
        if (!dish || nm !== dish) return;
        const t = tpl && tpl[i] && tpl[i].time === m.time ? tpl[i] : tpl && tpl.find((x) => x.time === m.time);
        if (t) m.name = t.name;
      });
    }
  }
  function migrateAthlete(a) {
    // Lista de compras: marca, formato comercial y lugar que anota el coach, por producto (campo nuevo, opcional).
    if (!isPlain(a.compras)) a.compras = {};
    const base = newAthlete('');
    const hadReq = isPlain(a.req), oldKcalKg = hadReq ? a.req.kcalKg : undefined; // antes de completar con los valores por defecto
    a.q = Object.assign(base.q, a.q || {}); a.req = Object.assign(base.req, a.req || {});
    const reqsSeeded = !!(a.tracking && isPlain(a.tracking.config) && a.tracking.config.reqsSeeded);
    const signedOk = !!(a.tracking && isPlain(a.tracking.config) && a.tracking.config.signedObj);
    const hadStages = !!(a.tracking && isPlain(a.tracking.config) && Array.isArray(a.tracking.config.stages));
    const byDate = !!(a.tracking && isPlain(a.tracking.config) && a.tracking.config.weeksByDate);
    const rangosOk = !!(a.tracking && isPlain(a.tracking.config) && a.tracking.config.rangos);
    const gainOk = !!(a.tracking && isPlain(a.tracking.config) && a.tracking.config.gainNivel);
    const kcalOk = !!(a.tracking && isPlain(a.tracking.config) && a.tracking.config.kcal7700);
    const peakOk = !!(a.tracking && isPlain(a.tracking.config) && a.tracking.config.peakName);
    const pwDiaOk = !!(a.tracking && isPlain(a.tracking.config) && a.tracking.config.pwPorDia);
    a.tracking = a.tracking || base.tracking; a.tracking.config = Object.assign(base.tracking.config, a.tracking.config || {});
    a.tracking.weeks = a.tracking.weeks || {}; a.tracking.daily = a.tracking.daily || {};
    // Antes de las etapas: se arman desde la configuración anterior (y el mini cut del plan), sin perder metas.
    if (!hadStages) { a.tracking.config.stages = stagesFromLegacy(a.tracking, a.minicut); keepLegacyTargets(a.tracking); }
    moveWeeklyToDaily(a.tracking);
    if (!byDate) weeksToDates(a.tracking); // datos semanales: de número de semana a fecha de inicio
    a.ui = Object.assign(base.ui, a.ui || {});
    if (!a.dayTypes || !a.dayTypes.length) { a.dayTypes = base.dayTypes; a.activeDay = base.activeDay; }
    a.portal = Object.assign(newPortal(), isPlain(a.portal) ? a.portal : {});
    a.calendar = isPlain(a.calendar) ? a.calendar : {};
    fixMealNames(a);
    moveObjetivosToStage(a);
    if (!reqsSeeded) seedStageReqs(a); else a.tracking.config.stages.forEach((x) => { if (!isPlain(x.reqs)) x.reqs = {}; });
    if (!signedOk) signStageObjs(a.tracking.config);
    if (!rangosOk) setStageRanges(a.tracking.config); else ensureTramos(a.tracking.config);
    // Las etapas de ganancia que ya tenían un % semanal lo conservan como «% semanal fijo» (una sola vez).
    if (!gainOk) { (a.tracking.config.stages || []).forEach((x) => { if (MUSCLE_GAIN.includes(x.tipo) && !x.nivel && num(x.objetivo) != null) x.nivel = 'sem'; }); a.tracking.config.gainNivel = true; }
    // Los atletas nuevos parten con 7.700 kcal por kg; los que ya existían conservan las 7.000 con que se calculaban (una sola vez).
    if (!kcalOk) { if (hadReq && num(oldKcalKg) == null) a.req.kcalKg = 7000; a.tracking.config.kcal7700 = true; }
    // «Peak week» pasa a llamarse «Peak week · backloading» (una sola vez; sus datos no cambian).
    if (!peakOk) { (a.tracking.config.stages || []).forEach((x) => { if (x.tipo === PEAK_OLD) x.tipo = PEAK_TYPE; }); a.tracking.config.peakName = true; }
    // El peak week pasa de «tipos de día + día a día» a configurarse por día: cada día con tipo recibe todo lo de su tipo (una sola vez).
    if (!pwDiaOk) { (a.tracking.config.stages || []).forEach(pwToDays); a.tracking.config.pwPorDia = true; }
    syncTimeline(a);
    return a;
  }

  // =====================================================================
  // Arranque
  // =====================================================================
  // Token del enlace del cliente: #c<token>. Se recuerda por si el visor no conserva el ancla.
  function clientToken() {
    const m = (location.hash || '').match(/^#c([A-Za-z0-9]{12,64})$/);
    if (m) { lsSet('prepcoach-client-token', m[1]); return m[1]; }
    return lsGet('prepcoach-client-token');
  }
  (async () => {
    const use = window.claude && typeof window.claude.use === 'function' ? window.claude.use.bind(window.claude) : null;
    if (use) {
      // Dentro de un Artifact: primero se intenta la base de datos sincronizada.
      MODE = 'sync'; ready = false; ROLE_PENDING = true; S = newState(); S.activeId = lsGet('prepcoach-active'); render();
      cdb = await use('db').catch(() => null);
      if (cdb) {
        [cassets, cdownloads, cuser] = await Promise.all([use('assets').catch(() => null), use('downloads').catch(() => null), use('user').catch(() => null)]);
        const owner = cuser ? await cuser.isOwner() : true;
        ROLE_PENDING = false;
        const token = owner ? null : clientToken();
        if (!owner && token) { await startClient(token); return; }
        if (!owner) { CLIENT = true; CL.state = 'nolink'; ready = true; render(); return; }
        if ((location.hash || '').startsWith('#c')) setTimeout(() => toast('Abriste el enlace de un cliente. Como dueño ves la app completa; usa «Vista previa como cliente» para ver su portal.'), 800);
        startSync();
        render(); // muestra el inicio de sesión (o la carga) mientras llegan los datos
        return;
      }
      MODE = 'local'; ready = true; ROLE_PENDING = false;
      loadNote = 'La sincronización no está disponible en esta vista: los datos se guardan solo en este navegador.';
    }
    S = migrate((await loadState()) || newState());
    if (fbOn()) fbBoot(); // nube en tiempo real: entra con la sesión guardada y empieza a escuchar
    render();
    // Nube: al salir de la pestaña sube lo pendiente; al volver internet, se reconecta.
    document.addEventListener('visibilitychange', () => {
      if (fbOn() && document.visibilityState === 'hidden' && FB.timer) fbSync();
    });
    window.addEventListener('online', () => {
      if (fbOn()) { if (!FB.app) fbBoot(); else if (FB.user && !FB.unsub) fbListen(); else fbSync(); }
    });
    window.addEventListener('offline', () => { if (fbOn() && FB.user) fbSetStatus('offline'); });
  })();
})();
