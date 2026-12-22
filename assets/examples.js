/* Editor's supplements, mounted separately from every source paragraph. */
(() => {
  'use strict';
  const $ = (el, q) => el.querySelector(q);
  const all = (el, q) => Array.from(el.querySelectorAll(q));
  const duration = s => s.match(/../g).join(':');
  const names = {frames:'原帧对照',cost:'成本试算',share:'比例试算',rebase:'提交图解',sort:'性质检验'};
  const format = n => Number(n.toFixed(3)).toString();
  const animate = el => {
    el.classList.remove('example-change');
    void el.offsetWidth;
    el.classList.add('example-change');
  };
  function controls(parent, labels, initial, onChange) {
    const strip = document.createElement('div');
    strip.className = 'example-options';
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', '选择演示步骤');
    const buttons = labels.map((label, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => choose(i));
      strip.append(button);
      return button;
    });
    function choose(i) {
      buttons.forEach((btn, j) => btn.setAttribute('aria-pressed', String(i === j)));
      onChange(i);
    }
    strip.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const i = (buttons.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      choose(i);
      buttons[i].focus({preventScroll:true});
    });
    parent.prepend(strip);
    choose(initial);
  }
  function sourceLink(fig, esc) {
    const a = $(fig, 'figcaption a');
    return `<a href="${esc(a.href)}" target="_blank" rel="noopener noreferrer" title="前往 B 站原片">${fig.dataset.time} ↗</a>`;
  }
  function compare({body, note, frames, icon, esc}) {
    body.innerHTML = `<div class="example-view" data-region="${esc(note.region)}">
      <button type="button" class="example-picture" aria-haspopup="dialog">
      <img alt="" loading="lazy" decoding="async"><span>${icon('zoom')}</span></button>
      <div class="example-caption" aria-live="polite"></div>
    </div>`;
    const stage = $(body,'.example-view'), button = $(body,'.example-picture');
    const img = $(button, 'img'), text = $(body,'.example-caption');
    const names = note.steps.map((step,i) => (i+1) + '　' + step[1]);
    controls(body,names,0,i => {
      const fig = frames[i], src = $(fig,'img');
      button.dataset.image = $(fig,'[data-image]').dataset.image;
      button.setAttribute('aria-label', '查看完整原帧，' + src.alt);
      img.alt = src.alt;
      img.src = src.getAttribute('src');
      text.innerHTML = sourceLink(fig,esc) + ' ' + esc(note.steps[i][2]);
      animate(stage);
    });
  }
  function slider(label, value, max, unit) {
    return `<label class="example-slider"><span>${label}</span><input type="range" aria-label="${label}" min="0" max="${max}" value="${value}"><output>${value}${unit}</output></label>`;
  }
  function adjustable({body, note}) {
    const cost = note.type === 'cost';
    body.innerHTML = (cost
      ? slider('猜错概率',25,100,'%') + slider('返工耗时',40,120,' 分') + slider('询问耗时',5,60,' 分')
      : slider('A₂ 耗时占比',1,100,'%') + slider('A₂ 节省比例',10,100,'%')) +
      `<div class="example-number"><div class="example-equation"></div>
        <div class="fraction" aria-hidden="true"><i></i><i></i></div>
        <p aria-live="polite"></p></div>
        <small>${cost ? '仅比较预期耗时。数值为编者举例，可拖动调整。' : '初始值来自课堂估算。试算时假设其他部分的耗时不变。'}</small>`;
    const inputs = all(body, 'input'), bars = all(body, '.fraction i');
    function update() {
      const [x,y,z] = inputs.map((input,i) => {
        const unit = cost && i ? ' 分' : '%';
        input.setAttribute('aria-valuetext', input.value + unit);
        input.nextElementSibling.value = input.value + unit;
        input.style.setProperty('--at', 100 * input.value / input.max + '%');
        return Number(input.value);
      });
      const result = x*y / 100;
      let equation, words;
      if (cost) {
        const ceil = Math.max(result,z,1);
        bars[0].style.width = (result/ceil*100)+'%';
        bars[1].style.width = (z/ceil*100)+'%';
        equation = `${x}% × ${y} 分 = <b>${format(result)} 分</b>`;
        words = `预计返工 ${format(result)} 分钟，询问用 ${z} 分钟。${result===z ? '两种办法预计耗时相同。' : result>z ? '先问清楚预计更省时间。' : '先试一次预计更省时间。'}`;
      } else {
        bars[0].style.width = x+'%';
        bars[1].style.width = result+'%';
        equation = `${x}% × ${y}% = <b>${format(result)}%</b>`;
        words = `原来用 100 分钟，A₂ 占 ${x} 分钟。优化后共用 ${format(100-result)} 分钟，整项节省 ${format(result)} 分钟。`;
      }
      $(body,'.example-equation').innerHTML = equation;
      $(body,'.example-number p').textContent = words;
    }
    const barsBox = $(body,'.fraction');
    barsBox.dataset.upper = cost ? '预计返工' : 'A₂ 原耗时';
    barsBox.dataset.lower = cost ? '直接询问' : '整项节省';
    inputs.forEach(i => i.addEventListener('input',update));
    update();
  }
  function graph({body}) {
    const node = (x,y,text,kind='') => `<g transform="translate(${x} ${y})" class="commit ${kind}"><circle r="26"/><text y="7">${text}</text></g>`;
    body.innerHTML = `<svg class="commit-map" viewBox="0 0 552 189" role="img" aria-label="两路提交的合并和重放">
      <path d="M43 95C87 95 87 46 155 46H266"/>
      <g class="old-b"><path d="M43 95C87 95 87 143 155 143H266"/>
      ${node(155,143,'B₁','branch')}${node(266,143,'B₂','branch')}</g>
      <g class="merged"><path d="M266 46C379 46 353 95 449 95M266 143C379 143 353 95 449 95"/>
      ${node(449,95,'M','new')}</g>
      <g class="replayed"><path d="M266 46H497"/>
      <path class="trace" d="M155 143C255 83 295 104 382 46M266 143C346 91 410 107 497 46"/>
      ${node(382,46,'B₁′','new')}${node(497,46,'B₂′','new')}</g>
      ${node(43,95,'O')}${node(155,46,'A₁')}${node(266,46,'A₂')}
    </svg><p class="example-caption" aria-live="polite"></p>`;
    const states = [
      '从共同起点 O 出发。A 改文档、加测试，B 写功能、加测试。每一步都留下了独立的提交。',
      'A₂ 和 B₂ 汇到新提交 M。沿 M 的两条线往回找，原先两路的提交编号都保留着。',
      '以 A₂ 为新起点，先重放功能，再重放测试，得到 B₁′ 和 B₂′。虚线连接同一步修改的新旧提交，淡色节点留作对照。'
    ];
    const svg = $(body,'svg');
    controls(body,['分叉','合并 merge','重放 rebase'],0,i=>{
      svg.dataset.step = String(i);
      $(body,'p').textContent = states[i];
      animate($(body,'p'));
    });
  }
  function sorting({body}) {
    const input = [3,1,1,2];
    const answers = [[],[1,2,3],[3,1,1,2],[1,1,2,3]];
    const words = [
      '空数组没有相邻的逆序对，所以能通过有序性检查。输入的四个元素却全丢了。',
      '值的种类没变，数字 1 少了一次。只比较有哪些不同的值，仍会漏掉这个错误。',
      '原样返回保留了每个数的出现次数，但开头的 3 在 1 前面，没有按升序排好。',
      '这一组输入通过了两项检查。换一组输入，仍要重新检查。'
    ];
    const cells = xs => xs.length ? xs.map(x => '<i>' + x + '</i>').join('') : '<i>∅</i>';
    body.innerHTML = `<div class="sort-row"><span>示例输入</span>${cells(input)}</div>
      <div class="sort-row"><span>程序返回</span><div></div></div>
      <div class="checks"><span></span><span></span></div><p class="example-caption" aria-live="polite"></p>`;
    controls(body, ['空数组','漏掉重复项','原样返回','升序排列'],0,i=>{
      const answer = answers[i], output = $(body,'.sort-row div');
      output.innerHTML = cells(answer);
      const ordered = answer.every((x,j) => !j || x >= answer[j-1]);
      const identical = [...answer].sort().join() === [...input].sort().join();
      all(body,'.checks span').forEach((span,j)=>{
        const ok = [ordered,identical][j];
        span.dataset.ok = String(ok);
        span.textContent = (ok ? '✓ ' : '× ') + (j ? '元素及次数' : '有序性') + (ok ? '通过' : '未通过');
      });
      $(body,'p').textContent = words[i];
      animate(output);
    });
  }
  const types = {frames:compare, cost:adjustable, share:adjustable, rebase:graph, sort:sorting};
  function halve({body}) {
    body.innerHTML = slider('插件数量',10,10,' 个') +
      '<div class="half-grid" aria-hidden="true"><i></i></div><p class="example-caption" aria-live="polite"></p>' +
      '<small>把原始输出量记为 1,024 份。这里只演算每个插件都能精确减半的课堂假设。</small>';
    const input = $(body,'input');
    function update() {
      const n = Number(input.value), remain = 1024/2**n;
      $(body,'output').value = n + ' 个';
      $(body,'.half-grid i').style.width = 100/2**Math.ceil(n/2) + '%';
      $(body,'.half-grid i').style.height = 100/2**Math.floor(n/2) + '%';
      $(body,'p').innerHTML = `连续减半 ${n} 次，留下 <strong>${remain} 份</strong>，占原来的 ${format(100/2**n)}%。${n===10 ? '即使换一个执行顺序，最终仍只剩 1/1024。' : ''}`;
    }
    input.addEventListener('input',update);
    update();
  }
  function counter({body}) {
    const programs = [
      ['x + 1',x=>x+1,'前三个样例都满足。把第四个样例拿来一试，要求得到 6，计算结果却是 5。'],
      ['x = 6 时返回 4，其余返回 x + 1',x=>x===6?4:x+1,'课堂上把条件和返回值写反了。输入 4 时进不了这条分支，依旧返回 5。'],
      ['x = 4 时返回 6，其余返回 x + 1',x=>x===4?6:x+1,'现在四个样例都通过了。四个点之外，光靠这四个样例仍决定不了函数的行为。']
    ];
    body.innerHTML = '<div class="example-number"><div class="function-rule"></div><div class="sample-grid"></div></div><p class="example-caption" aria-live="polite"></p>';
    controls(body,['初始猜测','现场特判','对调之后'],0,i=>{
      const [rule,compute,message] = programs[i], expected = [2,3,4,6];
      $(body,'.function-rule').textContent = rule;
      const row=(label,values) => '<span>'+label+'</span>'+values.map(x=>'<b>'+x+'</b>').join('');
      const grid = $(body,'.sample-grid');
      grid.innerHTML = row('输入 x',[1,2,3,4])+row('期望',expected)+row('实际',expected.map((y,j)=>{
        const result = compute(j+1);
        return `<i data-match="${result===y}">${result} ${result===y?'✓':'×'}</i>`;
      }));
      $(body,'p').textContent = message;
      animate(grid);
    });
  }
  function loop({body}) {
    const pair = (v,w) => `(${v}, ${w})`;
    body.innerHTML = `<div class="path-grid">
      ${['预期 · j++','实际 · i++'].map(label=>`<div>
        <span>${label}</span>
        <div class="coordinates" aria-hidden="true"><b></b></div>
        <output></output></div>`).join('')}
      </div><p class="example-caption" aria-live="polite"></p>
      <small>只看首次进入外层循环后的前三次执行，假设 n ≥ 3。向右是 j 增一，向下是 i 增一。</small>`;
    const expected = $(body,'.coordinates b'), actual = all(body,'.coordinates b')[1];
    controls(body,['第一次','第二次','第三次'],0,i=>{
      const outputs = all(body,'output');
      outputs[0].textContent = pair(0,i);
      outputs[1].textContent = pair(i,0);
      expected.style.transform = 'translateX('+i*100+'%)';
      actual.style.transform = 'translateY('+i*100+'%)';
      $(body,'p').textContent = [
        '第一次进入内层循环时，两条路径都从 (0, 0) 开始。',
        '第一次执行更新语句，预期增加的 j 没有变，i 却先加了一。第二次进入循环体时，两条路径已经分开。',
        '第三次进入循环体，实际的 j 仍为 0，用它检查 j < n 仍然成立。外层的条件还没有机会重新检查。'
      ][i];
    });
  }
  function vote({body}) {
    const lists = ['甲乙丙甲甲乙甲','甲甲甲甲乙乙丙'];
    body.innerHTML = '<div class="ballots"></div>'+slider('已读票数',3,7,' / 7')+
      '<div class="vote-state"><span>候选人 <b></b></span><span>余量 cnt <b></b></span></div>'+
      '<p class="example-caption" aria-live="polite"></p><small>两种投票顺序都由编者举例，甲各得 4 票，严格过半。切换顺序或拖动进度，查看每一张票的影响。</small>';
    let votes;
    const input = $(body,'input');
    function update() {
      const n = Number(input.value);
      let candidate = '—', count = 0, message = '还没读票，候选人留空，余量为零。';
      const scope = $(body,'.ballots');
      $(body,'output').value = n+' / 7';
      scope.innerHTML = Array.from(votes,(v,i)=>`<i class="${i < n?'counted':''} ${i===n-1?'latest':''}">${v}</i>`).join('');
      for (const vote of votes.slice(0,n)) {
        if (!count) {
          candidate = vote;
          message = '读入前余量是零，先把候选人写成'+candidate+'。接着执行第二个判断，本票与新候选人相同，余量加一。';
        } else if (vote === candidate) {
          message = '这张票也是'+candidate+'，余量加一。';
        } else {
          message = '这张票投给'+vote+'，与候选人'+candidate+'不同，抵消一张。';
          if (count === 1) message += '余量刚刚降到零，名字留到下一票到来时再换。';
        }
        count += vote===candidate ? 1 : -1;
      }
      const values=all(body,'.vote-state b');
      values[0].textContent=candidate;
      values[1].textContent=String(count);
      $(body,'p').textContent = n===7 ? '两种顺序最后都留下候选人甲、余量 1。只看这两个值，无法知道中途换过几次候选人。' : message;
      if (n) animate($(body,'.latest'));
    }
    controls(body,['交错送入','甲票在前'],0,i=>{votes=lists[i];update();});
    input.addEventListener('input',update);
  }
  function pixel({body}) {
    body.innerHTML = `<div class="pixel-demo">
      <div class="pixels"><canvas width="100" height="100" aria-label="100 乘 100 的谢尔宾斯基三角形，选择像素查看判断依据"></canvas><i></i></div>
      <div>${slider('横坐标 x',27,100,'')}${slider('纵坐标 y',38,100,'')}
      <div class="bits"></div><p class="example-caption" aria-live="polite"></p></div></div>
      <small>点击图中任意格，或用滑块调整坐标。左上角为 (1, 1)，横坐标向右增加，纵坐标向下增加。</small>`;
    const canvas = $(body,'canvas'), ctx = canvas.getContext('2d');
    const inputs = all(body,'input');
    ctx.fillStyle = '#fcfcf8';
    ctx.fillRect(0,0,100,100);
    ctx.fillStyle = '#10231b';
    for (let y=0;y<100;y++) for (let x=0;x<100;x++) if (!(x&y)) ctx.fillRect(x,y,1,1);
    function update() {
      const [x,y] = inputs.map(n=>Number(n.value)-1), mask = x&y;
      const pointer = $(body,'.pixels i');
      pointer.style.left = x+.5+'%';
      pointer.style.top = y+.5+'%';
      const bits = n => [...n.toString(2).padStart(7,'0')].map((b,i) => (mask & (1 << (6-i))) ? '<b>'+b+'</b>' : b).join('');
      $(body,'.bits').innerHTML = `<div>x − 1 <span>${bits(x)}</span></div><div>y − 1 <span>${bits(y)}</span></div>`;
      inputs.forEach(n=>n.nextElementSibling.value = n.value);
      $(body,'p').innerHTML = `这一格${mask ? '有同一位都为 1，保留<strong>白色</strong>。' : '没有同一位都为 1，涂成<strong>黑色</strong>。'}`;
    }
    inputs.forEach(n=>{n.min='1';n.addEventListener('input',update);});
    canvas.addEventListener('click',e=>{
      const r=canvas.getBoundingClientRect();
      inputs[0].value = 1+Math.floor(100*(e.clientX-r.left)/r.width);
      inputs[1].value = 1+Math.floor(100*(e.clientY-r.top)/r.height);
      update();
    });
    update();
  }
  function interval({body}) {
    const ticks = Array.from({length:11},(_,i)=>'<span>'+i+'</span>').join('');
    body.innerHTML = `<div class="interval">
      <div class="number-line">${ticks}</div>
      <div class="interval-track"><span>x</span><i></i></div>
      <div class="interval-track out"><span>y</span><i></i></div>
      </div>${slider('输入 x',0,9,'')}
      <p class="example-caption" aria-live="polite"></p><small>只讨论课上的整数输入范围 [0, 9]。绿色是可能值，红线标出 y ≤ 0 的边界。</small>`;
    const input = $(body,'input');
    function update() {
      const x = Number(input.value);
      input.nextElementSibling.value=String(x);
      const points=all(body,'.interval-track i');
      points[0].style.left=(10*x)+'%';
      points[1].style.left=(10*x+10)+'%';
      $(body,'p').innerHTML=`x = ${x}，加一得到 <strong>y = ${x+1}</strong>。y 的最小值是 1，最大值是 10，和断言失败的区域没有交集。`;
    }
    input.addEventListener('input',update);update();
  }
  function card({body}) {
    body.innerHTML = `<p class="card-rule">刷卡前检查一次。若余额不高于阈值，自动充值一次。</p>
      ${slider('触发阈值',20,100,' 元')}${slider('单次充值',20,100,' 元')}
      <div class="example-number">
        <div class="card-math"><span>原有<b>25 元</b></span><i>+</i><span>实际充值<b></b></span><i>=</i><span>可用余额<b></b></span></div>
        <div class="balance" aria-hidden="true"><i></i><b></b><span>餐费 50 元</span></div>
        <p aria-live="polite"></p>
      </div>
      <small>编者设定了检查时机、等号条件和次数上限。试把阈值调到 25 元，观察“触发充值”和“够付餐费”分别需要什么条件。</small>`;
    const inputs = all(body,'input'), amounts = all(body,'.card-math b');
    inputs[1].min = '1';
    function update() {
      const [threshold, amount] = inputs.map(input => {
        input.nextElementSibling.value = input.value + ' 元';
        return Number(input.value);
      });
      const added = threshold>=25 ? amount : 0;
      const total = 25 + added;
      amounts[1].textContent = added + ' 元';
      amounts[2].textContent = total + ' 元';
      $(body,'.balance b').style.width = (added*.8) + '%';
      $(body,'.example-number p').innerHTML = !added
        ? `25 元高于阈值 ${threshold} 元，<strong>未触发充值</strong>。离餐费还差 25 元。`
        : total<50 ? `已充值 ${added} 元，<strong>还差 ${50-total} 元</strong>。本次规则只允许充一次。`
        : total===50 ? '已充值 25 元，<strong>刚好够付</strong>。付款后余额为零。'
        : `已充值 ${added} 元，<strong>够付餐费</strong>。付款后还剩 ${total-50} 元。`;
    }
    inputs.forEach(input=>input.addEventListener('input',update));
    update();
  }
  Object.assign(types, {halve, counter, loop, vote, pixel, interval, card});
  Object.assign(names, {halve:'比例试算',counter:'样例验证',loop:'状态推演',vote:'逐票推演',pixel:'像素实验',interval:'区间推导',card:'规则试算'});
  function migration({body}) {
    const conditions = [
      '所有读取课表的程序都认识苏州校区',
      '旧版写入程序已经全部退场',
      '刚核对过，现有记录中的校区都已填好'
    ];
    body.innerHTML = `<p class="card-rule">假设新版已经会写校区，并能读取旧的空值。试着逐项确认下面的条件。</p>
      <div class="gate-select">${conditions.map((text,i)=>'<label><input type="checkbox" '+(i===0?'checked':'')+'>'+text+'</label>').join('')}</div>
      <div class="gate-result" aria-live="polite"></div>
      <small>这里只判断课上讨论的兼容性条件。旧程序还能写入空值时，此刻查到的结果可能很快就过时。</small>`;
    const checks=all(body,'input'), result=$(body,'.gate-result');
    const row=(name,ok,message)=>`<div data-ok="${ok}"><b>${name}</b><strong>${ok?'可以':'还不行'}</strong><span>${message}</span></div>`;
    function update(e) {
      const [readable,retired,verified]=checks.map(c=>c.checked);
      // The verification must be made after taking the old writers offline.
      if (e?.target===checks[1]) checks[2].checked=false;
      const ready=retired && checks[2].checked;
      result.innerHTML = row('开苏州的课',readable,readable?'所有读取方都能理解新校区。':'仍有程序读不懂苏州校区。')
        + row('校区设为必填',ready,ready?'旧版已退场，存量也已复核。'
        : !retired ? verified ? '此刻没有空值，旧版下一次仍可能写空。':'旧版还可能写入空值。'
        : '旧版刚退场，再复核一次空值。');
      animate(result);
    }
    checks.forEach(c=>c.addEventListener('change',update));
    update();
  }
  function teams({body}) {
    body.innerHTML = `<p class="card-rule">甲、乙各有 50% 的概率按时交付。改变两队都失败的概率，观察至少一队成功的机会。</p>
      ${slider('两队都失败',25,50,'%')}
      <div class="example-number">
        <div class="team-key"><div>两队都成功</div><div>只有甲成功</div><div>只有乙成功</div><div>两队都失败</div></div>
        <div class="team-strip" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="team-equation" aria-live="polite"></div>
      </div>
      <small>原片口述与投影数字有出入。此处沿用图注核算，70% 是百人合做的假设值。拖到 25% 对应两队成败相互独立。</small>`;
    const input=$(body,'input');
    const results=all(body,'.team-key div'), bars=all(body,'.team-strip i');
    function update(){
      const p=Number(input.value), success=100-p;
      input.nextElementSibling.value=p+'%';
      [p,50-p,50-p,p].forEach((v,i)=>{
        results[i].dataset.value=v+'%';
        bars[i].style.width=v+'%';
      });
      const relation=success>70?'高于':success<70?'低于':'等于';
      const reason=p===25?'两队独立，0.5 × 0.5 = 0.25。'
        :p===0?'两队恰好错开，必有一队成功。'
        :p===50?'两队总是一起成、一起败。'
        :p>25?'两队比独立时更容易一起失败。':'两队比独立时更少一起失败。';
      $(body,'.team-equation').innerHTML=`<div>至少一队成功</div><b>100% − ${p}% = ${success}%</b>
      <p>${reason}交付概率${relation}百人合做的 70%。</p>`;
    }
    input.addEventListener('input',update);
    update();
  }
  function receipt({body,frames,icon,esc}) {
    const fig=frames[0], source=$(fig,'img');
    const labels=['只看手机','看传输过程','揭开账本'];
    const prompts=[
      '同一笔 0417，两次都发出请求，一秒都没收到回信。凭手机看到的这些信息，能把两种情况分开吗？',
      '上面的红叉落在请求的去程，下面的红叉落在回信的归程。试着预测两行账本上的数字。',
      '一行没有扣款，另一行已扣 12 元。手机能确定的是尚未收到确认，账本上的结果仍需查询。'
    ];
    body.innerHTML=`<div class="receipt">
       <button class="example-picture" type="button" aria-haspopup="dialog" aria-label="查看完整原帧，${esc(source.alt)}" data-image="${$(fig,'[data-image]').dataset.image}">
         <img alt="${esc(source.alt)}" src="${esc(source.getAttribute('src'))}" loading="lazy" decoding="async" width="${source.width}" height="${source.height}">
         <i aria-hidden="true"></i><span>${icon('zoom')}</span>
       </button>
       <p class="example-caption" aria-live="polite"></p>
    </div>`;
    const cover=$(body,'.receipt i'), caption=$(body,'.example-caption');
    controls(body,labels,0,i=>{
      cover.style.left=[32,71,100][i]+'%';
      caption.textContent=prompts[i];
      animate(caption);
    });
  }
  Object.assign(types, {migration,teams,receipt});
  Object.assign(names, {migration:'迁移推演',teams:'概率试算',receipt:'逐步读图'});
  function comments({body}) {
    const posts = [
      [92, '任务跑通一次，就把做法写成 Skill，下回能省事。'],
      [76, '维护老程序，先把已经发现的 bug 修掉。'],
      [31, '有人一直把这个 bug 当功能用，先写个测试把现有行为保下来。'],
      [8, '换道题还管用吗？同一个模型，带和不带这个 Skill 各试几次。']
    ];
    body.innerHTML = `<p class="card-rule">给老师备课、给自己复习，各只能留一版。你会选同一版吗？</p>
      <div class="comment-view"></div>
      <label class="comment-limit"><input type="checkbox" checked>只读前两条</label>
      <div class="comment-feed" role="list" aria-label="模拟评论"></div>
      <p class="example-caption" aria-live="polite"></p>
      <small>评论由编者根据课上两个话题拟写，赞数为假设值。</small>`;
    const limit = $(body,'input'), feed = $(body,'.comment-feed');
    let paired;
    function update() {
      const order = paired ? [0,3,1,2] : [0,1,2,3];
      feed.innerHTML = order.slice(0,limit.checked ? 2 : 4).map((index,i) => {
        const [likes,text] = posts[index];
        const reply = paired && i%2 === 1;
        return `<div role="listitem"><span>${likes} 赞</span><div>${reply ? '<b role="img" aria-label="回应">↳</b>' : ''}${text}</div></div>`;
      }).join('');
      $(body,'.example-caption').textContent = paired
        ? limit.checked ? '一条建议，一条质疑。关于老程序的讨论，一条都没读到。'
          : '每条建议后面都跟着一条回应。要找赞数第二高的那条，现在得读到第几条？'
        : limit.checked ? '两个话题都看到了。只看前两条，能发现有人不同意吗？'
          : '两条建议都排在反驳前面。赞数最少的那条，在回应哪一条建议？';
      animate(feed);
    }
    controls($(body,'.comment-view'),['A　按赞数排','B　按争议配对'],0,i=>{paired=i===1;update();});
    limit.addEventListener('change',update);
  }
  function seats({body}) {
    const students = ['甲','乙','丙'];
    body.innerHTML = `<p class="card-rule">假设三人一开始都看到还剩 1 个名额。你来决定提交顺序，比较两种登记办法。</p>
      <table class="seat-book" aria-label="两种登记规则下的选课结果">
        <thead><tr><th scope="col">提交申请</th><th scope="col">沿用旧余量</th><th scope="col">当场核验</th></tr></thead>
        <tbody>${students.map(name=>`<tr><th scope="row"><button type="button">${name}提交</button></th><td></td><td></td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row"><button type="button">重来</button></th><td></td><td></td></tr></tfoot>
      </table>
      <p class="example-caption" aria-live="polite"></p>
      <small>两套规则由编者设定。左边按最初查到的余量登记，右边逐人核验，登记一人就扣掉一个名额。</small>`;
    const rows = all(body,'tbody tr'), totals = all(body,'tfoot td');
    const order = [];
    function update() {
      const n = order.length;
      rows.forEach((row,i)=>{
        const rank = order.indexOf(students[i])+1, button = $(row,'button');
        button.setAttribute('aria-disabled',String(rank>0));
        button.textContent = students[i] + (rank ? ' · 第'+rank+'位' : '提交');
        const [old,live] = all(row,'td');
        old.textContent = rank ? '选上' : '待提交';
        old.dataset.over = String(rank>1);
        live.textContent = rank>1 ? '额满' : old.textContent;
        row.dataset.done = String(rank>0);
      });
      totals[0].textContent = '登记 '+n+' 人';
      totals[1].textContent = '登记 '+Math.min(n,1)+' 人';
      totals[0].dataset.over = String(n>1);
      $(body,'.example-caption').textContent = [
        '两边都还空着一个名额。猜一猜，从第几个人开始，两边的结果会不同？',
        `${order[0]}拿到了最后一个名额。另两人手里的查询结果还写着“剩余 1”。`,
        `${order[1]}也凭旧的查询结果选上了，左边已经多收 1 人。右边查到名额已给了${order[0]}。`,
        `三人按${order.join('、')}的顺序提交。左边人人都选上了，系统却多收了 2 人。右边只有${order[0]}选上。换个顺序，哪些结果会变？`
      ][n];
    }
    rows.forEach((row,i)=>$(row,'button').addEventListener('click',()=>{
      if (order.includes(students[i])) return;
      order.push(students[i]);
      update();
      animate(row);
    }));
    $(body,'tfoot button').addEventListener('click',()=>{order.length=0;update();});
    update();
  }
  Object.assign(types, {comments,seats});
  Object.assign(names, {comments:'评论排序',seats:'名额推演'});
  function render({item, article, figures, esc, icon}) {
    const nav = document.querySelector('#demo-list');
    nav.replaceChildren();
    if (!item.notes?.length) return;
    nav.innerHTML = '<span class="demo-label">编者补充</span>';
    for (const [index,note] of item.notes.entries()) {
      const frames = note.times.map(t=>figures.find(fig => fig.dataset.time === duration(t)));
      if (!frames.every(Boolean) || !types[note.type]) continue;
      const id = 'demo-'+(index+1);
      const details = document.createElement('details');
      const type = names[note.type], title = esc(note.title);
      details.id = id;
      details.className = 'demo';
      details.dataset.type = note.type;
      details.innerHTML = `<summary>
        <span><span class="demo-label">编者补充<i></i>${type}</span>
        <strong>${title}</strong></span>${icon('down')}</summary>
        <div class="example-body"></div>
        <div class="example-source"><span>依据 · 本篇原片</span>${frames.map(fig=>sourceLink(fig,esc)).join('')}</div>`;
      frames[frames.length-1].after(details);
      const body = $(details,'.example-body');
      types[note.type]({body,note,frames,esc,icon});
      nav.insertAdjacentHTML('beforeend',`<a href="#${item.id}/${id}"><span>${icon('demo')}${type}</span>${title}</a>`);
    }
  }
  window.GSEExamples = { render, names };
})();
