// 所有整篇報告共用顯示、複製、PDF。引文僅以目前稿件的文字位置定位。
(() => {
  'use strict';
  const C=window.competition;
  const plan='https://www.pshs.ntct.edu.tw/ischool/rfile/9f08f48c10c49855e4ed7eefa2d5d0f5#page=21';
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const nanoTitle='Gemini 判讀 · Gemini Nano';
  const source=f=>f.nano?nanoTitle:'本機初判';
  const context=f=>f.nano?'Chrome 在本機判讀與翻譯。請依原稿核對數字與用詞。':'本機依文字和數字提出查核建議，不估分。';
  const nanoLines=n=>['「'+C.spaced(n.quote)+'」',n.reason,'請學生做　'+n.action,'課堂追問　'+n.question];
  function nanoPanel(n,cite){
    if(!n)return '';
    const quote=cite?cite(n.quote):'<p class="nano-quote">「'+esc(C.spaced(n.quote))+'」</p>';
    return '<section class="nano-feedback"><p class="review-note">由 Chrome 內建的 Gemini Nano 判讀，經本機翻譯。'+
      (n.parts>1?'已分 '+Number(n.parts)+' 批閱讀並彙整。':'')+'請核對原文。</p>'+
      '<h3>'+esc(n.point)+'</h3>'+quote+'<p>'+esc(n.reason)+'</p>'+
      '<p><b>請學生做</b>　'+esc(n.action)+'</p><p><b>課堂追問</b>　'+esc(n.question)+'</p></section>'+
      '<h3 class="local-title">本機初判 <small>文字與數字檢核</small></h3>';
  }
  function nanoPlain(n){
    return [nanoTitle,n.point,...nanoLines(n),'','【本機初判】'].join('\n');
  }
  function nanoPdf(n){
    return '<div class="pi"><b>'+esc(n.point)+'</b>'+nanoLines(n).map(t=>'<div>'+esc(t)+'</div>').join('')+'</div><h2>本機初判</h2>';
  }
  const grading='依 115 學年度評審表的 15 個項目整理。標記供教學使用，不代表比賽得分或等第。';
  const eligibility='送件前請查原檔，含附錄共 4 至 10 頁，不含封面。有效引用至少 3 篇，不能全屬第（七）款網路相關資源。AI 可用於主題發想，投稿內容含圖表須由學生自行完成。';
  function anchor(text,value){
    if(!value)return '';
    const start=text.indexOf(value);
    if(start<0)return '';
    const label='第 '+text.slice(0,start).split(/\r\n?|\n/).length+' 行';
    return '<button type="button" class="proof" data-pos="'+start+'" data-len="'+value.length+
      '" title="在貼上的稿件中選取這段文字"><span>'+esc(C.spaced(value))+'</span><small>'+label+' ↗</small></button>';
  }
  const toggle=(title,n,body,open=false)=>'<details class="report-block"'+(open?' open':'')+'><summary>'+title+
    '<span>'+n+'</span></summary><div class="report-body">'+body+'</div></details>';
  function semanticContent(f,text){
    const matches=f.matches||[];
    if(!matches.length)return f.semanticNote?'<p class="review-note">'+esc(f.semanticNote)+'</p>':'';
    const rows=matches.map((r,i)=>'<div class="pair"><b>'+(i+1)+'　'+esc(C.spaced(C.noLabel(r.goal)))+'</b>'+
      (r.picks.map(x=>'<div class="candidate"><span>'+esc(x.label)+'</span>'+anchor(text,x.quote)+'</div>').join('')||
      '<p class="review-note">未定位到明確的候選段落，請回原稿查核。</p>')+'<p>'+esc(r.note)+'</p></div>').join('');
    return toggle('研究目的與候選證據',matches.length+' 項研究目的','<p class="review-note">'+esc(f.semanticNote)+'</p>'+rows);
  }
  function semanticUpdate(f,text){
    const panel=document.getElementById('semanticPanel');
    if(panel)panel.innerHTML=semanticContent(f,text);
    const jump=document.querySelector('#out [data-pairs]');
    if(jump&&f.matches?.length) {
      jump.textContent='查看 '+f.matches.length+' 項研究目的與候選證據（AI 語意比對） ↓';
      jump.hidden=false;
    }
  }
  function show(o,f,text,sections){
    const cite=q=>anchor(text,q);
    const priorities=f.issues.map((x,i)=>'<article class="task">'+
      '<div class="task-meta"><strong>'+String(i+1).padStart(2,'0')+'</strong><span>'+esc(x.action)+'</span>'+esc(C.items[x.item-1])+'</div>'+
      '<h4>'+esc(x.title)+'</h4>'+cite(x.evidence)+cite(x.also)+
      '<p>'+esc(x.problem)+'</p><p class="do"><b>請學生做</b>'+esc(x.fix)+'</p></article>').join('');
    const useful=f.strengths.map(x=>'<div class="retain"><b>'+esc(x.point)+'</b>'+cite(x.evidence)+'<p>'+esc(x.why)+'</p></div>').join('');
    const numbers=f.facts.map(x=>'<div class="fact"><b>'+esc(x.title)+'</b>'+cite(x.evidence)+'<p>'+esc(x.note)+'</p></div>').join('');
    const rubric=f.checks.map((r,i)=>'<div class="criterion"><div><span class="cmark'+(/優先|高風險/.test(r.state)?' caution':'')+'">'+
      esc(r.state)+'</span><b>'+(i+1)+'　'+esc(C.names[i])+'</b></div>'+cite(r.evidence)+'<p>'+esc(r.why)+(r.manual?'（本機提示）':'')+'</p></div>').join('');
    const navigation=f.sections.map(x=>{
      const sec=sections.find(y=>y[0]===x.id);
      return sec?'<button type="button" class="btn browse" data-goto="'+sec[0]+'">'+esc(sec[1])+' ↗</button>':'';
    }).join('');
    const checks=f.format.map(x=>'<li>'+esc(x)+'</li>').join('');
    const first=f.issues[0];
    const submit=f.format.find(x=>/^(請查製作過程|貼文包含)/.test(x));
    o.innerHTML='<div class="report">'+
      '<div class="top"><span class="tag report-source">'+esc(source(f))+'</span>'+
      '<div class="tb"><button class="btn pdfBtn">下載 PDF</button><button class="btn" id="cp">複製回饋</button><button class="btn" id="studentCopy">複製給學生的重點</button></div></div>'+
      (f.notice?'<p class="review-alert">'+esc(f.notice)+'</p>':'')+
      nanoPanel(f.nano,cite)+
      '<div class="report-meta">'+esc(f.stage)+'　·　辨識 '+f.count+'／6 節　·　'+esc(f.nano?'以下由文字與數字規則整理。':context(f))+'</div>'+
      '<button type="button" data-pairs'+(f.matches?.length?'':' hidden')+'>查看 '+(f.matches?.length||'')+' 項研究目的與候選證據（AI 語意比對） ↓</button>'+
      (f.provider||!first?'<p class="sum">'+esc(f.summary)+'</p>':'')+
      (submit?'<p class="alert-link">投稿前請查核'+(submit.includes('製作過程')?'圖文製作過程':'封面與個資')+'。<button type="button" data-rules>查看依據 ↓</button></p>':'')+
      (priorities?'<h3>優先修改 <small>點引文可回到原稿</small></h3>'+priorities:'')+
      '<div class="ask"><b>老師可以這樣問</b><p>'+esc(f.question)+'</p></div>'+
      (useful?'<h3>值得保留</h3>'+useful:'')+
      '<p class="next"><b>下一步</b>'+esc(f.next)+'</p>'+
      (numbers?toggle('數據與圖表查核',f.facts.length+' 處',numbers,true):'')+
      '<div id="semanticPanel" role="status">'+semanticContent(f,text)+'</div>'+
      toggle('競賽評審表','6 向度 · 15 項','<p class="review-note">'+grading+' <a href="'+plan+'" target="_blank" rel="noopener noreferrer">查看評審表 ↗</a></p>'+rubric)+
      '<div id="rulesPanel">'+toggle('投稿與引註核對',f.format.length?f.format.length+' 則提醒':'送件前確認',(checks?'<ul>'+checks+'</ul>':'')+
       '<p class="review-note">'+eligibility+'</p><p class="review-note">貼文不含原始圖像與版面，請另核對字體、頁首及圖表位置。</p>')+'</div>'+
      '<h3>分節細改</h3><div class="browse-list">'+navigation+'</div>'+
      '<div class="pdfbar"><button class="btn go pdfBtn">下載完整回饋 PDF</button><button class="btn" data-start>回到稿件 ↑</button><span class="mut" id="pdfMsg"></span></div></div>';
  }
  function blockData(f,brief){
    const list=[];
    const item=(name,...lines)=>list.push({name,lines:lines.filter(Boolean)});
    const cite=s=>s?'「'+C.spaced(s)+'」':'';
    if(f.nano){
      item(nanoTitle,context(f));
      item(f.nano.point,...nanoLines(f.nano));
    }
    item('本機初判　·　'+f.stage+'　·　'+f.count+'／6 節',f.nano?'':context(f),f.summary);
    if(f.strengths.length) {
      item('值得保留');
      f.strengths.slice(0,brief?1:2).forEach(x=>item(x.point,cite(x.evidence),x.why));
    }
    if(f.issues.length)item('優先修改');
    f.issues.forEach((x,i)=>item((i+1)+'　'+x.title,'〔'+x.action+'〕'+C.names[x.item-1],cite(x.evidence),cite(x.also),x.problem,'請學生做　'+x.fix));
    item('課堂追問',f.question);
    item('下一步',f.next);
    if(!brief){
      if(f.facts.length)item('數據與圖表查核');
      f.facts.forEach(x=>item(x.title,cite(x.evidence),x.note));
      if(f.matches?.length) {
        item('研究目的與候選證據',f.semanticNote);
        f.matches.forEach((r,i)=>item((i+1)+'　'+C.noLabel(r.goal),...r.picks.map(x=>x.label+'　'+cite(x.quote)),r.note));
      }
      item('六大向度與 15 項檢核',grading);
      f.checks.forEach((r,i)=>item((i+1)+'　'+C.names[i]+'〔'+r.state+'〕',cite(r.evidence),r.why+(r.manual?'（本機提示）':'')));
      item('投稿與引註核對',...f.format,eligibility);
    }
    item('修訂提醒','請回原稿核對數字、引註與判斷，並自行撰寫修訂內容。');
    return list;
  }
  function plain(f,brief=false){
    return '【小論文競賽指導】\n'+blockData(f,brief).map(({name,lines})=>[name,...lines].join('\n')).join('\n\n');
  }
  function pdf(f){
    return blockData(f,false).map(({name,lines})=>lines.length?'<div class="pi"><span class="lab">'+esc(name)+'</span>'+
      lines.map(s=>'<div class="'+(s.startsWith('「')?'ev':'why')+'">'+esc(s)+'</div>').join('')+'</div>':'<h2>'+esc(name)+'</h2>').join('')+'</div>';
  }
  function bind({current,copyText}){
    const out=document.getElementById('out');
    out.addEventListener('click',async e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const {c}=current();
      if(!c.fb?.competition)return;
      if(b.id==='studentCopy'){
        const ok=await copyText(plain(c.fb,true));
        b.textContent=ok?'已複製給學生的重點':'無法複製';
        setTimeout(()=>b.textContent='複製給學生的重點',1800);
      } else if(b.hasAttribute('data-start')){
        document.getElementById('txt').focus({preventScroll:true});
        document.getElementById('secT').scrollIntoView({block:'start'});
      } else if(b.hasAttribute('data-rules')||b.hasAttribute('data-pairs')){
        const panel=out.querySelector(b.hasAttribute('data-rules')?'#rulesPanel details':'#semanticPanel details');
        panel.open=true;
        panel.scrollIntoView({block:'start'});panel.querySelector('summary').focus({preventScroll:true});
      } else if(b.hasAttribute('data-pos')){
        const area=document.getElementById('txt'), start=+b.dataset.pos, end=start+ +b.dataset.len;
        if(area.value!==c.txt||end>area.value.length)return;
        // 以等寬鏡像量出自動換行後的實際位置，避免在長篇文稿選到畫面外的文字。
        const mirror=document.createElement('div'),css=getComputedStyle(area);
        for(const k of ['font','lineHeight','letterSpacing','padding','wordBreak','overflowWrap','tabSize','textIndent']) mirror.style[k]=css[k];
        Object.assign(mirror.style,{position:'fixed',visibility:'hidden',whiteSpace:'pre-wrap',top:0,left:0,width:area.clientWidth+'px'});
        mirror.textContent=area.value.slice(0,start);
        const mark=document.createElement('span');
        mark.textContent='|';mirror.append(mark);document.body.append(mirror);
        const y=mark.offsetTop;mirror.remove();
        area.focus({preventScroll:true});
        area.setSelectionRange(start,end);
        area.scrollTop=Math.max(0,y-area.clientHeight*.35);
        area.scrollIntoView({block:'center'});
        const back=document.getElementById('backToReview');
        back.hidden=false;
        back.onclick=()=>{back.hidden=true;b.focus({preventScroll:true});b.scrollIntoView({block:'center'});};
      }
    });
  }
  Object.assign(C,{show,plain,pdf,bind,semanticUpdate,nanoPanel,nanoPlain,nanoPdf,nanoTitle});
})();
