export function accessoryRecommendations(d,p) {
    if(!d.canRecommend)return [];
    const scenes=new Set(p.scenes||[]),pref=p.framePref||null;
    const sport=scenes.has('sport'),outdoor=scenes.has('outdoor');
    const dailyNames=[['study','日常 / 上课'],['reading','阅读'],['screen','屏幕使用']].filter(([key])=>scenes.has(key)).map(([,name])=>name);
    const daily=dailyNames.length>0,age=Number(p.age)||0;
    const material=String(d.frame?.material||'').split(/[（(]/)[0];
    const actualMetal=/钛|金属|合金|不锈钢|蒙乃尔/.test(material)&&!/^TR90|^硅胶|^塑料|^尼龙|^板材|^醋酸/.test(material);
    const builtInEarSupport=(d.frame?.spec||[]).some(spec=>/耳挂/.test(String(spec.value||'')));
    const prefReason=pref==='cheap'?'先用已有或随镜附带的用品。':pref==='light'?'选配时留意新增重量。':'已有合适用品可继续使用。';
    const candidates=[];
    const add=(eligible,priority,item)=>{if(eligible)candidates.push({...item,priority,reason:item.reason+prefReason});};
    add(sport,'activity',{id:'sport-strap',purposes:['fit'],title:'眼镜固定带',kicker:'SPORT / 体育运动',image:'sports-kit.webp',alt:'眼镜固定带与收纳配件示意',reason:'有体育活动，日常佩戴先看是否稳固。',description:'按镜腿尺寸调整松紧。篮球、足球等碰撞运动选配成套运动护目镜；固定带用于日常防滑。'});
    add(outdoor,'activity',{id:'clip-on',purposes:['sun'],title:'可拆卸夹片',kicker:'OUTDOOR / 户外搭配',image:'outdoor-kit.webp',alt:'可拆卸太阳镜夹片与收纳袋示意',reason:'有户外活动，可按光照需要选用。',description:'带当前镜架试夹片，检查尺寸、连接和防护标识，戴上后看看是否挡视线或明显增重。'});
    add(p.metalAllergy&&actualMetal,'activity',{id:'contact-sleeves',purposes:['fit'],title:'非金属接触镜腿套',kicker:'FIT / 接触与贴合',image:'accessory-fit-sleeves.webp',alt:'柔软耳套与镜腿套示意',reason:`有金属接触过敏史，先核对${material}镜架的接触部位。`,description:'和验配人员确认接触材质，再试合适尺寸的镜腿套。出现红痒等不适时停用。'});
    add(pref==='light'&&!sport&&daily&&!p.metalAllergy&&!builtInEarSupport&&!(p.symptoms||[]).includes('headache')&&age>=6,'preference',{id:'light-ear-sleeves',purposes:['fit'],title:'轻量防滑耳套',kicker:'FIT / 轻便佩戴',image:'accessory-fit-sleeves.webp',alt:'轻量柔软防滑耳套示意',reason:'日常学习时若眼镜仍易滑动，可试轻薄耳套。',description:'先调好鼻托与镜腿，再试耳套。选择适合镜腿的尺寸，耳后不勒、不压。'});
    add(daily||outdoor||!scenes.size,'basic',{id:'hard-case',purposes:['storage'],title:'合适容量的硬质镜盒',kicker:'STORAGE / 镜架收纳',image:'accessory-care-kit.webp',alt:'硬质镜盒与收纳护理用品示意',reason:actualMetal?`${material}镜架收起时，留意镜腿和框型占用的空间。`:'日常收纳先看镜盒容量与开合。',description:'带眼镜试放，合盖时不挤压镜片或镜腿。已有合适的硬盒可继续用。'});
    add(pref==='cheap'||!scenes.size,pref==='cheap'?'preference':'basic',{id:'basic-care-kit',purposes:['storage','cleaning'],title:'先用随镜镜盒与镜布',kicker:'BASIC / 基础用品',image:'accessory-care-kit.webp',alt:'随镜硬质镜盒与柔软清洁镜布示意',reason:pref==='cheap'?'看重实惠，先检查随镜用品。':'先准备日常收纳与清洁用品。',description:'询问是否附带镜盒与镜布。镜盒不挤压眼镜，镜布保持干净即可。'});
    add(pref==='light'&&(daily||outdoor)&&age>=6,'preference',{id:'soft-pouch',purposes:['storage'],title:'轻量随身软袋',kicker:'CARRY / 轻便携带',image:'accessory-soft-pouch.webp',alt:'轻量柔软眼镜收纳袋示意',reason:daily?`${dailyNames.join('、')}时，可用于短时取放。`:'户外携带时，可用于临时收纳。',description:'选择内衬干净、尺寸合适的软袋。放入容易受挤压的书包时，用硬盒收纳。'});
    add(daily&&pref!=='cheap','daily',{id:'cleaning-kit',purposes:['cleaning'],title:'适配镜片的清洁用品',kicker:'CLEAN / 日常护理',image:'accessory-cleaning-kit.webp',alt:'镜片清洁喷雾与柔软镜布示意',reason:`${dailyNames.join('、')}时经常戴镜，留意日常清洁。`,description:'按镜片护理说明选择清洁液，搭配干净柔软镜布。已有合适用品可继续用。'});
    add((scenes.has('screen')||scenes.has('reading'))&&pref!=='light'&&pref!=='cheap','daily',{id:'desk-stand',purposes:['storage'],title:'桌面眼镜收纳架',kicker:'DESK / 固定位置',image:'accessory-desk-stand.webp',alt:'桌面眼镜收纳架示意',reason:`${dailyNames.join('、')}时，可留一个固定取放位置。`,description:'选择支撑处贴合的收纳架，放在平稳桌面。装包出门时换用镜盒。'});
    // Explicit needs first, then the stated preference, then daily care.
    // No budget-dependent scoring and no unrelated item added to fill a card.
    const priority=['activity','preference','daily','basic'];
    const active=priority.find(group=>candidates.some(item=>item.priority===group));
    const selected=[],purposes=new Set();
    const limit=pref==='cheap'&&!(sport&&outdoor)?1:2;
    for(const item of candidates.filter(item=>item.priority===active)){
      if(selected.length===limit)break;
      if(item.purposes.some(purpose=>purposes.has(purpose)))continue;
      item.purposes.forEach(purpose=>purposes.add(purpose));selected.push(item);
    }
    return selected;
  }
