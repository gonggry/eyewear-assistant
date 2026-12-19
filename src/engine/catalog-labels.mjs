export const highImpactMaterial = x => /^(?:PC|Trivex|聚碳酸酯)$/i.test(String(x.material||'').trim());
export const photochromic = x => /变色|全视线|焕色/.test((x.name||'')+(x.note||''));
export function productFeatures(x) {
      const features = [];
      if (x.category === '离焦') {
        if (/星趣控/.test(x.name || '')) features.unshift('微透镜离焦设计，按已确认的近视管理方案选配');
        else if (/怒放/.test(x.name || '')) features.unshift('分区离焦设计，用于已选择的近视管理方案');
        else if (/同心环带微柱镜/.test(x.note || '')) features.unshift('同心环带微柱镜离焦设计');
        else features.push('与已选择的离焦方案一致');
      }
      if (/泽锐/.test(x.name || '') && /自由环面/.test((x.design || '') + (x.note || ''))) features.push('自由环面单光设计');
      if (/智锐个化版3\.0单光/.test(x.name || '')) features.push('个化单光设计，需实测单眼瞳距、瞳高及镜架佩戴参数');
      else if (/智锐.*单光/.test(x.name || '')) features.push('智锐单光设计，按该版本原厂要求核对验配参数');
      if (/钻立方铂金膜|铂金膜/.test(x.name || '')) features.push('铂金膜侧重抗刮、减反射与日常清洁');
      if (/钻晶膜洁/.test(x.name || '')) features.push('减反射、易清洁的膜层配置');
      else if (/钻晶膜岩/.test(x.name || '')) features.push('膜层侧重耐刮擦与易清洁');
      else if (/钻晶A4/.test(x.name || '')) features.push('A4膜层带蓝光防护配置');
      else if (/钻晶膜御/.test(x.name || '')) features.push('膜层兼顾蓝光防护与清透');
      else if (/钻晶膜致/.test(x.name || '')) features.push('高耐受、蓝光防护与全角度减反射配置');
      if (highImpactMaterial(x)) features.push(`${x.material}材质，侧重抗冲击`);
      else if (!features.length) features.push(`${x.design || '单光'}设计，用于日常视力矫正`);
      if (photochromic(x)) features.push('带变色功能，用于日常户外场景');
      return features;
    }

export const brandKey = (x) => String(x.sku || x.name || '').split('-')[0].trim();
export const seriesKey = (x) => {
      const brand = brandKey(x), name = String(x.name || '').replace(new RegExp('^' + brand + '\\s*'), '');
      // 膜层、折射率、现片/定制属于同一系列的变体，不能用来补足三款。
      if (brand === '依视路' && /^钻晶/.test(name)) return brand + '-钻晶单光';
      if (brand === '依视路' && /^视满分/.test(name)) return brand + '-视满分';
      if (brand === '依视路' && /^好学生宇宙片/.test(name)) return brand + '-好学生宇宙片';
      if (brand === '蔡司' && /^智锐(?:单光)?\s+1\./.test(name)) return brand + '-智锐单光';
      return brand + '-' + name.replace(/（[^）]*）|\([^)]*\)/g, '')
        .replace(/\s*1\.\d{2,3}.*$/, '').replace(/\s+/g, '').trim();
    };
export const displayName = (name) => String(name || '').replace(/[（(](?:现片|定制片?|成品片?|车房(?:定制)?|(?:常规|扩展)光度(?:档)?)[）)]/g, '').replace(/\s+/g, ' ').trim();
