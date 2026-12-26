{
const CFG=window.TIMELINE_CONFIG||{},SNAP=window.TIMELINE_SNAPSHOT;
// 세로줄 9개와, 그것을 묶는 분야 6개. 음악만 안에서 네 줄로 나뉜다.
const LANES=['한국사','세계사','클래식','락','전자음악','기타 음악','영화','사상','기타'],W=[1.9,2.35,1.5,1.85,1.1,1.1,1.1,1.1,1.1];
const GROUPS=[['🇰🇷','한국사',[0]],['🌍','세계사',[1]],['🎵','음악',[2,3,4,5]],['🎬','영화',[6]],['💡','사상',[7]],['🎨','기타',[8]]];
const G=[0,1,2,2,2,2,3,4,5],col=i=>`var(--k${G[i]})`;
const $=i=>document.getElementById(i),chart=$('chart');
const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('tl-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('tl-'+k,JSON.stringify(v))}catch{}}};
const split=s=>String(s||'').split(',').map(v=>v.trim()).filter(Boolean);
const num=v=>v===''||v==null||isNaN(+v)?null:+v;
const clean=s=>s.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu,'').replace(/\((?=[^)]*~)[\d.~\s]+\)/g,'').replace(/\s+/g,' ').trim();
const brief=s=>s.replace(/\s*\([A-Za-z][^)]*\)/g,'');
const ylab=v=>v<0?'기원전 '+-v:String(v);
const span=o=>ylab(o.s)+(o.e!=null&&o.e!==o.s?'–'+ylab(o.e):o.era&&o.e==null?'–':'');
const MEDIA=window.TIMELINE_MEDIA||{};
const norm=s=>brief(clean(s)).replace(/\s+/g,' ').trim();
const MKEY=Object.fromEntries(Object.entries(MEDIA).map(([k,v])=>[norm(k),v]));
const EM=window.TIMELINE_EMOJI;
const LEMO=['🇰🇷','🌍','🎻','🎸','🎛️','🎷','🎬','💡','🎨'];
const media=o=>MKEY[norm(o.key)]||MKEY[o.name]||{};
const rule=o=>(o.sub&&EM.detail.find(r=>r[2].test(o.sub)))||EM.detail.find(r=>r[3].test(o.name))||EM.kind.find(r=>r[2].test(o.type))||(o.era?EM.era:EM.event);
const PICK=Object.entries(EM.pick);
const emo=o=>(PICK.find(([k])=>o.name.includes(k))||rule(o))[+PICK.some(([k])=>o.name.includes(k))];
// 이모지는 시대·사조에만 붙인다. 개별 사건과 작품은 이름만 쓴다
// 클래식 작품은 작곡가를 제목 앞에 붙인다. 제목이 작곡가 이름으로 시작하면 한 번만 쓴다
const title=o=>o.by?o.by+', '+(o.name.startsWith(o.by+' ')?o.name.slice(o.by.length+1):o.name):o.name;
const lab=o=>(o.era?emo(o)+' ':'')+brief(title(o));
// 연도 옆에 쓰는 지역. 맨 앞 지역만 쓴다. 모두 한국인 한국사 칼럼에서는 뺀다
const land=o=>{const c=split(o.region)[0];return c&&c!=='기타'&&o.lane!==0?' · '+c:''};
const urls=o=>String(o.url||'').split(/\s+/).filter(u=>/^https:\/\//.test(u));
const ytId=u=>{try{const x=new URL(u),h=x.hostname.replace(/^(www|m|music)\./,'');const id=h==='youtu.be'?x.pathname.slice(1).split('/')[0]:h==='youtube.com'?(x.searchParams.get('v')||(x.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)||[])[1]):'';return /^[\w-]{11}$/.test(id||'')?id:null}catch{return null}};
const video=o=>urls(o).map(ytId).find(Boolean);
const wiki=u=>{try{const x=new URL(u),m=x.hostname.match(/^([a-z-]+)\.(?:m\.)?wikipedia\.org$/);return m&&x.pathname.startsWith('/wiki/')?`https://${m[1]}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(decodeURIComponent(x.pathname.slice(6)))}`:null}catch{return null}};
const PIC=new Map();
// 대표 사진: 시트의 유튜브 → 시트의 위키백과 → 미리 골라 둔 사진
function pic(o){
  if(PIC.has(o))return PIC.get(o);
  const id=video(o),w=urls(o).find(wiki),m=media(o),base=m.img?{src:m.img,page:m.page,pos:m.pos}:null;
  const p=id?Promise.resolve({src:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,yt:id}):
    w?fetch(wiki(w)).then(r=>r.ok?r.json():null).then(d=>d?.thumbnail?.source?{src:d.thumbnail.source,page:w}:base).catch(()=>base):Promise.resolve(base);
  PIC.set(o,p);return p}
let ALL=[],HIDE=[],LINKS=[],POS=new Map(),lines=store.get('lines',true),on=store.get('lanes2',null),zoom=+store.get('zoom',1),sel=null,q='',Y=v=>v,nodes=new Map();
if(!Array.isArray(on)||!on.length)on=[8,7,6,5,4,3,0,2,1]; // 화면이 좁으면 뒤쪽부터 보여준다

function parse(raw){
  const rows=t=>{const h=t[0];return t.slice(1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]??''])))};
  const hist=reg=>split(reg)[0]==='한국'?0:1,MUS={'클래식':2,'락':3,'전자음악':4};
  // 음악의 세부 분야: 세부유형 → 제목 → 속한 사조(사조면 담긴 항목) 순서로 찾고, 없으면 기타 음악
  const genre=(sub,name)=>{if(/^기타/.test(sub))return 5;const m=EM.detail.filter(d=>MUS[d[1]]||d[1]==='재즈');const f=(sub&&m.find(d=>d[2].test(sub)))||m.find(d=>d[3].test(name));return f?MUS[f[1]]??5:null};
  const lane=(type,sub,name,reg,near)=>type==='음악'?genre(sub,name)??near.find(i=>G[i]===2)??5:type==='영화'?6:type==='철학'?7:/문학|미술/.test(type)?8:
    type==='인물'?(/음악|작곡|가수|연주|밴드/.test(sub)?genre('',name)??near.find(i=>G[i]===2)??5:/영화|감독|배우/.test(sub)?6:/철학|사상/.test(sub)?7:/미술|화가|문학|작가|시인|건축/.test(sub)?8:near[0]??hist(reg)):hist(reg);
  const raws=rows(raw.items);
  // 시대·사조의 분야는 "음악(락)"처럼 괄호 안에 장르를 적는다. "음악"만 적혀 있으면 이름으로 짐작한다.
  const field=v=>{const m=String(v).match(/^(.*?)\s*[(（]\s*(.*?)\s*[)）]?\s*$/);return m?[m[1].trim(),m[2]]:[String(v).trim(),'']};
  const eras=rows(raw.eras).filter(r=>r['이름']&&num(r['시작연도'])!=null).map(r=>({era:true,key:r['이름'],name:clean(r['이름']),kind:[r['구분'],r['분야']].filter(Boolean).join(' · '),type:field(r['분야'])[0],sub:field(r['분야'])[1],s:num(r['시작연도']),e:num(r['종료연도']),lane:lane(...field(r['분야']),clean(r['이름']),r['지역'],raws.filter(i=>i['유형']==='음악'&&split(i['시대·사조']).includes(r['이름'])).map(i=>genre(i['세부유형'],i['제목'])).filter(v=>v!=null)),region:r['지역'],sum:r['핵심 특징'],rel:r['관련 항목'],note:r['상세노트'],url:r['URL'],eras:[]}));
  const items=raws.filter(r=>r['제목']&&num(r['시작연도'])!=null).map(r=>({key:r['제목'],name:clean(r['제목']),type:r['유형'],sub:r['세부유형'],kind:[r['유형'],r['세부유형']].filter(Boolean).join(' · '),s:num(r['시작연도']),e:num(r['종료연도']),lane:lane(r['유형'],r['세부유형'],clean(r['제목']),r['지역'],split(r['시대·사조']).map(k=>eras.find(e=>e.key===k)?.lane).filter(v=>v!=null)),region:r['지역'],sum:r['요약'],by:(String(r['요약']).match(/^\s*작곡가\s*:\s*([^·]+)/)||[])[1]?.trim(),rel:r['관련 항목'],note:r['상세노트'],url:r['URL'],eras:split(r['시대·사조'])}));
  HIDE=eras.filter(e=>/개관/.test(e.name));
  ALL=[...eras.filter(e=>!HIDE.includes(e)),...items];
  if(!ALL.length)throw Error('empty');
  // 관련 항목: "제목 (이유); 제목 (이유)". 한쪽에만 적어도 양쪽을 잇는다. 이모지, (~1945), 영어 병기는 빼고 적어도 찾는다
  const plain=t=>t.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu,'').replace(/\s+/g,' ').trim();
  const names=ALL.flatMap(o=>[...new Set([plain(o.key),o.name,brief(o.name)])].map(n=>[n,o])).sort((a,b)=>b[0].length-a[0].length);
  LINKS=[];
  ALL.forEach(o=>{o.lost=[];String(o.rel||'').split(';').map(plain).filter(Boolean).forEach(t=>{
    const f=names.find(([n,a])=>a!==o&&t.startsWith(n)&&/^\s*($|[(（])/.test(t.slice(n.length)));
    if(!f)return o.lost.push(t);
    if(!LINKS.some(l=>l.a===f[1]&&l.b===o||l.a===o&&l.b===f[1]))LINKS.push({a:f[1],b:o,why:t.slice(f[0].length).trim()})})});
}
const linked=o=>LINKS.filter(l=>l.a===o||l.b===o).map(l=>({o:l.a===o?l.b:l.a,why:l.why})).sort((a,b)=>a.o.s-b.o.s);
// 연결선: 보이는 칼럼에 있는 항목끼리 점선으로 잇는다. 시대·사조는 띠에서 상대와 가장 가까운 높이에 잇는다
function wires(){
  $('wires')?.remove();chart.classList.remove('wired');LINKS.forEach(l=>l.el=null);
  const b=$('link');b.setAttribute('aria-pressed',lines&&LINKS.length>0);b.disabled=!LINKS.length;b.title=LINKS.length?'서로 연결된 항목을 점선으로 잇기':'아직 연결이 없어요. 시트의 "관련 항목"에 적으면 나타납니다.';
  if(!LINKS.length)return;
  const N='http://www.w3.org/2000/svg',v=document.createElementNS(N,'svg');v.id='wires';v.setAttribute('aria-hidden','true');
  LINKS.forEach(l=>{const a=POS.get(l.a),b=POS.get(l.b);if(!a||!b)return;
    const at=(p,t)=>p.y1==null?p.y:Math.max(p.y+8,Math.min(p.y1-10,t.y)),y=at(a,b),z=at(b,a),d=z-y,near=Math.abs(a.x-b.x)<24;
    const bow=near?Math.min(70,18+Math.abs(d)*.12):0,e=document.createElementNS(N,'path');
    e.setAttribute('d',near?`M${a.x} ${y}C${a.x+bow} ${y+d*.25} ${b.x+bow} ${z-d*.25} ${b.x} ${z}`:Math.abs(d)<30?`M${a.x} ${y}Q${(a.x+b.x)/2} ${Math.min(y,z)-22} ${b.x} ${z}`:`M${a.x} ${y}C${a.x} ${y+d*.55} ${b.x} ${z-d*.55} ${b.x} ${z}`);
    v.append(e);l.el=e});
  chart.append(v);chart.classList.toggle('wired',lines);
}
// 선 위에 이유를 적는다. 연결선을 켜면 모두, 항목을 가리키거나 누르면 그 항목의 것만 보여준다. 다른 글자를 가리지 않는 자리를 고른다
const words=p=>[...(p.querySelector('small')?.childNodes||[]),...p.childNodes].filter(n=>n.textContent.trim()&&n.nodeName!=='SMALL').flatMap(n=>{const r=document.createRange();r.selectNodeContents(n);return[...r.getClientRects()]});
function captions(){
  chart.querySelectorAll('.cap').forEach(e=>e.remove());const me=q?null:peeked||sel;if(!me&&(!lines||q))return;
  const use=LINKS.filter(l=>l.el&&l.why&&(!me||l.a===me||l.b===me));if(!use.length)return;
  const c=chart.getBoundingClientRect(),top=$('bar').getBoundingClientRect().bottom+4,box=e=>e.getBoundingClientRect(),hit=(a,b)=>a.left<b.right+3&&b.left<a.right+3&&a.top<b.bottom+1&&b.top<a.bottom+1;
  const hard=me?[tip,$('card')].filter(e=>!e.hidden).map(box):[],text=[...[...chart.querySelectorAll(me?'.p.on':'.p')].flatMap(words),...[...chart.querySelectorAll('.dot')].map(box)],rest=[...(me?[...chart.querySelectorAll('.p:not(.on)')].flatMap(words):[]),...[...chart.querySelectorAll('.band')].map(box)];
  use.forEach(l=>{
    const e=mk('div','cap'+(me?'':' soft'),l.why.replace(/^[(（]\s*|\s*[)）]$/g,'')),n=l.el.getTotalLength();chart.append(e);const w=e.offsetWidth,h=e.offsetHeight;let best=null;
    // 선의 가운데부터 양끝으로, 자리가 없으면 선 바로 옆이나 위아래도 찾는다
    for(const [dx,dy,far] of [[0,0,0],[w/2+6,0,.5],[-w/2-6,0,.5],[0,-h/2-5,.5],[0,h/2+5,.5],[w/2+6,-h,.8],[w/2+6,h,.8],[-w/2-6,-h,.8],[-w/2-6,h,.8]])for(let k=0;k<=36;k++){
      const t=.5+(k%2?1:-1)*Math.ceil(k/2)*.025,p=l.el.getPointAtLength(n*t),x=Math.max(0,Math.min(c.width-w,p.x+dx-w/2)),y=p.y+dy-h/2,b={left:c.left+x,right:c.left+x+w,top:c.top+y,bottom:c.top+y+h};
      if(me&&(b.top<top||b.bottom>innerHeight-4)||hard.some(o=>hit(b,o)))continue;
      const bad=text.filter(o=>hit(b,o)).length*10+rest.filter(o=>hit(b,o)).length+far+k*.02;if(!best||bad<best.bad)best={x,y,b,bad}}
    if(!best||best.bad>=10)return e.remove();
    e.style.left=best.x+'px';e.style.top=best.y+'px';hard.push(best.b)});
}
const kids=o=>ALL.filter(i=>i.eras.includes(o.key));
function scale(){
  const lo=Math.min(...ALL.map(o=>o.s)),hi=Math.max(...ALL.map(o=>o.e??o.s))+4;
  const seg=[[1600,1.1],[1900,2.8],[1940,12],[Infinity,27]],a=Math.floor(lo/50)*50;
  Y=v=>{let y=0,p=a;for(const[b,k]of seg){const end=Math.min(v,b);if(end>p){y+=(end-p)*k;p=end}if(v<=b)break}return y*zoom+18};
  Y.a=a;Y.b=hi;Y.k=v=>seg.find(s=>v<s[0])[1]*zoom;
}
function maxLanes(w){return w<560?2:w<800?4:w<1060?6:9}
const has=i=>ALL.some(o=>o.lane===i);
// 칼럼 순서. 저장된 값이 LANES와 맞지 않으면 처음 순서를 쓴다
const BASE=LANES.map((_,i)=>i);let ORD=store.get('order',null);
if(!Array.isArray(ORD)||ORD.length!==BASE.length||!BASE.every(i=>ORD.includes(i)))ORD=[...BASE];
function shown(){const m=maxLanes(chart.clientWidth);let l=on.filter(has);if(!l.length)l=LANES.map((_,i)=>i).filter(has);return l.slice(-m).sort((a,b)=>ORD.indexOf(a)-ORD.indexOf(b))}
const OF=new WeakMap(); // 화면 요소 → 항목
function put(o,el){OF.set(el,o);el.onclick=()=>pick(o);el.onfocus=()=>{if(el.matches(':focus-visible')){const b=el.getBoundingClientRect();peek(o,{clientX:b.right,clientY:b.top},0)}};el.onblur=()=>unpeek();(nodes.get(o)||nodes.set(o,[]).get(o)).push(el);return el}

// 사건은 실제 연도에 점을 찍는다. 가까운 것끼리는 옆으로 나란히 놓고, 옆에도 자리가 없을 때만 글자를 아래로 내린다.
function scatter(list,L,right,left){
  const T=[],B=[],D=[],done=[],G=12; // 글자, 기간 선, 점과 세로선이 차지한 자리
  const hit=(a,l)=>l.filter(b=>a[0]<b[1]&&b[0]<a[1]&&a[2]<b[3]&&b[2]<a[3]);
  list.sort((a,b)=>a.s-b.s||(a.e??a.s)-(b.e??b.s)).forEach((o,i)=>{
    const y=Y(o.s),y2=o.e>o.s?y+Math.max(6,Y(o.e)-y):y,p=put(o,mk('button','p',lab(o))),yr=mk('small','',span(o)),tag=land(o);
    if(tag)yr.append(' · ',mk('span','',tag.slice(3)));p.prepend(yr);L.append(p);
    const size=w=>{p.style.width=typeof w==='number'?w+'px':w;return[Math.ceil(p.getBoundingClientRect().width),p.offsetHeight]};
    const x0=left(y-10,Math.max(y+60,y2)),room=right-x0,full=size('max-content')[0]+1,least=Math.max(74,size('min-content')[0]+1);
    // 다음 항목이 글자에 닿을 만큼 가까울 때만 자리를 반으로 나눈다
    const next=list[i+1],near=next&&Y(next.s)-y<size(Math.min(full,room))[1]+1;
    const cap=Math.min(full,near&&room>=150?Math.max(least,room/2):room),widths=[...new Set([cap,Math.min(cap,Math.max(least,room/2)),Math.min(cap,least)])];
    // 점 주변(세로선 포함)은 남의 글자를, 글자는 남의 글자와 선을 피한다
    const bad=(x,w,h,top,strict)=>[...hit([x+G,x+w,top,top+h],[...T,...B,...D]),...hit([x-1,x+G-2,y-5,Math.max(y2,top>y-6?top+18:y+5)],strict?[...T,...B]:T)];
    const xs=[...new Set([x0,...done.filter(d=>d.x>=x0).map(d=>d.x),...[...T,...B].filter(b=>b[1]>x0&&b[3]>y-14&&b[2]<y+90).map(b=>b[1]+5)])].filter(x=>x>=x0).sort((a,b)=>a-b);
    let best=null;
    for(const w of widths){const h=size(w)[1],x=xs.find(x=>x+w<=right+.5&&!bad(x,w,h,y-10,true).length);if(x!=null){best={x,w,h,top:y-10};break}}
    if(!best)for(const x of new Set([...xs,...done.map(d=>d.x)]))for(const v of widths){const w=Math.min(v,right-x);if(w<Math.min(least,room)-.5)continue;const h=size(w)[1];let top=y-10,ok=false;
      for(let k=0;k<40;k++){const b=bad(x,w,h,top,false);if(!b.length){ok=true;break}const n=Math.max(...b.map(v=>v[3]))+.5;if(n<=top)break;top=n}
      if(ok&&x>=left(y-10,top+h-2)&&(!best||top<best.top-1))best={x,w,h,top}}
    if(!best){const w=Math.min(cap,room);best={x:x0,w,h:size(w)[1],top:Math.max(y-10,...T.map(b=>b[3]))}}
    const {x,w,h,top}=best;T.push([x+G,x+w,top,top+h+1]);if(y2>y)B.push([x-1,x+9,y,y2]);D.push([x-1,x+G-2,y-5,top>y-6?top+18:y+5]);
    done.push({o,p,x,w,h,top,y,y2})});
  done.forEach(r=>{POS.set(r.o,{x:L.offsetLeft+L.clientLeft+r.x+4.5,y:r.y});
    // 오른쪽이 비어 있으면 글자를 넓게 편다
    const lim=Math.min(right,...[...T,...B,...D].filter((b,k)=>b[0]>r.x+r.w-1&&b[2]<r.top+r.h&&b[3]>r.top).map(b=>b[0]-3));
    r.p.style.cssText=`left:${r.x}px;top:${r.top}px;width:${Math.max(r.w,Math.min(lim-r.x,240))}px`;
    const line=(c,x,y,h,w)=>{const u=mk('i',c);u.style.cssText=`left:${x}px;top:${y}px;height:${h}px`+(w?`;width:${w}px`:'');L.append(u)};
    // 여러 해 이어진 사건은 점 아래로 기간만큼 선을 긋는다
    if(r.y2>r.y)line('dur',r.x+2,r.y,r.y2-r.y);
    line('dot',r.x,r.y-4,9);
    if(r.top>r.y-6)line('stem',r.x+4,r.y,r.top-r.y+18);});
  return Math.max(0,...done.map(r=>Math.max(r.top+r.h+4,r.y2)));
}
let UW=store.get('w',{})||{},LW={}; // 사용자가 바꾼 비율, 지금 그려진 너비(px)
// 사건 없이 시대만 있는 칼럼은 좁게 둔다
const wt=i=>+UW[i]>0?+UW[i]:ALL.some(o=>o.lane===i&&!o.era)?W[i]:.98;
function draw(){
  nodes=new Map();POS=new Map();chart.replaceChildren();scale();
  const vis=shown(),total=chart.clientWidth,rail=total<560?42:56;
  const sum=vis.reduce((a,i)=>a+wt(i),0),cw=vis.map(i=>(total-rail)*wt(i)/sum);LW=Object.fromEntries(vis.map((i,n)=>[i,cw[n]]));
  $('heads').style.gridTemplateColumns=rail+'px '+cw.map(v=>v+'px').join(' ');
  $('heads').replaceChildren(Object.assign(mk('div'),{id:'now'}),...vis.map((i,n)=>{const e=mk('div','l',LEMO[i]+' '+LANES[i]);e.style.setProperty('--c',col(i));e.dataset.i=i;e.tabIndex=0;e.title='끌어서 칼럼 옮기기 · 두 번 누르면 처음 순서로';e.setAttribute('role','group');e.setAttribute('aria-label',LANES[i]+' 칼럼, 왼쪽·오른쪽 화살표 키로 옮기기');
    if(n<vis.length-1){const g=mk('span','grip');g.dataset.a=i;g.dataset.b=vis[n+1];g.tabIndex=0;g.title='끌어서 너비 조절 · 두 번 누르면 처음 너비로';g.setAttribute('role','separator');g.setAttribute('aria-orientation','vertical');g.setAttribute('aria-label',LANES[i]+' 칼럼 너비');e.append(g)}return e}));
  const btn=(id,emoji,name,ids,c)=>{const b=mk('button',c,name),any=ids.some(has);b.prepend(mk('span','e',emoji+' '));b.id=id;b.style.setProperty('--c',col(ids[0]));b.setAttribute('aria-pressed',ids.some(i=>vis.includes(i)));
    if(!any){b.disabled=true;b.title='아직 항목이 없어요. 시트에 추가하면 나타납니다.'}b.onclick=()=>toggle(ids,id);return b};
  $('lanes').replaceChildren(...GROUPS.flatMap(([e,n,ids],g)=>[btn('g'+g,e,n,ids,''),...(ids.length>1&&ids.some(i=>vis.includes(i))?ids.map(i=>btn('lane'+i,LEMO[i],LANES[i],[i],'sub')):[])]));
  let x=rail,bottom=Y(Y.b);
  const lanesEl=vis.map((i,n)=>{const l=mk('div','lane');l.style.cssText=`left:${x}px;width:${cw[n]}px;--c:${col(i)}`;x+=cw[n];chart.append(l);return l});
  const steps=[1,2,5,10,20,50,100,200,500];let last=-99;
  for(let v=Y.a;v<=Y.b;){const st=steps.find(s=>s*Y.k(v)>=(total<560?70:58))||500;v=Math.ceil(v/st)*st;if(v>Y.b)break;
    if(Y(v)-last>30){const t=mk('div','tick'+(v%100===0?' big':''));t.style.top=Y(v)+'px';t.append(mk('span','',ylab(v)));chart.append(t);last=Y(v)}v+=st}
  vis.forEach((li,n)=>{
    // 시대·사조는 왼쪽의 얇은 띠와 칼럼 전체의 옅은 배경으로, 사건은 그 위에 그린다
    const L=lanesEl[n],mine=ALL.filter(o=>o.lane===li),cwid=cw[n]-2,small=total<560,rw=small?22:28;
    const cols=[],rails=mine.filter(o=>o.era).sort((a,b)=>a.s-b.s||(b.e??b.s)-(a.e??a.s)).map(o=>{
      const y0=Y(o.s),y1=Math.max(Y(o.e??o.s+3),y0+42);let c=cols.findIndex(e=>e<=y0+.5);if(c<0)c=cols.length;cols[c]=y1;
      const wash=mk('div','wash');wash.style.cssText=`top:${y0}px;height:${y1-y0-2}px`;L.append(wash);return{o,y0,y1,c,wash}});
    rails.forEach(({o,y0,y1,c,wash})=>{const b=mk('div','band'+(o.e==null?' open':''));b.wash=wash;
      b.style.cssText=`left:${c*rw+2}px;width:${rw-3}px;top:${y0}px;height:${y1-y0-2}px`;POS.set(o,{x:L.offsetLeft+L.clientLeft+c*rw+2+(rw-3)/2,y:y0,y1});OF.set(b,o);b.onclick=e=>{if(e.target===b)pick(o)};
      const t=put(o,mk('button','t')),v=mk('span'),yr=mk('small','',span(o));v.append(...lab(o).split(/([가-힣]+)/).filter(Boolean).map(k=>/[가-힣]/.test(k)?mk('b','',k):k),yr);t.append(v);t.setAttribute('aria-label',o.name+' '+span(o));t.style.maxHeight=y1-y0-2+'px';
      b.append(t);L.append(b);if(v.scrollHeight>v.clientHeight+1)yr.remove();bottom=Math.max(bottom,y1)});
    const pad=small?5:9,pts=mine.filter(o=>!o.era);
    const left=(a,b)=>Math.max(0,...rails.filter(r=>r.y0<b&&r.y1>a).map(r=>r.c+1))*rw+pad;
    if(pts.length)bottom=Math.max(bottom,scatter(pts,L,cwid-1,left));
  });
  chart.style.height=bottom+30+'px';wires();mark();now();
}
const SEL=()=>sel;
function mark(){
  let hit=null;
  if(q){const s=q.toLowerCase();hit=new Set(ALL.filter(o=>[o.name,o.region,o.sum,o.kind,...o.eras].join(' ').toLowerCase().includes(s)))}
  else if(sel||peeked){const sel=peeked||SEL();hit=new Set([sel,...kids(sel),...linked(sel).map(l=>l.o),...ALL.filter(e=>e.era&&sel.eras.includes(e.key))])}
  chart.classList.toggle('dim',!!hit);const me=q?null:peeked||sel;
  LINKS.forEach(l=>l.el?.classList.toggle('hot',!!me&&(l.a===me||l.b===me)));
  nodes.forEach((els,o)=>els.forEach(el=>{el.classList.toggle('on',!!hit?.has(o));el.classList.toggle('sel',o===sel);if(el.className.startsWith('t')){const v=!!hit?.has(o)||!!hit&&kids(o).some(k=>hit.has(k)&&k.lane===o.lane);[el.parentNode,el.parentNode.wash].forEach(b=>b.classList.toggle('on',v))}}));
  captions();
  return hit;
}
function go(o){
  if(!shown().includes(o.lane)){on=on.filter(i=>i!==o.lane).concat(o.lane);store.set('lanes2',on);draw()}
  jump(o.s);pick(o);
}
function jump(v){const t=chart.getBoundingClientRect().top+scrollY+Y(v)-$('bar').offsetHeight-24;scrollTo(0,t)}
let ptimer=0,peeked=null,px=0,py=0;
const tip=$('tip');
function place(x,y){px=x;py=y;if(tip.hidden)return;const w=tip.offsetWidth,h=tip.offsetHeight,top=$('bar').getBoundingClientRect().bottom+8;
  tip.style.left=(x+18+w>innerWidth-8?Math.max(8,x-w-18):x+18)+'px';tip.style.top=Math.max(top,Math.min(y-30,innerHeight-h-8))+'px'}
function peek(o,e,wait=90){clearTimeout(ptimer);px=e.clientX;py=e.clientY;ptimer=setTimeout(()=>showTip(o),peeked?0:wait)}
function unpeek(){clearTimeout(ptimer);ptimer=setTimeout(()=>{peeked=null;tip.hidden=true;mark()},60)}
function photo(box,o,cls){pic(o).then(p=>{if(!p)return box.remove();const im=new Image();im.alt='';im.referrerPolicy='no-referrer';im.className=cls||'';im.onload=()=>{box.replaceChildren(im,...(p.yt?[mk('b','play','▶')]:[]));box.classList.add('ok');if(box.closest('#tip'))place(px,py)};im.onerror=()=>{box.remove()};if(p.pos)im.style.objectPosition=p.pos;im.src=p.src})}
function showTip(o){
  if(sel===o&&!$('card').hidden){peeked=null;tip.hidden=true;mark();return}
  peeked=o;tip.style.setProperty('--c',col(o.lane));
  const ph=mk('div','ph',o.era?emo(o):''),tx=mk('div','tx'),k=o.era?kids(o).length:0;
  tx.append(mk('small','',[span(o),o.region].filter(Boolean).join(' · ')),mk('strong','',lab(o)));
  if(o.sum)tx.append(mk('p','',o.sum));
  if(k)tx.append(mk('em','',`담긴 항목 ${k}개`));
  tip.replaceChildren(ph,tx);tip.hidden=false;place(px,py);photo(ph,o);mark();
}
function row(o){const b=mk('button','go');b.style.setProperty('--c',col(o.lane));b.append(mk('i'),mk('b','',span(o)),mk('span','',lab(o)));b.onclick=()=>go(o);return b}
function link(u,t){const a=mk('a','',t);a.href=u;a.target='_blank';a.rel='noopener';return a}
function pick(o){
  clearTimeout(ptimer);peeked=null;tip.hidden=true;
  if(sel===o&&!$('card').hidden){close();return}
  sel=o;const c=$('card');c.style.setProperty('--c',col(o.lane));c.replaceChildren();
  const x=mk('button','','×');x.id='x';x.setAttribute('aria-label','닫기');x.onclick=close;
  const ph=mk('div','ph big',o.era?emo(o):'');photo(ph,o);
  c.append(x,ph,mk('h2','',(o.era?emo(o)+' ':'')+title(o)),mk('p','m',[span(o),o.kind,o.region].filter(Boolean).join(' · ')));
  if(o.sum)c.append(mk('p','',o.sum));
  const vid=video(o);
  if(vid){ph.classList.add('vid');ph.tabIndex=0;ph.setAttribute('role','button');ph.setAttribute('aria-label','영상 재생');
    ph.onclick=()=>{const f=mk('iframe');f.src=`https://www.youtube-nocookie.com/embed/${vid}?autoplay=1`;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.title=o.name+' 영상';f.referrerPolicy='strict-origin-when-cross-origin';ph.replaceWith(Object.assign(mk('div','ph big ok')));c.querySelector('.ph').append(f)};
    ph.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();ph.click()}}}
  const L=mk('p','links');if(/^https:\/\//.test(o.note))L.append(link(o.note,'📝 상세노트 열기'));
  urls(o).forEach(u=>{let h;try{h=new URL(u).hostname.replace('www.','')}catch{return}L.append(link(u,(ytId(u)?'▶️ ':'🔗 ')+h))});
  if(L.childNodes.length)c.append(L);
  const nav=mk('div','nav'),same=ALL.filter(a=>G[a.lane]===G[o.lane]).sort((a,b)=>a.s-b.s||(b.e??b.s)-(a.e??a.s)),ix=same.indexOf(o);
  [[-1,'← ','이전'],[1,'→ ','다음']].forEach(([d,a,t])=>{const n=same[ix+d],b=mk('button','',n?(d<0?a:'')+lab(n)+(d>0?' →':''):'');b.disabled=!n;if(!n)b.style.visibility='hidden';else{b.setAttribute('aria-label',t+': '+n.name);b.onclick=()=>go(n)}nav.append(b)});
  c.append(nav);
  const sect=(t,l)=>{if(l.length)c.append(mk('h3','',t),...l.map(row))};
  sect('속한 시대·사조',ALL.filter(e=>e.era&&o.eras.includes(e.key)));
  if(o.era)sect('여기에 담긴 항목',kids(o).sort((a,b)=>a.s-b.s));
  const rel=linked(o);
  if(rel.length||o.lost.length)c.append(mk('h3','','관련 항목'),...rel.map(l=>{const r=row(l.o);if(l.why)r.lastChild.append(mk('em','',' '+l.why));return r}),...o.lost.map(t=>mk('p','',t)));
  const E=o.e??o.s,g=a=>Math.max(0,a.s-E,o.s-(a.e??a.s)),r=o.s<1900?25:3;
  sect('같은 무렵, 다른 분야',ALL.filter(a=>G[a.lane]!==G[o.lane]&&!o.eras.includes(a.key)&&!a.eras.includes(o.key)&&!rel.some(l=>l.o===a)&&g(a)<=r).sort((a,b)=>g(a)-g(b)||Math.abs(a.s-o.s)-Math.abs(b.s-o.s)).slice(0,6));
  pic(o).then(p=>{if(p&&!p.yt&&p.page&&sel===o){const a=link(p.page,'사진: 위키백과');a.className='src';c.append(a)}});
  c.hidden=false;c.scrollTop=0;c.classList.remove('in2');void c.offsetWidth;c.classList.add('in2');mark();
}
function close(){sel=null;$('card').hidden=true;mark()}
function toggle(ids,id){const v=shown(),y=nowYear(),cur=on.filter(k=>v.includes(k));
  const next=ids.some(i=>v.includes(i))?cur.filter(k=>!ids.includes(k)):[...cur,...ids.filter(has).reverse()];
  if(!next.length)return;on=next.slice(-maxLanes(chart.clientWidth));
  store.set('lanes2',on);draw();($(id)||$('g2')).focus();keep(y)}
function nowYear(){const y=$('bar').getBoundingClientRect().bottom-chart.getBoundingClientRect().top+24;let a=Y.a,b=Y.b;while(b-a>.5){const m=(a+b)/2;Y(m)<y?a=m:b=m}return Math.round(a)}
function keep(v){if(v>Y.a)scrollTo(0,chart.getBoundingClientRect().top+scrollY+Y(v)-$('bar').offsetHeight-24)}
function now(){const n=$('now');if(n)n.textContent=ylab(nowYear())}
function boot(raw){parse(raw);
  draw();
  const ys=[...new Set([Y.a,1600,1700,1800,1850,1900,1920,1940,1960,1970,1980,1990,2000,2010])];
  $('jump').replaceChildren(new Option('연도 이동',''),...ys.filter(v=>v>=Y.a&&v<Y.b||v===Y.a).map(v=>new Option(ylab(v)+'년',v)));
  const used=new Map(ALL.filter(o=>o.era).map(o=>[rule(o)[0],rule(o)[1]])),order=[...EM.detail,...EM.kind,EM.event,EM.era].map(r=>r[0]);
  $('legend').replaceChildren(...order.filter(e=>used.has(e)).map(e=>mk('span','',e+' '+used.get(e))));
  $('foot').textContent='1900년 이후는 항목이 많아 시간 간격을 더 넓게 그렸습니다.'+(HIDE.length?' '+HIDE.map(h=>'“'+h.name+'”').join(', ')+'은 한 세기를 모두 덮어서 칸으로 그리지 않았습니다.':'');
  if(sel){const k=sel.key,e=sel.era;sel=null;PIC.clear();const o=ALL.find(a=>a.key===k&&!!a.era===!!e);o?pick(o):close()}}
peeked=null;
const say=t=>$('status').textContent=ALL.length+'개 항목 · '+t;
$('q').oninput=e=>{q=e.target.value.trim();const h=mark();$('n').hidden=!q;$('n').textContent=q?h.size+'개':''};
$('q').onkeydown=e=>{if(e.key==='Enter'&&q){const h=[...mark()].sort((a,b)=>a.s-b.s);if(!h.length)return;const i=h.indexOf(sel);sel=null;go(h[(i+1)%h.length])}};
$('jump').onchange=e=>{if(e.target.value!=='')jump(+e.target.value);e.target.value=''};
$('zoom').value=String(zoom).replace('0.','.');
$('zoom').onchange=e=>{const y=nowYear();zoom=+e.target.value;store.set('zoom',zoom);draw();keep(y)};
$('link').onclick=()=>{lines=!lines;store.set('lines',lines);wires();mark()};
addEventListener('keydown',e=>{if(e.key==='Escape'){unpeek();close()}
  if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&sel&&!$('card').hidden&&!e.metaKey&&!e.altKey&&!e.ctrlKey&&!/INPUT|SELECT|IFRAME/.test(document.activeElement?.tagName))$('card').querySelectorAll('.nav button')[e.key==='ArrowLeft'?0:1]?.click()});
// 제목뿐 아니라 색칠된 블록 어디에 올려도 미리보기를 띄운다
let over=null;
chart.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'||drag||mv?.on)return;const o=OF.get(e.target.closest('.p,.t,.band'))||null;if(o===over)return;over=o;o?peek(o,e):unpeek()});
chart.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&over)place(e.clientX,e.clientY)});
chart.addEventListener('pointerleave',()=>{if(over){over=null;unpeek()}});
// 칼럼 너비: 제목 줄의 경계를 끌면 양옆 두 칼럼이 너비를 주고받는다
let drag=null,dragTick=0;
const MINW=64,resize=(a,b,px)=>{const [wa,wb]=[a,b].map(i=>LW[i]),sum=wt(a)+wt(b),all=wa+wb;if(all<MINW*2)return;const n=Math.max(MINW,Math.min(all-MINW,px));UW={...UW,[a]:sum*n/all,[b]:sum*(1-n/all)};draw()};
$('heads').addEventListener('pointerdown',e=>{const g=e.target.closest('.grip');if(!g)return;e.preventDefault();unpeek();drag={a:+g.dataset.a,b:+g.dataset.b,x:e.clientX,w:LW[+g.dataset.a],to:null};document.body.classList.add('drag')});
addEventListener('pointermove',e=>{if(!drag)return;drag.to=drag.w+e.clientX-drag.x;if(!dragTick)dragTick=requestAnimationFrame(()=>{dragTick=0;if(drag?.to!=null)resize(drag.a,drag.b,drag.to)})});
const drop=()=>{if(!drag)return;if(drag.to!=null){resize(drag.a,drag.b,drag.to);store.set('w',UW)}drag=null;document.body.classList.remove('drag')};
addEventListener('pointerup',drop);addEventListener('pointercancel',drop);
$('heads').addEventListener('dblclick',e=>{if(e.target.closest('.grip')){UW={};store.set('w',UW);draw()}});
$('heads').addEventListener('keydown',e=>{const g=e.target.closest('.grip');if(!g||!/^Arrow(Left|Right)$/.test(e.key))return;e.preventDefault();e.stopPropagation();const a=+g.dataset.a,b=+g.dataset.b;resize(a,b,LW[a]+(e.key==='ArrowLeft'?-20:20));store.set('w',UW);$('heads').querySelector(`.grip[data-a="${a}"]`)?.focus()});
// 칼럼 순서: 제목을 끌면 놓일 자리에 세로선이 보이고, 놓으면 그 자리로 옮긴다
let mv=null;
const ghost=mk('div'),slotEl=mk('div');ghost.id='ghost';slotEl.id='slot';ghost.hidden=slotEl.hidden=true;document.body.append(ghost,slotEl);
// slot은 지금 보이는 칼럼 사이의 자리 번호. 제자리면 false. 숨긴 칼럼은 원래 이웃 옆에 남는다
const move=(i,slot)=>{const vis=shown(),k=vis.indexOf(i);if(k<0||slot<0||slot>vis.length||slot===k||slot===k+1)return false;
  const rest=ORD.filter(v=>v!==i),at=slot>k?rest.indexOf(vis[slot-1])+1:rest.indexOf(vis[slot]);rest.splice(at,0,i);ORD=rest;store.set('order',ORD);draw();return true};
const endMove=()=>{if(!mv)return;mv=null;ghost.hidden=slotEl.hidden=true;document.body.classList.remove('move');document.querySelectorAll('.moving').forEach(e=>e.classList.remove('moving'))};
$('heads').addEventListener('pointerdown',e=>{const l=e.target.closest('.l');if(!l||e.target.closest('.grip')||e.button||!e.isPrimary)return;mv={i:+l.dataset.i,id:e.pointerId,x:e.clientX,on:false,slot:-1}});
addEventListener('pointermove',e=>{if(!mv||e.pointerId!==mv.id)return;
  if(!mv.on){if(Math.abs(e.clientX-mv.x)<6)return;mv.on=true;unpeek();try{$('heads').setPointerCapture(mv.id)}catch{}
    document.body.classList.add('move');ghost.textContent=LEMO[mv.i]+' '+LANES[mv.i];ghost.style.setProperty('--c',col(mv.i));ghost.hidden=false;
    const n=shown().indexOf(mv.i);$('heads').querySelectorAll('.l')[n]?.classList.add('moving');chart.querySelectorAll('.lane')[n]?.classList.add('moving')}
  const r=[...$('heads').querySelectorAll('.l')].map(l=>l.getBoundingClientRect()),k=shown().indexOf(mv.i);
  mv.slot=r.filter(b=>b.left+b.width/2<e.clientX).length;
  slotEl.hidden=mv.slot===k||mv.slot===k+1;
  slotEl.style.left=(mv.slot<r.length?r[mv.slot].left:r[r.length-1].right)-2+'px';slotEl.style.top=r[0].top+'px';
  ghost.style.left=Math.max(4,Math.min(innerWidth-ghost.offsetWidth-4,e.clientX-ghost.offsetWidth/2))+'px';ghost.style.top=r[0].top+4+'px'});
addEventListener('pointerup',e=>{if(!mv||e.pointerId!==mv.id)return;const {i,on,slot}=mv;endMove();if(on)move(i,slot)});
addEventListener('pointercancel',endMove);
addEventListener('keydown',e=>{if(e.key==='Escape'&&mv){e.stopImmediatePropagation();endMove()}},true);
$('heads').addEventListener('dblclick',e=>{if(e.target.closest('.l')&&!e.target.closest('.grip')){ORD=[...BASE];store.set('order',ORD);draw()}});
$('heads').addEventListener('keydown',e=>{if(!e.target.matches('.l')||!/^Arrow(Left|Right)$/.test(e.key)||e.metaKey||e.altKey||e.ctrlKey)return;e.preventDefault();e.stopPropagation();
  const i=+e.target.dataset.i,k=shown().indexOf(i);if(move(i,e.key==='ArrowLeft'?k-1:k+2))$('heads').querySelector(`.l[data-i="${i}"]`)?.focus()});
// 마우스가 가리키는 해를 가로줄로 보여준다
const line=mk('div');line.id='line';line.append(mk('span'));
const yearAt=y=>{let a=Y.a,b=Y.b;while(b-a>.05){const m=(a+b)/2;Y(m)<y?a=m:b=m}return Math.floor(a+.05)};
chart.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const y=e.clientY-chart.getBoundingClientRect().top;if(!line.isConnected)chart.append(line);line.style.top=y+'px';line.firstChild.textContent=ylab(yearAt(y));line.hidden=false});
chart.addEventListener('pointerleave',()=>{line.hidden=true});
addEventListener('scroll',()=>{line.hidden=true;if(peeked)unpeek()},{passive:true});
let tk=0;addEventListener('scroll',()=>{if(!tk)tk=requestAnimationFrame(()=>{tk=0;now();if(sel)captions()})},{passive:true});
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
// 주소가 같으면 구글이 예전 사본을 줄 때가 있어 매번 다른 값을 붙인다
async function load(url,need){const res=await fetch(url+'&t='+Date.now(),{cache:'no-store'});if(!res.ok)throw Error(res.status);
  const v=csv((await res.text()).replace(/^\uFEFF/,''));if(!need.every(k=>v[0]?.includes(k)))throw Error('열 이름이 다름');return v}
(async()=>{
  if(!CFG.itemsCsv||!CFG.erasCsv)return;
  const got={items:await load(CFG.itemsCsv,['제목','시작연도']),eras:await load(CFG.erasCsv,['이름','시작연도'])};
  const y=nowYear(),s=scrollY;boot(got);if(s>200)keep(y);say('구글 시트와 연결됨');
})().catch(e=>{console.warn('시트 불러오기 실패:',e);boot(SNAP);say('시트를 불러오지 못해 '+SNAP.savedAt+'에 저장한 내용을 보여줍니다')});
}
