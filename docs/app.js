{
const CFG=window.TIMELINE_CONFIG||{},SNAP=window.TIMELINE_SNAPSHOT;
const LANES=['한국사','세계사','음악','영화·사상'],W=[1,1.6,1.35,1];
const $=i=>document.getElementById(i),chart=$('chart');
const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('tl-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('tl-'+k,JSON.stringify(v))}catch{}}};
const split=s=>String(s||'').split(',').map(v=>v.trim()).filter(Boolean);
const num=v=>v===''||v==null||isNaN(+v)?null:+v;
const clean=s=>s.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu,'').replace(/\((?=[^)]*~)[\d.~\s]+\)/g,'').replace(/\s+/g,' ').trim();
const brief=s=>s.replace(/\s*\([A-Za-z][^)]*\)/g,'');
const ylab=v=>v<0?'기원전 '+-v:String(v);
const span=o=>ylab(o.s)+(o.e!=null&&o.e!==o.s?'–'+ylab(o.e):o.era&&o.e==null?'–':'');
let ALL=[],HIDE=[],on=store.get('lanes',null),zoom=+store.get('zoom',1),sel=null,q='',Y=v=>v,nodes=new Map();
if(!Array.isArray(on)||!on.length)on=[0,1,2,3];

function parse(raw){
  const rows=t=>{const h=t[0];return t.slice(1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]??''])))};
  const lane=(kind,reg)=>/사건|역사|종합/.test(kind)||!kind?(split(reg)[0]==='한국'?0:1):kind==='음악'?2:3;
  const eras=rows(raw.eras).filter(r=>r['이름']&&num(r['시작연도'])!=null).map(r=>({era:true,key:r['이름'],name:clean(r['이름']),kind:r['구분'],s:num(r['시작연도']),e:num(r['종료연도']),lane:lane(r['분야'],r['지역']),region:r['지역'],sum:r['핵심 특징'],mine:r['내 생각'],note:r['상세노트'],url:r['URL'],eras:[]}));
  const items=rows(raw.items).filter(r=>r['제목']&&num(r['시작연도'])!=null).map(r=>({key:r['제목'],name:clean(r['제목']),kind:[r['유형'],r['세부유형']].filter(Boolean).join(' · '),s:num(r['시작연도']),e:num(r['종료연도']),lane:lane(r['유형'],r['지역']),region:r['지역'],sum:r['요약'],mine:r['내 생각'],rel:r['관련 항목'],note:r['상세노트'],url:r['URL'],eras:split(r['시대·사조'])}));
  HIDE=eras.filter(e=>/개관/.test(e.name));
  ALL=[...eras.filter(e=>!HIDE.includes(e)),...items];
  if(!ALL.length)throw Error('empty');
}
const kids=o=>ALL.filter(i=>i.eras.includes(o.key));
function scale(){
  const lo=Math.min(...ALL.map(o=>o.s)),hi=Math.max(...ALL.map(o=>o.e??o.s))+4;
  const seg=[[1600,1.1],[1900,2.8],[1940,12],[Infinity,27]],a=Math.floor(lo/50)*50;
  Y=v=>{let y=0,p=a;for(const[b,k]of seg){const end=Math.min(v,b);if(end>p){y+=(end-p)*k;p=end}if(v<=b)break}return y*zoom+18};
  Y.a=a;Y.b=hi;Y.k=v=>seg.find(s=>v<s[0])[1]*zoom;
}
function maxLanes(w){return w<560?2:w<860?3:4}
function shown(){const w=chart.clientWidth,m=maxLanes(w);return(on.length>m?on.slice(-m):on).slice().sort()}
function put(o,el){el.onclick=()=>pick(o);(nodes.get(o)||nodes.set(o,[]).get(o)).push(el);return el}

function dodge(list,box,x,w,floor,inside){
  let prev=floor;
  list.sort((a,b)=>a.s-b.s).forEach(o=>{
    const y=Y(o.s)-(inside?box.y0:0),p=put(o,mk('button','p',brief(o.name)));
    p.prepend(mk('small','',span(o)));
    p.style.cssText=`left:${x}px;width:${w}px`;box.el.append(p);
    const top=Math.max(y-10,prev);p.style.top=top+'px';
    if(!inside){const d=mk('i','dot');d.style.cssText=`left:${x}px;top:${y-4}px`;box.el.append(d);
      if(top>y-6){const s=mk('i','stem');s.style.cssText=`left:${x+4}px;top:${y}px;height:${top-y+18}px`;box.el.append(s)}}
    prev=top+p.offsetHeight+4});
  return prev;
}
function draw(){
  nodes=new Map();chart.replaceChildren();scale();
  const vis=shown(),total=chart.clientWidth,rail=total<560?42:56;
  const sum=vis.reduce((a,i)=>a+W[i],0),cw=vis.map(i=>(total-rail)*W[i]/sum);
  $('heads').style.gridTemplateColumns=rail+'px '+cw.map(v=>v+'px').join(' ');
  $('heads').replaceChildren(Object.assign(mk('div'),{id:'now'}),...vis.map(i=>{const e=mk('div','l',LANES[i]);e.style.setProperty('--c',`var(--k${i})`);return e}));
  $('lanes').replaceChildren(...LANES.map((n,i)=>{const b=mk('button','',n);b.id='lane'+i;b.style.setProperty('--c',`var(--k${i})`);b.setAttribute('aria-pressed',vis.includes(i));b.onclick=()=>toggle(i);return b}));
  let x=rail,bottom=Y(Y.b);
  const lanesEl=vis.map((i,n)=>{const l=mk('div','lane');l.style.cssText=`left:${x}px;width:${cw[n]}px;--c:var(--k${i})`;x+=cw[n];chart.append(l);return l});
  const steps=[1,2,5,10,20,50,100,200,500];let last=-99;
  for(let v=Y.a;v<=Y.b;){const st=steps.find(s=>s*Y.k(v)>=(total<560?70:58))||500;v=Math.ceil(v/st)*st;if(v>Y.b)break;
    if(Y(v)-last>30){const t=mk('div','tick'+(v%100===0?' big':''));t.style.top=Y(v)+'px';t.append(mk('span','',ylab(v)));chart.append(t);last=Y(v)}v+=st}
  vis.forEach((li,n)=>{
    const L=lanesEl[n],mine=ALL.filter(o=>o.lane===li),cwid=cw[n]-2;
    const isBand=o=>o.era||(o.e!=null&&o.e-o.s>=1);
    const bands=mine.filter(isBand).sort((a,b)=>a.s-b.s||(b.e??b.s)-(a.e??a.s));
    const nest=cwid>=330||!mine.some(o=>!isBand(o)&&!bands.some(b=>b.era&&o.eras.includes(b.key)));
    const inBand=o=>nest&&bands.find(b=>b.era&&o.eras.includes(b.key));
    const pts=mine.filter(o=>!isBand(o)),free=pts.filter(o=>!inBand(o));
    const bw=!bands.length?0:free.length?cwid*.6:cwid;
    let cl=[],end=-Infinity;const flush=()=>{if(!cl.length)return;const cols=[];
      cl.forEach(r=>{let c=cols.findIndex(e=>e<=r.y0+.5);if(c<0){c=cols.length}cols[c]=r.y1;r.c=c});
      cl.forEach(r=>{let sp=1;while(r.c+sp<cols.length&&!cl.some(k=>k!==r&&k.c===r.c+sp&&k.y0<r.y1&&k.y1>r.y0))sp++;band(r,cols.length,sp)});cl=[]};
    const band=(r,k,sp)=>{const o=r.o,b=mk('div','band'+(o.era?'':' ev')+(o.era&&o.e==null?' open':''));
      const w=bw/k;b.style.cssText=`left:${r.c*w+2}px;width:${w*sp-4}px;top:${r.y0}px;height:${r.y1-r.y0-2}px`;L.append(b);const nar=w*sp<70;if(nar){b.classList.add('nar')}
      const t=put(o,mk('button','t',brief(o.name)));t.append(mk('small','',span(o)));b.append(t);if(nar)t.style.maxHeight=r.y1-r.y0-2+'px';
      const ch=pts.filter(p=>inBand(p)===o);let need=t.offsetHeight;
      if(ch.length)need=dodge(ch,{el:b,y0:r.y0},6,w*sp-16,need+2,true)+4;
      if(need>r.y1-r.y0)b.style.height=need+'px';bottom=Math.max(bottom,r.y0+need)};
    bands.forEach(o=>{const y0=Y(o.s),y1=Math.max(Y(o.e??o.s+3),y0+42);if(y0>=end-.5)flush();cl.push({o,y0,y1});end=Math.max(cl.length>1?end:-Infinity,y1)});flush();
    if(free.length)bottom=Math.max(bottom,dodge(free,{el:L},bw+6,cwid-bw-10,0,false));
  });
  chart.style.height=bottom+30+'px';mark();now();
}
function mark(){
  let hit=null;
  if(q){const s=q.toLowerCase();hit=new Set(ALL.filter(o=>[o.name,o.region,o.sum,o.kind,o.mine,...o.eras].join(' ').toLowerCase().includes(s)))}
  else if(sel){hit=new Set([sel,...kids(sel),...ALL.filter(e=>e.era&&sel.eras.includes(e.key))])}
  chart.classList.toggle('dim',!!hit);
  nodes.forEach((els,o)=>els.forEach(el=>{el.classList.toggle('on',!!hit?.has(o));el.classList.toggle('sel',o===sel);if(el.className.startsWith('t'))el.parentNode.classList.toggle('on',!!hit?.has(o)||!!hit&&kids(o).some(k=>hit.has(k)&&k.lane===o.lane))}));
  return hit;
}
function go(o){
  if(!shown().includes(o.lane)){on=on.filter(i=>i!==o.lane).concat(o.lane);store.set('lanes',on);draw()}
  jump(o.s);pick(o);
}
function jump(v){const t=chart.getBoundingClientRect().top+scrollY+Y(v)-$('bar').offsetHeight-24;scrollTo(0,t)}
function row(o){const b=mk('button','go');b.style.setProperty('--c',`var(--k${o.lane})`);b.append(mk('i'),mk('b','',span(o)),mk('span','',brief(o.name)));b.onclick=()=>go(o);return b}
function link(u,t){const a=mk('a','',t);a.href=u;a.target='_blank';a.rel='noopener';return a}
function pick(o){
  if(sel===o&&!$('card').hidden){close();return}
  sel=o;const c=$('card');c.style.setProperty('--c',`var(--k${o.lane})`);c.replaceChildren();
  const x=mk('button','','×');x.id='x';x.setAttribute('aria-label','닫기');x.onclick=close;
  c.append(x,mk('h2','',o.name),mk('p','m',[span(o),o.kind,o.region].filter(Boolean).join(' · ')));
  if(o.sum)c.append(mk('p','',o.sum));
  if(o.mine){c.append(mk('h3','','내 생각'),mk('blockquote','',o.mine))}
  const L=mk('p');if(/^https:\/\//.test(o.note))L.append(link(o.note,'상세노트 열기'));
  String(o.url||'').split(/\s+/).filter(u=>/^https:\/\//.test(u)).forEach(u=>{let h;try{h=new URL(u).hostname.replace('www.','')}catch{return}L.append(L.childNodes.length?' · ':'',link(u,h))});
  if(L.childNodes.length)c.append(L);
  const sect=(t,l)=>{if(l.length)c.append(mk('h3','',t),...l.map(row))};
  sect('속한 시대·사조',ALL.filter(e=>e.era&&o.eras.includes(e.key)));
  if(o.era)sect('여기에 담긴 항목',kids(o).sort((a,b)=>a.s-b.s));
  const names=String(o.rel||'').split(';').map(s=>s.trim()).filter(Boolean);
  if(names.length)c.append(mk('h3','','관련 항목'),...names.map(s=>{const f=ALL.filter(a=>a!==o&&s.startsWith(a.key)).sort((a,b)=>b.key.length-a.key.length)[0];const m=f&&s.slice(f.key.length).trim();if(!f)return mk('p','',s);const r=row(f);if(m)r.lastChild.textContent+=' '+m;return r}));
  const E=o.e??o.s,g=a=>Math.max(0,a.s-E,o.s-(a.e??a.s)),r=o.s<1900?25:3;
  sect('같은 무렵, 다른 분야',ALL.filter(a=>a.lane!==o.lane&&!o.eras.includes(a.key)&&!a.eras.includes(o.key)&&g(a)<=r).sort((a,b)=>g(a)-g(b)||Math.abs(a.s-o.s)-Math.abs(b.s-o.s)).slice(0,6));
  c.hidden=false;c.scrollTop=0;mark();
}
function close(){sel=null;$('card').hidden=true;mark()}
function toggle(i){const v=shown(),m=maxLanes(chart.clientWidth),y=nowYear();
  if(v.includes(i)){if(v.length<2)return;on=on.filter(k=>v.includes(k)&&k!==i)}else{on=on.filter(k=>v.includes(k));if(on.length>=m)on.shift();on.push(i)}
  store.set('lanes',on);draw();$('lane'+i).focus();keep(y)}
function nowYear(){const y=$('bar').getBoundingClientRect().bottom-chart.getBoundingClientRect().top+24;let a=Y.a,b=Y.b;while(b-a>.5){const m=(a+b)/2;Y(m)<y?a=m:b=m}return Math.round(a)}
function keep(v){if(v>Y.a)scrollTo(0,chart.getBoundingClientRect().top+scrollY+Y(v)-$('bar').offsetHeight-24)}
function now(){const n=$('now');if(n)n.textContent=ylab(nowYear())}
function boot(raw){parse(raw);
  draw();
  const ys=[...new Set([Y.a,1600,1700,1800,1850,1900,1920,1940,1960,1970,1980,1990,2000,2010])];
  $('jump').replaceChildren(new Option('연도 이동',''),...ys.filter(v=>v>=Y.a&&v<Y.b||v===Y.a).map(v=>new Option(ylab(v)+'년',v)));
  $('foot').textContent='1900년 이후는 항목이 많아 시간 간격을 더 넓게 그렸습니다.'+(HIDE.length?' '+HIDE.map(h=>'“'+h.name+'”').join(', ')+'은 한 세기를 모두 덮어서 칸으로 그리지 않았습니다.':'');
  if(sel){const k=sel.key,e=sel.era;sel=null;const o=ALL.find(a=>a.key===k&&!!a.era===!!e);o?pick(o):close()}}
const say=t=>$('status').textContent=ALL.length+'개 항목 · '+t;
$('q').oninput=e=>{q=e.target.value.trim();const h=mark();$('n').hidden=!q;$('n').textContent=q?h.size+'개':''};
$('q').onkeydown=e=>{if(e.key==='Enter'&&q){const h=[...mark()].sort((a,b)=>a.s-b.s);if(!h.length)return;const i=h.indexOf(sel);sel=null;go(h[(i+1)%h.length])}};
$('jump').onchange=e=>{if(e.target.value!=='')jump(+e.target.value);e.target.value=''};
$('zoom').value=String(zoom).replace('0.','.');
$('zoom').onchange=e=>{const y=nowYear();zoom=+e.target.value;store.set('zoom',zoom);draw();keep(y)};
addEventListener('keydown',e=>{if(e.key==='Escape')close()});
let tk=0;addEventListener('scroll',()=>{if(!tk)tk=requestAnimationFrame(()=>{tk=0;now()})},{passive:true});
boot(SNAP);say(SNAP.savedAt+'에 저장한 내용');
const barRO=new ResizeObserver(()=>document.documentElement.style.setProperty('--top',$('bar').offsetHeight+'px'));barRO.observe($('bar'));
let lastW=chart.clientWidth;const chRO=new ResizeObserver(()=>{const w=chart.clientWidth;if(Math.abs(w-lastW)>1){const y=nowYear();lastW=w;draw();keep(y)}});chRO.observe(chart);
document.fonts?.ready.then(()=>draw());
// 구글 시트의 "웹에 게시" CSV를 읽어 최신 내용으로 바꾼다. 실패하면 data.js의 저장본을 그대로 쓴다.
function csv(t){const rows=[];let row=[],c='',inq=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(inq){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else inq=false}else c+=ch}
    else if(ch==='"')inq=true;else if(ch===','){row.push(c);c=''}
    else if(ch==='\n'){row.push(c);rows.push(row);row=[];c=''}else if(ch!=='\r')c+=ch}
  if(c||row.length){row.push(c);rows.push(row)}return rows}
async function load(url,need){const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw Error(res.status);
  const v=csv((await res.text()).replace(/^\uFEFF/,''));if(!need.every(k=>v[0]?.includes(k)))throw Error('열 이름이 다름');return v}
(async()=>{
  if(!CFG.itemsCsv||!CFG.erasCsv)return;
  const got={items:await load(CFG.itemsCsv,['제목','시작연도']),eras:await load(CFG.erasCsv,['이름','시작연도'])};
  const y=nowYear(),s=scrollY;boot(got);if(s>200)keep(y);say('구글 시트와 연결됨');
})().catch(e=>{console.warn('시트 불러오기 실패:',e);boot(SNAP);say('시트를 불러오지 못해 '+SNAP.savedAt+'에 저장한 내용을 보여줍니다')});
}
