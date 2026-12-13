/* Escrito Está — estudio interactivo de las 28 creencias fundamentales
   Desarrollado por Ricardo Vera (Rickelisoft). Biblia: Reina-Valera 1960 (utilizada con permiso). */
(function () {
  'use strict';

  const UNIT_COLORS = ['', 'var(--u1)', 'var(--u2)', 'var(--u3)', 'var(--u4)', 'var(--u5)', 'var(--u6)'];
  const view = document.getElementById('view');
  const sheet = document.getElementById('sheet');
  const sheetBody = document.getElementById('sheet-body');
  let LESSONS = [];
  let returnTo = null;      // lección a la que volver después de leer un capítulo
  let pendingScroll = null; // posición a restaurar al volver
  let BIBLE = null;
  let lessonState = null; // estado temporal de la lección abierta

  /* ---------- Almacenamiento ---------- */
  const KEY = 'escrito-esta-v1';
  const defaults = { done: {}, answers: {}, choices: {}, decisions: {}, favs: [], fs: 1, theme: 'auto', style: 'clasico', guia: 'chico', nombre: '', onboarded: false, medalSeen: {}, last: null };
  let P = load();
  function load() {
    try { return Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return Object.assign({}, defaults); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* sin almacenamiento */ } }

  /* ---------- Utilidades ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const icon = {
    back: '<svg viewBox="0 0 24 24"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M18.3 5.7 16.9 4.3 12 9.2 7.1 4.3 5.7 5.7 10.6 12l-4.9 4.9 1.4 1.4 4.9-4.9 4.9 4.9 1.4-1.4-4.9-4.9z"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M6 3h12a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1zm1 14v1h10v-1z"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5c-2.2 4.6-9.2 9-9.2 9z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a5 5 0 0 0-5 5v3H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V11a1 1 0 0 0-1-1h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8.6 18.6 10 20l8-8-8-8-1.4 1.4 6.6 6.6z"/></svg>'
  };
  function shuffle(a, seed) {
    const r = a.slice();
    let s = seed || 1;
    for (let i = r.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = Math.floor((s / 233280) * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }
  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }
  function stars(score, total) {
    const p = total ? score / total : 0;
    return p >= 0.99 ? 3 : p >= 0.74 ? 2 : p >= 0.49 ? 1 : 0;
  }
  function refLabel(r) { return r.t; }
  function getVerses(r) {
    const book = BIBLE.libros[r.b];
    const cap = book.c[r.c - 1] || [];
    const nums = r.v && r.v.length ? r.v : cap.map((_, i) => i + 1);
    return nums.map(n => ({ n, t: cap[n - 1] || '' }));
  }

  const artUrl = u => new URL(`img/unidades/u${u}.jpg`, location.href).href;
  const coverUrl = id => new URL(`img/lecciones/${String(id).padStart(2, '0')}.jpg`, location.href).href;
  const medalUrl = u => `img/medallas/m${u}.png`;
  const nombre = () => (P.nombre || '').trim();
  const conNombre = (txt) => nombre() ? txt.replace(/!$/, `, ${esc(nombre())}!`) : txt;
  function unitDone(u) { return LESSONS.filter(l => l.unidad === u).every(l => P.done[l.id]); }

  /* ---------- Personaje guía 3D ---------- */
  let guideStyle = null;
  function guideOn() {
    return P.guia !== 'off' && P.style !== 'clasico' && window.Guide && window.Guide.ok;
  }
  function slotHTML(cls, poseName, dur, then) {
    if (!guideOn()) return '';
    return `<span class="guide-slot ${cls}" data-pose="${poseName}"${dur ? ` data-dur="${dur}"` : ''}${then ? ` data-then="${then}"` : ''}></span>`;
  }
  function guideName() { return P.guia === 'chica' ? 'María' : 'Pedro'; }
  function bubble(L) {
    if (!guideOn() || !L.frase) return '';
    return `<span class="guide-bubble">${esc(L.frase)}</span>`;
  }
  function syncGuide() {
    if (!window.Guide) return;
    const el = guideOn() ? view.querySelector('.guide-slot') : null;
    if (!el) { window.Guide.unmount(); return; }
    const refresh = guideStyle !== P.style; guideStyle = P.style;
    window.Guide.mount(el, el.dataset.pose, { character: P.guia, duration: +el.dataset.dur || 0, then: el.dataset.then, refresh });
  }

  /* ---------- Tema y tamaño ---------- */
  function applyPrefs() {
    const dark = P.theme === 'dark' || (P.theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.style = P.style || 'clasico';
    root.style.setProperty('--fs', P.fs);
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = getComputedStyle(root).getPropertyValue('--bg').trim() || (dark ? '#121518' : '#F8F3EA');
  }

  /* ---------- Hoja de versículos ---------- */
  function openSheet(html) {
    sheetBody.innerHTML = html;
    sheet.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    sheet.hidden = true;
    document.body.style.overflow = '';
  }
  sheet.addEventListener('click', e => {
    if (e.target.closest('[data-chapter]') && lessonState && location.hash.startsWith('#/leccion/')) {
      returnTo = { hash: `#/leccion/${lessonState.id}/${lessonState.idx}`, y: window.scrollY, id: lessonState.id };
    }
    if (e.target.closest('[data-close],[data-chapter]')) closeSheet();
  });
  function showRef(r) {
    const vs = getVerses(r);
    const key = `${r.b}-${r.c}-${(r.v || []).join('.')}`;
    const fav = P.favs.some(f => f.k === key);
    openSheet(`
      <h3 id="sheet-title"><span>${esc(refLabel(r))}</span>
        <button class="fav-btn ${fav ? 'on' : ''}" data-fav='${esc(JSON.stringify({ k: key, r }))}' aria-label="Guardar en favoritos">${icon.heart}</button></h3>
      <div class="vtext">${vs.map(v => `<sup>${v.n}</sup>${esc(v.t)} `).join('')}</div>
      <a class="small-link" href="#/biblia/${r.b}/${r.c}${r.v && r.v.length ? '/' + r.v[0] : ''}" data-chapter>${icon.book} Leer el capítulo completo</a>
      <p class="muted" style="font-size:calc(13px * var(--fs));margin-top:8px">Reina-Valera 1960</p>`);
  }
  sheetBody.addEventListener('click', e => {
    const b = e.target.closest('[data-fav]');
    if (!b) return;
    const d = JSON.parse(b.dataset.fav);
    const i = P.favs.findIndex(f => f.k === d.k);
    if (i >= 0) { P.favs.splice(i, 1); b.classList.remove('on'); toast('Quitado de favoritos'); }
    else { P.favs.push({ k: d.k, r: d.r, at: Date.now() }); b.classList.add('on'); toast('Guardado en favoritos'); }
    save();
  });
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-ref]');
    if (c) { e.preventDefault(); showRef(JSON.parse(c.dataset.ref)); }
  });
  function refChips(refs) {
    return `<div class="refs">${refs.map(r => `<button class="chip" data-ref='${esc(JSON.stringify(r))}'>${icon.book}${esc(r.t)}</button>`).join('')}</div>`;
  }

  /* ---------- Inicio ---------- */
  function nextLesson() {
    const pending = LESSONS.find(l => !P.done[l.id]);
    return pending || LESSONS[0];
  }
  function renderHome() {
    const done = Object.keys(P.done).length;
    const total = LESSONS.length;
    const C = 2 * Math.PI * 33;
    const nx = nextLesson();
    const inProgress = P.last && !P.done[P.last.id] ? LESSONS.find(l => l.id === P.last.id) : null;
    const target = inProgress || nx;
    const allDone = done === total;
    let html = `
      <section class="hero fade-in">
        <div class="ring"><svg viewBox="0 0 80 80"><circle class="bgc" cx="40" cy="40" r="33"/><circle class="fgc" cx="40" cy="40" r="33" stroke-dasharray="${C}" stroke-dashoffset="${C - (C * done) / total}"/></svg><b>${done}/${total}</b></div>
        <div><h1>Escrito Está</h1><p>${nombre() ? `¡Hola, ${esc(nombre())}! ` : ''}Un estudio de las 28 creencias fundamentales, en la Biblia.</p></div>
      </section>
      <a class="continue fade-in ${guideOn() ? 'has-guide' : ''}" href="#/leccion/${target.id}">${slotHTML('', 'wave', 2600, 'idle')}
        <div class="eyebrow">${allDone ? '¡Completaste todo! Repasa cuando quieras' : inProgress ? 'Continúa donde quedaste' : done ? 'Tu próxima lección' : 'Comienza aquí'}</div>
        <h2>${target.id}. ${esc(target.titulo)}</h2>
        <p>${esc(target.creencia)}</p>
        <span class="go">${inProgress ? 'Continuar' : 'Empezar'} ${icon.arrow}</span>
      </a>`;
    const units = [...new Set(LESSONS.map(l => l.unidad))];
    html += '<div class="units">';
    for (const u of units) {
      const ls = LESSONS.filter(l => l.unidad === u);
      const ud = ls.filter(l => P.done[l.id]).length;
      html += `<section class="unit fade-in" style="--uc:${UNIT_COLORS[u]}">
        <div class="unit-head"><h2>${esc(ls[0].unidadNombre)}</h2><span class="unit-meta"><span class="eyebrow">Unidad ${u} · ${ud}/${ls.length}</span><img class="medal-mini ${ud === ls.length ? '' : 'locked'}" src="${medalUrl(u)}" alt="${ud === ls.length ? 'Medalla obtenida' : 'Medalla por obtener'}"></span></div>
        <div class="unit-art" style="--art:url('${artUrl(u)}')" role="img" aria-label="Ilustración de la unidad ${esc(ls[0].unidadNombre)}"></div>
        <div class="path">${ls.map(l => {
          const d = P.done[l.id];
          const st = d ? stars(d.score, d.total) : 0;
          return `<a class="node ${d ? 'done' : ''} ${l.id === nx.id && !d ? 'next' : ''}" href="#/leccion/${l.id}">
            <span class="dot">${d ? icon.check.replace('<svg', '<svg width="24" height="24" fill="currentColor"') : l.id}</span>
            <span class="txt"><b>${esc(l.titulo)}</b><small>${esc(l.creencia)}</small>${d ? `<br><span class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>` : ''}</span>
          </a>`;
        }).join('')}</div></section>`;
    }
    html += '</div>';
    view.innerHTML = html;
  }

  /* ---------- Lección ---------- */
  function buildSteps(L) {
    const s = [{ k: 'intro' }];
    L.preguntas.forEach((q, i) => s.push({ k: 'q', i }));
    if (L.actividad) s.push({ k: 'act' });
    if (L.completa) s.push({ k: 'fill' });
    if (L.dificiles.length) s.push({ k: 'dif' });
    s.push({ k: 'dec' });
    s.push({ k: 'quiz' });
    s.push({ k: 'end' });
    return s;
  }
  function openLesson(id, step) {
    const L = LESSONS.find(l => l.id === id);
    if (!L) return go('#/');
    if (!lessonState || lessonState.id !== id) {
      lessonState = { id, steps: buildSteps(L), quizI: 0, quizScore: 0, quizAnswered: null, fill: null, revealed: {} };
    }
    let idx = step != null ? step : (P.last && P.last.id === id && !P.done[id] ? P.last.step : 0);
    idx = Math.max(0, Math.min(idx, lessonState.steps.length - 1));
    lessonState.idx = idx;
    if (lessonState.steps[idx].k !== 'end') { P.last = { id, step: idx }; save(); }
    renderLesson(L);
  }
  function lessonHeader(L) {
    const st = lessonState;
    const pct = Math.round((st.idx / (st.steps.length - 1)) * 100);
    return `<div class="lesson-top">
      <a class="icon-btn" href="#/" aria-label="Salir de la lección">${icon.close}</a>
      <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      ${st.idx > 0 && st.steps[st.idx].k !== 'end' ? `<button class="icon-btn" data-act="prev" aria-label="Paso anterior">${icon.back}</button>` : ''}
    </div>`;
  }
  function footer(btns) { return `<div class="footer-actions">${btns}</div>`; }
  function renderLesson(L) {
    const st = lessonState;
    const step = st.steps[st.idx];
    document.body.classList.add('no-tabbar');
    let html = lessonHeader(L);
    const uc = UNIT_COLORS[L.unidad];
    if (step.k === 'intro') {
      html += `<div class="fade-in" style="--uc:${uc};--art:url('${coverUrl(L.id)}')">
        <div class="lesson-cover">${slotHTML('', 'wave', 2400, 'idle')}${bubble(L)}<div class="eyebrow">Lección ${L.id} · ${esc(L.unidadNombre)}</div><h1>${esc(L.titulo)}</h1><p>${esc(L.creencia)}</p></div>
        ${!guideOn() && L.frase ? `<div class="tip-card"><span class="eyebrow">¿Sabías que…?</span><p>${esc(L.frase)}</p></div>` : ''}
        <div class="prose">${L.intro.map(p => `<p>${p}</p>`).join('')}</div></div>
        ${footer(`<button class="btn" data-act="next">Comenzar el estudio</button>`)}`;
    } else if (step.k === 'q') {
      const q = L.preguntas[step.i];
      const key = `${L.id}-${step.i}`;
      const chosen = P.choices[key];
      const revealed = st.revealed[key] || chosen != null;
      html += `<div class="fade-in"><span class="qnum">Pregunta ${step.i + 1} de ${L.preguntas.length}</span>
        <h2 class="q">${esc(q.q)}</h2>
        ${q.refs.length ? `<p class="muted" style="font-size:calc(14px * var(--fs));margin:0 0 6px">Toca la cita para leerla:</p>${refChips(q.refs)}` : ''}`;
      if (q.opciones) {
        const order = q.opciones.map((o, i) => i);
        const idkIdx = q.opciones.findIndex(o => /^no s[eé]$/i.test(o.t));
        html += `<div class="opts">${order.map((i, n) => {
          const o = q.opciones[i];
          let cls = '';
          if (chosen != null) {
            if (o.ok) cls = 'ok';
            else if (i === chosen) cls = 'bad';
            else cls = 'dim';
            if (i === chosen && i === idkIdx) cls = 'sel';
          }
          if (i === idkIdx) cls += ' idk';
          return `<button class="opt ${cls}" data-choice="${i}" ${chosen != null ? 'disabled' : ''}><span class="k">${String.fromCharCode(65 + n)}</span>${esc(o.t)}</button>`;
        }).join('')}</div>`;
        if (chosen != null) {
          const o = q.opciones[chosen];
          const fb = o.ok ? ['ok', conNombre('¡Correcto!')] : chosen === idkIdx ? ['idk', 'Está bien no saber. Mira lo que dice la Biblia:'] : ['bad', 'No exactamente. Veamos lo que dice la Biblia:'];
          html += `<p class="feedback ${fb[0]}">${slotHTML('', o.ok ? 'celebrate' : 'think', o.ok ? 2600 : 0, o.ok ? 'idle' : '')}<span>${fb[1]}</span></p>`;
        }
      } else {
        html += `<textarea class="answer" data-answer="${key}" placeholder="Lee el versículo y escribe tu respuesta con tus palabras (opcional)">${esc(P.answers[key] || '')}</textarea>`;
      }
      if (revealed) html += `<div class="explain fade-in"><div class="eyebrow">Lo que enseña la Biblia</div><p>${q.exp}</p></div>`;
      html += `</div>`;
      if (q.opciones && chosen == null) html += footer(`<button class="btn" disabled>Elige una respuesta</button>`);
      else if (!revealed) html += footer(`<button class="btn" data-act="reveal" data-key="${key}">Ver la explicación</button>`);
      else html += footer(`<button class="btn" data-act="next">Continuar</button>`);
    } else if (step.k === 'act') {
      html += `<div class="fade-in"><span class="qnum">Actividad</span><h2 class="step-title">${esc(L.actividad.titulo)}</h2>
        <div class="prose"><p>${L.actividad.texto}</p></div>
        ${refChips([{ b: 1, c: 20, v: Array.from({ length: 15 }, (_, i) => i + 3), t: 'Éxodo 20:3-17' }])}</div>
        ${footer(`<button class="btn" data-act="next">Continuar</button>`)}`;
    } else if (step.k === 'fill') {
      html += renderFill(L);
    } else if (step.k === 'dif') {
      html += `<div class="fade-in"><span class="qnum">Para pensar</span><h2 class="step-title">Preguntas difíciles</h2>
        <p class="muted">Toca una pregunta para ver la respuesta.</p>
        ${L.dificiles.map(d => `<details class="acc"><summary>${esc(d.q)}</summary><div class="body"><p>${d.a}</p></div></details>`).join('')}</div>
        ${footer(`<button class="btn" data-act="next">Continuar</button>`)}`;
    } else if (step.k === 'dec') {
      const on = !!P.decisions[L.id];
      html += `<div class="fade-in"><span class="qnum">Mi decisión</span><h2 class="step-title">Un momento personal</h2>
        <p class="muted">Si lo deseas, marca esta decisión. Es opcional.</p>
        <button class="decision ${on ? 'on' : ''}" data-act="decide"><span class="box">${icon.check}</span><span>${esc(L.decision)}</span></button>
        <p class="private">${icon.lock} Queda guardada solo en tu teléfono.</p></div>
        ${footer(`<button class="btn" data-act="next">${on ? 'Continuar' : 'Continuar sin marcar'}</button>`)}`;
    } else if (step.k === 'quiz') {
      html += renderQuiz(L);
    } else if (step.k === 'end') {
      html += renderEnd(L);
    }
    view.innerHTML = html;
    window.scrollTo(0, 0);
    if (pendingScroll != null) { const y = pendingScroll; pendingScroll = null; requestAnimationFrame(() => window.scrollTo(0, y)); }
    syncGuide();
    if (step.k === 'end' && lessonState.justFinished) { lessonState.justFinished = false; celebrate(); }
  }

  function renderFill(L) {
    const st = lessonState;
    const parts = L.completa.partes;
    const words = parts.filter(p => typeof p === 'object').map(p => p.w);
    if (!st.fill) st.fill = { slots: words.map(() => null), bank: shuffle(words.map((w, i) => ({ w, i })), L.id * 7 + 3), checked: false };
    const f = st.fill;
    let si = 0;
    const verse = parts.map(p => {
      if (typeof p === 'string') return esc(p);
      const i = si++;
      const val = f.slots[i];
      let cls = val == null ? 'empty' : '';
      if (f.checked && val != null) cls = f.bank[val].w.toLowerCase() === words[i].toLowerCase() ? 'ok' : 'bad';
      return `<span class="slot ${cls}" data-slot="${i}">${val == null ? '____' : esc(f.bank[val].w)}</span>`;
    }).join('');
    const full = f.slots.every(v => v != null);
    const allOk = full && f.slots.every((v, i) => f.bank[v].w.toLowerCase() === words[i].toLowerCase());
    const used = new Set(f.slots.filter(v => v != null));
    let btn;
    if (f.checked && allOk) btn = `<button class="btn" data-act="next">¡Muy bien! Continuar</button>`;
    else if (f.checked) btn = `<div class="row"><button class="btn ghost" data-act="fill-show">Ver respuesta</button><button class="btn" data-act="fill-retry">Intentar de nuevo</button></div>`;
    else btn = `<button class="btn" data-act="fill-check" ${full ? '' : 'disabled'}>Comprobar</button>`;
    return `<div class="fade-in"><span class="qnum">Memoriza</span><h2 class="step-title">Completa el versículo</h2>
      <p class="muted">Toca las palabras en el orden correcto. Toca un espacio para borrarlo.</p>
      <div class="card"><p class="verse-fill">${verse}</p><p class="ref-line" style="margin:0">— ${esc(L.completa.ref)}</p></div>
      <div class="bank" style="margin-top:18px">${f.bank.map((b, i) => `<button class="word ${used.has(i) ? 'used' : ''}" data-word="${i}">${esc(b.w)}</button>`).join('')}</div>
      ${f.checked && allOk ? `<p class="feedback ok">${slotHTML('', 'celebrate', 2600, 'idle')}<span>¡Perfecto! Lo completaste.</span></p>` : f.checked ? `<p class="feedback bad">${slotHTML('', 'think')}<span>Algunas palabras no están en su lugar.</span></p>` : ''}
    </div>${footer(btn)}`;
  }

  function renderQuiz(L) {
    const st = lessonState;
    const q = L.repaso[st.quizI];
    const order = shuffle(q.opciones.map((o, i) => i), L.id * 31 + st.quizI * 7 + 1);
    const a = st.quizAnswered;
    let html = `<div class="fade-in"><span class="qnum">Repaso ${st.quizI + 1} de ${L.repaso.length}</span>
      <h2 class="q">${esc(q.q)}</h2><div class="opts">${order.map((i, n) => {
        const o = q.opciones[i];
        let cls = '';
        if (a != null) cls = o.ok ? 'ok' : i === a ? 'bad' : 'dim';
        return `<button class="opt ${cls}" data-quiz="${i}" ${a != null ? 'disabled' : ''}><span class="k">${String.fromCharCode(65 + n)}</span>${esc(o.t)}</button>`;
      }).join('')}</div>`;
    if (a != null) html += `<p class="feedback ${q.opciones[a].ok ? 'ok' : 'bad'}">${slotHTML('', q.opciones[a].ok ? 'celebrate' : 'think', q.opciones[a].ok ? 2600 : 0, q.opciones[a].ok ? 'idle' : '')}<span>${q.opciones[a].ok ? '¡Correcto!' : 'La respuesta correcta está marcada en verde.'}</span></p>`;
    html += `</div>`;
    const last = st.quizI === L.repaso.length - 1;
    html += footer(a == null ? `<button class="btn" disabled>Elige una respuesta</button>` : `<button class="btn" data-act="quiz-next">${last ? 'Ver resultado' : 'Siguiente'}</button>`);
    return html;
  }

  function renderEnd(L) {
    const st = lessonState;
    const total = L.repaso.length;
    const d = P.done[L.id];
    const score = d ? d.score : st.quizScore;
    const s = stars(score, total);
    const next = LESSONS.find(l => l.id > L.id && !P.done[l.id]) || LESSONS.find(l => !P.done[l.id]);
    const msg = conNombre(s === 3 ? '¡Excelente!' : s === 2 ? '¡Muy bien!' : s === 1 ? '¡Buen trabajo!' : '¡Lección completada!');
    return `<div class="result fade-in">
      ${guideOn() ? slotHTML('', 'celebrate') : '<div class="big">📖</div>'}
      <h1>${msg}</h1>${guideOn() ? `<p class="muted" style="margin:0">${guideName()} está feliz por ti.</p>` : ''}
      <div class="stars-big">${'★'.repeat(s)}<span class="off">${'★'.repeat(3 - s)}</span></div>
      <p class="score">Respondiste bien ${score} de ${total} preguntas del repaso.</p>
      ${st.newMedal ? `<div class="medal-unlock card"><img src="${medalUrl(st.newMedal)}" alt=""><div><div class="eyebrow" style="color:var(--gold)">¡Medalla desbloqueada!</div><b>Unidad ${st.newMedal}: ${esc(L.unidadNombre)}</b><small class="muted">Completaste todas sus lecciones.</small></div></div>` : ''}
      ${Object.keys(P.done).length === LESSONS.length && st.newMedal ? `<a class="btn gold" href="#/certificado" style="margin-bottom:18px">🎓 Ver mi certificado</a>` : ''}
      <div class="card" style="text-align:left;margin-bottom:22px"><div class="eyebrow" style="color:var(--gold)">Para llevar contigo</div>
        <p style="font-family:var(--serif);font-size:calc(18px * var(--fs));margin:8px 0 0">${L.completa ? esc(L.completa.partes.map(p => typeof p === 'string' ? p : p.w).join('')) : ''}</p>
        <p class="muted" style="margin:6px 0 0;font-weight:700">— ${L.completa ? esc(L.completa.ref) : ''}</p></div>
    </div>
    ${footer(`<div class="row"><a class="btn ghost" href="#/">Inicio</a>${next ? `<a class="btn" href="#/leccion/${next.id}">Siguiente ${icon.arrow}</a>` : `<a class="btn gold" href="#/progreso">Ver mi progreso</a>`}</div>`)}`;
  }

  function finishLesson(L) {
    const st = lessonState;
    const prev = P.done[L.id];
    const total = L.repaso.length;
    if (!prev || st.quizScore >= prev.score) P.done[L.id] = { score: st.quizScore, total, at: Date.now() };
    P.last = null;
    st.justFinished = true;
    st.newMedal = null;
    if (unitDone(L.unidad) && !P.medalSeen[L.unidad]) { P.medalSeen[L.unidad] = Date.now(); st.newMedal = L.unidad; }
    save();
  }

  view.addEventListener('click', e => {
    if (!lessonState) return;
    const L = LESSONS.find(l => l.id === lessonState.id);
    const st = lessonState;
    const t = e.target.closest('[data-act],[data-choice],[data-word],[data-slot],[data-quiz]');
    if (!t || !L || !location.hash.startsWith('#/leccion/')) return;
    if (t.dataset.choice != null) {
      const step = st.steps[st.idx];
      P.choices[`${L.id}-${step.i}`] = +t.dataset.choice; save(); renderLesson(L);
      setTimeout(() => { const ex = $('.explain'); if (ex) ex.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
      return;
    }
    if (t.dataset.word != null) {
      const f = st.fill; if (f.checked) return;
      const i = f.slots.indexOf(null); if (i < 0) return;
      f.slots[i] = +t.dataset.word; renderLesson(L); return;
    }
    if (t.dataset.slot != null) {
      const f = st.fill; if (f.checked) return;
      f.slots[+t.dataset.slot] = null; renderLesson(L); return;
    }
    if (t.dataset.quiz != null) {
      if (st.quizAnswered != null) return;
      st.quizAnswered = +t.dataset.quiz;
      if (L.repaso[st.quizI].opciones[st.quizAnswered].ok) st.quizScore++;
      renderLesson(L); return;
    }
    const act = t.dataset.act;
    if (act === 'next') goStep(st.idx + 1);
    else if (act === 'prev') goStep(st.idx - 1);
    else if (act === 'reveal') {
      st.revealed[t.dataset.key] = true; renderLesson(L);
      setTimeout(() => { const ex = $('.explain'); if (ex) ex.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
    } else if (act === 'decide') {
      if (P.decisions[L.id]) delete P.decisions[L.id]; else P.decisions[L.id] = Date.now();
      save(); renderLesson(L);
    } else if (act === 'fill-check') { st.fill.checked = true; renderLesson(L); }
    else if (act === 'fill-retry') { st.fill = null; renderLesson(L); }
    else if (act === 'fill-show') {
      const words = L.completa.partes.filter(p => typeof p === 'object').map(p => p.w);
      const usedB = new Set();
      st.fill.slots = words.map(w => { const k = st.fill.bank.findIndex((b, bi) => b.w === w && !usedB.has(bi)); usedB.add(k); return k; });
      st.fill.checked = true; renderLesson(L);
    } else if (act === 'quiz-next') {
      if (st.quizI < L.repaso.length - 1) { st.quizI++; st.quizAnswered = null; renderLesson(L); }
      else { finishLesson(L); goStep(st.idx + 1); }
    }
  });
  view.addEventListener('input', e => {
    const ta = e.target.closest('[data-answer]');
    if (ta) { P.answers[ta.dataset.answer] = ta.value; save(); }
  });
  function goStep(i) {
    const st = lessonState;
    const k = st.steps[i] && st.steps[i].k;
    if (k === 'quiz' && st.steps[st.idx].k !== 'quiz') { st.quizI = 0; st.quizScore = 0; st.quizAnswered = null; }
    go(`#/leccion/${st.id}/${i}`);
  }

  /* ---------- Confeti ---------- */
  let confettiRun = 0;
  function stopConfetti() {
    confettiRun++;
    const c = document.getElementById('confetti');
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }
  function celebrate() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const run = ++confettiRun;
    const c = document.getElementById('confetti');
    const ctx = c.getContext('2d');
    const W = c.width = innerWidth, H = c.height = innerHeight;
    const cs = getComputedStyle(document.documentElement);
    const colors = ['--gold', '--primary', '--primary-2', '--u1', '--u3', '--u5'].map(v => cs.getPropertyValue(v).trim() || '#C08A2B');
    const ps = Array.from({ length: 110 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * 0.4, r: 4 + Math.random() * 5, c: colors[Math.floor(Math.random() * colors.length)], vy: 2 + Math.random() * 3, vx: -1.5 + Math.random() * 3, a: Math.random() * 6, va: -0.2 + Math.random() * 0.4 }));
    let f = 0;
    (function tick() {
      if (run !== confettiRun) return;
      ctx.clearRect(0, 0, W, H);
      ps.forEach(p => { p.y += p.vy; p.x += p.vx; p.a += p.va; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore(); });
      if (++f < 160) requestAnimationFrame(tick); else ctx.clearRect(0, 0, W, H);
    })();
  }

  /* ---------- Biblia ---------- */
  let bibleTab = 'at';
  function renderBible(parts) {
    document.body.classList.remove('no-tabbar');
    const [b, c, v] = parts.map(Number);
    if (parts.length === 0 || isNaN(b)) {
      view.innerHTML = `<h1 class="step-title fade-in">La Biblia</h1>
        <input class="search" type="search" id="bsearch" placeholder="Buscar una palabra o frase…" autocomplete="off">
        <div id="bresults"></div>
        <div id="bbooks"><div class="seg"><button data-bt="at" class="${bibleTab === 'at' ? 'on' : ''}">Antiguo Testamento</button><button data-bt="nt" class="${bibleTab === 'nt' ? 'on' : ''}">Nuevo Testamento</button></div>
        <div class="books">${BIBLE.libros.map((bk, i) => ({ bk, i })).filter(x => bibleTab === 'at' ? x.i < 39 : x.i >= 39).map(x => `<a href="#/biblia/${x.i}">${esc(x.bk.n)}</a>`).join('')}</div></div>
        <p class="muted" style="text-align:center;font-size:calc(13px * var(--fs));margin-top:18px">Reina-Valera 1960® © Sociedades Bíblicas en América Latina, 1960. Renovado © Sociedades Bíblicas Unidas, 1988. Utilizado con permiso.</p>`;
      return;
    }
    const bk = BIBLE.libros[b];
    if (!bk) return go('#/biblia');
    if (isNaN(c)) {
      view.innerHTML = `<div class="lesson-top" style="position:static"><a class="icon-btn" href="#/biblia" aria-label="Volver">${icon.back}</a><h1 style="font-size:calc(24px * var(--fs))">${esc(bk.n)}</h1></div>
        <div class="chapters fade-in">${bk.c.map((_, i) => `<a href="#/biblia/${b}/${i + 1}">${i + 1}</a>`).join('')}</div>`;
      return;
    }
    const cap = bk.c[c - 1];
    if (!cap) return go(`#/biblia/${b}`);
    const prev = c > 1 ? `#/biblia/${b}/${c - 1}` : b > 0 ? `#/biblia/${b - 1}/${BIBLE.libros[b - 1].c.length}` : null;
    const next = c < bk.c.length ? `#/biblia/${b}/${c + 1}` : b < 65 ? `#/biblia/${b + 1}/1` : null;
    const back = returnTo ? returnTo.hash : `#/biblia/${b}`;
    const backBtn = returnTo ? `<a class="btn return-btn" href="${returnTo.hash}">${icon.back} Volver a la lección ${returnTo.id}</a>` : '';
    view.innerHTML = `<div class="lesson-top"><a class="icon-btn" href="${back}" aria-label="${returnTo ? 'Volver a la lección' : 'Volver'}">${icon.back}</a><h1 style="font-size:calc(23px * var(--fs))">${esc(bk.n)} ${c}</h1></div>
      ${backBtn}
      <div class="reader fade-in">${cap.map((t, i) => `<p id="v${i + 1}" class="${v === i + 1 ? 'hl' : ''}" data-verse='${esc(JSON.stringify({ b, c, v: [i + 1], t: `${bk.n} ${c}:${i + 1}` }))}'><sup>${i + 1}</sup>${esc(t)}</p>`).join('')}</div>
      <p class="muted" style="font-size:calc(13px * var(--fs));text-align:center">Toca un versículo para guardarlo en favoritos.</p>
      <div class="pager">${prev ? `<a class="btn ghost" href="${prev}">${icon.back} Anterior</a>` : '<span></span>'}${next ? `<a class="btn ghost" href="${next}">Siguiente ${icon.arrow}</a>` : '<span></span>'}</div>
      ${backBtn ? `<div style="margin-top:14px">${backBtn}</div>` : ''}`;
    if (v) setTimeout(() => { const el = document.getElementById('v' + v); if (el) el.scrollIntoView({ block: 'center' }); }, 50);
  }
  view.addEventListener('click', e => {
    const bt = e.target.closest('[data-bt]');
    if (bt) { bibleTab = bt.dataset.bt; renderBible([]); return; }
    const pv = e.target.closest('[data-verse]');
    if (pv) showRef(JSON.parse(pv.dataset.verse));
  });
  let searchTimer;
  view.addEventListener('input', e => {
    if (e.target.id !== 'bsearch') return;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => doSearch(e.target.value), 250);
  });
  function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function doSearch(qs) {
    const out = $('#bresults'); const books = $('#bbooks');
    const q = norm(qs.trim());
    if (q.length < 3) { out.innerHTML = ''; books.hidden = false; return; }
    books.hidden = true;
    const res = [];
    BIBLE.libros.forEach((bk, b) => bk.c.forEach((cap, ci) => cap.forEach((t, vi) => {
      if (res.length < 80 && norm(t).includes(q)) res.push({ b, c: ci + 1, v: vi + 1, t, n: bk.n });
    })));
    out.innerHTML = res.length ? `<p class="muted">${res.length === 80 ? 'Primeros 80 resultados' : res.length + ' resultados'}</p>` + res.map(r => {
      const i = norm(r.t).indexOf(q);
      const txt = esc(r.t.slice(0, i)) + '<mark>' + esc(r.t.slice(i, i + q.length)) + '</mark>' + esc(r.t.slice(i + q.length));
      return `<a class="result-item" href="#/biblia/${r.b}/${r.c}/${r.v}"><b>${esc(r.n)} ${r.c}:${r.v}</b><span>${txt}</span></a>`;
    }).join('') : '<p class="empty">No se encontraron resultados.</p>';
  }

  /* ---------- Progreso ---------- */
  function renderProgress() {
    document.body.classList.remove('no-tabbar');
    const done = Object.entries(P.done);
    const sc = done.reduce((a, [, d]) => a + d.score, 0), tt = done.reduce((a, [, d]) => a + d.total, 0);
    const decs = Object.keys(P.decisions).map(Number).sort((a, b) => a - b);
    view.innerHTML = `<h1 class="step-title fade-in">Mi progreso</h1>
      <div class="stats fade-in"><div class="stat"><b>${done.length}</b><small>de 28 lecciones</small></div>
        <div class="stat"><b>${tt ? Math.round((sc / tt) * 100) : 0}%</b><small>aciertos</small></div>
        <div class="stat"><b>${P.favs.length}</b><small>favoritos</small></div></div>
      <h2 class="section-title">Mis medallas</h2>
      <div class="medals">${[1, 2, 3, 4, 5, 6].map(u => { const ok = unitDone(u); const n = LESSONS.find(l => l.unidad === u).unidadNombre; return `<div class="medal ${ok ? '' : 'locked'}"><img src="${medalUrl(u)}" alt=""><small>${esc(n)}</small></div>`; }).join('')}</div>
      ${done.length === LESSONS.length ? `<a class="btn gold" href="#/certificado" style="margin:4px 0 24px">🎓 Ver mi certificado</a>` : `<p class="muted" style="margin:0 0 24px;text-align:center">Completa las 28 lecciones para recibir tu certificado (${done.length}/28).</p>`}
      <h2 class="section-title">Mis decisiones</h2>
      ${decs.length ? decs.map(id => { const L = LESSONS.find(l => l.id === id); return L ? `<div class="list-item"><span class="ic">${id}</span><div><p>${esc(L.decision)}</p><small>${esc(L.creencia)}</small></div></div>` : ''; }).join('') : '<p class="empty">Las decisiones que marques al final de cada lección aparecerán aquí.</p>'}
      <h2 class="section-title" style="margin-top:24px">Versículos favoritos</h2>
      ${P.favs.length ? P.favs.slice().reverse().map(f => { const vs = getVerses(f.r); return `<button class="result-item" style="width:100%;text-align:left" data-ref='${esc(JSON.stringify(f.r))}'><b>${esc(f.r.t)}</b><span>${esc(vs.map(v => v.t).join(' '))}</span></button>`; }).join('') : '<p class="empty">Toca el corazón al leer un versículo para guardarlo aquí.</p>'}`;
  }

  /* ---------- Ajustes ---------- */
  const STYLES = [
    { k: 'clasico', n: 'Clásico', d: 'Sereno', bg: '#F8F3EA', c: ['#1E5B5A', '#C08A2B', '#2C6E91'] },
    { k: 'vibrante', n: 'Vibrante', d: 'Juvenil', bg: 'linear-gradient(135deg,#7C3AED,#DB2777)', c: ['#F59E0B', '#06B6D4', '#84CC16'] },
    { k: 'energia', n: 'Energía', d: 'Juvenil', bg: 'linear-gradient(135deg,#0B63F6,#00B8D9)', c: ['#FF7A1A', '#16A34A', '#E11D48'] }
  ];
  function styleButtons(attr, small) {
    return STYLES.map(st => `<button class="style-card ${P.style === st.k ? 'on' : ''}" ${attr}="${st.k}">
        <div class="sw" style="background:${st.bg}${small ? ';height:40px' : ''}">${st.c.map(c => `<i style="background:${c}"></i>`).join('')}</div>${st.n}<small>${st.d}</small></button>`).join('');
  }
  function styleCards(attr, small) { return `<div class="styles">${styleButtons(attr, small)}</div>`; }
  function guidePreview() {
    if (P.style === 'clasico') return '';
    if (P.guia === 'off' || !guideOn()) return `<div class="guide-preview off"><span>Sin guía</span></div>`;
    return `<div class="guide-preview">${slotHTML('', 'wave', 2400, 'idle')}<b>${guideName()}</b></div>`;
  }
  function renderSettings() {
    document.body.classList.remove('no-tabbar');
    view.innerHTML = `<h1 class="step-title fade-in">Ajustes</h1>
      <div class="setting"><label for="nombre">Tu nombre</label><input id="nombre" class="search" style="margin:0;max-width:190px;height:42px" maxlength="30" value="${esc(nombre())}" placeholder="Opcional"></div>
      <h2 class="section-title">Estilo</h2>
      <div class="style-area ${P.style === 'clasico' ? '' : 'with-guide'}">${styleButtons('data-style-set', false)}${guidePreview()}</div>
      ${P.style === 'clasico' ? '' : `<div class="setting stack guide-row"><div><label>Personaje guía</label><br><small class="muted">Te acompaña en los estilos Vibrante y Energía</small></div><div class="seg" style="margin:0">${[['chico', 'Pedro'], ['chica', 'María'], ['off', 'Ninguno']].map(([k, n]) => `<button data-guia-set="${k}" class="${P.guia === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>`}
      <div class="setting"><label for="fs">Tamaño de letra</label><input id="fs" type="range" min="0.9" max="1.3" step="0.05" value="${P.fs}"></div>
      <div class="setting stack"><label>Tema</label><div class="seg" style="margin:0">${[['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, n]) => `<button data-theme-set="${k}" class="${P.theme === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      ${installEvt && !isNative() ? `<div class="setting"><div><label>Instalar</label><br><small class="muted">Agrega Escrito Está a tu pantalla de inicio y úsala sin conexión.</small></div><button class="btn" style="width:auto;min-height:42px" data-install>Instalar</button></div>` : ''}
      <div class="setting"><label>Bienvenida</label><button class="btn ghost" style="width:auto;min-height:42px" data-rewelcome>Ver otra vez</button></div>
      <div class="setting"><div><label>Reiniciar progreso</label><br><small class="muted">Borra lecciones, respuestas y decisiones.</small></div><button class="btn ghost" style="width:auto;min-height:42px" data-reset>Reiniciar</button></div>
      <div class="about"><p><b>Escrito Está</b> · versión 2.7</p><p>Un estudio interactivo de las 28 creencias fundamentales de la Iglesia Adventista del Séptimo Día, a la luz de la Biblia.</p><p>Desarrollado por <b>Ricardo Vera</b><br>Rickelisoft · rickelisoft@gmail.com</p><p>Textos bíblicos: Reina-Valera 1960® © Sociedades Bíblicas en América Latina, 1960. Renovado © Sociedades Bíblicas Unidas, 1988. Utilizado con permiso.</p></div>`;
  }
  view.addEventListener('click', e => {
    if (!e.target.closest('[data-install]') || !installEvt) return;
    installEvt.prompt();
    installEvt.userChoice.finally(() => { installEvt = null; if (location.hash === '#/ajustes') renderSettings(); });
  });
  view.addEventListener('input', e => {
    if (e.target.id === 'fs') { P.fs = +e.target.value; save(); applyPrefs(); }
    if (e.target.id === 'nombre') { P.nombre = e.target.value.slice(0, 30); save(); }
  });
  view.addEventListener('click', e => {
    const th = e.target.closest('[data-theme-set]');
    if (th) { P.theme = th.dataset.themeSet; save(); applyPrefs(); renderSettings(); return; }
    if (e.target.closest('[data-rewelcome]')) { P.onboarded = false; wStep = 0; save(); go('#/'); return; }
    const gs = e.target.closest('[data-guia-set]');
    if (gs) { P.guia = gs.dataset.guiaSet; save(); renderSettings(); syncGuide(); return; }
    const sy = e.target.closest('[data-style-set]');
    if (sy) { P.style = sy.dataset.styleSet; save(); applyPrefs(); renderSettings(); syncGuide(); return; }
    if (e.target.closest('[data-reset]')) {
      openSheet(`<h3 id="sheet-title">¿Reiniciar todo?</h3><p>Se borrarán tus lecciones completadas, respuestas, decisiones y favoritos. Esta acción no se puede deshacer.</p>
        <div class="row" style="margin-top:16px"><button class="btn ghost" data-close>Cancelar</button><button class="btn" style="background:var(--bad)" id="confirm-reset">Sí, reiniciar</button></div>`);
      $('#confirm-reset').onclick = () => { const keep = { fs: P.fs, theme: P.theme }; P = Object.assign({}, defaults, keep); save(); closeSheet(); lessonState = null; toast('Progreso reiniciado'); renderSettings(); };
    }
  });

  /* ---------- Portada en cada apertura ---------- */
  const PROMESAS = ['Jeremías 29:11', 'Isaías 41:10', 'Filipenses 4:13', 'Salmos 23:1', 'Mateo 11:28', 'Josué 1:9', 'Salmos 46:1', 'Isaías 40:31', 'Romanos 8:28', 'Juan 14:27', 'Salmos 37:5', 'Proverbios 3:5-6', 'Lamentaciones 3:22-23', '2 Corintios 12:9', 'Mateo 28:20', 'Juan 3:16', 'Isaías 43:2', 'Salmos 121:1-2', 'Salmos 91:1-2', '1 Pedro 5:7', 'Filipenses 4:6-7', 'Hebreos 13:5', 'Salmos 27:1', 'Isaías 26:3', 'Juan 16:33', 'Apocalipsis 21:4', 'Juan 14:2-3', 'Mateo 6:33', 'Salmos 119:105', 'Deuteronomio 31:8', 'Isaías 54:10', 'Sofonías 3:17', 'Salmos 55:22', 'Romanos 8:38-39', 'Salmos 34:18', '1 Juan 1:9'];
  let splashShown = false;
  function parseSimpleRef(t) {
    const m = t.match(/^(.+) (\d+):(\d+)(?:-(\d+))?$/);
    const b = BIBLE.libros.findIndex(x => x.n === m[1]);
    const a = +m[3], z = m[4] ? +m[4] : a;
    return { b, c: +m[2], v: Array.from({ length: z - a + 1 }, (_, i) => a + i), t };
  }
  function renderSplash() {
    document.body.classList.add('no-tabbar');
    const r = parseSimpleRef(PROMESAS[Math.floor(Math.random() * PROMESAS.length)]);
    const text = getVerses(r).map(v => v.t).join(' ');
    const bg = new URL('img/bienvenida.jpg', location.href).href;
    view.innerHTML = `<div class="welcome2"><section class="w w0 splash" style="--wbg:url('${bg}')">
      <div class="w0-glow" aria-hidden="true"></div>
      <div class="w0-top w-anim"><img src="img/icon-192.png" alt="" class="welcome-icon"><h1>Escrito Está</h1>${nombre() ? `<p>¡Qué bueno verte, ${esc(nombre())}!</p>` : '<p>La Biblia, una verdad a la vez.</p>'}</div>
      <div class="splash-verse card w-anim"><span class="eyebrow">Una promesa para hoy</span><p>“${esc(text)}”</p><small>${esc(r.t)}</small></div>
      <div class="w-bottom"><button class="btn" data-splash-go>Continuar</button></div></section></div>`;
  }
  view.addEventListener('click', e => {
    if (e.target.closest('[data-splash-go]')) { splashShown = true; route(); }
  });

  /* ---------- Bienvenida (4 pasos) ---------- */
  let wStep = 0;
  const WICON = {
    book: '<svg viewBox="0 0 24 24"><path d="M12 6.5C10.3 5 7.9 4.3 4 4.5v13c3.9-.2 6.3.5 8 2 1.7-1.5 4.1-2.2 8-2v-13c-3.9-.2-6.3.5-8 2zm-1 10.6c-1.6-.8-3.5-1.2-5-1.2V6.5c1.8 0 3.6.5 5 1.4zm7-1.2c-1.5 0-3.4.4-5 1.2V7.9c1.4-.9 3.2-1.4 5-1.4z"/></svg>',
    tap: '<svg viewBox="0 0 24 24"><path d="M9 11.2V6.5a2 2 0 1 1 4 0v3.7l3.9.7c1.1.2 1.9 1.2 1.8 2.3l-.5 5.3A2.7 2.7 0 0 1 15.5 21h-4.1c-.9 0-1.7-.4-2.2-1.1l-3.6-5a1.6 1.6 0 0 1 2.3-2.2zM11 2a4.5 4.5 0 0 1 4.4 5.4l-1.9-.3A2.5 2.5 0 1 0 8.6 6.3l-1.9.5A4.5 4.5 0 0 1 11 2z"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="m14.1 5.9 4 4L8 20H4v-4zm1.4-1.4 1.6-1.6a1.5 1.5 0 0 1 2.1 0l1.9 1.9a1.5 1.5 0 0 1 0 2.1l-1.6 1.6z"/></svg>',
    medal: '<svg viewBox="0 0 24 24"><path d="M7 2h4l1 3 1-3h4l-3.2 6.4A6.5 6.5 0 1 1 10.2 8.4zm5 8a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm0 1.6 1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.2-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z"/></svg>'
  };
  function welcomeDots() {
    return `<div class="w-dots" role="tablist">${[0, 1, 2, 3].map(i => `<button class="${i === wStep ? 'on' : ''}" data-wgo="${i}" aria-label="Paso ${i + 1}"></button>`).join('')}</div>`;
  }
  function renderWelcome() {
    document.body.classList.add('no-tabbar');
    const youth = P.style !== 'clasico';
    const bg = new URL('img/bienvenida.jpg', location.href).href;
    let html = '';
    if (wStep === 0) {
      html = `<section class="w w0" style="--wbg:url('${bg}')">
        <div class="w0-glow" aria-hidden="true"></div>
        <div class="w0-top w-anim"><img src="img/icon-192.png" alt="" class="welcome-icon"><h1>Escrito Está</h1><p>La Biblia, una verdad a la vez.</p></div>
        <div class="w-bottom">${welcomeDots()}<button class="btn" data-wnext>Comenzar</button></div></section>`;
    } else if (wStep === 1) {
      const items = [['book', 'Lee la Biblia', 'Toca cualquier cita y el versículo se abre al instante.'], ['tap', 'Responde y descubre', 'Cada pregunta te lleva a lo que enseña la Palabra.'], ['pen', 'Memoriza', 'Completa versículos clave tocando las palabras.'], ['medal', 'Avanza y celebra', 'Gana medallas por unidad y un certificado final.']];
      html = `<section class="w w1"><div class="w-head w-anim"><span class="eyebrow">28 lecciones · 6 unidades</span><h1>Así vas a estudiar</h1></div>
        <div class="w-list">${items.map(([ic, t, d], i) => `<div class="w-item" style="animation-delay:${0.08 * i + 0.1}s"><span class="w-ic">${WICON[ic]}</span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}</div>
        <div class="w-bottom">${welcomeDots()}<div class="row"><button class="btn ghost" data-wback>Atrás</button><button class="btn" data-wnext>Siguiente</button></div></div></section>`;
    } else if (wStep === 2) {
      html = `<section class="w w2"><div class="w-head w-anim"><span class="eyebrow">Paso final</span><h1>Hazla tuya</h1></div>
        <div class="w-stage">${youth && P.guia !== 'off' ? slotHTML('w-guide', 'wave', 2200, 'idle') : `<div class="w-stage-note">${youth ? 'Sin personaje guía' : 'En los estilos Vibrante y Energía te acompañan Pedro o María.'}</div>`}</div>
        <div class="card w-form">
          <label class="eyebrow" for="w-name">¿Cómo te llamas?</label>
          <input id="w-name" class="search" maxlength="30" placeholder="Tu nombre (opcional)" value="${esc(nombre())}" autocomplete="given-name">
          <div class="eyebrow" style="margin-bottom:8px">Estilo</div>
          <div style="margin-bottom:14px">${styleCards('data-wstyle', true)}</div>
          ${youth ? `<div class="guide-row"><div class="eyebrow" style="margin-bottom:8px">¿Quién te acompaña?</div>
          <div class="seg" style="margin:0">${[['chico', 'Pedro'], ['chica', 'María'], ['off', 'Nadie']].map(([k, n]) => `<button data-wguia="${k}" class="${P.guia === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>` : ''}
        </div>
        <div class="w-bottom">${welcomeDots()}<div class="row"><button class="btn ghost" data-wback>Atrás</button><button class="btn" data-wnext>Listo</button></div></div></section>`;
    } else {
      const n = nombre();
      html = `<section class="w w3"><div class="w-stage big">${youth && P.guia !== 'off' ? slotHTML('w-guide', 'celebrate') : `<img src="img/icon-192.png" alt="" class="w3-icon">`}</div>
        <div class="w-head w-anim" style="text-align:center"><h1>¡Todo listo${n ? ', ' + esc(n) : ''}!</h1><p class="muted">${youth && P.guia !== 'off' ? `${guideName()} te acompañará en cada lección.` : 'Tu estudio comienza ahora.'}</p></div>
        <div class="card w-verse"><p>“Lámpara es a mis pies tu palabra, y lumbrera a mi camino.”</p><small>Salmos 119:105</small></div>
        <div class="w-bottom">${welcomeDots()}<button class="btn" data-wfinish="1">Empezar la lección 1</button><button class="btn ghost" data-wfinish="0" style="margin-top:10px">Ir al inicio</button></div></section>`;
    }
    view.innerHTML = `<div class="welcome2">${html}</div>`;
    syncGuide();
  }
  function wGo(i) { wStep = Math.max(0, Math.min(3, i)); renderWelcome(); }
  view.addEventListener('click', e => {
    if (!view.querySelector('.welcome2')) return;
    const nm = $('#w-name'); if (nm) { P.nombre = nm.value.slice(0, 30); save(); }
    const t = e.target;
    const ws = t.closest('[data-wstyle]'), wg = t.closest('[data-wguia]'), wd = t.closest('[data-wgo]'), wf = t.closest('[data-wfinish]');
    if (ws) { P.style = ws.dataset.wstyle; save(); applyPrefs(); renderWelcome(); }
    else if (wg) { P.guia = wg.dataset.wguia; save(); renderWelcome(); }
    else if (wd) wGo(+wd.dataset.wgo);
    else if (t.closest('[data-wnext]')) wGo(wStep + 1);
    else if (t.closest('[data-wback]')) wGo(wStep - 1);
    else if (wf) { P.onboarded = true; save(); go(wf.dataset.wfinish === '1' ? '#/leccion/1' : '#/'); }
  });
  // deslizar entre pasos
  let wx = null;
  view.addEventListener('touchstart', e => { if (view.querySelector('.welcome2') && !e.target.closest('input')) wx = e.touches[0].clientX; }, { passive: true });
  view.addEventListener('touchend', e => {
    if (wx == null || !view.querySelector('.welcome2')) return;
    const dx = e.changedTouches[0].clientX - wx; wx = null;
    if (Math.abs(dx) > 60) wGo(wStep + (dx < 0 ? 1 : -1));
  });

  /* ---------- Certificado ---------- */
  function fechaLarga(d) {
    const m = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return `${d.getDate()} de ${m[d.getMonth()]} de ${d.getFullYear()}`;
  }
  function wrapText(ctx, text, x, y, maxW, lh) {
    const words = text.split(' '); let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; } else line = t;
    }
    ctx.fillText(line, x, y); return y;
  }
  async function drawCertificate() {
    const img = new Image(); img.src = 'img/certificado.jpg';
    await img.decode();
    try { await Promise.all(['700 80px Lora', 'italic 400 80px Lora', '700 40px Nunito', '400 40px Nunito'].map(f => document.fonts.load(f))); } catch (e) { /* fuentes del sistema */ }
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    const W = c.width, H = c.height, cx = W / 2, k = W / 2000;
    const last = Math.max(...Object.values(P.done).map(d => d.at || Date.now()));
    ctx.textAlign = 'center'; ctx.fillStyle = '#2F4A2A';
    ctx.font = `800 ${34 * k}px Nunito, sans-serif`; ctx.fillText('E S C R I T O   E S T Á', cx, H * 0.2);
    ctx.font = `700 ${92 * k}px Lora, Georgia, serif`; ctx.fillText('Certificado', cx, H * 0.31);
    ctx.fillStyle = '#7A6A4A'; ctx.font = `400 ${36 * k}px Nunito, sans-serif`; ctx.fillText('Se otorga con alegría a', cx, H * 0.4);
    ctx.fillStyle = '#1E2833'; ctx.font = `italic 400 ${100 * k}px Lora, Georgia, serif`; ctx.fillText(nombre() || 'Estudiante de la Palabra', cx, H * 0.51);
    ctx.strokeStyle = '#C08A2B'; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(cx - 420 * k, H * 0.545); ctx.lineTo(cx + 420 * k, H * 0.545); ctx.stroke();
    ctx.fillStyle = '#3C4855'; ctx.font = `400 ${38 * k}px Nunito, sans-serif`;
    wrapText(ctx, 'por haber completado con dedicación el estudio bíblico de las 28 creencias fundamentales.', cx, H * 0.62, 1200 * k, 52 * k);
    ctx.fillStyle = '#7A6A4A'; ctx.font = `italic 400 ${32 * k}px Lora, Georgia, serif`;
    ctx.fillText('“Escudriñad las Escrituras… ellas son las que dan testimonio de mí.” — Juan 5:39', cx, H * 0.75);
    ctx.fillStyle = '#2F4A2A'; ctx.font = `700 ${32 * k}px Nunito, sans-serif`; ctx.fillText(fechaLarga(new Date(last)), cx, H * 0.83);
    return c;
  }
  async function renderCertificate() {
    document.body.classList.remove('no-tabbar');
    if (Object.keys(P.done).length < LESSONS.length) return go('#/progreso');
    view.innerHTML = `<div class="lesson-top"><a class="icon-btn" href="#/progreso" aria-label="Volver">${icon.back}</a><h1 style="font-size:calc(23px * var(--fs))">Mi certificado</h1></div><p class="empty">Preparando tu certificado…</p>`;
    const c = await drawCertificate();
    const url = c.toDataURL('image/png');
    view.innerHTML = `<div class="lesson-top"><a class="icon-btn" href="#/progreso" aria-label="Volver">${icon.back}</a><h1 style="font-size:calc(23px * var(--fs))">Mi certificado</h1></div>
      <img class="cert-img fade-in" src="${url}" alt="Certificado de estudio de las 28 creencias fundamentales">
      <button class="btn gold" data-cert-share style="margin-top:18px">Guardar o compartir</button>
      <p class="muted" style="text-align:center;font-size:calc(14px * var(--fs));margin-top:10px">También puedes mantener presionada la imagen para guardarla.</p>`;
    $('[data-cert-share]').onclick = () => shareImage(url, 'certificado-escrito-esta.png');
  }
  async function shareImage(dataUrl, filename) {
    const cap = window.Capacitor && window.Capacitor.Plugins;
    try {
      if (cap && cap.Filesystem && cap.Share && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
        const r = await cap.Filesystem.writeFile({ path: filename, data: dataUrl.split(',')[1], directory: 'CACHE' });
        await cap.Share.share({ title: 'Mi certificado', text: 'Completé el estudio de las 28 creencias fundamentales en Escrito Está.', url: r.uri, dialogTitle: 'Guardar o compartir' });
        return;
      }
      const a = document.createElement('a'); a.href = dataUrl; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { toast('No se pudo compartir. Mantén presionada la imagen.'); }
  }

  /* ---------- Rutas ---------- */
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function route() {
    closeSheet();
    stopConfetti();
    const parts = (location.hash || '#/').replace(/^#\/?/, '').split('/').filter(Boolean);
    const tab = parts[0] || 'inicio';
    $$('#tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === (tab === 'leccion' ? 'inicio' : tab)));
    if (!P.onboarded) { splashShown = true; $$('#tabbar a').forEach(a => a.classList.remove('on')); renderWelcome(); return; }
    if (!splashShown) { $$('#tabbar a').forEach(a => a.classList.remove('on')); renderSplash(); return; }
    if (tab === 'leccion') {
      if (returnTo && location.hash === returnTo.hash) { pendingScroll = returnTo.y; returnTo = null; }
      openLesson(+parts[1], parts[2] != null ? +parts[2] : null); return;
    }
    if (tab !== 'biblia') returnTo = null;
    if (tab === 'certificado') { renderCertificate(); return; }
    document.body.classList.remove('no-tabbar');
    if (tab === 'biblia') renderBible(parts.slice(1));
    else if (tab === 'progreso') renderProgress();
    else if (tab === 'ajustes') renderSettings();
    else { lessonState = null; renderHome(); }
    window.scrollTo(0, 0);
    syncGuide();
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  // Botón "atrás" de Android (Capacitor)
  document.addEventListener('backbutton', () => { if (!sheet.hidden) closeSheet(); else history.back(); });

  /* ---------- Versión web: instalación y uso sin conexión ---------- */
  function isNative() { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (location.hash === '#/ajustes') renderSettings(); });
  if (!isNative() && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  /* ---------- Inicio de la app ---------- */
  applyPrefs();
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyPrefs);
  view.innerHTML = '<p class="empty">Cargando…</p>';
  Promise.all([fetch('data/lecciones.json').then(r => r.json()), fetch('data/biblia.json').then(r => r.json())])
    .then(([l, b]) => { LESSONS = l; BIBLE = b; route(); })
    .catch(() => { view.innerHTML = '<p class="empty">No se pudieron cargar los datos de la app.</p>'; });
})();
