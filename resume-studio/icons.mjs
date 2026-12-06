const strokes = {
  document:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  outline:'M8 5h12 M8 12h12 M8 19h12 M4 5h.01 M4 12h.01 M4 19h.01',
  templates:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v5H3z M14 15h7v5h-7z',
  add:'M12 5v14 M5 12h14',
  memory:'M5 5h6l2 2h6v13H5z M8 12h8 M8 16h5',
  history:'M4 11a8 8 0 1 1 2 6 M4 5v6h6 M12 8v5l3 2',
  undo:'M9 6 4 11l5 5 M4 11h10a5 5 0 0 1 0 10',
  redo:'m15 6 5 5-5 5 M20 11H10a5 5 0 0 0 0 10',
  eye:'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  download:'M12 3v12 m-5-5 5 5 5-5 M5 16v4h14v-4',
  check:'m5 12 4 4L19 6',
  chevron:'m9 5 7 7-7 7',
  down:'m6 9 6 6 6-6',
  panels:'M3 5h18v14H3z M9 5v14',
  link:'M10 13a4 4 0 0 0 6 .3l3-3a4 4 0 0 0-6-6l-2 2 M14 11a4 4 0 0 0-6-.3l-3 3a4 4 0 0 0 6 6l2-2',
  star:'m12 3 2.8 5.6 6.2.9-4.5 4.4 1 6.1-5.5-2.9-5.5 2.9 1-6.1L3 9.5l6.2-.9z',
  more:'M5 12h.01 M12 12h.01 M19 12h.01',
  grip:'M9 5h.01 M15 5h.01 M9 12h.01 M15 12h.01 M9 19h.01 M15 19h.01',
  close:'m6 6 12 12 M18 6 6 18',
  moon:'M20 15A8.5 8.5 0 1 1 9 4a8 8 0 0 0 11 11z'
};
const ns = 'http://www.w3.org/2000/svg';

export function drawIcon(name) {
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','ui-icon');
  const mark = document.createElementNS(ns,'path');
  if (name === 'brand') {
    mark.setAttribute('fill','currentColor');
    mark.setAttribute('d','M12 2c.7 5.9 4.1 9.3 10 10-5.9.7-9.3 4.1-10 10-.7-5.9-4.1-9.3-10-10C7.9 11.3 11.3 7.9 12 2Z');
  } else {
    mark.setAttribute('fill','none');
    mark.setAttribute('stroke','currentColor');
    mark.setAttribute('stroke-width',['more','grip'].includes(name) ? '2.7' : '1.65');
    mark.setAttribute('stroke-linecap','round');
    mark.setAttribute('stroke-linejoin','round');
    mark.setAttribute('d',strokes[name] ?? strokes.more);
  }
  svg.append(mark);
  return svg;
}
