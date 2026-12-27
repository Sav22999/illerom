// OpenBistro icon: four tiles (plate as the O, glass, B, service bell).
import fs from 'node:fs';
const a='#FF6B52',b='#FFC94D',c='#1F4B57',d='#FFF0DA',rim='#F6D2AC';
const r=n=>+n.toFixed(2);
// B: two bowls whose arcs really meet at the waist, on top of a cream stem.
const bee=()=>{
  const x1=10,y1=-45,r1=43,x2=15,y2=38,r2=50;
  const dx=x2-x1,dy=y2-y1,D=Math.hypot(dx,dy),t=(D*D+r1*r1-r2*r2)/(2*D),h=Math.sqrt(r1*r1-t*t);
  const wx=r(x1+dx*t/D+dy*h/D),wy=r(y1+dy*t/D-dx*h/D);
  return `<path d="M-30 -88H${x1}A${r1} ${r1} 0 0 1 ${wx} ${wy}A${r2} ${r2} 0 0 1 ${x2} 88H-30Z" fill="${b}"/>`+
    `<path d="M-30 -58H9A13 13 0 0 1 9 -32H-30ZM-30 18H13A20 20 0 0 1 13 58H-30Z" fill="${c}"/><rect x="-66" y="-88" width="37" height="176" fill="${d}"/>`;
};
export const full={
  o:`<circle r="90" fill="${d}"/><circle r="66" fill="none" stroke="${rim}" stroke-width="7"/><circle r="42" fill="${a}"/>`,
  g:`<path d="M-52 -90H52C62 -36 46 10 0 10S-62 -36 -52 -90Z" fill="${c}"/><path d="M-40 -76H40C43 -64 44 -54 43 -44H-43C-44 -54 -43 -64 -40 -76Z" fill="${d}"/><path d="M-43 -44H43C41 -18 27 -5 0 -5S-41 -18 -43 -44Z" fill="${a}"/><rect x="-8" y="4" width="16" height="70" fill="${c}"/><path d="M-48 90A48 27 0 0 1 48 90Z" fill="${c}"/>`,
  b:`<g transform="translate(1 0)">${bee()}</g>`,
  k:`<g transform="translate(0 2)"><circle cy="-62" r="17" fill="${c}"/><path d="M-82 36A82 82 0 0 1 82 36Z" fill="${a}"/><path d="M-56 16A58 58 0 0 1 -22 -26" fill="none" stroke="${d}" stroke-width="12" stroke-linecap="round"/><rect x="-92" y="48" width="184" height="28" rx="14" fill="${c}"/></g>`};
// 24-47 px: fewer, thicker shapes whose edges fall on whole pixels at 32.
const waist=(x1,y1,r1,x2,y2,r2)=>{const dx=x2-x1,dy=y2-y1,D=Math.hypot(dx,dy),t=(D*D+r1*r1-r2*r2)/(2*D),h=Math.sqrt(r1*r1-t*t);return `${r(x1+dx*t/D+dy*h/D)} ${r(y1+dy*t/D-dx*h/D)}`};
export const small={
  o:`<circle r="88" fill="${d}"/><circle r="40" fill="${a}"/>`,
  g:`<path d="M-72 -80H72A72 72 0 0 1 16 -10V48H56V80H-56V48H-16V-10A72 72 0 0 1 -72 -80Z" fill="${c}"/>`,
  b:`<path d="M-64 -80H16A40 40 0 0 1 ${waist(16,-40,40,20,34,46)}A46 46 0 0 1 20 80H-64Z" fill="${b}"/><path d="M-32 -48H8V-16H-32ZM-32 16H16V48H-32Z" fill="${c}"/>`,
  k:`<rect x="-16" y="-80" width="32" height="32" rx="16" fill="${a}"/><path d="M-80 32A80 80 0 0 1 80 32Z" fill="${a}"/><rect x="-80" y="48" width="160" height="32" fill="${c}"/>`};
// 16 px: drawn pixel by pixel, 32 units each.
const px=(rows,cols)=>rows.map((row,y)=>[...row].map((ch,x)=>ch in cols?`<path fill="${cols[ch]}" d="M${x*32} ${y*32}h32v32h-32z"/>`:'').join('')).join('');
const tiny=`<path fill="${a}" d="M0 0h256v256H0z"/><path fill="${b}" d="M256 0h256v256H256z"/><path fill="${c}" d="M0 256h256v256H0z"/><path fill="${d}" d="M256 256h256v256H256z"/><circle cx="128" cy="128" r="96" fill="${d}"/><circle cx="128" cy="128" r="34" fill="${a}"/>`+
  `<g shape-rendering="crispEdges">`+px(['................','.........dddddd.','.........dddddd.','..........dddd..','...........dd...','...........dd...','..........dddd..','................','................','..yyyy.....dd...','..yy.yy...rrrr..','..yyyy...rrrrrr.','..yy.yy..rrrrrr.','..yyyy...dddddd.'],{d:c,y:b,r:a})+`</g>`;
const tiles=`<path fill="${a}" d="M0 0h256v256H0z"/><path fill="${b}" d="M256 0h256v256H256z"/><path fill="${c}" d="M0 256h256v256H0z"/><path fill="${d}" d="M256 256h256v256H256z"/>`;
const wrap=(body,round,css='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><title>OpenBistro</title>${css}${round?`<defs><clipPath id="r"><rect width="512" height="512" rx="${round}"/></clipPath></defs><g clip-path="url(#r)">${body}</g>`:body}</svg>\n`;
// scale = how much the symbols shrink towards the centre (safe area of the maskable icon)
const draw=(s,scale=1,l=134,h=378)=>{const p=v=>r(256+(v-256)*scale),g=(x,y,q)=>`<g transform="translate(${p(x)} ${p(y)})${scale===1?'':` scale(${scale})`}">${q}</g>`;return tiles+g(l,l,s.o)+g(h,l,s.g)+g(l,h,s.b)+g(h,h,s.k)};
const w=(n,s)=>fs.writeFileSync(n,s);
w('icon.svg',wrap(draw(full),118));
w('maskable.svg',wrap(draw(full,.7),0));
w('apple.svg',wrap(draw(full,.94),0));
w('tiny.svg',wrap(tiny,112));
w('favicon.svg',wrap(draw(small,1,128,384),112));
