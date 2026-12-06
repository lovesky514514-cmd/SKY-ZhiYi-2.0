import {curated} from './curated-templates.mjs';

export const categories = ['校招', '技术', '科研', '商务', '设计'];

export const classic = {
  editorial: {name:'瑞士编辑', slug:'swiss-editorial', group:['校招','设计'], note:'衬线姓名，延伸标题线', accent:'#245a49', font:'sans', metrics:[10.5,1.52,17,8]},
  japanese: {name:'日式极简', slug:'japanese-minimal', group:['校招','设计'], note:'不对称留白，细线标题', accent:'#575448', font:'sans', metrics:[10.5,1.57,20,8]},
  professional: {name:'专业单栏', slug:'professional', group:['校招','商务'], note:'标准阅读顺序，横向联系栏', accent:'#254870', font:'sans', metrics:[11,1.45,16,5]},
  compact: {name:'技术紧凑', slug:'technical', group:['技术','校招'], note:'高密度条目，窄边距', accent:'#293f53', font:'sans', metrics:[10,1.35,13,5]},
  modern: {name:'现代双栏', slug:'modern', group:['校招','设计'], note:'主体经历与浅色副栏', accent:'#315c50', font:'sans', columns:'right', metrics:[10.5,1.5,15,7]},
  academic: {name:'学术典藏', slug:'academic', group:['科研'], note:'居中题头，衬线正文', accent:'#343635', font:'serif', metrics:[10.5,1.45,17,6]},
  business: {name:'深蓝商务', slug:'business', group:['商务'], note:'双区报头，职位独立对齐', accent:'#243e59', font:'sans', metrics:[10.5,1.43,16,6]},
  burgundy: {name:'典雅酒红', slug:'burgundy', group:['商务','设计'], note:'收窄题头，日期独立成列', accent:'#773746', font:'serif', metrics:[10.5,1.48,17,6.5]},
  nordic: {name:'北欧简约', slug:'nordic', group:['校招','设计'], note:'左侧资料栏，右侧经历', accent:'#3d5964', font:'sans', columns:'left', metrics:[10.5,1.5,15,7]},
  product: {name:'产品设计', slug:'product', group:['设计','技术'], note:'作品网址优先，短标题格', accent:'#404f62', font:'sans', metrics:[10.5,1.47,16,7]},
  engineering:{name:'工程履历', slug:'engineering', group:['技术','科研'], note:'分列日期，强调技术内容', accent:'#315358', font:'sans', metrics:[10,1.44,14,6]},
  minimal: {name:'极简黑白', slug:'monochrome', group:['校招','科研','商务'], note:'白底黑字，线性阅读', accent:'#222522', font:'sans', metrics:[10.5,1.45,16,6]}
};

export const catalog = {...classic, ...curated};
export const templates = Object.fromEntries(Object.entries(catalog).map(([key, value]) => [key, value.name]));
export const metrics = ['fontSize', 'lineHeight', 'margin', 'gap'];
export const coreTemplates = ['editorial', 'japanese', 'professional', 'compact', 'modern', 'academic'];
export const sidebarKinds = new Set(['education', 'skills', 'certificates']);

export function resolvedStyle(style) {
  const preset = catalog[style.template] ?? catalog.editorial;
  const columns = style.layout === 'single' ? '' : style.layout === 'double' && preset.columns === 'magazine'
    ? 'right' : preset.columns || (style.layout === 'double' ? 'right' : '');
  return {...style, preset, columns, accent: style.accent || preset.accent, font: style.font === 'template' ? preset.font : style.font};
}
