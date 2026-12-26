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
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    home: '<path d="M3 11.500 12 4l9 7.500"/><path d="M5.500 9.800V20h13V9.800M10 20v-5.500h4V20"/>',
  };
  const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.info}</svg>`;

  // v: pantalla; d: día que se anota; user, fic (ficha), pl (plan publicado), regs { fecha: registro }
  const X = { v: 'carga', tab: 'inicio', d: today(), user: null, id: null, fic: null, pl: null, ok: null, regs: {}, err: '', msg: '', busy: false, mode: 'entrar', mail: '', off: false, sub: [], sub2: [], inst: null, wait: {}, tm: null, st: '' };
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
      soft();
    }, cut));
    const q = fs.query(fs.collection(db, 'clientes', X.id, 'registro'), fs.where(fs.documentId(), '>=', add(today(), -120)));
    X.sub2.push(fs.onSnapshot(q, { includeMetadataChanges: true }, (s) => { const r = {}; s.forEach((d) => { r[d.id] = d.data(); }); X.regs = r; X.st = s.metadata.hasPendingWrites ? 'pend' : 'ok'; soft(); }, cut));
    fs.setDoc(ref('visto', 'v1'), { at: fs.serverTimestamp() }).catch(() => {});
  }
  async function decode(d) {
    if (d.enc !== 'gz') return d.s;
    return new Response(new Blob([d.z.toUint8Array()]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }

  // ---- Su día ----
  const reg = (d) => (isO(X.regs[d]) ? X.regs[d] : {}), val = (d, k) => (X.wait[d] && k in X.wait[d] ? X.wait[d][k] : reg(d)[k]);
  const ani = (d, k) => { const w = X.wait[d] && X.wait[d].anillos; return Number((w && k in w ? w[k] : (reg(d).anillos || {})[k]) || 0); };
  function dia(d) { // el tipo de día: lo que anotó si entrenó, el calendario publicado o la semana habitual
    const p = X.pl, D = arr(p.dts), e = val(d, 'entreno'); if (!D.length) return null;
    if (e === 'si' && D[p.tr]) return D[p.tr]; if (e === 'no' && D[p.re]) return D[p.re];
    const n = Math.round((pd(d) - pd(p.d0)) / 864e5), c = n >= 0 ? String(p.cal || '')[n] : undefined;
    return D[c === undefined || c === '-' ? arr(p.sem)[dow(d)] : +c] || D[0];
  }
  const RC = { por: '--c2', com: '--c2', agua: '--c4', sup: '--c3', pasos: '--c5' };
  const anillos = (d) => { const t = dia(d); return arr(X.pl.rg).map((r) => { const g = Number(((t && t.g) || {})[r.k]) || 0; if (!(g > 0)) return null; const v = r.k === 'pasos' ? Number(val(d, 'pasos')) || 0 : ani(d, r.k); return { ...r, g, v, pc: Math.min(100, (v / g) * 100) }; }).filter(Boolean); };
  const unid = (k, v) => (k === 'agua' ? fmt(v / 1000, v % 1000 ? (v % 100 ? 2 : 1) : 0) : fmt(v, v % 1 ? 1 : 0));
  const cerrado = (d) => { const A = anillos(d); return A.length > 0 && A.every((x) => x.v >= x.g); };
  function racha() { let n = 0, d = cerrado(today()) ? today() : add(today(), -1); while (n < 120 && cerrado(d)) { n++; d = add(d, -1); } return n; }

  // ---- Guardar un registro: espera 0,7 s después del último cambio. Sin internet queda en cola y se envía solo. ----
  function put(d, k, v, sub) {
    const w = X.wait[d] || (X.wait[d] = {}); if (sub) { w.anillos = w.anillos || {}; w.anillos[k] = v; } else w[k] = v;
    X.st = 'pend'; clearTimeout(X.tm); X.tm = setTimeout(flush, 700); estado();
  }
  async function flush() {
    clearTimeout(X.tm); if (!X.id) return; const W = X.wait; X.wait = {};
    for (const d of Object.keys(W)) {
      const o = { at: fs.serverTimestamp() }; Object.entries(W[d]).forEach(([k, v]) => { o[k] = v === null || v === '' ? fs.deleteField() : v; });
      const cur = X.regs[d] = { ...reg(d) }; Object.entries(W[d]).forEach(([k, v]) => { if (k === 'anillos') cur.anillos = { ...cur.anillos, ...v }; else if (v === null || v === '') delete cur[k]; else cur[k] = v; });
      fs.setDoc(ref('registro', d), o, { merge: true }).catch((e) => { console.warn(e.code || e); X.st = 'mal'; estado(); });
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
  const PRIV = `<p><b>Qué guardamos.</b> Tu correo, el plan que publica tu coach y lo que anotas aquí: peso, pasos, sensaciones, avance del día y notas.</p><p><b>Para qué.</b> Solo para que tu coach arme y ajuste tu plan. No se vende ni se usa para publicidad.</p><p><b>Quién lo ve.</b> Tú y tu coach. Se guarda en los servidores de Google (Firebase), con acceso protegido por tu cuenta.</p><p><b>Tus derechos.</b> Puedes pedirle a tu coach una copia, que lo corrija o que lo borre, y dejar de usar la app cuando quieras.</p><p><b>Importante.</b> Esta app no reemplaza la atención médica. Si te sientes mal, consulta a un profesional de la salud.</p>`;
  const head = (t, s = '') => `<h1>${t}</h1>${s ? `<p class="wel">${s}</p>` : ''}`;
  const lbl = (d) => (d === today() ? 'Hoy' : d === add(today(), -1) ? 'Ayer' : DIAS[dow(d)]), larga = (d) => `${DIAS[dow(d)].toLowerCase()} ${pd(d).getDate()} de ${MES[pd(d).getMonth()]}`;
  const citaC = (c) => { const d = pd(c.f); return `<div class="c cita"><span class="day"><b>${d.getDate()}</b>${MES[d.getMonth()].slice(0, 3)}</span><span><small>${c.f === today() ? 'Hoy' : c.t0 || ''}</small><b>${DIAS[dow(c.f)]}${c.h ? `, ${esc(c.h)}` : ''}</b><span>${[c.m ? `${fmt(c.m)} min` : '', esc(c.t || '')].filter(Boolean).join(' · ')}</span></span></div>`; };
  const rings = (A) => { const w = A.length > 2 ? 11 : 13; return `<svg class="rings" viewBox="0 0 128 128" role="img" aria-label="${esc(A.map((x) => `${x.n}: ${Math.round(x.pc)} %`).join(', '))}">${A.map((x, i) => { const r = 58 - i * (w + 4), c = 2 * Math.PI * r, col = `var(${RC[x.k] || '--c4'})`; return `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${col}" stroke-opacity=".2" stroke-width="${w}"/>${x.pc > 0 ? `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(c * x.pc / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 64 64)"/>` : ''}`; }).join('')}</svg>`; };
  const S = {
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
      const sc = [['adh', 'Cumplí mi alimentación', 'nada', 'todo'], ['sueno', 'Dormí', 'muy mal', 'muy bien'], ['energia', 'Energía al entrenar', 'baja', 'alta'], ['saciedad', 'Saciedad', 'con hambre', 'satisfecho'], ['estres', 'Estrés', 'tranquilo', 'mucho']];
      return `${head('Mis registros')}<div class="dn"><button type="button" data-a="dia" data-k="-1" aria-label="Día anterior" ${d <= add(today(), -30) ? 'disabled' : ''}>${ic('chevL')}</button><span><b>${lbl(d)}</b>${larga(d)}</span><button type="button" data-a="dia" data-k="1" aria-label="Día siguiente" ${d >= today() ? 'disabled' : ''}>${ic('chevR')}</button></div>
      <div class="c"><label class="fl"><span><b>Peso</b><small>${arr(p.pesa).includes(dow(d)) ? 'Hoy te toca pesarte: ' : ''}en ayunas, después de ir al baño</small></span><span class="in"><input data-r="peso" inputmode="decimal" autocomplete="off" value="${esc(n1('peso'))}" placeholder="—" aria-label="Peso en kilos"><i>kg</i></span></label>
      <label class="fl"><span><b>Pasos</b><small>los del día completo</small></span><span class="in"><input data-r="pasos" inputmode="numeric" autocomplete="off" value="${esc(n1('pasos'))}" placeholder="—" aria-label="Pasos del día"><i>pasos</i></span></label></div>
      ${A.length ? `<div class="c"><div class="h"><b>Tu día</b>${t && p.dts.length > 1 ? `<span class="dt"><i style="background:${esc(t.col)}"></i>${esc(t.n)}</span>` : ''}</div>${A.map((x) => `<div class="fl"><span><b>${esc(x.n)}</b><small>meta: ${unid(x.k, x.g)}${x.k === 'agua' ? ' L · cada toque, 1 vaso' : ''}</small></span><span class="stp"><button type="button" data-a="paso" data-k="${esc(x.k)}" data-d="-1" aria-label="Quitar ${esc(x.n)}" ${x.v > 0 ? '' : 'disabled'}>−</button><b class="${x.v >= x.g ? 'full' : ''}" aria-live="polite">${unid(x.k, x.v)}${x.k === 'agua' ? ' L' : ''}</b><button type="button" data-a="paso" data-k="${esc(x.k)}" data-d="1" aria-label="Sumar ${esc(x.n)}">+</button></span></div>`).join('')}</div>` : ''}
      <div class="c"><div class="fl"><span><b>¿Entrenaste?</b></span><span class="yn">${[['si', 'Sí'], ['no', 'No']].map(([k, l]) => `<button type="button" data-a="entreno" data-k="${k}" aria-pressed="${v('entreno') === k}">${l}</button>`).join('')}</span></div>
      ${sc.map(([k, l, a, b]) => `<div class="sc"><span><b>${l}</b><small>0 ${a} · 5 ${b}</small></span><span class="sb" role="group" aria-label="${l}">${[0, 1, 2, 3, 4, 5].map((i) => `<button type="button" data-a="esc" data-k="${k}" data-d="${i}" aria-pressed="${v(k) === i}">${i}</button>`).join('')}</span></div>`).join('')}</div>
      <div class="c"><label class="nt"><b>Nota para tu coach</b><textarea data-r="nota" rows="3" maxlength="1000" placeholder="Digestión, sueño, hambre, algo que quieras contar…">${esc(v('nota') || '')}</textarea></label></div><p class="sv" id="sv" role="status"></p>`;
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
    recargar: () => location.reload(), ir: (e) => { if (X.st !== 'mal') flush(); if (e.dataset.k === 'reg') X.d = today(); go(e.dataset.k); history.pushState({ t: e.dataset.k }, ''); }, hoy: () => { X.d = today(); go('reg'); history.pushState({ t: 'reg' }, ''); },
    modo: (e) => { X.mode = e.dataset.k; X.err = X.msg = ''; draw(); },
    google: () => run(async () => { const p = new au.GoogleAuthProvider(), m = window.PC_FB_EMU; if (m && m.email) { await au.signInWithCredential(auth, au.GoogleAuthProvider.credential(JSON.stringify({ sub: 'u-' + m.email, email: m.email, email_verified: true }))); return; } p.setCustomParameters({ prompt: 'select_account' }); await au.signInWithPopup(auth, p); }),
    yaverifique: () => run(async () => { await X.user.reload(); if (!auth.currentUser.emailVerified) { X.err = 'Todavía no aparece confirmado. Abre el enlace del correo.'; return; } await auth.currentUser.getIdToken(true); X.user = auth.currentUser; X.v = 'carga'; ficha(); }),
    reenviar: () => run(async () => { await au.sendEmailVerification(auth.currentUser); X.msg = 'Listo, lo enviamos de nuevo.'; }),
    aceptar: () => { if (!$('#ok').checked) { X.err = 'Marca la casilla para continuar.'; draw(); return; } run(async () => { await fs.setDoc(ref('acuerdo', ACUERDO), { at: fs.serverTimestamp(), texto: 'privacidad-2026-12' }); }); },
    salir: async () => { await flush(); stop(); X.mode = 'entrar'; X.tab = 'inicio'; X.err = X.msg = ''; await au.signOut(auth); try { await fs.terminate(db); await fs.clearIndexedDbPersistence(db); } catch { /* otra pestaña abierta */ } location.reload(); }, // no deja sus datos en este equipo
    tema: (e) => { document.documentElement.dataset.tema = e.dataset.k; lsS('pcc-tema', e.dataset.k); const m = $('meta[name=theme-color]'); if (m) m.content = e.dataset.k === 'claro' ? '#f4f4f2' : '#0e0e10'; draw(); },
    instalar: async () => { const i = X.inst; X.inst = null; i.prompt(); await i.userChoice.catch(() => 0); draw(); },
    dia: (e) => { flush(); X.d = add(X.d, +e.dataset.k); draw(); },
    paso: (e) => { const k = e.dataset.k, up = +e.dataset.d > 0, st = k === 'agua' ? 200 : 1, x = ani(X.d, k), g = (anillos(X.d).find((q) => q.k === k) || {}).g || 0;
      const v = Math.max(0, Math.min(k === 'agua' ? 15000 : 99, up ? (x < g && x + st > g ? g : x + st) : (Math.ceil(x / st) - 1) * st)); // de a uno, sin saltarse la meta (p. ej., 6,5 porciones)
      put(X.d, k, v, true); draw(); foco(e); },
    entreno: (e) => { const k = e.dataset.k; put(X.d, 'entreno', val(X.d, 'entreno') === k ? null : k); draw(); foco(e); },
    esc: (e) => { const n = +e.dataset.d; put(X.d, e.dataset.k, val(X.d, e.dataset.k) === n ? null : n); draw(); foco(e); },
  };
  const foco = (e) => { const s = Object.entries(e.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join(''), n = $(s); if (n) n.focus({ preventScroll: true }); };
  R.addEventListener('click', (ev) => { const e = ev.target.closest('[data-a]'); if (e && A[e.dataset.a]) A[e.dataset.a](e); });
  R.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target, m = f.mail.value.trim(), p = f.pass ? f.pass.value : ''; X.mail = m; if (!m || (f.pass && !p)) { X.err = 'Completa los datos.'; draw(); return; }
    if (X.mode === 'crear' && p.length < 8) { X.err = 'La clave debe tener al menos 8 caracteres.'; draw(); return; }
    run(async () => { if (X.mode === 'crear') { const c = await au.createUserWithEmailAndPassword(auth, m, p); await au.sendEmailVerification(c.user); } else if (X.mode === 'olvido') { await au.sendPasswordResetEmail(auth, m); X.mode = 'entrar'; X.msg = 'Si ese correo tiene cuenta, te llegará un enlace.'; } else await au.signInWithEmailAndPassword(auth, m, p); }); });
  R.addEventListener('input', (ev) => { const e = ev.target, k = e.dataset.r; if (!k) return; if (k === 'nota') { put(X.d, k, e.value.slice(0, 1000)); return; }
    const t = k === 'pasos' ? e.value.replace(/[.\s]/g, '') : e.value, v = num(t), L = LIM[k], bad = t.trim() !== '' && (v === null || v < L[0] || v > L[1]); e.classList.toggle('mal', bad); if (!bad) put(X.d, k, v === null ? null : k === 'pasos' ? Math.round(v) : Math.round(v * 100) / 100); });
  R.addEventListener('focusout', (ev) => { if (ev.target.dataset && ev.target.dataset.r) setTimeout(() => { if (X.late && !(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.r)) { X.late = false; draw(); } }, 200); });
  addEventListener('popstate', (e) => { if (X.v === 'app') go((e.state && e.state.t) || 'inicio'); });
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); X.inst = e; if (X.tab === 'ajustes') draw(); });
  addEventListener('online', estado); addEventListener('offline', estado);
  let D0 = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else if (D0 !== today()) { if (X.d === D0) X.d = today(); D0 = today(); draw(); } }); // pasó la medianoche
  if ('serviceWorker' in navigator && !window.PC_FB_EMU) navigator.serviceWorker.register('sw.js').catch(() => {});
  start();
})();
