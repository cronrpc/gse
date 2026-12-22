/* A file:// reader. The source text lives once, in inert templates in index.html. */
(() => {
  'use strict';
  const $ = (s, p = document) => p.querySelector(s);
  const all = (s, p = document) => [...p.querySelectorAll(s)];
  const root = document.documentElement;
  const items = JSON.parse($('#course').textContent);
  const byID = id => items.find(item => item.id === id);
  const pad = n => String(n).padStart(2, '0');
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const shortName = item => item.kind === 'lecture' ? pad(item.number) : item.label;
  const template = item => document.getElementById('lesson-' + item.id).content;
  const routeFor = item => item.ready ? '#' + item.id : item.url;
  const linkTo = item => item.ready ? `href="#${item.id}"` : `href="${esc(item.url)}" target="_blank" rel="noopener noreferrer"`;
  const small = matchMedia('(max-width: 1100px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const article = $('#article');
  const state = {item:null, route:null, headings:[], figures:[], blocks:[], active:'', homeY:0};
  const storage = {
    load(key, fallback) {
      try { return JSON.parse(localStorage.getItem('gse:2026:' + key)) || fallback; }
      catch { return fallback; }
    },
    save(key, value) {
      try { localStorage.setItem('gse:2026:' + key, JSON.stringify(value)); }
      catch { /* Reading still works when the browser denies file storage. */ }
    }
  };
  const progress = storage.load('positions', {});
  const prefs = storage.load('appearance', {});
  const readingSize = () => parseInt(getComputedStyle(root).getPropertyValue('--body-size'), 10);
  const headerOffset = () => $('.mast').offsetHeight + 19;
  const maxScroll = () => Math.max(0, root.scrollHeight - innerHeight);
  let messageTimeout, writeTimeout, request;
  const say = text => {
    clearTimeout(messageTimeout);
    $('#toast').textContent = text;
    $('#toast').classList.add('show');
    messageTimeout = setTimeout(() => $('#toast').classList.remove('show'), 1900);
  };
  const setPressed = (selector, attr, value) => {
    all(selector).forEach(el => el.setAttribute('aria-pressed', String(el.dataset[attr] === value)));
  };
  function appearance() {
    root.toggleAttribute('data-dark', Boolean(prefs.dark));
    root.toggleAttribute('data-serif', Boolean(prefs.serif));
    if (prefs.size) root.style.setProperty('--body-size', clamp(Number(prefs.size), 16, 24) + 'px');
    const theme = $('[data-action="theme"]');
    theme.innerHTML = icon(prefs.dark ? 'sun' : 'moon');
    theme.title = prefs.dark ? '切换日间模式' : '切换夜间模式';
    theme.setAttribute('aria-label', theme.title);
    $('#size').value = readingSize();
    $('[data-size="-1"]').disabled = readingSize() <= 16;
    $('[data-size="1"]').disabled = readingSize() >= 24;
    setPressed('button[data-face]', 'face', prefs.serif ? 'serif' : 'sans');
    setPressed('button[data-dark]', 'dark', prefs.dark ? 'yes' : 'no');
  }
  function adjust(change) {
    const before = state.item && position();
    Object.assign(prefs, change);
    appearance();
    storage.save('appearance', prefs);
    if (before) restore(before);
  }

  // Course contents
  function contentsRow(item) {
    const headings = item.sections.filter(s => s.level === 2);
    const number = item.kind === 'lecture' ? pad(item.number) : item.kind === 'clip' ? icon('play') : icon('bookmark');
    const extra = item.kind === 'lecture' ? '' : `<small>${item.label}</small>`;
    const list = headings.length ? `<div class="row-topics" id="topics-${item.id}" hidden>${headings.map((s, i) =>
      `<a href="#${item.id}/${s.id}"><span>${pad(i+1)}</span>${esc(s.title)}</a>`).join('')}</div>` : '';
    const chapters = headings.length ? `<button type="button" class="row-expand" data-expand="${item.id}" aria-controls="topics-${item.id}" aria-label="${esc(item.title)}，展开小节" aria-expanded="false">${headings.length} 节 ${icon('down')}</button>` : '';
    const count = item.ready ? chapters : `<span class="video-only">B 站原片</span>`;
    return `<li class="row" id="row-${item.id}">
      <div class="row-main">
        <span class="index">${number}</span>
        <div class="row-title">${extra}<a ${linkTo(item)}>${esc(item.title)}</a><span class="row-progress"></span></div>
        <div class="row-meta">${count}</div>
        <span class="duration">${icon('clock')}<time>${item.clock}</time></span>
        <span class="go">${icon(item.ready ? 'next' : 'external')}</span>
      </div>${list}</li>`;
  }
  function buildCatalog() {
    $('#course-list').innerHTML = items.filter(i => i.kind === 'lecture').map(contentsRow).join('');
    const extras = items.filter(i => i.kind !== 'lecture');
    $('#extra-list').innerHTML = extras.map(contentsRow).join('');
    $('#extras').hidden = $('#jump-extras').hidden = !extras.length;
    $('#expand-all').hidden = !$('.row-expand');
    $('.mast-discover').hidden = !items.some(item=>item.notes?.length);
  }
  function discover(category='all') {
    const notes = items.flatMap(item=>(item.notes||[]).map((note,i)=>({item,note,i})));
    const frames = notes.filter(({note})=>note.type==='frames');
    const labs = notes.filter(({note})=>note.type!=='frames');
    const groups = {all:['全部',notes], frames:['原帧对照',frames], labs:['推演与试算',labs]};
    $('#drawer-title').textContent = '互动演示 · 编者补充';
    const body = $('#drawer-body');
    body.className = 'discover-list';
    if (!$('#drawer').open) body.replaceChildren();
    if (!$('.discover-tabs',body)) {
      body.innerHTML = '<div class="discover-tabs">' +
        Object.entries(groups).map(([name,[title,list]])=>
          '<button type="button" data-filter="'+name+'">'+title+' '+list.length+'</button>').join('') + '</div><div class="discover-links"></div>';
    }
    setPressed('.discover-tabs button', 'filter', category);
    $('.discover-links',body).innerHTML = groups[category][1].map(({item,note,i})=>
      '<a href="#'+item.id+'/demo-'+(i+1)+'"><span><small>'+item.label+' · '+
        esc(item.title)+'　/　'+esc(window.GSEExamples.names[note.type])+'</small>'+esc(note.title)+'</span>'+icon('next')+'</a>').join('');
    if (!$('#drawer').open) $('#drawer').showModal();
    body.scrollTop=0;
  }
  function updateCatalog() {
    const current = byID(progress.latest);
    const first = items.find(item => item.ready);
    const hasResume = !!(current && current.ready && progress[current.id]);
    const next = hasResume ? current : first;
    const start = $('#start');
    start.href = next ? routeFor(next) : '#catalog';
    start.innerHTML = (hasResume ? '继续阅读' : first ? '开始阅读' : '浏览目录') + icon('next');
    $('#resume').hidden = !hasResume;
    if (hasResume) {
      const info = progress[current.id];
      const heading = current.sections.find(s => s.id === info.section);
      $('#resume').innerHTML = `<a href="#${current.id}">${icon('bookmark')}<span>上次读到</span><strong>${current.label}　${esc(current.title)}</strong>${heading ? '<span class="last-heading">' + esc(heading.title) + '</span>' : ''}<b>${info.pct}%</b>${icon('next')}</a>`;
    }
    for (const item of items) {
      const pct = progress[item.id]?.pct;
      const el = $('#row-' + item.id + ' .row-progress');
      el.textContent = pct >= 100 ? '已读完' : pct ? pct + '%' : '';
      el.classList.toggle('complete', pct >= 100);
    }
  }
  function setExpanded(btn, expanded) {
    const item = byID(btn.dataset.expand);
    btn.setAttribute('aria-expanded', String(expanded));
    btn.setAttribute('aria-label', item.title + '，' + (expanded ? '收起小节' : '展开小节'));
    $('#topics-' + item.id).hidden = !expanded;
  }
  function expandRows(btn) {
    const single = btn.dataset.expand;
    const expand = btn.getAttribute('aria-expanded') !== 'true';
    for (const el of single ? [btn] : all('.row-expand')) setExpanded(el, expand);
    const allExpanded = !$('.row-expand[aria-expanded="false"]');
    $('#expand-all').setAttribute('aria-expanded', String(allExpanded));
    $('#expand-all').innerHTML = allExpanded ? icon('fold') + '收起小节' : icon('unfold') + '展开小节';
  }

  // Reader layout
  function courseNav(item) {
    return items.map(i => `<a ${linkTo(i)}${i === item ? ' aria-current="page"' : ''}${i.kind !== 'lecture' ? ' class="supplement"' : ''}>
      <span>${shortName(i)}</span><b>${esc(i.title)}</b>${i.ready ? '' : icon('external')}</a>`).join('');
  }
  function outline(item) {
    return item.sections.map(s => `<a class="level-${s.level}" href="#${item.id}/${s.id}" data-heading="${s.id}">${esc(s.title)}</a>`).join('')
      || `<a href="#${item.id}/top">${esc(item.title)}</a>`;
  }
  function gallery(item) {
    return state.figures.map(fig => {
      const img = $('img', fig);
      return `<a class="thumb" href="#${item.id}/${fig.id}"><img src="${esc(img.getAttribute('src'))}" alt="" loading="lazy" width="${img.width}" height="${img.height}"><span><time>${fig.dataset.time}</time>${esc(img.alt)}</span></a>`;
    }).join('') || '<p class="no-figures">本篇没有原片截图。</p>';
  }
  function pane(name) {
    setPressed('[data-pane]', 'pane', name);
    $('#outline').hidden = name !== 'outline';
    $('#picture-list').hidden = name !== 'pictures';
    $('#demo-list').hidden = name !== 'demos';
    if (name === 'pictures' && !$('#picture-list').firstChild) $('#picture-list').innerHTML = gallery(state.item);
    if (name === 'outline') revealLink($('#outline [aria-current]'));
  }
  function openDrawer(name) {
    const item = state.item;
    const labels = {'course-nav':'课程目录', outline:item.kind === 'lecture' ? '本讲目录' : '本篇目录', 'picture-list':'原片截图', 'demo-list':'编者补充'};
    $('#drawer-title').textContent = labels[name];
    const body = $('#drawer-body');
    body.className = 'drawer-' + name;
    body.innerHTML = name === 'picture-list' ? gallery(item) : $('#' + name).innerHTML;
    if (name === 'outline' && item.notes?.length) {
      body.insertAdjacentHTML('afterbegin','<button type="button" class="drawer-demos" data-drawer="demo-list">' + icon('demo') + '编者补充 · ' + item.notes.length + ' 个演示' + icon('next') + '</button>');
    }
    if (!$('#drawer').open) $('#drawer').showModal();
    body.scrollTop = 0;
    revealLink($('[aria-current]', body));
  }
  function revealLink(link) {
    if (!link || !link.offsetHeight) return;
    const box = link.parentElement;
    const r = link.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (r.top < b.top + 3 || r.bottom > b.bottom - 3)
      box.scrollTop += r.top - b.top - box.clientHeight * .32;
  }
  function linkEditorialSources() {
    // Link an explicit lecture/time reference only when a matching original frame exists.
    for (const label of all('.prose > p > strong:first-child', article)) {
      if (!/^编者(?:注|按)$/.test(label.textContent)) continue;
      const paragraph = label.parentElement;
      paragraph.classList.add('editor-note');
      for (const text of [...paragraph.childNodes]) {
        if (text.nodeType !== Node.TEXT_NODE) continue;
        const pattern = /第\s*(\d{1,2})\s*讲\s*(\d\d:\d\d:\d\d)/gu;
        const result = new DocumentFragment();
        let offset = 0;
        for (const ref of text.data.matchAll(pattern)) {
          const item = byID(pad(Number(ref[1])));
          if (!item?.ready || item.kind !== 'lecture') continue;
          const source = $('figure[data-time="' + ref[2] + '"]', template(item));
          if (!source) continue;
          const link = document.createElement('a');
          link.href = '#' + item.id + '/' + source.id;
          link.title = '查看原帧 · ' + $('img', source).alt;
          link.textContent = ref[0];
          result.append(text.data.slice(offset, ref.index), link);
          offset = ref.index + ref[0].length;
        }
        if (offset) text.replaceWith(result, text.data.slice(offset));
      }
    }
  }
  function renderLesson(item) {
    state.item = item;
    state.active = '';
    document.title = item.label + '　' + item.title + ' · 生成式软件工程';
    const frag = template(item).cloneNode(true);
    const source = $('.byline', frag);
    if (source) source.remove();
    article.innerHTML = `<header class="article-head">
      <div class="kicker">${item.kind === 'lecture' ? '<span>' + item.label + '</span>' : item.label + (item.kind === 'clip' ? ' · 合集外附录' : '')}</div>
      <h1 id="article-title" tabindex="-1">${esc(item.title)}</h1>
      <div class="article-meta">
        <span class="film-time">${icon('clock')}${item.clock}</span>
        ${item.figures ? '<button type="button" data-action="pictures">' + icon('image') + item.figures + ' 张截图</button>' : ''}
      </div>
    </header><div class="prose"></div>`;
    if (source) {
      const link = $('a', source);
      if (link) link.insertAdjacentHTML('beforeend', icon('external'));
      $('.article-meta', article).prepend(source);
    }
    $('.prose', article).append(frag);
    state.headings = all('.prose > h2, .prose > h3', article);
    state.figures = all('.prose figure', article);
    linkEditorialSources();
    window.GSEExamples.render({item, article, figures:state.figures, esc, icon});
    if (item.notes?.length) $('#demo-list').insertAdjacentHTML('beforeend',
      '<button type="button" class="all-demos" data-action="discover">全课互动演示' + icon('next') + '</button>');
    state.blocks = all('.prose > *', article);
    for (const button of all('.shot', article)) {
      button.insertAdjacentHTML('beforeend', '<span>' + icon('zoom') + '</span>');
      $('img', button).addEventListener('error', () => {
        const img = $('img', button);
        const message = document.createElement('span');
        message.className = 'image-error';
        message.textContent = '截图未能加载 · ' + img.alt + ' (' + img.getAttribute('src') + ')';
        button.disabled = true;
        button.append(message);
      }, {once:true});
    }
    for (const box of all('.code-block', article)) {
      box.insertAdjacentHTML('afterbegin', `<div class="code-head"><span>${esc(box.dataset.lang)}</span><button type="button" data-action="copy">${icon('copy')}复制</button></div>`);
    }
    $('#course-nav').innerHTML = courseNav(item);
    $('#outline').innerHTML = outline(item);
    $('#outline').scrollTop = 0;
    $('[data-pane="outline"]').textContent = item.kind === 'lecture' ? '本讲目录' : '本篇目录';
    $('[data-pane="pictures"]').textContent = '截图 ' + item.figures;
    $('[data-pane="pictures"]').hidden = !item.figures;
    $('[data-pane="demos"]').textContent = '演示 ' + (item.notes?.length || 0);
    $('[data-pane="demos"]').hidden = !item.notes?.length;
    if (item.notes?.length) $('.article-meta', article).insertAdjacentHTML('beforeend',
      '<button class="open-examples" type="button" data-action="demos" title="查看编者补充">' + icon('demo') + item.notes.length + ' 个演示</button>');
    $('#picture-list').replaceChildren();
    pane('outline');
    const i = items.indexOf(item);
    $('#neighbors').innerHTML = [-1, 1].map(dir => {
      const neighbor = items[i + dir];
      if (!neighbor) return '';
      const suffix = neighbor.kind === 'lecture' && item.kind === 'lecture' ? '讲' : '篇';
      return `<a class="${dir > 0 ? 'forward' : 'backward'}" ${linkTo(neighbor)}>
        <span>${dir < 0 ? icon('back') + '上一' + suffix : '下一' + suffix + icon('next')}</span>
        <strong>${esc(neighbor.title)}</strong></a>`;
    }).join('');
    revealLink($('#course-nav [aria-current]'));
  }

  // Store a nearby block and a relative offset so changing fonts and window widths is safe.
  function preceding(nodes, line) {
    let low = 0, high = nodes.length;
    while (low < high) {
      const i = (low + high) >> 1;
      if (nodes[i].getBoundingClientRect().top <= line) low = i + 1;
      else high = i;
    }
    return nodes[low - 1];
  }
  function percentage() {
    const max = maxScroll();
    return max === 0 || scrollY >= max - 2 ? 100 : clamp(Math.floor(100 * scrollY / max), 0, 99);
  }
  function position() {
    const line = headerOffset();
    const block = preceding(state.blocks, line);
    const r = block?.getBoundingClientRect();
    return {block:block?.id, pct:percentage(), y:Math.round(scrollY), open:all('.demo[open]', article).map(n=>n.id),
      width:article.offsetWidth, height:article.offsetHeight, face:!!prefs.serif, size:readingSize(),
      offset:r ? (line - r.top) / Math.max(1, r.height) : 0,
      section:preceding(state.headings, line + 15)?.id, route:state.route};
  }
  function remember() {
    if (!state.item) return;
    clearTimeout(writeTimeout);
    progress.latest = state.item.id;
    progress[state.item.id] = position();
    storage.save('positions', progress);
  }
  function restore(pos) {
    for (const id of pos?.open || []) {
      const details = document.getElementById(id);
      if (details?.classList.contains('demo')) details.open = true;
    }
    const block = pos?.block && document.getElementById(pos.block);
    let y = pos?.y || 0;
    if (pos?.pct === 100 && y > 0) y = maxScroll();
    else if (block && article.contains(block)
             && !(pos.width === article.offsetWidth && pos.height === article.offsetHeight
                  && pos.face === !!prefs.serif && pos.size === readingSize())) {
      const r = block.getBoundingClientRect();
      y = r.top + scrollY + r.height * pos.offset - headerOffset();
    }
    window.scrollTo(0, y);
  }
  function updateReading() {
    request = 0;
    if (!state.item) return;
    const pct = percentage();
    $('.read-bar i').style.transform = 'scaleX(' + pct / 100 + ')';
    $('#read-pct').textContent = $('#phone-pct').textContent = pct + '%';
    const heading = preceding(state.headings, headerOffset() + 15) || state.headings[0];
    if ((heading?.id || '') !== state.active) {
      state.active = heading?.id || '';
      for (const a of all('#outline a')) {
        if (a.dataset.heading === state.active) {
          a.setAttribute('aria-current', 'location');
          revealLink(a);
        } else a.removeAttribute('aria-current');
      }
    }
    clearTimeout(writeTimeout);
    writeTimeout = setTimeout(remember, 220);
  }
  function queueReading() {
    if (state.item && !request) request = requestAnimationFrame(updateReading);
  }
  function scrollToNode(el, pulse = false) {
    if (!el) return;
    window.scrollTo(0, el.getBoundingClientRect().top + scrollY - headerOffset());
    if (pulse) {
      for (const node of all('.located', article)) node.classList.remove('located');
      void el.offsetWidth;
      el.classList.add('located');
    }
  }
  function route(hash, {initial = false, back = false, terms = null} = {}) {
    const [slug, anchor] = hash.replace(/^#/, '').split('/');
    const item = byID(slug), previous = state.item;
    if (previous) remember();
    else if (item?.ready) state.homeY = scrollY;
    for (const dlg of all('dialog[open]')) dlg.close();
    clearMarks();
    state.route = hash;
    if (item?.ready) {
      $('#home').hidden = true;
      $('#reader').hidden = false;
      document.body.dataset.view = 'reader';
      if (previous !== item) renderLesson(item);
      const target = anchor ? document.getElementById(anchor) : null;
      const pos = progress[item.id];
      let focusTarget = null;
      if (target?.classList.contains('demo')) target.open = true;
      const resume = (initial || back) && pos?.route === hash;
      if (anchor === 'top' && !resume) scrollTo(0,0);
      else if (target && article.contains(target) && !resume) {
        if (terms) highlightBlock(target, terms);
        scrollToNode(target, true);
        focusTarget = target.matches('.demo') ? $('summary', target) : target;
      } else restore(pos);
      if (anchor === 'top' && terms) highlightBlock($('#article-title'), terms);
      if (focusTarget) {
        if (!focusTarget.matches('summary')) focusTarget.tabIndex = -1;
        focusTarget.focus({preventScroll:true});
      } else if (previous !== item) $('#article-title').focus({preventScroll:true});
      updateReading();
    } else {
      state.item = null;
      document.title = '生成式软件工程 · 南京大学课程讲义';
      document.body.dataset.view = 'home';
      $('#home').hidden = false;
      $('#reader').hidden = true;
      updateCatalog();
      if (slug === 'catalog' || slug === 'extras') {
        scrollToNode($('#' + slug));
        $('#' + slug).focus({preventScroll:true});
      } else scrollTo(0, back ? state.homeY : 0);
    }
  }
  function navigate(hash, options) {
    if (location.hash !== hash) {
      try { history.pushState(null, '', hash); }
      catch { location.hash = hash; }
    }
    route(hash, options);
  }

  // Find matching paragraphs inside the original lesson templates without fetching another file.
  let index, found = [], visible = 0, selected = 0, terms = [];
  const compact = text => text.normalize('NFKC').toLowerCase().replace(/\s+/gu, '');
  const query = $('#query'), results = $('#results');
  function prepareSearch() {
    if (index) return;
    index = [];
    for (const item of items) {
      if (!item.ready) continue;
      let section = '';
      const add = (id, value, weight) => {
        const text = value.trim().replace(/\s+/gu, ' ');
        if (text) index.push({item, id, text, normalized:compact(text), section, weight});
      };
      add('top', item.label + '　' + item.title, 0);
      for (const block of template(item).children) {
        if (block.classList.contains('byline')) continue;
        const heading = /^H[23]$/.test(block.tagName);
        if (heading) section = block.textContent;
        const alt = block.tagName === 'FIGURE' ? ($('img', block)?.alt || '') + '　' : '';
        add(block.id, alt + block.textContent, heading ? 1 : 2);
      }
      section = '编者补充';
      for (const [i,note] of (item.notes || []).entries()) {
        add('demo-'+(i+1),note.title,2);
      }
    }
  }
  function ranges(text, words) {
    let normalized = '', at = 0;
    const map = [];
    for (const char of text) {
      const value = compact(char);
      normalized += value;
      for (let i=0; i<value.length; i++) map.push([at, at + char.length]);
      at += char.length;
    }
    const matches = [];
    for (const word of words) {
      let i = 0;
      while (word && (i = normalized.indexOf(word, i)) >= 0) {
        matches.push([map[i][0], map[i+word.length-1][1]]);
        i += word.length;
      }
    }
    matches.sort((a,b) => a[0] - b[0]);
    const merged = [];
    for (const [a,b] of matches) {
      const prev = merged[merged.length-1];
      if (prev && a <= prev[1]) prev[1] = Math.max(prev[1], b);
      else merged.push([a,b]);
    }
    return merged;
  }
  function excerpt(text) {
    const matches = ranges(text, terms);
    const begin = Math.max(0, (matches[0]?.[0] || 0) - 38);
    const end = Math.min(text.length, Math.max(begin + 126, matches[0]?.[1] || 0));
    let cursor = begin, s = begin ? '…' : '';
    for (const [a,b] of matches) {
      if (a >= end) break;
      s += esc(text.slice(cursor, a)) + '<mark>' + esc(text.slice(a, Math.min(b, end))) + '</mark>';
      cursor = b;
    }
    return s + esc(text.slice(cursor, end)) + (end < text.length ? '…' : '');
  }
  function clearMarks() {
    for (const mark of all('mark.hit', article)) {
      const parent = mark.parentNode;
      mark.replaceWith(...mark.childNodes);
      parent.normalize();
    }
  }
  function highlightBlock(target, words) {
    const iterator = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    let value = '', node;
    const nodes = [];
    while ((node = iterator.nextNode())) {
      if (node.parentElement.closest('.code-head')) continue;
      nodes.push([node, value.length]);
      value += node.data;
    }
    const matches = ranges(value, words).reverse();
    for (const [text, at] of nodes) {
      const end = at + text.length;
      for (const [a,b] of matches) {
        if (a >= end || b <= at) continue;
        const r = new Range();
        r.setStart(text, Math.max(a-at,0));
        r.setEnd(text, Math.min(end,b)-at);
        const mark = document.createElement('mark');
        mark.className = 'hit';
        r.surroundContents(mark);
      }
    }
  }
  function moreResults() {
    $('#more-results')?.remove();
    const page = found.slice(visible, visible + 36);
    results.insertAdjacentHTML('beforeend', page.map((hit, i) => {
      const path = hit.item.label + (hit.weight ? '　' + hit.item.title : '');
      return `<a href="#${hit.item.id}/${hit.id}" data-result="${visible+i}"><small>${esc(path)}${hit.weight === 2 && hit.section ? '　/　' + esc(hit.section) : ''}</small><span>${excerpt(hit.text)}</span></a>`;
    }).join(''));
    visible += page.length;
    if (visible < found.length) results.insertAdjacentHTML('beforeend', '<button id="more-results" type="button" data-action="more">显示更多结果</button>');
  }
  function selectResult(n) {
    if (!found.length) return;
    if (n >= visible && visible < found.length) moreResults();
    selected = clamp(n, 0, visible - 1);
    $('[data-result].selected')?.classList.remove('selected');
    const row = $('[data-result="' + selected + '"]');
    row.classList.add('selected');
    revealLink(row);
  }
  function search() {
    prepareSearch();
    terms = [...new Set(query.value.trim().split(/\s+/u).map(compact).filter(Boolean))];
    found = terms.length ? index.filter(hit => terms.every(term => hit.normalized.includes(term))).sort((a,b) => a.weight - b.weight)
      : index.filter(hit => hit.weight === 0);
    results.replaceChildren();
    visible = selected = 0;
    $('#result-note').textContent = !terms.length ? '按篇目跳转' : '找到 ' + found.length + ' 处匹配';
    if (found.length) { moreResults(); selectResult(0); }
    else results.innerHTML = `<p class="empty">${index.length ? '未找到匹配的段落，可以试试更短的关键词。' : '本地讲义尚未加入。'}</p>`;
    results.scrollTop = 0;
  }
  function showSearch() {
    $('#search').showModal();
    query.focus();
    query.select();
    search();
  }
  query.addEventListener('input', search);
  query.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      $('#search').close();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selectResult(selected + (e.key === 'ArrowDown' ? 1 : -1));
    }
    if (e.key === 'Enter' && found[selected]) {
      e.preventDefault();
      $('[data-result="' + selected + '"]').click();
    }
  });

  // Local screenshot viewer with mouse, touch, pinch, wheel, keyboard, and original time links.
  const viewer = $('#viewer'), stage = $('#stage'), large = $('#large');
  const aperture = $('#aperture');
  const view = {i:0, k:1, x:0, y:0, region:'full', pointers:new Map(), moved:false};
  function setRegion(region) {
    const fig = state.figures[view.i];
    if (!fig || !viewer.open) return;
    const source = $('img',fig);
    const width = Number(source.getAttribute('width')), height = Number(source.getAttribute('height'));
    const split = width/height > 3 && width/height < 3.22;
    $('.region-tools').hidden = !split;
    view.region = split ? region : 'full';
    setPressed('[data-region-view]','regionView',view.region);
    const fraction = view.region === 'board' ? 3/7 : view.region === 'screen' ? 4/7 : 1;
    aperture.dataset.region = view.region;
    const ratio = Math.min(stage.clientWidth/(width*fraction),stage.clientHeight/height,view.region==='full'?1:2);
    aperture.style.width = width*fraction*ratio + 'px';
    aperture.style.height = height*ratio + 'px';
    zoom(1);
  }
  function transform() {
    const w = aperture.clientWidth, h = aperture.clientHeight;
    const dx = Math.max(0, (w * view.k - stage.clientWidth)/2);
    const dy = Math.max(0, (h * view.k - stage.clientHeight)/2);
    view.x = clamp(view.x, -dx, dx);
    view.y = clamp(view.y, -dy, dy);
    aperture.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`;
    stage.classList.toggle('magnified', view.k > 1);
    $('#scale').textContent = Math.round(view.k*100) + '%';
    $('[data-zoom="-1"]').disabled = view.k <= 1;
    $('[data-zoom="1"]').disabled = view.k >= 8;
  }
  function zoom(k, anchor) {
    k = clamp(k, 1, 8);
    const rect = stage.getBoundingClientRect();
    const x = anchor ? anchor.clientX - rect.left - rect.width/2 : 0;
    const y = anchor ? anchor.clientY - rect.top - rect.height/2 : 0;
    view.x = x - (x-view.x) * k / view.k;
    view.y = y - (y-view.y) * k / view.k;
    view.k = k;
    transform();
  }
  function viewImage(i) {
    const fig = state.figures[i];
    if (!fig) return;
    const source = $('img', fig);
    view.i = i;
    large.src = source.getAttribute('src');
    large.alt = source.alt;
    large.style.aspectRatio = source.getAttribute('width') + '/' + source.getAttribute('height');
    $('.image-count').textContent = (i+1) + ' / ' + state.figures.length;
    $('.caption', viewer).innerHTML = $('figcaption', fig)?.innerHTML || esc(source.alt);
    $('[data-step="-1"]').disabled = i === 0;
    $('[data-step="1"]').disabled = i === state.figures.length-1;
    if (!viewer.open) viewer.showModal();
    view.pointers.clear();
    setRegion(view.region);
  }
  const gap = () => {
    const [a,b] = [...view.pointers.values()];
    return Math.hypot(b.clientX-a.clientX,b.clientY-a.clientY);
  };
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    view.pointers.set(e.pointerId, e);
    if (view.pointers.size === 1) {
      view.start = e;
      view.moved = false;
    } else view.moved = true;
  });
  stage.addEventListener('pointermove', e => {
    const prev = view.pointers.get(e.pointerId);
    if (!prev) return;
    const before = view.pointers.size === 2 && gap();
    view.pointers.set(e.pointerId,e);
    if (before) {
      const [a,b] = [...view.pointers.values()];
      zoom(view.k * gap()/before, {clientX:(a.clientX+b.clientX)/2, clientY:(a.clientY+b.clientY)/2});
    } else if (view.pointers.size === 1) {
      if (Math.hypot(e.clientX-view.start.clientX,e.clientY-view.start.clientY) > 5) view.moved = true;
      view.x += e.clientX-prev.clientX;
      view.y += e.clientY-prev.clientY;
      transform();
    }
  });
  stage.addEventListener('pointerup', e => {
    if (!view.pointers.delete(e.pointerId) || view.pointers.size) return;
    const dx = e.clientX-view.start.clientX, dy = e.clientY-view.start.clientY;
    if (!view.moved) zoom(view.k > 1 ? 1 : 2.3, e);
    else if (view.k === 1 && Math.abs(dx) > Math.max(55, Math.abs(dy)*1.6))
      viewImage(view.i + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', e => view.pointers.delete(e.pointerId));
  stage.addEventListener('wheel', e => {
    if (!e.deltaY) return;
    e.preventDefault();
    zoom(view.k * (e.deltaY < 0 ? 1.17 : .8547), e);
  }, {passive:false});
  large.addEventListener('load', transform);
  viewer.addEventListener('close', () => {
    if (!viewer.open) { large.removeAttribute('src'); view.pointers.clear(); view.region='full'; }
  });
  async function copyCode(btn) {
    const value = $('code', btn.closest('.code-block')).textContent;
    try { await navigator.clipboard.writeText(value); }
    catch {
      const input = document.createElement('textarea');
      input.value = value;
      input.setAttribute('readonly','');
      input.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.append(input);
      input.select();
      let worked = false;
      try { worked = document.execCommand('copy'); } catch {}
      input.remove();
      btn.focus({preventScroll:true});
      if (!worked) { say('浏览器未允许复制，请选中代码复制'); return; }
    }
    btn.innerHTML = icon('check') + '已复制';
    setTimeout(() => {btn.innerHTML = icon('copy') + '复制';}, 1600);
  }

  // Delegation keeps dynamically inserted chapters and phone controls in sync.
  const actions = {
    'theme': () => adjust({dark:!prefs.dark}),
    'search': showSearch, 'more': moreResults, 'discover': () => discover(),
    'expand-all': expandRows, 'copy': copyCode,
    'typeset': () => { appearance(); $('#typeset').showModal(); },
    'close': btn => btn.closest('dialog').close(),
    'top': () => window.scrollTo({top:0, behavior:reduce.matches ? 'instant' : 'smooth'}),
    'pictures': () => { if (small.matches) openDrawer('picture-list'); else pane('pictures'); },
    'demos': () => { if (small.matches) openDrawer('demo-list'); else pane('demos'); }
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (a && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.defaultPrevented) {
      e.preventDefault();
      const hash = a.getAttribute('href');
      if (hash === '#content') { $('#content').focus(); return; }
      navigate(hash, {terms:a.hasAttribute('data-result') ? terms : null});
      return;
    }
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    const d = btn.dataset;
    if (d.action) actions[d.action]?.(btn);
    else if (d.expand) expandRows(btn);
    else if (d.drawer) openDrawer(d.drawer);
    else if (d.pane) pane(d.pane);
    else if (d.filter) discover(d.filter);
    else if (d.regionView) setRegion(d.regionView);
    else if (d.image != null) viewImage(Number(d.image));
    else if (d.step) viewImage(view.i + Number(d.step));
    else if (d.zoom) zoom(Number(d.zoom) ? view.k * Math.pow(1.45, Number(d.zoom)) : 1);
    else if (d.size) adjust({size:clamp(readingSize() + Number(d.size), 16, 24)});
    else if (d.face) adjust({serif:d.face === 'serif'});
    else if (d.dark) adjust({dark:d.dark === 'yes'});
  });
  for (const dialog of all('dialog')) {
    dialog.addEventListener('click', e => {
      const r = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
    });
  }
  document.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (viewer.open) {
      if (e.shiftKey && e.key.startsWith('Arrow') && view.k>1) {
        e.preventDefault();
        view.x += e.key === 'ArrowLeft' ? 88 : e.key === 'ArrowRight' ? -88 : 0;
        view.y += e.key === 'ArrowUp' ? 88 : e.key === 'ArrowDown' ? -88 : 0;
        transform();
        return;
      }
      if (['1','2','3'].includes(e.key)) setRegion(['full','board','screen'][Number(e.key)-1]);
      if (e.key === 'ArrowLeft') viewImage(view.i-1);
      if (e.key === 'ArrowRight') viewImage(view.i+1);
      if (e.key === '+' || e.key === '=') zoom(view.k * 1.45);
      if (e.key === '-') zoom(view.k / 1.45);
      if (e.key === '0') zoom(1);
      return;
    }
    if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !$('dialog[open]'))) {
      e.preventDefault();
      if ($('#search').open) query.select();
      else if (!$('dialog[open]')) showSearch();
    } else if (e.key === 'Escape' && !$('dialog[open]')) clearMarks();
  });
  window.addEventListener('scroll', queueReading, {passive:true});
  window.addEventListener('resize', () => { queueReading(); if (viewer.open) setRegion(view.region); });
  window.addEventListener('pagehide', remember);
  document.addEventListener('visibilitychange', () => { if (document.hidden) remember(); });
  window.addEventListener('hashchange', () => { if (location.hash !== state.route) route(location.hash, {back:true}); });
  window.addEventListener('beforeprint', () => all('.shot img').forEach(img => {img.loading='eager';}));
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#shortcut').textContent = '⌘ K';
  appearance();
  buildCatalog();
  route(location.hash, {initial:true});
})();
