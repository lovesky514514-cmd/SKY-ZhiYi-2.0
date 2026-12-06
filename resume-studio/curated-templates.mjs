// Source mapping and MIT notice are recorded in docs/curated-template-provenance.md.
export const curated = {
  'curated-swiss-grid': {
    name:'瑞士栅格', source:'swiss', group:['设计','校招'], note:'红色句点，标签与正文分列',
    accent:'#e3000f', font:'sans', metrics:[10,1.4,12.7,4], fitName:[42,30,.94]
  },
  'curated-dark-sidebar': {
    name:'深色侧栏现代', source:'modern-sidebar', group:['技术','商务'], note:'藏青信息栏，左侧独立题头',
    accent:'#2b3a55', font:'sans', columns:'left', header:'side', metrics:[10,1.45,13.5,4],
    sideKinds:['skills','certificates','education']
  },
  'curated-ledger': {
    name:'工程学术 Ledger', source:'ledger', group:['技术','科研'], note:'衬线账本，粗体日期与斜体副行',
    accent:'#111111', font:'serif', metrics:[10.5,1.35,14,3.2]
  },
  'curated-timeline': {
    name:'时间轴几何', source:'timeline', group:['商务','设计'], note:'日期左轨与纵向圆点',
    accent:'#0f766e', font:'sans', metrics:[10,1.45,14,3.5]
  },
  'curated-red-dot': {
    name:'红点极简几何', source:'photo-minimal', group:['设计','商务'], note:'双调姓氏、暖色纸面与圆形头像',
    accent:'#c62828', font:'serif', columns:'left', header:'split', photo:'side', photoPosition:'left', nameTreatment:'split',
    sideKinds:['skills','certificates'], metrics:[10,1.6,15.2,4.7], fitName:[37,24,.95]
  },
  'curated-japanese-minimal': {
    name:'日式留白', source:'atelier', group:['设计','校招'], note:'细字题头与竖线分栏',
    accent:'#7b8aa6', font:'sans', columns:'left', header:'split', metrics:[10,1.5,17.8,5.8], fitName:[34,24,.95]
  },
  'curated-executive': {
    name:'高管藏青衬线', source:'executive', group:['商务'], note:'居中藏青题头，窄侧栏',
    accent:'#1f3a5f', font:'serif', columns:'right', metrics:[10.5,1.45,14,4.2]
  },
  'curated-capsule': {
    name:'信息卡胶囊几何', source:'pillar', group:['设计','商务'], note:'蓝色徽记、胶囊信息与独立右栏',
    accent:'#2d6cdf', font:'sans', columns:'right', metrics:[10,1.45,14,3.7],
    sideKinds:['skills','certificates','custom']
  },
  'curated-magazine': {
    name:'刊物三栏编辑', source:'editorial-banner', group:['设计','商务'], note:'栏头三分、横向履历与橙红姓名色带',
    accent:'#d23f2e', font:'serif', columns:'magazine', header:'split', nameTreatment:'signature',
    sideKinds:['education','skills','certificates','custom'], metrics:[10,1.55,15.2,4.7]
  },
  'curated-photo-sidebar': {
    name:'深色头像商务侧栏', source:'photo-corporate', group:['商务'], note:'深色报头、圆形头像与经历轴',
    accent:'#2b2c37', font:'sans', columns:'left', contact:'main', photoPosition:'left', keepRailTogether:true,
    sideKinds:['education','skills','custom'], metrics:[10,1.5,12,4.1]
  },
  'curated-technical': {
    name:'技术岗紧凑', source:'tech-compact', group:['技术','科研'], note:'窄字距、等宽日期与技能表格',
    accent:'#0a7d5a', font:'sans', header:'split', metrics:[9.5,1.4,15.2,3.2]
  },
  'curated-serif': {
    name:'衬线编辑', source:'elegant-serif', group:['设计','商务'], note:'居中题头和左右延伸细线',
    accent:'#3a2f2a', font:'serif', metrics:[10.5,1.48,16.8,3.25], fitName:[30,22,.95]
  },
  'curated-classic': {
    name:'经典单栏 · 校招', source:'classic-ats', group:['校招'], note:'单栏顺序、居中题头与方形项目符号',
    accent:'#1a1a1a', font:'serif', metrics:[10.5,1.4,17.8,3.4]
  }
};

for (const [key,preset] of Object.entries(curated)) preset.slug = key;
