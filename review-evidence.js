// 依貼上的文字提供教學檢核。數字由程式重算，未讀到的欄位不視為學生沒有做。
(() => {
  'use strict';
  const groups=['前言','文獻探討','研究方法','研究分析與結果','研究結論與建議','參考文獻與格式'];
  const items=[
    '背景與動機','研究目的與問題','資料與研究問題的關聯','客觀且有系統的整理','概念正確',
    '研究架構清晰','方法與流程適宜','分析完整且有邏輯','結果闡釋合宜','圖表表述正確',
    '結論呼應研究目的','問題獲得解答','建議合宜','正確引註與著作權','符合主辦單位格式'
  ];
  const group=[0,0,1,1,1,2,2,3,3,3,4,4,4,5,5];
  const names=items.map((name,i)=>groups[group[i]]+' · '+name);
  const placeholders=/(?:第一段|第二段){3,}|X{3,}概況|(?:^|\n)\s*(?:[（(]\d+[）)]\s*)?(?:A{3,}|B{3,}|C{3,}|待補|尚待整理)\s*$/im;
  const spaced=s=>s.replace(/\s+/g,' ').trim();
  const lines=s=>s.split(/[\n\r\f]/).map(x=>x.trim()).filter(Boolean);
  const numbered=/^(?:[（(][一二三四五六七八九十\d]+[)）]|[一二三四五六七八九十]+、|(?:[QＱ]?\d{1,2}|[A-Z])[.．、:：)）](?!\d)|[•●-])\s*/;
  const noLabel=s=>s.replace(numbered,'').trim();
  function clip(s,n=56){
    if(!s || s.length<=n) return s||'';
    let q=s.slice(0,n);
    if(/[a-z\d]/i.test(s[n])) q=q.replace(/[a-z\d]+$/i,'') || q;
    return q.trim();
  }
  function quote(text,re,len=44){
    const m=text.match(re);
    if(!m)return '';
    const left=text.slice(Math.max(m.index-26,0),m.index).split(/[\n。！？；，]/).pop().trimStart();
    const start=m.index-Math.min(left.length,Math.max(0,len-Math.min(len,m[0].length)));
    return clip(text.slice(start).split(/(?<=[。！？])|\n/)[0].trim(),len) || clip(m[0].trim(),len);
  }
  // 引文只可指向貼上的連續文字。若 PDF 換行不同，取回實際原文而非模型的寫法。
  function exact(text, fragment) {
    if(typeof fragment!=='string')return '';
    const q=fragment.trim();
    if(q.length<2||q.length>200)return '';
    if(text.includes(q))return q;
    const clean=q.replace(/\s/g,'');
    if(clean.length<3)return '';
    const index=text.replace(/\s/g,'').indexOf(clean);
    if(index<0)return '';
    let from=0,i=0;
    for(let j=0;j<text.length;j++){
      if (/\s/.test(text[j])) continue;
      if(i===index)from=j;
      if(++i===index+clean.length)return text.slice(from,j+1);
    }
    return '';
  }
  function objectives(intro){
    const arr=lines(intro);
    const start=arr.findIndex(x=>/^(?:研究(?:目的|問題|目標)(?:與研究問題|如下)?|(?:research )?(?:questions?|aims?|objectives?|purposes?))\s*[:：]?$/i.test(noLabel(x)));
    let list=[];
    if (start>=0) {
      for(const l of arr.slice(start+1)){
        if (/^(?:[一二三四五六七八九十]+、)?(?:研究範圍|研究限制|名詞釋義|研究流程|文獻探討|研究方法|研究背景)/.test(l))break;
        if (/^(?:本研究|以下|本組).{0,12}(?:如下|為|目的)[:：]?$/.test(l))continue;
        if(noLabel(l).length>=5&&!placeholders.test(l))list.push(l);
      }
      const explicit=list.filter(x=>numbered.test(x));
      if(explicit.length)list=explicit;
    }
    if(!list.length)list=intro.split(/[\n。！？；]|(?<=[.?!])\s+/).map(l=>l.trim())
      .filter(l=>/本研究.{0,10}(?:旨在|想|希望|目的|欲|探討|瞭解|了解|比較|分析|評估|設計)|研究目的[：:]|^(?:探討|了解|瞭解|比較|評估|分析|調查)|\b(?:aims? to|seeks? to|purpose of|we (?:studied|investigated|compared|designed))\b/i.test(noLabel(l)));
    return [...new Set(list.flatMap(l=>l.split(/(?<!^)(?=[（(][一二三四五六七八九十\d]+[)）])|[；;]/)))]
      .map(x=>x.trim()).filter(x=>x.length>=5).map(x=>clip(x,138));
  }
  function inspect({text,category,title='',extra=''}){
    const {parts,appendix}=window.scanReview(text,category);
    const [intro,lit,method,analysis,conc,refs]=parts.map(x=>x.body);
    const count=parts.filter(x=>x.raw).length;
    const purpose=objectives(intro || (!count?text.slice(0,1400):''));
    const scope=[...purpose,title].join('\n').trim() || intro;
    const data=[method,analysis,conc].join("\n").trim() || text;
    const results=[analysis,conc].join('\n');
    const surveyStart=/(?:^|\n)\s*(?:附錄[一二三四五\d]*[\s、：:]*)?(?:問卷(?:說明|內容|題目|原稿)|調查問卷|第一部[分份]|questionnaire\b)[：:\s]/i;
    const at=text.search(surveyStart);
    const survey=appendix || (at>=0&&/[□☐]|非常同意|[？?]/.test(text.slice(at))?text.slice(at).trim():'');
    const hasQ=!!survey&&/[□☐]|(?:非[常]?)?同意|您|你|[？?]|agree|[QＱ]\d/i.test(survey);
    const questions=hasQ?survey:'';
    const qBody=lines(questions).filter(s=>!/^您好|本問卷以|^問卷說明|^第.{1,4}部[分份]|^親愛的/.test(s)).join('\n');
    const hasPlaceholder=placeholders.test(method)||placeholders.test(conc);
    const hasData=/\d+\s*(?:份|人|位|次|名|%|％|participants|valid|responses|trials)|\bn\s*=\s*\d/i.test(analysis);
    const stage=hasQ&&!hasData?'問卷初稿':hasPlaceholder?'待完成稿':!count?'未分節文字':count<5?'部分稿件':hasData?'研究分析稿':'全文檢視';
    const findings=[], strengths=[], format=[], facts=[];
    function add(priority,item,action,title,evidence,problem,fix,question,also='') {
      findings.push({priority,item,action,title,evidence:exact(text,evidence),problem,fix,question,also:exact(text,also),level:'重要'});
    }
    function good(point,evidence,why) {
      const q=exact(text,evidence);
      if(q)strengths.push({point,evidence:q,why});
    }
    const q=(s,re,len)=>quote(s,re,len);
    const hasAge=/(?:年齡|歲|age group)/i;
    const goal=(pattern)=>purpose.find(x=>pattern.test(x))||q(intro,pattern);
    const routine=/作息|睡眠|睡覺|晚睡|熬夜|就寢|bedtime|sleep/i;
    if(hasQ) {
      const timeGoal=goal(routine);
      if(timeGoal&&!/睡眠|就寢|入睡|起床|早睡|晚睡|熬夜|睡覺|作息|bedtime|sleep/i.test(qBody))
        add(110,7,'補蒐資料','問卷量得到作息變化嗎？',timeGoal,
          '研究目的談到作息。現有題目中未找到睡眠或作息指標。其他活動的時間改變，也可能只是把一種娛樂換成另一種。',
          '若要保留作息，補問固定期間內延後就寢的天數、時長與原因。若已施測，先把主張限於實際問到的行為，新增題目分版分析。',
          '若一位受訪者只換了休閒活動、仍然準時上床，哪一題能把他和晚睡的人分開？',
          q(qBody,/其他娛樂/)||q(qBody,/零碎時間|觀看時間|花費時間/));
      if(hasAge.test(scope)&&hasAge.test(qBody))good('年齡題可以用來分組',q(qBody,/年齡|18\s*歲|your age/i),
        '先列各組有效人數，再比較同一題的組內比例。若只邀請有經驗者，推論範圍也要限於這群人。');
      for(const [keyword,measure,label] of [
        [/年齡|年齡層|age groups?/i,/年齡|歲|age/i,'年齡'],[/年級|grade levels?/i,/年級|高[一二三]|grade/i,'年級'],
        [/購買意願|purchase intention/i,/願意.{0,8}買|購買意願|想買|考慮.{0,6}購買|will.{0,6}buy|purchase intention/i,'購買意願'],
        [/回購|再購|repurchase/i,/再(?:次)?(?:購|買)|回購|再購|repurchase|buy again/i,'回購']
      ]) if(keyword.test(scope)&&!measure.test(qBody))add(101,7,'補蒐資料','「'+label+'」缺少直接對應的題目',goal(keyword),
        '在貼上的問卷中還找不到能辨認「'+label+'」的題目。','先找出可用的欄位或題號，確實沒有時再補題試填。已回收的問卷請縮小研究範圍。',
        '你打算用問卷的哪一欄回答「'+label+'」？');
      const frequency=lines(qBody);
      for(let i=0;i<frequency.length;i++){
        if(!/(?:每|一|上|過去一)週|七天|7\s*天/.test(frequency[i]) || !/天數|幾天|天[？?]|[一二三四五六]天/.test(frequency[i]))continue;
        const options=frequency.slice(i,i+10).join(' ').split(/(?=\s+(?:[QＱ]?\d+\.|第.{1,4}部分))/)[0].slice(0,200);
        const set=new Set();
        const runs=Array.from(options.matchAll(/(\d)\s*(?:[-–—~～到至]\s*(\d)\s*)?天/g));
        if(runs.length<2) continue;
        for (const m of runs)for(let j=+m[1];j<=+(m[2]||m[1]);j++)set.add(j);
        if(/每天|天天/.test(options))set.add(7);
        const missing=[1,2,3,4,5,6,7].filter(d=>!set.has(d));
        if(missing.length && !/以上|以下|其他/.test(options)){
          const x=missing.join('、');
          add(105,7,'修訂題目','一週 '+x+' 天的人該選哪一格？',q(questions,/每天.{0,28}(?:天|週)|\d\s*[-–—~～至到]\s*\d\s*天/),
            '依目前可見的天數區間，找不到明確涵蓋每週 '+x+' 天的答案。這會影響後面的頻率比較。',
            '指定過去 7 天，允許填 0 到 7 的整數。請同學依序試填每個可能值，確認不會漏答或重複。',
            '若每週有 '+missing[0]+' 天符合，你會選哪一格？',frequency[i]);
        }
        break;
      }
      const invitation=questions.match(/(?:希望)?(?:邀請|限|僅限|請)?曾經?.{0,6}(?:使用過|觀看過|買過|消費過|到訪過)[^，。？！\n]{0,16}/)?.[0];
      if(invitation&&!/是否曾|有沒有|未曾|沒[有]?看過|沒[有]?用過|不確定|跳至|結束作答/.test(qBody))
        add(98,7,'修訂題目','先確認誰符合填答條件',invitation,
          '說明設定了填答資格，題目中還沒看到可辨認不符合或不確定者的選項。','先說明研究對象的判準，再設資格題與跳題。保留各類人數，確認分母只含合格者。',
          '無法判斷自己是否符合條件的人，應該怎麼填？');
      const mixed=q(qBody,/(?:畫面與聲音|價格和品質|態度與速度|價格及服務|外觀和功能|新鮮感與吸引力)/);
      if(mixed)add(76,7,'修訂題目','一題可能同時問了兩件事',mixed,
        '兩個構面的評價若相反，單一答案會讓人難以判讀。','用相反評價試填一次，必要時拆開，讓每一題都能對應要分析的變項。','若對前者同意、對後者不同意，該怎麼答？');
      if(/兩種類型/.test(questions)&&!/真人|傳統短劇|非\s*AI|非人工智慧/.test(qBody)) format.push('問卷說明提及「兩種類型」。若要比較，請明列兩類、篩選接觸經驗，並確認兩類都問到同一指標。');
    }
    // 只在有效份數明確且唯一時試算。作答人數、複選次數與各題實際分母仍由教師確認。
    const valid=[...data.matchAll(/(?:有效(?:問卷|樣本|回覆)?[總數共計有為達：:\s]{0,7}(\d{1,6})\s*[份人筆]|(\d{1,6})\s*份有效問卷|(\d{1,6})\s+valid\s+(?:responses?|questionnaires?))/gi)];
    const total=m=>Number(m[1]||m[2]||m[3]);
    const n=new Set(valid.map(total)).size===1?total(valid[0]):0;
    const issued=data.match(/發[放出](?:問卷)?[共計約為有：:\s]{0,4}(\d{1,6})\s*份/);
    const fmt=x=>Number(x.toFixed(1)).toString();
    if(n&&issued&&+issued[1]>=n){
      const calc=n+' ÷ '+issued[1]+' ≈ '+fmt(100*n/+issued[1])+'%';
      facts.push({title:'問卷有效份數占發放數',evidence:valid[0][0],note:calc+'。另查總收回數及剔除原因，分清回收率與有效問卷占比。'});
      good('發放量和有效份數可以回查',valid[0][0],calc+'。這能交代問卷篩選的起點，各題仍要另列有效人數。');
    }
    const used=data.match(/(?:^|[\s、，。中有])((?:曾經?|已經?|有)?(?:使用過|購買過|消費過|用過|買過|到訪過|體驗過)(?:的?人數|者)?[共約有為：:\s]*(\d+)(?!\d|\s*[%％])\s*(?:人|名|位)?)/m)
      ||data.match(/((\d+)\s*[人名位]\s*(?:曾經?|已經?|有)?(?:使用過|購買過|消費過|用過|買過|到訪過|體驗過))/);
    const unused=data.match(/((?:從未|未曾?|沒(?:有)?)(?:使用過?|購買過?|消費過?|用過|買過|到訪過?|體驗過?)(?:的?人數|者)?[共約有為：:\s]*(\d+)(?!\d|\s*[%％])\s*(?:人|名|位)?)/)
      ||data.match(/((\d+)\s*[人名位]\s*(?:從未|未曾?|沒(?:有)?)(?:使用過?|購買過?|消費過?|用過|買過|到訪過?|體驗過?))/);
    if(used&&unused&&n&&+used[2]+ +unused[2]===n && +unused[2]>0 && /滿意|體驗評價|使用評價/.test(data) &&
      !/(?:僅|只有|限由).{0,16}(?:使用|購買|體驗|消費).{0,30}(?:作答|填答|回答|滿意)|(?:未|沒).{1,6}過.{0,18}(?:跳|免填|不列入)/.test(data)){
      add(112,7,'查原始紀錄','誰實際回答了滿意度題目？',used[1].trim(),
        n+' 份有效問卷含 '+used[2]+' 位有經驗者與 '+unused[2]+' 位無經驗者。總份數不能直接當成每一道滿意度題的分母。',
        '回看原問卷的跳題條件與逐筆作答，列各題實際有效人數。若兩群都作答，將使用經驗與未使用者的印象分開。','請開啟一題滿意度的原始資料，指出哪些回答納入平均，哪些排除，理由是什麼？',unused[1].trim());
    }
    if(n){
      const mismatches=[];
      const prose=/(\d{1,6})\s*(?:人|名|位|份)([^\n。！？；，\d%％]{0,16})[，,（( \t]*[約共占佔為達\s]*(\d{1,3}(?:\.\d{1,2})?)\s*[%％]/g;
      const percents=/(?:^|[，。；、\n\t 其中])((?:\d{1,3}\s*(?:[～~－–-]\s*\d{1,3}\s*)?)?[\p{Script=Han}A-Za-z]{1,15})[ \t：:共約為有]+(\d{1,6})(?:[人名位份]|[，（(、 \t]|[約共占佔為達])[，（(、 \t約共占佔為達]*(\d{1,3}(?:\.\d{1,2})?)\s*[%％]/gmu;
      if(!/複選/.test(analysis.split(/(?:圖|表)\s*[一二三四五六七八九\d]+/)[0])) {
        const body=analysis||data;
        const rows=[...body.matchAll(percents)];
        for(const m of body.matchAll(prose)) {
          if(!rows.some(row=>row[0].includes(m[0])))rows.push([m[0],'',m[1],m[3]]);
        }
        for(const m of rows){
          const x=+m[2], p=+m[3], decimal=(m[3].split('.')[1]||'').length;
          if(!x || x>=n || p>100 || /問卷|回收|發放|有效|總計|平均|合計/.test(m[1]))continue;
          const row=m[0].replace(/^[，。；、\s]/,'').trim();
          const calc=x*100/n;
          if(Math.abs(calc-p)>0.5*10**(-decimal)+1e-7){
            mismatches.push({row,s:(spaced(m[1])+' '+x+' ÷ '+n+' ≈ '+calc.toFixed(Math.max(1,decimal))+'%（原列 '+m[3]+'%）').trim()});
          }
        }
      }
      if(mismatches.length){
        const line=mismatches.slice(0,3).map(o=>o.s).join('。');
        add(96,10,'查原始紀錄','按有效份數重算比例',mismatches[0].row,'若以 '+n+' 份為分母，'+line+'。',
          '先確認這幾列各自的有效人數，分母若不同要註明。再統一小數位數，對照圖表和正文。','你能指出分子、分母，以及取到哪一位小數嗎？',valid[0][0]);
        facts.push({title:'表內比例待核',evidence:mismatches[0].row,note:'若分母為 '+n+'，'+line+'。請逐列確認實際作答數。'});
      }
    }
    if(/複選/.test(analysis)&&/[%％]/.test(analysis)&&!/總勾選|複選人次|作答人數為分母|回答人數為分母/.test(analysis))
      facts.push({title:'複選題的分母',evidence:q(analysis,/複選/),note:'核對每項所占比例是除以作答人數，還是除以總勾選次數。兩種算法回答不同的問題。'});
    if(/(?:IPA|重要度[－—-]表現)/i.test(data)&&/滿意/.test(data)&&/重視|重要程度/.test(data)){
      const avg=analysis.match(/平均值\s+([1-5](?:\.\d+)?)\s+0(?:\.0+)?\s+([1-5](?:\.\d+)?)\s+0(?:\.0+)?(?:\s|$)/);
      let point, error, strong;
      if(avg && /重視程度\s+滿意程度/.test(analysis)&&/平移/.test(analysis)){
        for(const m of analysis.matchAll(/([^\n\d]{2,34}?)\s+([1-5](?:\.\d+)?)\s+(-?\d(?:\.\d+)?)\s+([1-5](?:\.\d+)?)\s+(-?\d(?:\.\d+)?)\s+(?:I{1,3}|IV|[ⅠⅡⅢⅣ])\s*(?=\n|$)/gm)){
          const label=m[1].trim().split(/\s{2,}/).pop();
          const dx=+m[4]-Number(avg[2]),dy=+m[2]-Number(avg[1]);
          const evidence=m[0].trim().replace(/\s{2,}/g,' ');
          if(!point&&dx<0&&dy<0&&Math.abs(dx-dy)>0.05)point={evidence,note:'若橫軸是滿意、縱軸是重視，「'+label+'」按表內均值應約在 ('+dx.toFixed(2)+', '+dy.toFixed(2)+')。請回原圖核對座標順序，貼上的文字看不到實際點位。'};
          if(!error&&Math.abs(dy-Number(m[3]))>0.015)error={evidence,note:'「'+label+'」重視度 '+m[2]+' − '+avg[1]+' ＝ '+dy.toFixed(2)+'，表中平移值為 '+m[3]+'。請查未四捨五入的均值與試算表公式。'};
          if(dx>0&&dy>0&&(!strong||dx+dy>strong.sum))strong={evidence,label,sum:dx+dy,a:m[2],b:m[4]};
        }
      }
      if(strong) strengths.unshift({point:'可保留具體的產品優勢',evidence:exact(text,strong.evidence),
        why:'「'+strong.label+'」的重視度 '+strong.a+'、滿意度 '+strong.b+' 都高於表內平均。可說明哪些特色值得保留，並註明這些平均來自誰。'});
      if(error)facts.push({title:'IPA 平移值',...error,evidence:exact(text,error.evidence)});
      if(point)facts.push({title:'IPA 座標順序',...point,evidence:exact(text,point.evidence)});
      if(/第三象限|Ⅲ|III\b/.test(analysis)&&/改善|優化|轉型|創新/.test(conc)){
        add(99,13,'釐清論述','第三象限的項目為何優先試做？',q(analysis,/落於第三象限|第三象限，/)||q(analysis,/第三象限/),
          '重要度與滿意度都相對偏低，還要交代優先投入的理由。整體平均也未必反映目標客群。',
          '對照目標群與整體的重視度及滿意度，說明選案依據。若缺分群資料，可先列為探索性小規模測試。',
          '為什麼願意先把資源投入這一項？哪一組回答支持這個決定？',q(conc,/可設計|創新行銷|策略調整/)||q(conc,/轉型|包裝|創新/));
      }
      if(!point)facts.push({title:'IPA 圖表須回原稿核對',evidence:q(data,/IPA/i),note:'抽一列重算兩個平均差，核對橫軸、縱軸、落在軸上的分類規則，以及文字解讀的象限。'});
    }
    if(category==='business'&&/財務可行|成本效益|經濟效益|投資報酬|獲利|增加營收|提升銷售/.test(results)&&
      !/(?:[Nn][Tt]\$|新臺幣|新台幣)|\d[\d,，.]*\s*(?:萬|千)?元|每(?:件|瓶|單位)成本\s*\d|損益兩平.{0,12}\d/.test(results)){
      add(108,12,'補蒐資料','提案能證明實際效益嗎？',q(results,/成本效益|財務可行|獲利|增加營收|提升銷售/),
        (/市場.{0,18}(?:億美元|成長率|規模)/.test(results)?'市場規模的預測無法直接換算成這家企業的新增營收。':'')+'在貼上的分析與結論中，尚未找到足以估算淨效益的成本和銷售明細。',
        '先把尚未實測的部分列為預期效益。要驗證偏好，可同價比較新舊方案。要估獲利，須另查新增銷量、售價、變動成本和固定投入。',
        '如果偏好提高，實際銷量卻沒變，要憑哪一筆資料決定是否繼續投入？',q(conc,/人力工時|材料費/)||q(conc,/預期效益|費用/));
    }
    if(/(?:縮短|減少|節省|改善|降低).{0,6}(?:排隊|等候|等待|結帳)時間/.test(results)&&!/(?:\d+\s*(?:秒|分鐘)|計時|碼表)/.test(method+analysis))
      add(107,9,'補蒐資料','使用意願能證明等待時間變短嗎？',q(results,/(?:縮短|減少|節省|改善|降低).{0,6}(?:排隊|等候|等待|結帳)時間/),
        '問卷可以說明受訪者的意願，尚未找到實際等待時間的紀錄。','若只調查意願，縮小這項結論。若要保留效率主張，請在相同時段記錄兩種做法的等待時間、排隊人數和交易筆數。','若很多人願意採用，實測排隊卻更久，你們會怎麼解釋？');
    if(category==='engineering'&&/省電|節電|用電|耗電|節能/.test(conc)&&!/(?:電表|電度|千瓦時|kwh|瓦時|功率|電流|耗電量.*\d)/i.test(method+analysis))
      add(111,9,'補蒐資料','裝置成功動作，能證明節電幅度嗎？',q(conc,/省電|節電|用電|耗電|節能/),
        '動作或感測的成功率無法直接換算成節電率，還要知道原本與使用裝置後的耗電量。','讓兩組的時段、使用人數與照明條件相近，以電表記錄耗電量。若沒有紀錄，先限於已測的功能表現。','要驗證節電幅度，哪一組的耗電量作為比較基準？');
    if(/各年級|不同年級|across grades?|grade levels?/i.test(scope) && /同年級|同一年級|same grade|single grade/i.test(method))
      add(109,7,'補蒐資料','研究要比較年級，樣本卻來自同一年級',q(method,/同年級|同一年級|same grade|single grade/i,68),
        '同年級的班級差異還不能回答跨年級的研究問題。','若有其他年級資料，列出各組有效人數與相同指標。否則將問題限於實際取樣的範圍。','以現有資料能比較的是班級、年級，還是其他分組？',goal(/年級|grades?/i));
    if(/本校|本班|本組|our (?:school|class)/i.test(method)&&/全臺|全台|全國|所有學生|all students|nationwide/i.test(conc))
      add(97,9,'釐清論述','結論涵蓋的人比調查範圍多',q(conc,/全臺|全台|全國|所有學生|all students|nationwide/i),
        '方法提到校內或班級，結論卻有範圍更大的說法。','核對這句是否在解讀自己的調查，並把主張限於實際招募的對象。','這次沒有接觸到哪些族群？',q(method,/本校|本班|本組|our (?:school|class)/i));
    if(/問卷|survey/i.test(method)&&/證明.{0,15}(?:會|造成|導致|影響)|一定會|必然|proves? that|always causes?/i.test(conc)&&!/對照組|隨機分派|控制組|control group/i.test(method))
      add(100,9,'釐清論述','問卷關聯能支持因果推論嗎？',q(conc,/證明|一定會|必然|proves? that|always causes?/i),
        '問卷反映自述經驗，可能還有第三個因素同時影響兩者。','先說明同時出現的現象、可能的其他解釋和限制。若要判斷因果，補上能排除其他解釋的比較設計。','如果把兩個變項的順序對調，現有資料能排除這種解釋嗎？');
    if(hasPlaceholder){
      add(72,placeholders.test(method)?6:11,'完成初稿','把範本欄位換成實際研究紀錄',q(method,placeholders)||q(conc,placeholders),
        '本版還留有範例文字，不能據此判斷學生已執行哪些研究步驟。','分開列明已完成與計畫中的步驟。未採用的分析方法可移除，未蒐集的結果先保留空白。',
        '請指出哪一個步驟已經做完，並拿出當時的紀錄。');
    }
    const credit=/(?:透過|利用|使用|藉由|以|經由|用|與|和|由).{0,16}(?:生成式\s*)?(?:AI|ChatGPT|Gemini|Claude|人工智慧).{0,7}(?:繪製|繪圖|生成了?|製作|產出|撰寫|設計|改寫|翻譯)|AI[- ]generated (?:figure|image|illustration|text)/i;
    const production=lines([method,analysis,conc].join('\n')).find(s=>credit.test(s)&&!/未曾|沒有|未使用|禁止|不得|從未/.test(s));
    if(production)format.push('請查製作過程。文中提到「'+spaced(q(production,credit))+'」。請看原稿與製作紀錄，分清主題發想及成品生成。若為 AI 生成的投稿內容，須移除或由學生自行完成。');
    if(/^\s*(?:作者|學生姓名)[：:]/m.test(text)&&/指導(?:老師|教師)[：:]/.test(text))
      format.push('貼文包含作者和指導人員欄位。若為投稿檔，請核對是否含封面，並移除能識別作者的資料。');
    if(parts[4].raw&&/^(?:伍|5|五)[、．.]\s*研究結果與建議/.test(parts[4].raw))
      format.push('已辨識第五節。原標題「研究結果與建議」應核對為「伍、研究結論與建議」。章名誤寫與缺少一節的風險不同。');
    if(refs){
      const cited=intro.match(/根據[《「]?([\p{Script=Han}]{2,8}(?:新聞網|日報|月刊|雜誌))/u);
      if(cited&&!refs.includes(cited[1]))format.push('前言提到「'+cited[1]+'」，文末尚未找到同名來源。請核對原始作者、年代與書目是否能對應。');
    }
    return {parts,purpose,questions,findings,strengths,format,facts,stage,count,category,hasPlaceholder};
  }

  // 每一列都提供核對焦點。只在能驗證的地方加上原文，避免用關鍵字判作通過。
  const cues=[
    [/背景|動機|觀察|發現|如今|經驗|然而|困擾|許多|不便|我們|noticed|however|observed/i,'哪個觀察或外部資料說明這個問題值得研究？'],
    [/目的|探討|比較|旨在|想了解|要設計|aims? to|investigate|compare/i,'每項目的能說清對象、情境與想知道的結果嗎？'],
    [/(?:19|20)\d\d|無日期|根據|指出|according/i,'這筆資料支撐哪一個問題、變項或設計決定？'],
    [/相較|比較|相同|差異|綜合|歸納|對照|整理|whereas|compared|in contrast/i,'不同資料的異同與採用理由在哪裡？'],
    [/是指|分為|定義|分析法|SWOT|IPA|defined|refers? to/i,'文獻中的定義和實際測量方式是否一致？'],
    [/研究架構|流程|步驟|首先|依序|再以|調查法|procedure|first|methods?/i,'能依序指出研究問題、資料來源、分析方法嗎？'],
    [/問卷|對象|訪談|實驗|測試|取樣|文本|survey|questionnaire|test|participants?|responses/i,'誰或哪些材料納入研究？另一組能否依此重做？'],
    [/\d+\s*[%％人次份]|交叉分析|統計|訪談|SWOT|測試|found|results/i,'各組分母、條件或分類依據能否核對？'],
    [/顯示|發現|可知|表示|原因|代表|可能|發生|reflect|indicate|suggest/i,'指出支持解讀的原始紀錄，還有其他解釋嗎？'],
    [/(?:圖|表|figure|table)\s*[一二三四五六七八九十\d]+/i,'請查原圖的數值、標題、單位、座標及來源。'],
    [/結論|研究發現|分析結果|根據|顯示|發現|可知|found|results/i,'哪項分析回答了哪一個目的？'],
    [/解決|達到|評估|發現|提升|下降|有效|驗證|實測|found|conclude/i,'結果回答到什麼程度？哪一部分還要蒐集證據？'],
    [/建議|可採|應該|提出|可考慮|suggest|should|recommend/i,'誰能採取這項建議？怎麼確認有效？'],
    [/(?:19|20)\d\d|無日期|n\.d\./i,'逐筆對照作者、日期與內文，另核對素材來源及授權。'],
    [/$^/,'純文字無法核對頁數、頁首或字體，請查最後的投稿檔。']
  ];
  const status=['有依據','待補強','高風險','資料不足'];
  const actions=['修訂題目','查原始紀錄','釐清論述','補蒐資料','完成初稿','核對格式'];
  const hints=['請指出哪一項觀察或紀錄支持這個研究問題。','哪一筆文獻改變了你設計問題的方式？','如果另一組要照著重做，他們最需要哪一項紀錄？','請從一項結果帶我回到原始資料，說明這個數字怎麼來的。','目前哪個結論的證據最弱？補什麼資料才能確認？','請從一處引用帶我找到原始資料，並指出你使用的部分。'];
  function enrich(fb,data,info=inspect(data)){
    const {parts,purpose,findings,strengths,format,facts,stage,count,questions}=info;
    const {text}=data;
    const blank=parts.map((h,i)=>!h.body || ((i===2||i===4)&&placeholders.test(h.body)&&h.body.replace(/(第一段|第二段)/g,'').length<160));
    fb.issues.forEach(i=>{
      const explicit=/(有效樣本數|有效份數大於|百分比待回查|內文引註與文末年份)/.test(i.title);
      const k=groups.findIndex(g=>i.title.includes(g.split('與格式')[0]));
      const item=/年份/.test(i.title)?14:/份數大於|有效樣本/.test(i.title)?7:/百分比/.test(i.title)?9:/標題/.test(i.title)?15:[1,4,7,8,11,14][k]||8;
      if(blank[k]&&i.evidence&&placeholders.test(parts[k].body))return;
      let score=explicit?(/有效/.test(i.title)?106:/年份/.test(i.title)?81:93):i.level==='重要'?56:35;
      if(/標題/.test(i.title)&&count>2)score=43;
      if(/標題/.test(i.title)&&!count)score=83;
      if(i.evidence)score+=2;
      const short=i.title.replace(/^.{1,20}｜/,'');
      const evidence=exact(text,i.evidence);
      const suggested=item===1&&/背景/.test(short)?quote(parts[0].body,/根據|調查顯示|然而|目前|觀察|發現/):'';
      const support=suggested||(evidence?.length>7?evidence:'')||
        quote(parts[group[item-1]].body,cues[item-1][0])||evidence;
      const question=/有效/.test(short)?'請從總回收數開始，按順序列出剔除條件和剩餘人數。哪一步造成了差異？':
        /百分比/.test(short)?'請在結果段找到原始人數，能不能算出結論中的百分比？':hints[group[item-1]];
      findings.push({...i,title:short,evidence:exact(text,support),priority:score,item,action:explicit?'查原始紀錄':item>=14?'核對格式':'釐清論述',question});
    });
    findings.sort((a,b)=>b.priority-a.priority);
    const ranked=[];
    for(const x of findings){
      if(ranked.length===3)break;
      if(!x.evidence&&x.priority<72&&findings.filter(y=>y.evidence).length>=3)continue;
      if(!ranked.some(y=>y.title===x.title||x.evidence&&x.evidence===y.evidence))ranked.push(x);
    }
    const good=[...strengths,...fb.strengths.filter(x=>{
      const k=groups.findIndex(g=>x.point.includes(g.split('與格式')[0]));
      return !blank[k] && exact(text,x.evidence) && x.evidence.length>8;
    })].slice(0,2);
    const checks=cues.map(([re,reason],i)=>{
      const k=group[i], found=findings.find(x=>x.item===i+1);
      const unread=blank[k]&&i!==14;
      const material=lines(parts[k].body).filter(s=>s.length>8&&!placeholders.test(s)&&!/^(?:表|圖)\s*\d+\s*資料來源/.test(s)).join('\n');
      const evidence=(unread&&found?.priority<93)?'':found?.evidence||(!unread&&(i===1&&purpose[0]||quote(material,re)))||'';
      const state=found?.priority>=93?'優先核對':unread?'資料不足':found?'待補強':evidence?'原文線索':'待核對';
      const why=found?found.title.replace(/[。？]$/,'')+'。'+(found.priority>=93?found.fix:reason):
        (unread?'本版未讀到足夠正文。':'')+reason;
      return {item:i+1,state,why,evidence:exact(text,evidence)};
    });
    const sections=fb.sections.map((sec,i)=>{
      const lead=findings.find(x=>group[x.item-1]===i&&x.priority>=72);
      if(lead)return {...sec,status:'先補',why:lead.title,todo:lead.fix};
      if(blank[i]&&parts[i].body&&placeholders.test(parts[i].body))return {...sec,status:'待補',why:'有範本占位文字。',todo:'補上實際做法與結果，再逐條核對。'};
      return sec;
    });
    const first=ranked[0];
    const summary=first?(stage==='問卷初稿'?'先確認問卷能回答研究目的。':'')+first.title+(/[。？!！]$/.test(first.title)?'':'。'):'先核對研究目的、方法與結論能否逐條對應。';
    const next=stage==='問卷初稿'?'下次帶來「研究目的、題號、可用答案、預計比較方式」對照表，以及一次試填後的修訂紀錄。':
      first?.action==='查原始紀錄'?'下次帶來去識別的原始紀錄、篩選過程及修正後的表格，並標出正文中要同步更新的段落。':
      first?.action==='補蒐資料'?'下次交一份比較計畫，列明對象、指標、記錄單位和判定方式。若無法補測，請標出要縮小的主張。':
      first?.action==='核對格式'?'下次請帶最終版 PDF 和引用清單，逐一回查章名、內文引註、頁數及圖表來源。':
      '下次選定一項研究目的，標出對應的方法、分析證據與結論。沒有證據的部分請註明待查。';
    return {...fb,competition:1,sections,stage,count,summary,checks,facts,question:first?.question||hints[4],
      strengths:good,issues:ranked,next,format:[...new Set([...format,...fb.format])],
      direction:questions?'問卷題目':'研究證據'};
  }
  window.competition={inspect,enrich,items,names,group,groups,status,actions,hints,spaced,clip,quote,exact,lines,noLabel,numbered,placeholders};
})();
