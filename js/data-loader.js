/* Smaller transfer, identical data. Unsupported or failed compressed loads use the original JSON. */
(function(global){
  'use strict';
  const pending=new Map();
  async function plain(url){
    const response=await fetch(url,{cache:'default'});
    if(!response.ok)throw Error('资料未能加载');
    return response.json();
  }
  async function compressed(url){
    if(typeof DecompressionStream!=='function')return plain(url);
    try{
      const response=await fetch(url.replace(/\.json(?=\?|$)/,'.json.gz'),{cache:'default'});
      if(!response.ok)throw Error('Compressed data unavailable');
      const bytes=new Uint8Array(await response.arrayBuffer());
      // A host may already have decoded Content-Encoding: gzip before fetch returns.
      if(bytes[0]===0x1f&&bytes[1]===0x8b){
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return await new Response(stream).json();
      }
      return await new Response(bytes).json();
    }catch(_){return plain(url);}
  }
  function readJSON(url){
    if(!pending.has(url)){
      const request=compressed(url).catch(error=>{pending.delete(url);throw error;});
      pending.set(url,request);
    }
    return pending.get(url);
  }
  global.EyeData={readJSON,clear:()=>pending.clear()};
})(window);
