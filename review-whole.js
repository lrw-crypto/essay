// 共用的整篇初判。只比對貼上的文字，沒有分數，也不推斷圖片內容。
(() => {
  'use strict';
  const ids = ['intro', 'literature', 'method', 'analysis', 'conclusion', 'references'];
  const zh = ['壹、前言', '貳、文獻探討', '參、研究方法', '肆、研究分析與結果', '伍、研究結論與建議', '陸、參考文獻'];
  const en = ['I. Introduction', 'II. Literature Review', 'III. Research Methods', 'IV. Analysis and Results', 'V. Conclusion and Suggestions', 'VI. References'];
  const names = [
    /^(前言|緒論|導論|研究背景與動機|introduction)$/i,
    /^(文獻探討|文獻回顧|文獻分析|literaturereview|reviewof(?:the)?literature)$/i,
    /^(研究方法(?:[與及](?:流程|步驟|過程))?|研究設計|(?:research)?(?:methods?|methodology))$/i,
    /^(?:研究)?(?:分析[與及和]結果|結果[與及和]分析|結果[與及和]討論|結果|分析|(?:data)?analysis(?:and|&)results|results(?:(?:and|&)(?:analysis|discussion))?|findings)$/i,
    /^(?:研究)?(?:結論(?:[與及和]建議)?|結果[與及和]建議|conclusions?(?:(?:and|&)(?:suggestions|recommendations))?)$/i,
    /^(參考文獻|參考書目|參考資料|references?|bibliography|workscited)$/i
  ];
  const compact = str => str.normalize('NFKC').replace(/\s/g, '');
  // 先找正式標題，再接受簡寫。避免把「參、研究方法」裡的「二、研究方法」當新章節。
  function heading(raw, titles) {
    const key = compact(raw).replace(/^#+|[：:。]$/g, '');
    const match = key.match(/^([壹貳參叁参肆伍陸一二三四五六1-6]|VI|IV|III|II|I|V)[、.:)]?(.*)$/i);
    let i = names.findIndex(re => re.test(key));
    if (i < 0 && match) {
      i = names.findIndex(re => re.test(match[2]));
      if (i < 0) return;
      const n = '一二三四五六123456'.indexOf(match[1]);
      if (n >= 0 && n % 6 !== i) return;
    }
    if (i < 0) return;
    const numbered = match && names[i].test(match[2]);
    const rank = key === compact(titles[i]) ? 3 : numbered ? 2 : 1;
    return { i, rank };
  }

  function readLine(raw, titles) {
    const exact = raw.length <= 72 && heading(raw, titles);
    if (exact) return { ...exact, body: '' };
    // 依分隔符號試切，保留英文標題中的空白，如「I. Introduction: This study ...」。
    const marks = [...raw.slice(0, 72).matchAll(/[：:\t ]+/g)];
    for (const mark of marks.reverse()) {
      const h = heading(raw.slice(0, mark.index), titles);
      if (!h || (h.rank === 1 && !/[：:\t]/.test(mark[0]))) continue;
      return { ...h, body: raw.slice(mark.index + mark[0].length).trim() };
    }
  }

  function scan(text, category) {
    const titles = category === 'english' ? en : zh;
    const found = new Map();
    const lines = text.replace(/([。！？\t ])(?=[壹貳參叁参肆伍陸][、.．])/g, '$1\n').split(/\r\n?|\n|\f/);
    let appendix = lines.length;
    lines.forEach((line, start) => {
      const raw = line.trim();
      if (!raw) return;
      if (/^(?:(?:[柒七7]、)?附錄|(?:調查)?問卷(?:說明|內容|題目|原稿)?)(?:[一二三四五A-Z0-9：:\s、（(]|$)|^(?:appendi(?:x|ces)|questionnaire)\b\s*(?:[A-D0-9]|[:.])?\s*$/i.test(raw)) {
        if (found.has(5)) appendix = Math.min(start, appendix);
        return;
      }
      // Word 複製的標題可能跟正文排在同一行。只在明確的分隔處切開。
      const h = readLine(raw, titles);
      if (!h || start >= appendix) return;
      // 有目錄時，同樣格式的正式章名通常稍後才出現。
      const prev = found.get(h.i);
      if (!prev || h.rank > prev.rank || (h.rank === prev.rank && (h.rank > 1 || prev.start < found.get(h.i-1)?.start)))
        found.set(h.i, { ...h, start });
    });
    const ordered = [...found.values()].sort((a, b) => a.start - b.start);
    ordered.forEach((h, j) => {
      const end = ordered[j + 1]?.start ?? appendix;
      h.raw = lines.slice(h.start, end).join('\n').trim();
      h.body = [h.body, ...lines.slice(h.start + 1, end)].join('\n').trim();
    });
    return {parts:ids.map((_, i) => found.get(i) || { raw: '', body: '' }),
      appendix:lines.slice(appendix).join('\n').trim()};
  }
  window.splitReviewSections = (text, category) => scan(String(text || ''), category).parts.map(h => h.raw);
  window.scanReview = scan;

  function crossChecks([intro, literature, method, analysis, conclusion, refs]) {
    const issues = [];
    const add = (title, evidence, problem, fix) => issues.push({ level: '重要', title, evidence, problem, fix });
    const body = [intro, literature, method, analysis, conclusion].join('\n');
    // 只做年份初篩。年份相同也不能證明作者、篇名和來源相符。
    const dates = body.matchAll(/[（(](?:[^（）()\n]{1,26}?[，,]\s*)?((?:19|20)\d{2})[a-z]?[)）]/gi);
    for (const [cite, year] of dates) {
      if (!refs || /訪談|interview/i.test(cite) || refs.includes(year)) continue;
      add('內文引註與文末年份待核對', cite,
        '在參考文獻中未找到 '+year+' 這個年份。', '找出這處引註的原始來源，比對作者與年份。若確有引用且文末漏列，請補上完整書目。');
      break;
    }
    const totals = s => [...s.matchAll(/(?:有效(?:問卷|樣本)?[數共計有為：:\s]{0,5}(\d{1,7})\s*[份人]|(\d{1,7})\s*份有效問卷|\b(\d{1,7})\s+valid\s+(?:responses|questionnaires))/gi)];
    const a = totals(method), b = totals(analysis);
    const value = m => Number(m[1] || m[2] || m[3]);
    if (a.length === 1 && b.length === 1 && value(a[0]) !== value(b[0]))
      add('方法與分析中的有效樣本數不同', b[0][0],
        '方法段提到「'+a[0][0]+'」，請核對兩節是否使用同一批樣本。', '若排除漏答或只分析特定群組，請寫出篩選條件及各表的計算分母。');
    const pct = s => [...s.matchAll(/\b\d+(?:\.\d+)?[ \t]*[%％]/g)];
    if (analysis) {
      const values = new Set(pct(analysis).map(m => parseFloat(m[0])));
      const missing = pct(conclusion).find(m => !values.has(parseFloat(m[0])));
      if (missing) add('結論中的百分比待回查', missing[0],
        '貼上的分析段沒有找到相同的百分比，可能是圖表未貼上或數字經過四捨五入。', '請學生指出對應的圖表、分子與分母。若是新計算的結果，先在分析段交代算法。');
    }
    return issues;
  }

  window.reviewWhole = ({ text = '', category, title, topic }) => {
    const titles = category === 'english' ? en : zh;
    const {parts} = scan(text, category);
    const bodies = parts.map(h => h.body);
    const count = parts.filter(h => h.raw).length;
    const issues = crossChecks(bodies), strengths = [], format = [];
    const missing = [], empty = [], variants = [];
    const sections = parts.map((h, i) => {
      const id = ids[i], name = titles[i];
      if (!h.raw) {
        missing.push(name);
        return { id, status: '待核對', why: '未辨識出本節標題。', todo: '核對原稿，將「'+name+'」獨立成行。' };
      }
      if (h.rank < 3) variants.push(name);
      if (!/[\p{L}\p{N}]/u.test(h.body)) {
        empty.push(name);
        return { id, status: '先補', why: '辨識到標題，後面沒有讀到正文。', todo: '請確認本節是否已貼完整。' };
      }
      const result = window.reviewSection({ id, category, text: h.body, extra: '', title, topic });
      const good = result.strengths[0];
      const issue = result.issues.find(x => x.level === '重要') || result.issues[0];
      if (good) strengths.push({ ...good, point: name+'｜'+good.point });
      if (issue) issues.push({ ...issue, title: name+'｜'+issue.title });
      for (const note of result.format) format.push(name+'｜'+note);
      return { id, status: issue ? (issue.level === '重要' ? '先補' : '可加強') : '已辨識',
        why: issue?.title || good?.point || '已讀到本節文字，仍需教師確認。', todo: issue?.fix || result.next };
    });
    const addFirst = (title, problem, fix) => issues.unshift({ level: '重要', title, evidence: '', problem, fix });
    if (empty.length) addFirst('段落只有標題', '未讀到「'+empty.join('」「')+'」的正文。', '請核對原稿，補上正文或把圖表的重點資料貼成文字。');
    if (missing.length) addFirst('段落標題待核對', '未辨識到「'+missing.join('」「')+'」。標題若與正文連在一起，可能會漏讀。',
      '請將六個標題各自獨立成行，再做一次整篇健檢。只有一節時，可直接選該節批改。');
    if (variants.length) format.push('以下段落依近似標題辨識。請核對正式寫法「'+variants.join('」「')+'」。');
    const order = parts.filter(h => h.raw).map(h => h.start);
    if (order.some((n, i) => i && n < order[i - 1])) format.push('標題順序與六節順序不同，請核對原稿。');
    if (/^【[^】\n]{1,36}】\s*$/m.test(text)) format.push('檢查【】內是否為引導室的步驟名稱，定稿前移除提示並銜接段落。');
    if (!count) {
      const claim = text.match(/(?:根據|調查發現|研究指出|資料顯示|according to|studies (?:show|suggest))[^。！？\n]{1,26}/i);
      if (claim && !/[（(][^（）()\n]{0,32}(?:19|20)\d{2}[）)]/.test(text))
        issues.push({ level: '建議', title: '核對敘述依據', evidence: claim[0].trim(),
          problem: '這裡提到資料或研究，但未辨識到常見的作者年代引註。', fix: '若是引用別人的調查，請標出原始來源。若是自己的研究，請指明資料來自哪一次調查。' });
      const example = text.match(/[^。！？\n]{0,12}\b\d+(?:\.\d+)?[ \t]*(?:[%％份人]|participants)[^。！？\n]{0,10}/i);
      if (example) issues.push({ level: '建議', title: '核對文中的數字', evidence: example[0].trim(),
        problem: '未能分段，這筆數字的來源和適用範圍需人工核對。', fix: '請學生指出樣本範圍、計算方式或引用來源，再確認結論是否限於該範圍。' });
    }
    issues.sort((a,b) => Number(b.level === '重要') - Number(a.level === '重要'));
    return {
      summary: '辨識到 '+count+'／6 個段落標題。'+(missing.length ? '請先核對分段，避免把兩節當成同一節。' : issues.length ? '請先看「'+issues[0].title+'」。' : '請逐項核對研究目的、證據和結論。'),
      sections, strengths: strengths.slice(0, 4), issues: issues.slice(0, 8), format,
      next: issues[0]?.fix || '逐條標示每個研究目的用哪個方法回答、依據哪個結果，以及對應哪一條結論。'
    };
  };
})();
