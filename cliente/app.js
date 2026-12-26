/* App del cliente: página aparte de PrepCoach, solo con lo que la persona necesita. No contiene cálculos, bases ni datos del
   coach. Lee la copia que el coach publicó (clientes/<id>/plan) y escribe solo sus propios registros. Lo que protege los datos
   son las reglas de Firestore (en el servidor), no esta página. */
(() => {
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
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    swap: '<path d="M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7"/>',
    drop: '<path d="M12 3c3.500 4.200 6 7.200 6 10.700a6 6 0 0 1-12 0C6 10.200 8.500 7.200 12 3z"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    home: '<path d="M3 11.500 12 4l9 7.500"/><path d="M5.500 9.800V20h13V9.800M10 20v-5.500h4V20"/>',
  };
  const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.info}</svg>`;

  // v: pantalla; d: día que se anota; user, fic (ficha), pl (plan publicado), regs { fecha: registro }
  const X = { v: 'carga', tab: 'inicio', d: today(), user: null, id: null, fic: null, pl: null, ok: null, regs: {}, err: '', msg: '', busy: false, mode: 'entrar', mail: '', off: false, sub: [], sub2: [], inst: null, wait: {}, tm: null, st: '', pd: null, pt: null, pa: {}, po: {}, ps: {}, img: {}, hm: {}, pw: '' };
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
  const stop = () => { X.sub.concat(X.sub2).forEach((f) => f()); X.sub = []; X.sub2 = []; Object.assign(X, { id: null, fic: null, pl: null, ok: null, regs: {}, wait: {} }); clearTimeout(X.tm); };
  const mail = () => String((X.user && X.user.email) || '').toLowerCase();
  // Su ficha: la busca por su correo. Si el coach quita el acceso, deja de aparecer y se cierra todo.
  function ficha() {
    const q = fs.query(fs.collection(db, 'clientes'), fs.where('correo', '==', mail()), fs.where('activo', '==', true));
    X.sub.push(fs.onSnapshot(q, { includeMetadataChanges: true }, (s) => {
      const L = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => ((b.at && b.at.seconds) || 0) - ((a.at && a.at.seconds) || 0)), f = L[0];
      if (!f) { if (s.metadata.fromCache && navigator.onLine) return; X.sub2.forEach((g) => g()); X.sub2 = []; X.id = null; X.pl = null; X.v = s.metadata.fromCache ? 'sinred' : 'noacceso'; draw(); return; }
      X.fic = f; if (X.id === f.id) return;
      X.sub2.forEach((g) => g()); X.sub2 = []; X.id = f.id; X.regs = {}; X.pl = null; acuerdo();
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
    X.sub2.push(fs.onSnapshot(ref('plan', 'main'), async (s) => {
      if (!s.exists()) { if (s.metadata.fromCache && navigator.onLine) return; X.v = 'sinplan'; draw(); return; }
      try { X.pl = JSON.parse(await decode(s.data())); if (X.v === 'carga' || X.v === 'aceptar' || X.v === 'sinplan') X.v = 'app'; } catch (e) { console.warn(e); X.v = 'fallo'; }
      soft(); fotos();
    }, cut));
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
  const anillos = (d) => { const t = dia(d); return arr(X.pl.rg).map((r) => { const g = Number(((t && t.g) || {})[r.k]) || 0; if (!(g > 0)) return null; const v = r.k === 'pasos' ? Number(val(d, 'pasos')) || 0 : ani(d, r.k); return { ...r, g, v, pc: Math.min(100, (v / g) * 100) }; }).filter(Boolean); };
  const unid = (k, v) => (k === 'agua' ? fmt(v / 1000, v % 1000 ? (v % 100 ? 2 : 1) : 0) : fmt(v, v % 1 ? 1 : 0));
  const cerrado = (d) => { const A = anillos(d); return A.length > 0 && A.every((x) => x.v >= x.g); };
  function racha() { let n = 0, d = cerrado(today()) ? today() : add(today(), -1); while (n < 120 && cerrado(d)) { n++; d = add(d, -1); } return n; }

  // ---- Guardar un registro: espera 0,7 s después del último cambio. Sin internet queda en cola y se envía solo. ----
  function put(d, k, v, sub) {
    const w = X.wait[d] || (X.wait[d] = {}); if (sub) { const s = sub === true ? 'anillos' : sub; w[s] = w[s] || {}; w[s][k] = v; } else w[k] = v;
    X.st = 'pend'; clearTimeout(X.tm); X.tm = setTimeout(flush, 700); estado();
  }
  async function flush() {
    clearTimeout(X.tm); if (X.vista) return; if (!X.id) return; const W = X.wait; X.wait = {};
    for (const d of Object.keys(W)) {
      // El hambre y los perímetros van en un envío aparte: si las reglas de la nube aún no los aceptan, lo demás se guarda igual.
      const E = Object.entries(W[d]), cur = X.regs[d] = { ...reg(d) }, limpia = (v) => (isO(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === null ? fs.deleteField() : x])) : v === null || v === '' ? fs.deleteField() : v);
      E.forEach(([k, v]) => { if (isO(v)) { cur[k] = { ...cur[k], ...v }; Object.keys(v).forEach((x) => { if (v[x] === null) delete cur[k][x]; }); } else if (v === null || v === '') delete cur[k]; else cur[k] = v; });
      [E.filter(([k]) => k !== 'ham' && k !== 'per'), E.filter(([k]) => k === 'ham' || k === 'per')].forEach((L) => { if (L.length) fs.setDoc(ref('registro', d), { at: fs.serverTimestamp(), ...Object.fromEntries(L.map(([k, v]) => [k, limpia(v)])) }, { merge: true }).catch((e) => { console.warn(e.code || e); X.st = 'mal'; estado(); }); });
    }
  }
  const LIM = { peso: [20, 350], pasos: [0, 200000] };

  // ---- Pantallas ----
  const marca = () => esc((X.pl && X.pl.marca) || 'PrepCoach');
  const top = (r = '') => `<header class="top"><b>${marca()}</b>${r}</header>`;
  const solo = (b) => `${top()}<main class="body en">${b}</main>`;
  const bt = (a, t, c = '', x = '') => `<button type="button" class="bt ${c}" data-a="${a}" ${x} ${X.busy ? 'disabled' : ''}>${t}</button>`;
  const aviso = () => (X.err ? `<p class="av mal" role="alert">${esc(X.err)}</p>` : X.msg ? `<p class="av" role="status">${esc(X.msg)}</p>` : '');
  const V = {
    carga: () => `<main class="mid"><span class="spin"></span><p>Cargando tu plan…</p></main>`,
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
    sinplan: () => solo(`<h1>Tu plan viene en camino</h1><p class="wel">Aparecerá aquí en cuanto tu coach lo publique.</p>`),
    aceptar: () => solo(`<h1>Antes de empezar${X.fic && X.fic.nombre ? `, ${esc(X.fic.nombre)}` : ''}</h1><p class="wel">Vas a anotar datos de salud. Esto es lo que haremos con ellos:</p>
      <ul class="ul">${['Tu coach verá tu peso y lo demás que anotes.', 'Se usan solo para llevar tu plan.', 'Ninguna otra persona de la app los ve.', 'Puedes pedir una copia o que se borren cuando quieras.'].map((x) => `<li>${ic('check', 15)}<span>${x}</span></li>`).join('')}</ul>
      <label class="ck"><input type="checkbox" id="ok"> Leí y acepto el uso de mis datos</label>${aviso()}${bt('aceptar', 'Aceptar y continuar')}<details class="pv"><summary>Leer la política de privacidad</summary>${PRIV}</details><p class="sm"><button type="button" class="lk" data-a="salir">Salir</button></p>`),
    app: () => { const p = X.pl, T = [{ k: 'inicio', n: 'Inicio', ic: 'home' }].concat(arr(p.tabs)), cur = T.some((t) => t.k === X.tab) ? X.tab : X.tab === 'reg' ? 'reg' : 'inicio';
      return `${top(`<button type="button" class="lk" data-a="ir" data-k="ajustes">Ajustes</button>`)}<main class="body" id="body">${(S[X.tab] || (() => pronto(X.tab)))()}</main>
      <nav class="nav" aria-label="Secciones">${T.map((t) => `<button type="button" data-a="ir" data-k="${esc(t.k)}" ${t.k === cur && X.tab !== 'ajustes' ? 'class="on" aria-current="page"' : ''}>${ic(t.ic)}<small>${esc(t.n)}</small></button>`).join('')}</nav>`; },
  };
  const PRIV = `<p><b>Qué guardamos.</b> Tu correo, el plan que publica tu coach y lo que anotas aquí: peso, pasos, medidas, sensaciones, hambre, avance del día y notas.</p><p><b>Para qué.</b> Solo para que tu coach arme y ajuste tu plan. No se vende ni se usa para publicidad.</p><p><b>Quién lo ve.</b> Tú y tu coach. Se guarda en los servidores de Google (Firebase), con acceso protegido por tu cuenta.</p><p><b>Tus derechos.</b> Puedes pedirle a tu coach una copia, que lo corrija o que lo borre, y dejar de usar la app cuando quieras.</p><p><b>Importante.</b> Esta app no reemplaza la atención médica. Si te sientes mal, consulta a un profesional de la salud.</p>`;
  const head = (t, s = '') => `<h1>${t}</h1>${s ? `<p class="wel">${s}</p>` : ''}`;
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
    if (!X.pl.per) return '';
    const on = perD(d) || X.mo === d, u = Object.keys(X.regs).filter((q) => q < d && perD(q)).sort().pop();
    return `<div class="c"><div class="h"><b>Perímetros</b></div>${on ? `<p class="at">Mídete en ayunas y siempre a la misma hora. Anota solo las medidas que te tomes.</p>${perFig()}${PER.map(([k, n, s]) => { const v = per(d, k), a = perU(d, k); return `<label class="fl"><span><b>${n}</b>${s ? `<small>${s}</small>` : ''}${a ? `<small class="ua">${cort(a[0])}: ${fmt(a[1], a[1] % 1 ? 1 : 0)} cm</small>` : ''}</span><span class="in"><input data-r="per" data-k="${k}" inputmode="decimal" autocomplete="off" value="${v == null ? '' : String(v).replace('.', ',')}" placeholder="—" aria-label="${n}, en centímetros"><i>cm</i></span></label>`; }).join('')}<p class="no">Practica cada medición hasta que te dé el mismo número tres veces seguidas.</p>` : `<p class="at">${u ? `La última vez: ${larga(u)}.` : 'Solo el día que te midas.'}</p><button type="button" class="bt l" data-a="medir">Anotar mis medidas</button>`}</div>`;
  }
  // ---- Mi plan ----
  // Lo marcado como «Ya la comí» queda en este teléfono (los últimos 7 días); el avance va al anillo del día, que sí llega al coach.
  const hechas = () => { if (X.vista) return X.hm; try { const v = JSON.parse(lsG('pcc-hecho') || '{}'); return isO(v) ? v : {}; } catch { return {}; } }, hecha = (d, i) => !!(hechas()[d] || {})[i];
  const min = (h) => { const m = /(\d{1,2})(?:[:.h](\d{2}))?/.exec(h || ''); if (!m) return null; let x = +m[1]; if (/p\.?\s*m/i.test(h) && x < 12) x += 12; return x * 60 + +(m[2] || 0); };
  function sigue(d, C) { if (d !== today()) return ''; const n = new Date(), t = n.getHours() * 60 + n.getMinutes() - 60, L = C.filter((c) => !hecha(d, c.i)); const c = L.find((x) => { const m = min(x.h); return m != null && m >= t; }) || (L.every((x) => min(x.h) == null) ? L[0] : null); return c ? c.i : ''; }
  const grC = (g) => { const x = (X.pl.menu.gr || {})[g[0]]; if (!x) return ''; const t = `${g[1] ? `${esc(g[1])} ` : ''}${esc(g[0])}`, st = `style="background:${esc(x.b)};color:${esc(x.c)}"`; return arr(x.l).length ? `<button type="button" class="gc" data-a="grupo" data-k="${esc(g[0])}" data-n="${esc(g[1])}" ${st} aria-label="${t}: ver por qué cambiarlo">${t} ${ic('swap', 12)}</button>` : `<span class="gc" ${st}>${t}</span>`; };
  // Lo que va entre paréntesis y el número con su palabra no se separan: «(260 g)», «400 g».
  const junta = (q) => esc(String(q || '').replace(/\([^()]{1,18}\)/g, (x) => x.replace(/ /g, '\u00a0')).replace(/([\d½¼¾⅓⅔⅛⅜⅝⅞]) (?=[^\s(])/g, '$1\u00a0'));
  const fila = (f, c = '') => `<div class="fd ${c}"><span>${esc(f.n)}${f.g ? `<br>${grC(f.g)}` : ''}</span><b>${junta(f.q)}${f.q2 ? `<small>${junta(f.q2)}</small>` : ''}</b></div>`;
  function opcion(c, o) {
    const im = o.im && X.img[o.im];
    return `${im ? `<img class="fo" src="${esc(im)}" alt="${esc(o.t || c.n)}">` : ''}${o.t || o.act ? `<div class="on">${o.t ? `<b>${esc(o.t)}</b>` : ''}${o.act && c.o.length > 1 ? '<small>Lo que ya comes, ajustado a tu plan</small>' : ''}</div>` : ''}
      ${o.st ? `<p class="at">Arma tu comida: sigue los pasos.</p>${o.st.map((s, n) => { const k = `${c.i}|${n}`, sel = X.ps[k]; return `<div class="pa"><div class="ph"><i>${n + 1}</i><b>${esc(s.n)}</b><small>${s.a.length > 1 ? `elige 1 de ${s.a.length}` : s.a[0].length > 1 ? 'todo junto' : ''}</small></div><div ${s.a.length > 1 ? `role="radiogroup" aria-label="${esc(s.n)}"` : ''}>${s.a.map((x, q) => (s.a.length > 1 ? `<div class="el${sel === q ? ' si' : ''}"><button type="button" class="lt" role="radio" aria-checked="${sel === q}" data-a="elige" data-k="${esc(k)}" data-n="${q}" aria-label="${esc(x.map((f) => f.n).join(' y '))}">${sel === q ? ic('check', 14) : String.fromCharCode(65 + q)}</button><span>${x.map((f) => fila(f)).join('')}</span></div>` : `<div class="el un">${x.map((f) => fila(f)).join('')}</div>`)).join('')}</div></div>`; }).join('')}`
      : arr(o.f).map((f) => (f.o ? `<div class="rz"><small>Elige 1 de ${f.o.length + 1}</small>${fila(f)}${f.o.map((x) => `<em>o</em>${fila(x)}`).join('')}</div>` : fila(f))).join('')}
      ${o.mac ? `<p class="mc">${[`${fmt(o.mac[0])} kcal`, `P ${fmt(o.mac[1])} g`, `${X.pl.menu.pg ? 'L' : 'C'} ${fmt(o.mac[2])} g`, `${X.pl.menu.pg ? 'C' : 'G'} ${fmt(o.mac[3])} g`].join(' · ')}</p>` : ''}${o.nt ? `<p class="no">${esc(o.nt)}</p>` : ''}`;
  }
  const hp = (d, id) => arr((dia(d) || {}).co).findIndex((x) => x[0] === id) + 1; // su lugar entre las comidas del día
  function comida(c, d, sg, mia) {
    const k = c.i, si = mia && hecha(d, k), op = k in X.pa ? X.pa[k] : k === sg, n = Math.min(c.o.length - 1, k in X.po ? X.po[k] : c.s), o = c.o[n], res = o.t || arr(o.f).map((f) => f.n).join(', ') || arr(o.st).map((s) => s.n).join(' + ');
    return `<section class="c ml${si ? ' ok' : ''}${op ? ' ab' : ''}"><button type="button" class="mh" data-a="abre" data-k="${esc(k)}" data-n="${op ? 0 : 1}" aria-expanded="${op}"><span class="mt">${si ? ic('check', 17) : esc(c.h || '·')}</span><span class="mn"><b>${esc(c.n)}</b><small>${esc(si ? 'Lista' : op && c.h ? (c.o.length > 1 ? `${c.o.length} opciones: elige una` : 'Tu comida') : res)}</small></span>${k === sg && !si ? '<em>Sigue</em>' : ''}<span class="cv">${ic('chevR', 17)}</span></button>
      ${op ? `<div class="mb">${c.o.length > 1 ? `<div class="ot" role="group" aria-label="Opciones">${c.o.map((x, q) => `<button type="button" data-a="opc" data-k="${esc(k)}" data-n="${q}" aria-pressed="${q === n}">Opción ${q + 1}</button>`).join('')}</div>` : ''}${opcion(c, o)}${c.ind ? `<p class="no">${esc(c.ind)}</p>` : ''}
        ${mia && d <= today() ? `<button type="button" class="bt ${si ? 'l' : ''}" data-a="comi" data-k="${esc(k)}">${si ? 'Desmarcar' : `${ic('check', 17)} Ya la comí`}</button>${si && hp(d, k) ? `<div class="hp">${hamB(d, hp(d, k), 'Hambre después de comer', '')}</div>` : ''}` : ''}</div>` : ''}</section>`;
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
  const S = {
    plan() {
      const p = X.pl, M = p.menu; if (!M) return `${head('Mi plan')}<div class="c so">${ic('utensils', 26)}<b>Tu menú viene en camino</b><span>Aparecerá aquí en cuanto tu coach lo publique.</span></div>`;
      const hayP = M.dias.some((x) => x.por), hayM = M.dias.some((x) => arr(x.c).length), vp = hayP && (!hayM || X.pw === 'por');
      const D = arr(p.dts), d = X.pd || today(), i0 = diaI(d), i = X.pt != null && M.dias[X.pt] ? X.pt : i0, q = M.dias[i] || { c: [] }, mia = i === i0, sg = mia ? sigue(d, q.c) : '', w = mia && d === today() && arr(p.rg).some((x) => x.k === 'agua') ? anillos(d).find((x) => x.k === 'agua') : null, nh = q.c.filter((c) => mia && hecha(d, c.i)).length;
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
      return `${head(`Hola, ${esc(p.nombre)}`, esc(p.hi))}${c ? citaC({ ...c, t0: 'Próxima cita' }) : ''}
      ${A.length ? `<button type="button" class="c hoy" data-a="hoy"><span class="h"><b>Hoy</b>${t && p.dts.length > 1 ? `<span class="dt"><i style="background:${esc(t.col)}"></i>${esc(t.n)}</span>` : ''}<span class="go">Anotar ›</span></span>
        <span class="rg">${rings(A)}<span class="lg">${A.map((x) => `<span><i style="background:var(${RC[x.k] || '--c4'})"></i><span>${esc(x.n)}</span><b>${unid(x.k, x.v)}<small> / ${unid(x.k, x.g)}${x.k === 'agua' ? ' L' : ''}</small></b></span>`).join('')}</span></span>
        <span class="st">${p.racha && n ? `${ic('flame', 15)}<span><b>Llevas ${n === 1 ? '1 día' : `${n} días seguidos`}.</b> ${all ? 'Hoy ya cerraste tus anillos.' : 'Cierra tus anillos y sumas otro.'}</span>` : `<span>${all ? 'Cerraste tus anillos de hoy.' : `Cierra ${A.length === 1 ? 'tu anillo' : 'tus anillos'} antes de terminar el día.`}</span>`}</span></button>` : ''}
      <div class="gr">${arr(p.mods).map((m) => `<button type="button" class="c m" data-a="ir" data-k="${esc(m.k)}"><span class="ic" style="--m:var(${m.c})">${ic(m.ic, 17)}</span><b>${esc(m.n)}</b><span>${esc(m.s)}</span></button>`).join('')}</div>
      <p class="ft"><button type="button" class="lk" data-a="ir" data-k="privacidad">Privacidad y condiciones</button></p>`;
    },
    reg() {
      const d = X.d, p = X.pl, t = dia(d), A = anillos(d).filter((x) => x.k !== 'pasos'), v = (k) => val(d, k), n1 = (k) => { const x = v(k); return x == null ? '' : String(x).replace('.', ','); };
      const co = arr(t && t.co);
      return `${head('Mis registros')}<div class="dn"><button type="button" data-a="dia" data-k="-1" aria-label="Día anterior" ${d <= add(today(), -30) ? 'disabled' : ''}>${ic('chevL')}</button><span><b>${lbl(d)}</b>${larga(d)}</span><button type="button" data-a="dia" data-k="1" aria-label="Día siguiente" ${d >= today() ? 'disabled' : ''}>${ic('chevR')}</button></div>
      <div class="c"><label class="fl"><span><b>Peso</b><small>${arr(p.pesa).includes(dow(d)) ? 'Hoy te toca pesarte: ' : ''}en ayunas, después de ir al baño</small></span><span class="in"><input data-r="peso" inputmode="decimal" autocomplete="off" value="${esc(n1('peso'))}" placeholder="—" aria-label="Peso en kilos"><i>kg</i></span></label>
      <label class="fl"><span><b>Pasos</b><small>los del día completo</small></span><span class="in"><input data-r="pasos" inputmode="numeric" autocomplete="off" value="${esc(n1('pasos'))}" placeholder="—" aria-label="Pasos del día"><i>pasos</i></span></label></div>
      ${A.length ? `<div class="c"><div class="h"><b>Tu día</b>${t && p.dts.length > 1 ? `<span class="dt"><i style="background:${esc(t.col)}"></i>${esc(t.n)}</span>` : ''}</div>${A.map((x) => `<div class="fl"><span><b>${esc(x.n)}</b><small>meta: ${unid(x.k, x.g)}${x.k === 'agua' ? ' L · cada toque, 1 vaso' : ''}</small></span><span class="stp"><button type="button" data-a="paso" data-k="${esc(x.k)}" data-d="-1" aria-label="Quitar ${esc(x.n)}" ${x.v > 0 ? '' : 'disabled'}>−</button><b class="${x.v >= x.g ? 'full' : ''}" aria-live="polite">${unid(x.k, x.v)}${x.k === 'agua' ? ' L' : ''}</b><button type="button" data-a="paso" data-k="${esc(x.k)}" data-d="1" aria-label="Sumar ${esc(x.n)}">+</button></span></div>`).join('')}</div>` : ''}
      <div class="c"><div class="fl"><span><b>¿Entrenaste?</b></span><span class="yn">${[['si', 'Sí'], ['no', 'No']].map(([k, l]) => `<button type="button" data-a="entreno" data-k="${k}" aria-pressed="${v('entreno') === k}">${l}</button>`).join('')}</span></div>
      ${ESC.map(([k, l, s]) => `<div class="sc"><span><b>${l}</b><small>${s}</small></span><span class="sb" role="group" aria-label="${l}">${[0, 1, 2, 3, 4, 5].map((i) => `<button type="button" data-a="esc" data-k="${k}" data-d="${i}" aria-pressed="${v(k) === i}">${i}</button>`).join('')}</span></div>`).join('')}</div>
      ${co.length ? `<div class="c"><div class="h"><b>Hambre después de las comidas</b></div><p class="at">${t && p.dts.length > 1 ? `Comidas de tu día de ${esc(t.n)}. ` : ''}Toca una y elige cómo quedaste.</p>${co.map(([, n, h], q) => hamB(d, q + 1, n, h)).join('')}</div>` : ''}
      ${perC(d)}
      <div class="c"><label class="nt"><b>Nota para tu coach</b><textarea data-r="nota" rows="3" maxlength="1000" placeholder="Digestión, ánimo, algo que quieras contar…">${esc(v('nota') || '')}</textarea></label></div><p class="sv" id="sv" role="status"></p>`;
    },
    citas() {
      const L = arr(X.pl.citas).slice().sort((a, b) => (a.f + a.h < b.f + b.h ? -1 : 1)), N = L.filter((c) => c.f >= today()), O = L.filter((c) => c.f < today()).reverse();
      return `${head('Mis citas')}${N.length ? N.map((c) => citaC({ ...c, t0: 'Próxima' })).join('') : '<p class="wel">No tienes citas por venir.</p>'}${O.length ? `<h2>Anteriores</h2><div class="past">${O.map((c) => citaC(c)).join('')}</div>` : ''}`;
    },
    ajustes() {
      const cl = document.documentElement.dataset.tema === 'claro', sa = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      return `${head('Ajustes')}<div class="c"><div class="fl"><span><b>Tema</b></span><span class="yn">${[['oscuro', 'Oscuro'], ['claro', 'Claro']].map(([k, l]) => `<button type="button" data-a="tema" data-k="${k}" aria-pressed="${(k === 'claro') === cl}">${l}</button>`).join('')}</span></div></div>
      ${sa ? '' : `<div class="c"><b>Déjala como una app</b>${X.inst ? `<p class="wel">Tendrás su ícono en la pantalla de inicio.</p>${bt('instalar', 'Instalar')}` : ios ? '<ol class="ol"><li>Abre esta página en Safari.</li><li>Toca Compartir.</li><li>Elige «Agregar a inicio».</li></ol>' : '<ol class="ol"><li>Abre esta página en Chrome.</li><li>Toca el menú ⋮.</li><li>Elige «Instalar app» o «Agregar a la pantalla principal».</li></ol>'}</div>`}
      <div class="c"><b>Tu cuenta</b><p class="wel">${esc(mail())}</p>${bt('salir', 'Cerrar sesión', 'l')}</div><p class="ft"><button type="button" class="lk" data-a="ir" data-k="privacidad">Privacidad y condiciones</button></p>`;
    },
    privacidad: () => `${head('Privacidad y condiciones')}<div class="pv">${PRIV}</div>`,
  };
  const pronto = (k) => { const m = arr(X.pl.mods).concat(arr(X.pl.tabs)).find((x) => x.k === k); return `${head(esc((m && m.n) || 'Muy pronto'))}<div class="c so">${ic((m && m.ic) || 'clock', 26)}<b>Muy pronto</b><span>Estamos preparando esta parte. Mientras tanto, revisa el documento que te envió tu coach.</span></div>`; };

  function draw() { const y = $('#body') ? $('#body').scrollTop : 0, k = X.v + X.tab + X.d, same = draw.k === k; draw.k = k; R.innerHTML = (V[X.v] || V.carga)(); if (same && $('#body')) $('#body').scrollTop = y; estado(); }
  // Llegaron datos: se redibuja, salvo que esté escribiendo (al salir del campo se pone al día).
  function soft() { const a = document.activeElement; if (a && a.dataset && a.dataset.r) { estado(); X.late = true; return; } draw(); }
  function estado() { const e = $('#sv'); if (e) { e.textContent = X.st === 'mal' ? 'No se pudo guardar. Revisa tu internet e inténtalo de nuevo.' : X.st === 'pend' ? (navigator.onLine ? 'Guardando…' : 'Sin internet: se enviará solo cuando vuelva.') : Object.keys(reg(X.d)).length ? 'Guardado. Tu coach ya lo puede ver.' : 'Se guarda solo mientras anotas.'; e.className = 'sv' + (X.st === 'mal' ? ' mal' : ''); } }

  const ERR = (e) => { const c = (e && e.code) || ''; return /popup-closed|cancelled-popup/.test(c) ? 'Se cerró la ventana de Google antes de terminar.' : /popup-blocked|operation-not-supported/.test(c) ? 'Tu navegador bloqueó la ventana de Google. Entra con correo y clave.' : /invalid-credential|wrong-password|user-not-found/.test(c) ? 'El correo o la clave no coinciden.' : /email-already-in-use/.test(c) ? 'Ese correo ya tiene cuenta. Entra con tu clave o con Google.' : /weak-password/.test(c) ? 'Usa una clave más larga.' : /invalid-email/.test(c) ? 'Revisa el correo.' : /too-many-requests/.test(c) ? 'Hubo muchos intentos. Espera unos minutos.' : /network/.test(c) ? 'Sin conexión: inténtalo cuando haya internet.' : /operation-not-allowed/.test(c) ? 'Esta forma de entrar aún no está activada. Avísale a tu coach.' : 'No se pudo completar. Inténtalo de nuevo.'; };
  async function run(f) { X.busy = true; X.err = ''; X.msg = ''; draw(); try { await f(); } catch (e) { console.warn(e.code || e); X.err = ERR(e); } X.busy = false; draw(); }
  const go = (k) => { X.tab = k; draw(); if ($('#body')) $('#body').scrollTop = 0; };
  const A = {
    recargar: () => location.reload(), ir: (e) => { if (X.st !== 'mal') flush(); if (e.dataset.k === 'reg') X.d = today(); go(e.dataset.k); if (!X.vista) history.pushState({ t: e.dataset.k }, ''); }, hoy: () => { X.d = today(); go('reg'); if (!X.vista) history.pushState({ t: 'reg' }, ''); },
    modo: (e) => { X.mode = e.dataset.k; X.err = X.msg = ''; draw(); },
    google: () => run(async () => { const p = new au.GoogleAuthProvider(), m = window.PC_FB_EMU; if (m && m.email) { await au.signInWithCredential(auth, au.GoogleAuthProvider.credential(JSON.stringify({ sub: 'u-' + m.email, email: m.email, email_verified: true }))); return; } p.setCustomParameters({ prompt: 'select_account' }); await au.signInWithPopup(auth, p); }),
    yaverifique: () => run(async () => { await X.user.reload(); if (!auth.currentUser.emailVerified) { X.err = 'Todavía no aparece confirmado. Abre el enlace del correo.'; return; } await auth.currentUser.getIdToken(true); X.user = auth.currentUser; X.v = 'carga'; ficha(); }),
    reenviar: () => run(async () => { await au.sendEmailVerification(auth.currentUser); X.msg = 'Listo, lo enviamos de nuevo.'; }),
    aceptar: () => { if (!$('#ok').checked) { X.err = 'Marca la casilla para continuar.'; draw(); return; } run(async () => { await fs.setDoc(ref('acuerdo', ACUERDO), { at: fs.serverTimestamp(), texto: 'privacidad-2026-12' }); }); },
    salir: async () => { await flush(); stop(); X.mode = 'entrar'; X.tab = 'inicio'; X.err = X.msg = ''; await au.signOut(auth); try { localStorage.removeItem('pcc-hecho'); } catch { /* bloqueado */ } try { await fs.terminate(db); await fs.clearIndexedDbPersistence(db); } catch { /* otra pestaña abierta */ } location.reload(); }, // no deja sus datos en este equipo
    tema: (e) => { document.documentElement.dataset.tema = e.dataset.k; if (!X.vista) lsS('pcc-tema', e.dataset.k); const m = $('meta[name=theme-color]'); if (m) m.content = e.dataset.k === 'claro' ? '#f4f4f2' : '#0e0e10'; draw(); },
    instalar: async () => { const i = X.inst; X.inst = null; i.prompt(); await i.userChoice.catch(() => 0); draw(); },
    pver: (e) => { X.pw = e.dataset.k; draw(); foco(e); },
    pdia: (e) => { X.pd = e.dataset.k; X.pt = null; X.pa = {}; draw(); foco(e); }, ptipo: (e) => { X.pt = +e.dataset.k; X.pa = {}; draw(); foco(e); },
    cambia: (e) => { const p = X.pl, n = +e.dataset.k; put(today(), 'entreno', n === p.tr ? 'si' : n === p.re ? 'no' : null); X.pt = null; draw(); },
    abre: (e) => { X.pa[e.dataset.k] = e.dataset.n === '1'; draw(); const n = R.querySelector(`.mh[data-k="${CSS.escape(e.dataset.k)}"]`); if (n) n.focus({ preventScroll: true }); },
    opc: (e) => { X.pa[e.dataset.k] = true; X.po[e.dataset.k] = +e.dataset.n; draw(); foco(e); }, elige: (e) => { const k = e.dataset.k, n = +e.dataset.n; if (X.ps[k] === n) delete X.ps[k]; else X.ps[k] = n; draw(); foco(e); },
    comi: (e) => { const d = X.pd || today(), k = e.dataset.k, M = X.pl.menu, c = M.dias[diaI(d)].c.find((x) => x.i === k), H = hechas(), on = !hecha(d, k), rk = M.pg ? 'por' : 'com', r = anillos(d).find((x) => x.k === rk), u = M.pg ? c.p || 0 : 1;
      const h = H[d] || (H[d] = {}); if (on) h[k] = 1; else delete h[k]; Object.keys(H).forEach((x) => { if (x < add(today(), -7)) delete H[x]; }); if (!X.vista) lsS('pcc-hecho', JSON.stringify(H));
      if (r && u) put(d, rk, Math.max(0, Math.min(on ? Math.max(r.g, r.v) : 99, Math.round((r.v + (on ? u : -u)) * 100) / 100)), true); X.pa = {}; draw(); if (on && hp(d, k) && !ham(d, hp(d, k))) hojaH(d, hp(d, k)); },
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
  const foco = (e) => { const s = Object.entries(e.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join(''), n = $(s); if (n) n.focus({ preventScroll: true }); };
  R.addEventListener('click', (ev) => { const e = ev.target.closest('[data-a]'); if (e && X.vista && /^(salir|instalar|recargar)$/.test(e.dataset.a)) return; if (e && A[e.dataset.a]) A[e.dataset.a](e); });
  R.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target, m = f.mail.value.trim(), p = f.pass ? f.pass.value : ''; X.mail = m; if (!m || (f.pass && !p)) { X.err = 'Completa los datos.'; draw(); return; }
    if (X.mode === 'crear' && p.length < 8) { X.err = 'La clave debe tener al menos 8 caracteres.'; draw(); return; }
    run(async () => { if (X.mode === 'crear') { const c = await au.createUserWithEmailAndPassword(auth, m, p); await au.sendEmailVerification(c.user); } else if (X.mode === 'olvido') { await au.sendPasswordResetEmail(auth, m); X.mode = 'entrar'; X.msg = 'Si ese correo tiene cuenta, te llegará un enlace.'; } else await au.signInWithEmailAndPassword(auth, m, p); }); });
  R.addEventListener('input', (ev) => { const e = ev.target, k = e.dataset.r; if (!k) return; if (k === 'nota') { put(X.d, k, e.value.slice(0, 1000)); return; }
    if (k === 'per') { const v = num(e.value), bad = e.value.trim() !== '' && (v === null || v < 10 || v > 250); e.classList.toggle('mal', bad); if (!bad) put(X.d, e.dataset.k, v === null ? null : Math.round(v * 10) / 10, 'per'); return; }
    const t = k === 'pasos' ? e.value.replace(/[.\s]/g, '') : e.value, v = num(t), L = LIM[k], bad = t.trim() !== '' && (v === null || v < L[0] || v > L[1]); e.classList.toggle('mal', bad); if (!bad) put(X.d, k, v === null ? null : k === 'pasos' ? Math.round(v) : Math.round(v * 100) / 100); });
  R.addEventListener('focusout', (ev) => { if (ev.target.dataset && ev.target.dataset.r) setTimeout(() => { if (X.late && !(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.r)) { X.late = false; draw(); } }, 200); });
  addEventListener('popstate', (e) => { if (X.v === 'app') go((e.state && e.state.t) || 'inicio'); });
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); X.inst = e; if (X.tab === 'ajustes') draw(); });
  addEventListener('online', estado); addEventListener('offline', estado);
  let D0 = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else if (D0 !== today()) { if (X.d === D0) X.d = today(); D0 = today(); draw(); } }); // pasó la medianoche
  if ('serviceWorker' in navigator && !window.PC_FB_EMU && location.hash !== '#vista') navigator.serviceWorker.register('sw.js').catch(() => {});
  // Dentro de PrepCoach («Así se ve»): recibe la copia por mensaje, no usa la nube ni guarda nada.
  if (location.hash === '#vista' && parent !== window) { X.vista = true; addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data || !isO(e.data.pl)) return; X.pl = e.data.pl; X.img = e.data.I || {}; X.v = 'app'; if (e.data.tab) X.tab = e.data.tab; if (e.data.tema) document.documentElement.dataset.tema = e.data.tema; draw(); }); draw(); parent.postMessage('pcc-lista', location.origin); } else start();
})();
