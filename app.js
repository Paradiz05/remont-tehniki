'use strict';
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const draft = {desc: '', photos: []};
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
const G = window.GUIDES, C = window.CODES;
const appliance = id => G.appliances.find(a => a.id === id);
const problem = id => G.problems.find(p => p.id === id);
const DIFF = {1: ['Легко', 'd1'], 2: ['Средне', 'd2'], 3: ['Сложно', 'd3']};

const FREE_MODELS = [
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-26b-a4b-it:free',
  'openrouter/free'
];

function md(text) {
  const lines = esc(text).split('\n');
  let html = '', list = null;
  const inline = s => s
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  for (let l of lines) {
    const t = l.trim();
    let m;
    if (!t) { close(); continue; }
    if ((m = t.match(/^(#{1,4})\s+(.*)/))) { close(); const n = Math.min(m[1].length + 1, 4); html += `<h${n}>${inline(m[2])}</h${n}>`; continue; }
    if ((m = t.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += `<li>${inline(m[1])}</li>`; continue; }
    if ((m = t.match(/^[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(m[1])}</li>`; continue; }
    if (/^\|?\s*:?-{3,}/.test(t)) continue;
    if (t.startsWith('|')) { close(); html += '<p>' + inline(t.replace(/^\||\|$/g, '').split('|').map(x => x.trim()).join(' - ')) + '</p>'; continue; }
    close(); html += `<p>${inline(t)}</p>`;
  }
  close();
  return html;
}

function guideCard(p) {
  const d = DIFF[p.difficulty] || DIFF[1];
  return `<a class="card" href="#/p/${p.id}"><div class="t">${esc(p.title)}</div><div class="s">${esc(p.short)}</div><span class="badge ${d[1]}">${d[0]}</span><span class="badge">${esc(p.time)}</span></a>`;
}

function setTab(tab) {
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  $('#back').hidden = location.hash === '' || location.hash === '#/';
}

const views = {
  home() {
    setTab('home');
    app.innerHTML = `
      <div class="hero"><h1 style="margin-top:0">Сам себе мастер</h1>
      <p>Пошаговые инструкции по ремонту - простым языком. Или сфотографируйте поломку, и ИИ подскажет, что делать.</p>
      <a class="btn block" href="#/diagnose">&#128247; Определить поломку по фото</a></div>
      <input type="search" id="q" placeholder="Поиск: «не сливает», «E15», «гудит»...">
      <div id="sr"></div>
      <h2>Выберите технику</h2>
      <div class="grid2">${G.appliances.map(a => `<a class="card big" href="#/a/${a.id}"><span class="e">${a.icon}</span><span class="t">${esc(a.name)}</span></a>`).join('')}</div>
      <h2>Основы - прочитать в первую очередь</h2>
      ${G.basics.map(b => `<a class="card" href="#/b/${b.id}"><div class="t">${b.icon} ${esc(b.title)}</div><div class="s">${esc(b.short)}</div></a>`).join('')}`;
    $('#q').addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase();
      $('#sr').innerHTML = q.length < 2 ? '' : searchAll(q);
    });
  },
  a(id) {
    const a = appliance(id); if (!a) return views.home();
    setTab('home');
    const list = G.problems.filter(p => p.appliance === id);
    app.innerHTML = `<h1>${a.icon} ${esc(a.name)}</h1>
      <a class="card" href="#/b/${a.deviceArticle}"><div class="t">&#128214; Как она устроена</div><div class="s">Из чего состоит и как работает - 5 минут чтения</div></a>
      <a class="card" href="#/codes/${id}"><div class="t">&#9888; Коды ошибок по маркам</div><div class="s">Что значит код на дисплее и что делать</div></a>
      <h2>Что случилось?</h2>${list.map(guideCard).join('')}`;
  },
  p(id) {
    const p = problem(id); if (!p) return views.home();
    setTab('home');
    const done = store.get('done_' + id, []);
    const d = DIFF[p.difficulty] || DIFF[1];
    const a = appliance(p.appliance);
    app.innerHTML = `<div class="muted">${a.icon} ${esc(a.name)}</div><h1>${esc(p.title)}</h1>
      <span class="badge ${d[1]}">${d[0]}</span><span class="badge">&#9201; ${esc(p.time)}</span>
      <p>${esc(p.intro)}</p>
      <div class="warn">&#9889; <b>Безопасность:</b> перед тем как лезть внутрь машины - <b>выньте вилку из розетки</b> и <b>перекройте кран воды</b>. Подстелите тряпки - внутри всегда есть немного воды.</div>
      <h2>Частые причины</h2><ul>${p.causes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
      ${p.tools?.length ? `<h2>Что понадобится</h2><ul>${p.tools.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <h2>Пошагово - от простого к сложному</h2>
      <p class="muted">Делайте шаги по порядку. После каждого шага проверьте машину - возможно, дальше идти не нужно. Отмечайте галочкой сделанное.</p>
      ${p.steps.map((s, i) => `<div class="step ${done.includes(i) ? 'done' : ''}" data-i="${i}">
        <div class="h"><span class="n">${i + 1}</span>${esc(s.title)}</div>
        ${s.text.split('\n').map(t => `<p>${md(t).replace(/^<p>|<\/p>$/g, '')}</p>`).join('')}
        ${s.why ? `<div class="why">&#128161; <b>Зачем:</b> ${esc(s.why)}</div>` : ''}
        ${s.warn ? `<div class="warn">&#9888; ${esc(s.warn)}</div>` : ''}
        <label><input type="checkbox" ${done.includes(i) ? 'checked' : ''}> Сделано</label></div>`).join('')}
      ${p.master ? `<h2>Когда лучше вызвать мастера</h2><div class="tip">${esc(p.master)}</div>` : ''}
      ${p.videos?.length ? `<h2>Видео</h2>${p.videos.map(v => `<a class="vid" href="${v.u}" target="_blank" rel="noopener">&#9654; ${esc(v.t)}</a>`).join('')}` : ''}
      <h2>Не помогло?</h2><a class="btn block" href="#/diagnose?a=${p.appliance}">&#128247; Спросить ИИ по фото</a>`;
    app.querySelectorAll('.step input').forEach(cb => cb.addEventListener('change', e => {
      const step = e.target.closest('.step'), i = +step.dataset.i;
      const cur = new Set(store.get('done_' + id, []));
      e.target.checked ? cur.add(i) : cur.delete(i);
      store.set('done_' + id, [...cur]);
      step.classList.toggle('done', e.target.checked);
    }));
  },
  b(id) {
    const b = G.basics.concat(G.articles || []).find(x => x.id === id); if (!b) return views.home();
    setTab('home');
    app.innerHTML = `<h1>${b.icon || ''} ${esc(b.title)}</h1><div class="result">${md(b.body)}</div>`;
  },
  codes(applianceId, brandId) {
    setTab('codes');
    if (!applianceId) {
      app.innerHTML = `<h1>Коды ошибок</h1><p class="muted">Если на дисплее буква с цифрой (E15, 4E, F05...) - машина сама подсказывает, где поломка.</p>
        ${G.appliances.map(a => `<a class="card" href="#/codes/${a.id}"><div class="t">${a.icon} ${esc(a.name)}</div></a>`).join('')}`;
      return;
    }
    const brands = C[applianceId] || [];
    if (!brandId) {
      app.innerHTML = `<h1>Коды: ${esc(appliance(applianceId).name)}</h1><p class="muted">Выберите марку (написана на передней панели).</p>
        ${brands.map(b => `<a class="card" href="#/codes/${applianceId}/${b.id}"><div class="t">${esc(b.brand)}</div><div class="s">${b.codes.length} кодов</div></a>`).join('')}`;
      return;
    }
    const b = brands.find(x => x.id === brandId);
    app.innerHTML = `<h1>${esc(b.brand)}</h1>${b.note ? `<div class="tip">${esc(b.note)}</div>` : ''}
      <div class="tip">Коды немного отличаются у разных моделей одной марки. Сверьте с бумажной инструкцией к вашей модели (её можно найти в интернете по модели с наклейки на торце двери).</div>
      <table><tr><th>Код</th><th>Что значит и что делать</th></tr>
      ${b.codes.map(c => `<tr><td class="code">${esc(c[0])}</td><td><b>${esc(c[1])}</b><br>${esc(c[2])}${c[3] ? `<br><a href="#/p/${c[3]}">&#8594; Пошаговая инструкция</a>` : ''}</td></tr>`).join('')}</table>`;
  },
  diagnose(params) {
    setTab('diagnose');
    const key = hasKey();
    const pre = params.get('a') || store.get('last_appliance', 'pmm');
    app.innerHTML = `<h1>&#128247; ИИ-диагностика</h1>
      ${key ? '' : `<div class="warn">Сначала один раз добавьте бесплатный ключ ИИ (GigaChat от Сбера) в <a href="#/settings">Настройках</a> (2 минуты).</div>`}
      <b>1. Что за техника?</b>
      <div class="seg">${G.appliances.map(a => `<label><input type="radio" name="ap" value="${a.id}" ${a.id === pre ? 'checked' : ''}><span>${a.icon} ${esc(a.short)}</span></label>`).join('')}</div>
      <b>2. Марка и модель</b> <span class="muted">(с наклейки на двери или сзади, можно пропустить)</span>
      <input type="text" id="model" placeholder="Например: Midea MFD 45S320 W" value="${esc(store.get('last_model', ''))}">
      <b>3. Что не работает?</b> <span class="muted">Опишите своими словами: что происходит, есть ли код на дисплее, какие звуки, есть ли вода внутри.</span>
      <textarea id="desc" placeholder="Например: включается, время на дисплее есть, но вода не набирается и не моет. Ошибки нет.">${esc(draft.desc)}</textarea>
      <b>4. Фото</b> <span class="muted">(до 4 штук: панель, код ошибки, место поломки, наклейка с моделью)</span>
      <div class="photos" id="photos"></div>
      <label class="btn gray block" style="margin:6px 0 14px">&#128247; Добавить фото<input type="file" id="file" accept="image/*" multiple class="vh"></label>
      <button class="btn block" id="go">&#128269; Найти причину</button>
      <div id="out"></div>`;
    const photos = draft.photos;
    $('#desc').oninput = e => { draft.desc = e.target.value; };
    $('#model').oninput = e => store.set('last_model', e.target.value.trim());
    document.querySelectorAll('input[name=ap]').forEach(r => r.onchange = () => store.set('last_appliance', r.value));
    const renderPhotos = () => {
      $('#photos').innerHTML = photos.map((p, i) => `<div class="ph"><img src="${p}" alt=""><button data-i="${i}" aria-label="Удалить">&times;</button></div>`).join('');
      $('#photos').querySelectorAll('button').forEach(b => b.onclick = () => { photos.splice(+b.dataset.i, 1); renderPhotos(); });
    };
    renderPhotos();
    $('#file').addEventListener('change', async e => {
      let bad = 0;
      for (const f of [...e.target.files].slice(0, 4 - photos.length)) {
        try { photos.push(await shrink(f)); } catch { bad++; }
      }
      e.target.value = '';
      renderPhotos();
      $('#out').innerHTML = bad ? `<div class="warn">Не удалось открыть фото: ${bad} шт. Попробуйте другой файл (JPG или PNG).</div>` : '';
    });
    $('#go').onclick = async () => {
      const ap = document.querySelector('input[name=ap]:checked').value;
      const model = $('#model').value.trim(), desc = $('#desc').value.trim();
      store.set('last_appliance', ap); store.set('last_model', model);
      if (!hasKey()) { location.hash = '#/settings'; return; }
      if (!desc && !photos.length) { $('#out').innerHTML = '<div class="warn">Добавьте описание или хотя бы одно фото.</div>'; return; }
      $('#go').disabled = true;
      $('#out').innerHTML = '<div class="spinner"></div><p class="muted" style="text-align:center">ИИ изучает поломку... обычно 20-60 секунд</p>';
      try {
        const sent = photos.slice();
        const {text, usedModel} = await askAI(ap, model, desc, sent);
        const item = {id: Date.now(), date: new Date().toLocaleString('ru-RU'), ap, model, desc, text, usedModel, thumb: sent[0] ? await thumb(sent[0]) : ''};
        const h = store.get('history', []); h.unshift(item); store.set('history', h.slice(0, 30));
        draft.desc = ''; draft.photos = [];
        $('#out').innerHTML = resultHtml(item);
      } catch (err) {
        $('#out').innerHTML = `<div class="warn"><b>Не получилось:</b> ${esc(err.message)}</div>`;
      } finally { $('#go').disabled = false; }
    };
  },
  history(id) {
    setTab('history');
    const h = store.get('history', []);
    if (id) { const it = h.find(x => String(x.id) === id); if (it) { app.innerHTML = `<h1>Диагноз от ${esc(it.date)}</h1><p class="muted">${esc(it.desc)}</p>${resultHtml(it)}`; return; } }
    app.innerHTML = `<h1>История диагнозов</h1>${h.length ? h.map(it => `<a class="card" href="#/history/${it.id}" style="display:flex;gap:12px;align-items:center">
      ${it.thumb ? `<img src="${it.thumb}" style="width:56px;height:56px;object-fit:cover;border-radius:8px">` : ''}
      <div><div class="t">${esc(appliance(it.ap)?.short || '')} ${esc(it.model)}</div><div class="s">${esc(it.date)} - ${esc((it.desc || 'по фото').slice(0, 70))}</div></div></a>`).join('') : '<p class="muted">Пока пусто. Здесь сохраняются ответы ИИ.</p>'}`;
  },
  settings() {
    setTab('');
    const om = store.get('or_model', '');
    app.innerHTML = `<h1>&#9881; Настройки</h1>
      <h2>Какой ИИ использовать</h2>
      <div class="seg"><label><input type="radio" name="pv" value="giga" ${provider() === 'giga' ? 'checked' : ''}><span>GigaChat (Сбер)</span></label>
      <label><input type="radio" name="pv" value="or" ${provider() === 'or' ? 'checked' : ''}><span>OpenRouter</span></label></div>
      <div id="pv-giga">
      <h2>Ключ GigaChat (бесплатно)</h2>
      <ol><li>Откройте <a href="https://developers.sber.ru/studio" target="_blank" rel="noopener">developers.sber.ru/studio</a> и войдите через Сбер ID или по телефону.</li>
      <li>Нажмите <b>Создать проект</b> → <b>GigaChat API</b>, примите условия.</li>
      <li>Слева: <b>Настройки API</b> → <b>Получить ключ</b>.</li>
      <li>Скопируйте <b>Authorization Key</b> и вставьте ниже.</li></ol>
      <input type="password" id="gkey" placeholder="Authorization Key" value="${esc(store.get('giga_key', ''))}" autocomplete="off">
      <select id="gmodel">${['GigaChat-2-Max', 'GigaChat-2-Pro'].map(m => `<option ${store.get('giga_model', '') === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
      <p class="muted">Бесплатно: на год 25 млн токенов Max и 40 млн Pro - это тысячи анализов. Ключ хранится только на этом телефоне.</p></div>
      <div id="pv-or">
      <h2>Ключ OpenRouter</h2>
      <p class="muted">Регистрация на <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai/keys</a> (может потребоваться VPN) → Create Key.</p>
      <input type="password" id="key" placeholder="sk-or-v1-..." value="${esc(store.get('or_key', ''))}" autocomplete="off">
      <select id="model"><option value="">Авто - бесплатные модели</option>
      ${FREE_MODELS.map(m => `<option ${om === m ? 'selected' : ''}>${m}</option>`).join('')}
      <option value="custom" ${om && !FREE_MODELS.includes(om) ? 'selected' : ''}>Своя (платная)</option></select>
      <input type="text" id="custom" placeholder="например: google/gemini-2.5-flash" value="${esc(FREE_MODELS.includes(om) ? '' : om)}"></div>
      <button class="btn block" id="save">Сохранить</button>
      <button class="btn gray block" id="test" style="margin-top:10px">Проверить ключ</button>
      <div id="msg"></div>
      <h2>Данные</h2><button class="btn gray block" id="clr">Очистить историю диагнозов</button>
      <p class="muted" style="margin-top:20px">Приложение даёт советы, но не заменяет мастера. Работы с электричеством и водой - на ваш риск. Всегда отключайте машину от розетки перед разборкой.</p>`;
    const showPv = () => { const v = document.querySelector('input[name=pv]:checked').value; $('#pv-giga').hidden = v !== 'giga'; $('#pv-or').hidden = v !== 'or'; };
    document.querySelectorAll('input[name=pv]').forEach(r => r.onchange = showPv); showPv();
    const save = () => {
      store.set('provider', document.querySelector('input[name=pv]:checked').value);
      store.set('giga_key', $('#gkey').value.trim()); store.set('giga_model', $('#gmodel').value);
      store.set('or_key', $('#key').value.trim());
      const m = $('#model').value;
      store.set('or_model', m === 'custom' ? $('#custom').value.trim() : m);
    };
    $('#save').onclick = () => { save(); $('#msg').innerHTML = '<div class="tip">Сохранено &#10004;</div>'; };
    $('#test').onclick = async () => {
      save(); $('#msg').innerHTML = '<div class="spinner"></div>';
      try {
        const r = provider() === 'giga'
          ? await fetch(PROXY, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({key: store.get('giga_key', ''), check: true})})
          : await fetch('https://openrouter.ai/api/v1/key', {headers: {Authorization: 'Bearer ' + store.get('or_key', '')}});
        $('#msg').innerHTML = r.ok ? '<div class="tip">&#10004; Ключ работает</div>' : `<div class="warn">Ключ не подходит (код ${r.status}). Проверьте, что скопировали полностью.</div>`;
      } catch { $('#msg').innerHTML = '<div class="warn">Нет связи с сервером. Проверьте интернет.</div>'; }
    };
    $('#clr').onclick = () => { if (confirm('Удалить историю?')) { store.set('history', []); $('#msg').innerHTML = '<div class="tip">История очищена</div>'; } };
  }
};

function searchAll(q) {
  const words = q.split(/\s+/);
  const hit = s => words.every(w => s.toLowerCase().includes(w));
  const ps = G.problems.filter(p => hit([p.title, p.short, p.intro, p.keywords || '', p.causes.join(' ')].join(' ')));
  const cs = [];
  for (const [ap, brands] of Object.entries(C)) for (const b of brands) for (const c of b.codes)
    if (hit([b.brand, c[0], c[1], c[2]].join(' '))) cs.push({ap, b, c});
  if (!ps.length && !cs.length) return '<p class="muted">Ничего не нашлось. Попробуйте другое слово или <a href="#/diagnose">спросите ИИ</a>.</p>';
  return ps.map(guideCard).join('') + cs.slice(0, 12).map(({ap, b, c}) =>
    `<a class="card" href="#/codes/${ap}/${b.id}"><div class="t"><span class="code">${esc(c[0])}</span> ${esc(b.brand)} - ${esc(appliance(ap).short)}</div><div class="s">${esc(c[1])}</div></a>`).join('');
}

function shrink(file, max = 1280) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => rej(new Error('Не удалось открыть фото'));
    img.src = URL.createObjectURL(file);
  });
}
const thumb = src => new Promise(res => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 112; const s = Math.min(img.width, img.height); c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 112, 112); res(c.toDataURL('image/jpeg', 0.7)); }; img.src = src; });

function systemPrompt(ap) {
  const a = appliance(ap);
  const guides = G.problems.filter(p => p.appliance === ap).map(p => `${p.id}: ${p.title}`).join('\n');
  return `Ты - опытный мастер по ремонту бытовой техники (${a.name}) с 20-летним стажем. Человек без опыта хочет отремонтировать технику сам. Объясняй очень просто, как школьнику: короткие предложения, без жаргона, а если нужен термин - сразу поясни его в скобках.

Изучи фото (дисплей, индикаторы, коды ошибок, детали, наклейку с моделью) и описание. Отвечай строго на русском языке, в формате Markdown, с такими разделами:

## Что я вижу
Что видно на фото и что это значит (индикаторы, код ошибки, состояние деталей). Если фото нечёткое или не по теме - так и скажи.

## Вероятные причины
Нумерованный список от самой вероятной к менее вероятной, у каждой - примерная вероятность (высокая/средняя/низкая) и почему.

## Пошаговый ремонт
Нумерованные шаги от самого простого и бесплатного (проверить кран, дверь, фильтр, перезагрузить) к сложному (разборка, мультиметр, замена детали). В каждом шаге: что сделать, как именно (куда нажать, что открутить), и как понять результат.

## Безопасность
Обязательно: отключить от розетки перед разборкой, перекрыть воду. Предупреди, если шаг опасен (сетевое напряжение 220 В, конденсаторы, острые края, стекло).

## Запчасти
Если, вероятно, нужна деталь - как она называется, как подобрать (по маркировке на детали или модели машины) и примерная цена в России в рублях.

## Когда вызвать мастера
Коротко.

## Что сделать прямо сейчас
1-2 предложения - самый первый шаг.

Не выдумывай коды ошибок: если не уверен, что значит код для этой марки - скажи об этом и посоветуй сверить с инструкцией. Если информации мало - в конце задай 2-3 уточняющих вопроса (какие звуки, набирается ли вода и т.п.).

В самой последней строке ответа напиши id подходящих инструкций из списка ниже в формате: ИНСТРУКЦИИ: id1, id2 (не больше 3, только из списка).
Список инструкций:
${guides}`;
}

const PROXY = 'https://remont-tehniki-ai.vercel.app/api/diagnose';
const provider = () => store.get('provider', 'giga');
const hasKey = () => provider() === 'giga' ? !!store.get('giga_key', '') : !!store.get('or_key', '');

async function askGiga(ap, model, desc, photos) {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 120000);
  try {
    const r = await fetch(PROXY, {method: 'POST', signal: ctrl.signal, headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({key: store.get('giga_key', ''), model: store.get('giga_model', '') || 'GigaChat-2-Max', system: systemPrompt(ap),
        text: `Техника: ${appliance(ap).name}\nМарка и модель: ${model || 'не указана'}\nОписание поломки: ${desc || 'не указано, смотри фото'}\nФото: ${photos.length} шт.`, images: photos})});
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.text) return {text: j.text, usedModel: j.model};
    throw new Error(j.error || 'код ' + r.status);
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('ИИ слишком долго отвечал. Попробуйте ещё раз.');
    if (e instanceof TypeError) throw new Error('Нет связи с сервером ИИ. Проверьте интернет и попробуйте ещё раз.');
    throw e;
  } finally { clearTimeout(timer); }
}

async function askAI(ap, model, desc, photos) {
  if (provider() === 'giga') return askGiga(ap, model, desc, photos);
  const key = store.get('or_key', '');
  const chosen = store.get('or_model', '');
  const models = chosen ? [chosen] : FREE_MODELS;
  const content = [{type: 'text', text: `Техника: ${appliance(ap).name}\nМарка и модель: ${model || 'не указана'}\nОписание поломки: ${desc || 'не указано, смотри фото'}\nФото: ${photos.length} шт.`}]
    .concat(photos.map(p => ({type: 'image_url', image_url: {url: p}})));
  let lastErr = '';
  for (const m of models) {
    try {
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 150000);
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', signal: ctrl.signal,
        headers: {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'HTTP-Referer': location.origin + location.pathname, 'X-Title': 'Remont tehniki'},
        body: JSON.stringify({model: m, max_tokens: 4000, temperature: 0.3, messages: [{role: 'system', content: systemPrompt(ap)}, {role: 'user', content}]})
      });
      clearTimeout(timer);
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) throw Object.assign(new Error('Ключ ИИ не подходит. Проверьте его в Настройках.'), {fatal: true});
      const text = j.choices?.[0]?.message?.content;
      if (r.ok && text && text.trim()) return {text: text.trim(), usedModel: m};
      lastErr = j.error?.message || `код ${r.status}`;
    } catch (e) {
      if (e.fatal) throw e;
      lastErr = e.name === 'AbortError' ? 'ИИ слишком долго отвечал' : e.message;
    }
  }
  if (/rate|limit|429/i.test(lastErr)) throw new Error('Бесплатный лимит ИИ на сегодня исчерпан или сервис перегружен. Попробуйте через несколько минут.');
  throw new Error('ИИ сейчас недоступен (' + lastErr + '). Попробуйте ещё раз через минуту.');
}

function resultHtml(item) {
  let text = item.text, links = '';
  const m = text.match(/ИНСТРУКЦИИ:\s*([^\n]*)\s*$/);
  if (m) {
    text = text.slice(0, m.index).trim();
    const ids = m[1].split(/[,\s]+/).map(s => s.replace(/[^a-z0-9-]/gi, '')).filter(id => problem(id));
    if (ids.length) links = `<h2>Подробные инструкции в приложении</h2>${ids.map(id => guideCard(problem(id))).join('')}`;
  }
  return `<div class="result">${md(text)}</div>${links}
    <p class="muted">Ответ ИИ (${esc(item.usedModel)}) может ошибаться. Сначала безопасность: вилку из розетки, кран воды закрыть.</p>`;
}

function route() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const params = new URLSearchParams(qs || '');
  if (parts[0] === 'diagnose') views.diagnose(params);
  else (views[parts[0]] || views.home)(parts[1], parts[2]);
  window.scrollTo(0, 0);
}
$('#back').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/');
window.addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
