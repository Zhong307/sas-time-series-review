(() => {
  const data = window.SAS_STUDY_DATA;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const STORE_KEY = 'sas-review-state-v2';
  const defaultState = { attempts: [], mistakes: [], mastered: [], libraryPage: 1, libraryChapter: 'all', search: '', quiz: null };
  let state = loadState();
  let currentView = 'dashboard';
  let currentQuestion = null;
  let libraryPage = state.libraryPage || 1;
  const pageSize = 10;

  function loadState() {
    try { return { ...defaultState, ...JSON.parse(localStorage.getItem(STORE_KEY) || '{}') }; }
    catch { return { ...defaultState }; }
  }
  function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); updateProgress(); }
  function esc(v = '') { return String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function normalize(v = '') { return v.toLowerCase().replace(/\s+/g, '').replace(/[，。；：、,.!?！？()（）\[\]【】'"“”‘’\-_/]/g, ''); }
  function programById(id) { return data.programs.find(p => p.id === id); }
  function chapterById(id) { return data.chapters.find(c => c.id === id); }

  const viewMeta = {
    dashboard: ['复习总览', '53个程序 · 9章知识 · 程序与结果双重训练'],
    library: ['程序库', '按章节、标签和文件名浏览全部SAS程序'],
    quiz: ['随机测试', '程序解释、图表判读与代码修正'],
    mistakes: ['错题本', '重新练习低分题与遗漏知识点'],
    repairs: ['代码修正', '原程序问题与可执行修正版并排对照'],
  };

  function switchView(view) {
    currentView = view;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === `${view}View`));
    $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    $('#viewTitle').textContent = viewMeta[view][0];
    $('#viewSubtitle').textContent = viewMeta[view][1];
    $('#sidebar').classList.remove('open');
    if (view === 'dashboard') renderDashboard();
    if (view === 'library') renderLibrary();
    if (view === 'quiz') renderQuiz();
    if (view === 'mistakes') renderMistakes();
    if (view === 'repairs') renderRepairs();
  }

  function renderChapterNav() {
    $('#chapterList').innerHTML = data.chapters.map(c => `
      <button class="chapter-button ${c.weight < 1 ? 'low-weight' : ''}" data-chapter="${c.id}">
        <span>${c.id}. ${esc(c.name)}</span><small>${c.count}</small>
      </button>`).join('');
    $$('.chapter-button').forEach(b => b.addEventListener('click', () => {
      state.libraryChapter = b.dataset.chapter; libraryPage = 1; saveState(); switchView('library');
    }));
  }

  function stats() {
    const attempts = state.attempts.length;
    const avg = attempts ? Math.round(state.attempts.reduce((s, a) => s + a.score, 0) / attempts) : 0;
    const mastered = new Set(state.mastered).size;
    return { attempts, avg, mastered, mistakes: new Set(state.mistakes).size };
  }
  function updateProgress() {
    const s = stats();
    const total = data.programs.length * 2 + data.repairs.length;
    $('#sidebarProgressText').textContent = `${s.attempts} / ${total} 题`;
    $('#sidebarScore').textContent = `${s.avg}%`;
    $('#sidebarProgressBar').style.width = `${Math.min(100, s.attempts / total * 100)}%`;
  }

  function renderDashboard() {
    const s = stats();
    const recent = state.attempts.slice(-6).reverse();
    $('#dashboardView').innerHTML = `
      <div class="metrics">
        <div class="metric"><span>程序覆盖</span><strong>53 / 53</strong></div>
        <div class="metric green"><span>已完成作答</span><strong>${s.attempts}</strong></div>
        <div class="metric orange"><span>平均得分</span><strong>${s.avg}%</strong></div>
        <div class="metric purple"><span>待复习错题</span><strong>${s.mistakes}</strong></div>
      </div>
      <div class="section-head"><div><h2>章节进度</h2><p>第八、九章随机权重较低，第一至七章等概率</p></div><button class="btn btn-primary" id="startRandom">开始随机测试</button></div>
      <div class="chapter-grid">${data.chapters.map(c => {
        const chapterAttempts = state.attempts.filter(a => programById(a.programId)?.chapter === c.id);
        const avg = chapterAttempts.length ? Math.round(chapterAttempts.reduce((x,a)=>x+a.score,0)/chapterAttempts.length) : 0;
        return `<div class="chapter-row"><div class="chapter-num">${c.id}</div><div><h3>${esc(c.name)}</h3><p>${c.count}个程序 · ${chapterAttempts.length}次作答 · ${avg}%</p></div><button data-open-chapter="${c.id}">进入</button></div>`;
      }).join('')}</div>
      <div class="section-head"><div><h2>最近作答</h2><p>最近6次评分记录</p></div></div>
      ${recent.length ? `<div class="recent-list">${recent.map(a => `<div class="recent-row"><span>${esc(programById(a.programId)?.title || a.programId)}</span><span>${a.type === 'code' ? '程序题' : a.type === 'chart' ? '图表题' : '修正题'}</span><strong class="${a.score >= 70 ? 'good' : 'bad'}">${a.score}</strong></div>`).join('')}</div>` : '<div class="empty-state">尚未作答。先从随机测试开始。</div>'}
    `;
    $('#startRandom').addEventListener('click', () => { currentQuestion = makeQuestion(); switchView('quiz'); });
    $$('[data-open-chapter]').forEach(b => b.addEventListener('click', () => { state.libraryChapter = b.dataset.openChapter; libraryPage = 1; saveState(); switchView('library'); }));
  }

  function filteredPrograms() {
    const q = normalize(state.search || '');
    return data.programs.filter(p => (state.libraryChapter === 'all' || p.chapter === state.libraryChapter) && (!q || normalize(`${p.file}${p.title}${p.purpose}${p.tags.join('')}`).includes(q)));
  }
  function renderLibrary() {
    const list = filteredPrograms();
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    libraryPage = Math.min(Math.max(1, libraryPage), totalPages);
    const rows = list.slice((libraryPage - 1) * pageSize, libraryPage * pageSize);
    $('#libraryView').innerHTML = `
      <div class="toolbar">
        <div class="field"><label for="chapterFilter">章节</label><select id="chapterFilter"><option value="all">全部章节</option>${data.chapters.map(c => `<option value="${c.id}" ${state.libraryChapter === c.id ? 'selected' : ''}>第${c.id}章 ${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="programSearch">搜索文件、标签或知识点</label><input id="programSearch" value="${esc(state.search || '')}" placeholder="例如 ADF、GARCH、例3_8"></div>
        <button class="btn" id="clearFilters">清除</button>
      </div>
      <div class="table-responsive"><table class="program-table"><thead><tr><th>页码</th><th>程序</th><th>作用</th><th>标签</th><th></th></tr></thead><tbody>
      ${rows.map((p, i) => `<tr><td>${(libraryPage-1)*pageSize+i+1}</td><td><strong>${esc(p.title)}</strong><div class="file-name">${esc(p.relPath)}</div></td><td>${esc(p.purpose)}</td><td><div class="tag-list">${p.tags.slice(0,4).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div></td><td><button class="btn" data-program="${p.id}">查看</button></td></tr>`).join('') || '<tr><td colspan="5">没有匹配程序</td></tr>'}
      </tbody></table></div>
      <div class="pagination"><span>第 ${libraryPage} / ${totalPages} 页 · 共 ${list.length} 个程序</span><div class="page-buttons"><button class="btn" id="prevPage" ${libraryPage===1?'disabled':''}>上一页</button><button class="btn" id="nextPage" ${libraryPage===totalPages?'disabled':''}>下一页</button></div></div>`;
    $('#chapterFilter').addEventListener('change', e => { state.libraryChapter = e.target.value; libraryPage=1; saveState(); renderLibrary(); });
    $('#programSearch').addEventListener('input', e => { state.search = e.target.value; libraryPage=1; saveState(); renderLibrary(); });
    $('#clearFilters').addEventListener('click', () => { state.search=''; state.libraryChapter='all'; libraryPage=1; saveState(); renderLibrary(); });
    $('#prevPage').addEventListener('click', () => { libraryPage--; state.libraryPage=libraryPage; saveState(); renderLibrary(); });
    $('#nextPage').addEventListener('click', () => { libraryPage++; state.libraryPage=libraryPage; saveState(); renderLibrary(); });
    $$('[data-program]').forEach(b => b.addEventListener('click', () => openProgram(b.dataset.program)));
  }

  function openProgram(id) {
    const p = programById(id); if (!p) return;
    $('#dialogChapter').textContent = `第${p.chapter}章 · ${p.relPath}`;
    $('#dialogTitle').textContent = p.title;
    $('#dialogContent').innerHTML = `
      <div class="detail-grid">
        <div class="detail-section"><h3>程序用途</h3><p>${esc(p.purpose)}</p><h3>关键点</h3><ul>${p.points.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
        <div class="detail-section"><h3>运行结果应该怎么看</h3><div class="chart-stage">${chartSvg(p.visual, p.id)}</div><p>${esc(p.interpretation)}</p></div>
      </div>
      ${p.issue ? `<div class="issue-strip"><strong>原程序存在问题</strong><p>${esc(p.issue.problem)}</p><strong>建议修正</strong><p><code>${esc(p.issue.fixed)}</code></p></div>` : ''}
      <h3>程序（原始数据区已折叠）</h3><pre><code>${esc(p.code)}</code></pre>
      <div class="quiz-actions"><button class="btn btn-primary" id="testThisProgram">测试这道程序</button></div>`;
    $('#programDialog').showModal();
    $('#testThisProgram').addEventListener('click', () => { $('#programDialog').close(); currentQuestion=makeQuestion(id); switchView('quiz'); });
  }

  function weightedProgram() {
    // Draw the chapter first so chapters 1-7 and 9 are equally likely,
    // regardless of how many source programs each chapter contains.
    const chapterPool = [];
    data.chapters.forEach(c => {
      const factor = c.weight < 1 ? 35 : 100;
      for (let i=0;i<factor;i++) chapterPool.push(c.id);
    });
    const chapter = chapterPool[Math.floor(Math.random()*chapterPool.length)];
    const candidates = data.programs.filter(p => p.chapter === chapter);
    return candidates[Math.floor(Math.random()*candidates.length)];
  }
  function makeQuestion(programId = null, forcedType = null) {
    const p = programId ? programById(programId) : weightedProgram();
    const types = p.issue ? ['code','chart','repair'] : ['code','chart'];
    const type = forcedType || types[Math.floor(Math.random()*types.length)];
    if (type === 'code') return { id:`${p.id}-code-${Date.now()}`, programId:p.id, type, prompt:'请解释这段程序的目的、关键语句、建模步骤，以及你会重点检查哪些输出。', keywords:p.keywords, answer:`程序目的：${p.purpose}\n\n关键步骤：\n${p.points.map((x,i)=>`${i+1}. ${x}`).join('\n')}\n\n运行后重点：${p.interpretation}`, explanation:'评分按关键点覆盖给分，不要求逐字一致。应从数据处理、分析过程、模型结构和诊断结论四层回答。' };
    if (type === 'repair') return { id:`${p.id}-repair-${Date.now()}`, programId:p.id, type, prompt:'下面原程序存在问题。请指出问题并给出修正后的写法。', keywords:[[p.issue.fixed.split(/[ =();]/)[0]],['修正','错误']], answer:`原程序：${p.issue.problem}\n\n修正版：${p.issue.fixed}`, explanation:'先指出语法或数据逻辑问题，再写出可运行的修正版。' };
    return { id:`${p.id}-chart-${Date.now()}`, programId:p.id, type, prompt:'根据模拟的运行结果图，说明每个图或表看什么、它反映了什么，并给出结论。', keywords:[[p.tags[1] || p.tags[0]], ...p.keywords.slice(0,3)], answer:`图表类型：${visualLabel(p.visual)}。\n\n判读：${p.interpretation}\n\n应结合程序目的得出结论：${p.purpose}`, explanation:'图表题先说横纵轴/统计量，再说形状或显著性，最后给出模型结论。' };
  }

  function visualLabel(v) {
    const labels = { 'data-table':'数据表','transform':'变换前后图','two-lines':'双序列叠加图','trend':'趋势时序图','cycle':'周期时序图','acf-panel':'时序图与相关图','before-after':'原序列与差分序列','seasonal-acf':'季节ACF','trend-acf':'趋势与ACF','white-noise':'白噪声图','adf-table':'ADF检验表','model-compare':'AR/MA/ARMA比较图','stability':'平稳性比较图','ar-grid':'AR相关图','ma-grid':'MA相关图','arma-panel':'ARMA相关图','forecast':'预测图','model-selection':'模型比较表','ma1':'MA(1)相关图','arima-forecast':'ARIMA预测图','transform-grid':'多变换比较','seasonal-diff':'季节差分图','random-walk':'随机游走图','sparse-ar':'稀疏AR图','decomposition':'季节分解图','multiplicative':'乘法季节图','smooth-forecast':'指数平滑预测','seasonal-arima':'季节ARIMA图','garch-bands':'条件方差区间','volatility':'波动聚集图','garch-diagnostic':'GARCH诊断图','garch-compare':'GARCH模型比较','cross-correlation':'交叉相关图','x12':'X12分解图','transfer':'传递函数图','intervention':'干预图','cointegration':'协整残差图','multivariate':'多变量回归表','trend-fit':'趋势拟合图','lagged-fit':'滞后拟合图' };
    return labels[v] || '时间序列结果图';
  }

  function scoreAnswer(answer, groups) {
    const n = normalize(answer);
    if (!n) return { score:0, hit:[], missed:groups.map(g=>g[0]) };
    const hit=[], missed=[];
    groups.forEach(g => {
      const ok = g.some(k => n.includes(normalize(k)));
      (ok ? hit : missed).push(g[0]);
    });
    let score = Math.round(hit.length / Math.max(1, groups.length) * 75);
    // Give partial credit for a sound general analysis structure even when the
    // answer does not reproduce the program-specific wording.
    const genericSets = [
      ['数据','数据集','input','set','时间变量'],
      ['identify','estimate','forecast','proc','建模','拟合'],
      ['acf','pacf','adf','白噪声','残差','参数显著'],
      ['趋势','季节','平稳','模型','结论','预测区间']
    ];
    const genericHit = genericSets.filter(set => set.some(k => n.includes(normalize(k)))).length;
    score += genericHit * 6;
    if (answer.trim().length > 100) score += 4;
    return { score:Math.min(100,score), hit, missed };
  }

  function renderQuiz() {
    if (!currentQuestion) currentQuestion = state.quiz || makeQuestion();
    state.quiz = currentQuestion; saveState();
    const q=currentQuestion, p=programById(q.programId), typeLabel=q.type==='code'?'程序解释题':q.type==='chart'?'图表判读题':'代码修正题';
    $('#quizView').innerHTML = `<div class="quiz-layout"><div class="quiz-panel">
      <div class="quiz-meta"><span class="question-type ${q.type}">${typeLabel}</span><span class="tag">第${p.chapter}章</span><span class="file-name">${esc(p.file)}</span></div>
      <h2>${esc(p.title)}</h2><div class="question-prompt">${esc(q.prompt)}</div>
      ${q.type==='chart' ? `<div class="chart-stage">${chartSvg(p.visual,p.id)}<div class="chart-note">模拟SAS结果形态，用于练习读图顺序与结论表达。</div></div>` : q.type==='repair' ? `<pre><code>${esc(p.issue.problem)}</code></pre>` : `<pre><code>${esc(p.code)}</code></pre>`}
      <label class="field"><span>你的回答</span><textarea id="answerBox" class="answer-box" placeholder="按自己的话作答。评分按关键点覆盖，不要求与答案完全一致。"></textarea></label>
      <div class="quiz-actions"><button class="btn btn-primary" id="submitAnswer">提交评分</button><button class="btn" id="skipQuestion">换一题</button><button class="btn" id="viewProgram">查看程序详情</button></div>
      <div class="feedback" id="feedback" hidden aria-live="polite"></div>
    </div><aside class="quiz-side">
      <div class="quiz-side-block"><h3>随机权重</h3><table class="weight-table">${data.chapters.map(c=>`<tr><td>第${c.id}章</td><td>${c.weight<1?'低频':'标准'}</td><td><div class="weight-bar"><span style="width:${c.weight*100}%"></span></div></td></tr>`).join('')}</table></div>
      <div class="quiz-side-block"><h3>作答提示</h3><p class="text-small">程序题：数据 → 变换 → PROC → 参数 → 诊断。</p><p class="text-small">图表题：坐标 → 形状 → 显著性 → 结论。</p></div>
      <div class="quiz-side-block"><h3>当前进度</h3><p>${stats().attempts}次作答，平均${stats().avg}%</p></div>
    </aside></div>`;
    $('#submitAnswer').addEventListener('click', submitAnswer);
    $('#skipQuestion').addEventListener('click', () => { currentQuestion=makeQuestion(); renderQuiz(); });
    $('#viewProgram').addEventListener('click', () => openProgram(p.id));
  }

  function submitAnswer() {
    const answer=$('#answerBox').value, q=currentQuestion, p=programById(q.programId), result=scoreAnswer(answer,q.keywords);
    const attempt={ questionId:q.id, programId:p.id, type:q.type, score:result.score, date:new Date().toISOString(), missed:result.missed };
    state.attempts.push(attempt);
    if (result.score < 70) { if (!state.mistakes.includes(q.id)) state.mistakes.push(q.id); }
    else { state.mistakes=state.mistakes.filter(x=>x!==q.id); if (!state.mastered.includes(p.id)) state.mastered.push(p.id); }
    saveState();
    const fb=$('#feedback'); fb.hidden=false;
    fb.innerHTML=`<div class="score-banner"><div class="score-value ${result.score<60?'low':''}">${result.score}</div><div><strong>${result.score>=85?'掌握良好':result.score>=60?'基本掌握':'需要复习'}</strong><p>命中 ${result.hit.length} 个关键点，遗漏 ${result.missed.length} 个。</p></div></div>
      ${result.missed.length?`<h3>遗漏点</h3><ul class="missed-list">${result.missed.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
      <h3>参考答案</h3><pre><code>${esc(q.answer)}</code></pre><h3>解析</h3><p>${esc(q.explanation)}</p>
      <div class="quiz-actions"><button class="btn btn-success" id="nextQuestion">下一题</button><button class="btn" id="retryQuestion">重新作答</button></div>`;
    $('#submitAnswer').disabled=true;
    $('#nextQuestion').addEventListener('click',()=>{currentQuestion=makeQuestion(); renderQuiz();});
    $('#retryQuestion').addEventListener('click',()=>{currentQuestion={...q,id:`${q.programId}-${q.type}-${Date.now()}`}; renderQuiz();});
  }

  function renderMistakes() {
    const attempts = state.attempts.filter(a=>a.score<70).slice().reverse();
    $('#mistakesView').innerHTML = attempts.length ? `<div class="table-responsive"><table class="program-table"><thead><tr><th>程序</th><th>题型</th><th>得分</th><th>遗漏点</th><th></th></tr></thead><tbody>${attempts.map((a,i)=>{const p=programById(a.programId);return `<tr><td><strong>${esc(p.title)}</strong><div class="file-name">${esc(p.file)}</div></td><td>${a.type}</td><td class="bad">${a.score}</td><td>${esc((a.missed||[]).join('、'))}</td><td><button class="btn" data-retry="${p.id}" data-type="${a.type}">重做</button></td></tr>`}).join('')}</tbody></table></div>` : '<div class="empty-state">当前没有低于70分的题目。</div>';
    $$('[data-retry]').forEach(b=>b.addEventListener('click',()=>{currentQuestion=makeQuestion(b.dataset.retry,b.dataset.type);switchView('quiz');}));
  }

  function renderRepairs() {
    $('#repairsView').innerHTML = `<div class="section-head"><div><h2>原程序与修正版</h2><p>运行旧代码前先检查这些已知问题</p></div></div><div class="repair-list">${data.repairs.map((r,i)=>`<article class="repair-item"><div class="repair-head"><h3>${i+1}. ${esc(r.title)}</h3><button class="btn" data-repair-test="${i}">测试</button></div><div class="repair-compare"><div class="repair-col"><strong>原程序</strong><pre><code>${esc(r.original)}</code></pre></div><div class="repair-col"><strong>修正版</strong><pre><code>${esc(r.fixed)}</code></pre></div></div><div class="repair-why">${esc(r.why)}</div></article>`).join('')}</div>`;
    $$('[data-repair-test]').forEach(b=>b.addEventListener('click',()=>{
      const r=data.repairs[+b.dataset.repairTest];
      currentQuestion={id:`global-repair-${Date.now()}`,programId:data.programs[0].id,type:'repair',prompt:`请解释为什么需要这样修正：${r.title}`,keywords:[['错误','修正'],[r.fixed.split(/[ =();]/)[0]]],answer:`原程序：${r.original}\n\n修正版：${r.fixed}\n\n原因：${r.why}`,explanation:'代码修正题重点说明原程序为什么不能正确运行或为什么会造成错误解释。'};
      switchView('quiz');
    }));
  }

  function chartSvg(type, seed='x') {
    const hash=[...seed].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,2166136261);
    const rng=mulberry32(hash);
    const W=760,H=310,L=48,R=18,T=24,B=38, plotW=W-L-R, plotH=H-T-B;
    const axis=`<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="#83909b"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H-B}" stroke="#83909b"/>`;
    const title=`<text x="${L}" y="16" fill="#52606c" font-size="12">${esc(visualLabel(type))}</text>`;
    const line=(pts,color='#2b6f9f',dash='')=>`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
    const mapPts=vals=>vals.map((v,i)=>[L+i/(vals.length-1)*plotW, T+(1-(v+3)/6)*plotH]);
    if (['data-table','adf-table','model-selection'].includes(type)) {
      const rows= type==='adf-table' ? [['类型','滞后','Tau','Pr<Tau'],['Zero Mean','0','-4.82','<.0001'],['','1','-3.31','.0012'],['','2','-2.91','.0064']] : [['参数','估计','标准误','p值'],['AR1','.68','.09','<.0001'],['MA1','-.31','.11','.004'],['AIC','241.5','','']];
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${visualLabel(type)}"><rect width="760" height="310" fill="#f8fafb"/>${title}${rows.map((row,ri)=>row.map((v,ci)=>`<g><rect x="${75+ci*145}" y="${45+ri*48}" width="145" height="48" fill="${ri===0?'#dfe8ef':ri%2?'#fff':'#f2f5f7'}" stroke="#cfd7de"/><text x="${86+ci*145}" y="${75+ri*48}" fill="#17212b" font-size="13">${esc(v)}</text></g>`).join('')).join('')}</svg>`;
    }
    if (['acf-panel','arma-panel','ar-grid','ma-grid','ma1','seasonal-acf','trend-acf','cross-correlation','transfer'].includes(type)) {
      const acf=Array.from({length:20},(_,i)=> type==='seasonal-acf' ? ((i+1)%12===0?.68:Math.pow(.68,i+1)+(rng()-.5)*.08) : type==='ma1'||type==='ma-grid' ? (i===0?-.55:(rng()-.5)*.08) : Math.pow(.72,i+1)*(type==='arma-panel'?-1:1)+(rng()-.5)*.06);
      const bars=acf.map((v,i)=>{const x=L+(i+.5)/20*plotW,y0=T+plotH/2,y=y0-v*plotH*.42;return `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y}" stroke="${i<3?'#2b6f9f':'#6c7f8e'}" stroke-width="7"/>`}).join('');
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="相关图"><rect width="760" height="310" fill="#f8fafb"/>${title}<rect x="${L}" y="${T+plotH*.43}" width="${plotW}" height="${plotH*.14}" fill="#dfeaf1"/>${axis}<line x1="${L}" y1="${T+plotH/2}" x2="${W-R}" y2="${T+plotH/2}" stroke="#83909b"/>${bars}<text x="${W/2}" y="300" text-anchor="middle" fill="#64707d" font-size="12">滞后阶数</text></svg>`;
    }
    if (['forecast','arima-forecast','smooth-forecast','seasonal-arima'].includes(type)) {
      const hist=Array.from({length:45},(_,i)=>.045*i+Math.sin(i*.45)*.55+(rng()-.5)*.45);
      const future=Array.from({length:18},(_,i)=>hist.at(-1)+i*.035+Math.sin((45+i)*.45)*.55);
      const hpts=hist.map((v,i)=>[L+i/62*plotW,T+(1-(v+3)/7)*plotH]);
      const fpts=future.map((v,i)=>[L+(45+i)/62*plotW,T+(1-(v+3)/7)*plotH]);
      const band=future.map((v,i)=>{const x=L+(45+i)/62*plotW,spread=.35+i*.06;return [x,T+(1-(v+spread+3)/7)*plotH,x,T+(1-(v-spread+3)/7)*plotH]}).map(p=>`<line x1="${p[0]}" y1="${p[1]}" x2="${p[2]}" y2="${p[3]}" stroke="#b6cddd" stroke-width="8" opacity=".55"/>`).join('');
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="预测图"><rect width="760" height="310" fill="#f8fafb"/>${title}${axis}${band}${line(hpts)}${line(fpts,'#a83b3b')}<line x1="${L+44/62*plotW}" y1="${T}" x2="${L+44/62*plotW}" y2="${H-B}" stroke="#a7601b" stroke-dasharray="5 5"/><text x="${W/2}" y="300" text-anchor="middle" fill="#64707d" font-size="12">历史期　　　　　　　　　预测期</text></svg>`;
    }
    if (['volatility','garch-bands','garch-diagnostic','garch-compare'].includes(type)) {
      const vals=Array.from({length:70},(_,i)=>{const cluster=(i>15&&i<28)||(i>50&&i<61)?2.0:.55;return (rng()-.5)*cluster;});
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="波动聚集图"><rect width="760" height="310" fill="#f8fafb"/>${title}${axis}${line(mapPts(vals),'#2b6f9f')}<text x="${W/2}" y="300" text-anchor="middle" fill="#64707d" font-size="12">时间</text></svg>`;
    }
    if (['decomposition','multiplicative','x12','seasonal-diff','transform-grid','before-after','model-compare','stability','random-walk','intervention','cointegration','multivariate','trend-fit','lagged-fit','two-lines','trend','cycle'].includes(type)) {
      const n=70, vals=Array.from({length:n},(_,i)=> {
        if(type==='random-walk') return null;
        const trend=['trend','trend-fit','before-after','intervention','cointegration','multivariate'].includes(type)?i*.035:0;
        const seas=['cycle','decomposition','multiplicative','x12','seasonal-diff'].includes(type)?Math.sin(i*Math.PI/6)*(.65+(type==='multiplicative'?i*.01:0)):0;
        const jump=type==='intervention'&&i>46?-1.4:0;
        return trend+seas+jump+(rng()-.5)*.55;
      });
      if(type==='random-walk'){let x=0;for(let i=0;i<n;i++){x+=(rng()-.5)*.7;vals[i]=x;}}
      const second=vals.map((v,i)=>v+(type==='two-lines'?.65:0));
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="时序结果图"><rect width="760" height="310" fill="#f8fafb"/>${title}${axis}${line(mapPts(vals))}${type==='two-lines'?line(mapPts(second),'#a83b3b'):''}${type==='intervention'?`<line x1="${L+46/(n-1)*plotW}" y1="${T}" x2="${L+46/(n-1)*plotW}" y2="${H-B}" stroke="#a7601b" stroke-dasharray="5 5"/>`:''}<text x="${W/2}" y="300" text-anchor="middle" fill="#64707d" font-size="12">时间</text></svg>`;
    }
    const vals=Array.from({length:70},()=> (rng()-.5)*2);
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="时间序列图"><rect width="760" height="310" fill="#f8fafb"/>${title}${axis}${line(mapPts(vals))}</svg>`;
  }

  function mulberry32(a){return function(){let t=a+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}

  $$('.nav-item').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.view)));
  $('#menuToggle').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  $('#closeDialog').addEventListener('click',()=>$('#programDialog').close());
  $('#programDialog').addEventListener('click',e=>{if(e.target===$('#programDialog'))$('#programDialog').close();});
  renderChapterNav(); updateProgress(); renderDashboard();
})();
