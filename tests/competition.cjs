// node --test tests/competition.cjs
// 虛構小稿；不包含學生資料或網路請求。
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
['sections','whole','evidence','judge','coach'].forEach(name=>require('../review-'+name+'.js'));
const headings=['壹、前言','貳、文獻探討','參、研究方法','肆、研究分析與結果','伍、研究結論與建議','陸、參考文獻'];
function paper(fields,appendix=''){
  const text=headings.map((h,i)=>h+'\n'+(fields[i]||'')).join('\n\n')+'\n'+appendix;
  const data={category:'business',text};
  const info=competition.inspect(data);
  const fb=competition.enrich(reviewWhole(data),data,info);
  assert.equal(fb.checks.length,15);
  assert.ok(fb.issues.length<=3);
  for (const row of [...fb.issues,...fb.checks,...fb.facts,...fb.strengths]){
    if(row.evidence)assert.ok(text.includes(row.evidence));
    if(row.also)assert.ok(text.includes(row.also));
  }
  return {text,info,fb,data};
}
test('研究目標、附錄問卷和空白範本分開',()=>{
 const {info,fb}=paper(['一、研究目的\n（一）了解高中生不同年齡層的就寢時間\n（二）調查社團活動參與動機','','第一段第一段第一段','','（1） AAA','書目甲'],
 '問卷說明：\n1. 您的年齡？\n2. 每週參加活動幾天？\n□ 每天 □ 1-2 天 □ 3-5 天 □ 從不');
 assert.equal(info.purpose.length,2);
 assert.equal(info.parts[5].body,'書目甲');
 assert.equal(fb.stage,'問卷初稿');
 assert.match(fb.issues[0].title,/作息/);
 assert(fb.issues.some(x=>x.title.includes('6 天')));
 assert(!fb.strengths.some(x=>/第一段|AAA/.test(x.evidence)));
 assert(!fb.scores);
});
test('修正題目後不再顯示過時提醒',()=>{
 const {fb}=paper(['研究目的\n了解就寢時間與運動習慣'],'附錄\n問卷說明：\n1. 您平日的就寢時間？\n2. 您每週運動幾天？\n□ 0 天 □ 1-3 天 □ 4–6 天 □ 每天');
 assert(!fb.issues.some(x=>/作息|6 天/.test(x.title)));
});
test('優先辨識編號第五節，避免讀入流程圖的短標',()=>{
 const {text}=paper(['動機','概念','結論與建議\n圖 1','有效問卷 80 份。','追問與反思','來源甲']);
 const sections=splitReviewSections(text.replace('伍、研究結論與建議','伍、研究結果與建議'),'business');
 assert.match(sections[4],/^伍、研究結果與建議/);
 assert.match(sections[3],/有效問卷/);
});
test('表格、句中人數及有效母數重算，不能拆開一個百分數',()=>{
 const {fb}=paper(['本研究探討校園餐飲。','','本次有效問卷 80 份。','北區 34 48%\n店舖 13%\n其中 16 人參加，佔 24%。\n使用過 62 78%\n未使用過 18 23%\n使用滿意度的調查。']);
 assert.match(fb.issues[0].title,/滿意度/);
 const fact=fb.facts.find(x=>x.title.includes('比例'));
 assert.match(fact.note,/42.5%/);
 assert.match(fact.note,/20.0%/);
 assert.doesNotMatch(fact.note,/店舖/);
});
test('多個不同有效數與明確跳題不套用同一個分母',()=>{
 const {fb}=paper(['研究目的\n調查服務滿意度','','有效問卷 80 份。','有效問卷 60 份。\n北區 34 50%\n使用過 62\n未使用過 18\n未使用過請跳題，僅由使用者填答滿意度。']);
 assert(!fb.facts.some(x=>x.title.includes('比例')));
 assert(!fb.issues.some(x=>x.title.includes('滿意度')));
});
test('IPA 重算時區別稿面數字與未讀取的原圖',()=>{
 const {fb}=paper(['研究目的\n調查服務滿意度','','','IPA\n重視程度 滿意程度\n平移 平移\n環境清潔 4.10 0.35 4.20 0.20 I\n交通 3.20 -0.60 3.70 -0.30 III\n平均值 3.80 0 4 0']);
 assert(fb.facts.some(x=>x.note.includes('0.30')&&x.note.includes('0.35')));
 assert(fb.facts.some(x=>x.note.includes('(-0.30, -0.60)')&&x.note.includes('回原圖')));
});
test('本機初判不會標成 Gemini。匯出保留兩種來源',()=>{
 const {fb}=paper(['本研究比較午餐選擇。']);
 assert(!competition.plain(fb).includes('Gemini'));
 assert(!competition.plain(fb,true).includes('15 項檢核'));
 assert(competition.plain(fb).includes('15 項檢核'));
 const rows=[{id:'P1',quote:'本研究比較午餐選擇。'}];
 const reply={source:'P1',point:'檢查樣本',reason:'受訪者選擇',action:'拿出紀錄',question:'哪些人呢？',
   quote:'稿件沒有的句子',provider:'Agent',scores:[{score:1}]};
 assert.throws(()=>nanoJudge.verified(JSON.stringify({...reply,source:'P9'}),rows),/format/);
 const best=nanoJudge.verified(JSON.stringify(reply),rows);
 assert.equal(best.quote,rows[0].quote);
 assert(!best.draft.scores&&!best.draft.provider);
 fb.nano={...best.draft,quote:best.quote,parts:1};
 for (const result of [competition.plain(fb),competition.plain(fb,true),competition.pdf(fb)]) {
   assert.match(result,/Gemini 判讀 · Gemini Nano/);
   assert.match(result,/本機初判/);
   assert.match(result,/本研究比較午餐選擇/);
   assert.doesNotMatch(result,/稿件沒有的句子/);
 }
});
test('段號唯一且引文來自連續原稿，包含最後一字',()=>{
 const text='一、研究目的\n比較不同群體。'.repeat(31)+'END';
 const items=nanoJudge.sources({s:{},c:{},data:{text}});
 assert(items.length>1);
 assert(items.every(({id,quote},i)=>id==='P'+(i+1)&&text.includes(quote)));
 assert(items.at(-1).quote.endsWith('END'));
 assert.equal(items.map(i=>i.quote).join('').replace(/\s/g,''),text.replace(/\s/g,''));
 const multi=nanoJudge.sources({s:{multi:true,survey:true},c:{goal:'問題',meth:'問卷',conc:'抽樣'}});
 assert.deepEqual(multi.map(i=>i.kind),['goal','survey','notes']);
});
test('長篇分批涵蓋所有原稿，整合時保留引用段號，英文評語用本機翻譯',async()=>{
 const text=('問卷未提供其他選項。'.repeat(100))+'此段是結論。';
 const data={text,category:'business'};
 const options={s:{id:'whole'},c:{},data};
 const reads=[],prompts=[],destroyed=[];
 const base={contextWindow:4000,contextUsage:0,
    async measureContextUsage(msg){return JSON.parse(msg.split('\n').pop()).passages.length>3?5000:1700},
    async clone(){return {
       async prompt(msg,settings){
         const rows=JSON.parse(msg.split('\n').pop()).passages;
         if(!rows[0].draft)reads.push(...rows.map(r=>r.id));
         prompts.push(rows.length);
         assert.deepEqual(settings.responseConstraint.properties.source.enum,rows.map(r=>r.id));
         return JSON.stringify({source:rows.at(-1).id,point:'Check options',reason:'Coverage is unclear',action:'Test the survey',question:'Can everyone answer?'});
       },
       destroy(){destroyed.push(true)}
    }}
 };
 const result=await nanoJudge.judge(options,{base,signal:new AbortController().signal,
   translate:async t=>'The survey omitted an option.',translateBack:async t=>'模擬翻譯 '+t,progress:()=>{}});
 assert.deepEqual(reads,nanoJudge.sources(options).map(r=>r.id));
 assert.equal(prompts.length,destroyed.length);
 assert(result.parts>1);
 assert(result.quote.endsWith('此段是結論。'));
 assert.match(result.action,/模擬翻譯/);
});
