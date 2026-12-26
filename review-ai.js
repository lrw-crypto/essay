// 只使用 Chrome 裝置端的 Prompt / Translator API。此檔不發出網路請求。
(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const modelOptions={
    expectedInputs:[{type:'text',languages:['en']}],
    expectedOutputs:[{type:'text',languages:['en']}]
  };
  const toEnglish={sourceLanguage:'zh-Hant',targetLanguage:'en'};
  const toChinese={sourceLanguage:'en',targetLanguage:'zh-Hant'};
  const availableStates=['available','downloadable','downloading'];
  // 翻譯器不保存對話。成功載入後供同一分頁重用，每篇另建獨立的判讀工作階段。
  const languages=new Map();
  window.addEventListener('pagehide',()=>{
    for(const translator of languages.values())translator.destroy();
    languages.clear();
  });
  const state={ok:false,waiting:true,busy:false,detail:''};
  const prefersClaude=new URLSearchParams(location.search).get('via')==='claude';
  function draw(){
    const btn=el('nanoGo');
    btn.disabled=state.busy||!state.ok;
    const primary=state.ok&&!prefersClaude;
    el('claudeGo').classList.toggle('go',!primary);
    btn.classList.toggle('go',primary);
    el('ready').textContent=state.waiting?'正在檢查這台裝置…':state.ok?'Gemini Nano 可用':'Gemini Nano 暫不可用';
    el('localInfo').textContent=state.detail;
    el('localInfo').hidden=!state.detail;
    el('go').classList.toggle('fallback',!state.ok);
    el('nanoGo').title=state.detail;
    el('engineGuide').textContent=prefersClaude?'貼好後按「Claude 複製指令」，再到 Claude 貼上。':
      '貼上稿件後，選擇 Gemini 判讀或複製到 Claude。';
  }
  function isChrome(){
    // 其他瀏覽器也可能有同名 API，不能據此把結果標成 Gemini。
    const brands=navigator.userAgentData?.brands;
    if(brands?.length)return brands.some(b=>b.brand==='Google Chrome');
    return /\bChrome\/\d+/.test(navigator.userAgent)&&!/(Edg|OPR|Chromium|Vivaldi|SamsungBrowser)\//.test(navigator.userAgent)&&!navigator.brave;
  }
  async function check(){
    let detail='Gemini 判讀需要支援內建 AI 的電腦版 Google Chrome。可改用 Claude 或一鍵本機初判。';
    let ok=false;
    try{
      const lm=window.LanguageModel,tr=window.Translator;
      if(isChrome()&&window.isSecureContext&&lm?.availability&&tr?.availability&&window.nanoJudge){
        const [model,input,output]=await Promise.all([lm.availability(modelOptions),tr.availability(toEnglish),tr.availability(toChinese)]);
        ok=[model,input,output].every(x=>availableStates.includes(x));
        if(ok)detail='Gemini Nano 免費在這台電腦判讀，中文稿由 Chrome 在本機翻譯。'+
          ([model,input,output].some(x=>x!=='available')?'首次使用可能需下載模型和語言包，並依 Chrome 提示確認。':'請對照原文確認翻譯和判斷。');
        else detail=(!availableStates.includes(model)?'Chrome 目前無法使用 Gemini Nano。':'Chrome 目前無法使用繁中翻譯。')+'可改用 Claude 或一鍵本機初判。';
      }
    }catch{detail='無法確認這台電腦的 Gemini Nano 支援狀態，可改用 Claude 或一鍵本機初判。';}
    Object.assign(state,{ok,detail,waiting:false});
    draw();
  }
  function setup(){
    draw();
    check();
    window.addEventListener('pageshow',e=>{if(e.persisted)check()});
  }
  function busy(value){state.busy=value;draw();}
  function describe(error){
    const reasons={
      NotAllowedError:'瀏覽器未允許使用內建模型。請確認網站權限。',
      NotSupportedError:'Chrome 目前不支援此模型或語言。',
      QuotaExceededError:'這一段超過裝置能處理的長度，可改用分節判讀。',
      NetworkError:'Chrome 尚未下載完成，請確認網路和可用磁碟空間。',
      format:'Gemini 的回覆無法對照到原稿，已略過這次評語。',
      translation:'Chrome 未能完成繁體中文翻譯。',
      timeout:'等候裝置判讀逾時，請稍後重試或分節判讀。'
    };
    const kind=['format','translation','timeout'].includes(error?.message)?error.message:error?.name;
    return Object.hasOwn(reasons,kind)?reasons[kind]:'Gemini Nano 未完成判讀。可在支援的電腦版 Chrome 重試。';
  }
  // Chrome 下載元件可能各自消耗一次使用者手勢；只在瀏覽器明確擋下建立要求時提示。
  function confirmDownload(label,signal,retry){
    signal.throwIfAborted();
    return new Promise((resolve,reject)=>{
      const dialog=document.createElement('dialog');
      dialog.className='nano-download';
      dialog.setAttribute('aria-labelledby','downloadTitle');
      dialog.innerHTML='<h2 id="downloadTitle">首次使用 Gemini 判讀</h2>'+
        '<p></p><div class="acts"><button class="btn" type="button">停止判讀</button>'+
        '<button type="button" class="btn go" autofocus>繼續準備</button></div>';
      dialog.querySelector('p').textContent='Chrome 需要您點擊才能準備'+label+'。稿件會留在這台電腦，準備完成後自動接續判讀。';
      const close=()=>{
        signal.removeEventListener('abort',cancel);
        dialog.close();
        dialog.remove();
      };
      const cancel=()=>{close();reject(new DOMException('cancelled','AbortError'));};
      dialog.oncancel=event=>{event.preventDefault();cancel();};
      signal.addEventListener('abort',cancel,{once:true});
      dialog.querySelector('button').onclick=cancel;
      dialog.querySelector('.go').onclick=()=>{
        close();
        try{resolve(retry());}catch(e){reject(e);}
      };
      document.body.append(dialog);
      dialog.showModal();
    });
  }
  async function request(options){
    if(!state.ok)throw new Error('unavailable');
    const controller=new AbortController(),{signal}=controller;
    const abort=()=>controller.abort();
    options.signal.addEventListener('abort',abort,{once:true});
    let timeout,timedOut=false;
    function progress(msg){
      if(signal.aborted)return;
      clearTimeout(timeout);
      timeout=setTimeout(()=>{timedOut=true;abort()},300000);
      options.progress(msg);
    }
    const tracking=label=>monitor=>monitor.addEventListener('downloadprogress',e=>{
      if(e.loaded<1)progress('Chrome 正在下載'+label+'　'+Math.round(e.loaded*100)+'%');
    });
    let base;
    async function obtain(label,create){
      signal.throwIfAborted();
      progress('正在準備'+label+'，首次使用可能需要幾分鐘。');
      try{return await create();}
      catch(error){
        if(error.name!=='NotAllowedError'||(navigator.userActivation?.isActive&&!/user (gesture|activation)/i.test(error.message)))throw error;
        return confirmDownload(label,signal,create);
      }
    }
    async function language(pair,label){
      const key=pair.targetLanguage;
      if(languages.has(key))return languages.get(key);
      const dl=new AbortController();
      const stop=()=>dl.abort();
      signal.addEventListener('abort',stop,{once:true});
      try{
        const translator=await obtain(label,()=>window.Translator.create({...pair,signal:dl.signal,monitor:tracking(label)}));
        if(signal.aborted){translator.destroy();signal.throwIfAborted();}
        languages.set(key,translator);
        return translator;
      }finally{signal.removeEventListener('abort',stop);}
    }
    try{
      base=await obtain(' Gemini Nano',()=>window.LanguageModel.create({...modelOptions,signal,
        monitor:tracking(' Gemini Nano'),initialPrompts:[{role:'system',content:window.nanoJudge.system}]}));
      const input=await language(toEnglish,'中譯英語言包');
      const output=await language(toChinese,'英譯繁中語言包');
      state.detail='Gemini Nano 免費在這台電腦判讀，中文稿由 Chrome 在本機翻譯。請核對原稿和評語。';
      async function convert(engine,text){
        const answer=(await engine.translate(text,{signal})).trim();
        if(!answer)throw new Error('translation');
        return answer;
      }
      return await window.nanoJudge.judge(options,{base,signal,progress,
        translate:text=>/\p{Script=Han}/u.test(text)?convert(input,text):text,
        translateBack:text=>convert(output,text)});
    }catch(e){
      if(timedOut)throw new Error('timeout');
      throw e;
    }finally{
      clearTimeout(timeout);
      options.signal.removeEventListener('abort',abort);
      base?.destroy();
      abort();
    }
  }
  window.teacherAI={setup,busy,request,describe,ready:()=>state.ok};
})();
