// 老師主動選擇 Gemini Nano 或文字初判。Claude 指令由各頁原有的複製流程處理。
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const ready = [window.reviewSection, window.reviewWhole, window.splitReviewSections, window.reviewAlignment]
    .every(fn => typeof fn === 'function');

  // 虛構短稿故意保留可核對的問題，供老師不使用學生資料即可試用。
  const examples = {
    business: `【虛構練習稿】校園商店的行動支付
壹、前言
我們在午休時觀察到校園商店排隊的人很多。本研究想了解本校學生使用行動支付的意願，並比較不同年級的使用情形。
貳、文獻探討
有人認為付款速度會影響使用意願，但資料來源和衡量方式尚待整理。
參、研究方法
我們以網路問卷調查本校兩個班級，共收回 100 份，有效問卷 90 份。問卷詢問年級、付款習慣和使用意願。我們透過班級群組發出問卷連結，填答時間為五天。每位同學可自行決定是否參加調查。
肆、研究分析與結果
表一　行動支付意願
有效問卷 100 份，其中 60 人願意使用，佔 60%。我們認為行動支付能縮短排隊時間。
伍、研究結論與建議
本研究發現有 75% 的學生願意使用行動支付。建議校園商店增設收款設備。
陸、參考文獻
（尚待整理）`,
    engineering: `【虛構練習稿】教室自動照明裝置
壹、前言
我們發現離開教室時常有人忘記關燈。本研究要設計一套自動照明裝置，比較不同距離的感測成功率，並估算能省下多少電。
貳、文獻探討
感測器可以偵測人體移動，我們選擇紅外線感測器搭配控制板。
參、研究方法
我們將感測器接到控制板與 LED 燈，在距離 1 公尺和 3 公尺處各做 10 次測試，記錄燈是否亮起。由同一位同學從教室前方走進感測範圍。每輪開始前都先關燈，並把控制板重設為相同的待機狀態。
肆、研究分析與結果
表一　點燈測試
1 公尺處有 10 次成功，成功率 100%。3 公尺處有 7 次成功，成功率 70%。
伍、研究結論與建議
我們發現感測距離會影響點燈成功率。使用裝置可以節省 35% 的用電，建議各班安裝。
陸、參考文獻
（待補感測器規格書與相關研究）`,
    english: `[Fictional practice draft] Reading Habits in Our School
I. Introduction
We observed that many students read on their phones. This study aims to compare reading time across grade levels and identify preferred reading formats.
II. Literature Review
Convenience may influence students' choice of reading materials. We still need to check the source of this claim.
III. Research Methods
We sent a questionnaire to two classes in the same grade. We collected 80 valid responses. We asked about reading time and format preferences.
IV. Analysis and Results
Among 100 valid responses, 62% preferred digital texts. Respondents read for an average of 20 minutes per day.
V. Conclusion and Suggestions
We found that 72% preferred digital texts. We suggest adding more digital books to the library.
VI. References
To be completed.`
  };

  function empty(s) {
    const guidance = 'Gemini Nano 在電腦上生成評語。使用 Claude 時，請將指令貼到 Claude，再貼回結果。兩種方式都請先移除學生個資。';
    const [title, checks] = s.whole
      ? ['這篇論文，先指導哪裡？', [
          ['優先修改', '對照原文挑出至多三項，分清哪些能直接修、哪些要再查資料。'],
          ['課堂追問', '給老師一個能讓學生說清楚研究證據的問題。'],
          ['競賽檢核', '依六大向度逐項檢查，列出數據、推論與投稿風險。']]]
      : s.multi
      ? [s.survey ? '逐項對照研究目的和問卷' : '逐項對照目的、方法與結論', [
          ['目的對照', '逐一檢視研究目的與相關段落是否相符。'],
          ['教師核對', s.survey ? '檢查題意是否清楚、題目能否回答研究問題。' : '確認所列方法與結論是否真的回應每項目的。']]]
      : ['貼上這一節，查看判讀與建議', [
          ['原文依據', '標出文中可以保留的具體內容。'],
          ['修改建議', '說明哪些資料需要確認，以及學生可以怎麼補。']]];
    return '<span class="tag">判讀與建議</span><h3 class="empty-title">' + title + '</h3>' +
      '<dl class="checks">' + checks.map(([heading, body]) =>
        '<div><dt>' + heading + '</dt><dd>' + body + '</dd></div>').join('') +
      '</dl><p class="review-note">' + guidance + '</p>';
  }

  function review(s, c, category, st) {
    const data = {category, id:s.id, title:st.title, topic:st.topic, text:c.txt, extra:c.ex};
    let result;
    if (s.multi) {
      result = window.reviewAlignment({category, goal:c.goal, meth:c.meth, conc:c.conc, survey:!!s.survey});
    } else if (s.whole) {
      result = window.reviewWhole(data);
    } else {
      result = window.reviewSection(data);
      const first = result.issues[0];
      if (!result.summary) {
        result.summary = first ? '建議先看「' + first.title + '」' :
          '請核對這一節的原始資料與論述是否相符。';
      }
    }
    // 與原有回饋、列印、複製共用資料格式。local 標記與 Claude 回覆分開。
    return {...result, mode:'hint', local:true};
  }

  function reveal() {
    const out = byId('out');
    out.focus({preventScroll:true});
    out.scrollIntoView({block:'start'});
  }

  function bind({category, current, save, load, status, begin, finish, copyText}) {
    const button = byId('go');
    if (!ready) {
      button.hidden = true;
      byId('advanced').open = true;
      byId('ready').textContent = '未載入本機初判，請重新整理或開啟完整網站';
      return;
    }
    const ai = window.teacherAI;
    const coach=window.competition;
    coach?.bind({current,copyText});
    for(const id of ['txt','ex','ttl','tpc'])byId(id).addEventListener('input',()=>{
      if (current().s.whole || id==='ttl'||id==='tpc') coach?.stopMatch();
    });
    ai?.setup();
    byId('tryExample').addEventListener('click', () => {
      const field = byId('txt');
      if (!current().s.whole || field.value.trim() || button.disabled) return;
      field.value = examples[category];
      field.dispatchEvent(new Event('input', {bubbles:true}));
      status('已載入虛構範例，請選擇判讀方式。');
      (ai?.ready()?byId('nanoGo'):button).focus();
    });
    byId('nanoGo').addEventListener('click',()=>run(true));
    button.addEventListener('click',()=>run(false));
    async function run(useAI) {
      if(button.disabled||(useAI&&!ai?.ready()))return;
      const {s,c,st} = current();
      const fields = s.multi ? [
        ['mGoal', '研究目的', 'goal'], ['mMeth', s.survey ? '問卷題目' : '研究方法', 'meth'],
        ['mConc', '研究結論', 'conc']
      ] : [['txt', s.whole ? '小論文全文' : s.name, 'txt'], ['ex', '', 'ex']];
      for (const [id, label, key] of fields) {
        const field = byId(id);
        c[key] = field.value;
        if (!label || (s.survey && id === 'mConc')) continue;
        if (!field.value.trim()) {
          status('請先貼上' + label + '。', true);
          field.focus();
          return;
        }
      }
      const data={category,text:c.txt,title:st.title,topic:st.topic,extra:c.ex};
      const controller=new AbortController();
      let message='',failed=false,info,feedback;
      try{
        if(useAI)begin(controller);
        if(s.whole&&coach){
          coach.stopMatch();
          info=coach.inspect(data);
          feedback=coach.enrich(review(s,c,category,st),data,info);
        }else feedback=review(s,c,category,st);
        if(useAI){
          const progress=msg=>{
            if(current().s.id!==s.id)return;
            const p=byId('prog');
            if(p)p.textContent=msg;
            status(msg);
          };
          try{
            feedback.nano=await ai.request({s,c,data,info,progress,signal:controller.signal});
          }catch(error){
            if(error.name==='AbortError')controller.abort();
            if(!controller.signal.aborted)feedback.notice=ai.describe(error)+' 以下只顯示本機初判。';
          }
          if(controller.signal.aborted){
            message='已停止判讀。';
            return;
          }
        }
        delete c.pending;
        c.fb=feedback;
        save();
        message=feedback.nano?'Gemini 判讀完成。請核對原文與翻譯。':feedback.notice||'本機初判完成。';
        failed=!!feedback.notice;
      }catch{
        message='判讀未完成。請再試一次，或使用「Claude 複製指令」。';
        failed=true;
      }finally{
        if(useAI)finish();
        else load();
        if(current().s.id===s.id){
          status(message,failed);
          if(!controller.signal.aborted&&feedback&&c.fb===feedback){
            if(s.whole)byId('txt').scrollTop=0;
            reveal();
          }
        }
      }
      if(feedback?.competition && !feedback.nano && info){
        coach.match(info,data,feedback,()=>{
          if(c.fb!==feedback || st.secs[s.id]!==c)return;
          save();
          if(current().s.id===s.id)coach.semanticUpdate(feedback,c.txt);
        }).catch(()=>{});
      }
    }
  }
  window.localReview = {bind, ready, empty, reveal};
})();
