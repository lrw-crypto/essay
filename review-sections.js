// 本機初判只找可由文字核對的線索。不估分、不改寫，也不把未命中當成缺漏的證明。
(() => {
  'use strict';

  const heading = /^(?:[壹貳參肆伍陸一二三四五六七八九十IVXＡ-ＺA-Z0-9（）()]+[.．、\s]*)?(?:前言|研究背景|研究動機|研究目的|研究問題|文獻探討|研究架構|研究流程|研究方法|研究分析與結果|研究結論與建議|研究結論|研究建議|結論|建議|參考文獻|introduction|(?:research\s+)?(?:background|motivation|purposes?|questions?|objectives?|methods?)|literature review|analysis and results|conclusions?(?: and suggestions)?|suggestions|references)[:：]?$/i;
  const citation = /[（(][^()（）\n]{0,55}?(?:(?:19|20)\d{2}[a-z]?|無日期|n\.d\.)[^()（）\n]{0,12}[）)]/i;
  const measured = /[0-9０-９]{1,12}(?:[.．][0-9０-９]{1,12})?[ \t]*(?:[%％元人位份次件秒分度筆毫公克倍項組家名]|(?:ms|mm|cm|kg|mV|V|mA|Hz|students?|respondents?|participants?|times?|seconds?|minutes?|hours?|percent)\b)|\b[nN]\s*=\s*\d+/i;
  const interpretation = /顯示|代表|意味|說明了|可見|反映|可能|推測|推論|原因|\b(?:suggests?|indicates?|implies|reflects?|may|might|because|means that)\b/i;
  const compare = /高於|低於|相較|相較於|相差|相同|不同|差異|一致|反之|相反|比.{1,16}[高低多少快慢]|\b(?:whereas|compared|unlike|similarly|contrast|than|difference|consistent with)\b/i;

  // 擷取命中處前後的原文，保持連續、單行，避免把不同句子拼成引文。
  function excerpt(body, pattern) {
    const match = pattern.exec(body);
    if (!match) return '';
    const start = match.index + match[0].search(/\S/);
    const room = Math.min(16, Math.max(0, 40 - match[0].trim().length));
    const left = Math.max(0, start - room);
    let before = body.slice(left, start).split(/[。！？\n]|[.!?] +/).pop();
    if (left && before.length === room) {
      if (/[a-z]/i.test(body[left - 1])) before = before.replace(/^[a-z]+\s*/i, '');
      else before = before.replace(/^[^，、]*[，、]/, '');
    }
    let after = body.slice(start, start + 40 - before.length).split(/[。！？\n]|[.!?] +/)[0];
    if (/[a-z]/i.test(body[start + after.length] || '')) after = after.replace(/\s+[a-z]+$/i, '');
    return (before + after).replace(/^[，,、 ]+|[，,、 ]+$/g, '').trim();
  }

  window.reviewSection = function ({ id, category, text = '', extra = '', topic = '', title = '' }) {
    const english = category === 'english';
    const engineering = category === 'engineering';
    const lines = text.split(/\r?\n/).map(s => s.trim()).filter(s => s && !heading.test(s));
    const body = lines.join('\n');
    const strengths = [], issues = [], format = [];
    const has = re => re.test(body);
    const quote = re => excerpt(body, re);
    function note(pattern, point, why) {
      const evidence = quote(pattern);
      if (evidence && !strengths.some(s => s.evidence === evidence)) strengths.push({ point, evidence, why });
    }
    function issue(title, problem, fix, pattern, level = '重要') {
      issues.push({ level, title, evidence: pattern ? quote(pattern) : '', problem, fix });
    }

    if (!/[\p{L}\d]/u.test(body)) {
      issue('請確認本節正文', '目前讀不到可核對的內容。', '貼上標題下方的文字，保留原有的分段和編號。');
      return { strengths, issues, format, next: '補上正文後再做一次初判。' };
    }

    const survey = /問卷|量表|questionnaires?|survey\b|likert|(?:回收|有效)\s*\d{1,7}\s*份/i;
    const interview = /訪談|受訪|interview/i;
    const experiment = /實驗|前後測|變因|experiment|pre[- ]?test/i;
    const testing = /測試|實測|驗證|準確率|成功率|反應時間|效能|量測|試驗|測量/;
    const product = engineering && (/作品設計/.test(topic) || (!topic && /製作|研製|開發|原型|裝置|作品|感測器|電路|系統設計|Arduino/i.test(body + title)));
    const quantitative = product || has(testing) || has(experiment) || /實驗/.test(topic);
    const support = english ? '在相關敘述旁標出 (Author, Year)，並核對 References。'
      : '在引用處標出作者與年代，並將實際用到的資料列入參考文獻。';

    function intro() {
      const specific = /(?:^|[、：:）) \t])(?:探討|瞭解|了解|研究|比較|分析|提出|驗證|評估|調查|設計|製作|測試|找出)[^。！？\n]{7,}/m;
      const aim = /(?:本研究|我們|本組|本文).{0,16}(?:希望|旨在|欲|想|目的|探討|分析|比較|評估|調查|瞭解|了解|研究|設計|製作)|(?:^|[、：:）)\s])(?:探討|瞭解|了解|研究|比較|分析|提出|驗證|評估|調查|設計|製作|測試|找出).{2,}|\b(?:aims? to|seeks? to|purpose of|to (?:investigate|understand|analy[sz]e|compare|examine|explore|identify|evaluate|determine|find out)|(?:how|what|why|is there|does|do)\b[^?\n]{3,100}\?)/im;
      const vague = /讓大家(?:更)?(?:知道|認識|了解|瞭解)|讓.{1,8}更健康|增進大家|to make .{1,30}(?:better|happier)|this topic is (?:very )?interesting/i;
      const gap = /然而|但是|仍有|尚未|不足|缺乏|困難|不便|忘記|難以|有限|\b(?:however|little is known|few studies|lack of|unclear|remains unknown)\b/i;
      const context = /本校|本班|班上|社區|長輩|高[職中]生|消費者|受試者|使用者|our (?:school|class)|high school students?/i;
      note(has(specific) ? specific : aim, '找到研究意圖', '可把這句拆成要研究的對象、要觀察的項目和能回答問題的資料。');
      note(context, '提到研究對象或情境', '可從這裡界定研究範圍，再核對方法實際涵蓋哪些人。');
      note(citation, '有年代引註的線索', '可從這裡核對背景敘述和原始來源。');
      if (!has(aim)) issue('把研究目的寫成可回答的問題', '還不易辨認想解答的問題。', product ? '先寫要解決的操作困難，再列出測試項目和判定方式。' : '列出要觀察的對象與項目，每一點各配一種能回答它的資料。');
      if (has(vague)) issue('區分預期效益和研究目的', '這句偏向期待或感受，完成研究後如何判斷達成了？', '圈出一個可觀察的行為或變化，說明用什麼紀錄來驗證。', vague);
      if (product && !has(testing)) issue('列出原型要驗證的功能', '製作完成後，還需要證據才能判斷是否改善使用者的困難。', '選一項重要功能，說明測試情境、可量測的指標與達標條件。', /製作|研製|裝置|原型|設計/);
      if (!has(citation)) issue('確認背景的資料來源', '未辨識到常見的作者年代引註。個人觀察與外部資料要分開說明。', '先找一筆能支持背景的調查或研究。' + support, /調查顯示|研究指出|統計|根據|越來越|大家都|很多人|如今|nowadays|more and more|many people|according to/i, '建議');
      if (!has(gap)) issue('說明值得追問的原因', '讀者還需要知道現有做法留下什麼問題。', product ? '說明誰在什麼情境仍遇到困難，再連到作品想改善的地方。' : '對照已有研究與本次觀察，點出一個仍待釐清的差異。', null, '建議');
      if (/^\s*(?:[一二三四五六七八九十]+、)?研究(?:方法|流程)\s*$/m.test(text)) format.push('前言含研究方法或流程的小標，請把詳細步驟移到「參、研究方法」。');
      return '請學生指出每個研究問題將用哪一筆資料回答，並核對研究範圍是否與篇名一致。';
    }

    function literature() {
      const synthesis = /綜合|綜上|歸納|整理上述|據此|由此|in summary|taken together|based on the (?:above|literature)/i;
      const link = /本研究|本組|本文|我們據|(?:this|our|the present) (?:study|research)/i;
      note(citation, '找到年代引註', '可據此核對這段轉述的來源和作者。');
      note(synthesis, '有整理文獻的銜接語', '請核對整理出的觀點能否引出本研究的做法。');
      if (!has(citation)) issue('讓文獻觀點能追溯到出處', '在貼上的內容中未辨識到常見的作者年代格式。', support, /根據|指出|認為|定義|研究發現|according to|defined as|research shows/i);
      if (!has(synthesis) && !has(compare)) issue('整合同一概念的不同觀點', '目前較難看出前人研究之間的關係。', '挑一個核心概念，對照兩筆來源的研究對象與發現，再用自己的話整理異同。', null, '建議');
      if (!has(link)) issue('說明文獻如何影響本研究', '未找到明確連回本研究的語句。', engineering ? '指出哪個原理或使用需求決定了設計規格或測試指標。' : '在段末說明採用哪個概念，如何轉成問卷構面、訪談問題或分析依據。');
      if (category === 'business' && has(/SWOT/i) && !has(/內部|外部|internal|external/i))
        issue('確認 SWOT 的分類依據', '還不易辨認怎麼區分不同來源的因素。', '先分出企業內部資源與外部環境，再核對優勢、劣勢、機會和威脅各自的證據。', /SWOT/i, '建議');
      return '把每節文獻的小標和研究問題並排，請學生說明每一節提供了什麼依據。';
    }

    function method() {
      const process = /接著|首先|步驟|第一階段|→|再以|流程|架構|first,|then\b|procedure|framework|flowchart/i;
      const analysis = /平均|百分比|次數分配|交叉分析|統計|歸納|編碼|主題分析|相關分析|\b(?:mean|average|correlation|percentages?|t-test|coded|compared|thematic analysis)\b/i;
      const sample = /\d{1,12}[ \t]*(?:份|人|位|名|participants?|students?|respondents?|(?:valid )?(?:responses?|questionnaires?))|\bn\s*=\s*\d+/i;
      const isSurvey = has(survey) || /問卷/.test(topic);
      const isInterview = has(interview) || /訪談/.test(topic);
      const isText = /文本|文學|文獻與比較/.test(topic) || has(/文本分析|內容分析|textual analysis|content analysis/i);
      const isTest = quantitative;
      note(process, '有流程或架構的線索', '可請同學依這個順序試著說明研究如何進行。');
      note(sample, '有數量紀錄', '可核對招募、取得及實際納入分析的數量是否一致。');
      note(analysis, '提到資料整理方式', '請核對分析方式是否能回答對應的研究目的。');
      if (isSurvey) {
        // 僅比較明確標成回收與有效的數量，各有一筆時才提示，避免跨組誤判。
        const received = [...body.matchAll(/回收(?:問卷)?[共計約為有：: ]{0,4}(\d{1,7})\s*份/g)];
        const valid = [...body.matchAll(/有效(?:問卷)?[共計約為有：: ]{0,4}(\d{1,7})\s*份/g)];
        if (received.length === 1 && valid.length === 1 && +valid[0][1] > +received[0][1])
          issue('有效份數大於回收份數', '文中列出「' + received[0][0] + '」和「' + valid[0][0] + '」。若是同一批問卷，數量不合。', '請核對發放、回收和剔除紀錄。若分成不同批次，標明每一批的範圍。', /有效(?:問卷)?[共計約為有：: ]{0,4}\d{1,7}\s*份/);
        const missing = [];
        if (!has(/抽樣|普查|隨機|招募|便利取樣|sampling|random|recruited|census/i)) missing.push('如何選取對象');
        if (!has(sample) || !has(/有效|剔除|納入|valid|usable|excluded|included/i)) missing.push('有效份數與篩選條件');
        if (!has(/量表|構面|計分|\d{1,12}[ \t]*題|Likert|scale|items?|questions?\b/i)) missing.push('題目分組與計分方式');
        if (missing.length) issue('補齊問卷的執行紀錄', '問卷說明中還不易辨認' + missing.join('、') + '。', '對照原始問卷、發放與回收紀錄逐項補上。尚未施測就標明規劃。', survey);
      }
      if (isInterview && !has(/訪談大綱|題綱|錄音|逐字稿|訪談紀錄|編碼|transcript|interview guide|recorded/i))
        issue('讓訪談過程可追溯', '還需確認如何取得及整理受訪者的回答。', '交代受訪者身分、問題大綱、記錄方式，以及如何匿名整理訪談內容。', interview);
      if (isText && !has(/選取|選擇|範圍|章節|取樣|編碼|criteria|selected|chapters?|coding/i))
        issue('界定分析材料', '讀者需要知道為何選用這些文本。', '列出選材條件、文本範圍和分類依據，再用一個片段說明如何分類。');
      if (isTest) {
        const repeat = /(?:各|每|重複|進行|測試).{0,12}[一二三四五六七八九十\d]{1,12}[ \t]*(?:次|回)|\d{1,12}[ \t]*(?:trials?|times)|repeated/i;
        note(repeat, '記錄了次數', '可核對各條件下是否有足夠且可比較的紀錄。');
        if (product && !has(testing)) issue('說明如何驗證成品', '還難從文字辨認功能驗證的步驟。', '選一項功能，列出測試條件、量測工具及判定成功的標準。', /製作|原型|作品|設計/);
        else if (!has(repeat) && !has(/組別|控制|對照|前測|後測|control|pre[- ]?test|post[- ]?test/i))
          issue('補足比較與測試條件', '還不易看出各組如何公平比較。', '列出要改變的條件、保持一致的條件及記錄的結果，註明各組測試次數或樣本數。', testing);
      }
      if (!has(analysis) && !isTest && !isText) issue('說明如何從資料得到答案', '還看不出取得資料後如何處理。', isSurvey ? '挑一個研究問題，標出對應題號、要比較的組別和統計方式。' : '選一個研究目的，交代資料來源、挑選條件及整理比較的方法。');
      if (!has(process)) issue('把研究步驟排出順序', '未辨識到明確的流程線索，若流程圖未貼上請對照原稿。', '依執行順序標出每一步使用的材料與產生的紀錄。', null, '建議');
      return '請另一位同學照著這一節說明如何重做，記下還需要追問的細節。';
    }

    function analysis() {
      const figure = /(?:圖|表|figure|table)\s*[〇一二三四五六七八九十0-9０-９]+/i;
      const qualitative = /受訪者|訪談|逐字稿|文本|編碼|主題分析|案例|個案|SWOT|4P|STP|interview|respondent [A-Z]|textual|narrator|novel|character|passage|theme|chapter/i;
      const causes = /一定會|必然|證明.{0,15}(?:會|使|導致)|所有.{1,8}都|\b(?:proves? that|always causes?|all students in Taiwan)\b/i;
      note(measured, '有附帶單位的數據或樣本數', '可回到原始紀錄核對這個數值及其計算基準。');
      note(compare, '有比較的線索', '請確認兩組比較使用相同的範圍、條件與單位。');
      note(interpretation, '嘗試解讀結果', '可請學生指出支撐這個解讀的表格或資料片段。');
      if (has(causes)) issue('核對推論的範圍', '這處用語較強，樣本和研究設計能支持這麼大的推論嗎？', '寫清楚資料適用的對象與條件。若只有相關資料，保留其他可能的解釋。', causes);
      if (!has(measured) && !has(qualitative) && !/文本|訪談|文獻/.test(topic))
        issue('把發現連回原始資料', '還不易找到可核對的數據或資料片段。', quantitative ? '挑一組實測結果，列出條件、數值、單位和試驗次數。' : '量化分析請標出關鍵數值及母數，質性分析請指出資料片段與分類依據。');
      if (!has(interpretation)) issue('解釋這項結果的意義', '未辨識到明確的結果解讀。', '挑一項重要發現，說明它回答哪個問題。把觀察到的現象和推測的原因分開。', has(measured) ? measured : qualitative);
      if (has(/[%％]/) && !has(/\d{1,12}[ \t]*(?:人|位|名|份|次|件|筆|participants?|students?|responses?|trials?)|\bn\s*=\s*\d+/i))
        issue('核對百分比的計算基準', '讀者需要知道百分比以什麼為基準。', '標明分子、分母或比較基期。問卷若可複選，說明以人次還是人數計算。', /\d{1,12}[ \t]*[%％]/, '建議');
      if (engineering && quantitative && !has(/差異|比較|誤差|失敗|異常|原因|標準差|波動|範圍/))
        issue('檢視測試結果的變化', '單看一個結果不易了解表現是否穩定。', '對照不同次或不同條件的紀錄，指出波動範圍和可能原因。', null, '建議');
      if (category === 'business' && has(/SWOT/i) && !has(/(?:SO|WO|ST|WT)\s*策略|交叉分析|策略矩陣/i))
        issue('從 SWOT 推出行動', '請確認四個面向之間的關係是否寫清楚。', '挑一項內部優勢與一項外部機會，指出支持它們的資料，說明兩者能導出什麼策略。', /SWOT/i, '建議');
      if (has(figure) && !has(/來源|自行|自製|繪製|source|authors?['’]/i)) format.push('找到圖表編號。請回原稿確認上方有編號與標題，下方有資料來源或自行製作說明。');
      return '讓學生在每項發現旁標上對應的研究問題和資料位置，逐一核對。';
    }

    function conclusion() {
      const result = /發現|結果|顯示|高於|低於|多數|大多|偏好|提升|降低|增加|減少|差異|相關|\b(?:found|findings?|results?|higher|lower|increased?|decreased?|preferred|more likely)\b/i;
      const advice = /建議|應該|可考慮|可採|宜採|可透過|改良|\b(?:recommend\w*|suggest(?:ed|ions?)?|could|should)\b/i;
      const limit = /限制|僅限|只限|樣本少|樣本數不足|無法推論|受限|未能|\b(?:limited|limitations?|small sample|cannot be generali[sz]ed)\b/i;
      const reflection = /學到.{0,8}(?:合作|很多|許多)|收穫良多|獲益良多|learned (?:a lot|how to work together)/i;
      note(result, '找到陳述發現的語句', '可據此核對分析中哪一筆資料支持這項回答。');
      note(advice, '提出建議或行動方向', '可進一步核對執行對象、做法與支持它的發現。');
      note(limit, '提到研究範圍的限制', '可用來界定哪些推論需要更多證據。');
      if (has(reflection)) issue('分開學習心得和研究發現', '這處文字偏向個人收穫。', '回到研究問題，用分析中已呈現的結果回答，再說明適用範圍。', reflection);
      if (!has(result) && !has(measured)) issue('逐項回答研究問題', '目前不易辨認由分析得到的具體發現。', '依前言的目的逐項列出答案，每項指回一筆已分析的資料。');
      else if ((quantitative || has(survey) || /問卷/.test(topic)) && !has(measured)) issue('指出支持結論的數值', '還不易找到關鍵數值或單位。', '從分析中挑一組最能回答目的的結果，連同測量條件或樣本數一起交代。', result, '建議');
      if (!has(advice)) issue('從發現提出可行的建議', '未辨識到具體的行動建議。', product ? '從測試發現的一項限制出發，說明下一版要改哪裡及如何驗證。' : '挑一項發現，說明誰可以依據它採取什麼行動，以及如何確認效果。');
      if (!has(limit)) issue('交代結論的適用範圍', '還看不出研究結果受哪些條件限制。', '指出樣本、場域、時間或材料的一項限制，說明後續研究可以如何補足。', null, '建議');
      return '請將' + (extra.trim() ? '補充欄的' : '前言中的') + '研究目的和結論逐條並排，檢查有沒有漏答，或引入尚未分析的新資料。';
    }

    function references() {
      const web = /https?:\/\/|www\./i;
      const dated = lines.filter(line => citation.test(line));
      const entries = lines.filter((line, i) => !i || !/^(?:https?:\/\/|www\.)/i.test(line) || web.test(lines[i - 1]));
      if (dated.length) note(citation, '有標示年代的條目', '可依作者與年代回查內文相同的引註。');
      if (entries.length < 3 && dated.length < 3) issue('確認是否至少列出三筆來源', '依換行粗估不到三筆。若多筆連成一行，請先分行再檢查。', '每筆獨立一行，核對內文實際引用的資料。若不足，先補讀與研究問題相關的來源再引用。');
      const undated = lines.find(line => !citation.test(line) && !/^(?:https?:\/\/|www\.)/i.test(line));
      if (undated || !dated.length) {
        issues.push({level:'格式', title:'核對作者與日期', evidence:(undated || lines[0]).slice(0, 40),
          problem:'此行未辨識到常見的括號年代，也可能是同一筆文獻被換行。',
          fix:'對照原始資料補齊作者、日期、篇名與出版資訊。網頁確實沒有日期時標明無日期及擷取日期。'});
      }
      if (lines.every(line => web.test(line))) issue('核對來源類型', '每一行都含網址。線上期刊或電子書也可能有網址，需對照原件確認。', '逐筆辨認類型。若全為一般網頁，請補讀並引用相關書籍、期刊或學位論文。', web, '建議');
      if (extra.trim()) {
        const years = t => new Set(t.match(/(?:19|20)\d{2}[a-z]?/gi) || []);
        const listed = years(dated.join('\n'));
        const missing = [...years(extra)].filter(year => !listed.has(year));
        if (missing.length) issue('核對內文與清單的年代', '補充欄的 ' + missing.slice(0, 5).join('、') + ' 未在含括號年代的條目中找到。', '先辨認這些年份是否為引註，再逐一核對作者、年代與篇名。');
      }
      if (english) format.push('請依第一作者姓氏的字母順序核對英文條目，同作者同年多篇須區別 a、b。');
      return '把內文每一處作者與年代連回清單，再反向檢查每筆文獻在文中是否確實引用。';
    }

    if (id !== 'references' && body.replace(/[\s\p{P}]/gu, '').length < 12)
      issue('請確認本節是否貼完整', '目前只有少量文字，初判可能漏掉原稿中的說明。', '先核對這一節是否完整，再依下方建議補寫。');
    const checks = { intro, literature, method, analysis, conclusion, references };
    const next = checks[id]();
    const wiki = /維基百科|wikipedia\.org/i;
    if (has(wiki)) issue('確認維基百科的用途', '若這裡是在引用條目內容，還要追溯原始來源。', '從條目的註腳找出原始研究，實際閱讀後再依原件引註。', wiki);
    if (english && id !== 'references') {
      const usage = /there are (?:many|some) (?:people|students) (?:think|believe)|according to [^.\n]{2,45} shows|although [^.\n]{2,80}\bbut\b/i;
      if (has(usage)) issue('檢查英文句子的主詞與連接詞', '這裡可能重複使用兩種句型。', '圈出主詞和主要動詞，檢查子句是否有完整結構，並刪去重複的連接詞。', usage, '建議');
      if (has(/[，。；：？！]/)) format.push('找到全形標點，請檢查英文敘述是否需改用半形，中文引文另行核對。');
    }
    if (id !== 'references') {
      const quotes = body.match(/「[^」\n]+」|“[^”\n]+”|"[^"\n]+"/g) || [];
      const count = s => english ? (s.match(/[a-z]+(?:[-’'][a-z]+)*/gi) || []).length : s.replace(/[\p{P}\p{S}\s]/gu, '').length;
      const long = quotes.find(q => count(q) > 50);
      if (long) format.push('有一處引號內約 ' + count(long) + (english ? ' 個英文單字' : ' 字') + '。若為一般直接引用，請核對 50 字限制並註明出處。');
    }
    const priority = { '重要': 0, '建議': 1, '格式': 2 };
    issues.sort((a, b) => priority[a.level] - priority[b.level]);
    return { strengths, issues, format, next };
  };
})();
