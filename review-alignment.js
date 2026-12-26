// 本機逐條對照。只標出共同用詞與可能的問卷問題，語意留給老師確認。
(() => {
  'use strict';

  const label = /^(?:(?:[一二三四五六七八九十壹貳參肆伍陸]+|[A-Z]|[IVX]+|[QＱ]?[0-9０-９]+)[、.．:：)）]|[（(][一二三四五六七八九十A-Z0-9０-９]+[)）]|第\s*\d+\s*題|[-•●])\s*/;
  const heading = /^(?:研究(?:目的|問題|方法|結論)(?:與建議|如下)?|結論與建議|結論|(?:research )?(?:questions?|objectives?|purposes?|methods?)|conclusions?(?: and suggestions?)?)\s*[:：]?$/i;
  function items(text, goals = false) {
    // 保留原來的題號。貼上 Word 清單時，編號有時跟前一點擠在同一行。
    return text.split(goals
      ? /\r?\n|[；;]|(?<=[。！？?])\s*|(?<=\S)\s+(?=(?:[A-Z]|[0-9０-９]+)[.、．)](?!\d))|(?<=[^\n])(?=[（(](?:[一二三四五六七八九十]+|\d{1,2})[)）])/
      : /\r?\n|(?<=[。！？])\s*|(?<=[a-z0-9]{2}[.?!])\s+(?=[A-Z(])/)
      .map(line => line.trim())
      .filter(line => {
        const body = line.replace(label, '').trim();
        return body && !heading.test(body) && /[\p{L}\d]/u.test(body);
      });
  }

  // 先切掉通用研究用語，再比對連續中文字或完整英文字。只作索引，不變動引文。
  const generic = /本研究|研究|本校|學生|高中生|高中職|受訪者|使用者|消費者|使用|探討|比較|了解|瞭解|分析|調查|問卷|設計|方法|結論|結果|資料|進行|不同|是否|影響|現況|關係|差異|提出|建議|如何|透過|因素|[的之對和與及或在於有中為]/g;
  const stop = new Set(('the and for have has are had were was can how why what when where who which does about from their they our this that these those there with more between among students student school high survey questionnaire data investigate examine study research questions compare explore understand analyze different differences effect effects impact relationship results findings participants use using').split(' '));
  function terms(line) {
    const found = new Map();
    for (const word of line.replace(generic, s => ' '.repeat(s.length)).matchAll(/[\p{Script=Han}]{2,}|[A-Za-z]{3,}|\b[A-Z]{2}\b/gu)) {
      const token = word[0];
      if (/^[a-z]/i.test(token)) {
        if (!stop.has(token.toLowerCase())) found.set(token.toLowerCase(), word.index);
      } else {
        for (let start = 0; start < token.length - 1; start++) {
          for (let n = 2; n <= 6 && start + n <= token.length; n++)
            found.set(token.slice(start, start + n), word.index + start);
        }
      }
    }
    return found;
  }

  function excerpt(line, at = 0) {
    if (line.length <= 40) return line;
    // 避免從百分比、數字或英文單字的中間開始摘錄。
    let start = Math.max(0, Math.min(at - 12, line.length - 40));
    const word = /[a-z0-9.%％]/i;
    while (start > 0 && start < at && word.test(line[start - 1]) && word.test(line[start])) start++;
    let end = Math.min(line.length, start + 40);
    while (end < line.length && end > at && word.test(line[end - 1]) && word.test(line[end])) end--;
    return line.slice(start, end > at ? end : start + 40).trim();
  }
  function locate(target, candidates) {
    let best = { text: '', word: '', score: 0 };
    for (const { line, tokens } of candidates) {
      const hits = [];
      const [small, large] = target.size < tokens.size ? [target, tokens] : [tokens, target];
      for (const word of small.keys()) if (large.has(word)) hits.push(word);
      if (!hits.length) continue;
      const word = hits.reduce((a, b) => a.length >= b.length ? a : b);
      const score = hits.length + Math.min(word.length, 6);
      if (score > best.score) {
        const at = tokens.get(word);
        best = { score, word: line.slice(at, at + word.length), text: excerpt(line, at) };
      }
    }
    return best;
  }

  function checkFor(goal, category, survey, questions) {
    if (survey && /年級|\bgrades?\b/i.test(goal) && !/年級|高[一二三]|\bgrades?\b|\byear\b/i.test(questions))
      return '未見年級題。若要比較年級，先確認有可分組的資料。';
    if (survey && /性別|\bgender\b/i.test(goal) && !/性別|男女|\bgender\b|\bsex\b/i.test(questions))
      return '未見性別題。先確認是否真的需要分組，再考慮匿名、可略答的題目。';
    if (/比較|差異|\bcompar\w*|\bdiffer\w*/i.test(goal))
      return survey ? '能分出要比較的各組嗎？各組要回答相同題目，量表刻度也要一致。' : '對照兩組的範圍與衡量方式，再看結論有沒有指出差異的方向及依據。';
    if (category === 'engineering' && /速度|準確|誤差|成功率|效率|效能|時間|距離|溫度|accuracy|speed|time/i.test(goal))
      return survey ? '問卷能記錄使用感受。要驗證效能，還要另列實測條件與紀錄。' : '核對測試條件、重複次數與單位，確認結論可追溯到實測值。';
    if (/原因|動機|為什麼|reasons?|motivation|\bwhy\b/i.test(goal))
      return survey ? '題目能問出理由嗎？若只問頻率，請增加原因選項或開放回答。' : '請指出支持這個理由的訪談紀錄、題項或文獻，避免只列次數就推論動機。';
    if (/頻率|次數|frequency|how often/i.test(goal))
      return survey ? '核對題幹有無指定期間，並確認次數選項互斥。' : '確認方法與結論的統計期間相同，分清總次數和每人平均次數。';
    if (/影響|關係|相關|influence|impact|relationship|correlat/i.test(goal))
      return '確認兩個變項各自怎麼測量，再核對是否有足夠證據解釋因果關係。';
    if (/建議|改善|suggest|recommend/i.test(goal))
      return '指出哪一項發現能支持建議。若能從其他結果推導，無須另設題目。';
    if (survey) return '試填一次，具體說明哪個選項或哪種回答能回應這項研究目的。';
    if (category === 'english') return '對照研究問題與結論的英文關鍵詞，核對兩者是否指向相同的對象與範圍。';
    return '請學生指出這項目的用到的資料，再標出結論裡根據這些資料得到的發現。';
  }

  function inspectSurvey(lines, info, issues, format) {
    function flag(pattern, title, problem, fix, level = '重要', keywordOnly = false) {
      const line = lines.find(item => pattern.test(item));
      if (line) issues.push({ level, title, evidence: keywordOnly ? line.match(pattern)[0] : excerpt(line, line.search(pattern)), problem, fix });
    }
    flag(/姓名|學號|座號|電話號碼|電子信箱|\b(?:full name|student id|phone number|e-?mail address)\b/i,
      '核對是否需要個人資料', '若能連回個人，可能讓填答者不敢據實回答。', '刪除分析不需要的識別欄位。若需聯繫，請將聯絡資料和答案分開保存。', '重要', true);
    flag(/(?:和|與|以及|而且|並且|又).{1,16}(?:滿意|同意|認同|喜歡|嗎|？)|(?:滿意|同意|認同|喜歡|覺得).{1,16}(?:和|與|以及|而且|並且|又).{1,16}|(?:satisf\w*|agree|think|like|rate)\b[^?]{0,45}\band\b/i,
      '可能一題問了兩件事', '如果對前半題和後半題的看法不同，受訪者可能無法選出單一答案。', '請同學試著對兩件事分別評分。若答案能不同，就拆成兩題。');
    flag(/難道|是不是應該|當然|大家都|一定會|你不覺得|顯然|don['’]t you (?:agree|think)|obviously|everyone knows/i,
      '題幹可能暗示答案', '帶有預設立場的字詞可能影響作答。', '拿掉暗示多數人看法的用詞，檢查正反兩邊能否同樣自然地作答。');
    flag(/(?:以下|以內|[-–—~～至到])\s*(\d+)\s*(?:元|歲|次|人|分鐘|小時)?\s*[、，,□☐\s]+\1\s*(?:[-–—~～至到]|以上)|(\d+)\s*(?:元|歲|次)?以下\s*[、，,□☐\s]+\2\s*[-–—~～至到]/,
      '選項邊界可能重疊', '相鄰區間出現相同端點，剛好在這個數值的受訪者可能有兩個答案。', '把端點只留給其中一個選項，再檢查所有可能的答案是否都有位置。');
    flag(/常常|經常|偶爾|很少|often|sometimes|rarely/i,
      '確認頻率的定義', '每個人對頻率詞的理解可能不同。', '若要統計實際次數，請指定回想期間，再給互不重疊的次數範圍。', '建議');
    const missing = [];
    if (!/對象|受訪|參與|學生|participants?|respondents?|students?/i.test(info)) missing.push('調查對象');
    if (!/抽樣|取樣|普查|隨機|便利|招募|sampl|recruit|random/i.test(info)) missing.push('選取方式');
    if (!/參考|改編|改寫|自編|編製|adapted|developed|based on|(?:19|20)\d{2}[）)]/i.test(info)) missing.push('題目來源');
    if (missing.length) format.push('請在問卷說明或研究方法中核對' + missing.join('、') + '。');
  }

  window.reviewAlignment = function ({ category, goal, meth, conc = '', survey = false }) {
    const goals = items(goal, true);
    const lines = items(meth);
    const index = line => ({ line, tokens: terms(line) });
    const methods = lines.filter(line => !survey || !/^(?:構面|第.+部分|part\s+\d|section\s+\w|□|☐)/i.test(line)).map(index);
    const results = survey ? [] : items(conc.split(/^\s*(?:[一二三四五]+、|\([IVX]+\))?\s*(?:研究建議|建議|suggestions?|recommendations?)\s*[:：]?\s*$/im)[0]).map(index);
    const issues = [], strengths = [], format = [];
    const rows = goals.slice(0, 30).map(g => {
      const target = terms(g), m = locate(target, methods), c = locate(target, results);
      const check = checkFor(g, category, survey, meth);
      const shared = [...new Set([m.word, c.word].filter(Boolean))];
      return {
        goal: g, method: m.text, methodOk: m.word ? '有共同詞' : '待核對',
        conclusion: survey ? check : c.text,
        conclusionOk: survey ? (check.startsWith('未見') ? '需補查' : '待核對') : c.word ? '有共同詞' : '待核對',
        note: (shared.length ? '可先核對「' + shared.join('」、「') + '」。' : '若用了不同說法，請先標明同義詞或對應編號。') + (survey ? '' : check)
      };
    });
    const missing = rows.filter(r => !r.method || (!survey && !r.conclusion));
    const labelA = survey ? '題目' : '方法';
    if (!rows.length) issues.push({ level: '重要', title: '請先列出研究目的', evidence: '', problem: '未辨識出可比對的目的。', fix: '每行貼一項具體目的，保留原本的編號。' });
    if (goals.length > rows.length) format.push('這次只呈現前 30 點。請確認每行是一項研究目的，再分批檢查。');
    if (missing.length) {
      const r = missing[0];
      const where = [!r.method && labelA, !survey && !r.conclusion && '結論'].filter(Boolean).join('、');
      issues.push({ level: '重要', title: '先核對' + where + '能否回應這項研究目的', evidence: excerpt(r.goal),
        problem: '在' + where + '中未找到與這項研究目的相同的關鍵詞，可能只是用詞不同。',
        fix: survey ? '請學生標出題號與預計整理的資料。若現有題目無法回答，再補題或縮小目的。'
          : '請學生在同一列標上方法段落和結論編號。若找不到證據，請補資料或縮小目的。' });
    }
    const linked = rows.find(r => r.method && (survey || r.conclusion));
    if (linked) strengths.push({ point: '可沿著原文用詞查找', evidence: excerpt(linked.goal),
      why: '這項目的在' + (survey ? '問卷' : '方法與結論') + '中可找到共同用詞，方便回查資料。' });
    if (survey) inspectSurvey(lines, conc, issues, format);
    else if (/本校|本班|本組|our (?:school|class)/i.test(meth) && /全臺|全台|全國|所有學生|all students|nationwide/i.test(conc)) {
      issues.push({ level: '重要', title: '核對結論的推論範圍', evidence: excerpt(conc, conc.search(/全臺|全台|全國|所有學生|all students|nationwide/i)),
        problem: '方法提到校內或班級，結論出現較大的範圍。', fix: '確認這句是否在描述自己的樣本。若是，請把結論限於資料涵蓋的對象。' });
    }
    const summary = '辨識到 ' + rows.length + ' 項研究目的，' + rows.filter(r => r.method).length + ' 項與' + labelA + '有共同詞'
      + (survey ? '' : '，' + rows.filter(r => r.conclusion).length + ' 項與結論有共同詞') + '。仍需逐項確認內容能否回答目的。';
    const next = survey ? '請一位同學試填，說明每題怎麼理解，再依目的檢查答案能做哪種分析。'
      : '請學生為每個目的標出資料來源、分析結果和結論編號，再核對對象與範圍。';
    return { summary, rows, issues, strengths, format, next };
  };
})();
