import {button, node, renderCanvas} from './canvas.mjs';
import {sampleResume, setStyle} from './document.mjs';
import {catalog, categories, classic, coreTemplates} from './templates.mjs';
import {drawIcon} from './icons.mjs';

const favoritesKey = 'sky_zhiyi_template_favorites';

export function attachGallery({getTemplate, applyTemplate}) {
  const $ = id => document.getElementById(id);
  let filter = '全部';
  let detail = '';
  let favoriteIds = [];
  try {
    const saved = JSON.parse(localStorage.getItem(favoritesKey) || '[]');
    favoriteIds = Array.isArray(saved) ? saved.filter(key => Object.hasOwn(catalog,key)) : [];
  } catch {}

  function toggle(key) {
    favoriteIds = favoriteIds.includes(key) ? favoriteIds.filter(value => value !== key) : [...favoriteIds,key];
    try { localStorage.setItem(favoritesKey, JSON.stringify(favoriteIds)); } catch {}
    renderCards();
    refresh();
    $('gallery-cards').querySelector('[data-favorite="' + key + '"]')?.focus();
  }

  function thumbnail(key, invoke, withNote) {
    const template = catalog[key];
    const control = button('',invoke);
    control.className = 'template-card';
    control.dataset.template = key;
    control.setAttribute('aria-pressed',String(getTemplate() === key));
    if (withNote) control.setAttribute('aria-label','预览' + template.name);
    const image = node('img','template-thumb');
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.width = 210;
    image.height = 297;
    image.src = './template-thumbnails/' + template.slug + '.png';
    const name = node('span','template-name',template.name);
    const selected = drawIcon('check');
    selected.classList.add('template-check');
    selected.toggleAttribute('hidden',getTemplate() !== key);
    name.append(selected);
    control.append(image,name);
    if (withNote) control.append(node('span','template-note',template.note));
    return control;
  }

  function refresh() {
    const key = getTemplate();
    $('current-template').textContent = '当前版式 · ' + catalog[key].name;
    const picks = [...new Set([key,...favoriteIds,...coreTemplates])].slice(0,4);
    if ($('templates').dataset.items !== picks.join(',')) {
      $('templates').dataset.items = picks.join(',');
      $('templates').replaceChildren(...picks.map(key => thumbnail(key, () => applyTemplate(key), false)));
    }
    for (const control of document.querySelectorAll('[data-template]')) {
      const selected = control.dataset.template === key;
      control.setAttribute('aria-pressed',String(selected));
      const check = control.querySelector('.template-check');
      if (check) check.toggleAttribute('hidden',!selected);
    }
  }

  function renderCards() {
    for (const control of $('gallery-filters').children) control.setAttribute('aria-pressed',String(control.dataset.filter === filter));
    const matching = Object.entries(catalog).filter(([key,value]) => filter === '全部' ||
      (filter === '收藏' ? favoriteIds.includes(key) : value.group.includes(filter)));
    const groups = [];
    for (const [isClassic,label] of [[false,'精选模板'],[true,'经典模板']]) {
      const entries = matching.filter(([key]) => Object.hasOwn(classic,key) === isClassic);
      if (!entries.length) continue;
      const group = node('section','gallery-group');
      const grid = node('div','gallery-grid');
      group.append(node('h3','gallery-group-title',label),grid);
      for (const [key,value] of entries) {
        const tile = node('article','gallery-tile');
        const actions = node('div','inline-actions');
        const favorite = button('', () => toggle(key), (favoriteIds.includes(key) ? '取消收藏' : '收藏') + value.name);
        favorite.dataset.favorite = key;
        favorite.setAttribute('aria-pressed',String(favoriteIds.includes(key)));
        favorite.append(drawIcon('star'));
        const apply = button('应用',() => {applyTemplate(key);$('gallery-dialog').close();},'应用' + value.name);
        actions.append(favorite,apply);
        tile.append(thumbnail(key, () => showDetail(key), true), actions);
        grid.append(tile);
      }
      groups.push(group);
    }
    $('gallery-cards').replaceChildren(...(groups.length ? groups : [node('p','hint','暂无收藏版式')]));
  }

  function showDetail(key) {
    detail = key;
    $('gallery-filters').hidden = $('gallery-cards').hidden = true;
    $('template-detail').hidden = false;
    $('detail-title').textContent = catalog[key].name;
    const sample = sampleResume();
    setStyle(sample,'template',key);
    renderCanvas($('detail-preview'),sample,false);
    $('gallery-back').focus();
  }

  function open() {
    detail = '';
    $('gallery-filters').hidden = $('gallery-cards').hidden = false;
    $('template-detail').hidden = true;
    $('detail-preview').replaceChildren();
    renderCards();
    if (!$('gallery-dialog').open) $('gallery-dialog').showModal();
    $('gallery-filters').querySelector('[aria-pressed=true]')?.focus();
  }

  for (const value of ['全部',...categories,'收藏']) {
    const control = button(value,() => {filter=value;renderCards();});
    control.dataset.filter = value;
    $('gallery-filters').append(control);
  }
  $('gallery-open').addEventListener('click',open);
  $('canvas-template').addEventListener('click',open);
  $('gallery-close').addEventListener('click',() => $('gallery-dialog').close());
  $('gallery-back').addEventListener('click',open);
  $('detail-apply').addEventListener('click',() => {
    if (!detail) return;
    applyTemplate(detail);
    $('gallery-dialog').close();
  });
  return {refresh};
}
