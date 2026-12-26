// 找出能讓教師回到原稿查核的片段。相似度用於排序，不能表示證據充分。
(() => {
  'use strict';
  const C=window.competition;
  const url=new URL('semantic/match.mjs',document.currentScript.src);
  const {clip,noLabel,numbered,spaced,exact,placeholders}=C;
  const topics=[
    [/作息|睡眠|晚睡|sleep|bedtime/i,/睡眠|睡覺|晚睡|作息|熬夜|就寢|入睡|sleep|bedtime/i,'作息','區分休閒活動的改變與睡眠變化，並說明回憶期間。'],
    [/意願|willing|intention/i,/願意|意願|會不會|想要|我會|willing|intend|intention/i,'意願','區分有條件的意願、實際行為與未來選擇。'],
    [/動機|原因|motivation/i,/動機|理由|原因|為何|為什麼|why|reason|motivation/i,'動機','接觸管道和背後動機可否分開統計？'],
    [/頻率|習慣|frequency|habit/i,/一週|每天|幾次|每次|時間|頻率|幾天|hours?|minutes?|often|daily|weekly/i,'時間或頻率','同一期間內，各組的作答能否直接比較？'],
    [/滿意|satisfaction/i,/滿意|satisfaction|satisfied/i,'滿意度','平均值來自哪些人？未使用者如何處理？'],
    [/趨勢|trends?/i,/趨勢|成長|預測|trend|growth/i,'趨勢','市場資料涵蓋的地區與期間，符合研究對象嗎？'],
    [/節能|省電|用電|electricity|energy/i,/電表|電度|功率|耗電|瓦時|kWh|energy/i,'耗電量','找出相同使用條件下，前後兩組耗電紀錄。'],
    [/成效|效益|效能|effectiveness/i,/實測|比較|提升|增加|下降|降低|效益|成果|improv|compar/i,'成效','有比較基準嗎？能否排除其他因素？'],
    [/建議|提出|strateg|recommend|suggest/i,/提出|設計|可用|策略|建議|recommend|suggest/i,'策略','選定這個策略的依據是哪一筆研究發現？']
  ];
  function snippets(raw,label,limit,isQ=false){
    if(!raw)return [];
    // PDF 常會在行尾切斷句子，只在像自然段的長行上接回原本的換行。
    const source=isQ?raw:raw.replace(/^([^\n]{28,}[^\n。！？.!?：:])\n(?=[ \t]*[^\s一二三四五六七八九十（(0-9表圖])/gm,'$1 ');
    const segments=source.split(isQ?/[\r\n\f]+/:/[\r\n\f]+|(?<=[。！？])|(?<=[a-z][.?])\s+/);
    const rows=segments.map(l=>l.trim()).filter(x=>{
      const t=noLabel(x);
      if(t.length<(isQ?4:8)||placeholders.test(t)||!/\p{L}/u.test(t))return false;
      if(isQ)return !/^(?:[□☐]|第.{1,6}部[分份]|非常|問卷|您好|請依|構面|part \d|section )/i.test(t)&&
        (numbered.test(x)||/[?？]|我[願會認]|您的|受訪者/i.test(t));
      if(/^(?:[一二三四五六七八九十]+、|[（(][一二三四五六七八九十\d]+[）)])/.test(x)&&t.length<23&&!/[，。]/.test(t))return false;
      if(/如下[：:]?$|以下建議[：:]?$|^\S{1,18}分析結果$|^\S{1,16}步驟圖$/.test(t))return false;
      if(/^(?:資料來源|圖\s*\d+\s*資料|表\s*\d+\s*資料|https?:|問卷說明|篇名|指導|作者)|本研究(?:繪製|整理|彙整)|年級.{0,7}班|資料來源[:：]|^.{0,3}表\s*\d+\s*$/i.test(t))return false;
      if(/\s{3,}/.test(t)&&!/[，。%％]|\d\.\d/.test(t))return false;
      return true;
    });
    // 重複的 PDF 頁首不要拿來當作證據。
    const seen=new Map();
    for(const t of rows) seen.set(t,(seen.get(t)||0)+1);
    const unique=[...seen.keys()].filter(t=>seen.get(t)<3);
    const useful=unique.filter(t=>/預估|成長率|問卷調查法|根據圖|象限|顯示|我們透過|策略|建議可|預期能|SWOT|IPA|重視程度|滿意度|according to|results show/i.test(t));
    const sampled=unique.length<=limit?unique:Array.from({length:limit},(_,i)=>unique[Math.round(i*(unique.length-1)/(limit-1))]);
    const sample=[...new Set([...useful.slice(0,Math.ceil(limit/2)),...sampled])].slice(0,limit);
    return sample.map(s=>({label,quote:clip(s,/[a-zA-Z]{4}/.test(s)?138:72)}));
  }
  function prepare(info,text) {
    const {purpose,questions,parts}=info;
    const goals=purpose.slice(0,8).map(g=>exact(text,g)).filter(Boolean);
    if(!goals.length)return null;
    const from=(i,name,max)=>snippets(parts[i].body,name,max);
    const swot=[];
    if(goals.some(x=>/SWOT/i.test(x))){
      for(const m of parts[3].body.matchAll(/(?:^|\n)\s*([SWOT])\s*(優勢|劣勢|機會|威脅)[^\n]*\n+([^\n]+)/gm)){
        swot.push({label:'分析結果 · '+m[2],quote:clip(m[3],72)});
      }
    }
    const survey=!!questions;
    const candidates=[...swot,...(survey?snippets(questions,'問卷',32,true):[]),
      ...from(2,'研究方法',survey?4:8),...from(3,'分析結果',survey?7:16),
      ...from(4,'研究結論',survey?4:16),...from(1,'文獻',8)]
      .map(x=>({...x,quote:exact(text,x.quote)})).filter(x=>x.quote);
    if(!candidates.length)return null;
    return {goals,candidates,survey};
  }
  function rerank({goals,candidates,survey},scores,en) {
    return goals.map((goal,i)=>{
      const topic=topics.find(([re])=>re.test(goal));
      const swot=/SWOT/i.test(goal);
      const related=candidates.map((x,k)=>{
        const hit=swot?/SWOT|優勢|劣勢|機會|威脅|策略/.test(x.quote):topic?.[1].test(x.quote);
        const level=x.label==='問卷'&&!swot?0.08:x.label==='文獻'&&!/市場|趨勢|定義|文獻|theory|literature/i.test(goal)?-0.09:0;
        const concrete=/滿意|satisf/i.test(goal)&&/象限|滿意度.{0,15}[高低]|滿意.{0,12}\d/.test(x.quote)
          ||/習慣|頻率/.test(goal)&&/通常|每週|一週|天數|每次|每天/.test(x.quote)
          ||/設計/.test(goal)&&/設計/.test(x.quote)
          ||/趨勢/.test(goal)&&/預估|成長率/.test(x.quote);
        return {...x,hit,sim:scores[i][k],rank:scores[i][k]+(hit ? .12:0)+level+(concrete ? .20:0)};
      }).filter(x=>x.sim>=(en ? .39:.43)||x.hit&&x.sim>.32).sort((a,b)=>b.rank-a.rank);
      const find=(re)=>related.find(x=>re.test(x.label));
      let picks=[];
      if(swot&&related.some(x=>x.label.includes(' · ')))picks=[related.find(x=>x.label.includes(' · '))];
      else if(swot)picks=[related.find(x=>/SWOT|策略/.test(x.quote)),related.find(x=>/分析結果|研究結論/.test(x.label)&&/優勢|劣勢|機會|威脅|策略|[SW][OT]\d/i.test(x.quote))];
      else if(survey)picks=[find(/^問卷/)];
      else if(/趨勢/.test(goal))picks=[related.find(x=>/預估|成長率|市場規模/.test(x.quote))||related.find(x=>x.hit&&x.label!=='研究方法')];
      else if(/設計|提出建議/.test(goal))picks=[related.find(x=>x.hit&&(!/設計/.test(goal)||/設計/.test(x.quote)))];
      else picks=[find(/方法|文獻/),find(/結果|結論/)];
      if(!picks.some(Boolean)&&!survey&&!swot&&!topic)picks=[related[0]];
      picks=[...new Set(picks.filter(Boolean))];
      const missing=topic&&!swot&&!picks.some(x=>x.hit);
      const note=swot?'四類判斷各有哪些資料支持？策略如何從資料推導？':
        (missing?'所選片段仍須核對「'+topic[2]+'」的依據。':'')+
        (topic?.[3] || (survey?'這一題能取得哪個變項的資料？請用一個可能的回答試算。':'請對照這幾段，圈出相同對象、指標與實際結果。'));
      return {goal,picks:picks.map(({label,quote})=>({label,quote})),note};
    });
  }
  let worker,serial=0,active,expire;
  const close=()=>{worker?.terminate();worker=null;clearTimeout(expire)};
  function stop(){
    if(active){active(null);close();}
  }
  function run(prepared,en) {
    return new Promise(resolve=>{
      stop();
      if(!window.Worker||!window.WebAssembly||location.protocol==='file:')return resolve(null);
      const id=++serial;
      const finish=scores=>{
        clearTimeout(limit);active=null;
        if(!scores)close();
        else {clearTimeout(expire);expire=setTimeout(close,180000);}
        resolve(scores);
      };
      active=finish;
      const limit=setTimeout(()=>finish(null),65000);
      try{
        clearTimeout(expire);
        worker ||= new Worker(url,{type:'module'});
        worker.onmessage=({data})=>{if(data.id===id)finish(data.scores||null)};
        worker.onerror=()=>finish(null);
        const {goals,candidates}=prepared;
        const texts=[...goals,...candidates.map(x=>x.quote)].map(s=>spaced(noLabel(s)));
        worker.postMessage({id,texts,count:goals.length,en});
      }catch{finish(null);}
    });
  }
  async function match(info,data,fb,update){
    const plan=prepare(info,data.text);
    if(!plan)return;
    const en=data.category==='english';
    if(navigator.connection?.saveData){fb.semanticNote='節省流量模式下已略過語意模型，保留本機文字檢查。';update();return;}
    const panel=document.querySelector('#semanticPanel');
    if(panel)panel.textContent='正在這台裝置上比對研究目的與原稿，可先看下方修改建議。';
    const scores=await run(plan,en);
    if(scores){
      fb.matches=rerank(plan,scores,en);
      fb.semanticNote='本機 AI 語意比對 · BGE-small '+(en?'EN':'ZH')+'　'+
        (info.purpose.length>8?'顯示前 8 項目的。':'')+'相似片段供回查，仍須確認能否回答問題。';
    } else fb.semanticNote='語意模型未完成比對，以下仍有本機文字與數字檢查。';
    update();
  }
  window.addEventListener('pagehide',()=>{stop();close()});
  C.match=match;
  C.stopMatch=stop;
})();
