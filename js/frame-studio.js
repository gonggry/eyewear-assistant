/* All finishes share one immutable photographic source per style. */
(function(global){
  'use strict';
  const images=new Map(),bases=new Map(),pending=new Map(),ready=new Map();
  const clamp=x=>Math.max(0,Math.min(1,x));
  const material=item=>String(item.image||'').match(/frame-studio-([a-z0-9]+)-/)?.[1];
  const key=item=>item.image+':'+item.atlasIndex+':'+item.colorSwatch;
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  function load(name){
    if(!images.has(name))images.set(name,(async()=>{const im=new Image();im.src='assets/illustrations/'+name;await im.decode();return im;})().catch(e=>{images.delete(name);throw e;}));
    return images.get(name);
  }
  function rgbToHsl(r,g,b){
    r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
    if(!d)return [0,0,l];
    const h=max===r?((g-b)/d+(g<b?6:0)):max===g?(b-r)/d+2:(r-g)/d+4;
    return [h/6,d/(1-Math.abs(2*l-1)),l];
  }
  function hslToRgb(h,s,l){
    const a=s*Math.min(l,1-l),f=n=>{const k=(n+h*12)%12;return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)));};
    return [f(0),f(8),f(4)];
  }
  function finishWeight(r,g,b){
    // Blue photographic product; studio, highlights, lenses and shadows are neutral.
    return clamp(Math.min(b-r-3,b-g-1)/9);
  }
  function shadePixels(pixels,swatch,region){
    const rgb=swatch.match(/[\da-f]{2}/gi)?.map(x=>parseInt(x,16));if(!rgb||rgb.length!==3)throw Error('Invalid frame color');
    const [h,s,l]=rgbToHsl(...rgb),out=new Uint8ClampedArray(pixels);
    for(let i=0;i<out.length;i+=4){
      if(!pixels[i+3])continue;
      if(region){const p=i/4,x=p%region.width,y=Math.floor(p/region.width);if(x<region.left||x>region.right||y<region.top||y>region.bottom)continue;}
      const weight=finishWeight(pixels[i],pixels[i+1],pixels[i+2]);if(!weight)continue;
      const [,sourceS,sourceL]=rgbToHsl(pixels[i],pixels[i+1],pixels[i+2]);
      const nextL=clamp(sourceL+(l-.30)*4*sourceL*(1-sourceL));
      const next=hslToRgb(h,clamp(sourceS*s/.53),nextL);
      for(let ch=0;ch<3;ch++)out[i+ch]=pixels[i+ch]+(next[ch]-pixels[i+ch])*weight;
    }
    return out;
  }
  async function base(item){
    const id=item.image+':'+item.atlasIndex;
    if(!bases.has(id))bases.set(id,(async()=>{
      const im=await load(item.image),cw=im.width/2,ch=im.height/3,c=canvas(1024,768),ctx=c.getContext('2d',{willReadFrequently:true});
      const sx=(item.atlasIndex%2)*cw,sy=Math.floor(item.atlasIndex/2)*ch;
      ctx.drawImage(im,sx+4,sy+4,cw-8,ch-8,0,0,c.width,c.height);
      const raw=ctx.getImageData(0,0,c.width,c.height).data;
      let left=c.width,right=0,top=c.height,bottom=0;
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
        const i=(y*c.width+x)*4;
        if(finishWeight(raw[i],raw[i+1],raw[i+2])>.4){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
      }
      let region={width:c.width,left:left-8,right:right+8,top:top-8,bottom:bottom+8};
      if(right>left){
        // Center by cropping INSIDE the photograph. No copied layers, stretched
        // gutters or invented background pixels may survive around its edges.
        const cx=(left+right)/2,cy=(top+bottom)/2;
        const cropW=2*Math.min(cx,c.width-cx,cy*c.width/c.height,(c.height-cy)*c.width/c.height),cropH=cropW*c.height/c.width;
        const x=cx-cropW/2,y=cy-cropH/2;
        if(cropW>right-left+4&&cropH>bottom-top+4){
          const source=canvas(c.width,c.height);source.getContext('2d').drawImage(c,0,0);
          ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(source,x,y,cropW,cropH,0,0,c.width,c.height);
          region={width:c.width,left:(left-x)/cropW*c.width-8,right:(right-x)/cropW*c.width+8,top:(top-y)/cropH*c.height-8,bottom:(bottom-y)/cropH*c.height+8};
        }
      }
      return {width:c.width,height:c.height,pixels:ctx.getImageData(0,0,c.width,c.height).data,region};
    })().catch(e=>{bases.delete(id);throw e;}));
    return bases.get(id);
  }
  async function prepare(item){
    if(!material(item)||!Number.isInteger(item.atlasIndex))return null;
    const id=key(item);if(ready.has(id))return ready.get(id);
    if(!pending.has(id))pending.set(id,(async()=>{
      const data=await base(item),c=canvas(data.width,data.height),ctx=c.getContext('2d');
      ctx.putImageData(new ImageData(shadePixels(data.pixels,item.colorSwatch,data.region),data.width,data.height),0,0);
      const result=c.toDataURL('image/png');ready.set(id,result);return result;
    })().finally(()=>pending.delete(id)));
    return pending.get(id);
  }
  function library(){
    const definitions=[
      ['tr90','TR90 / 轻量树脂','轻量树脂全框，先比较鼻梁贴合、镜腿稳定和装片后的重量。','一体式鼻梁的高度与宽度是否合适'],
      ['pc','PC / 聚碳酸酯','注塑塑料框，比较框体厚度、铰链与耳后接触部位。','镜架材质与镜片材质分别核对'],
      ['silicone','硅胶 / 软胶儿童款','软胶结构与圆滑接触面，先看鼻梁承托与低头时的稳定性。','柔软不等于稳固，按实物结构试戴'],
      ['acetate','板材 / 醋酸纤维','抛光轮廓和色泽较鲜明，需比较整副重量与鼻梁受力。','留意一体式鼻梁与镜腿的调校空间'],
      ['titanium','纯钛','细金属线条配可调鼻托，核对标识与各接触部位的材质。','镜圈、镜腿、铰链和鼻托分别核对'],
      ['beta','β钛','常见于较细、有弹性的金属结构，佩戴感仍取决于具体设计。','β钛属于钛合金，不能与纯钛混称'],
      ['steel','不锈钢','可见薄片或细线结构，比较边缘处理、镜腿压力与表面涂层。','有金属过敏史时核对具体成分和接触面'],
      ['alloy','其他金属合金','结构、重量与表面处理差别较大，按具体合金和做工比较。','不能只凭外观或镀色判断金属成分'],
      ['mixed','树脂 / 板材配金属','前框与镜腿采用不同材料，比较接合部位、鼻托与整体配重。','分开核对前框、镜腿及接触部件的材料']
    ];
    return definitions.map(([id,name,description,check])=>{
      const metal=['titanium','beta','steel','alloy'].includes(id);
      const rawColors=metal?[['navy','深蓝','#285575'],['black','石墨灰','#424745'],['silver','银色','#afb4b5'],['champagne','香槟金','#b69b6b']]:[['navy','深海蓝','#29435d'],['black','墨黑','#30302e'],['tea','浅茶','#bda078'],['rose','烟粉','#ba9895']];
      const colors=rawColors.map(([key,label,swatch],index)=>({key,label,swatch,index}));
      const last=['pc','silicone'].includes(id)?['sport','运动方框']:['mixed','alloy'].includes(id)?['browline','眉线框']:metal?['hexagon','柔角多边形']:['cateye','柔和猫眼'];
      const variants=[['angular','圆角方框'],['round','柔和圆框'],['boston','波士顿'],['rectangle','长方框'],['oval','椭圆框'],last].map(([key,label],atlasIndex)=>({key,label,atlasIndex,image:`frame-studio-${id}-ui37.webp`}));
      return {key:'library-'+id,material:name,description,check,colors,variants,shape:'angular',shapeLabel:variants[0].label,image:variants[0].image,atlasIndex:0,color:colors[0].key,colorLabel:colors[0].label,colorSwatch:colors[0].swatch,colorIndex:0};
    });
  }
  global.FrameStudio={prepare,source:item=>ready.get(key(item)),shadePixels,finishWeight,base,material,library};
})(typeof window!=='undefined'?window:globalThis);
