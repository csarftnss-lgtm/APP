/* App del cliente: página aparte de PrepCoach, solo con lo que la persona necesita. No contiene cálculos, bases ni datos del
   coach. Lee la copia que el coach publicó (clientes/<id>/plan) y escribe solo sus propios registros. Lo que protege los datos
   son las reglas de Firestore (en el servidor), no esta página. */
(function pcc() {
  'use strict';
  const CFG = { apiKey: 'AIzaSyDRh4aF9wwwuswhQ0-DdTMkc-MSAW1VgbI', authDomain: 'prepcoach-71ed5.firebaseapp.com', projectId: 'prepcoach-71ed5', storageBucket: 'prepcoach-71ed5.firebasestorage.app', messagingSenderId: '386762054420', appId: '1:386762054420:web:6f153d5b760668227dc001' };
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/', ACUERDO = 'v1';
  const $ = (s) => document.querySelector(s), R = $('#app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lsG = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, lsS = (k, v) => { try { localStorage.setItem(k, v); } catch { /* bloqueado */ } };
  const pad = (n) => String(n).padStart(2, '0'), iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, today = () => iso(new Date());
  const pd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); }, add = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); }, dow = (s) => (pd(s).getDay() + 6) % 7;
  const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fmt = (v, d = 0) => Number(v).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
  const num = (v) => { const s = String(v ?? '').trim().replace(/\s/g, '').replace(',', '.'); return s && isFinite(s) ? Number(s) : null; };
  const isO = (x) => !!x && typeof x === 'object' && !Array.isArray(x), arr = (x) => (Array.isArray(x) ? x : []);
  const P = {
    utensils: '<path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3Zm0 0v7"/>',
    dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M6.5 12h11M3.5 9v6M20.5 9v6"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 11.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L22 7H6"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    clip: '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>',
    cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5.500H3.500V7A3.500 3.500 0 0 0 7 10.500M17 5.500h3.500V7a3.500 3.500 0 0 1-3.500 3.500M12 14v3.500M8 20.500h8M9.500 20.500c0-1.800 1-3 2.500-3s2.500 1.200 2.500 3"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    flame: '<path d="M12 2.5c.8 3.2 5 5.4 5 10a5 5 0 0 1-10 0c0-2.3 1.1-3.8 2.4-4.9.3 1.6 1.1 2.6 2.4 3C11.4 8.2 11 5.3 12 2.5z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    chevL: '<path d="m15 18-6-6 6-6"/>',
    chevR: '<path d="m9 18 6-6-6-6"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>',
    regla: '<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
    meta: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><path d="M12 12h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    swap: '<path d="M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7"/>',
    drop: '<path d="M12 3c3.500 4.200 6 7.200 6 10.700a6 6 0 0 1-12 0C6 10.200 8.500 7.200 12 3z"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    grad: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',
    lcdes: '<path d="M7 3h10v3H7zM6 8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 11h12M6 16h12"/>',
    lcpan: '<path d="M5 10.500A3.600 3.600 0 0 1 7 4h10a3.600 3.600 0 0 1 2 6.500V19a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19z"/><path d="M10 9.500v3M14 9.500v3"/>',
    lcfv: '<path d="M12 8c-1.500-2-6.700-2-7.200 3.300C4.500 16 7.500 21 10 21c1 0 1.300-.5 2-.5s1 .5 2 .5c2.500 0 5.500-5 5.200-9.700C18.700 6 13.500 6 12 8z"/><path d="M12 8c0-2.500 1-4.300 3-5"/>',
    lclac: '<path d="M8 3h8v3l2.500 4v9.500A1.500 1.500 0 0 1 17 21H7a1.500 1.500 0 0 1-1.500-1.500V10L8 6z"/><path d="M8 6h8M5.500 11h13"/>',
    lccar: '<path d="M3 12c3-5 9-6.500 13-3.500L21 5v14l-5-3.500C12 18.500 6 17 3 12z"/><path d="M8 11.500h.01"/>',
    lccon: '<path d="M12 2.500v19M3.800 7.200l16.400 9.600M20.200 7.200 3.800 16.800M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>',
    lcsup: '<path d="m10.500 20.500 10-10a4.950 4.950 0 1 0-7-7l-10 10a4.950 4.950 0 1 0 7 7z"/><path d="m8.500 8.500 7 7"/>',
    lcmas: '<path d="M12 5v14M5 12h14"/>',
    lcenv: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
    home: '<path d="M3 11.500 12 4l9 7.500"/><path d="M5.500 9.800V20h13V9.800M10 20v-5.500h4V20"/>',
  };
  const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.info}</svg>`;

  // ---- Lo demás que anota ---- clientes/<id>/anota/<tipo>-<clave> = { j: JSON, at }: com-<fecha> (qué comidas marcó), rev-<lunes> (su semana),
  // rec-<inicio de la semana> (recuperación), ent-<sesión> y cue-<parte> (cuestionario inicial). X.an: lo que está en la nube ({ o, at }); X.anp: lo que falta enviar.
  const R4 = () => num((X.sem || {}).r) >= 4 || num((X.cue || {}).r) >= 4; // el coach ya pegó las reglas que lo permiten
  const an = (id) => X.anp[id] || (X.an[id] && X.an[id].o) || null;
  function anota(id, o) { X.anp[id] = o; if (X.vista) return; X.anS = 'pend'; clearTimeout(X.ta); X.ta = setTimeout(anFlush, 900); anE(); }
  function anFlush() {
    clearTimeout(X.ta); if (!X.id || X.vista) return; const W = X.anp; X.anp = {};
    Object.keys(W).forEach((id) => { X.an[id] = { o: W[id], at: Infinity }; fs.setDoc(ref('anota', id), { j: JSON.stringify(W[id]), at: fs.serverTimestamp() }).catch((e) => { console.warn(e.code || e); X.anS = 'mal'; anE(); }); });
  }
  const anE = () => { const c = $('#csv'); if (c) c.innerHTML = cEst(); const e = $('#sv2'); if (!e) return; e.textContent = X.vista ? 'Vista previa: lo que anotes aquí no se guarda.' : X.anS === 'mal' ? 'No se pudo guardar. Revisa tu internet e inténtalo de nuevo.' : X.anS === 'pend' ? (navigator.onLine ? 'Guardando…' : 'Sin internet: se enviará solo cuando vuelva.') : 'Se guarda solo mientras anotas.'; e.className = 'sv' + (X.anS === 'mal' ? ' mal' : ''); };
  function anOye() { // solo cuando las reglas ya lo permiten (lo dice plan/sem)
    if (!R4() || X.anOn || X.vista || !X.id) return; X.anOn = 1; const id = X.id;
    const v60 = add(today(), -60), Q = {}, listo = () => { X.an = Object.assign({}, ...Object.values(Q).map((q) => q.r)); const pe = Object.values(Q).some((q) => q.p); if (X.anS !== 'mal' || !pe) X.anS = pe || Object.keys(X.anp).length ? 'pend' : 'ok'; soft(); anE(); };
    // Por nombre y no por «at»: sin internet, la hora del servidor aún no existe y lo pendiente saldría de la consulta.
    [['com', v60], ['rev', v60], ['rec', v60], ['ent', ''], ['cue', '']].forEach(([k, f]) => X.sub2.push(fs.onSnapshot(fs.query(fs.collection(db, 'clientes', id, 'anota'), fs.where(fs.documentId(), '>=', `${k}-${f}`), fs.where(fs.documentId(), '<', `${k}.`)), { includeMetadataChanges: true }, (s) => {
      const r = {}; s.forEach((d) => { const v = d.data({ serverTimestamps: 'estimate' }); try { r[d.id] = { o: JSON.parse(v.j), at: d.metadata.hasPendingWrites || !v.at ? Infinity : v.at.toMillis() }; } catch { /* no es nuestro */ } }); Q[k] = { r, p: s.metadata.hasPendingWrites };
      if (k === 'cue' && !(s.empty && s.metadata.fromCache && navigator.onLine)) X.cL = 1; listo(); // antes de saber lo que ya respondió no se puede escribir encima
    }, (e) => { console.warn(e.code || e); X.anOn = 0; if (k === 'cue') { X.cL = 'mal'; soft(); } })));
  }
  // Lo que queda solo en este teléfono: primeros pasos y qué mensaje ya leyó.
  const guarda = (k, v) => { if (!X.vista) lsS(k, JSON.stringify(v)); }, trae = (k, z) => { try { return JSON.parse(lsG(k)) ?? z; } catch { return z; } };

  // v: pantalla; d: día que se anota; user, fic (ficha), pl (plan publicado), regs { fecha: registro }
  const X = { v: 'carga', tab: 'inicio', d: today(), user: null, id: null, fic: null, pl: null, ok: null, regs: {}, err: '', msg: '', busy: false, mode: 'entrar', mail: '', off: false, sub: [], sub2: [], inst: null, wait: {}, tm: null, st: '', pd: null, pt: null, pa: {}, po: {}, ps: {}, ra: '', img: {}, hm: {}, pw: '', lcv: '', lcl: '', lcn: '', lca: {}, lcop: {}, lcu: null, lcV: null, pr: null, nr: [], prAt: 0, hn: [], pru: {}, an: {}, anp: {}, anS: 'ok', anOn: 0, sem: {}, en: null, ew: 0, es: '', ek: '', ea: {}, eg: '', ini: trae('pcc-ini', {}), leidoC: trae('pcc-leidoc', ''), leido: trae('pcc-leido', ''), rq: {}, cue: undefined, cL: 0, cv: null }; // pr: progreso; pru: lo anotado en la vista previa; cue: el cuestionario que envió el coach; cL: ya se leyeron sus respuestas; cv: su pantalla
  let ap, au, fs, auth, db;

  // ---- Conexión ----
  async function start() {
    draw();
    try { [ap, au, fs] = await Promise.all(['app', 'auth', 'firestore'].map((x) => import(`${SDK}firebase-${x}.js`))); } catch { X.v = 'fallo'; draw(); return; }
    const app = ap.initializeApp(CFG, 'cliente'); // nombre propio: no toca la sesión de PrepCoach en el mismo navegador
    auth = au.initializeAuth(app, { persistence: [au.indexedDBLocalPersistence, au.browserLocalPersistence], popupRedirectResolver: au.browserPopupRedirectResolver }); auth.languageCode = 'es';
    try { db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) }); } catch { db = fs.getFirestore(app); }
    const emu = window.PC_FB_EMU; if (emu) { au.connectAuthEmulator(auth, emu.auth, { disableWarnings: true }); fs.connectFirestoreEmulator(db, emu.host, emu.port); } // solo en las pruebas locales
    au.onAuthStateChanged(auth, (u) => { stop(); X.user = u; if (!u) X.v = 'entrar'; else if (!u.emailVerified) X.v = 'verificar'; else { X.v = 'carga'; ficha(); } draw(); });
  }
  const stop = () => { X.sub.concat(X.sub2).forEach((f) => f()); X.sub = []; X.sub2 = []; Object.assign(X, { id: null, fic: null, pl: null, pr: null, nr: [], ok: null, regs: {}, wait: {}, an: {}, anp: {}, anOn: 0, sem: {}, rs: [], en: null, cue: undefined, cL: 0, cv: null }); clearTimeout(X.tm); clearTimeout(X.ta); };
  const mail = () => String((X.user && X.user.email) || '').toLowerCase();
  // Su ficha: la busca por su correo. Si el coach quita el acceso, deja de aparecer y se cierra todo.
  function ficha() {
    const q = fs.query(fs.collection(db, 'clientes'), fs.where('correo', '==', mail()), fs.where('activo', '==', true));
    X.sub.push(fs.onSnapshot(q, { includeMetadataChanges: true }, (s) => {
      const L = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => ((b.at && b.at.seconds) || 0) - ((a.at && a.at.seconds) || 0)), f = L[0];
      if (!f) { if (s.metadata.fromCache && navigator.onLine) return; X.sub2.forEach((g) => g()); X.sub2 = []; X.id = null; X.pl = null; X.v = s.metadata.fromCache ? 'sinred' : 'noacceso'; draw(); return; }
      X.fic = f; if (X.id === f.id) return;
      X.sub2.forEach((g) => g()); X.sub2 = []; X.id = f.id; X.ok = false; X.regs = {}; X.pl = null; X.pr = null; X.nr = []; X.an = {}; X.anp = {}; X.anOn = 0; X.sem = {}; X.rs = []; X.en = null; X.cue = undefined; X.cL = 0; X.cv = null; acuerdo();
    }, (e) => { X.v = e.code === 'permission-denied' ? 'noacceso' : 'fallo'; draw(); }));
  }
  const ref = (...p) => fs.doc(db, 'clientes', X.id, ...p);
  function acuerdo() {
    X.sub2.push(fs.onSnapshot(ref('acuerdo', ACUERDO), { includeMetadataChanges: true }, (s) => {
      if (!s.exists()) { if (s.metadata.fromCache && navigator.onLine) return; X.ok = false; X.v = 'aceptar'; draw(); return; }
      if (s.metadata.hasPendingWrites || X.ok) return; // el plan se puede leer cuando la aceptación ya está en el servidor
      X.ok = true; datos();
    }, cut));
  }
  const cut = (e) => { console.warn(e.code || e); if (e.code === 'permission-denied') { X.v = 'noacceso'; draw(); } };
  function datos() {
    // Con los cambios de metadatos: si ya sabía que no hay plan, la confirmación del servidor no trae datos nuevos y sin esto no avisaría.
    let vto = null; X.sub2.push(fs.onSnapshot(ref('plan', 'main'), { includeMetadataChanges: true }, async (s) => {
      if (!s.exists()) { if (s.metadata.fromCache && navigator.onLine) return; if (vto !== 0) { vto = 0; X.v = 'sinplan'; draw(); } return; }
      const t = s.data().at ? s.data().at.toMillis() : -1; if (vto === t) return; vto = t;
      try { X.pl = JSON.parse(await decode(s.data())); if (X.v === 'carga' || X.v === 'aceptar' || X.v === 'sinplan') X.v = 'app'; } catch (e) { console.warn(e); X.v = 'fallo'; }
      soft(); fotos();
    }, cut));
    X.sub2.push(fs.onSnapshot(ref('plan', 'cue'), { includeMetadataChanges: true }, (s) => { if (!s.exists() && s.metadata.fromCache && navigator.onLine) return; try { X.cue = s.exists() ? JSON.parse(s.data().s) : null; } catch { X.cue = null; } anOye(); soft(); }, (e) => { console.warn(e.code || e); X.cue = null; soft(); })); // el cuestionario inicial
    X.sub2.push(fs.onSnapshot(ref('plan', 'prog'), async (s) => { // Mi progreso: el coach lo pone al día solo
      try { X.pr = s.exists() ? JSON.parse(await decode(s.data())) : null; X.prAt = s.exists() && s.data().at ? s.data().at.toMillis() : 0; } catch (e) { console.warn(e); X.pr = null; }
      if (X.tab === 'prog') soft();
    }, (e) => console.warn(e.code || e)));
    X.sub2.push(fs.onSnapshot(ref('plan', 'uso'), (s) => { X.nr = s.exists() ? arr(s.data().nr) : []; soft(); }, (e) => console.warn(e.code || e))); // lo que el coach no usa con esta persona
    [['sem', (o) => { X.sem = o || {}; anOye(); }], ['res', (o) => { X.rs = (o || {}).C; }], ['ent', (o) => { X.en = o; }]].forEach(([k, f]) => X.sub2.push(fs.onSnapshot(ref('plan', k), async (s) => { // mensajes del coach y lo de Mi entrenamiento: también llegan solos
      try { f(s.exists() ? JSON.parse(await decode(s.data())) : null); } catch (e) { console.warn(e); } if (k === 'sem' || k === 'res' || X.tab === 'entr' || X.tab === 'inicio') soft();
    }, (e) => console.warn(e.code || e))));
    const q = fs.query(fs.collection(db, 'clientes', X.id, 'registro'), fs.where(fs.documentId(), '>=', add(today(), -120)));
    X.sub2.push(fs.onSnapshot(q, { includeMetadataChanges: true }, (s) => { const r = {}; s.forEach((d) => { r[d.id] = d.data(); }); X.regs = r; X.st = s.metadata.hasPendingWrites ? 'pend' : 'ok'; soft(); }, cut));
    fs.setDoc(ref('visto', 'v1'), { at: fs.serverTimestamp() }).catch(() => {});
  }
  // Fotos de las comidas: cada una se baja una sola vez y queda en el teléfono (sirve sin internet). Su clave cambia si cambia la foto.
  async function fotos() {
    const id = X.id, M = X.pl && X.pl.menu; if (!M) return; const K = [...new Set(arr(M.dias).flatMap((d) => arr(d.c).flatMap((c) => c.o.map((o) => o.im))).filter(Boolean))].filter((k) => !X.img[k]);
    for (const k of K) { const r = ref('plan', `img-${k}`); try { let d = await fs.getDocFromCache(r).catch(() => null); if (!d || !d.exists()) d = await fs.getDoc(r); if (X.id !== id) return; const s = d.exists() && d.data().s; if (/^data:image\/jpeg;base64,/.test(s)) { X.img[k] = s; if (X.tab === 'plan') soft(); } } catch { if (X.id !== id) return; } }
  }
  async function decode(d) {
    if (d.enc !== 'gz') return d.s;
    return new Response(new Blob([d.z.toUint8Array()]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }

  // ---- Su día ----
  const reg = (d) => (isO(X.regs[d]) ? X.regs[d] : {}), val = (d, k) => (X.wait[d] && k in X.wait[d] ? X.wait[d][k] : reg(d)[k]);
  const ani = (d, k) => { const w = X.wait[d] && X.wait[d].anillos; return Number((w && k in w ? w[k] : (reg(d).anillos || {})[k]) || 0); };
  function diaI(d) { // la posición de su tipo de día: lo que anotó si entrenó, el calendario publicado o la semana habitual
    const p = X.pl, D = arr(p.dts), e = val(d, 'entreno'); if (!D.length) return -1;
    if (e === 'si' && D[p.tr]) return p.tr; if (e === 'no' && D[p.re]) return p.re;
    const n = Math.round((pd(d) - pd(p.d0)) / 864e5), c = n >= 0 ? String(p.cal || '')[n] : undefined, q = c === undefined || c === '-' ? arr(p.sem)[dow(d)] : +c;
    return D[q] ? q : 0;
  }
  const dia = (d) => arr(X.pl.dts)[diaI(d)] || null;
  const RC = { por: '--c2', com: '--c2', agua: '--c4', sup: '--c3', pasos: '--c5' };
  // ---- Reportes: los días que eligió el coach en cada etapa, «Terminar día» y su recordatorio ----
  const REP = () => (X.pl && X.pl.rep) || {}, rEt = (d) => arr(REP().et).find((e) => d >= e.a && d <= e.b) || null, esRep = (d) => { const e = rEt(d); return !!e && e.d.includes(dow(d)); };
  const proxRep = () => { for (let i = 0, d = today(); i < 130; i++, d = add(d, 1)) if (esRep(d) && !(i === 0 && val(d, 'fin'))) return d; return null; };
  function falta(d) { // lo que le falta anotar ese día (los perímetros y la nota son opcionales)
    const F = [], v = (k) => val(d, k), co = noR('ham') ? [] : arr((dia(d) || {}).co), h = co.filter((_, i) => !ham(d, i + 1)).length, e = noR('esc') ? [] : ESC.filter(([k]) => v(k) == null);
    if (!noR('peso') && esRep(d) && v('peso') == null) F.push(['peso', 'Peso']); if (!noR('pasos') && v('pasos') == null) F.push(['pasos', 'Pasos']); if (!v('entreno')) F.push(['entreno', '¿Entrenaste?']);
    if (e.length) F.push(['esc', e.length === 1 ? e[0][1] : `${e.length} escalas`]); if (h) F.push(['ham', `Hambre: ${plu(h, 'comida', 'comidas')}`]); return F;
  }
  const avisa = (d) => REP().wa && (REP().av === 'dia' || (REP().av === 'rep' && esRep(d)));
  // El mensaje no lleva ningún dato de salud: solo que terminó y qué le faltó.
  const waL = (d) => { const F = falta(d); return `https://wa.me/${REP().wa}?text=${encodeURIComponent(`Hola, soy ${X.pl.nombre}. Terminé mi registro del ${larga(d)}. ${F.length ? `Me faltó: ${F.map((x) => x[1].toLowerCase().replace(/[¿?]/g, '')).join(', ')}.` : 'Está completo.'}`)}`; };
  function finC(d) {
    if (!REP().fin || d > today()) return ''; const f = val(d, 'fin'), F = falta(d), wa = avisa(d);
    if (f) return `<section class="c fin ok" id="fin"><span class="fi">${ic('check', 22)}</span><b>Terminaste tu día</b><p>${F.length ? `Te faltó: ${F.map((x) => x[1]).join(', ')}.` : 'Está completo.'} Tu coach ya lo puede ver.</p>${wa ? `<a class="bt l" target="_blank" rel="noopener" href="${esc(waL(d))}">Avisar otra vez por WhatsApp</a>` : ''}<button type="button" class="lk" data-a="reabrir">Seguir anotando</button></section>`;
    const go = (t, c) => (wa ? `<a class="bt ${c}" data-a="fin" target="_blank" rel="noopener" href="${esc(waL(d))}">${t}</a>` : `<button type="button" class="bt ${c}" data-a="fin">${t}</button>`);
    return `<section class="c fin" id="fin"><b>${F.length ? 'Te falta anotar' : 'Ya anotaste todo'}</b>${F.length ? `<div class="fc">${F.map(([k, n]) => `<button type="button" data-a="falta" data-k="${k}">${esc(n)} ${ic('chevR', 13)}</button>`).join('')}</div>` : ''}${go(F.length ? 'Terminar igual' : 'Terminar día', F.length ? 'l' : '')}${wa ? '<small>Se abrirá WhatsApp con el mensaje listo: solo toca Enviar.</small>' : ''}</section>`;
  }
  // Recordatorio: un solo evento que se repite los días de reporte hasta el fin de la etapa.
  const BY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], horaR = () => { const m = /^(\d{1,2})[:.h]?(\d{2})?/.exec(REP().h || ''); return m && +m[1] < 24 ? pad(+m[1]) + pad(Math.min(59, +(m[2] || 0))) : '2100'; };
  function evento() {
    const e = rEt(today()) || arr(REP().et)[0]; if (!e) return null; let d = e.a > today() ? e.a : today(); while (d <= e.b && !e.d.includes(dow(d))) d = add(d, 1); if (d > e.b) return null;
    const f = (x) => x.replace(/-/g, ''), h = horaR(), h2 = (() => { const t = +h.slice(0, 2) * 60 + +h.slice(2) + 15; return t < 1440 ? pad((t / 60) | 0) + pad(t % 60) : '2359'; })(), tz = Intl.DateTimeFormat().resolvedOptions().timeZone, u = location.origin + location.pathname, r = `FREQ=WEEKLY;BYDAY=${e.d.map((x) => BY[x]).join(',')};UNTIL=`, t = 'Enviar mi reporte', x = 'Anota tu día en la app y toca «Terminar día».';
    return { e, d, g: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(t)}&dates=${f(d)}T${h}00/${f(d)}T${h2}00&ctz=${encodeURIComponent(tz)}&recur=${encodeURIComponent(`RRULE:${r}${f(add(e.b, 1))}T115959Z`)}&details=${encodeURIComponent(`${x}\n${u}`)}`,
      ics: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PrepCoach//ES', 'BEGIN:VEVENT', `UID:pcc-${f(e.a)}-${X.id || 'v'}`, `DTSTAMP:${f(today())}T000000Z`, `DTSTART:${f(d)}T${h}00`, `DTEND:${f(d)}T${h2}00`, `RRULE:${r}${f(e.b)}T235959`, `SUMMARY:${t}`, `DESCRIPTION:${x}\\n${u}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') };
  }
  const repTx = (L) => { const n = L.map((x) => DIAS[x].toLowerCase() + (x > 4 ? 's' : '')); return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : n[0]; };
  function repS() {
    const ev = evento(); if (!ev) return `${head('Mis reportes')}<div class="c so">${ic('cal', 26)}<b>Sin días de reporte</b><span>Tu coach aún no los elige.</span></div>`;
    const m0 = X.rm || today().slice(0, 7), [y, m] = m0.split('-').map(Number), n = new Date(y, m, 0).getDate(), of = dow(`${m0}-01`), D = Array.from({ length: n }, (_, i) => `${m0}-${pad(i + 1)}`), w = proxRep(), hay = (x) => !!((X.pr && X.pr.d[x]) || (X.regs[x] && Object.keys(X.regs[x]).length)), ini = Object.keys(X.regs).concat(Object.keys((X.pr && X.pr.d) || {})).sort()[0] || '9', ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const bG = `<a data-a="agc" class="bt ${ios || REP().gc ? 'l' : ''}" target="_blank" rel="noopener" href="${esc(ev.g)}">Agregar a Google Calendar</a>`, bA = `<button type="button" class="bt ${ios && !REP().gc ? '' : 'l'}" data-a="ics">${ios ? 'Agregar al calendario del iPhone' : 'Agregar a otro calendario'}</button>`;
    return `${head('Mis reportes', `Te toca los ${repTx(ev.e.d)}, hasta el ${pd(ev.e.b).getDate()} de ${MES[pd(ev.e.b).getMonth()]}.`)}
      ${w ? `<div class="c cita"><span class="day"><b>${pd(w).getDate()}</b>${MES[pd(w).getMonth()].slice(0, 3)}</span><span><small>Tu próximo reporte</small><b>${w === today() ? 'Hoy' : w === add(today(), 1) ? 'Mañana' : DIAS[dow(w)]}, ${horaR().replace(/(..)(..)/, '$1:$2')}</b><span>Anota tu día y toca «Terminar día»</span></span></div>` : ''}
      <section class="c"><div class="cmh"><button type="button" data-a="rmes" data-k="-1" aria-label="Mes anterior">${ic('chevL')}</button><b>${MES[m - 1][0].toUpperCase() + MES[m - 1].slice(1)} ${y}</b><button type="button" data-a="rmes" data-k="1" aria-label="Mes siguiente">${ic('chevR')}</button></div>
        <div class="cm" role="group" aria-label="Días de reporte">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<small>${x}</small>`).join('')}${'<i></i>'.repeat(of)}${D.map((d) => { const r = esRep(d), f = !!val(d, 'fin') || (r && d < today() && hay(d)); return `<span class="${r ? (f ? 'k1' : d < today() ? (d > ini ? 'k3' : '') : 'k2') : ''}${d === today() ? ' hy' : ''}" aria-label="${larga(d)}${r ? (f ? ', anotado' : d < today() ? ', sin anotar' : ', te toca reporte') : ''}">${r && f ? ic('check', 15) : pd(d).getDate()}</span>`; }).join('')}</div>
        <div class="ge cml"><span><i class="k1"></i>Anotado</span><span><i class="k2"></i>Te toca</span><span><i class="k3"></i>Sin anotar</span></div></section>
      <section class="c"><div class="h"><b>Que tu calendario te avise</b></div>${REP().gc ? '<p class="av">Si ya tienes el calendario que te compartió tu coach, no hace falta: te llegaría repetido.</p>' : ''}<p class="at">Se agrega una sola vez y se repite cada día de reporte a las ${horaR().replace(/(..)(..)/, '$1:$2')}.</p>${ios ? bA + bG : bG + bA}</section>`;
  }
  const noR = (k) => arr(X.nr).includes(k); // lo que el coach no usa con esta persona: no aparece en ninguna pantalla
  const anillos = (d) => { const t = dia(d); return arr(X.pl.rg).map((r) => { const g = Number(((t && t.g) || {})[r.k]) || 0; if (!(g > 0) || (r.k === 'pasos' && noR('pasos'))) return null; const v = r.k === 'pasos' ? Number(val(d, 'pasos')) || 0 : ani(d, r.k); return { ...r, g, v, pc: Math.min(100, (v / g) * 100) }; }).filter(Boolean); };
  const unid = (k, v) => (k === 'agua' ? fmt(v / 1000, v % 1000 ? (v % 100 ? 2 : 1) : 0) : fmt(v, v % 1 ? 1 : 0));
  // Su meta de pasos de ese día, en palabras: un número o un rango (px = máximo).
  const metaP = (d) => { const t = dia(d), g = Number(((t && t.g) || {}).pasos) || 0; return !g || noR('pasos') ? '' : t.px ? `${fmt(g)} a ${fmt(t.px)}` : fmt(g); };
  const cerrado = (d) => { const A = anillos(d); return A.length > 0 && A.every((x) => x.v >= x.g); };
  function racha() { let n = 0, d = cerrado(today()) ? today() : add(today(), -1); while (n < 120 && cerrado(d)) { n++; d = add(d, -1); } return n; }

  // ---- Guardar un registro: espera 0,7 s después del último cambio. Sin internet queda en cola y se envía solo. ----
  function put(d, k, v, sub) {
    const w = X.wait[d] || (X.wait[d] = {}); if (sub) { const s = sub === true ? 'anillos' : sub; w[s] = w[s] || {}; w[s][k] = v; } else w[k] = v;
    X.st = 'pend'; clearTimeout(X.tm); X.tm = setTimeout(flush, 700); estado();
  }
  async function flush() {
    clearTimeout(X.tm); if (!X.id) return; const W = X.wait; X.wait = {};
    for (const d of Object.keys(W)) {
      // El hambre, los perímetros y «Terminar día» van en envíos aparte: si las reglas de la nube aún no los aceptan, lo demás se guarda igual.
      const E = Object.entries(W[d]), cur = X.regs[d] = { ...reg(d) }, limpia = (v) => (isO(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === null ? fs.deleteField() : x])) : v === null || v === '' ? fs.deleteField() : v);
      E.forEach(([k, v]) => { if (isO(v)) { cur[k] = { ...cur[k], ...v }; Object.keys(v).forEach((x) => { if (v[x] === null) delete cur[k][x]; }); } else if (v === null || v === '') delete cur[k]; else cur[k] = v; });
      if (X.vista) { cur.nuevo = 1; X.pru[d] = cur; X.st = 'ok'; estado(); continue; } // prueba: queda en la memoria de esta ventana
      [E.filter(([k]) => !['ham', 'per', 'fin'].includes(k)), E.filter(([k]) => k === 'ham' || k === 'per'), E.filter(([k]) => k === 'fin')].forEach((L) => { if (L.length) fs.setDoc(ref('registro', d), { at: fs.serverTimestamp(), ...Object.fromEntries(L.map(([k, v]) => [k, limpia(v)])) }, { merge: true }).catch((e) => { console.warn(e.code || e); X.st = 'mal'; estado(); }); });
    }
  }
  const LIM = { peso: [20, 350], pasos: [0, 200000] };

  // ---- Tamaño: si el navegador del teléfono está en «Sitio para computador» (o muy alejado), ignora el ancho que pide la página y la
  // dibuja a unos 980 px, así que todo se ve diminuto. Aquí se agranda lo justo para que mida lo mismo que siempre. ----
  let Z = 1;
  function ancho() {
    const a = Math.min(screen.width, screen.height), h = /^landscape/.test((screen.orientation && screen.orientation.type) || '') || innerWidth > innerHeight, r = document.documentElement.clientWidth / (h ? Math.max(screen.width, screen.height) : a);
    Z = navigator.maxTouchPoints > 0 && a > 0 && a <= 600 && r >= 1.5 && location.hash !== '#vista' ? r : 1;
    document.body.style.zoom = Z === 1 ? '' : Z; document.documentElement.style.setProperty('--z', Z);
  }
  ancho();

  // ---- Versión nueva: compara lo que está corriendo con lo publicado (sin número de versión que recordar) y avisa; la persona decide cuándo. ----
  const reglas = (s) => [...s.cssRules].map((r) => r.cssText).join('');
  async function revisa() {
    if (X.nv || X.vista || document.hidden || !navigator.onLine || Date.now() - (X.nvAt || 0) < 6e5) return; X.nvAt = Date.now();
    try {
      const [j, c] = await Promise.all(['app.js', 'app.css'].map((u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : Promise.reject(r.status)))));
      let n = /function pcc\(/.test(j) && !j.includes(pcc.toString());
      if (!n) try { const h = [...document.styleSheets].find((s) => /\/app\.css/.test(s.href || '')), k = new CSSStyleSheet(); k.replaceSync(c); n = !!h && k.cssRules.length > 0 && reglas(h) !== reglas(k); } catch { /* navegador antiguo: basta el código */ }
      if (n) { X.nv = true; aviNueva(); }
    } catch { /* sin internet: se revisa después */ }
  }
  function aviNueva() { // va aparte de draw(), para no interrumpir a quien está escribiendo
    const m = $('#app > main'); if (!X.nv || !m || $('#nv')) return;
    m.insertAdjacentHTML('beforebegin', '<div class="nv" id="nv" role="status"><span>Hay una versión nueva</span><button type="button" data-a="nueva">Actualizar</button></div>');
  }

  // ---- Pantallas ----
  // Arriba va el título de cada pantalla («Hola, …», «Mi plan»…): head() lo deja en X.ti y devuelve solo la bajada.
  const top = (t = '<b>PrepCoach</b>', r = '') => `<header class="top">${t}${r}</header>`;
  const solo = (b) => `${top()}<main class="body en">${b}</main>`;
  const bt = (a, t, c = '', x = '') => `<button type="button" class="bt ${c}" data-a="${a}" ${x} ${X.busy ? 'disabled' : ''}>${t}</button>`;
  const aviso = () => (X.err ? `<p class="av mal" role="alert">${esc(X.err)}</p>` : X.msg ? `<p class="av" role="status">${esc(X.msg)}</p>` : '');
  const V = {
    carga: (t = 'Cargando tu plan…') => `<main class="mid"><span class="spin"></span><p>${t}</p></main>`,
    fallo: () => solo(`<h1>No se pudo conectar</h1><p class="wel">Revisa tu internet y vuelve a intentar.</p>${bt('recargar', 'Reintentar')}`),
    sinred: () => solo(`<h1>Sin internet</h1><p class="wel">La primera vez necesitas conexión para traer tu plan.</p>${bt('recargar', 'Reintentar')}`),
    entrar: () => { const n = X.mode === 'crear', o = X.mode === 'olvido'; return solo(`<div class="mk">${ic('phone', 26)}</div><h1>${n ? 'Crea tu clave' : o ? 'Recupera tu clave' : 'Tu plan, en tu teléfono'}</h1>
      <p class="wel">${o ? 'Te enviaremos un correo para crear una nueva.' : 'Usa el mismo correo que le diste a tu coach.'}</p>
      ${o || n ? '' : `${bt('google', '<b class="g">G</b> Continuar con Google', 'l')}<div class="or">o</div>`}
      <form data-f="clave" novalidate><label>Correo<input name="mail" type="email" autocomplete="email" inputmode="email" value="${esc(X.mail)}" required></label>
      ${o ? '' : `<label>Clave<input name="pass" type="password" autocomplete="${n ? 'new-password' : 'current-password'}" minlength="8" required></label>${n ? '<small>Al menos 8 caracteres.</small>' : ''}`}
      ${aviso()}<button class="bt" ${X.busy ? 'disabled' : ''}>${X.busy ? 'Un momento…' : n ? 'Crear mi clave' : o ? 'Enviar correo' : 'Entrar'}</button></form>
      <p class="sm">${n || o ? '<button type="button" class="lk" data-a="modo" data-k="entrar">Volver</button>' : '<button type="button" class="lk" data-a="modo" data-k="crear">Es mi primera vez</button> · <button type="button" class="lk" data-a="modo" data-k="olvido">Olvidé mi clave</button>'}</p>`); },
    verificar: () => solo(`<h1>Confirma tu correo</h1><p class="wel">Enviamos un enlace a <b>${esc(mail())}</b>. Ábrelo y vuelve aquí. Si no lo ves, revisa el correo no deseado.</p>${aviso()}${bt('yaverifique', 'Ya lo confirmé')}${bt('reenviar', 'Enviar de nuevo', 'l')}<p class="sm"><button type="button" class="lk" data-a="salir">Usar otro correo</button></p>`),
    noacceso: () => solo(`<h1>Aún no tienes acceso</h1><p class="wel">Entraste como <b>${esc(mail())}</b>. Avísale a tu coach para que active tu app con este correo, o entra con el correo que le diste.</p>${bt('recargar', 'Volver a intentar')}${bt('salir', 'Usar otro correo', 'l')}`),
    sinplan: () => (X.cue && X.cue.on) ? cueV() : X.cue === undefined ? V.carga() : solo(`<h1>Tu plan viene en camino</h1><p class="wel">Aparecerá aquí en cuanto tu coach lo publique.</p>`),
    aceptar: () => solo(`<h1>Antes de empezar${X.fic && X.fic.nombre ? `, ${esc(X.fic.nombre)}` : ''}</h1><p class="wel">Vas a anotar datos de salud. Esto es lo que haremos con ellos:</p>
      <ul class="ul">${['Tu coach verá tu peso y lo demás que anotes.', 'Se usan solo para llevar tu plan.', 'Ninguna otra persona de la app los ve.', 'Puedes pedir una copia o que se borren cuando quieras.'].map((x) => `<li>${ic('check', 15)}<span>${x}</span></li>`).join('')}</ul>
      <label class="ck"><input type="checkbox" id="ok"> Leí y acepto el uso de mis datos</label>${aviso()}${bt('aceptar', 'Aceptar y continuar')}<details class="pv"><summary>Leer la política de privacidad</summary>${PRIV}</details><p class="sm"><button type="button" class="lk" data-a="salir">Salir</button></p>`),
    app: () => { if (X.cv != null && X.cue) return cueV(); const p = X.pl, T = [{ k: 'inicio', n: 'Inicio', ic: 'home' }].concat(arr(p.tabs)), cur = T.some((t) => t.k === X.tab) ? X.tab : X.tab === 'reg' ? 'reg' : 'inicio';
      const b = (S[X.tab] || (() => pronto(X.tab)))();
      return `${top(`<h1>${X.ti}</h1>`, X.tab === 'ajustes' ? '' : '<button type="button" class="lk" data-a="ir" data-k="ajustes">Ajustes</button>')}<main class="body" id="body">${b}</main>
      <nav class="nav" aria-label="Secciones">${T.map((t) => `<button type="button" data-a="ir" data-k="${esc(t.k)}" ${t.k === cur && X.tab !== 'ajustes' ? 'class="on" aria-current="page"' : ''}>${ic(t.ic)}<small>${esc(t.n)}</small></button>`).join('')}</nav>`; },
  };
  const PRIV = `<p><b>Qué guardamos.</b> Tu correo, el plan que publica tu coach y lo que anotas aquí: peso, pasos, medidas, sensaciones, hambre, avance del día, tu cuestionario inicial (hábitos, alimentación, alergias, sueño y actividad física), qué comidas hiciste, tu revisión de la semana, tus entrenamientos y notas.</p><p><b>Para qué.</b> Solo para que tu coach arme y ajuste tu plan. No se vende ni se usa para publicidad.</p><p><b>Quién lo ve.</b> Tú y tu coach. Se guarda en los servidores de Google (Firebase), con acceso protegido por tu cuenta.</p><p><b>Tus derechos.</b> Puedes pedirle a tu coach una copia, que lo corrija o que lo borre, y dejar de usar la app cuando quieras.</p><p><b>Importante.</b> Esta app no reemplaza la atención médica. Si te sientes mal, consulta a un profesional de la salud.</p>`;
  const head = (t, s = '') => { X.ti = t; return s ? `<p class="wel">${s}</p>` : ''; };
  const lbl = (d) => (d === today() ? 'Hoy' : d === add(today(), -1) ? 'Ayer' : DIAS[dow(d)]), larga = (d) => `${DIAS[dow(d)].toLowerCase()} ${pd(d).getDate()} de ${MES[pd(d).getMonth()]}`;
  const citaC = (c) => { const d = pd(c.f); return `<div class="c cita"><span class="day"><b>${d.getDate()}</b>${MES[d.getMonth()].slice(0, 3)}</span><span><small>${c.f === today() ? 'Hoy' : c.t0 || ''}</small><b>${DIAS[dow(c.f)]}${c.h ? `, ${esc(c.h)}` : ''}</b><span>${[c.m ? `${fmt(c.m)} min` : '', esc(c.t || '')].filter(Boolean).join(' · ')}</span></span></div>`; };
  const rings = (A) => { const w = A.length > 2 ? 11 : 13; return `<svg class="rings" viewBox="0 0 128 128" role="img" aria-label="${esc(A.map((x) => `${x.n}: ${Math.round(x.pc)} %`).join(', '))}">${A.map((x, i) => { const r = 58 - i * (w + 4), c = 2 * Math.PI * r, col = `var(${RC[x.k] || '--c4'})`; return `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${col}" stroke-opacity=".2" stroke-width="${w}"/>${x.pc > 0 ? `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(c * x.pc / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 64 64)"/>` : ''}`; }).join('')}</svg>`; };
  // Escalas y hambre: los mismos nombres, orden y definiciones de «Registro diario» e «Instrucciones y escalas» de PrepCoach.
  const ESC = [['adh', 'Adherencia', '0 no seguí nada · 3 me salí en una comida · 5 plan completo'], ['sueno', 'Sueño', '0 pésima noche · 5 dormí bien y desperté descansado'], ['estres', 'Estrés', '0 tranquilo · 5 muy estresado'], ['saciedad', 'Saciedad', '0 hambre todo el día · 5 muy saciado'], ['energia', 'Energía entreno', '0 sin energía · 5 muy bien']];
  const HAM = { 7: ['Satisfecho hasta el punto de la incomodidad, posiblemente con náuseas.', 0], 6: ['Incómodamente satisfecho, necesitarías entre 1 y 2 horas para digerir si tuvieras que entrenar.', 28], 5: ['Satisfecho, pero no incómodamente.', 131], 4: ['Satisfecho, pero podría comer un poco más.', 118], 3: ['Hambriento, pero no hasta el punto de sentirme incómodo.', 78], 2: ['Hambre incómoda, distraído, irritable.', 24], 1: ['Hambre extrema, poca energía, muy centrado en la comida, débil.', 0] };
  const ham = (d, h) => { const w = X.wait[d] && X.wait[d].ham; const v = w && `h${h}` in w ? w[`h${h}`] : (reg(d).ham || {})[`h${h}`]; return HAM[v] ? v : null; };
  const hamN = (v) => `<i class="hn" ${v ? `style="background:hsl(${HAM[v][1]} 70% 52%)"` : ''}>${v || '–'}</i>`;
  const hamB = (d, h, n, t) => { const v = ham(d, h); return `<button type="button" class="hb" data-a="ham" data-k="${h}" data-d="${d}" aria-label="${esc(`${n}: ${v ? `${v}, ${HAM[v][0]}` : 'sin anotar'}`)}">${hamN(v)}<span><b>${esc(n)}</b><small>${v ? HAM[v][0] : esc(t ? `${t} · sin anotar` : 'Sin anotar')}</small></span><span class="cv">${ic('chevR', 15)}</span></button>`; };
  function hojaH(d, h) {
    const c = arr((dia(d) || {}).co)[h - 1], v = ham(d, h), w = document.createElement('dialog'); if (!c) return; w.className = 'hj';
    w.innerHTML = `<div class="hh"><b>${esc(c[1])}: ¿cómo quedaste?</b><button type="button" data-x aria-label="Cerrar">${ic('x', 18)}</button></div><div class="hl">${[7, 6, 5, 4, 3, 2, 1].map((n) => `<button type="button" class="hb" data-v="${n}" aria-pressed="${v === n}">${hamN(n)}<span>${HAM[n][0]}</span>${v === n ? ic('check', 17) : ''}</button>`).join('')}${v ? '<button type="button" class="bt l" data-v="0">Borrar</button>' : ''}</div>`;
    w.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b && b.dataset.v) { put(d, `h${h}`, +b.dataset.v || null, 'ham'); draw(); } if (b || ev.target === w) w.close(); });
    w.addEventListener('close', () => { w.remove(); const n = R.querySelector(`[data-a="ham"][data-k="${h}"]`); if (n) n.focus({ preventScroll: true }); }); document.body.append(w); w.showModal();
  }
  // Perímetros: los mismos sitios y nombres del Registro diario de PrepCoach (y sus instrucciones de medición). No se miden todos los días.
  const PER = [['pecho', '1. Pecho', 'Toma aire y aprieta pecho y dorsales. Cinta sobre los pezones.'], ['brazo', '2/3. Brazos', 'Flexiona el bíceps: el punto más grueso. Siempre el mismo lado.'], ['sobre', '4. 3 dedos sobre ombligo', 'Aprieta el estómago como si fueras a recibir un golpe.'], ['ombligo', '5. Ombligo', 'Con el estómago apretado.'], ['bajo', '6. 3 dedos bajo ombligo', 'Con el estómago apretado.'], ['cadera', '7. Cadera', 'El punto más ancho, con los pies juntos.'], ['muslo', '8/9. Muslos', 'De pie y apretados: el punto más grueso. Siempre el mismo lado.']];
  const per = (d, k) => { const w = X.wait[d] && X.wait[d].per, v = w && k in w ? w[k] : (reg(d).per || {})[k]; return typeof v === 'number' ? v : null; }, perD = (d) => PER.some(([k]) => per(d, k) != null);
  const perU = (d, k) => { const x = Object.keys(X.regs).filter((q) => q < d && per(q, k) != null).sort().pop(); return x ? [x, per(x, k)] : null; }, cort = (d) => `${pd(d).getDate()} ${MES[pd(d).getMonth()].slice(0, 3)}`;
  const perFig = () => { const M = [[1, 60, 25, 44, 1], [2, 72, -39, 72, -1, 26], [3, 72, 39, 61, 1, 26], [4, 88, 22, 78, 1], [5, 94, 22, 95, 1], [6, 100, 24, 112, 1], [7, 113, 26, 129, 1], [8, 134, -27, 134, -1, 4], [9, 134, 27, 146, 1, 4]];
    const h = (t) => `<path d="M0 6c-7 0-11 5-11 13 0 6 2 11 5 14l-1 7c-7 4-17 5-22 9-5 4-6 11-7 19l-3 21-6 30c-1 6-3 10-3 15 0 3 3 5 5 3 3-3 5-9 6-14l8-29 5-20 2 16c0 7-3 13-4 20-3 14-2 30 1 45 1 8 1 14 0 21-2 13 0 26 3 38l2 13-4 7c-1 3 2 4 5 4h9c2 0 3-2 3-4l-1-19c1-13 4-24 3-37 0-7 0-13 1-20l4-39 0 0Z"${t ? ' transform="scale(-1 1)"' : ''}/>`; return `<svg class="pf" viewBox="-78 2 156 160" role="img" aria-label="Dónde va la cinta en cada medida, del 1 al 9"><g class="s">${h(0)}${h(1)}</g>${M.map(([n, y, x, q, s, x0]) => `<path class="l" d="M${x0 ? s * x0 : -x} ${y}H${x}"/><path class="g" d="M${x} ${y}L${s * 60} ${q}"/><circle cx="${s * 67}" cy="${q}" r="7.500"/><text x="${s * 67}" y="${q + 3.6}">${n}</text>`).join('')}</svg>`; };
  function perC(d) {
    if (!X.pl.per || noR('per')) return '';
    const on = perD(d) || X.mo === d, u = Object.keys(X.regs).filter((q) => q < d && perD(q)).sort().pop();
    return `<div class="c"><div class="h"><b>Perímetros</b></div>${on ? `<p class="at">Mídete en ayunas y siempre a la misma hora. Anota solo las medidas que te tomes.</p>${perFig()}${PER.map(([k, n, s]) => { const v = per(d, k), a = perU(d, k); return `<label class="fl"><span><b>${n}</b>${s ? `<small>${s}</small>` : ''}${a ? `<small class="ua">${cort(a[0])}: ${fmt(a[1], a[1] % 1 ? 1 : 0)} cm</small>` : ''}</span><span class="in"><input data-r="per" data-k="${k}" inputmode="decimal" autocomplete="off" value="${v == null ? '' : String(v).replace('.', ',')}" placeholder="—" aria-label="${n}, en centímetros"><i>cm</i></span></label>`; }).join('')}<p class="no">Practica cada medición hasta que te dé el mismo número tres veces seguidas.</p>` : `<p class="at">${u ? `La última vez: ${larga(u)}.` : 'Solo el día que te midas.'}</p><button type="button" class="bt l" data-a="medir">Anotar mis medidas</button>`}</div>`;
  }
  // ---- Mi plan ----
  // Lo marcado (1: la comió · 2: comió otra cosa) queda en este teléfono los últimos 7 días y llega al coach (anota/com-<fecha>); el avance va también al anillo del día.
  const hechas = () => { const H = X.vista ? { ...X.hm } : trae('pcc-hecho', {}) || {}; [X.an, X.anp].forEach((Q, i) => Object.keys(Q).forEach((id) => { if (/^com-/.test(id)) H[id.slice(4)] = { ...(i ? Q[id] : Q[id].o) }; })); return H; };
  function marca(d, k, v) { const H = hechas(), h = { ...(H[d] || {}) }; if (v) h[k] = v; else delete h[k]; H[d] = h; Object.keys(H).forEach((x) => { if (x < add(today(), -7)) delete H[x]; }); if (X.vista) X.hm = H; else guarda('pcc-hecho', H); if (R4()) anota(`com-${d}`, h); }
  const hecha = (d, i) => !!(hechas()[d] || {})[i];
  const min = (h) => { const m = /(\d{1,2})(?:[:.h](\d{2}))?/.exec(h || ''); if (!m) return null; let x = +m[1]; if (/p\.?\s*m/i.test(h) && x < 12) x += 12; return x * 60 + +(m[2] || 0); };
  function sigue(d, C) { if (d !== today()) return ''; const n = new Date(), t = n.getHours() * 60 + n.getMinutes() - 60, L = C.filter((c) => !hecha(d, c.i)); const c = L.find((x) => { const m = min(x.h); return m != null && m >= t; }) || (L.every((x) => min(x.h) == null) ? L[0] : null); return c ? c.i : ''; }
  const grC = (g) => { const x = (X.pl.menu.gr || {})[g[0]]; if (!x) return ''; const t = `${g[1] ? `${esc(g[1])} ` : ''}${esc(g[0])}`, st = `style="background:${esc(x.b)};color:${esc(x.c)}"`; return arr(x.l).length ? `<button type="button" class="gc" data-a="grupo" data-k="${esc(g[0])}" data-n="${esc(g[1])}" ${st} aria-label="${t}: ver por qué cambiarlo">${t} ${ic('swap', 12)}</button>` : `<span class="gc" ${st}>${t}</span>`; };
  // Lo que va entre paréntesis y el número con su palabra no se separan: «(260 g)», «400 g».
  const junta = (q) => esc(String(q || '').replace(/\([^()]{1,18}\)/g, (x) => x.replace(/ /g, '\u00a0')).replace(/([\d½¼¾⅓⅔⅛⅜⅝⅞]) (?=[^\s(])/g, '$1\u00a0'));
  const fila = (f, c = '') => `<div class="fd ${c}"><span>${esc(f.n)}${f.g ? `<br>${grC(f.g)}` : ''}</span><b>${junta(f.q)}${f.q2 ? `<small>${junta(f.q2)}</small>` : ''}</b></div>`;
  // Un alimento con reemplazos: se ve el del plan (o el que ella eligió) y un botón que abre los demás. La elección vale para ese día y no se guarda ni se envía: es solo para guiarse.
  function reemp(k, f) {
    const L = [f, ...f.o], sel = L[X.ps[k]] ? X.ps[k] : 0, op = X.ra === k, n = f.o.length;
    return `<div class="rz">${sel ? `<small>En vez de ${esc(f.n)}</small>` : ''}${fila(L[sel])}<button type="button" class="rb" data-a="reemp" data-k="${esc(k)}" aria-expanded="${op}">${ic('swap', 16)}<span>${op ? 'Cámbialo por' : sel ? 'Cambiar o volver al del plan' : `Puedes cambiarlo · ${n} ${n > 1 ? 'reemplazos' : 'reemplazo'}`}</span><i class="cv">${ic('chevR', 15)}</i></button>${op ? `<div class="ro">${L.map((x, q) => (q === sel ? '' : `<button type="button" data-a="reel" data-k="${esc(k)}" data-n="${q}">${q ? '' : '<small>El de tu plan</small>'}${fila({ ...x, g: null })}</button>`)).join('')}</div>` : ''}</div>`;
  }
  function opcion(c, o, d) {
    const im = o.im && X.img[o.im];
    return `${im ? `<img class="fo" src="${esc(im)}" alt="${esc(o.t || c.n)}">` : ''}${o.t || o.act ? `<div class="on">${o.t ? `<b>${esc(o.t)}</b>` : ''}${o.act && c.o.length > 1 ? '<small>Lo que ya comes, ajustado a tu plan</small>' : ''}</div>` : ''}
      ${o.st ? `<p class="at">Arma tu comida: sigue los pasos.</p>${o.st.map((s, n) => { const k = `${c.i}|${n}`, sel = X.ps[k]; return `<div class="pa"><div class="ph"><i>${n + 1}</i><b>${esc(s.n)}</b><small>${s.a.length > 1 ? `elige 1 de ${s.a.length}` : s.a[0].length > 1 ? 'todo junto' : ''}</small></div><div ${s.a.length > 1 ? `role="radiogroup" aria-label="${esc(s.n)}"` : ''}>${s.a.map((x, q) => (s.a.length > 1 ? `<div class="el${sel === q ? ' si' : ''}"><button type="button" class="lt" role="radio" aria-checked="${sel === q}" data-a="elige" data-k="${esc(k)}" data-n="${q}" aria-label="${esc(x.map((f) => f.n).join(' y '))}">${sel === q ? ic('check', 14) : String.fromCharCode(65 + q)}</button><span>${x.map((f) => fila(f)).join('')}</span></div>` : `<div class="el un">${x.map((f) => fila(f)).join('')}</div>`)).join('')}</div></div>`; }).join('')}`
      : arr(o.f).map((f, i) => (f.o ? reemp(`${d}|${c.i}|${c.o.indexOf(o)}|${i}`, f) : fila(f))).join('')}
      ${o.mac ? `<p class="mc">${[`${fmt(o.mac[0])} kcal`, `P ${fmt(o.mac[1])} g`, `${X.pl.menu.pg ? 'L' : 'C'} ${fmt(o.mac[2])} g`, `${X.pl.menu.pg ? 'C' : 'G'} ${fmt(o.mac[3])} g`].join(' · ')}</p>` : ''}${o.nt ? `<p class="no">${esc(o.nt)}</p>` : ''}`;
  }
  const hp = (d, id) => (noR('ham') ? 0 : arr((dia(d) || {}).co).findIndex((x) => x[0] === id) + 1); // su lugar entre las comidas del día
  function comida(c, d, sg, mia) {
    const k = c.i, si = mia && hecha(d, k), ot = si && hechas()[d][k] === 2, op = k in X.pa ? X.pa[k] : k === sg, n = Math.min(c.o.length - 1, k in X.po ? X.po[k] : c.s), o = c.o[n], res = o.t || arr(o.f).map((f) => f.n).join(', ') || arr(o.st).map((s) => s.n).join(' + ');
    return `<section class="c ml${si ? (ot ? ' ot2' : ' ok') : ''}${op ? ' ab' : ''}"><button type="button" class="mh" data-a="abre" data-k="${esc(k)}" data-n="${op ? 0 : 1}" aria-expanded="${op}"><span class="mt">${si ? ic(ot ? 'swap' : 'check', 17) : esc(c.h || '·')}</span><span class="mn"><b>${esc(c.n)}</b><small>${esc(si ? (ot ? 'Comiste otra cosa' : 'Lista') : op && c.h ? (c.o.length > 1 ? `${c.o.length} opciones: elige una` : 'Tu comida') : res)}</small></span>${k === sg && !si ? '<em>Sigue</em>' : ''}<span class="cv">${ic('chevR', 17)}</span></button>
      ${op ? `<div class="mb">${c.o.length > 1 ? `<div class="ot" role="group" aria-label="Opciones">${c.o.map((x, q) => `<button type="button" data-a="opc" data-k="${esc(k)}" data-n="${q}" aria-pressed="${q === n}">Opción ${q + 1}</button>`).join('')}</div>` : ''}${opcion(c, o, d)}${c.ind ? `<p class="no">${esc(c.ind)}</p>` : ''}
        ${mia && d <= today() ? `<button type="button" class="bt ${si ? 'l' : ''}" data-a="comi" data-k="${esc(k)}">${si ? 'Desmarcar' : `${ic('check', 17)} Ya la comí`}</button>${si || !R4() ? '' : `<button type="button" class="lk ox" data-a="otra" data-k="${esc(k)}">Comí otra cosa</button>`}${si && hp(d, k) ? `<div class="hp">${hamB(d, hp(d, k), 'Hambre después de comer', '')}</div>` : ''}` : ''}</div>` : ''}</section>`;
  }
  // Porciones (Población general): cuántas de cada grupo lleva cada tiempo de comida, y el total del día.
  function porciones(q) {
    if (!q) return '<p class="wel">Este día aún no tiene porciones.</p>'; const G = X.pl.menu.gr, uni = (n) => (n === '1' || n === '0,5' || n === '0,25' ? 'porción' : 'porciones');
    const gr = ([k, n], tot) => { const x = G[k] || {}, l = arr(x.l).length, h = `<b class="pn">${esc(n)}</b><span>${esc(x.n || k)}</span><i class="gc" style="background:${esc(x.b)};color:${esc(x.c)}">${esc(k)}</i>`; return l && !tot ? `<button type="button" class="pg" data-a="grupo" data-k="${esc(k)}" data-n="${esc(n)}" aria-label="${esc(`${n} ${uni(n)} de ${x.n}: ver alimentos`)}">${h}<span class="cv">${ic('chevR', 15)}</span></button>` : `<div class="pg">${h}<span class="cv"></span></div>`; };
    const mac = (m) => (m ? `<p class="mc">${fmt(m[0])} kcal · P ${fmt(m[1])} g · L ${fmt(m[2])} g · C ${fmt(m[3])} g</p>` : '');
    return `<p class="at">Toca un grupo para ver qué alimentos puedes elegir y cuánto es 1 porción.</p>${q.dif ? `<p class="av df">${q.dif.map((x) => (isO(x) ? `<i class="gc" style="background:${esc((G[x.g] || {}).b)};color:${esc((G[x.g] || {}).c)}">${esc(x.g)}</i>` : esc(x))).join(' ')}</p>` : ''}
      ${q.r.map((r) => `<section class="c pr"><div class="h"><b>${esc(r.n)}</b>${r.h ? `<span class="go">${esc(r.h)}</span>` : ''}</div>${r.g.map((g) => gr(g) + (r.ap && g[0] === 'AP' ? `<div class="pa2">${r.ap.map(([n, c]) => `<div class="fd"><span>${esc(n)}</span><b>${junta(c)}</b></div>`).join('')}</div>` : '')).join('')}${mac(r.mac)}</section>`).join('')}
      <section class="c pr tt"><div class="h"><b>Total del día</b></div>${q.t.map((g) => gr(g, true)).join('')}${mac(q.mac)}</section>`;
  }
  // ---- Mi progreso ---- Un resumen de lo que el coach ve en su Panel: los mismos promedios (peso: media de 7 días al último pesaje;
  // escalas, hambre y pasos: promedio de los días anotados) y la misma franja de la meta, que viene lista en la copia.
  const prom = (L) => (L.length ? L.reduce((t, v) => t + v, 0) / L.length : null), sg = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), d)}`, r1 = (v) => Math.round(v * 10) / 10, dif = (a, b) => Math.round((pd(b) - pd(a)) / 864e5), plu = (n, u, m) => `${n} ${n === 1 ? u : m}`;
  // La copia del coach (X.pr) y, encima, lo que anotó después de ella: así ve su dato al momento. Lo que el coach corrigió, manda.
  const nuevo = (r) => (X.vista ? !!r.nuevo : !r.at || !r.at.toMillis || r.at.toMillis() > X.prAt);
  function pDatos() {
    const P = X.pr, D = {}, no = (k) => arr(P.no).includes(k); Object.keys(P.d).forEach((d) => { D[d] = { ...P.d[d] }; }); X.hn = P.hn.slice();
    Object.keys(X.regs).forEach((d) => {
      const r = X.regs[d]; if (!isO(r) || d > today() || !nuevo(r)) return; const o = D[d] || (D[d] = {}), co = arr((dia(d) || {}).co);
      if (r.peso && !no('peso')) o.w = r.peso; if (r.pasos != null && !no('pasos')) { o.s = r.pasos; delete o.q; if (diaI(d) === X.pl.re && X.pl.re !== X.pl.tr) o.q = 1; }
      const e = ESC.map(([k]) => r[k] ?? null); if (e.some((v) => v != null) && !no('esc')) o.e = e; const m = PER.map(([k]) => (r.per || {})[k] ?? null); if (m.some((v) => v != null) && !no('per')) o.m = m;
      const h = Object.entries(r.ham || {}).filter(([, v]) => HAM[v]).map(([k, v]) => { const n = (co[+k.slice(1) - 1] || [])[1] || `Comida ${k.slice(1)}`; let i = X.hn.indexOf(n); if (i < 0) i = X.hn.push(n) - 1; return [i, v]; }); if (h.length && !no('ham')) o.h = h;
    });
    return D;
  }
  // Su etapa: la vigente; si no hay, la próxima o la última (como en PrepCoach).
  const pAhora = (Es) => { const h = today(), i = Es.findIndex((e) => e.a <= h && h <= e.b), n = Es.findIndex((e) => e.a > h); return i >= 0 ? i : n >= 0 ? n : Es.length - 1; };
  const pDias = (D, a, b, f) => Object.keys(D).filter((d) => d >= a && d <= b).sort().map((d) => [d, f(D[d])]).filter((x) => x[1] != null);
  const m7 = (D, d) => { const L = pDias(D, add(d, -6), d, (x) => x.w); return { v: prom(L.map((x) => x[1])), n: L.length }; };
  const enG = (g, d) => { for (let i = 1; i < g.length; i++) if (d <= g[i][0]) { const f = Math.max(0, dif(g[i - 1][0], d)) / Math.max(1, dif(g[i - 1][0], g[i][0])); return [1, 2].map((q) => g[i - 1][q] + (g[i][q] - g[i - 1][q]) * f); } return g[g.length - 1].slice(1); };
  function pEtapa(D, E) { // peso de la etapa: partida, ahora (media de 7 días al último pesaje) y cómo va frente a su franja
    const hoy = today(), fin = E.b < hoy ? E.b : hoy, st = hoy < E.a ? 'next' : hoy > E.b ? 'done' : 'now', L = pDias(D, E.a, fin, (x) => x.w), u = L.length ? L[L.length - 1][0] : null, m = u ? m7(D, u) : null, n = Math.ceil((dif(E.a, E.b) + 1) / 7), j = Math.floor(dif(E.a, fin) / 7);
    const o = { hoy, fin, st, L, u, m, n, j, ini: E.p0, now: m ? m.v : null }; if (o.now == null || o.ini == null) return o;
    o.dk = Math.round(o.now * 10) / 10 - Math.round(o.ini * 10) / 10; o.pc = (o.now / o.ini - 1) * 100;
    if (E.g && !E.l) { o.ex = enG(E.g, u); o.end = E.g[E.g.length - 1].slice(1); const [lo, hi] = o.ex, x = Math.round(o.now * 100) / 100, dn = E.k === 'loss';
      o.key = E.aj && dif(E.a, u) < 7 ? 'aj' : m.n < E.mn ? 'few' : x > hi + 0.005 ? (dn ? 'slow' : 'warn') : x < lo - 0.005 ? (dn ? 'warn' : 'slow') : 'ok'; }
    return o;
  }
  const PST = { ok: ['Vas dentro de lo esperado', ''], slow: ['Vas más lento de lo esperado', 'No es algo malo: tu coach lo revisa junto con el resto.'], warn: ['Vas más rápido de lo esperado', 'Cuéntale a tu coach cómo te has sentido.'], aj: ['Semana de ajuste', 'Los primeros días cambian el agua y el volumen de comida. Se compara desde la semana 2.'], few: ['Faltan pesajes', 'Pésate los días que te indicó tu coach para ver tu media.'] };
  const chip = (k, fin) => `<span class="es es-${k}"><i></i>${fin ? PST[k][0].replace('Vas ', 'Terminaste ') : PST[k][0]}</span>`;
  const segs = (n, j, st) => `<div class="sg" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${st === 'done' || i < j ? 'on' : i === j && st === 'now' ? 'cu' : ''}"></i>`).join('')}</div>`;

  // Gráfico del peso, dibujado al ancho real del teléfono (1 unidad = 1 px).
  const G = {};
  function gPeso(D, a, b, Es, id, o) { // o: en todo el proceso, qué eligió el coach (pl.gf)
    const vv = (k) => !o || o.v.includes(k), W = Math.min(560, innerWidth / Z) - 60, H = o ? 236 : 216, L0 = o && (vv('kcal') || vv('pasos')) ? 44 : 32, R0 = 8, T0 = o ? 30 : 22, B0 = 24, hoy = today(), L = pDias(D, a, b < hoy ? b : hoy, (x) => x.w); if (!L.length) return '';
    const M = L.map(([d]) => [d, m7(D, d)]).filter((x) => x[1].n >= Math.min(3, Math.max(...Es.map((e) => e.mn)))).map(([d, m]) => [d, m.v]), Q = o && vv('ma14') ? L.map(([d]) => [d, pDias(D, add(d, -13), d, (x) => x.w)]).filter((x) => x[1].length >= 6).map(([d, l]) => [d, prom(l.map((q) => q[1]))]) : [], g = !vv('goal') ? [] : Es.filter((e) => e.g && e.a < b).map((e) => { const q = e.g.filter((p) => p[0] <= b); return { g: q.length < e.g.length ? q.concat([[b, ...enG(e.g, b)]]) : q, l: e.l }; });
    const V = [...(vv('dots') ? L : []), ...(vv('ma7') ? M : []), ...Q].map((x) => x[1]).concat(g.flatMap((q) => q.g.flatMap((p) => p.slice(1)))), lo = Math.min(...V), hi = Math.max(...V), st = [0.5, 1, 2, 5, 10, 20].find((s) => (hi - lo) / s <= 5) || 20, y0 = Math.floor((lo - 0.1) / st) * st, y1 = Math.ceil((hi + 0.1) / st) * st, N = Math.max(1, dif(a, b));
    const x = (d) => L0 + (dif(a, d) / N) * (W - L0 - R0), y = (v) => T0 + ((y1 - v) / (y1 - y0)) * (H - T0 - B0), f = (v) => v.toFixed(1), ln = (P) => P.map(([d, v], i) => `${i ? 'L' : 'M'}${f(x(d))} ${f(y(v))}`).join('');
    const tk = []; for (let v = y0; v <= y1 + 1e-6; v += st) tk.push(v); const nx = W < 330 ? 2 : 3, xs = Array.from({ length: nx + 1 }, (_, i) => add(a, Math.round((N * i) / nx)));
    const u = M[M.length - 1], hx = x(hoy), ver = hoy > a && hoy < b; G[id] = { L, M, x, y, W, g, T0, H, B0, o, Es, D };
    const lab = u ? `${fmt(u[1], 1)} kg` : '', lx = u ? Math.min(W - R0 - 26, Math.max(L0 + 26, x(u[0]))) : 0;
    const pan = [], hoyE = b < hoy ? b : hoy, xe = (e) => [Math.max(L0, x(e.a)), Math.min(W - R0, x(add(e.b < hoyE ? e.b : hoyE, e.b < hoyE ? 1 : 0)))]; let HT = H;
    const px = Es.map((e) => x(e.a) - 2); if (o) { for (let i = 1; i < px.length; i++) px[i] = Math.max(px[i], px[i - 1] + 27); for (let i = px.length - 1, m = W - 24; i >= 0; i--, m = px[i + 1] - 27) px[i] = Math.min(px[i], m); } // nombres de las etapas, sin tocarse
    // Paneles bajo el peso, con el mismo eje de fechas: calorías del plan de cada tipo de día y pasos de cada etapa.
    const panel = (t, rows, metas, paso) => {
      const vs = rows.flatMap((r) => r.s.map((q) => q[2])).concat(metas.map((q) => q[2])); if (!vs.length) return; const PH = 118, top = HT + 6, p0 = top + 34, p1 = HT + PH - 8, mn = Math.min(...vs), mx = Math.max(...vs), z = Math.max((mx - mn) * .25, paso * .6), a0 = mn - z, a1 = mx + z, py = (v) => p1 - ((v - a0) / (a1 - a0)) * (p1 - p0);
      const sp = [paso, paso * 2, paso * 4, paso * 5, paso * 10, paso * 20].find((q) => (a1 - a0) / q <= 3) || paso * 40, ej = []; for (let v = Math.ceil(a0 / sp) * sp; v <= a1; v += sp) ej.push(v);
      const box = [], cabe = (q) => !box.some((k) => q[0] < k[1] && q[1] > k[0] && q[2] < k[3] && q[3] > k[2]);
      pan.push(`<path class="gl" d="M${L0} ${top}H${W - R0}"/><text class="gt gtt" x="${L0}" y="${top + 17}">${t}</text>${ej.map((v) => `<path class="gl" stroke-dasharray="2 4" d="M${L0} ${f(py(v))}H${W - R0}"/><text class="gt" x="${L0 - 5}" y="${f(py(v) + 4)}" text-anchor="end">${fmt(v)}</text>`).join('')}${vv('marks') ? Es.map((e) => `<path class="gd" d="M${f(x(e.a))} ${p0 - 4}V${p1}"/>`).join('') : ''}
        ${metas.map(([p, q, v]) => `<path class="gmt" d="M${f(p)} ${f(py(v))}H${f(q)}"/>`).join('')}${rows.map((r) => `<path fill="none" stroke="${esc(r.c)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" d="${r.s.map(([p, q, v], i) => `${i && p - r.s[i - 1][1] < 2 ? 'L' : 'M'}${f(p)} ${f(py(v))}H${f(q)}`).join('')}"/>`).join('')}
        ${rows.map((r) => r.s.map(([p, q, v]) => { const n = fmt(v), w = n.length * 6.9, mid = (p + q) / 2, up = !rows.some((k) => k !== r && k.s.some((u2) => u2[0] === p && u2[2] > v)), yy = up ? py(v) - 6 : py(v) + 15, bx = [mid - w / 2 - 2, mid + w / 2 + 2, yy - 11, yy + 2]; if (q - p < w + 2 || !cabe(bx)) return ''; box.push(bx); return `<text class="gv" x="${f(mid)}" y="${f(yy)}" text-anchor="middle" fill="${esc(r.c)}">${n}</text>`; }).join('')).join('')}`); HT += PH; };
    if (o && vv('kcal') && o.k) { const N2 = [...new Map(Es.flatMap((e) => arr(o.k[e.a]).map((q) => [q[0], q[1]]))).entries()]; panel('Calorías de tu plan', N2.map(([n, c]) => ({ n, c, s: Es.filter((e) => arr(o.k[e.a]).some((q) => q[0] === n)).map((e) => [...xe(e), arr(o.k[e.a]).find((q) => q[0] === n)[2]]) })), [], 100); o.tp = N2; }
    if (o && vv('pasos')) { const P2 = Es.map((e) => [e, prom(pDias(D, e.a, e.b < hoyE ? e.b : hoyE, (q) => q.s).map((q) => q[1]))]).filter((q) => q[1] != null); if (P2.length) panel('Tus pasos al día', [{ c: 'var(--c3)', s: P2.map(([e, v]) => [...xe(e), Math.round(v)]) }], Es.filter((e) => e.pa).map((e) => [...xe(e), e.pa]), 1000); }
    return `<div class="gb" data-g="${id}"><svg viewBox="0 0 ${W} ${HT}" width="${W}" height="${HT}" role="img" aria-label="Peso del ${cort(a)} al ${cort(b)}${u ? `. Media de 7 días más reciente: ${lab}` : ''}">
      ${tk.map((v) => `<path class="gl" d="M${L0} ${f(y(v))}H${W - R0}"/><text class="gt" x="${L0 - 6}" y="${f(y(v) + 4)}" text-anchor="end">${fmt(v, st % 1 ? 1 : 0)}</text>`).join('')}
      ${xs.map((d, i) => `<text class="gt" x="${f(x(d))}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === nx ? 'end' : 'middle'}">${cort(d)}</text>`).join('')}
      ${g.map((q) => (q.l ? `<path class="gm" d="${ln(q.g)}"/>` : `<path class="gz" d="${ln(q.g.map((p) => [p[0], p[2]]))}${q.g.slice().reverse().map((p) => `L${f(x(p[0]))} ${f(y(p[1]))}`).join('')}Z"/>`)).join('')}
      ${o ? (vv('marks') ? Es.map((e, i) => `<path class="gd" d="M${f(x(e.a))} ${T0 - 4}V${H - B0}"/><rect class="gpi" x="${f(px[i])}" y="4" width="24" height="19" rx="5"/><text class="gt gte" x="${f(px[i] + 12)}" y="18" text-anchor="middle">E${e.n}</text>`).join('') : '') : ver ? `<path class="gd" d="M${f(hx)} ${T0 - 4}V${H - B0}"/><text class="gt" x="${f(hx)}" y="${T0 - 9}" text-anchor="middle">Hoy</text>` : ''}
      ${!vv('dots') ? '' : L.map(([d, v]) => `<circle class="gp" cx="${f(x(d))}" cy="${f(y(v))}" r="${L.length > 60 ? 1.6 : 2.4}"/>`).join('')}
      ${Q.length > 1 ? `<path class="gq" d="${ln(Q)}"/>` : ''}${M.length > 1 && vv('ma7') ? `<path class="gn" d="${ln(M)}"/>` : ''}${u && vv('ma7') ? `<circle class="gu" cx="${f(x(u[0]))}" cy="${f(y(u[1]))}" r="4.500"/>` : ''}
      ${pan.join('')}<g class="gx" hidden><path d="M0 ${T0 - 4}V${HT - 8}"/><circle r="5"/></g></svg></div>
      <div class="ge">${vv('ma7') ? '<span><i class="e1"></i>Media de 7 días</span>' : ''}${Q.length > 1 ? '<span><i class="e5"></i>Media de 14 días</span>' : ''}${vv('dots') ? '<span><i class="e2"></i>Cada pesaje</span>' : ''}${g.length ? `<span><i class="${g.every((q) => q.l) ? 'e4' : 'e3'}"></i>${g.every((q) => q.l) ? 'Tu meta' : 'Zona de tu meta'}</span>` : ''}${o && o.tp ? o.tp.map(([n, c]) => `<span><i class="e1" style="background:${esc(c)}"></i>${esc(n)}</span>`).join('') : ''}${o && vv('pasos') && Es.some((e) => e.pa) ? '<span><i class="e6"></i>Meta de pasos</span>' : ''}</div>`;
  }
  function gToca(ev) {
    const w = ev.target.closest && ev.target.closest('.gb'); if (!w) { if (ev.type === 'pointerdown' || ev.pointerType === 'mouse') gSale(); return; }
    const q = G[w.dataset.g], s = w.querySelector('svg'), px = ((ev.clientX - s.getBoundingClientRect().left) / s.getBoundingClientRect().width) * q.W, d = q.L.reduce((m, p) => (Math.abs(q.x(p[0]) - px) < Math.abs(q.x(m[0]) - px) ? p : m)), m = q.M.find((p) => p[0] === d[0]), k = w.querySelector('.gx');
    k.removeAttribute('hidden'); k.querySelector('path').setAttribute('d', k.querySelector('path').getAttribute('d').replace(/^M\S+/, `M${q.x(d[0])}`)); const c = k.querySelector('circle'); c.setAttribute('cx', q.x(d[0])); c.setAttribute('cy', q.y(m ? m[1] : d[1]));
    const h = w.closest('.c').querySelector('.gh'); if (h) h.innerHTML = `<b>${m ? `${fmt(m[1], 1)} kg` : '—'}</b><span>${larga(d[0])}<br>pesaje: ${fmt(d[1], d[1] % 1 && r1(d[1]) !== d[1] ? 2 : 1)} kg</span>`;
    const e = q.o && q.Es.find((z) => d[0] >= z.a && d[0] <= z.b), gi = w.closest('.c').querySelector('.gi2'); if (e && gi) { const P2 = pDias(q.D, e.a, e.b, (z) => z.s).map((z) => z[1]); gi.innerHTML = `<b>E${e.n} · ${esc(e.t)}</b>${q.o.v.includes('kcal') && q.o.k ? arr(q.o.k[e.a]).map((z) => `<span>${esc(z[0])}: ${fmt(z[2])} kcal</span>`).join('') : ''}${q.o.v.includes('pasos') && P2.length ? `<span>${fmt(prom(P2))} pasos al día</span>` : ''}`; }
  }
  function gSale() { R.querySelectorAll('.gx:not([hidden])').forEach((k) => { k.setAttribute('hidden', ''); const c = k.closest('.c'), h = c.querySelector('.gh'), i = c.querySelector('.gi2'); if (h) h.innerHTML = h.dataset.v; if (i) i.innerHTML = i.dataset.v; }); }

  // Barras por semana (o por etapa, en todo el proceso). mx: tope; meta: línea de la meta.
  const barras = (B, mx, meta, uni) => `<div class="bz${B.length > 14 ? ' ap' : ''}" role="img" aria-label="${esc(B.map((b) => `${b.l}: ${b.v == null ? 'sin datos' : uni(b.v)}`).join('; '))}">${meta ? `<em style="bottom:calc(18px + (100% - 18px) * ${(meta / mx).toFixed(4)})"></em>` : ''}${B.map((b, i) => `<span class="${b.u ? 'u' : ''}"><i style="height:calc((100% - 18px) * ${b.v == null ? 0 : Math.max(.03, b.v / mx).toFixed(4)})"${b.v == null ? ' class="z"' : ''}></i><small>${B.length > 14 && i % 2 ? '' : esc(b.c)}</small></span>`).join('')}</div>`;
  const pasV = (v, lo, hi) => (!hi ? `${fmt((v / lo) * 100)} % de tu meta de ${fmt(lo)}` : v < lo ? `${fmt((v / lo) * 100)} % de tu mínimo de ${fmt(lo)}` : `${v > hi ? 'sobre' : 'dentro de'} tu meta de ${fmt(lo)} a ${fmt(hi)}`); // sus pasos frente a la meta
  const nivel = (k, v) => (k === 'estres' ? (r1(v) <= 2 ? ['ok', 'Bajo'] : r1(v) <= 3 ? ['slow', 'Medio'] : ['warn', 'Alto']) : r1(v) >= 4 ? ['ok', 'Muy bien'] : r1(v) >= 3 ? ['slow', 'Bien'] : ['warn', 'Por mejorar']);

  const PN = { pecho: ['Pecho', 60, 25], brazo: ['Brazos', 72, 39], sobre: ['Sobre el ombligo', 88, 22], ombligo: ['Ombligo', 94, 22], bajo: ['Bajo el ombligo', 100, 24], cadera: ['Cadera', 113, 26], muslo: ['Muslos', 134, 27] };
  // Figura con el cambio de cada medida a la derecha, unido a su lugar en el cuerpo.
  function perCam(V) {
    const W = Math.min(560, innerWidth / Z) - 60, H = 248, fin = W < 325, k = fin ? 1.05 : 1.44, cx = fin ? 51 : 70, dy = fin ? 34 : 6, N = PN, K = PER.map(([q]) => q).filter((q) => V[q]), tx = fin ? 110 : 152, h = 31;
    const b = perFig().match(/<g class="s">.*?<\/g>/)[0], seg = { pecho: [[-25, 25]], brazo: [[-39, -26], [26, 39]], sobre: [[-22, 22]], ombligo: [[-22, 22]], bajo: [[-24, 24]], cadera: [[-26, 26]], muslo: [[-27, -4], [4, 27]] };
    return `<svg class="pf pc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(K.map((q) => `${N[q][0]}: ${V[q]}`).join('; '))}"><g transform="translate(${cx} ${dy}) scale(${k})">${b}${K.map((q) => seg[q].map(([x0, x1]) => `<path class="l" d="M${x0} ${N[q][1]}H${x1}"/>`).join('')).join('')}</g>
      ${K.map((q, i) => { const y = 28 + h * (i + (7 - K.length) / 2) + h / 2, y0 = dy + N[q][1] * k; return `<path class="g" d="M${cx + N[q][2] * k} ${y0.toFixed(1)}L${tx - 8} ${y.toFixed(1)}"/><text class="pn1${fin ? ' f' : ''}" x="${tx}" y="${(y + 4.5).toFixed(1)}">${fin ? N[q][0].replace(' el ', ' ') : N[q][0]}</text><text class="pn2${fin ? ' f' : ''}" x="${W}" y="${(y + 5).toFixed(1)}" text-anchor="end">${V[q]}</text>`; }).join('')}</svg>`;
  }

  function prog() {
    const P = X.pr; if (!P) return `${head('Mi progreso')}<div class="c so">${ic('chart', 26)}<b>Tu progreso viene en camino</b><span>Aparecerá aquí en cuanto tu coach lo prepare.</span></div>`;
    const D = pDatos(), hoy = today(), Es = P.et, K = Es.filter((e) => e.a <= hoy), all = X.gv === 'all' && Es.length > 1 && K.length > 0, now = pAhora(Es), si = Es[X.gs] ? X.gs : now, E = all ? null : Es[si], O = E ? pEtapa(D, E) : null, T = [];
    const RQ = E && X.pl.req && X.pl.req.e[E.a];
    const a0 = all ? K[0].a : E ? E.a : Object.keys(D).sort()[0] || hoy, b0 = all || !E ? hoy : O.fin;
    // Tramos para las barras: las semanas de la etapa o, en todo el proceso, cada etapa.
    const Z = all ? K.map((e) => ({ a: e.a, b: e.b < hoy ? e.b : hoy, c: `E${e.n}`, l: `Etapa ${e.n}`, u: e.b >= hoy })) : Array.from({ length: Math.max(1, Math.floor(dif(a0, b0) / 7) + 1) }, (_, i) => ({ a: add(a0, i * 7), b: add(a0, i * 7 + 6) < b0 ? add(a0, i * 7 + 6) : b0, c: String(i + 1), l: `Semana ${i + 1}` })).map((z, i, L) => ({ ...z, u: i === L.length - 1 }));
    const por = (f) => Z.map((z) => ({ ...z, v: prom(pDias(D, z.a, z.b, f).map((x) => x[1])) })), pie = all ? 'Cada barra es una etapa.' : 'Cada barra es una semana.', dur = (e) => { const n = Math.round((dif(e.a, e.b) + 1) / 7); return plu(n, 'semana', 'semanas'); };

    if (Es.length > 1 && K.length) T.push(`<div class="vs" role="group" aria-label="Qué ver"><button type="button" data-a="pgv" data-k="" aria-pressed="${!all}">${si === now ? 'Mi etapa' : `Etapa ${E ? E.n : ''}`}</button><button type="button" data-a="pgv" data-k="all" aria-pressed="${all}">Todo el proceso</button></div>`);
    if (E) {
      const q = Math.max(0, dif(hoy, E.b)), qt = q >= 14 ? `quedan ${plu(Math.round(q / 7), 'semana', 'semanas')}` : q ? `${q === 1 ? 'queda' : 'quedan'} ${plu(q, 'día', 'días')}` : 'termina hoy';
      T.push(`<section class="c he"><small>Etapa ${E.n}${Es.length > 1 ? ` de ${Es.length}` : ''}${O.st === 'done' ? ' · terminada' : O.st === 'next' ? ' · próxima' : ''}</small><b class="ht">${esc(E.t)}</b>
        ${segs(O.n, O.j, O.st)}<div class="hs"><span>${O.st === 'now' ? `Semana ${O.j + 1} de ${O.n} · ${qt}` : O.st === 'next' ? `Empieza el ${cort(E.a)}` : dur(E)}</span><span>${cort(E.a)} – ${cort(E.b)}</span></div>
        ${(E.m && !arr(P.no).includes('peso')) || E.o.length ? `<div class="hm">${E.m && !arr(P.no).includes('peso') ? `<span class="mt2">${ic('meta', 18)}<span><small>Tu meta</small><b>${esc(E.m)}</b></span></span>` : ''}${E.o.length ? `<ul class="ul">${E.o.map((x) => `<li>${ic('check', 15)}<span>${esc(x)}</span></li>`).join('')}</ul>` : ''}</div>` : ''}${RQ && O.st !== 'next' ? `<div class="mcx"><b>Tus requerimientos</b><table><thead><tr><th></th><th>kcal</th><th>P</th><th>${X.pl.req.pg ? 'L' : 'C'}</th><th>${X.pl.req.pg ? 'C' : 'G'}</th></tr></thead><tbody>${RQ.map((r) => `<tr><td>${r[1] ? `<i style="background:${esc(r[1])}"></i>` : ''}${esc(r[0])}</td>${r.slice(2).map((v, i) => `<td>${v == null ? '—' : fmt(v)}${v == null || !i ? '' : ' g'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</section>`);
      if (O.now != null && O.ini != null) {
        const dn = E.k === 'loss' || (O.end && O.end[1] < O.ini), s = dn ? -1 : 1, x = s * (O.now - O.ini); let bar = '';
        if (O.end) { const lo = Math.min(...O.end.map((v) => s * (v - O.ini))), h = Math.max(...O.end.map((v) => s * (v - O.ini))), mn = Math.min(0, x), mx = Math.max(h, x) * 1.04, p = (v) => ((v - mn) / (mx - mn)) * 100;
          bar = `<div class="ab2" aria-hidden="true"><span class="zo" style="left:${p(lo).toFixed(1)}%;width:${(p(h) - p(lo)).toFixed(1)}%"></span><span class="ll" style="left:${p(Math.min(0, x)).toFixed(1)}%;width:${(p(Math.max(0, x)) - p(Math.min(0, x))).toFixed(1)}%"></span><i style="left:${p(x).toFixed(1)}%"></i></div>`; }
        const ex = O.ex && !/aj|few/.test(O.key) ? O.ex.map((v) => s * (v - O.ini)).sort((p, q2) => p - q2) : null;
        T.push(`<section class="c av2"><div class="h"><b>${O.st === 'done' ? 'Cómo terminaste' : 'Tu avance'}</b></div><div class="gr2"><strong>${sg(O.dk)}<small> kg</small></strong><span>${sg(r1(O.pc))} % de tu peso<br>${O.st === 'done' ? `en ${dur(E)}` : `en ${((q) => (q < 7 ? plu(q, 'día', 'días') : plu(Math.round(q / 7), 'semana', 'semanas')))(dif(E.a, O.fin) + 1)}`}</span></div>
          ${bar}<div class="tr"><span><small>Partiste en</small><b>${fmt(O.ini, 1)} kg</b></span><span><small>${O.st === 'done' ? 'Terminaste en' : 'Ahora'}</small><b>${fmt(O.now, 1)} kg</b></span>${O.end ? `<span><small>Meta al ${cort(E.b)}</small><b>${fmt(Math.min(...O.end), 1)} – ${fmt(Math.max(...O.end), 1)} kg</b></span>` : ''}</div>
          ${O.key ? `<div class="ev">${chip(O.key, O.st === 'done')}<p>${ex ? `${O.st === 'done' ? 'Se esperaba' : 'A esta altura se espera'} ${dn ? 'bajar' : 'subir'} entre ${fmt(Math.max(0, ex[0]), 1)} y ${fmt(ex[1], 1)} kg. ` : ''}${O.st === 'done' ? '' : PST[O.key][1]}</p></div>` : ''}</section>`);
      }
    } else if (all) {
      const F = pEtapa(D, K[0]), U = pEtapa(D, K[K.length - 1]), l = pDias(D, a0, hoy, (x) => x.w), u = l.length ? m7(D, l[l.length - 1][0]).v : null, dk = u != null && F.ini != null ? r1(u) - r1(F.ini) : null;
      T.push(`<section class="c he"><small>Todo tu proceso</small><b class="ht">${plu(K.length, 'etapa', 'etapas')} en ${plu(Math.round((dif(a0, hoy) + 1) / 7), 'semana', 'semanas')}</b>${dk != null ? `<div class="gr2"><strong>${sg(dk)}<small> kg</small></strong><span>de ${fmt(F.ini, 1)} a ${fmt(u, 1)} kg<br>${sg(r1((u / F.ini - 1) * 100))} % de tu peso</span></div>` : ''}</section>
        <section class="c lin"><div class="h"><b>Tus etapas</b></div>${Es.map((e, i) => { const o = pEtapa(D, e); return `<button type="button" class="le ${o.st}" data-a="pge" data-k="${i}"><i>${o.st === 'done' ? ic('check', 13) : e.n}</i><span><b>${esc(e.t)}</b><small>${dur(e)} · ${cort(e.a)} – ${cort(e.b)}</small></span><span class="ld">${o.st === 'next' ? '<small>Próxima</small>' : o.dk != null ? `<b>${r1(o.dk) ? sg(o.dk) + ' kg' : 'Igual'}</b>${o.st === 'now' ? '<small>en curso</small>' : ''}` : ''}</span>${ic('chevR', 15)}</button>`; }).join('')}</section>`);
    }
    const LW = pDias(D, a0, b0, (x) => x.w);
    if (LW.length) {
      const u = LW[LW.length - 1], m = m7(D, u[0]), gh = `<b>${fmt(m.v, 1)} kg</b><span>media de 7 días<br>al ${larga(u[0])}</span>`, id = all ? 'all' : 'e' + si;
      const sem = (Z2) => Z2.map((z, i) => { const v = prom(pDias(D, z.a, z.b, (x) => x.w).map((x) => x[1])), w = i ? prom(pDias(D, Z2[i - 1].a, Z2[i - 1].b, (x) => x.w).map((x) => x[1])) : prom(pDias(D, add(z.a, -7), add(z.a, -1), (x) => x.w).map((x) => x[1])); return `<tr><td>${z.c}</td><td>${cort(z.a)}</td><td>${v == null ? '—' : fmt(v, 1)}</td><td>${v == null || w == null ? '—' : sg(r1(v) - r1(w))}</td></tr>`; }).reverse().join('');
      T.push(`<section class="c"><div class="h"><b>Tu peso</b></div><div class="gh" data-v="${esc(gh)}">${gh}</div>${gPeso(D, a0, all || !E ? hoy : E.b, all ? K : E ? [E] : [{ mn: 3 }], id, all && X.pl.gf ? { ...X.pl.gf } : null)}${all && X.pl.gf ? '<div class="gi2" data-v="Toca el gráfico para ver un día y su etapa.">Toca el gráfico para ver un día y su etapa.</div>' : ''}<p class="nt2">${all && X.pl.gf ? '' : 'Toca el gráfico para ver un día. '}El peso de un solo día sube y baja por el agua, la sal y la comida: mira la línea.</p>
        ${all ? '' : `<button type="button" class="ds" data-a="psem" aria-expanded="${!!X.gt}">Ver semana a semana ${ic('chevR', 15)}</button>${X.gt ? `<table class="ts"><thead><tr><th>Sem.</th><th>Desde</th><th>Media (kg)</th><th>Cambio</th></tr></thead><tbody>${sem(Z)}</tbody></table>` : ''}`}</section>`);
    }
    const PS = pDias(D, a0, b0, (x) => x.s);
    if (PS.length) { const v = prom(PS.map((x) => x[1])), g = E ? E.pa : null, enG2 = all && LW.length && X.pl.gf && X.pl.gf.v.includes('pasos'), B = por((x) => x.s), mx = Math.max(g || 0, ...B.map((b) => b.v || 0)) * 1.08; T.push(`<section class="c"><div class="h"><b>Tus pasos</b></div><div class="gh"><b>${fmt(Math.round(v / 10) * 10)}</b><span>al día en promedio<br>${E && E.pq ? plu(PS.length, 'día anotado', 'días anotados') : g ? pasV(v, g, E.ph) : plu(PS.length, 'día anotado', 'días anotados')}</span></div>${E && E.pq ? `<div class="pq2">${[['Días que entrenas', 0], ['Días sin entrenar', 1]].map(([t, i]) => { const W = pDias(D, a0, b0, (x) => (x.s != null && !!x.q === !!i ? x.s : null)).map((x) => x[1]), [lo, hi] = E.pq[i]; return `<div><span><b>${t}</b><small>meta: ${fmt(lo)}${hi ? ` a ${fmt(hi)}` : ''}</small></span><strong${W.length && prom(W) >= lo ? ' class="ok"' : ''}>${W.length ? fmt(Math.round(prom(W) / 10) * 10) : '—'}</strong></div>`; }).join('')}</div>` : ''}${E && E.pp ? `<p class="nt2 pp2">${ic('meta', 14)}<span>${esc(E.pp)}</span></p>` : ''}${enG2 ? '' : barras(B, mx, E && E.pq ? null : g, (n) => fmt(n))}<p class="nt2">${enG2 ? 'Los de cada etapa están en el gráfico de arriba.' : pie}${g && !(E && E.pq) ? ` La línea es tu ${E.ph ? 'mínimo' : 'meta'}.` : ''}</p></section>`); }
    const EE = ESC.map(([k, n, h], i) => { const L = pDias(D, a0, b0, (x) => (x.e ? x.e[i] : null)); return L.length ? { k, n, h, i, v: prom(L.map((x) => x[1])), c: L.length } : null; }).filter(Boolean);
    if (EE.length) T.push(`<section class="c"><div class="h"><b>Cómo te has sentido</b><span class="go mu">promedio, de 0 a 5</span></div>${EE.map((e) => { const [z, t] = nivel(e.k, e.v), ab = X.ge === e.k; return `<button type="button" class="er" data-a="pesc" data-k="${e.k}" aria-expanded="${ab}"><span><b>${e.n}</b><small class="es es-${z}"><i></i>${t}</small></span><span class="mb2" aria-hidden="true">${[0, 1, 2, 3, 4].map((q) => `<i><u style="width:${(Math.max(0, Math.min(1, e.v - q)) * 100).toFixed(0)}%"></u></i>`).join('')}</span><strong>${fmt(e.v, 1)}</strong><span class="cv${ab ? ' gi' : ''}">${ic('chevR', 15)}</span></button>${ab ? `<div class="eb">${barras(por((x) => (x.e ? x.e[e.i] : null)), 5, 0, (n) => fmt(n, 1))}<p class="nt2">${pie} ${e.h}.${e.k === 'estres' ? ' Aquí, menos es mejor.' : ''}</p></div>` : ''}`; }).join('')}</section>`);
    const HH = pDias(D, a0, b0, (x) => x.h).flatMap((x) => x[1]);
    if (HH.length) {
      const c = [HH.filter((x) => x[1] <= 3).length, HH.filter((x) => x[1] === 4 || x[1] === 5).length, HH.filter((x) => x[1] >= 6).length], t = HH.length, N = X.hn.map((n, i) => ({ n, L: HH.filter((x) => x[0] === i).map((x) => x[1]) })).filter((x) => x.L.length), or = arr(X.pl.dts).flatMap((x) => arr(x.co).map((q) => [q[1], q[2]])), hr = (n) => { const q = or.find((z) => z[0] === n); return q ? q[1] || '99' : '99'; }; N.sort((p, q) => (hr(p.n) < hr(q.n) ? -1 : 1));
      const d10 = Math.round((c[1] / t) * 10);
      T.push(`<section class="c"><div class="h"><b>Hambre después de comer</b></div><div class="gh"><b>${d10} de 10</b><span>comidas terminaron<br>en «satisfecho»</span></div>
        <div class="hq" role="img" aria-label="Con hambre ${fmt((c[0] / t) * 100)} %, satisfecho ${fmt((c[1] / t) * 100)} %, muy lleno ${fmt((c[2] / t) * 100)} %">${[['q1', 0], ['q2', 1], ['q3', 2]].map(([q, i]) => (c[i] ? `<i class="${q}" style="flex:${c[i]}"></i>` : '')).join('')}</div>
        <div class="ge">${[['q1', 'Con hambre', 0], ['q2', 'Satisfecho', 1], ['q3', 'Muy lleno', 2]].map(([q, l, i]) => `<span><i class="cu2 ${q}"></i>${l} <b>${fmt((c[i] / t) * 100)} %</b></span>`).join('')}</div>
        <div class="hv"><div class="hvh"><span></span><span><small>1 hambre</small><small>7 muy lleno</small></span><span></span></div>${N.map((x) => { const v = prom(x.L); return `<div><span>${esc(x.n)}</span><span class="tk"><u></u><i style="left:${(((v - 1) / 6) * 100).toFixed(1)}%" class="${v < 3.5 ? 'q1' : v > 5.5 ? 'q3' : 'q2'}"></i></span><b>${fmt(v, 1)}</b></div>`; }).join('')}</div><p class="nt2">La zona marcada (4 y 5) es donde buscamos que termines.</p></section>`);
    }
    const PM = PER.map(([k, n], i) => { const L = pDias(D, a0, b0, (x) => (x.m ? x.m[i] : null)); return L.length ? { k, n, L } : null; }).filter(Boolean);
    if (PM.length) {
      const F = PM.map((x) => x.L[0][0]).sort()[0], dos = PM.some((x) => x.L.length > 1), sp = (L) => { if (L.length < 2) return '<span></span>'; const v = L.map((x) => x[1]), lo = Math.min(...v), h = Math.max(...v), A2 = dif(L[0][0], L[L.length - 1][0]) || 1, P2 = L.map(([d, q]) => [4 + (dif(L[0][0], d) / A2) * 48, h === lo ? 12 : 4 + ((h - q) / (h - lo)) * 16]); return `<svg class="sl" width="56" height="24" viewBox="0 0 56 24" aria-hidden="true"><path d="${P2.map(([p, q], i) => `${i ? 'L' : 'M'}${p.toFixed(1)} ${q.toFixed(1)}`).join('')}"/><circle cx="${P2[P2.length - 1][0].toFixed(1)}" cy="${P2[P2.length - 1][1].toFixed(1)}" r="3"/></svg>`; };
      const cam = (x) => (x.L.length < 2 ? '—' : ((c) => (c ? `${sg(c, c % 1 ? 1 : 0)} cm` : 'Igual'))(r1(x.L[x.L.length - 1][1] - x.L[0][1]))), cm = (v) => `${fmt(v, v % 1 ? 1 : 0)} cm`;
      T.push(`<section class="c"><div class="h"><b>Tus perímetros</b></div><p class="at">${dos ? `Cuánto cambió cada medida desde el ${cort(F)}.` : 'Tu primera medida. Con la próxima verás cuánto cambió.'}</p>${perCam(Object.fromEntries(PM.map((x) => [x.k, dos ? cam(x) : cm(x.L[0][1])])))}
        <button type="button" class="ds" data-a="pper" aria-expanded="${!!X.gm}">Ver cada medida ${ic('chevR', 15)}</button>${X.gm ? PM.map((x) => `<div class="pz"><span><b>${PN[x.k][0]}</b><small>${x.L.length > 1 ? `${cm(x.L[0][1])} → ` : ''}${cm(x.L[x.L.length - 1][1])}</small></span>${sp(x.L)}<strong>${cam(x)}</strong></div>`).join('') : ''}</section>`);
    }
    if (T.filter((x) => /<section/.test(x)).length < (E ? 2 : 1) && arr(P.no).length < 5) T.push(`<div class="c so">${ic('chart', 26)}<b>Aún no hay datos</b><span>Cuando anotes tu día en Mis registros, aquí verás tu avance.</span><button type="button" class="bt l" data-a="hoy">Anotar hoy</button></div>`);
    return `${head('Mi progreso')}${T.join('')}`;
  }

  // ---- Mi entrenamiento ---- El programa que publicó el coach. Se anota por sesión (Día 2 de la semana 5), no por fecha: si entrenó otro
  // día, elige esa sesión. La sugerencia de kilos es la misma doble progresión del Registro de PrepCoach.
  const EN = () => X.pl.ent, enV = (k) => arr(EN().v).includes(k), enS = (n) => arr(arr(((X.en || {}).s || {})[EN().id])[n - 1]), enWk = () => Math.max(1, Math.min(EN().w, Math.floor(dif(EN().a, today()) / 7) + 1)), kgT = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
  // Manda lo último: lo que ella anotó o, si el coach ya lo recibió (y quizás lo corrigió), lo que él tiene.
  const mio = (id, c) => X.anp[id] || (X.an[id] && !(c && c.at >= X.an[id].at) ? X.an[id].o : null), enL = (key) => { const c = ((X.en || {}).l || {})[key]; return mio(`ent-${key}`, c) || c || {}; }, bwK = (it) => (it.bw == null ? null : Math.round(it.bw * (num((X.en || {}).pk) || 0) * 10) / 10), enI = (key, i) => ((enL(key).s || {})[i]) || {}, serie = (L, n) => (isO(L[`a${n}`]) ? L[`a${n}`] : {}), hechaS = (L, n) => num(serie(L, n).r) != null;
  const enN = (it) => (EN().dl && X.ew === EN().w ? it.sd : it.s), lista = (key, it) => { const L = enI(key, it.i); for (let n = 1; n <= enN(it); n++) if (!hechaS(L, n)) return false; return enN(it) > 0; };
  function enPut(key, i, f) { const { at, ...o } = JSON.parse(JSON.stringify(enL(key))); if (i) { o.s = o.s || {}; f(o.s[i] = o.s[i] || {}); } else f(o); anota(`ent-${key}`, o); }
  const setT = (L) => { const S2 = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => serie(L, n)).filter((x) => num(x.r) != null); if (!S2.length) return ''; const k = S2.map((x) => (num(x.kg) == null ? '' : kgT(num(x.kg)))); return k.every((x) => x === k[0]) ? `${k[0] ? `${k[0]} kg × ` : ''}${S2.map((x) => x.r).join(', ')}` : S2.map((x, i) => `${k[i] ? `${k[i]}×` : ''}${x.r}`).join(' · '); };
  const enF = (key) => { const [w] = [+key.split('_')[1]], z = enS(w).find((x) => x[0] === key); return (z && z[2]) || add(EN().a, 7 * (w - 1)); };
  // Sus veces anteriores con ese ejercicio: lo que envió el coach y lo que anotó después en este teléfono.
  function veces(it, key) {
    const mias = [...new Set(Object.keys(X.an).concat(Object.keys(X.anp)))].filter((k) => /^ent-/.test(k)).map((k) => k.slice(4)).filter((k) => mio(`ent-${k}`, ((X.en || {}).l || {})[k])), d0 = enF(key), H = arr(((X.en || {}).h || {})[it.x]).filter((r) => r[0] < d0 && r[1] !== key && !mias.includes(r[1])).slice();
    mias.forEach((k) => { if (k === key || enF(k) >= d0) return; EN().d.forEach((D) => D.it.forEach((z) => { const L = enI(k, z.i); if ((L.ex || z.x) === it.x && setT(L)) H.push([enF(k), k, z.i, z.r[0] ? z.r[0][0] : null, L]); })); });
    return H.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }
  const vezA = (it, key) => { const H = veces(it, key); return H.filter((r) => r[2] === it.i).pop() || H.filter((r) => it.r[0] && r[3] === it.r[0][0]).pop() || H.pop() || null; };
  function sube(it, r) {
    if (!r || !it.r[0]) return null; const x = serie(r[4], 1), kg = num(x.kg), n = num(x.r), [r1, r2] = it.r[0], i1 = it.i1 ?? 1, rir = (enV('rir') ? num(r[4].rir) : null) ?? i1, bw = it.bw != null, pb = bwK(it) || 0; if (!n) return null;
    const g = arr(EN().g)[X.ew - 1], dl = EN().dl && X.ew === EN().w; if ((g === 'peak' || dl) && kg != null) return { k: 'eq', kg, r: n, t: `${kgT(kg)} kg otra vez`, s: dl ? 'semana de descarga: menos series' : 'esta semana no subas' };
    if (kg == null || (bw && !pb && !kg)) return bw && pb && n >= r2 ? { k: 'up', kg: 2.5, r: r1, t: 'Suma 2,5 kg de lastre', s: '' } : { k: 'eq', kg: null, r: Math.min(n + 1, r2), t: `Busca ${Math.min(n + 1, r2)} repeticiones`, s: '' };
    const base = pb, tot = kg + base, st = kg >= 20 || base ? 2.5 : 1, rd = (v) => Math.round(v / st) * st, tg = Math.round(r1 + (r2 - r1) / 3);
    if ((n >= r2 && rir >= i1) || rir >= i1 + 2) { const v = Math.max(kg + st, rd((tot * (1 + (n + rir) / 30)) / (1 + (tg + i1) / 30) - base)); return { k: 'up', kg: v, r: tg, t: `Sube a ${kgT(v)} kg`, s: `cerca de ${tg} repeticiones` }; }
    if (n < r1) { const v = Math.min(kg - st, rd(tot * (1 - 0.04 * (r1 - n)) - base)); return { k: 'dn', kg: v, r: r1, t: `Baja a ${kgT(v)} kg`, s: `para llegar a ${r1 === r2 ? r1 : `${r1}–${r2}`} repeticiones` }; }
    return { k: 'eq', kg, r: n >= r2 ? n : n + 1, t: `${kgT(kg)} kg otra vez`, s: n >= r2 ? 'guardándote más repeticiones' : `busca ${n + 1} repeticiones` };
  }
  const e1 = (it, L) => { let b = null; for (let n = 1; n <= 8; n++) { const x = serie(L, n), r = num(x.r), k = (num(x.kg) || 0) + (bwK(it) || 0); if (!r || !k) continue; const v = k * (1 + (r + (n === 1 ? num(L.rir) ?? it.i1 ?? 1 : it.i2 ?? 0)) / 30); if (b == null || v > b) b = v; } return b; };
  // Lo que se ve en gris en cada serie (y lo que anota ✓ si se deja así): los kilos de la serie anterior de hoy o los sugeridos, y las repeticiones.
  function gris(it, L, n, P2, nx) { const a = n > 1 ? serie(L, n - 1) : {}, p = P2 ? serie(P2[4], n) : {}, u = enV('sug') ? nx : null, k = num(a.kg) ?? (u ? u.kg : null) ?? num(p.kg), rr = it.r[n - 1] || it.r[0]; return { kg: k, r: n === 1 && u ? u.r : num(p.r) != null && num(p.kg) === k ? num(p.r) : rr ? rr[0] : null }; }
  function ejer(it, key, sig, next, prev, q) {
    const L = enI(key, it.i), N = enN(it), ok = lista(key, it), op = it.i in X.ea ? X.ea[it.i] : it.i === sig && !Object.values(X.ea).includes(true), P2 = vezA(it, key), nx = sube(it, P2), hoyT = setT(L), ch = ok && P2 ? (e1(it, L) / e1(it, P2[4]) - 1) * 100 : null;
    const fl = ch == null || !isFinite(ch) ? '' : ch > 1 ? '<em class="up">Mejor</em>' : ch < -1 ? '' : '<em class="up">Igual</em>', tag = [it.ss && next ? 'Superserie con el siguiente' : prev && prev.ss ? 'Superserie con el anterior' : '', it.op ? 'Opcional' : ''].filter(Boolean).join(' · ');
    return `<section class="c ml ej${ok ? ' ok' : ''}${op ? ' ab' : ''}${it.ss && next ? ' s1' : ''}${prev && prev.ss ? ' s2' : ''}"><button type="button" class="mh" data-a="eab" data-k="${esc(it.i)}" data-n="${op ? 0 : 1}" aria-expanded="${op}"><span class="mt">${ok ? ic('check', 17) : hoyT ? `${[1, 2, 3, 4, 5, 6, 7, 8].filter((n) => n <= N && hechaS(L, n)).length}/${N}` : q + 1}</span><span class="mn"><b>${esc(it.n)}</b><small>${esc(ok ? hoyT : `${N} series de ${it.rt}`)}</small></span>${ok ? fl : it.i === sig ? '<em>Sigue</em>' : ''}<span class="cv">${ic('chevR', 17)}</span></button>
      ${op ? `<div class="mb">${tag ? `<p class="at sst">${tag}${it.ss && next ? ': haz una serie de cada uno y recién ahí descansa' : ''}</p>` : ''}
        ${P2 ? `<div class="ay"><span><small>La vez anterior, ${cort(P2[0])}</small><b>${esc(setT(P2[4]))}</b></span>${enV('sug') && nx ? `<span class="hy ${nx.k}"><small>Hoy</small><b>${nx.k === 'up' ? '↑ ' : nx.k === 'dn' ? '↓ ' : ''}${esc(nx.t)}</b>${nx.s ? `<i>${esc(nx.s)}</i>` : ''}</span>` : ''}</div>` : '<p class="av">Es tu primera vez: elige un peso con el que llegues a las repeticiones.</p>'}
        <div class="sr"><span></span><small>Kilos</small><small>Repeticiones</small><span></span>${Array.from({ length: N }, (_, q) => { const n = q + 1, x = serie(L, n), g = gris(it, L, n, P2, nx), si = hechaS(L, n), z = (k, m, l, ph) => `<input data-r="ent" data-k="${k}" data-i="${esc(it.i)}" data-n="${n}" inputmode="${m}" enterkeyhint="next" autocomplete="off" value="${x[k] == null ? '' : esc(String(x[k]).replace('.', ','))}" placeholder="${ph == null ? (it.bw != null && k === 'kg' ? '+0' : '—') : kgT(ph)}" aria-label="Serie ${n}, ${l}">`; return `<b>${n}</b>${z('kg', 'decimal', 'kilos', g.kg)}${z('r', 'numeric', 'repeticiones', g.r)}<button type="button" class="sk${si ? ' si' : ''}" data-a="serie" data-k="${esc(it.i)}" data-n="${n}" aria-pressed="${si}" aria-label="Serie ${n} hecha">${ic('check', 18)}</button>`; }).join('')}</div>
        <p class="no">${it.rt ? `Meta: ${esc(it.rt)} repeticiones.${it.rr !== '' && enV('rir') ? (it.i2 != null && it.i2 !== it.i1 && N > 1 ? ` Para en la primera serie cuando ${it.i1 === 1 ? 'puedas hacer 1 más' : `puedas hacer ${it.i1} más`}; en la última, ${it.i2 === 0 ? 'llega al fallo' : `cuando puedas ${it.i2} más`}.` : it.i1 === 0 ? ' Llega al fallo.' : ` Para cuando puedas hacer ${it.i1} más.`) : ''}` : ''}${it.bw != null ? ' En kilos anota solo el lastre.' : ''}</p>
        ${enV('rir') && hechaS(L, 1) ? `<div class="sc rr"><span><b>En la primera serie, ¿cuántas más podías hacer?</b></span><span class="sb" role="group" aria-label="Repeticiones que te quedaban">${[0, 1, 2, 3, 4, 5].map((v) => `<button type="button" data-a="rir" data-k="${esc(it.i)}" data-n="${v}" aria-pressed="${num(L.rir) === v}">${v === 5 ? '5+' : v}</button>`).join('')}</span></div>` : ''}
        ${veces(it, key).length > 1 ? `<button type="button" class="ds" data-a="veces" data-k="${esc(it.i)}">Ver mis veces anteriores ${ic('chevR', 15)}</button>` : ''}</div>` : ''}</section>`;
  }
  const RQ = [['g', '¿Te cuesta ir a entrenar?'], ['s', '¿Duermes peor que de costumbre?'], ['r', '¿Bajaron tus kilos o repeticiones?'], ['e', '¿Más estrés que de costumbre?'], ['d', '¿Más dolores o molestias?']];
  const enHoy = () => { const E = EN(); if (!E || today() < E.a || dif(E.a, today()) >= 7 * E.w) return null; const n = enWk(), z = enS(n).find((x) => x[2] === today()); return z ? { n, z, D: E.d[z[1]] } : { n, z: null }; };
  const enSub = () => { const h = enHoy(); return !h ? '' : h.z ? `Hoy: ${h.D.n}` : 'Hoy descansas'; };
  function entS() {
    const E = EN(); if (!E || !E.d.length) return `${head('Mi entrenamiento')}<div class="c so">${ic('dumbbell', 26)}<b>Tu programa viene en camino</b><span>Aparecerá aquí en cuanto tu coach lo publique.</span></div>`;
    const cw = enWk(), n = X.ew = Math.max(1, Math.min(E.w, X.ew || cw)), Z = enS(n), done = (z) => !!enL(z[0]).fin || E.d[z[1]].it.filter((q) => !q.op).every((it) => lista(z[0], it)), any = (z) => Object.values(enL(z[0]).s || {}).some((L) => setT(L)), w0 = add(E.a, 7 * (n - 1)), w1 = add(w0, 6), ini = today() < E.a;
    const nav = `<div class="dn"><button type="button" data-a="ewk" data-k="-1" aria-label="Semana anterior" ${n > 1 ? '' : 'disabled'}>${ic('chevL')}</button><span><b>Semana ${n} de ${E.w}</b>${cort(w0)} al ${cort(w1)}</span><button type="button" data-a="ewk" data-k="1" aria-label="Semana siguiente" ${n < E.w ? '' : 'disabled'}>${ic('chevR')}</button></div>`;
    const z = Z.find((x) => x[0] === X.es) || Z.find((x) => x[2] === today()) || Z.find((x) => !done(x) && (n !== cw || !x[2] || x[2] > today())) || Z.find((x) => !done(x)) || Z[Z.length - 1]; if (!z) return `${head('Mi entrenamiento')}${nav}<div class="c so"><b>Sin entrenamientos esta semana</b></div>`;
    const key = X.ek = z[0], D = E.d[z[1]], L = enL(key), its = D.it, sig = L.fin ? '' : (its.find((it) => !lista(key, it)) || {}).i, tot = its.reduce((t, it) => t + enN(it), 0), hc = its.reduce((t, it) => { const l = enI(key, it.i); return t + Array.from({ length: enN(it) }, (_, q) => hechaS(l, q + 1)).filter(Boolean).length; }, 0), dl = E.dl && n === E.w, hoyD = n === cw && !ini && !Z.some((x) => x[2] === today());
    const cmp = its.map((it) => { const P2 = vezA(it, key), l = enI(key, it.i); return P2 && setT(l) ? e1(it, l) / e1(it, P2[4]) - 1 : null; }).filter((v) => v != null && isFinite(v)), bien = cmp.filter((v) => v >= -.01).length, cr = ((X.en || {}).rev || {})[w0], R2 = mio(`rec-${w0}`, cr) || cr || {}, rev = enV('rev') && w0 <= today() && (Z.every((x) => done(x)) || today() >= w1), si = RQ.filter(([k]) => R2[k] === 'si').length;
    return `${head('Mi entrenamiento')}${nav}
      <div class="ses" role="group" aria-label="Entrenamientos de la semana" style="--n:${Math.min(4, Z.length)}">${Z.map((x) => { const d = E.d[x[1]]; return `<button type="button" data-a="ese" data-k="${esc(x[0])}" aria-pressed="${x === z}"><i style="background:${esc(d.c)}"></i><b>Día ${x[1] + 1}</b><small>${done(x) ? `${ic('check', 13)} Listo` : x[2] === today() ? 'Hoy' : x[2] ? `${DIAS[dow(x[2])].slice(0, 3)} ${pd(x[2]).getDate()}` : any(x) ? 'A medias' : ''}</small></button>`; }).join('')}</div>
      ${ini ? `<p class="av">Tu programa empieza el ${larga(E.a)}.</p>` : hoyD && !L.fin ? `<p class="av">Hoy descansas. ${z[2] && z[2] > today() ? `Tu próximo entrenamiento es el ${larga(z[2])}.` : ''} Si entrenas igual, elige cuál y anótalo.</p>` : ''}${dl ? '<p class="av">Semana de descarga: menos series, con los mismos kilos.</p>' : arr(E.g)[n - 1] === 'peak' ? '<p class="av">Esta semana no subas los kilos ni llegues al fallo.</p>' : ''}
      <div class="pt en1"><b>${esc(D.n)}</b><small>≈ ${D.m} min · ${plu(its.length, 'ejercicio', 'ejercicios')}</small></div>
      <div class="bp" role="progressbar" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${hc}" aria-label="Series hechas"><i style="width:${tot ? (100 * hc) / tot : 0}%"></i></div>
      ${its.map((it, q) => ejer(it, key, sig, its[q + 1], its[q - 1], q)).join('')}
      <div class="c"><label class="nt"><b>Nota de hoy</b><textarea data-r="entn" rows="2" maxlength="500" placeholder="Molestias, una máquina distinta…">${esc(L.nota || '')}</textarea></label>${cmR(`e-${key}`)}</div>
      ${L.fin ? `<section class="c fin ok" id="efin"><span class="fi">${ic('check', 22)}</span><b>Entrenamiento terminado</b><p>${hc} de ${tot} series.${cmp.length ? ` ${bien === cmp.length ? `En ${cmp.length === 1 ? 'el ejercicio' : `los ${cmp.length} ejercicios`} rendiste igual o mejor que la vez anterior.` : `Igual o mejor que la vez anterior en ${bien} de ${cmp.length} ejercicios.`}` : ''}${['loss', 'prep'].includes(arr(E.g)[n - 1]) ? ' En esta etapa, mantener tus kilos ya es un buen resultado.' : ''}</p><button type="button" class="lk" data-a="ereab">Seguir anotando</button></section>` : `<section class="c fin" id="efin"><b>${hc} de ${tot} series</b><button type="button" class="bt ${hc < tot ? 'l' : ''}" data-a="efin" ${hc ? '' : 'disabled'}>Terminar entrenamiento</button></section>`}
      ${rev ? `<section class="c"><div class="h"><b>¿Cómo estuvo tu semana?</b></div>${RQ.map(([k, q]) => `<div class="fl"><span>${q}</span><span class="yn">${[['no', 'No'], ['si', 'Sí']].map(([v, l]) => `<button type="button" data-a="erev" data-k="${k}" data-v="${v}" data-d="${w0}" aria-pressed="${R2[k] === v}">${l}</button>`).join('')}</span></div>`).join('')}${si >= 2 ? '<p class="av">Tu coach lo verá para ajustar tu próxima semana.</p>' : ''}</section>` : ''}
      <p class="sv" id="sv2" role="status"></p>`;
  }
  const enIt = (i) => EN().d.flatMap((D) => D.it).find((it) => it.i === i);
  function hojaV(it) {
    const H = veces(it, X.ek).slice(-8).reverse(), w = document.createElement('dialog'); w.className = 'hj'; w.innerHTML = `<div class="hh"><b>${esc(it.n)}</b><button type="button" aria-label="Cerrar">${ic('x', 18)}</button></div><p>Tus últimas veces, de la más reciente a la más antigua.</p><div class="hl">${H.map((r) => `<div class="fd"><span>${cort(r[0])}</span><b>${esc(setT(r[4]))}</b></div>`).join('')}</div>`;
    w.addEventListener('click', (ev) => { if (ev.target === w || ev.target.closest('button')) w.close(); }); w.addEventListener('close', () => w.remove()); document.body.append(w); w.showModal();
  }
  // Con las series y el RIR listos, el ejercicio se cierra y se abre el que sigue.
  const cierra = (it) => { X.ea = lista(X.ek, it) && (!enV('rir') || num(enI(X.ek, it.i).rir) != null) ? {} : { [it.i]: true }; };
  const cuenta = () => { const its = (EN().d.find((D) => D.id === X.ek.split('_')[0]) || {}).it || []; let t = 0, h = 0; its.forEach((it) => { const N = enN(it), l = enI(X.ek, it.i); t += N; for (let n = 1; n <= N; n++) if (hechaS(l, n)) h++; }); return [h, t]; };
  function enMide() { const [h, t] = cuenta(), b = $('.bp i'), f = $('#efin:not(.ok) > b'), k = $('#efin .bt'); if (b) b.style.width = `${t ? (100 * h) / t : 0}%`; if (f) f.textContent = `${h} de ${t} series`; if (k) k.disabled = !h; }
  const AE = {
    ewk: (e) => { X.ew = Math.max(1, Math.min(EN().w, X.ew + +e.dataset.k)); X.es = ''; X.ea = {}; draw(); foco(e); }, ese: (e) => { X.es = e.dataset.k; X.ea = {}; draw(); foco(e); },
    eab: (e) => { X.ea = { [e.dataset.k]: e.dataset.n === '1' }; draw(); const n = R.querySelector(`.mh[data-k="${CSS.escape(e.dataset.k)}"]`); if (n) n.focus({ preventScroll: true }); },
    serie: (e) => { // ✓: deja lo escrito o, si está vacío, lo que se ve en gris
      const it = enIt(e.dataset.k), n = +e.dataset.n, key = X.ek, L = enI(key, it.i), P2 = vezA(it, key), g = gris(it, L, n, P2, sube(it, P2)), si = hechaS(L, n);
      if (!si && num(serie(L, n).r) == null && g.r == null) { const c = R.querySelector(`[data-r=ent][data-k=r][data-i="${CSS.escape(it.i)}"][data-n="${n}"]`); if (c) c.focus(); return; }
      enPut(key, it.i, (o) => { o.ex = o.ex || it.x; if (si) delete o[`a${n}`]; else { const x = serie(L, n); o[`a${n}`] = { ...(num(x.kg) ?? g.kg) != null ? { kg: num(x.kg) ?? g.kg } : {}, r: num(x.r) ?? g.r }; } });
      cierra(it); draw(); foco(e); },
    rir: (e) => { const it = enIt(e.dataset.k), v = +e.dataset.n; enPut(X.ek, it.i, (o) => { if (num(o.rir) === v) delete o.rir; else o.rir = v; }); cierra(it); draw(); foco(e); },
    veces: (e) => hojaV(enIt(e.dataset.k)),
    efin: () => { enPut(X.ek, '', (o) => { o.fin = today(); }); X.ea = {}; if (val(today(), 'entreno') !== 'si') put(today(), 'entreno', 'si'); draw(); const f = $('#efin'); if (f) f.scrollIntoView({ block: 'center' }); }, ereab: () => { enPut(X.ek, '', (o) => { delete o.fin; }); draw(); },
    erev: (e) => { const d = e.dataset.d, c = ((X.en || {}).rev || {})[d], { at, ...o } = mio(`rec-${d}`, c) || c || {}; if (o[e.dataset.k] === e.dataset.v) delete o[e.dataset.k]; else o[e.dataset.k] = e.dataset.v; anota(`rec-${d}`, o); draw(); foco(e); },
  };
  // ---- Primeros pasos, mensaje del coach (plan/sem) y revisión de la semana (anota/rev-<lunes>) ----
  const RVQ = [['c', '¿Qué te costó más?', [['hambre', 'Hambre'], ['antojos', 'Antojos'], ['cocinar', 'Cocinar'], ['fuera', 'Comer fuera'], ['tiempo', 'Falta de tiempo'], ['dormir', 'Dormir'], ['pasos', 'Los pasos'], ['entrenar', 'Entrenar'], ['nada', 'Nada en especial']]],
    ['b', '¿Qué te funcionó?', [['lista', 'Dejar comida lista'], ['horarios', 'Mis horarios'], ['menu', 'Las opciones del menú'], ['pasos', 'Caminar más'], ['dormir', 'Dormir mejor'], ['entreno', 'El entrenamiento']]],
    ['v', '¿Qué viene esta semana?', [['normal', 'Semana normal'], ['viaje', 'Viaje'], ['evento', 'Celebración o comida fuera'], ['turnos', 'Poco tiempo o turnos'], ['mal', 'No me siento bien']]]];
  const lunes = (d) => add(d, -dow(d)), rvK = () => { const t = today(), q = dow(t); return q === 6 ? lunes(t) : q <= 1 ? add(lunes(t), -7) : null; }; // del domingo al martes, la semana que termina
  const rvOf = (k) => an(`rev-${k}`), coH = () => arr((X.sem || {}).H).filter((x) => dif(x.at.slice(0, 10), today()) < 60);
  const cuando = (s) => { const n = dif(s.slice(0, 10), today()); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `${DIAS[dow(s.slice(0, 10))].slice(0, 3).toLowerCase()} ${cort(s.slice(0, 10))}`; };
  // Respuestas del coach a sus comentarios (plan/res): { k: n-<fecha> o e-<sesión>, x: lo que ella escribió, r: respuesta ('' = lo leyó), at }.
  const cmDe = (k) => arr(X.rs).find((c) => c.k === k), cmQ = (c) => `<blockquote class="cmq">${esc(c.x)}</blockquote>`;
  const cmR = (k) => { const c = cmDe(k); return !c ? '' : c.r ? `<div class="cmr"><small>Tu coach respondió ${cuando(c.at)}</small><p>${esc(c.r)}</p></div>` : `<p class="cmv">${ic('check', 14)} Tu coach lo leyó ${cuando(c.at)}</p>`; };
  function cmIni() { // Inicio: respuestas que aún no ve
    const L = arr(X.rs).filter((c) => c.r && c.at > (X.leidoC || '') && dif(c.at.slice(0, 10), today()) <= 14).slice(0, 3); if (!L.length) return '';
    return `<section class="c co"><div class="h"><span class="nu"></span><b>${L.length > 1 ? 'Tu coach respondió tus comentarios' : 'Tu coach respondió tu comentario'}</b><span class="go mu">${cuando(L[0].at)}</span></div>${L.map((c) => `${cmQ(c)}<p class="cmp">${esc(c.r)}</p>`).join('')}<button type="button" class="bt l" data-a="leidoC" data-k="${esc(L[0].at)}">Entendido</button></section>`;
  }
  function cmAnt(d) { // Mis registros: sus últimos comentarios, con lo que pasó con cada uno
    const L = Object.keys(X.regs).filter((f) => f < d && dif(f, d) <= 14 && X.regs[f].nota).sort().reverse().slice(0, 3); if (!L.length) return '';
    return `<details class="cma" ${X.cmo ? 'open' : ''}><summary>Tus comentarios anteriores <b>${L.length}</b></summary>${L.map((f) => `<div><small>${f === add(today(), -1) ? 'Ayer' : `${DIAS[dow(f)]} ${cort(f)}`}</small>${cmQ({ x: X.regs[f].nota })}${cmR(`n-${f}`)}</div>`).join('')}</details>`;
  }
  function coach() {
    const m = coH()[0]; if (!m || dif(m.at.slice(0, 10), today()) > 8) return '';
    if (X.leido === m.at) return m.foco ? `<button type="button" class="c rpb foq" data-a="ir" data-k="sem"><span class="ic" style="--m:var(--c2)">${ic('meta', 17)}</span><span><small>Tu foco de la semana</small><b>${esc(m.foco)}</b></span><span class="cv">${ic('chevR', 16)}</span></button>` : '';
    return `<section class="c co"><div class="h"><span class="nu"></span><b>Mensaje de tu coach</b><span class="go mu">${cuando(m.at)}</span></div>${m.msg ? `<p>${esc(m.msg)}</p>` : ''}${m.foco ? `<div class="fo2">${ic('meta', 19)}<span><small>Tu foco de la semana</small><b>${esc(m.foco)}</b></span></div>` : ''}<button type="button" class="bt l" data-a="leido" data-k="${esc(m.at)}">Entendido</button></section>`;
  }
  const revB = () => { const k = rvK(), f = Object.keys(X.regs).filter((d) => Object.keys(X.regs[d]).length).sort()[0]; return !R4() || !k || rvOf(k) || !f || dif(f, today()) < 5 ? '' : `<button type="button" class="c rpb" data-a="ir" data-k="rev"><span class="ic" style="--m:var(--c4)">${ic('clip', 17)}</span><span><small>1 minuto</small><b>¿Cómo estuvo tu semana?</b></span><span class="cv">${ic('chevR', 16)}</span></button>`; };
  function pasos1() { // solo la primera semana, y se va sola al terminar
    const f = Object.keys(X.regs).filter((d) => Object.keys(X.regs[d]).length).sort()[0]; if (X.ini.off || (f && dif(f, today()) > 6)) return '';
    const sa = matchMedia('(display-mode: standalone)').matches || navigator.standalone, L = [[sa || X.ini.inst, 'ajustes', 'Instala la app', 'Tendrás su ícono junto a las demás'], ...(proxRep() || evento() ? [[X.ini.cal, 'rep', 'Activa tu recordatorio', 'Tu calendario te avisa qué días anotar']] : []), [!!f, 'reg', 'Anota tu primer día', 'Toma menos de un minuto']], n = L.filter((x) => x[0]).length, s = L.findIndex((x) => !x[0]);
    if (n === L.length) return ''; return `<section class="c pp"><div class="h"><b>Primeros pasos</b><span class="go mu">${n} de ${L.length}</span></div>${L.map(([ok, k, t, u], i) => (ok ? `<div class="pq ok"><i>${ic('check', 15)}</i><span><b>${t}</b></span></div>` : `<button type="button" class="pq${i === s ? ' on' : ''}" data-a="ir" data-k="${k}"><i>${i + 1}</i><span><b>${t}</b><small>${u}</small></span>${ic('chevR', 16)}</button>`)).join('')}<button type="button" class="lk" data-a="inioff">Ocultar</button></section>`;
  }
  function rev() {
    const k = rvK() || add(lunes(today()), -7), h = rvOf(k), no = (q, x) => (x === 'pasos' && noR('pasos')); if (h) return `${head('Tu semana')}<section class="c fin ok"><span class="fi">${ic('check', 22)}</span><b>Enviada</b><p>Tu coach la leerá y te responderá en Inicio.</p><button type="button" class="bt l" data-a="ir" data-k="inicio">Volver a Inicio</button></section>`;
    const n = RVQ.filter(([q]) => arr(X.rq[q]).length || X.rq[q + 't']).length;
    return `${head('Tu semana', 'Toca lo que corresponda. Escribir es opcional.')}${RVQ.map(([q, t, O]) => `<section class="c rq"><b>${t}</b><div class="rc" role="group" aria-label="${t}">${O.filter((x) => !no(q, x[0])).map(([v, l]) => `<button type="button" data-a="rq" data-k="${q}" data-n="${v}" aria-pressed="${arr(X.rq[q]).includes(v)}">${l}</button>`).join('')}</div><textarea data-r="rq" data-k="${q}t" rows="1" maxlength="300" placeholder="¿Quieres contar más?" aria-label="Contar más: ${t}">${esc(X.rq[q + 't'] || '')}</textarea></section>`).join('')}<button type="button" class="bt" data-a="rqok" ${n ? '' : 'disabled'}>Enviar a mi coach</button>`;
  }
  const semS = () => `${head('Mensajes de tu coach')}${coH().map((m) => `<section class="c co"><div class="h"><b>${m.foco ? esc(m.foco) : 'Mensaje'}</b></div>${m.msg ? `<p>${esc(m.msg)}</p>` : ''}<small class="mu">${cuando(m.at)}</small></section>`).join('') || '<p class="wel">Aún no hay mensajes.</p>'}`;

  // ---- Educación ---- Las guías que eligió el coach, con sus mismos textos (llegan por partes: caEdu en PrepCoach).
  const md = (s) => esc(s).replace(/\*([^*]+)\*/g, '<b>$1</b>'), TN = ['var(--c4)', 'var(--c2)', 'var(--c3)', '#a08be8'], SEM = ['var(--c3)', 'var(--c2)', 'var(--c5)'];
  const ED = {
    p: (t) => `<p class="ep">${md(t)}</p>`, z: (t) => `<h3>${md(t)}</h3>`,
    r: (R, z) => `<div class="er2">${R.map(([a, b], i) => `<div ${z === 'v' ? `class="v" style="--k:${SEM[Math.min(i, 2)]}"` : ''}>${a ? `<b>${md(a)}</b>` : ''}${b ? `<span>${md(b)}</span>` : ''}</div>`).join('')}</div>`,
    x: (R) => `<div class="ex2">${R.map(([a, b]) => `<div><span>${md(a)}</span>${ic('chevR', 14)}<b>${md(b)}</b></div>`).join('')}</div>`,
    c: (C) => C.map(([t, L]) => `<h3>${md(t)}</h3><ul class="ul">${L.map((x) => `<li>${ic('check', 15)}<span>${md(x)}</span></li>`).join('')}</ul>`).join(''),
    d: (D) => `<div class="ed2">${D.map(([a, b, on, i]) => `<span class="${on ? 'on' : ''}" style="--k:${TN[i % 4]}"><b>${md(a)}</b>${md(b)}</span>`).join('')}</div>`,
    m: (H, R) => R.map((r) => `<div class="em"><span class="eh"><b>${md(r.n)}</b>${r.s ? `<small>${r.c ? `<i style="background:${esc(r.c)}"></i>` : ''}${md(r.s)}</small>` : ''}</span>${r.t ? `<p>${md(r.t)}</p>` : ''}<span class="ev2">${r.v.map((v, i) => (v ? `<span style="--k:${TN[i % 4]}">${H.length > 1 ? `<small>${md(H[i])}</small>` : ''}<b>${md(v)}</b></span>` : '')).join('')}</span></div>`).join(''),
    s: (R) => `<div class="es2">${R.map(([a, b, c]) => `<div><small>${md(a)}</small><b>${md(b)}</b>${c ? `<span>${md(c)}</span>` : ''}</div>`).join('')}</div>`,
    t: (p, R) => `<table class="ts et"><caption>Información nutricional<small>${md(p)}</small></caption><thead><tr><th></th><th>100 g</th><th>1 porción</th></tr></thead><tbody>${R.map((r) => `<tr>${r.map((v, i) => `<td>${i === 1 ? `<b>${md(v)}</b>` : md(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
    f: (H, R) => R.map((r) => `<div class="ef"><b>${md(r[0])}</b>${H.map((h, i) => (r[i + 1] ? `<span style="--k:${SEM[i]}"><small>${md(h)}</small>${md(r[i + 1])}</span>` : '')).join('')}</div>`).join(''),
    w: (n, t, D, x) => `<div class="ew"><strong>${n} de ${t}</strong><span>${n === 1 ? 'comidas de tu semana es libre' : 'comidas de tu semana son libres'}: ${repTx(D)}.${x ? ` ${md(x)}` : ''}</span></div>`,
    e: (p, L) => `<div class="ee"><span class="on2">${md(p)}</span><i>+</i><span>${L.map(md).join('<small> o </small>')}</span></div>`,
  };
  function edS() {
    const G = arr(X.pl.edu), g = G.find((x) => x.k === X.eg) || (G.length === 1 ? G[0] : null); if (!G.length) return pronto('edu');
    if (!g) return `${head('Educación', 'Guías cortas para resolver el día a día.')}${G.map((x) => `<button type="button" class="c eg" data-a="guia" data-k="${esc(x.k)}"><span class="ic" style="--m:var(--c4)">${ic(EDI[x.k] || 'book', 17)}</span><span><b>${esc(x.n)}</b><small>${esc(x.d)}</small></span><span class="cv">${ic('chevR', 16)}</span></button>`).join('')}`;
    let n = 0; return `${head(esc(g.n))}${G.length > 1 ? `<button type="button" class="lk vol" data-a="guia" data-k="">${ic('chevL', 15)} Todas las guías</button>` : ''}${g.nt ? `<div class="av pt2"><b>Para ti</b><br>${esc(g.nt)}</div>` : ''}${g.p.map((q) => { const P = []; q.b.forEach(([t, ...x]) => { if (t === 'h') P.push([x, []]); else if (P.length) P[P.length - 1][1].push(ED[t] ? ED[t](...x) : ''); }); return `<div class="et2"><h2>${md(q.t)}</h2>${q.s ? `<p>${md(q.s)}</p>` : ''}</div>${P.map(([[t, s], B]) => `<section class="c ed"><div class="h"><i class="nn">${++n}</i><b>${md(t)}</b></div>${s ? `<p class="at">${md(s)}</p>` : ''}${B.join('')}</section>`).join('')}`; }).join('')}`;
  }
  const EDI = { prep: 'cal', etq: 'clip', eleg: 'cart', libre: 'utensils' };
  // ---- Cuestionario inicial ---- plan/cue = { s: JSON { on, n: su nombre, r: reglas, p: lo que el coach ya sabe } } lo abre, aunque todavía no
  // haya un plan publicado. Lo que responde se guarda solo en anota/cue-a (bloques 1 a 5), cue-b (recordatorio) y cue-c (lo demás); cue-fin, cuando
  // lo envía. CQ: [bloque, pregunta, ayuda, cómo se responde, ¿respondida?, ¿corresponde?]. PrepCoach lleva cada respuesta a su cuestionario
  // (cueClean y cueMap): si cambias aquí una clave o una opción, cámbiala también ahí.
  const CBL = ['Sobre ti', 'Lo que buscas', 'Antropometría', 'Tu día a día', 'Actividad física', 'Recordatorio de 24 h', 'Tus alimentos', 'Cómo te organizas', 'Suplementos y cafeína', 'Para terminar'];
  const CME = { des: ['Desayuno', '08:00'], cma: ['Colación de la mañana', '11:00'], alm: ['Almuerzo', '13:30'], cta: ['Colación de la tarde', '17:00'], onc: ['Once', '19:00'], cen: ['Cena', '21:00'] };
  const CFO = [['Cereales, papa y legumbres', [['pan', 'Pan', 'Cualquier tipo'], ['cer', 'Cereales de desayuno', 'Avena, hojuelas'], ['arr', 'Arroz'], ['pas', 'Pastas'], ['pap', 'Papa'], ['leg', 'Legumbres']]], ['Carnes, pescados y lácteos', [['pol', 'Pollo'], ['vac', 'Vacuno'], ['cdo', 'Cerdo'], ['pes', 'Pescado fresco'], ['atu', 'Atún', 'Fresco o en lata'], ['jur', 'Jurel en lata'], ['emb', 'Embutidos y cecinas'], ['lac', 'Lácteos']]], ['Verduras, frutas y grasas', [['veg', 'Verduras'], ['fru', 'Frutas'], ['pal', 'Palta'], ['fse', 'Frutos secos']]], ['Otros', [['bve', 'Bebidas vegetales'], ['sna', 'Snacks dulces o salados', 'Barritas, galletas'], ['beb', 'Bebidas', 'Normales o cero']]]], CFV = ['Casi a diario', 'A veces', 'Nunca', 'No me gusta'];
  const CSU = ['Proteína en polvo', 'Creatina', 'Cafeína', 'Omega 3', 'Vitamina D', 'Vitamina B12', 'Multivitamínico', 'Magnesio', 'Hierro', 'Calcio', 'Zinc', 'Colágeno', 'Beta-alanina', 'Electrolitos'];
  const CEX = [['Suave', 'Puedo conversar'], ['Media', 'Me cuesta conversar'], ['Fuerte', 'Termino muy cansado']], CDU = ['30 min', '45 min', '60 min', '75 min', '90 min', '2 h o más'], CCF = [['caf', 'Café', '1 taza'], ['te', 'Té negro o verde', '1 taza'], ['ene', 'Bebida energética', '1 lata'], ['pre', 'Pre entreno', '1 scoop']];
  const CDB = ['nor', 'com', 'rec', 'dis', 'disd'], CDC = ['ale', 'alq', 'alt', 'alo', 'fre', 'evi', 'gmr', 'por', 'var', 'coc', 'fue', 'fued', 'lib', 'pro', 'sup', 'suq', 'sud', 'cf', 'mas'], cDoc = (k) => (CDB.includes(k) ? 'b' : CDC.includes(k) ? 'c' : 'a');
  let C = {}; // sus respuestas, juntas: se leen antes de dibujar (cLee)
  const cGet = (p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), C), cSi = (k) => cGet(k) === 'Sí', cFin = () => an('cue-fin'), cId = (x) => x.replace(/\W+/g, '') || 'x', cEnt = () => C.ent === 'Sí';
  function cLee() { const a = an('cue-a'), o = { ...(a || (X.cue || {}).p), ...an('cue-b'), ...an('cue-c') }; delete o._p; C = JSON.parse(JSON.stringify(o)); }
  function cSet(p, v) {
    const K = p.split('.'), z = K.pop(), o = K.reduce((q, x) => (isO(q[x]) ? q[x] : (q[x] = {})), C); if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) delete o[z]; else o[z] = v;
    const d = cDoc(p.split('.')[0]), w = { _p: cPct() }; Object.keys(C).forEach((k) => { if (cDoc(k) === d) w[k] = C[k]; }); anota(`cue-${d}`, w);
  }
  const nz = (v, d = 1) => (v == null || v === '' ? '' : Number(v).toLocaleString('es-CL', { maximumFractionDigits: d })), cPn = (s) => { const v = parseFloat(String(s).trim().replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return isFinite(v) ? v : undefined; }, cFe = (d) => (Array.isArray(d) ? `${d[2]} de ${MES[d[1] - 1]} de ${d[0]}` : '');
  // Piezas para responder
  const cBt = (a, k, v, t, on, x = '') => `<button type="button" data-a="${a}" data-k="${esc(k)}" data-v="${esc(v)}" ${on == null ? '' : `aria-pressed="${on}"`} ${x}>${t}</button>`;
  const cOne = (k, O, c = '') => `<div class="qch ${c}">${O.map((o) => { const [v, s] = Array.isArray(o) ? o : [o]; return cBt('q1', k, v, `${v}${s ? `<small>${s}</small>` : ''}`, cGet(k) === v); }).join('')}</div>`;
  const cMany = (k, O) => `<div class="qch">${O.map((v) => cBt('qm', k, v, v, arr(cGet(k)).includes(v))).join('')}</div>`, cYn = (k) => cOne(k, ['Sí', 'No'], 'eq');
  const cArea = (k, ph, mx = 300, r = 2) => `<textarea data-r="cue" data-k="${k}" rows="${r}" maxlength="${mx}" placeholder="${ph}" aria-label="${ph || 'Tu respuesta'}">${esc(cGet(k))}</textarea>`, cText = (k, ph, mx = 60) => `<input type="text" data-r="cue" data-k="${k}" maxlength="${mx}" value="${esc(cGet(k))}" placeholder="${ph}" aria-label="${ph}" autocomplete="off">`;
  const cNum = (k, u, st, ini, lo, hi, l) => { const v = cGet(k), bad = v != null && (v < lo || v > hi); return `<div class="qnu"><button type="button" data-a="qpa" data-k="${k}" data-d="${-st}" data-i="${ini}" aria-label="Menos">−</button><label><input type="text" inputmode="decimal" data-r="cue" data-k="${k}" data-n="${lo}|${hi}" value="${nz(v)}" placeholder="—" autocomplete="off" aria-label="${l}"><span>${u}</span></label><button type="button" data-a="qpa" data-k="${k}" data-d="${st}" data-i="${ini}" aria-label="Más">+</button></div><p class="qno" ${bad ? '' : 'hidden'}>Revisa este número: parece fuera de lo habitual.</p>`; };
  const cPick = (a, k, i, v, ph) => `<button type="button" class="qpk" data-a="${a}" data-k="${k}" aria-haspopup="dialog">${ic(i)}${v ? `<b>${esc(v)}</b>` : `<span>${ph}</span>`}${ic('chevD', 16)}</button>`;
  const cDays = (k) => `<div class="qdd">${DIAS.map((d, i) => `<button type="button" data-a="qd" data-k="${k}" data-d="${i}" aria-label="${d}" aria-pressed="${arr(cGet(k)).includes(i)}">${'LMMJVSD'[i]}</button>`).join('')}</div>`;
  const cEsc = (k, a, b) => `<div class="qes">${[0, 1, 2, 3, 4, 5].map((n) => `<button type="button" data-a="qe" data-k="${k}" data-d="${n}" aria-pressed="${cGet(k) === n}">${n}</button>`).join('')}</div><div class="qex"><span>0 · ${a}</span><span>5 · ${b}</span></div>`;
  const cMas = (h) => `<div class="qfu">${h}</div>`, cLb = (t, s = '') => `<b class="qlb">${t}${s ? ` <small>${s}</small>` : ''}</b>`;
  // Su semana de entrenamiento: dv = { día: { que, hor, min, exi, car, cart, carm } }. Sin «dif» son respuestas de antes, iguales para todos los días.
  const CDK = ['hor', 'min', 'exi', 'car', 'cart', 'carm'], CAC = ['Fútbol', 'Pádel o tenis', 'Correr', 'Bicicleta', 'Natación', 'Trekking', 'Baile', 'Otra'], CAK = ['a1', 'a2', 'a3'], CCA = ['Caminata', 'Trotadora', 'Bicicleta', 'Elíptica', 'Escaladora'], CCM = ['10 min', '20 min', '30 min', '45 min o más'];
  const cDv = (d) => { const x = (cSi('dif') && (C.dv || {})[d]) || {}, Q = arr(C.que), L = [].concat(x.que || []).filter((q) => Q.includes(q)), g = x.car ? x : C, o = { que: L.length || Q.length !== 1 ? L : Q.slice(), hor: x.hor || C.hor || '', min: x.min || C.min || '', exi: x.exi || C.exi || '', car: g.car || '', cart: '', carm: '' }; if (o.car === 'Sí') { o.cart = g.cart || ''; o.carm = g.carm || ''; } return o; };
  const cDs = (d, x) => { const o = {}; if (!cSi('dif')) { C.dif = 'Sí'; C.dv = {}; } if (x.que.length) o.que = x.que.length > 1 ? x.que : x.que[0]; CDK.forEach((k) => { if (x[k]) o[k] = x[k]; }); cSet(`dv.${d}`, o); };
  const cDf = (x) => [!x.que.length && 'tipo', !x.hor && 'hora', !x.min && 'duración', !x.exi && 'intensidad', (!x.car || (x.car === 'Sí' && !(x.cart && x.carm))) && 'cardio'].filter(Boolean), cDn = (x) => CDK.some((k) => x[k]), cAk = () => { const L = CAK.filter((k) => isO((C.act || {})[k])); return L.length ? L : ['a1']; };
   const cMs = () => arr(C.com), cMn = (m) => (CME[m] ? CME[m][0] : cGet(`rec.${m}.n`) || 'Otra comida'), cDo = (k) => arr(C[k]).slice().sort();
  const CQ = {
    1: [0, 'Nombre y apellido', '', () => cText('nom', 'Tu nombre', 80), () => C.nom],
    2: [0, '¿Cuándo naciste?', '', () => cPick('qf', 'nac', 'cal', cFe(C.nac), 'Elegir fecha'), () => C.nac],
    3: [0, 'Sexo', 'Lo uso para calcular cuánta energía gastas.', () => cOne('sex', ['Femenino', 'Masculino'], 'eq'), () => C.sex],
    4: [1, '¿Qué quieres lograr?', 'Elige lo más importante para ti.', () => cOne('obj', ['Bajar grasa', 'Ganar músculo', 'Rendir más en mi deporte', 'Comer mejor y sentirme bien'], 'col'), () => C.obj],
    5: [1, '¿Algo más sobre tu objetivo? <small>Opcional</small>', '', () => cArea('objd', 'Ej.: quiero llegar bien a una fecha, mantener la fuerza…', 500), () => C.objd],
    6: [2, '¿Cuánto mides?', '', () => cPick('qt', 'tal', 'regla', C.tal ? `${(C.tal / 100).toFixed(2).replace('.', ',')} m` : '', 'Elegir estatura'), () => C.tal],
    7: [2, '¿Cuánto pesas?', 'El último peso que recuerdes está bien.', () => cNum('pes', 'kg', 0.1, 65, 30, 250, 'Peso en kilos'), () => C.pes >= 30 && C.pes <= 250],
    8: [2, 'En los últimos 3 meses, tu peso…', '', () => cOne('cam', ['Subió', 'Bajó', 'Está igual'], 'eq') + (C.cam && C.cam !== 'Está igual' ? cMas(`${cLb('¿Más o menos cuántos kilos?')}${cNum('camk', 'kg', 0.5, 2, 0, 60, 'Kilos')}`) : ''), () => C.cam],
    9: [2, '¿Tienes una balanza para pesarte?', '', () => cOne('bal', ['Sí, en mi casa', ['Puedo usar una', 'En el gimnasio, el trabajo o una farmacia'], 'No'], 'col'), () => C.bal],
    10: [2, '¿Puedes hacerte un InBody?', 'Es una balanza especial que mide grasa y músculo.', () => cOne('inb', ['Ya tengo uno', 'Sí, puedo hacerme uno', 'Por ahora no'], 'col') + (C.inb === 'Ya tengo uno' ? cMas(`${cLb('¿Cuándo te lo hiciste?')}${cPick('qf', 'inbf', 'cal', cFe(C.inbf), 'Elegir fecha')}${cLb('Porcentaje de grasa')}${cNum('gra', '%', 0.1, 25, 3, 65, 'Porcentaje de grasa')}${cLb('Masa muscular')}${cNum('mus', 'kg', 0.1, 28, 10, 70, 'Masa muscular en kilos')}`) : ''), () => C.inb],
    11: [2, '¿Tienes una cinta para medirte?', 'De esas flexibles, de costura.', () => cYn('cin'), () => C.cin],
    12: [3, '¿Cómo es tu trabajo o tu día?', '', () => cOne('tra', [['Casi todo sentado', 'Oficina, estudio, manejar'], ['Bastante de pie', 'Ventas, clases, cocina'], ['Físico', 'Construcción, bodega, terreno']], 'col'), () => C.tra],
    13: [3, '¿Con qué mides tus pasos?', '', () => cOne('rel', ['Reloj o pulsera', 'Mi celular', 'No los mido'], 'col'), () => C.rel],
    14: [3, '¿Cuántos pasos haces al día?', () => (C.rel === 'No los mido' ? 'Elige lo que más se parezca.' : 'Mira el promedio de tu última semana.'), () => (C.rel === 'No los mido' ? cOne('par', [['Camino poco', 'Menos de 4.000'], ['Camino algo', '4.000 a 7.000'], ['Camino bastante', '7.000 a 10.000'], ['Camino mucho', 'Más de 10.000']], 'col') : cNum('pas', 'pasos', 500, 6000, 500, 40000, 'Pasos al día')), () => (C.rel === 'No los mido' ? C.par : C.pas)],
    15: [3, '¿Cómo duermes?', '', () => `${cLb('Horas por noche')}${cNum('sue', 'horas', 0.5, 7, 3, 12, 'Horas de sueño')}${cLb('¿Descansas bien?')}${cEsc('suec', 'Pésimo', 'Muy bien')}`, () => C.sue && C.suec != null],
    16: [3, '¿Cuánto estrés tienes estas semanas?', '', () => cEsc('est', 'Tranquilo', 'Muy estresado'), () => C.est != null],
    17: [4, '¿Entrenas o haces algún deporte?', '', () => cYn('ent'), () => C.ent],
    18: [4, '¿Qué entrenas?', 'Puedes elegir más de una.', () => cMany('que', ['Pesas o gimnasio', 'Culturismo para competir', 'Correr', 'Ciclismo', 'Natación', 'Triatlón', 'Funcional o CrossFit', 'Fútbol u otro deporte', 'Yoga o pilates']), () => arr(C.que).length, cEnt],
    19: [4, '¿Hace cuánto entrenas sin parar?', '', () => cOne('niv', ['Menos de 1 año', 'Entre 1 y 3 años', ['Más de 3 años', 'Con un programa ordenado']], 'col'), () => C.niv, cEnt],
    20: [4, '¿Qué días entrenas?', '', () => cDays('dia'), () => arr(C.dia).length, cEnt],
    22: [4, '¿Dónde entrenas?', '', () => cMany('lug', ['Gimnasio', 'En mi casa', 'Al aire libre', 'Club o box']), () => arr(C.lug).length, cEnt],
    49: [4, 'Tu semana de entrenamiento', 'Completa un día y cópialo a los que sean iguales.', () => cSem(), () => cDo('dia').every((d) => !cDf(cDv(d)).length), () => cEnt() && arr(C.dia).length > 0],
    50: [4, () => (cEnt() ? '¿Tienes algún deporte o actividad física fuera del gimnasio?' : '¿Haces alguna otra actividad física en la semana?'), () => (cEnt() ? 'Aparte de lo que ya anotaste. Ej.: jugar fútbol los sábados o ir en bicicleta al trabajo.' : 'Ej.: ir en bicicleta al trabajo, bailar o hacer trekking.'), () => cYn('dep') + (cSi('dep') ? cAct() : ''), () => C.dep === 'No' || (cSi('dep') && cAk().every((k) => { const x = (C.act || {})[k] || {}; return x.q && arr(x.d).length && x.m; }))],
    25: [4, '¿Entrenas en ayunas?', '', () => cOne('ayu', ['Sí', 'A veces', 'No'], 'eq'), () => C.ayu, cEnt],
    26: [4, '¿Qué comes antes de entrenar?', '', () => `${cArea('ant', 'Ej.: un plátano y un café')}${cLb('¿Cuánto rato antes?')}${cOne('antm', ['30 min', '1 h', '2 h', '3 h o más'])}`, () => C.ant, () => cEnt() && C.ayu !== 'Sí'],
    27: [4, '¿Y durante el entrenamiento?', 'Puedes elegir más de una.', () => cMany('drt', ['Nada', 'Agua', 'Isotónica', 'Geles o gomitas', 'Comida']), () => arr(C.drt).length, cEnt],
    28: [4, '¿Qué comes después?', '', () => cArea('dsp', 'Ej.: un batido de proteína y luego la cena'), () => C.dsp, cEnt],
    47: [4, () => (cEnt() && arr(C.dia).length < 7 ? 'Los días que no entrenas, ¿cuánto te mueves?' : 'El fin de semana o tus días libres, ¿cuánto te mueves?'), '', () => cOne('mov', [['Casi nada', 'Descanso en casa casi todo el día'], ['Algo', 'Salgo a comprar o doy una vuelta'], ['Bastante', 'Camino o paseo buena parte del día']], 'col'), () => C.mov],
    48: [4, '¿Cuánto tiempo más podrías caminar esos días?', 'Suma todo el día: sirven los ratos cortos, como 10 minutos después de comer.', () => cOne('mvt', ['Por ahora, nada', ['30 minutos', 'Unos 3.000 pasos'], ['1 hora', 'Unos 6.000 pasos'], ['2 horas', 'Unos 12.000 pasos'], 'Prefiero conversarlo contigo'], 'col'), () => C.mvt],
    29: [5, '¿Ayer comiste como en un día normal?', '', () => cYn('nor') + (C.nor ? cMas(`<p>${cSi('nor') ? 'Perfecto: anota lo que comiste ayer.' : 'Entonces anota tu último día normal, no el de ayer.'}</p>`) : ''), () => C.nor],
    30: [5, '¿Qué comidas hiciste?', 'Marca todas, aunque hayan sido chicas.', () => `<div class="qch">${Object.keys(CME).concat(cMs().filter((m) => !CME[m])).map((m) => cBt('qco', 'com', m, esc(cMn(m)), cMs().includes(m))).join('')}${cMs().includes('o3') ? '' : cBt('qot', 'com', '', '+ Otra comida')}</div>`, () => cMs().length],
    31: [5, '', '', null, () => cMs().some((m) => cGet(`rec.${m}.a`))],
    32: [5, '', '', null, () => cMs().some((m) => cGet(`rec.${m}.b`))],
    33: [5, '¿Comes distinto cuando entrenas y cuando descansas?', '', () => cYn('dis') + (cSi('dis') ? cMas(`${cLb('¿En qué cambia?')}${cArea('disd', 'Ej.: cuando descanso no como la colación y ceno más temprano', 400, 3)}`) : ''), () => C.dis, cEnt],
    34: [6, '¿Tienes alergias o intolerancias?', '', () => cYn('ale') + (cSi('ale') ? cMas(`${cLb('¿A qué?')}${cMany('alq', ['Lactosa', 'Gluten', 'Huevo', 'Maní', 'Frutos secos', 'Pescado', 'Mariscos', 'Soya', 'Otra'])}${arr(C.alq).map((x) => `${cLb(x === 'Otra' ? '¿Cuál?' : x)}${x === 'Otra' ? cText('alo', 'Escribe el alimento', 80) : ''}${cOne(`alt.${x}`, [['Alergia', 'Ronchas, hinchazón, ahogo'], ['Intolerancia', 'Molestias al estómago']], 'eq')}`).join('')}`) : ''), () => C.ale === 'No' || (cSi('ale') && arr(C.alq).length)],
    35: [6, '¿Con qué frecuencia comes…?', '', () => `<div class="qfr"><span></span>${CFV.map((v) => `<span>${v}</span>`).join('')}</div>${CFO.map(([g, L]) => `<div class="qfg">${g}</div>${L.map(([k, n, s]) => `<div class="qfo" role="group" aria-label="${n}"><span>${n}${s ? `<small>${s}</small>` : ''}</span>${CFV.map((v, i) => `<button type="button" data-a="qe" data-k="fre.${k}" data-d="${i}" aria-label="${v}" aria-pressed="${cGet(`fre.${k}`) === i}">${ic('check', 17)}</button>`).join('')}</div>`).join('')}`).join('')}`, () => Object.keys(C.fre || {}).length > 10],
    36: [6, '¿Algún otro alimento que prefieras evitar? <small>Opcional</small>', '', () => cArea('evi', 'Ej.: coliflor, cebolla cruda'), () => C.evi],
    37: [7, '¿Tienes una balanza de cocina?', 'Para pesar los alimentos en gramos.', () => cYn('gmr'), () => C.gmr],
    38: [7, '¿Qué prefieres?', '', () => cOne('por', [['Pesar mi comida', 'Más exacto, toma más tiempo'], ['Usar porciones', 'Tazas, unidades, cucharadas'], 'Que decida mi coach'], 'col'), () => C.por],
    39: [7, '¿Cuánta variedad quieres en tu menú?', '', () => cOne('var', ['Poca: me gusta repetir', 'Algo de variedad', 'Mucha variedad'], 'col'), () => C.var],
    40: [7, '¿Qué días puedes cocinar?', 'Elige solo los que de verdad te acomodan.', () => ['De día', 'De noche'].map((l, i) => `<div class="qdl"><span>${l}</span><div class="qdd">${DIAS.map((d, j) => `<button type="button" data-a="qe" data-k="coc.${j}" data-d="${i + 1}" aria-label="${d} ${l.toLowerCase()}" aria-pressed="${(C.coc || {})[j] === i + 1}">${'LMMJVSD'[j]}</button>`).join('')}</div></div>`).join(''), () => Object.keys(C.coc || {}).length],
    41: [7, '¿Cuántas veces a la semana comes fuera de casa?', 'Cuenta también los pedidos.', () => `<div class="qes q8">${[0, 1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" data-a="qe" data-k="fue" data-d="${n}" aria-pressed="${C.fue === n}">${n === 7 ? '7+' : n}</button>`).join('')}</div>${C.fue ? cMas(`${cLb('¿Qué sueles comer?')}${cArea('fued', 'Ej.: sushi, pizza, menú del casino')}`) : ''}`, () => C.fue != null],
    42: [7, '¿Qué día sueles juntarte o salir a comer?', 'Así lo consideramos en tu plan.', () => cDays('lib'), () => arr(C.lib).length],
    43: [7, '¿Te acomoda comprar productos protein?', 'Yogur, leche o barritas con proteína extra.', () => cOne('pro', ['Sí', 'A veces', 'No'], 'eq'), () => C.pro],
    44: [8, '¿Tomas algún suplemento?', '', () => cYn('sup') + (cSi('sup') ? cMas(`${cLb('¿Cuáles?')}${cMany('suq', CSU)}${arr(C.suq).includes('§3') ? '' : `<div class="qch">${cBt('qos', 'suq', '', '+ Otro')}</div>`}${arr(C.suq).map((x) => { const k = `sud.${cId(x)}`, de = CSU.includes(x); return `<div class="qsu"><div class="qhd"><b>${de ? x : 'Otro suplemento'}</b>${cBt('qm', 'suq', x, ic('x', 16), null, `aria-label="Quitar ${de ? x : 'este suplemento'}"`)}</div>${de ? '' : cText(`${k}.n`, '¿Cuál?')}${cText(`${k}.c`, 'Cantidad. Ej.: 5 g, 1 scoop')}${cOne(`${k}.m`, ['En la mañana', 'Antes de entrenar', 'Después de entrenar', 'En la noche'])}${cOne(`${k}.d`, ['Todos los días', 'Solo si entreno'], 'eq')}${cText(`${k}.b`, 'Marca (opcional)')}</div>`; }).join('')}`) : ''), () => C.sup],
    45: [8, '¿Cuánto tomas en un día normal?', 'Todo esto tiene cafeína.', () => `${CCF.map(([k, n, s]) => `<div class="qct"><span>${n}<small>${s}</small></span><button type="button" data-a="qta" data-k="cf.${k}" data-d="-1" aria-label="Menos ${n}">−</button><b>${cGet(`cf.${k}`) ?? '—'}</b><button type="button" data-a="qta" data-k="cf.${k}" data-d="1" aria-label="Más ${n}">+</button></div>`).join('')}<div class="qch">${cBt('qna', 'cf', '', 'No tomo nada de esto', isO(C.cf) && CCF.every(([k]) => C.cf[k] === 0))}</div>`, () => C.cf],
    46: [9, '¿Algo más que quieras contarme? <small>Opcional</small>', '', () => cArea('mas', 'Lo que creas que me ayuda a conocerte mejor', 1500, 4), () => C.mas],
  };
  // Las instrucciones y la aclaración son las del cuestionario de PrepCoach.
  const cAcl = () => '<div class="qin"><p><b>Aclaración:</b> la actividad física la llevas y planificas tú; esto solo lo necesito para estimar tu gasto calórico diario.</p></div>';
  const cPu = (L) => L.filter(Boolean).map((x) => esc(x).replace(/ /g, '\u00a0')).join(' · '), cLin = (x) => [esc(x.que.join(' + ')), cPu([x.hor, x.min, x.exi])].filter(Boolean).join('<br>'), cCar = (x) => (x.car === 'No' ? 'Sin cardio' : x.car ? `Cardio: ${cPu([x.cart, x.carm]) || 'sí'}` : '');
  const cSem = () => `<div class="qse">${DIAS.map((n, d) => { if (!arr(C.dia).includes(d)) return `<div class="qdy off"><b>${n}</b><span>Descanso</span></div>`; const x = cDv(d), f = cDf(x), v = cDn(x); return `<button type="button" class="qdy${f.length ? '' : ' ok'}" data-a="qdi" data-k="${d}" aria-haspopup="dialog"><b>${n}</b><span>${v ? `${cLin(x)}${x.car ? `<small>${cCar(x)}</small>` : ''}${f.length ? `<em>Falta: ${f.join(', ')}</em>` : ''}` : '<em>Completar</em>'}</span>${ic(f.length ? 'chevR' : 'check', 16)}</button>`; }).join('')}</div>`;
  const cAct = () => { const K = cAk(); return K.map((k, i) => { const p = `act.${k}`; return `<div class="qsu"><div class="qhd"><b>${K.length > 1 ? `Actividad ${i + 1}` : '¿Cuál?'}</b>${K.length > 1 ? cBt('qax', k, '', ic('x', 16), null, `aria-label="Quitar la actividad ${i + 1}"`) : ''}</div>${cOne(`${p}.q`, CAC)}${cGet(`${p}.q`) === 'Otra' ? cText(`${p}.o`, 'Escribe cuál', 40) : ''}${cLb('¿Qué días?')}${cDays(`${p}.d`)}${cLb('¿Cuánto dura cada vez?')}${cOne(`${p}.m`, CDU)}</div>`; }).join('') + (K.length < 3 ? `<div class="qch">${cBt('qac', 'act', '', '+ Otra actividad')}</div>` : ''); };
  const cIns = () => `<div class="qin"><p><b>Instrucciones:</b> describe <b>detalladamente</b> tu alimentación diaria, es decir, lo que comes generalmente. Toma como ejemplo lo que comiste ayer.</p><p><b>De ser posible agrega dos ejemplos de cada comida:</b> la que haces frecuentemente y otra que haces de forma menos frecuente. Agrega los horarios en que comes cada comida.</p><p class="y">${ic('check', 17)}<span><b>Lo que me ayuda:</b> «3 huevos revueltos sin aceite, 150 g de carne de vacuno en freidora de aire solo con sal».</span></p><p class="n">${ic('x', 17)}<span><b>Lo que no me ayuda:</b> «Elijo una proteína y carbohidratos».</span></p><p><b>Si tu alimentación varía mucho entre días de entrenamiento y descanso, describe ambos si puedes.</b></p></div>`;
  const cRec = () => (cMs().length ? `<p class="wel">De ser posible, agrega dos ejemplos de cada comida.</p>${cMs().map((m) => `<section class="c qme"><div class="qhd">${CME[m] ? `<h3>${CME[m][0]}</h3>` : cText(`rec.${m}.n`, 'Nombre de la comida', 40)}${cPick('qh', `rec.${m}.h`, 'clock', cGet(`rec.${m}.h`), 'Hora')}</div>${cLb('Ejemplo 1', C.nor === 'No' ? 'De tu último día normal' : 'Lo que comiste ayer')}${cArea(`rec.${m}.a`, m === 'des' ? 'Ej.: 2 rebanadas de pan integral con ½ palta y 1 café con leche descremada' : 'Qué comiste y cuánto', 380)}${cLb('Ejemplo 2', 'Otro que haces con menos frecuencia')}${cArea(`rec.${m}.b`, 'De ser posible', 380)}</section>`).join('')}` : '<div class="qin"><p>Vuelve atrás y marca al menos una comida.</p></div>');
  // Pantallas: [bloque, preguntas, contenido propio]. Solo las obligatorias impiden enviarlo.
  const CSC = [[0, [1, 2, 3]], [1, [4, 5]], [2, [6, 7, 8]], [2, [9, 10, 11]], [3, [12, 13, 14]], [3, [15, 16]], [4, [17, 18, 19], cAcl], [4, [20, 49]], [4, [22, 50]], [4, [25, 26, 27, 28]], [4, [47, 48]], [5, [29, 30], cIns], [5, [31, 32], cRec], [5, [33]], [6, [34]], [6, [35, 36]], [7, [37, 38, 39]], [7, [40, 41, 42, 43]], [8, [44, 45]], [9, [46]]];
  const COP = [5, 32, 36, 46], CMU = { 2: 'fecha de nacimiento', 3: 'sexo', 6: 'estatura', 7: 'peso', 34: 'alergias' }, cN = Object.keys(CQ).map(Number), cOn = (n) => !CQ[n][5] || CQ[n][5](), cVa = (n) => cOn(n) && !!CQ[n][4](), cSc = (s) => s[1].some(cOn), cFa = (b) => cN.filter((n) => (b == null || CQ[n][0] === b) && cOn(n) && !COP.includes(n) && !cVa(n)), cNx = (i, d) => { do i += d; while (CSC[i] && !cSc(CSC[i])); return CSC[i] ? i : null; };
  const cPct = () => { const T = cN.filter((n) => cOn(n) && !COP.includes(n)); return Math.round((T.filter(cVa).length / T.length) * 100); };
  const cEst = () => (X.vista ? 'Es una prueba: no se guarda' : X.anS === 'mal' ? 'No se pudo guardar' : X.anS === 'pend' ? (navigator.onLine ? 'Guardando…' : 'Sin internet: se enviará solo') : `${ic('check', 13)}Guardado`);
  function cueV() {
    if (X.cL === 'mal') return solo(`<h1>Tu cuestionario viene en camino</h1><p class="wel">Todavía no se puede abrir. Avísale a tu coach e inténtalo de nuevo más tarde.</p>${bt('recargar', 'Volver a intentar')}`);
    if (!X.cL) return V.carga('Cargando tu cuestionario…');
    cLee(); const fin = cFin(), v = X.cv ?? (fin ? 'fin' : 'home'), yo = esc(String(C.nom || X.cue.n || '').trim().split(/\s+/)[0]), hola = `<h1>Hola${yo ? `, ${yo}` : ''}</h1>`, pie = X.pl ? '' : '<p class="ft"><button type="button" class="lk" data-a="salir">Cerrar sesión</button></p>', ini = '<button type="button" class="lk" data-a="qgo" data-k="salir">Volver a Inicio</button>';
    if (v === 'fin') return `${top(hola)}<main class="body" id="body"><section class="c qdn"><span>${ic('check', 26)}</span><h3>¡Gracias por responder!</h3><p>${X.pl ? 'Tu coach ya tiene tus respuestas.' : 'Ya tengo lo que necesito para preparar tu plan. Aparecerá aquí cuando esté listo.'}</p><button type="button" class="bt l" data-a="qgo" data-k="rev">Revisar mis respuestas</button>${X.pl ? '<button type="button" class="bt" data-a="qgo" data-k="salir">Volver a Inicio</button>' : ''}</section>${pie}</main>`;
    if (v === 'home' || v === 'rev') {
      const rev = v === 'rev', st = cN.some((n) => ![1, 2, 3, 6, 7].includes(n) && cVa(n)) || !!an('cue-a'), mu = Object.keys(CMU).map(Number).filter((n) => cOn(n) && !cVa(n));
      return `${top(rev ? '<h1>Revisa y envía</h1>' : hola, X.pl ? ini : '')}<main class="body" id="body">${rev ? `<p class="wel">${fin ? 'Ya lo enviaste. Si cambias algo, tu coach lo recibe solo.' : 'Toca un bloque si quieres cambiar algo.'}</p>` : `<div class="qin"><p>Este cuestionario está diseñado para <b>conocer</b> tu alimentación, actividad física y objetivos. Es importante que respondas cada apartado con la mayor cantidad de datos posibles: todo eso me ayuda a desarrollar un plan nutricional adaptado a lo que necesitas.</p><p>Recuerda, no hay respuestas incorrectas. <b>Se guarda solo:</b> puedes salir y seguir después.</p></div>`}
        <section class="c"><h3 class="qh3">${rev ? 'Tus respuestas' : 'Cuéntame de ti'}</h3><div class="qix">${CBL.map((t, b) => { const f = cFa(b).length, a = cN.some((n) => CQ[n][0] === b && cVa(n)), ok = !f && a; return `<button type="button" class="${ok ? 'ok' : rev && f ? 'fa' : ''}" data-a="qgo" data-k="b${b}"><i>${ok ? ic('check', 14) : b + 1}</i><span>${t}</span><small>${ok ? '' : !f ? 'Opcional' : a || rev ? (f === 1 ? 'Falta 1' : `Faltan ${f}`) : ''}</small></button>`; }).join('')}</div></section>
        ${rev && mu.length ? `<p class="qno">Para enviarlo faltan: ${mu.map((n) => CMU[n]).join(', ')}.</p>` : ''}${rev ? (fin ? `<button type="button" class="bt" data-a="qgo" data-k="${X.pl ? 'salir' : 'fin'}">Listo</button>` : `<button type="button" class="bt" data-a="qen" ${mu.length ? 'disabled' : ''}>Enviar a mi coach</button>`) : `<button type="button" class="bt" data-a="qgo" data-k="ini">${st ? 'Continuar' : 'Comenzar'}</button>`}${rev ? '' : pie}</main>`;
    }
    const s = CSC[v], b = s[0], same = CSC.map((x, i) => i).filter((i) => CSC[i][0] === b && cSc(CSC[i])), pos = same.indexOf(v);
    return `${top(`<h1>${CBL[b]}</h1>`, '<button type="button" class="lk" data-a="qgo" data-k="home">Salir</button>')}<div class="qpr"><div>${CBL.map((_, i) => `<i style="--w:${i < b ? 100 : i > b ? 0 : Math.round(((pos + 1) / same.length) * 100)}%"></i>`).join('')}</div><small><span>Bloque ${b + 1} de ${CBL.length}${same.length > 1 ? ` · parte ${pos + 1} de ${same.length}` : ''}</span><span id="csv" role="status">${cEst()}</span></small></div>
      <main class="body" id="body">${s[2] ? s[2]() : ''}${s[1].filter((n) => cOn(n) && CQ[n][3]).map((n) => { const q = CQ[n], su = typeof q[2] === 'function' ? q[2]() : q[2]; return `<section class="c qq"><h3>${typeof q[1] === 'function' ? q[1]() : q[1]}</h3>${su ? `<p>${su}</p>` : ''}${q[3]()}</section>`; }).join('')}</main>
      <div class="qft"><button type="button" class="bt l" data-a="qgo" data-k="atras" aria-label="Atrás">${ic('chevL', 20)}</button><button type="button" class="bt" data-a="qgo" data-k="sig">${cNx(v, 1) == null ? 'Revisar y enviar' : 'Siguiente'}</button></div>`;
  }
  // En su Inicio, si el plan ya está publicado y aún no lo envía.
  function cueB() { if (!X.cue || !X.cue.on || X.cL !== 1 || cFin()) return ''; cLee(); const n = cFa().length, st = !!an('cue-a') || !!an('cue-c'); return `<button type="button" class="c rpb" data-a="qgo" data-k="home"><span class="ic" style="--m:var(--c4)">${ic('clip', 17)}</span><span><small>${st ? (n ? `Te ${n === 1 ? 'falta 1 pregunta' : `faltan ${n} preguntas`}` : 'Solo falta enviarlo') : 'Puedes responderlo por partes'}</small><b>Tu cuestionario inicial</b></span><span class="cv">${ic('chevR', 16)}</span></button>`; }
  function cGo(v) { X.cv = v; draw(); if ($('#body')) $('#body').scrollTop = 0; if (!X.vista) history.pushState({ t: X.tab, c: v }, ''); }
  // Ruedas para elegir la hora, la fecha y la estatura.
  function ruedas(t, cols, ok, fix, fin) {
    const w = document.createElement('dialog'); w.className = 'hj'; let I;
    w.innerHTML = `<div class="hh"><b>${t}</b><button type="button" data-x aria-label="Cerrar">${ic('x', 18)}</button></div><div class="qwh">${cols.map((c, i) => (c.sep ? `<em>${c.sep}</em>` : `<ul tabindex="0" role="listbox" aria-label="${c.l}" data-c="${i}" style="--c:${c.w || 84}px">${c.o.map((x, j) => `<li role="option" data-j="${j}">${x}</li>`).join('')}</ul>`)).join('')}</div><div class="qwf"><button type="button" class="bt" data-ok>Listo</button></div>`;
    document.body.append(w); w.showModal(); const U = [...w.querySelectorAll('ul')]; I = U.map((u) => cols[u.dataset.c].i);
    const mark = (q) => [...U[q].children].forEach((li, j) => li.setAttribute('aria-selected', j === I[q])), ir = (q, j, sm) => { const n = U[q].querySelectorAll('li:not([hidden])').length; j = Math.max(0, Math.min(n - 1, j)); I[q] = j; U[q].scrollTo({ top: j * 44, behavior: sm && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'instant' }); mark(q); };
    U.forEach((u, q) => { ir(q, I[q]); let tm; u.addEventListener('scroll', () => { const j = Math.round(u.scrollTop / 44); if (j !== I[q] && u.children[j]) { I[q] = j; mark(q); } clearTimeout(tm); tm = setTimeout(() => fix && fix(U, I, ir), 120); }); u.addEventListener('click', (ev) => { const li = ev.target.closest('li'); if (li) ir(q, +li.dataset.j, true); }); u.addEventListener('keydown', (ev) => { const k = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[ev.key]; if (k) { ev.preventDefault(); ir(q, I[q] + k); } if (ev.key === 'Enter') w.querySelector('[data-ok]').click(); }); });
    if (fix) fix(U, I, ir); U[0].focus({ preventScroll: true });
    w.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b && 'ok' in b.dataset) { ok(I); w.close(); } else if (b || ev.target === w) w.close(); }); w.addEventListener('close', () => { w.remove(); if (fin) fin(); });
  }
  const cHora = (k, t, d, fin) => { const [h, m] = String(cGet(k) || d).split(':').map(Number), H = Array.from({ length: 24 }, (_, i) => pad(i)), M = ['00', '15', '30', '45']; ruedas(t, [{ l: 'Hora', o: H, i: h }, { sep: ':' }, { l: 'Minutos', o: M, i: Math.round(m / 15) % 4 }], (I) => cSet(k, `${H[I[0]]}:${M[I[1]]}`), null, fin); };
  function cDia(d0, e) { // la ficha de un día: las mismas filas de la tabla semanal de PrepCoach
    const d = +d0, w = document.createElement('dialog'), otros = cDo('dia').filter((x) => x !== d), nd = (x) => DIAS[x].toLowerCase(); let cop = []; w.className = 'hj';
    const o1 = (k, O, v, c = '') => `<div class="qch ${c}">${O.map((o) => { const [x, s] = Array.isArray(o) ? o : [o]; return cBt('', k, x, `${x}${s ? `<small>${s}</small>` : ''}`, [].concat(v).includes(x)); }).join('')}</div>`;
    const pinta = () => { const x = cDv(d), Q = arr(C.que), rp = cop.filter((y) => cDn(cDv(y)) && JSON.stringify(cDv(y)) !== JSON.stringify(x));
      w.innerHTML = `<div class="hh"><b>${DIAS[d]}</b><button type="button" data-x aria-label="Cerrar">${ic('x', 18)}</button></div><div class="hl qdh">${Q.length > 1 ? cLb('Tipo de entrenamiento', 'Puedes elegir más de uno') + o1('que', Q, x.que) : Q.length ? `<p class="qti">${ic('check', 15)}${esc(Q[0])}</p>` : ''}${cLb('Hora en que empieza')}${cPick('', 'hor', 'clock', x.hor, 'Elegir hora')}${cLb('Duración')}${o1('min', CDU, x.min)}${cLb('Intensidad percibida')}${o1('exi', CEX, x.exi, 'eq')}${cLb('¿Cardio después de entrenar?')}${o1('car', ['Sí', 'No'], x.car, 'eq')}${x.car === 'Sí' ? `${cLb('¿Cuál?')}${o1('cart', CCA, x.cart)}${cLb('¿Cuánto rato?')}${o1('carm', CCM, x.carm)}` : ''}${otros.length ? cMas(`${cLb('¿Qué otros días son iguales?', 'Opcional')}<div class="qch">${otros.map((y) => cBt('', 'cop', y, DIAS[y], cop.includes(y))).join('')}${otros.length > 1 ? cBt('', 'cop', 'todos', 'Todos', cop.length === otros.length) : ''}</div>${rp.length ? `<p class="qno">Se reemplaza lo que anotaste el ${rp.map(nd).join(', ').replace(/, ([^,]*)$/, ' y $1')}.</p>` : ''}`) : ''}<button type="button" class="bt" data-ok>${cop.length ? `Listo y copiar a ${cop.length === 1 ? 'otro día' : `${cop.length} días`}` : 'Listo'}</button></div>`; };
    pinta(); w.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (ev.target === w || (b && 'x' in b.dataset)) return w.close(); if (!b) return; const { k, v } = b.dataset, x = cDv(d), y = w.querySelector('.hl').scrollTop;
      if ('ok' in b.dataset) { cop.forEach((z) => cDs(z, x)); return w.close(); }
      const otra = () => { pinta(); w.querySelector('.hl').scrollTop = y; const n = w.querySelector(`[data-k="${k}"]${v ? `[data-v="${v}"]` : ''}`); if (n) n.focus({ preventScroll: true }); };
      if (k === 'hor') { const h = DIAS.map((_, z) => cDv(z).hor).find(Boolean); if (!cSi('dif')) cDs(d, x); return cHora(`dv.${d}.hor`, DIAS[d], h || '18:00', otra); }
      if (k === 'cop') cop = v === 'todos' ? (cop.length === otros.length ? [] : otros.slice()) : cQuita(cop, +v).sort(); else cDs(d, { ...x, [k]: k === 'que' ? arr(C.que).filter((q) => cQuita(x.que, v).includes(q)) : v, ...(k === 'car' && v === 'No' ? { cart: '', carm: '' } : {}) });
      otra();
    });
    w.addEventListener('close', () => { w.remove(); draw(); foco(e); }); document.body.append(w); w.showModal();
  }
  const cPon = (e, k, v) => { cSet(k, v); draw(); foco(e); }, cQuita = (L, v) => (L.includes(v) ? L.filter((x) => x !== v) : L.concat(v));
  const AQ = {
    q1: (e) => { const { k, v } = e.dataset; cPon(e, k, cGet(k) === v && !['sex', 'ale'].includes(k) ? undefined : v); }, qm: (e) => { const { k, v } = e.dataset, L = cQuita(arr(cGet(k)), v); cPon(e, k, v === 'Nada' && L.includes(v) ? ['Nada'] : L.filter((x) => x !== 'Nada' || v === 'Nada')); },
    qd: (e) => cPon(e, e.dataset.k, cQuita(arr(cGet(e.dataset.k)), +e.dataset.d)), qe: (e) => { const { k } = e.dataset, d = +e.dataset.d; cPon(e, k, cGet(k) === d ? undefined : d); },
    qpa: (e) => { const { k } = e.dataset, v = cGet(k); cPon(e, k, v == null ? +e.dataset.i : Math.max(0, Math.round((v + +e.dataset.d) * 10) / 10)); }, qta: (e) => cPon(e, e.dataset.k, Math.max(0, Math.min(15, (cGet(e.dataset.k) ?? 0) + +e.dataset.d))),
    qna: (e) => cPon(e, 'cf', isO(C.cf) && CCF.every(([k]) => C.cf[k] === 0) ? undefined : Object.fromEntries(CCF.map(([k]) => [k, 0]))),
    qco: (e) => { const O = Object.keys(CME), L = cQuita(cMs(), e.dataset.v); cPon(e, 'com', O.filter((m) => L.includes(m)).concat(L.filter((m) => !O.includes(m)))); }, qot: (e) => { const i = ['o1', 'o2', 'o3'].find((x) => !cMs().includes(x)); if (i) cPon(e, 'com', cMs().concat(i)); }, qos: (e) => { const i = ['§1', '§2', '§3'].find((x) => !arr(C.suq).includes(x)); if (i) cPon(e, 'suq', arr(C.suq).concat(i)); },
    qh: (e) => { const { k } = e.dataset, m = k.split('.')[1]; cHora(k, m ? esc(cMn(m)) : '¿A qué hora empiezas?', CME[m] ? CME[m][1] : m ? '16:00' : '18:00', () => { draw(); foco(e); }); }, qdi: (e) => cDia(e.dataset.k, e),
    qac: () => { const K = cAk(), i = CAK.find((k) => !K.includes(k)); if (i) { if (!isO((C.act || {}).a1) && K[0] === 'a1') C.act = { ...(C.act || {}), a1: {} }; cSet(`act.${i}`, {}); draw(); } }, qax: (e) => { cSet(`act.${e.dataset.k}`); draw(); },
    qt: (e) => ruedas('¿Cuánto mides?', [{ l: 'Estatura', o: Array.from({ length: 86 }, (_, i) => `${((130 + i) / 100).toFixed(2).replace('.', ',')} m`), i: Math.max(0, Math.min(85, Math.round(C.tal || 165) - 130)), w: 150 }], (I) => cSet('tal', 130 + I[0]), null, () => { draw(); foco(e); }),
    qf: (e) => { const { k } = e.dataset, t = new Date(), nac = k === 'nac', y1 = t.getFullYear() - (nac ? 12 : 0), y0 = nac ? y1 - 78 : y1 - 5, v = cGet(k) || (nac ? [1995, 1, 1] : [y1, t.getMonth() + 1, t.getDate()]), Y = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i); let quiere = v[2] - 1, n0 = 31;
      ruedas(nac ? 'Fecha de nacimiento' : 'Fecha del InBody', [{ l: 'Día', o: Array.from({ length: 31 }, (_, i) => i + 1), i: v[2] - 1, w: 64 }, { l: 'Mes', o: MES, i: v[1] - 1, w: 130 }, { l: 'Año', o: Y, i: Math.max(0, Y.indexOf(v[0])) }], (I) => cSet(k, [Y[I[2]], I[1] + 1, Math.min(I[0] + 1, new Date(Y[I[2]], I[1] + 1, 0).getDate())]),
        (U, I, ir) => { const n = new Date(Y[I[2]], I[1] + 1, 0).getDate(); [...U[0].children].forEach((li, j) => { li.hidden = j >= n; }); if (!(I[0] === n0 - 1 && quiere > I[0])) quiere = I[0]; n0 = n; const g = Math.min(quiere, n - 1); if (g !== I[0]) ir(0, g); }, () => { draw(); foco(e); }); },
    qen: () => { const n = new Date(); anota('cue-fin', { at: `${iso(n)}T${pad(n.getHours())}:${pad(n.getMinutes())}` }); anFlush(); cGo('fin'); },
    qgo: (e) => { const k = e.dataset.k; anFlush(); cLee(); if (k === 'salir') { X.cv = null; go('inicio'); return; } if (/^b\d/.test(k)) { cGo(CSC.findIndex((s) => s[0] === +k.slice(1))); return; }
      if (k === 'ini') { const i = CSC.findIndex((s) => s[1].some((n) => cOn(n) && !COP.includes(n) && !cVa(n))); cGo(i < 0 ? 'rev' : i); return; } if (k === 'sig') { cGo(cNx(X.cv, 1) ?? 'rev'); return; } if (k === 'atras') { cGo(cNx(X.cv, -1) ?? 'home'); return; } cGo(k); },
  };

  // ---- Lista de compras ---- (X.pl.com) Los productos y cómo se compran vienen listos en la copia; aquí solo se suman las porciones de las
  // opciones elegidas y se escriben. Lo marcado, lo agregado y las opciones quedan solo en este teléfono (pcc-compras): el coach no lo ve.
  const LCP = [['casa', 'Revisa si te queda', 'home', '--mu', 'Duran varias semanas: cómpralos solo si se están acabando.'], ['des', 'Despensa', 'lcdes', '--c2'], ['pan', 'Pan', 'lcpan', '--c2'], ['fv', 'Frutas y verduras', 'lcfv', '--c3'], ['beb', 'Agua y bebidas', 'drop', '--c4'], ['lac', 'Huevos y lácteos', 'lclac', '--c1'], ['car', 'Carnes, pescados y fiambres', 'lccar', '--c5'], ['con', 'Congelados', 'lccon', '--c4'], ['sup', 'Suplementos', 'lcsup', '--c1'], ['otr', 'Otros', 'cart', '--mu']];
  const lcS = () => { const o = X.vista ? X.lcV : trae('pcc-compras', null); return { m: {}, x: [], s: {}, h: [], ...(isO(o) ? o : {}) }; }, lcG = (o) => { if (X.vista) X.lcV = o; else guarda('pcc-compras', o); };
  const LCF = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];
  const lcN = (v) => { let w = Math.floor(v + 1e-9); const f = v - w, h = LCF.find(([x]) => Math.abs(f - x) <= 0.03); if (!h) return fmt(v, 1); if (h[0] === 1) w += 1; return w ? (h[1] && h[0] !== 1 ? `${w} ${h[1]}` : `${w}`) : h[1] || '0'; };
  const lc5 = (v) => { const d = v * 5; return Math.abs(d - Math.round(d)) < 1e-6 && Math.round(d) % 5 ? fmt(v, 1) : lcN(v); }, lcW = (v, w, b) => `${b ? lc5(v) : lcN(v)} ${w[v >= 2 - 1e-9 ? 2 : v >= 1 - 1e-9 ? 1 : 0]}`;
  // Cuánto comprar de un producto para `por` porciones: lo mismo que shopQty de PrepCoach (si cambias una, cambia la otra).
  function lcQ(p, por) {
    const u = p.u, kg = (g, x) => (g >= 1000 ? `≈ ${fmt(g / 1000, 1)} ${x === 'ml' ? 'L' : 'kg'}` : ''); if (!u || !(por > 0)) return { t: '—', s: '', n: '' };
    if (u.t === 'u') { const q = u.q * por, b = Math.ceil(q - 1e-6); return { t: `${lc5(b)} ${u.w[b >= 2 ? 1 : 0]}`, s: b - q > 1e-6 ? `${q > 1 ? 'usas' : 'usa'} ${lc5(q)}`.replace('usa ', 'usas ') : '', n: u.cl ? `De ${b} ${b === 1 ? 'huevo' : 'huevos'}, o ≈ ${fmt(Math.round(q * u.cl))} g si es envasada.` : '' }; }
    if (u.t === 'r') { const m = u.g * por, g = Math.ceil(m * u.k / 10 - 1e-6) * 10; return { t: `${fmt(g)} g`, s: ['en crudo', kg(g)].filter(Boolean).join(' · '), n: `En tu menú son ${fmt(Math.round(m))} g ya ${u.p}.` }; }
    if (u.t === 'g') { const g = u.g * por; return { t: `${fmt(Math.round(g))} ${u.u}`, s: [kg(g, u.u), u.v && u.w.every((x) => x != null) ? `≈ ${lcW(Math.max(1, Math.round(u.v * por)), u.w)}` : ''].filter(Boolean).join(' · '), n: '' }; }
    return u.t === 'm' ? { t: lcW(u.v * por, u.w, u.b), s: '', n: '' } : { t: `${fmt(por, por % 1 ? 1 : 0)} × ${u.m}`, s: '', n: '' };
  }
  const lcK = (s) => String(s || '').trim().toLowerCase();
  // Comidas que se eligen: si dos tipos de día llevan las mismas opciones, se eligen una sola vez.
  function lcR(o) {
    const C = X.pl.com, L = []; C.g.forEach((g, gi) => g.r.forEach((r) => { const q = `${gi}|${r.s}|${r.o.map((x) => lcK(x.t)).join('|')}`, x = L.find((y) => y.q === q && !y.r.some((z) => z.d === r.d)); if (x) x.r.push(r); else L.push({ q, gi, n: g.n, id: r.i, r: [r] }); }));
    L.forEach((x) => { const v = arr(o.s[x.id]).map((q) => x.r[0].o.findIndex((p) => p.i === q)).filter((i) => i >= 0).sort((a, b) => a - b); x.def = x.r[0].s >= 0 ? [x.r[0].s] : []; x.own = v.length > 0 && String(v) !== String(x.def); x.sel = v.length ? v : x.def; x.dd = C.w.map((d, i) => [d, i]).filter(([d]) => x.r.some((r) => r.d === d)).map(([d], j) => [d, x.sel.length ? x.sel[j % x.sel.length] : -1]); }); return L;
  }
  const lcM = (x) => x.r[0].o.length > 1 || !x.def.length; // la persona elige: hay más de una, o el coach no marcó la principal
  function lcL(o) { // [{ k, p, por, q: cuánto comprar, gd: { comida: días }, al: reemplazos }], en el orden de las comidas
    const C = X.pl.com, I = new Map(); lcR(o).forEach((x) => x.dd.forEach(([d, i], n) => { const r = x.r.find((y) => y.d === d), op = r && r.o[i]; if (!op) return; op.l.forEach(([k, por, al]) => { const p = C.p[k]; if (!p || p.x) return; const it = I.get(k) || { k, p, por: 0, gd: {}, al: new Map() }; I.set(k, it); it.por += por; const u = `${x.gi}|${n}`; if (it.u !== u) { it.u = u; it.gd[x.gi] = (it.gd[x.gi] || 0) + 1; } arr(al).forEach(([q, w]) => it.al.set(q, (it.al.get(q) || 0) + w)); }); }));
    return [...I.values()].map((it) => { const q = lcQ(it.p, it.por), m = o.m[it.k], casa = it.p.a === 'casa'; const ok = !!m && (casa || arr(m)[0] === q.t || it.por <= arr(m)[1] + 1e-6); return { ...it, q, ok, was: m && !ok ? arr(m)[0] : '' }; }).sort((a, b) => Math.min(...Object.keys(a.gd)) - Math.min(...Object.keys(b.gd)));
  }
  const lcD = () => { const C = X.pl.com, n = C.w.reduce((t, d) => ((t[d] = (t[d] || 0) + 1), t), {}), k = Object.keys(n); return k.length > 1 ? `Para 7 días: ${k.map((d) => `${n[d]} de ${esc(X.pl.dts[d].n)}`).join(' y ')}.` : 'Para 7 días.'; };
  const lcX = (o) => o.x.map((x) => ({ ...x, mio: 1 }));
  const lcLo = (L) => [...new Set(L.map((x) => x.p.l).filter(Boolean))];
  function lcRow(x) {
    if (x.mio) return `<div class="lcr${x.ok ? ' si' : ''}"><button type="button" class="lcb" role="checkbox" aria-checked="${!!x.ok}" data-a="lcx" data-k="${esc(x.i)}"><i>${ic('check', 15)}</i><span><b>${esc(x.t)}</b></span></button><button type="button" class="lci" data-a="lcxq" data-k="${esc(x.i)}" aria-label="Quitar ${esc(x.t)}">${ic('x', 16)}</button></div>`;
    const c = x.p.a === 'casa', d = [x.p.b, x.p.f, x.p.l].filter(Boolean).map(esc).join(' · ');
    return `<div class="lcr${x.ok ? ' si' : ''}"><button type="button" class="lcb" role="checkbox" aria-checked="${x.ok}" data-a="lcm" data-k="${esc(x.k)}"><i>${ic('check', 15)}</i><span><b>${esc(x.p.n)}</b>${d ? `<small>${d}</small>` : ''}${x.p.g && /,/.test(x.p.n.replace(/\(.*?\)/g, '')) ? '<small>Elige o combina</small>' : ''}${X.lcv === 'com' && Object.keys(x.gd).length > 1 ? `<small>Incluye ${Object.keys(x.gd).slice(1).map((g) => esc(X.pl.com.g[g].n)).join(' y ')}</small>` : ''}${x.was ? `<small class="cam">Subió: antes ${esc(x.was)}</small>` : ''}</span><span class="lcq"><b>${junta(x.q.t)}</b>${(c ? ['en la semana'] : x.q.s.split(' · ').filter(Boolean)).map((t) => `<small>${t.replace(/ /g, '\u00a0')}</small>`).join('')}</span></button><button type="button" class="lci" data-a="lcd" data-k="${esc(x.k)}" aria-label="Ver detalle de ${esc(x.p.n)}">${ic('chevR', 16)}</button></div>`;
  }
  const lcSub = () => { if (!X.pl.com) return ''; const o = lcS(), L = lcL(o).concat(lcX(o)), n = L.filter((x) => !x.ok).length; return n === L.length ? '' : n ? `Te ${n === 1 ? 'falta' : 'faltan'} ${n}` : 'Compra lista'; };
  function comS() {
    const C = X.pl.com, m0 = arr(X.pl.mods).find((x) => x.k === 'compras'); if (!C) return `${head(esc((m0 && m0.n) || 'Lista de compras'))}<div class="c so">${ic('cart', 26)}<b>Tu lista viene en camino</b><span>Aparecerá aquí en cuanto tu coach publique tu menú.</span></div>`;
    const o = lcS(), L = lcL(o), E = lcX(o), T = L.length + E.length, n = L.concat(E).filter((x) => x.ok).length, R = lcR(o), var_ = R.filter(lcM), own = R.filter((x) => x.own), sin = R.filter((x) => !x.sel.length), LU = lcLo(L), lu = LU.includes(X.lcl) || X.lcl === '-' ? X.lcl : '', V = L.filter((x) => !lu || (lu === '-' ? !x.p.l : x.p.l === lu)), vieja = o.at && dif(o.at, today()) >= 6;
    const S0 = X.lcv === 'com' ? C.g.map((g, i) => ({ k: `g${i}`, n: g.n, ic: 'utensils', c: '--c4', L: V.filter((x) => Math.min(...Object.keys(x.gd)) === i) })) : LCP.map(([k, nm, i, c, s]) => ({ k, n: nm, ic: i, c, s, L: V.filter((x) => x.p.a === k) }));
    X.lcop = {}; const sec = (g) => { const h = g.L.filter((x) => x.ok).length, z = h === g.L.length, op = X.lca[g.k] ?? !z; X.lcop[g.k] = op; return `<section class="c lcs${z ? ' ya' : ''}"><button type="button" class="lch" data-a="lcab" data-k="${g.k}" data-n="${op ? 0 : 1}" aria-expanded="${op}"><span class="ic" style="--m:var(${g.c})">${ic(z ? 'check' : g.ic, 17)}</span><b>${esc(g.n)}</b><small>${z ? 'Listo' : `${h} de ${g.L.length}`}</small><span class="cv">${ic('chevR', 16)}</span></button>${op ? `${g.s ? `<p class="at">${g.s}</p>` : ''}${g.L.map(lcRow).join('')}` : ''}</section>`; };
    const sug = o.h.filter((t) => !o.x.some((x) => lcK(x.t) === lcK(t))).slice(0, 6);
    return `${head('Lista de compras', lcD())}
      ${vieja ? `<div class="c lcv"><b>¿Empiezas una compra nueva?</b><p class="wel">Tus marcas son del ${larga(o.at)}.</p><div class="lc2">${bt('lcn', 'Sí, empezar de cero')}${bt('lcs', 'Seguir con esta', 'l')}</div></div>` : ''}${X.lcu ? `<p class="av">Lista en blanco otra vez. <button type="button" class="lk" data-a="lcun">Deshacer</button></p>` : ''}
      <div class="c lcp"><div class="lct1"><div><b>${T && n === T ? '¡Compra lista!' : n ? `Te ${T - n === 1 ? 'falta' : 'faltan'} ${T - n}` : plu(T, 'producto', 'productos')}</b><small>${n ? `${n} de ${T} listos` : 'Marca lo que ya tienes en casa y lo que vas echando al carro.'}</small></div>${T && n === T ? '' : bt('lce', `${ic('lcenv', 16)} Enviar`, 'l')}</div><div class="lcg" role="progressbar" aria-label="Productos listos" aria-valuemin="0" aria-valuemax="${T}" aria-valuenow="${n}"><i style="width:${T ? (n / T) * 100 : 0}%"></i></div>${T && n === T ? bt('lcn', 'Empezar una compra nueva', 'l') : ''}</div>
      ${var_.length ? `<button type="button" class="c rpb" data-a="lco"><span class="ic" style="--m:var(--c4)">${ic('utensils', 17)}</span><span><b>${sin.length ? `Falta elegir: ${esc([...new Set(sin.map((x) => x.n))].join(', '))}` : own.length ? 'Con las opciones que elegiste' : '¿Vas a comer otras opciones?'}</b><small>${sin.length ? 'Elige qué vas a comer para sumarlo a la lista' : own.length ? `Cambiaste ${own.length === 1 ? esc(own[0].n) : `${own.length} comidas`}` : 'La lista usa la principal de cada comida'}</small></span><span class="cv">${ic('chevR', 16)}</span></button>` : ''}
      <div class="vs lcvs" role="group" aria-label="Cómo ver la lista"><button type="button" data-a="lcver" data-k="" aria-pressed="${X.lcv !== 'com'}">Por pasillo</button><button type="button" data-a="lcver" data-k="com" aria-pressed="${X.lcv === 'com'}">Por comida</button></div>
      ${LU.length > 1 ? `<div class="ot" role="group" aria-label="Dónde compras">${[['', `Todo · ${L.length}`]].concat(LU.map((l) => [l, `${l} · ${L.filter((x) => x.p.l === l).length}`]), L.some((x) => !x.p.l) ? [['-', `Sin lugar · ${L.filter((x) => !x.p.l).length}`]] : []).map(([k, t]) => `<button type="button" data-a="lclu" data-k="${esc(k)}" aria-pressed="${lu === k}">${esc(t)}</button>`).join('')}</div>` : ''}
      ${S0.filter((g) => g.L.length).map(sec).join('')}
      ${lu && lu !== '-' ? '' : `<section class="c lcs"><div class="lch"><span class="ic" style="--m:var(--mu)">${ic('lcmas', 17)}</span><b>Lo que quieras agregar</b><small>${E.length ? `${E.filter((x) => x.ok).length} de ${E.length}` : ''}</small></div>${E.map(lcRow).join('')}<form class="lcf" data-lc><input id="lcin" data-r="lc" value="${esc(X.lcn)}" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Ej.: detergente" aria-label="Agregar a la lista"><button class="bt">Agregar</button></form>${sug.length ? `<div class="lch2"><small>De compras anteriores</small>${sug.map((t) => `<button type="button" data-a="lcsug" data-k="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>` : ''}</section>`}
      ${n && n < T ? bt('lcn', 'Empezar una compra nueva', 'l') : ''}
      <p class="nt2">«En crudo»: lo que en tu menú va cocido se compra crudo, y su peso es aproximado. Lo que marcas y agregas queda solo en este teléfono.</p>`;
  }
  const lcT = () => { const o = lcS(), L = lcL(o).filter((x) => !x.ok), E = lcX(o).filter((x) => !x.ok); return [`*Lista de compras* (7 días)`].concat(LCP.map(([k, n]) => { const Q = L.filter((x) => x.p.a === k); return Q.length ? `\n*${n}*\n${Q.map((x) => `- ${x.p.n}${k === 'casa' ? '' : `: ${x.q.t}${x.q.s ? ` (${x.q.s.split(' · ').filter((t) => !/^≈ .* (kg|L)$/.test(t)).join(', ')})`.replace(' ()', '') : ''}`}${[x.p.b, x.p.f, x.p.l].filter(Boolean).length ? ` · ${[x.p.b, x.p.f, x.p.l].filter(Boolean).join(', ')}` : ''}`).join('\n')}` : ''; }).filter(Boolean), E.length ? [`\n*Además*\n${E.map((x) => `- ${x.t}`).join('\n')}`] : []).join('\n'); };
  const lcH = (t, b, f) => { const w = document.createElement('dialog'); w.className = 'hj'; w.innerHTML = `<div class="hh"><b>${t}</b><button type="button" data-x aria-label="Cerrar">${ic('x', 18)}</button></div><div class="hl lcw">${b()}</div>`; w.addEventListener('click', (ev) => { const e = ev.target.closest('button'); if (ev.target === w || (e && 'x' in e.dataset)) return w.close(); if (e && f) f(e, w, () => { const y = w.querySelector('.hl').scrollTop, k = e.dataset.k; w.querySelector('.hl').innerHTML = b(); w.querySelector('.hl').scrollTop = y; const z = k && w.querySelector(`[data-k="${CSS.escape(k)}"]`); if (z) z.focus({ preventScroll: true }); }); }); w.addEventListener('close', () => { w.remove(); draw(); }); document.body.append(w); w.showModal(); };
  function lcDet(k) { // un producto: para qué comidas es y qué comprar si no está
    const C = X.pl.com, it = lcL(lcS()).find((x) => x.k === k); if (!it) return; const p = it.p, G = Object.keys(it.gd), gr = p.g && p.a !== 'casa' && p.g !== 'HD' && X.pl.menu && X.pl.menu.gr[p.g], al = [...it.al].filter(([q]) => C.p[q]).map(([q, n]) => [C.p[q].n, lcQ(C.p[q], n)]);
    lcH(esc(p.n), () => `<div class="lcn"><b>${junta(it.q.t)}</b><span>${[it.q.s, 'para la semana'].filter(Boolean).join(' · ')}</span>${it.q.n ? `<p class="no">${it.q.n}</p>` : ''}</div>
      ${p.b || p.f || p.l ? `<h4>Qué comprar</h4>${[['Marca', p.b], ['Formato', p.f], ['Dónde', p.l]].filter((x) => x[1]).map(([a, b]) => `<div class="fd"><span>${a}</span><b>${esc(b)}</b></div>`).join('')}` : ''}
      <h4>Para qué comidas</h4>${G.map((g) => `<div class="fd"><span>${esc(C.g[g].n)}</span><b>${plu(it.gd[g], 'día', 'días')}</b></div>`).join('')}
      ${al.length ? `<h4>Si no lo encuentras</h4><p class="at">Tu plan te deja cambiarlo por uno de estos:</p>${al.map(([n, q]) => `<div class="fd"><span>${esc(n)}</span><b>${junta(q.t)}${q.s ? `<small>${junta(q.s)}</small>` : ''}</b></div>`).join('')}` : ''}
      ${gr && arr(gr.l).length ? `<h4>${al.length ? 'También sirve' : 'Si no lo encuentras'}</h4><p class="at">Cualquiera de su grupo, <i class="gc" style="background:${esc(gr.b)};color:${esc(gr.c)}">${esc(p.g)}</i>, en las mismas porciones.</p>${bt('', 'Ver el grupo', 'l', `data-gr="${esc(p.g)}"`)}` : ''}`, (e, w) => { if (e.dataset.gr) { w.close(); hoja(e.dataset.gr, '1'); } });
  }
  function lcOp() { // qué opciones va a comer esta semana; con dos o más, los días se reparten
    const O = lcS(); lcH('Qué vas a comer esta semana', () => { const R = lcR(O).filter(lcM), own = R.some((x) => x.own); return `<p class="at">Toca las opciones que vas a comer. Si eliges dos, los días se reparten. La lista se calcula de nuevo sola.</p>${R.map((x) => { const N = x.r[0].o.map((_, i) => x.dd.filter((z) => z[1] === i).length), dt = [...new Set(x.r.map((r) => r.d))]; return `<h4>${esc(x.n)}${X.pl.com.g[x.gi].r.length > 1 && dt.length < 2 ? ` <small>${esc(X.pl.dts[dt[0]].n)}</small>` : ''}</h4>${x.r[0].o.map((p, i) => `<button type="button" class="lcb lco${N[i] ? ' si' : ''}" role="checkbox" aria-checked="${N[i] > 0}" data-k="${esc(x.id)}|${i}"><i>${ic('check', 15)}</i><span><b>${esc(p.t)}</b>${i === x.r[0].s ? '<small>La principal de tu plan</small>' : ''}</span><span class="lcq"><b>${N[i] ? plu(N[i], 'día', 'días') : ''}</b></span></button>`).join('')}`; }).join('')}${own ? bt('', 'Volver a las de mi plan', 'l', 'data-k="*"') : ''}<button type="button" class="bt" data-x>Listo</button>`; },
      (e, w, otra) => { const k = e.dataset.k; if (!k) return; if (k === '*') O.s = {}; else { const [id, i] = k.split('|'), x = lcR(O).find((y) => y.id === id), s = x.sel.includes(+i) ? x.sel.filter((q) => q !== +i) : x.sel.concat(+i).sort((a, b) => a - b); if (!s.length) return; if (String(s) === String(x.def)) delete O.s[id]; else O.s[id] = s.map((q) => x.r[0].o[q].i); } lcG(O); otra(); });
  }
  const lcSet = (f, e) => { const o = lcS(); f(o); Object.assign(X.lca, X.lcop); /* lo que se completa no se cierra bajo el dedo: se pliega al volver a entrar */ if (!o.at && (Object.keys(o.m).length || o.x.some((x) => x.ok))) o.at = today(); X.lcu = null; lcG(o); draw(); if (e) foco(e); };
  const lcAdd = (t) => { X.lcn = ''; t = String(t || '').trim().slice(0, 60); if (t) lcSet((o) => { if (!o.x.some((x) => lcK(x.t) === lcK(t))) o.x.push({ i: `${Date.now().toString(36)}${o.x.length}`, t }); }); };
  const LCA = {
    lcm: (e) => { const k = e.dataset.k, it = lcL(lcS()).find((x) => x.k === k); lcSet((o) => { if (it.ok) delete o.m[k]; else o.m[k] = [it.q.t, it.por]; }, e); }, lcx: (e) => lcSet((o) => { const x = o.x.find((y) => y.i === e.dataset.k); if (x) x.ok = !x.ok; }, e), lcxq: (e) => lcSet((o) => { o.x = o.x.filter((y) => y.i !== e.dataset.k); }), lcsug: (e) => { lcAdd(e.dataset.k); },
    lcab: (e) => { X.lca[e.dataset.k] = e.dataset.n === '1'; draw(); foco(e); }, lcver: (e) => { X.lcv = e.dataset.k; draw(); foco(e); }, lclu: (e) => { X.lcl = e.dataset.k; draw(); foco(e); }, lcd: (e) => lcDet(e.dataset.k), lco: lcOp,
    lcn: () => { const o = lcS(); X.lcu = o; X.lca = {}; lcG({ s: o.s, h: [...new Set(o.x.map((x) => x.t).concat(o.h))].slice(0, 12) }); draw(); if ($('#body')) $('#body').scrollTop = 0; }, lcun: () => { if (X.lcu) lcG(X.lcu); X.lcu = null; draw(); }, lcs: () => lcSet((o) => { o.at = today(); }),
    lce: () => { const t = lcT(); lcH('Enviar la lista', () => `<p class="at">Para quien haga la compra. Va solo lo que falta: productos y cantidades, sin tu plan ni tus datos.</p><pre class="lct">${esc(t)}</pre>${X.vista ? bt('', 'Enviar por WhatsApp', '', 'data-k="wa"') : `<a class="bt" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t)}">Enviar por WhatsApp</a>`}${bt('', 'Copiar', 'l', 'data-k="co"')}`, (e) => { if (e.dataset.k === 'co') { if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { e.textContent = 'Copiada'; }, () => {}); } else if (e.dataset.k === 'wa') e.textContent = 'En su teléfono se abre WhatsApp'; }); },
  };

  const S = {
    prog, compras: comS, entr: entS, rev, sem: semS, edu: edS,
    plan() {
      const p = X.pl, M = p.menu; if (!M) return `${head('Mi plan')}<div class="c so">${ic('utensils', 26)}<b>Tu menú viene en camino</b><span>Aparecerá aquí en cuanto tu coach lo publique.</span></div>`;
      const hayP = M.dias.some((x) => x.por), hayM = M.dias.some((x) => arr(x.c).length), vp = hayP && (!hayM || X.pw === 'por');
      const D = arr(p.dts), d = X.pd || today(), i0 = diaI(d), i = X.pt != null && M.dias[X.pt] ? X.pt : i0, q = M.dias[i] || { c: [] }, mia = i === i0, sg = mia ? sigue(d, q.c) : '', w = mia && d === today() && arr(p.rg).some((x) => x.k === 'agua') ? anillos(d).find((x) => x.k === 'agua') : null, nh = q.c.filter((c) => mia && (hechas()[d] || {})[c.i] === 1).length;
      return `${head('Mi plan')}${hayP && hayM ? `<div class="vs" role="group" aria-label="Qué ver"><button type="button" data-a="pver" data-k="" aria-pressed="${!vp}">Menú</button><button type="button" data-a="pver" data-k="por" aria-pressed="${vp}">Porciones</button></div>` : ''}<div class="sm7" role="group" aria-label="Días">${Array.from({ length: 7 }, (_, n) => add(today(), n - 1)).map((x) => { const t = D[diaI(x)]; return `<button type="button" data-a="pdia" data-k="${x}" aria-pressed="${x === d}" aria-label="${larga(x)}${t ? `, ${esc(t.n)}` : ''}"><small>${x === today() ? 'Hoy' : DIAS[dow(x)].slice(0, 3)}</small><b>${pd(x).getDate()}</b><i style="background:${t ? esc(t.col) : 'none'}"></i></button>`; }).join('')}</div>
      <div class="pt"><b>${d === today() ? 'Hoy' : d === add(today(), -1) ? 'Ayer' : d === add(today(), 1) ? 'Mañana' : DIAS[dow(d)]} toca ${esc(D[i0] ? D[i0].n : '')}</b><small>${vp ? '' : nh ? `${nh} de ${q.c.length} listas` : `${q.c.length} comidas`}</small></div>
      ${D.length > 1 ? `<div class="ot tp" role="group" aria-label="Tipo de día">${D.map((t, n) => (arr((M.dias[n] || {}).c).length || (M.dias[n] || {}).por ? `<button type="button" data-a="ptipo" data-k="${n}" aria-pressed="${n === i}"><i style="background:${esc(t.col)}"></i>${esc(t.n)}</button>` : '')).join('')}</div>` : ''}
      ${mia ? '' : `<p class="av">Estás mirando ${vp ? 'las porciones' : 'el menú'} de ${esc(D[i].n)}. ${d === today() && (i === p.tr || i === p.re) ? `Si hoy te tocó ese día, <button type="button" class="lk" data-a="cambia" data-k="${i}">úsalo hoy</button>.` : ''}</p>`}
      ${vp ? porciones(q.por) : q.c.map((c) => comida(c, d, sg, mia)).join('') || '<p class="wel">Este día aún no tiene menú.</p>'}
      ${vp ? '' : `${q.ag ? `<div class="c ag"><span class="ic" style="--m:var(--c4)">${ic('drop', 17)}</span><span><b>Agua</b>${w ? `<strong>${unid('agua', w.v)} <small>/ ${unid('agua', w.g)} L</small></strong>` : ''}<span>${esc(q.ag[0])} ${esc(q.ag[1])}</span></span>${w ? '<button type="button" class="va" data-a="vaso" aria-label="Sumar un vaso de agua">+ vaso</button>' : ''}</div>` : ''}
      ${arr(M.sup).length ? `<div class="c"><div class="h"><b>Suplementos</b></div>${M.sup.map((s) => `<div class="su"><b>${esc(s.n)}</b><span>${[s.d, s.m].filter(Boolean).map(esc).join(' · ')}</span>${s.c || s.t ? `<small>${[s.c, s.t].filter(Boolean).map(esc).join(' ')}</small>` : ''}</div>`).join('')}</div>` : ''}
      ${q.nt ? `<div class="c"><div class="h"><b>Notas del día</b></div><p class="no">${esc(q.nt)}</p></div>` : ''}`}`;
    },
    inicio() {
      const p = X.pl, t = dia(today()), A = p.hoy ? anillos(today()) : [], c = p.cita && arr(p.citas).filter((x) => x.f >= today()).sort((a, b) => (a.f + a.h < b.f + b.h ? -1 : 1))[0], n = p.racha ? racha() : 0, all = A.length && A.every((x) => x.v >= x.g);
      return `${head(`Hola, ${esc(p.nombre)}`, esc(noR('peso') ? p.hi.replace('registrar tu peso', 'anotar tu día') : p.hi))}${cueB()}${cmIni()}${pasos1()}${coach()}${revB()}${c ? citaC({ ...c, t0: 'Próxima cita' }) : ''}
      ${A.length ? `<button type="button" class="c hoy" data-a="hoy"><span class="h"><b>Hoy</b>${t && p.dts.length > 1 ? `<span class="dt"><i style="background:${esc(t.col)}"></i>${esc(t.n)}</span>` : ''}<span class="go">Anotar ›</span></span>
        <span class="rg">${rings(A)}<span class="lg">${A.map((x) => `<span><i style="background:var(${RC[x.k] || '--c4'})"></i><span>${esc(x.n)}</span><b>${unid(x.k, x.v)}<small> / ${x.k === 'pasos' ? metaP(today()).replace(' a ', '–') : unid(x.k, x.g)}${x.k === 'agua' ? ' L' : ''}</small></b></span>`).join('')}</span></span>
        <span class="st">${p.racha && n ? `${ic('flame', 15)}<span><b>Llevas ${n === 1 ? '1 día' : `${n} días seguidos`}.</b> ${all ? 'Hoy ya cerraste tus anillos.' : 'Cierra tus anillos y sumas otro.'}</span>` : `<span>${all ? 'Cerraste tus anillos de hoy.' : `Cierra ${A.length === 1 ? 'tu anillo' : 'tus anillos'} antes de terminar el día.`}</span>`}</span></button>` : ''}
      ${(() => { const w = proxRep(); return w ? `<button type="button" class="c rpb" data-a="ir" data-k="rep"><span class="ic" style="--m:var(--c3)">${ic('cal', 17)}</span><span><small>Tu próximo reporte</small><b>${w === today() ? 'Hoy' : w === add(today(), 1) ? 'Mañana' : larga(w)}</b></span><span class="cv">${ic('chevR', 16)}</span></button>` : ''; })()}
      <div class="gr">${arr(p.mods).map((m) => `<button type="button" class="c m" data-a="ir" data-k="${esc(m.k)}"><span class="ic" style="--m:var(${m.c})">${ic(m.ic, 17)}</span><b>${esc(m.n)}</b><span>${esc(m.k === 'reg' && noR('peso') ? 'Cómo estuvo tu día' : (m.k === 'entr' && EN() && enSub()) || (m.k === 'compras' && lcSub()) || m.s)}</span></button>`).join('')}</div>
      <p class="ft"><button type="button" class="lk" data-a="ir" data-k="privacidad">Privacidad y condiciones</button></p>`;
    },
    reg() {
      const d = X.d, p = X.pl, t = dia(d), A = anillos(d).filter((x) => x.k !== 'pasos'), v = (k) => val(d, k), n1 = (k) => { const x = v(k); return x == null ? '' : String(x).replace('.', ','); };
      const co = noR('ham') ? [] : arr(t && t.co);
      return `${head('Mis registros')}<div class="dn"><button type="button" data-a="dia" data-k="-1" aria-label="Día anterior" ${d <= add(today(), -30) ? 'disabled' : ''}>${ic('chevL')}</button><span><b>${lbl(d)}</b>${larga(d)}</span><button type="button" data-a="dia" data-k="1" aria-label="Día siguiente" ${d >= today() ? 'disabled' : ''}>${ic('chevR')}</button></div>
      ${noR('peso') && noR('pasos') ? '' : `<div class="c">${noR('peso') ? '' : `<label class="fl"><span><b>Peso</b><small>${arr(p.pesa).includes(dow(d)) ? 'Hoy te toca pesarte: ' : ''}en ayunas, después de ir al baño</small></span><span class="in"><input data-r="peso" inputmode="decimal" autocomplete="off" value="${esc(n1('peso'))}" placeholder="—" aria-label="Peso en kilos"><i>kg</i></span></label>`}
      ${noR('pasos') ? '' : `<label class="fl"><span><b>Pasos</b><small>los del día completo</small>${metaP(d) ? `<small class="mpa">Tu meta: <b>${metaP(d)}</b>${p.pp ? `<br>${esc(p.pp)}` : ''}</small>` : ''}</span><span class="in"><input data-r="pasos" inputmode="numeric" autocomplete="off" value="${esc(n1('pasos'))}" placeholder="—" aria-label="Pasos del día"><i>pasos</i></span></label>`}</div>`}
      ${A.length ? `<div class="c"><div class="h"><b>Tu día</b>${t && p.dts.length > 1 ? `<span class="dt"><i style="background:${esc(t.col)}"></i>${esc(t.n)}</span>` : ''}</div>${A.map((x) => `<div class="fl"><span><b>${esc(x.n)}</b><small>meta: ${unid(x.k, x.g)}${x.k === 'agua' ? ' L · cada toque, 1 vaso' : ''}</small></span><span class="stp"><button type="button" data-a="paso" data-k="${esc(x.k)}" data-d="-1" aria-label="Quitar ${esc(x.n)}" ${x.v > 0 ? '' : 'disabled'}>−</button><b class="${x.v >= x.g ? 'full' : ''}" aria-live="polite">${unid(x.k, x.v)}${x.k === 'agua' ? ' L' : ''}</b><button type="button" data-a="paso" data-k="${esc(x.k)}" data-d="1" aria-label="Sumar ${esc(x.n)}">+</button></span></div>`).join('')}</div>` : ''}
      <div class="c"><div class="fl"><span><b>¿Entrenaste?</b></span><span class="yn">${[['si', 'Sí'], ['no', 'No']].map(([k, l]) => `<button type="button" data-a="entreno" data-k="${k}" aria-pressed="${v('entreno') === k}">${l}</button>`).join('')}</span></div>
      ${noR('esc') ? '' : ESC.map(([k, l, s]) => `<div class="sc"><span><b>${l}</b><small>${s}</small></span><span class="sb" role="group" aria-label="${l}">${[0, 1, 2, 3, 4, 5].map((i) => `<button type="button" data-a="esc" data-k="${k}" data-d="${i}" aria-pressed="${v(k) === i}">${i}</button>`).join('')}</span></div>`).join('')}</div>
      ${co.length ? `<div class="c"><div class="h"><b>Hambre después de las comidas</b></div><p class="at">${t && p.dts.length > 1 ? `Comidas de tu día de ${esc(t.n)}. ` : ''}Toca una y elige cómo quedaste.</p>${co.map(([, n, h], q) => hamB(d, q + 1, n, h)).join('')}</div>` : ''}
      ${perC(d)}
      <div class="c" id="nota"><label class="nt"><b>Nota para tu coach</b><textarea data-r="nota" rows="3" maxlength="1000" placeholder="Digestión, ánimo, algo que quieras contar…">${esc(v('nota') || '')}</textarea></label><p class="at cmt">Tu coach lee tus notas y te responde aquí.</p>${cmR(`n-${d}`)}${cmAnt(d)}</div>${finC(d)}<p class="sv" id="sv" role="status"></p>`;
    },
    citas() {
      const L = arr(X.pl.citas).slice().sort((a, b) => (a.f + a.h < b.f + b.h ? -1 : 1)), N = L.filter((c) => c.f >= today()), O = L.filter((c) => c.f < today()).reverse();
      return `${head('Mis citas')}${N.length ? N.map((c) => citaC({ ...c, t0: 'Próxima' })).join('') : '<p class="wel">No tienes citas por venir.</p>'}${O.length ? `<h2>Anteriores</h2><div class="past">${O.map((c) => citaC(c)).join('')}</div>` : ''}`;
    },
    ajustes() {
      const cl = document.documentElement.dataset.tema === 'claro', sa = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      return `${head('Ajustes')}<div class="c"><div class="fl"><span><b>Tema</b></span><span class="yn">${[['oscuro', 'Oscuro'], ['claro', 'Claro']].map(([k, l]) => `<button type="button" data-a="tema" data-k="${k}" aria-pressed="${(k === 'claro') === cl}">${l}</button>`).join('')}</span></div></div>
      ${sa ? '' : `<div class="c"><b>Déjala como una app</b>${X.inst ? `<p class="wel">Tendrás su ícono en la pantalla de inicio.</p>${bt('instalar', 'Instalar')}` : ios ? '<ol class="ol"><li>Abre esta página en Safari.</li><li>Toca Compartir.</li><li>Elige «Agregar a inicio».</li></ol>' : '<ol class="ol"><li>Abre esta página en Chrome.</li><li>Toca el menú ⋮.</li><li>Elige «Instalar app» o «Agregar a la pantalla principal».</li></ol>'}</div>`}
      ${X.cue && cFin() ? `<div class="c"><b>Cuestionario inicial</b><p class="wel">Si algo cambió, corrígelo aquí: tu coach lo recibe solo.</p>${bt('qgo', 'Ver mis respuestas', 'l', 'data-k="rev"')}</div>` : ''}
      <div class="c"><b>Tu cuenta</b><p class="wel">${esc(mail())}</p>${bt('salir', 'Cerrar sesión', 'l')}</div><p class="ft"><button type="button" class="lk" data-a="ir" data-k="privacidad">Privacidad y condiciones</button></p>`;
    },
    rep: repS,
    privacidad: () => `${head('Privacidad y condiciones')}<div class="pv">${PRIV}</div>`,
  };
  const pronto = (k) => { const m = arr(X.pl.mods).concat(arr(X.pl.tabs)).find((x) => x.k === k); return `${head(esc((m && m.n) || 'Muy pronto'))}<div class="c so">${ic((m && m.ic) || 'clock', 26)}<b>Muy pronto</b><span>Estamos preparando esta parte. Mientras tanto, revisa el documento que te envió tu coach.</span></div>`; };

  function draw() { const y = $('#body') ? $('#body').scrollTop : 0, k = X.v + X.tab + X.d + (X.tab === 'edu' ? X.eg : '') + (X.cv ?? ''), same = draw.k === k; draw.k = k; R.innerHTML = draw.h = (V[X.v] || V.carga)(); if (same && $('#body')) $('#body').scrollTop = y; estado(); anE(); aviNueva(); }
  // Llegaron datos: se redibuja, salvo que esté escribiendo (al salir del campo se pone al día).
  // Tampoco mientras tiene el dedo en la pantalla (se perdería ese toque) ni, en el cuestionario, si se vería igual.
  function soft() {
    const a = document.activeElement; if (a && a.dataset && a.dataset.r) { estado(); X.late = true; return; } if (X.dw) { X.sf = 1; return; }
    if ((X.cv != null || X.v === 'sinplan') && (V[X.v] || V.carga)() === draw.h) { anE(); return; } draw();
  }
  R.addEventListener('pointerdown', () => { X.dw = 1; }); ['pointerup', 'pointercancel'].forEach((t) => addEventListener(t, () => { X.dw = 0; if (X.sf) { X.sf = 0; setTimeout(soft, 60); } }));
  function estado() { const e = $('#sv'); if (e) { e.textContent = X.vista ? 'Vista previa: lo que anotes aquí no se guarda.' : X.st === 'mal' ? 'No se pudo guardar. Revisa tu internet e inténtalo de nuevo.' : X.st === 'pend' ? (navigator.onLine ? 'Guardando…' : 'Sin internet: se enviará solo cuando vuelva.') : Object.keys(reg(X.d)).length ? 'Guardado. Tu coach ya lo puede ver.' : 'Se guarda solo mientras anotas.'; e.className = 'sv' + (X.st === 'mal' ? ' mal' : ''); } }

  const ERR = (e) => { const c = (e && e.code) || ''; return /popup-closed|cancelled-popup/.test(c) ? 'Se cerró la ventana de Google antes de terminar.' : /popup-blocked|operation-not-supported/.test(c) ? 'Tu navegador bloqueó la ventana de Google. Entra con correo y clave.' : /invalid-credential|wrong-password|user-not-found/.test(c) ? 'El correo o la clave no coinciden.' : /email-already-in-use/.test(c) ? 'Ese correo ya tiene cuenta. Entra con tu clave o con Google.' : /weak-password/.test(c) ? 'Usa una clave más larga.' : /invalid-email/.test(c) ? 'Revisa el correo.' : /too-many-requests/.test(c) ? 'Hubo muchos intentos. Espera unos minutos.' : /network/.test(c) ? 'Sin conexión: inténtalo cuando haya internet.' : /operation-not-allowed/.test(c) ? 'Esta forma de entrar aún no está activada. Avísale a tu coach.' : 'No se pudo completar. Inténtalo de nuevo.'; };
  async function run(f) { X.busy = true; X.err = ''; X.msg = ''; draw(); try { await f(); } catch (e) { console.warn(e.code || e); X.err = ERR(e); } X.busy = false; draw(); }
  const go = (k) => { X.tab = k; X.lca = {}; X.lcu = null; draw(); if ($('#body')) $('#body').scrollTop = 0; };
  const A = {
    recargar: () => location.reload(), nueva: async (e) => { e.disabled = true; e.textContent = 'Actualizando…'; await flush(); anFlush(); await Promise.all([fetch('./', { cache: 'no-cache' }).catch(() => {}), db && Promise.race([fs.waitForPendingWrites(db).catch(() => {}), new Promise((r) => setTimeout(r, 1500))])]); location.reload(); }, ir: (e) => { if (X.st !== 'mal') flush(); anFlush(); if (e.dataset.k === 'edu') X.eg = ''; if (e.dataset.k === 'reg') X.d = today(); go(e.dataset.k); if (!X.vista) history.pushState({ t: e.dataset.k }, ''); }, hoy: () => { X.d = today(); go('reg'); if (!X.vista) history.pushState({ t: 'reg' }, ''); },
    modo: (e) => { X.mode = e.dataset.k; X.err = X.msg = ''; draw(); },
    google: () => run(async () => { const p = new au.GoogleAuthProvider(), m = window.PC_FB_EMU; if (m && m.email) { await au.signInWithCredential(auth, au.GoogleAuthProvider.credential(JSON.stringify({ sub: 'u-' + m.email, email: m.email, email_verified: true }))); return; } p.setCustomParameters({ prompt: 'select_account' }); await au.signInWithPopup(auth, p); }),
    yaverifique: () => run(async () => { await X.user.reload(); if (!auth.currentUser.emailVerified) { X.err = 'Todavía no aparece confirmado. Abre el enlace del correo.'; return; } await auth.currentUser.getIdToken(true); X.user = auth.currentUser; X.v = 'carga'; ficha(); }),
    reenviar: () => run(async () => { await au.sendEmailVerification(auth.currentUser); X.msg = 'Listo, lo enviamos de nuevo.'; }),
    aceptar: () => { if (!$('#ok').checked) { X.err = 'Marca la casilla para continuar.'; draw(); return; } run(async () => { await fs.setDoc(ref('acuerdo', ACUERDO), { at: fs.serverTimestamp(), texto: 'privacidad-2026-12' }); }); },
    salir: async () => { await flush(); anFlush(); stop(); X.mode = 'entrar'; X.tab = 'inicio'; X.err = X.msg = ''; await au.signOut(auth); try { ['pcc-hecho', 'pcc-ini', 'pcc-leido', 'pcc-leidoc', 'pcc-compras'].forEach((k) => localStorage.removeItem(k)); } catch { /* bloqueado */ } try { await fs.terminate(db); await fs.clearIndexedDbPersistence(db); } catch { /* otra pestaña abierta */ } location.reload(); }, // no deja sus datos en este equipo
    tema: (e) => { document.documentElement.dataset.tema = e.dataset.k; if (!X.vista) lsS('pcc-tema', e.dataset.k); const m = $('meta[name=theme-color]'); if (m) m.content = e.dataset.k === 'claro' ? '#f4f4f2' : '#0e0e10'; draw(); },
    instalar: async () => { const i = X.inst; X.inst = null; i.prompt(); await i.userChoice.catch(() => 0); draw(); },
    pgv: (e) => { X.gv = e.dataset.k; X.gs = null; draw(); foco(e); }, pge: (e) => { X.gv = ''; X.gs = +e.dataset.k; draw(); $('#body').scrollTop = 0; }, psem: (e) => { X.gt = !X.gt; draw(); foco(e); }, pper: (e) => { X.gm = !X.gm; draw(); foco(e); }, pesc: (e) => { X.ge = X.ge === e.dataset.k ? '' : e.dataset.k; draw(); foco(e); },
    pver: (e) => { X.pw = e.dataset.k; draw(); foco(e); },
    pdia: (e) => { X.pd = e.dataset.k; X.pt = null; X.pa = {}; draw(); foco(e); }, ptipo: (e) => { X.pt = +e.dataset.k; X.pa = {}; draw(); foco(e); },
    cambia: (e) => { const p = X.pl, n = +e.dataset.k; put(today(), 'entreno', n === p.tr ? 'si' : n === p.re ? 'no' : null); X.pt = null; draw(); },
    abre: (e) => { X.pa[e.dataset.k] = e.dataset.n === '1'; draw(); const n = R.querySelector(`.mh[data-k="${CSS.escape(e.dataset.k)}"]`); if (n) n.focus({ preventScroll: true }); },
    opc: (e) => { X.pa[e.dataset.k] = true; X.po[e.dataset.k] = +e.dataset.n; draw(); foco(e); }, reemp: (e) => { const k = e.dataset.k; X.ra = X.ra === k ? '' : k; draw(); foco(e); }, reel: (e) => { const k = e.dataset.k; X.ps[k] = +e.dataset.n; X.ra = ''; draw(); const b = [...R.querySelectorAll('.rb')].find((x) => x.dataset.k === k); if (b) b.focus({ preventScroll: true }); },
    elige: (e) => { const k = e.dataset.k, n = +e.dataset.n; if (X.ps[k] === n) delete X.ps[k]; else X.ps[k] = n; draw(); foco(e); },
    comi: (e) => { const d = X.pd || today(), k = e.dataset.k, M = X.pl.menu, c = M.dias[diaI(d)].c.find((x) => x.i === k), was = (hechas()[d] || {})[k], on = !was, rk = M.pg ? 'por' : 'com', r = anillos(d).find((x) => x.k === rk), u = M.pg ? c.p || 0 : 1;
      marca(d, k, on ? 1 : 0); if (r && u && was !== 2) put(d, rk, Math.max(0, Math.min(on ? Math.max(r.g, r.v) : 99, Math.round((r.v + (on ? u : -u)) * 100) / 100)), true); X.pa = {}; draw(); if (on && hp(d, k) && !ham(d, hp(d, k))) hojaH(d, hp(d, k)); },
    leidoC: (e) => { X.leidoC = e.dataset.k; guarda('pcc-leidoc', X.leidoC); draw(); }, leido: (e) => { X.leido = e.dataset.k; guarda('pcc-leido', X.leido); draw(); }, inioff: () => { X.ini.off = 1; guarda('pcc-ini', X.ini); draw(); }, agc: () => { X.ini.cal = 1; guarda('pcc-ini', X.ini); },
    rq: (e) => { const L = arr(X.rq[e.dataset.k]), v = e.dataset.n; X.rq[e.dataset.k] = L.includes(v) ? L.filter((x) => x !== v) : v === 'nada' ? ['nada'] : L.filter((x) => x !== 'nada').concat(v); draw(); foco(e); }, rqok: () => { anota(`rev-${rvK() || add(lunes(today()), -7)}`, X.rq); anFlush(); X.rq = {}; draw(); $('#body').scrollTop = 0; },
    guia: (e) => { X.eg = e.dataset.k; go('edu'); if (!X.vista) history.pushState({ t: 'edu', g: X.eg }, ''); },
    otra: (e) => { const d = X.pd || today(), k = e.dataset.k; marca(d, k, 2); X.pa = {}; draw(); if (hp(d, k) && !ham(d, hp(d, k))) hojaH(d, hp(d, k)); },
    fin: () => { const n = new Date(); put(X.d, 'fin', `${pad(n.getHours())}:${pad(n.getMinutes())}`); flush(); setTimeout(() => { draw(); const f = $('#fin'); if (f) f.scrollIntoView({ block: 'center' }); }, 0); },
    reabrir: () => { put(X.d, 'fin', null); draw(); },
    falta: (e) => { const k = e.dataset.k, q = { peso: '[data-r=peso]', pasos: '[data-r=pasos]', entreno: '[data-a=entreno]', ham: '[data-a=ham]' }[k] || `[data-a=esc][data-k=${(ESC.find(([z]) => val(X.d, z) == null) || ['adh'])[0]}]`, n = R.querySelector(q); if (n) { n.scrollIntoView({ block: 'center' }); n.focus({ preventScroll: true }); } },
    rmes: (e) => { const [y, m] = (X.rm || today().slice(0, 7)).split('-').map(Number), d = new Date(y, m - 1 + +e.dataset.k, 1); X.rm = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; draw(); foco(e); },
    ics: () => { const ev = evento(); if (!ev) return; A.agc(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ev.ics], { type: 'text/calendar' })); a.download = 'mis-reportes.ics'; document.body.append(a); a.click(); a.remove(); },
    medir: () => { X.mo = X.d; draw(); const n = R.querySelector('[data-r="per"]'); if (n) n.focus({ preventScroll: true }); },
    ham: (e) => hojaH(e.dataset.d, +e.dataset.k),
    vaso: (e) => { const g = (anillos(today()).find((q) => q.k === 'agua') || {}).g || 0, x = ani(today(), 'agua'); put(today(), 'agua', x < g && x + 200 > g ? g : Math.min(15000, x + 200), true); draw(); foco(e); },
    grupo: (e) => hoja(e.dataset.k, e.dataset.n),
    dia: (e) => { flush(); X.d = add(X.d, +e.dataset.k); draw(); },
    paso: (e) => { const k = e.dataset.k, up = +e.dataset.d > 0, st = k === 'agua' ? 200 : 1, x = ani(X.d, k), g = (anillos(X.d).find((q) => q.k === k) || {}).g || 0;
      const v = Math.max(0, Math.min(k === 'agua' ? 15000 : 99, up ? (x < g && x + st > g ? g : x + st) : (Math.ceil(x / st) - 1) * st)); // de a uno, sin saltarse la meta (p. ej., 6,5 porciones)
      put(X.d, k, v, true); draw(); foco(e); },
    entreno: (e) => { const k = e.dataset.k; put(X.d, 'entreno', val(X.d, 'entreno') === k ? null : k); draw(); foco(e); },
    esc: (e) => { const n = +e.dataset.d; put(X.d, e.dataset.k, val(X.d, e.dataset.k) === n ? null : n); draw(); foco(e); },
  };
  // Cambiar un alimento por otro de su grupo (Población general): la lista de Intercambio de porciones de ese grupo.
  function hoja(k, n) {
    const g = X.pl.menu.gr[k], w = document.createElement('dialog'), una = !n || n === '1'; w.className = 'hj';
    w.innerHTML = `<div class="hh"><span class="gc" style="background:${esc(g.b)};color:${esc(g.c)}">${esc(k)}</span><b>${esc(g.n)}</b><button type="button" aria-label="Cerrar">${ic('x', 18)}</button></div>
      <p>${una ? 'Tu comida lleva <b>1 porción</b>. Puedes cambiarla por <b>una</b> de estas:' : `Tu comida lleva <b>${esc(n)} porciones</b>. Cada cantidad de esta lista es <b>1 porción</b>: ${/^\d+$/.test(n) ? `suma ${esc(n)}, iguales o distintas` : `multiplícala por ${esc(n)}`}.`}</p><div class="hl">${g.l.map(([a, q]) => `<div class="fd"><span>${esc(a)}</span><b>${junta(q)}</b></div>`).join('')}</div>`;
    w.addEventListener('click', (ev) => { if (ev.target === w || ev.target.closest('button')) w.close(); }); w.addEventListener('close', () => w.remove()); document.body.append(w); w.showModal();
  }
  // En la vista previa, entrar, aceptar y salir se recorren igual, sin cuentas ni correos de verdad.
  const paso = (v, m = '') => { X.v = v; X.err = ''; X.msg = m; draw(); };
  Object.assign(A, AE, AQ, LCA);
  const AV = { google: () => paso('aceptar'), yaverifique: () => paso('aceptar'), reenviar: () => paso('verificar', 'Listo, lo enviamos de nuevo.'), aceptar: () => { if (!$('#ok').checked) { X.err = 'Marca la casilla para continuar.'; draw(); } else { X.tab = 'inicio'; paso('app'); } }, salir: () => { X.mode = 'entrar'; paso('entrar'); }, instalar: () => {}, recargar: () => {} };
  const foco = (e) => { const s = Object.entries(e.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join(''), n = $(s); if (n) n.focus({ preventScroll: true }); };
  R.addEventListener('click', (ev) => { const e = ev.target.closest('[data-a]'); if (!e) return; const f = (X.vista && AV[e.dataset.a]) || A[e.dataset.a]; if (f) f(e); });
  R.addEventListener('submit', (ev) => { ev.preventDefault(); if ('lc' in ev.target.dataset) { lcAdd($('#lcin').value); const i = $('#lcin'); if (i) i.focus(); return; } const f = ev.target, m = f.mail.value.trim(), p = f.pass ? f.pass.value : ''; X.mail = m; if (!m || (f.pass && !p)) { X.err = 'Completa los datos.'; draw(); return; }
    if (X.mode === 'crear' && p.length < 8) { X.err = 'La clave debe tener al menos 8 caracteres.'; draw(); return; }
    if (X.vista) { const o = X.mode === 'olvido'; if (o) X.mode = 'entrar'; paso(o ? 'entrar' : X.mode === 'crear' ? 'verificar' : 'aceptar', o ? 'Si ese correo tiene cuenta, te llegará un enlace.' : ''); return; }
    run(async () => { if (X.mode === 'crear') { const c = await au.createUserWithEmailAndPassword(auth, m, p); await au.sendEmailVerification(c.user); } else if (X.mode === 'olvido') { await au.sendPasswordResetEmail(auth, m); X.mode = 'entrar'; X.msg = 'Si ese correo tiene cuenta, te llegará un enlace.'; } else await au.signInWithEmailAndPassword(auth, m, p); }); });
  R.addEventListener('input', (ev) => { const e = ev.target, k = e.dataset.r; if (k === 'lc') { X.lcn = e.value; return; } if (k === 'cue') { const L = e.dataset.n, v = L ? cPn(e.value) : e.value; cSet(e.dataset.k, v); if (L) { const [lo, hi] = L.split('|').map(Number), p = e.closest('.qnu').nextElementSibling; p.hidden = v === undefined || (v >= lo && v <= hi); } return; }
    if (k === 'rq') { X.rq[e.dataset.k] = e.value; const b = R.querySelector('[data-a=rqok]'); if (b) b.disabled = !Object.values(X.rq).some((v) => v && v.length); return; } if (!k) return; if (k === 'entn') { enPut(X.ek, '', (o) => { o.nota = e.value.slice(0, 500); }); return; }
    if (k === 'ent') { const it = enIt(e.dataset.i), n = +e.dataset.n, q = e.dataset.k, v = num(e.value), bad = e.value.trim() !== '' && (v === null || v < (q === 'r' ? 0 : -200) || v > (q === 'r' ? 100 : 700)); e.classList.toggle('mal', bad); if (!bad) { enPut(X.ek, it.i, (o) => { o.ex = o.ex || it.x; const a = o[`a${n}`] = { ...(isO(o[`a${n}`]) ? o[`a${n}`] : {}) }; if (v === null) delete a[q]; else a[q] = q === 'r' ? Math.round(v) : Math.round(v * 100) / 100; if (q === 'r' && v !== null && num(a.kg) == null) { const P2 = vezA(it, X.ek), g = gris(it, enI(X.ek, it.i), n, P2, sube(it, P2)); if (g.kg != null) { a.kg = g.kg; const c = R.querySelector(`[data-r=ent][data-k=kg][data-i="${CSS.escape(it.i)}"][data-n="${n}"]`); if (c) c.value = kgT(g.kg); } } if (!Object.keys(a).length || (q === 'r' && v === null)) delete o[`a${n}`]; }); X.ea = { [it.i]: true }; enMide(); const b = R.querySelector(`.sk[data-k="${CSS.escape(it.i)}"][data-n="${n}"]`); if (b) b.classList.toggle('si', hechaS(enI(X.ek, it.i), n)); X.late = true; } return; }
    if (k === 'nota') { put(X.d, k, e.value.slice(0, 1000)); return; }
    if (k === 'per') { const v = num(e.value), bad = e.value.trim() !== '' && (v === null || v < 10 || v > 250); e.classList.toggle('mal', bad); if (!bad) put(X.d, e.dataset.k, v === null ? null : Math.round(v * 10) / 10, 'per'); return; }
    const t = k === 'pasos' ? e.value.replace(/[.\s]/g, '') : e.value, v = num(t), L = LIM[k], bad = t.trim() !== '' && (v === null || v < L[0] || v > L[1]); e.classList.toggle('mal', bad); if (!bad) put(X.d, k, v === null ? null : k === 'pasos' ? Math.round(v) : Math.round(v * 100) / 100); });
  R.addEventListener('focusout', (ev) => { if (ev.target.dataset && ev.target.dataset.r) setTimeout(() => { if (X.late && !(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.r)) { X.late = false; draw(); } }, 200); });
  R.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter' || (ev.target.dataset || {}).r !== 'ent') return; ev.preventDefault(); const Q = [...R.querySelectorAll('[data-r=ent]')], n = Q[Q.indexOf(ev.target) + 1]; if (n) { n.focus(); n.select(); } else ev.target.blur(); });
  // Gráficos del progreso: al tocar o deslizar, el día más cercano. Se dibujan al ancho real: si cambia, de nuevo.
  R.addEventListener('pointermove', gToca); R.addEventListener('pointerdown', gToca); R.addEventListener('pointerleave', gSale);
  let W0 = innerWidth; addEventListener('resize', () => { ancho(); if (W0 !== innerWidth) { W0 = innerWidth; if (X.v === 'app' && X.tab === 'prog') draw(); } });
  addEventListener('popstate', (e) => { const s = e.state || {}; X.eg = s.g || ''; X.cv = s.c ?? null; if (X.v === 'app') go(s.t || 'inicio'); else if (X.v === 'sinplan') { draw(); if ($('#body')) $('#body').scrollTop = 0; } });
  const inst = () => { if (!X.ini.inst) { X.ini.inst = 1; guarda('pcc-ini', X.ini); } }; addEventListener('appinstalled', inst); if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) inst();
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); X.inst = e; if (X.tab === 'ajustes') draw(); });
  addEventListener('online', estado); addEventListener('offline', estado);
  let D0 = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(); anFlush(); } else if (D0 !== today()) { if (X.d === D0) X.d = today(); D0 = today(); draw(); } }); // pasó la medianoche
  if ('serviceWorker' in navigator && !window.PC_FB_EMU && location.hash !== '#vista') navigator.serviceWorker.register('sw.js').catch(() => {});
  // Vista previa dentro de PrepCoach («Así se ve») o en su ventana aparte: es esta misma app, pero recibe los datos por mensaje. No usa
  // la nube, no guarda nada en el equipo y se pone al día con cada cambio del coach, sin moverse de la pantalla que se está mirando.
  const PC = parent !== window ? parent : opener;
  function vista() {
    X.vista = true; const pide = (t = 'pcc-lista') => { try { PC.postMessage(t, location.origin); } catch { /* PrepCoach se cerró */ } };
    addEventListener('message', (e) => {
      const m = e.data; if (e.origin !== location.origin || e.source !== PC || !isO(m) || !isO(m.pl)) return;
      const otra = X.id !== m.id || m.nuevo; if (otra) { clearTimeout(X.tm); Object.assign(X, { v: 'app', tab: 'inicio', d: today(), pru: {}, wait: {}, hm: {}, anp: {}, ini: {}, rq: {}, leido: '', leidoC: '', eg: '', ew: 0, es: '', ea: {}, pd: null, pt: null, pa: {}, po: {}, ps: {}, ra: '', pw: '', gv: '', gs: null, gt: false, gm: false, ge: '', mo: '', err: '', msg: '', cv: null }); if (X.id !== m.id) X.img = {}; Object.assign(X, { lcV: null, lcv: '', lcl: '', lcn: '', lca: {}, lcu: null }); document.querySelectorAll('dialog').forEach((w) => w.close()); }
      Object.assign(X, { id: m.id, pl: m.pl, pr: m.pr, en: m.en, sem: m.sem || {}, rs: m.res, cue: m.cue || null, cL: 1, an: Object.fromEntries(Object.entries(m.an || {}).map(([k, o]) => [k, { o, at: 0 }])), nr: arr(m.nr), regs: { ...m.regs, ...X.pru }, img: { ...X.img, ...m.I }, user: { email: m.mail || 'correo@ejemplo.com' }, fic: { nombre: m.pl.nombre } }); if (X.v === 'carga') X.v = 'app';
      if (m.tema && m.tema !== X.temaP) { X.temaP = m.tema; document.documentElement.dataset.tema = m.tema; }
      if (m.tab && X.v === 'app') { X.tab = m.tab; X.cv = null; } if (m.cq) { X.v = 'app'; X.cv = 'home'; } if (m.gv) X.gv = m.gv; if (m.eg != null) X.eg = m.eg; if (m.v) { X.v = m.v; X.mode = 'entrar'; X.err = X.msg = ''; X.cv = null; }
      document.title = `Vista previa · ${m.pl.nombre || 'su app'}`; if (otra || m.tab || m.v || m.cq) draw(); else soft();
    });
    draw(); pide(); if (parent === window) setInterval(() => pide('pcc-sigo'), 3000); // la ventana aparte vuelve a encontrar a PrepCoach si se recargó
  }
  if (location.hash === '#vista' && PC) vista();
  else { start(); setTimeout(revisa, 4000); setInterval(revisa, 18e5); document.addEventListener('visibilitychange', revisa); addEventListener('online', revisa); }
})();
