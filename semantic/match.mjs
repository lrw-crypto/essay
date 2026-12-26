// This worker only downloads static same-origin files. No document, embeddings, or result is uploaded.
import * as ort from './ort.wasm.bundle.min.mjs';
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';

async function load(en) {
  const get = async name => {
    const r = await fetch(new URL(name, import.meta.url), {mode:'same-origin', redirect:'error',cache:'force-cache'});
    if (!r.ok) throw new Error('assets');
    return r;
  };
  const [text, buf] = await Promise.all([
    get(en ? 'vocab-en.txt' : 'vocab.txt').then(r=>r.text()),
    get(en ? 'bge-en.onnx' : 'bge.onnx').then(r=>r.arrayBuffer())
  ]);
  const vocab = new Map(text.split(/\r?\n/).map((s,i)=>[s,i]));
  if (vocab.get('[CLS]') !== 101 || buf.byteLength !== (en ? 34014426 : 24010842)) throw new Error('assets');
  const session = await ort.InferenceSession.create(buf,{executionProviders:['wasm']});
  return {vocab, session};
}

// WordPiece for short excerpts. Students' original strings are kept intact on the main thread.
function tokens(text, vocab) {
  const pieces = [101];
  const words = text.normalize('NFKC').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
    .match(/[\p{Script=Han}\p{P}\p{S}]|[^\p{Script=Han}\p{P}\p{S}\p{C}\s]+/gu) || [];
  for (const word of words) {
    if (vocab.has(word)) pieces.push(vocab.get(word));
    else {
      let i=0;
      const sub=[];
      while(i<word.length){
        let j=word.length, id;
        for (;j>i;j--) {
          id=vocab.get((i?'##':'')+word.slice(i,j));
          if (id !== undefined) break;
        }
        if (j===i) {sub.splice(0,sub.length,100);break;}
        sub.push(id);
        i=j;
      }
      pieces.push(...sub);
    }
    if(pieces.length>=79) break;
  }
  return [...pieces.slice(0,79),102];
}
async function embed(model, texts) {
  const {vocab,session}=model;
  const rows=texts.map((s,i)=>({i,t:tokens(s,vocab)})).sort((a,b)=>a.t.length-b.t.length);
  const vectors=[];
  for(let offset=0;offset<rows.length;offset+=6) {
    const batch=rows.slice(offset,offset+6);
    const len=batch[batch.length-1].t.length;
    const inputs={};
    for(const name of session.inputNames){
      const data=new BigInt64Array(batch.length*len);
      if(name!=='token_type_ids') batch.forEach(({t},j)=>t.forEach((id,k)=>{
        data[j*len+k]=name==='attention_mask'?1n:BigInt(id);
      }));
      inputs[name]=new ort.Tensor('int64',data,[batch.length,len]);
    }
    const result=await session.run(inputs);
    const hidden=result.last_hidden_state || result[session.outputNames[0]];
    const width=hidden.dims[2];
    if (!width) throw new Error('dimensions');
    batch.forEach(({i},j)=>{
      const start=j*len*width;
      const cls=hidden.data.slice(start,start+width);
      const norm=Math.hypot(...cls)||1;
      vectors[i]=cls.map(x=>x/norm);
    });
    [...Object.values(result),...Object.values(inputs)].forEach(t=>t.dispose());
  }
  return vectors;
}
let model;
self.onmessage=async ({data:{en,texts,count,id}})=>{
  try {
    model ||= load(en);
    const vectors=await embed(await model,texts);
    const scores=vectors.slice(0,count).map(q=>vectors.slice(count).map(p=>{
      let dot=0;
      for(let i=0;i<q.length;i++) dot+=q[i]*p[i];
      return dot;
    }));
    self.postMessage({id,scores});
  } catch {
    self.postMessage({id,error:true});
  }
};
