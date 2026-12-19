export const frameColors = {
      tr90: [['black','雾黑','#363736'],['navy','深海蓝','#29435d'],['tea','透茶色','#bd945d'],['rose','雾玫瑰','#bd8b85']],
      titanium: [['graphite','石墨灰','#646867'],['silver','银色','#b9bcbc'],['champagne','香槟金','#bda475'],['rose','玫瑰金','#bc9187']],
      acetate: [['black','亮黑','#30302e'],['tortoise','暖茶棕','#825b39'],['honey','蜜茶色','#c3a06b'],['plum','梅紫色','#a17a85']],
    };
    frameColors.silicone=[['black','雾黑','#363736'],['navy','深海蓝','#29435d'],['tea','浅茶','#bda078'],['rose','雾玫瑰','#bd8b85']];
export const frameShapes = {
      tr90: [['angular','圆角方框'],['round','圆框'],['boston','波士顿框']],
      titanium: [['angular','圆角方框'],['round','圆框'],['boston','波士顿框']],
      acetate: [['angular','圆角方框'],['round','圆框'],['boston','波士顿框']],
    };
    frameShapes.silicone=frameShapes.tr90.map(pair=>pair[0]==='cateye'?['sport','运动方框']:pair);
