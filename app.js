import{norm,stem,setData,setText,setLists,find,topicFor,topicNear}from'./search.js';
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let D={topics:[],episodes:[]},T={},sel=new Set(),view='find',limit=25,alt=false,textState='loading',by={},max=0,from=0,opened=new Set();
// How results are ordered, whether they include watched and hidden episodes, and which list the Watched tab shows.
let order='most',gone=false,shelf='watched';
// The episode page and keyword results sit on a trail, so Back returns to the exact screen and scroll position.
// `word` is a tapped keyword that opened a topic, kept so its definition can be shown there.
let kws={},defs={},runs=null,runsFailed=false,ep=0,kw=null,word='',trail=[];
// An episode is in at most one of these, as {n, at}. Either one keeps it out of results and counts.
const STORE={watched:'jre-watched-v1',hidden:'jre-hidden-v1'};
const saved=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch(e){return{}}};
const watched=saved(STORE.watched),hidden=saved(STORE.hidden),marks={watched,hidden};
const away=n=>!!(watched[n]||hidden[n]),size=list=>Object.keys(list).length;
const saveLocal=()=>{try{for(const k in STORE)localStorage.setItem(STORE[k],JSON.stringify(marks[k]))}catch(e){toast('Could not save on this phone. Storage may be full.')}};
const dur=m=>m?(m>=60?Math.floor(m/60)+' h '+(m%60?m%60+' min':''):m+' min').trim():'';
const fmtDate=d=>{if(!d)return'';const [y,m]=d.split('-');return new Date(+y,+m-1,1).toLocaleDateString(undefined,{month:'short',year:'numeric'})};
const safe=u=>/^https:\/\//.test(u||'')?u:'';

// Unscored episodes carry a status and no topics, so they never enter a ranking.
const STATUS={
  mma:{tag:'MMA',text:'This is a fight show, so it isn’t scored by topic.'},
  'no-transcript':{tag:'No transcript yet',text:'No transcript yet, so it has no topic scores.'},
  unreleased:{tag:'Never released',text:'This number was never released.'},
  missing:{tag:'Not added yet',text:'The details of this episode haven’t been added yet.'},
};
// Every number up to the newest one can be opened, even before its details are in the data.
const get=n=>by[n]||{n:+n,guest:'Episode '+n,topics:{},status:'missing'};

const kids=id=>D.topics.filter(t=>t.parent===id);
const tops=()=>D.topics.filter(t=>!t.parent);
const hits=t=>D.episodes.filter(e=>!away(e.n)&&(e.topics[t.id]||0)>=floor(t)).length;
const floor=t=>t?.min||(t?.parent?2:3); // subcategories are narrower, so a smaller share still counts, and a very narrow topic sets its own `min`
// "#911", "ep 911" and "episode 911" always mean the episode; a bare "911" is a topic first.
function numberSearch(raw){
  const m=/^((?:(?:the )?(?:joe rogan(?: experience)?|jre|episode|ep|number|no)(?![a-z])[.:]?\s*)*#?)\s*0*(\d+)$/i.exec(raw);
  return m&&+m[2]>0&&+m[2]<=max&&(m[1]||!topicFor(raw))?+m[2]:0;
}
function rangeChips(){
  let h='';
  for(let k=Math.floor(max/100);k>=0;k--)h+=`<button class="chip" data-from="${Math.min(max,k*100+99)}" aria-pressed="${Math.floor(from/100)===k}">${k?k*100+'s':'1–99'}</button>`;
  $('chips').innerHTML=h;$('subs').innerHTML='';
  const on=$('chips').querySelector('[aria-pressed=true]');if(on)$('chips').scrollLeft=on.offsetLeft-$('chips').offsetLeft;
}
function chips(){
  const chip=(t,label)=>`<button class="chip" data-t="${esc(t.id)}" aria-pressed="${sel.has(t.id)}">${esc(label||t.label)}</button>`;
  // On the start screen the topic list itself is the picker.
  const browsing=view==='find'&&!sel.size&&!$('q').value.trim();
  const lit=t=>sel.has(t.id)||kids(t.id).some(k=>sel.has(k.id));
  const list=browsing?[]:tops().sort((a,b)=>lit(b)-lit(a));
  $('chips').innerHTML=list.length?`<button class="chip" data-home>All topics</button>`+list.map(t=>`<button class="chip" data-t="${esc(t.id)}" aria-pressed="${lit(t)}">${esc(t.label)}</button>`).join(''):'';
  const p=tops().find(t=>lit(t)&&kids(t.id).length);
  $('subs').innerHTML=p?kids(p.id).sort((a,b)=>sel.has(b.id)-sel.has(a.id)).map(t=>chip(t)).join(''):'';
}
function home(){
  const block=(t,label)=>`<button class="topic" data-t="${esc(t.id)}"><strong>${esc(label||t.label)}</strong><small>${hits(t)} unwatched</small></button>`;
  const group=(name,blocks)=>blocks.length?`<h3>${esc(name)}</h3><div class="topics">${blocks.join('')}</div>`:'';
  // A topic with subtopics gets a group of its own, laid out like every other group.
  const parents=tops().filter(t=>kids(t.id).length),rest=tops().filter(t=>!kids(t.id).length);
  const name=t=>t.group||'More topics';
  return `<p class="note">${D.episodes.filter(e=>!e.status).length} episodes scored so far.</p>`
    +parents.map(p=>group(p.label,[block(p,'All '+p.label.toLowerCase()),...kids(p.id).map(t=>block(t))])).join('')
    +[...new Set(rest.map(name))].map(g=>group(g,rest.filter(t=>name(t)===g).map(t=>block(t)))).join('');
}
function saucer(off){
  const [body,under,glow]=off?['#56807f','#3b6365','#7da09d']:['#d5e3da','#7fa39d','#ff7d55'];
  return `<g transform="translate(39 20) scale(.8)"><path d="M-17-5C-16-21 16-21 17-5Z" fill="${glow}"/><path d="M-44 2C-34-9 34-9 44 2 34 13-34 13-44 2Z" fill="${body}"/><path d="M-44 2C-30 8 30 8 44 2 34 13-34 13-44 2Z" fill="${under}"/><g fill="${glow}"><circle cx="-26" cy="3" r="2.6"/><circle cx="-9" cy="5" r="2.6"/><circle cx="9" cy="5" r="2.6"/><circle cx="26" cy="3" r="2.6"/></g></g>`;
}
// The beam under the saucer reaches further the more an episode is about the chosen topic or words.
function beam(e,score,label){
  let art;
  if(e.status==='mma'){
    label='MMA';
    art='<path d="M27 32h24l16 16v18L51 78H27L11 66V48Z" fill="none" stroke="#ff7d55" stroke-width="3"/><path d="m22 43 34 27M56 43 22 70M39 34v42M13 57h52" stroke="#ff7d55" stroke-width="1.5"/>';
  }else if(e.status){
    label='No score';
    art='<path d="M24 26h30l21 52H3Z" fill="none" stroke="#6b9a9b" stroke-width="2" stroke-dasharray="4 5"/>'+saucer(true);
  }else{
    const v=score==null?0:Math.round(Math.min(100,score)),x=21*v/100;
    label??=score==null?'#'+e.n:v+'%';
    art='<path d="M24 26h30l21 52H3Z" fill="#1e4d54"/>'+(v?`<path d="M24 26h30L${54+x} ${26+52*v/100}H${24-x}Z" fill="#f1f59a"/>`:'')+saucer();
  }
  return `<div class="beam"><svg viewBox="0 0 78 82" aria-hidden="true">${art}</svg><b${/%$/.test(label)?'':' class="t"'}>${esc(label)}</b></div>`;
}
const MAIN=6; // keywords shown on a card; the episode page shows them all
const words=(e,list)=>`<div class="kws">${list.map((k,i)=>`<button class="kw" data-kw="${i}" data-n="${esc(e.n)}">${esc(k)}</button>`).join('')}</div>`;
const bar=(t,p,on)=>`<div class="bar${on?' on':''}"><span>${esc(T[t]?.label||t)}</span><i><b style="width:${Math.min(100,+p||0)}%"></b></i><em>${Math.round(+p||0)}%</em></div>`;
const numLine=e=>`<div class="num">${['#'+esc(e.n),esc(fmtDate(e.date)),esc(dur(e.duration_min))].filter(Boolean).join(' · ')}</div>`;
function acts(e){
  // Spotify lists every episode as "#2141 - Bart Sibrel", so a search for that title nearly always puts the right one on top.
  const sp=safe(e.spotify)||'https://open.spotify.com/search/'+encodeURIComponent(e.status==='missing'?'Joe Rogan Experience #'+e.n:`#${e.n} - ${e.guest}`);
  const button=(list,off,on)=>`<button data-mark="${list}" data-n="${esc(e.n)}" class="${marks[list][e.n]?'done':''}" aria-pressed="${!!marks[list][e.n]}">${marks[list][e.n]?on:off}</button>`;
  return `<div class="acts"><a class="play" href="${esc(sp)}" target="_blank" rel="noopener">Spotify</a>${button('watched','Mark watched','Watched ✓')}${watched[e.n]?'':button('hidden','Hide','Unhide')}</div>`;
}
function episodePage(e){
  const run=runs?.episodes[e.n];
  return `<article class="page">
   ${numLine(e)}
   <h2>${esc(e.guest||e.title)}</h2>
   <p>${esc(e.summary)}</p>
   ${acts(e)}
   <h3>Keywords</h3>
   ${words(e,kws[e.n])}
   <h3>Rundown</h3>
   ${run?`<ol class="run">${run.map(([a,b])=>`<li><strong>${esc(a)}</strong>${esc(b)}</li>`).join('')}</ol>`:`<p class="note">${runsFailed?'The rundown could not be downloaded. Check your connection.':'Loading the rundown…'}</p>`}
   <h3>How much is about each topic</h3>
   <div class="bars">${Object.entries(e.topics).filter(x=>x[1]>=(T[x[0]]?.min||3)).sort((a,b)=>b[1]-a[1]).map(([t,p])=>bar(t,p)).join('')}</div>
   <p class="note">Topics overlap, so these can add up to more than 100%.</p>
  </article>`;
}
// The part of the rundown a search matched, with the words that did it picked out.
function why(found,n){
  const run=runs?.episodes[n],part=run&&found.line(n,run);if(!part)return'';
  const lit=s=>s.split(/([\p{L}\p{N}]+)/u).map((w,i)=>i%2&&found.has(w)?`<mark>${esc(w)}</mark>`:esc(w)).join('');
  return `<p class="why"><strong>${lit(part[0])}</strong>${lit(part[1])}</p>`;
}
// `on` is the chosen topics. For a search by words, `share` is how much of the conversation covers them, or null if they name the guest.
function card(e,{on=[],share,reason='',closable}={}){
  const pct=on.length?on.reduce((s,t)=>s+(e.topics[t]||0),0):share===undefined?null:share===null?100:Math.round(share*100);
  const label=on.length||share===undefined?undefined:share===null?'Guest':pct?`~${pct}%`:'#'+e.n;
  const rank=t=>on.includes(t)?2:on.includes(T[t]?.parent)?1:0;
  const top=Object.entries(e.topics).sort((a,b)=>(rank(b[0])-rank(a[0]))||b[1]-a[1]).slice(0,4);
  const r=kws[e.n];
  return `<article class="ep${r?' rich':''}${closable?' closable':''}">
   ${closable?`<button class="close" data-close="${esc(e.n)}" aria-label="Close episode ${esc(e.n)}">Close<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg></button>`:''}
   ${beam(e,pct,label)}
   ${numLine(e)}
   <h2 class="guest">${r?`<button data-ep="${esc(e.n)}">${esc(e.guest||e.title)}</button>`:esc(e.guest||e.title)}</h2>
   ${e.status?`<p class="flag">${esc((STATUS[e.status]||STATUS.missing).text)}</p>`:''}
   ${reason}
   ${r?words(e,r.slice(0,MAIN)):e.summary?`<p class="sum">${esc(e.summary)}</p>`:''}
   ${top.length?`<div class="bars">${top.map(([t,p])=>bar(t,p,on.includes(t))).join('')}</div>`:''}
   ${r?'<div class="open" aria-hidden="true">See the rundown<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m9 5 7 7-7 7"/></svg></div>':''}
   ${e.status==='unreleased'?'':acts(e)}
  </article>`;
}
function row(n){
  const e=get(n);if(opened.has(n))return card(e,{closable:true});
  const top=Object.entries(e.topics).sort((a,b)=>b[1]-a[1])[0];
  const mma=e.status==='mma'&&!hidden[n];
  const side=hidden[n]?'Hidden':watched[n]&&!mma?'Watched ✓':e.status?(STATUS[e.status]||STATUS.missing).tag:top?`${T[top[0]]?.label||top[0]} ${Math.round(top[1])}%`:'';
  return `<button class="row${e.status?' un':''}" data-open="${n}"><span>#${n}</span><strong>${esc(e.guest||e.title)}${watched[n]&&mma?' ✓':''}</strong><em${mma?' class="mma"':''}>${esc(side)}</em></button>`;
}
function allEpisodes(){
  const lo=Math.max(1,from-49);let h=`<h2 class="lead">All episodes</h2><p class="note">Every number from #1 to #${max}. Tap one to open it.</p>`;
  if(from<max)h+=`<button class="more up" data-from="${Math.min(max,from+50)}">Newer episodes</button>`;
  for(let n=from;n>=lo;n--)h+=row(n);
  if(lo>1)h+=`<button class="more" data-from="${lo-1}">Older episodes</button>`;
  return h;
}
// iPhone Safari only: a home screen app keeps its own storage, so ticks made in a Safari tab don't follow it.
const TIP='jrea-tip-hidden';
function tip(){
  let off=false;try{off=!!localStorage.getItem(TIP)}catch(e){}
  if(navigator.standalone!==false||off)return'';
  return `<div class="tip"><p><strong>Install JREA first.</strong> Tap Share, then Add to Home Screen. Episodes you tick here in Safari won’t carry over to the installed app.</p><button data-tip>Hide</button></div>`;
}
function backup(){
  return `<section class="backup"><p class="note">Your watched and hidden lists are stored only on this phone. Save a backup before you delete the app or change phones.</p><div>${size(watched)+size(hidden)?'<button class="more" data-export>Back up</button>':''}<button class="more" data-import>Restore</button></div></section>`;
}
const BACK='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
function go(change){
  trail.push({view,ep,kw,word,q:$('q').value,sel:[...sel],alt,limit,order,gone,y:scrollY});
  change();render();scrollTo(0,0);
  try{history.pushState({depth:trail.length},'')}catch(e){}
}
function back(){
  const s=trail.pop();if(!s)return;
  ({view,ep,kw,word,alt,limit,order,gone}=s);sel=new Set(s.sel);$('q').value=s.q;render();scrollTo(0,s.y);
}
// The Back button moves first and the history follows, so a swipe back and a tap end up the same.
function tapBack(){back();try{history.back()}catch(e){}}
history.scrollRestoration='manual'; // back() restores the position itself
addEventListener('popstate',e=>{const d=e.state?.depth||0;while(trail.length>d)back()});
function leaveTrail(){ep=0;kw=null;word='';trail=[]}
const fresh=()=>{limit=25;alt=gone=false};
// Everyday words and obscure names have no definition, and then nothing is shown.
const about=k=>{const d=defs[stem(k)];return d?`<p class="def">${esc(d)}</p>`:''};
function openKeyword(k,n){
  const topic=topicFor(k);
  go(()=>{ep=0;view='find';fresh();sel.clear();
    if(topic){kw=null;word=k;$('q').value='';sel.add(topic)}else{kw={t:k,n};word='';$('q').value=k}});
}
const ORDERS={most:'Most covered',recent:'Most recent',oldest:'Oldest'};
const pick=(name,options,on)=>`<div class="pick">${Object.entries(options).map(([v,label])=>`<button data-${name}="${v}" aria-pressed="${v===on}">${label}</button>`).join('')}</div>`;
const tally=(n,kind='')=>`${n} ${kind}${gone?'':'unwatched '}episode${n===1?'':'s'}`;
// Results come in groups with the strongest matches first, and each group is put in the chosen order. A row is an episode number and its score.
function results(groups,intro,draw){
  const out=groups.flatMap(g=>g.rows).filter(([n])=>away(n)).map(([n])=>n);
  groups=groups.map(g=>({...g,rows:g.rows.filter(([n])=>gone||!away(n))})).filter(g=>g.rows.length);
  if(order!=='most')groups.forEach(g=>g.rows.sort((a,b)=>order==='recent'?b[0]-a[0]:a[0]-b[0]));
  const rows=groups.flatMap((g,i)=>g.rows.map((row,j)=>[row,j?'':i||!g.also?g.title:'']));
  let h=intro(groups);
  if(rows.length>1)h+=pick('order',ORDERS,order);
  h+=rows.slice(0,limit).map(([row,title])=>(title?`<h3>${title}</h3>`:'')+draw(row)).join('');
  if(rows.length>limit)h+='<button class="more" id="more">Show more</button>';
  const list=[out.some(n=>watched[n])&&'watched',out.some(n=>hidden[n])&&'hidden'].filter(Boolean).join(' or ');
  return h+(out.length?`<button class="alt end" data-gone>${gone?'Leave out':'Show'} ${out.length} you’ve ${list}</button>`:'');
}
function render(){
  document.body.classList.toggle('on-page',!!ep);
  $('wc').textContent=size(watched)?'('+size(watched)+')':'';
  for(const v of['find','all','watched'])view===v?$('t-'+v).setAttribute('aria-current','page'):$('t-'+v).removeAttribute('aria-current');
  view==='all'?rangeChips():chips();
  const q=$('q').value.trim();$('clr').hidden=view!=='find'||(!q&&!sel.size);
  $('hero').hidden=!!ep||view!=='find'||!!q||!!sel.size;
  const m=$('main');
  if(ep){m.innerHTML=`<div class="backbar"><button data-back>${BACK}Back</button></div>`+episodePage(get(ep));return}
  let h=tip();
  const prev=trail.at(-1)?.ep;if(prev&&view==='find')h+=`<button class="alt to" data-back>${BACK}${esc(get(prev).guest)} #${prev}</button>`;
  if(view==='watched'){
    const at=e=>marks[shelf][e.n].at||0,list=Object.keys(marks[shelf]).map(get).sort((a,b)=>at(b)-at(a));
    h+=`<h2 class="lead">${shelf==='hidden'?'Hidden':'Watched'}</h2>`
      +(size(hidden)||shelf==='hidden'?pick('shelf',{watched:`Watched (${size(watched)})`,hidden:`Hidden (${size(hidden)})`},shelf):'')
      +(list.length?list.map(e=>card(e,{on:[...sel]})).join(''):`<p class="empty">${shelf==='hidden'?'Nothing is hidden.':'Nothing ticked yet. Tap “Mark watched” on an episode and it moves here.'}</p>`)+backup();
    m.innerHTML=h;return;
  }
  if(view==='all'){m.innerHTML=h+allEpisodes();return}
  const num=kw?0:numberSearch(q);
  if(num){m.innerHTML=h+`<h2 class="lead">Episode #${num}</h2>`+card(get(num),{on:[...sel]});return}
  // A search that names a topic opens it, and anything else looks for the words. `alt` flips to the other reading, if there is one.
  const named=!kw&&topicFor(q),topic=!kw&&(named||topicNear(q)),asTopic=!!topic&&!named===alt;
  const on=[...sel];if(asTopic&&!on.includes(topic))on.push(topic);
  if(!on.length&&!q){m.innerHTML=h+home();return}
  if(q&&!asTopic&&norm(q).length<2){m.innerHTML=h+'<p class="empty">Keep typing to search.</p>';return}
  const found=q&&!asTopic?find(q,{tapped:!!kw}):null,reason=n=>found?why(found,n):'';
  const loading=found&&textState!=='ready'?`<p class="note">${textState==='loading'?'Still loading, so more matches may appear.':'Part of the search could not be downloaded, so some matches may be missing.'}</p>`:'';
  const other=topic?`<button class="alt" data-alt>${asTopic?`Search for the words “${esc(q)}” instead`:`See the topic ${esc(T[topic].label)} instead`}</button>`:'';
  if(on.length){
    const least=Math.max(...on.map(t=>floor(T[t])));
    let rows=D.episodes.map(e=>[+e.n,on.reduce((s,t)=>s+(e.topics[t]||0),0),on.some(t=>(e.topics[t]||0)>=floor(T[t]))]).filter(x=>x[2]||x[1]>=least).sort((a,b)=>b[1]-a[1]);
    let title=on.map(t=>T[t]?.label||t).join(' + ');
    if(found){const has=new Set([...found.guest,...found.main,...found.brief].map(x=>x[0]));rows=rows.filter(x=>has.has(x[0]));title+=` · “${q}”`}
    m.innerHTML=h+`<h2 class="lead">${esc(title)}</h2>${word&&defs[stem(word)]&&stem(word)!==stem(title)?`<p class="def"><strong>${esc(word)}:</strong> ${esc(defs[stem(word)])}</p>`:about(word||q)}`
      +results([{rows}],g=>`<p class="note">${g.length?`${tally(g[0].rows.length)}. The % is how much of the conversation is about it.`:'No unwatched episode covers this.'}</p>`+loading+other,([n])=>card(get(n),{on,reason:reason(n)}));
    return;
  }
  const here=rows=>kw?rows.filter(([n])=>n!==kw.n):rows; // the episode a keyword was tapped in isn't one of its results
  const {guest,main,brief,loose}=found;
  m.innerHTML=h+`<h2 class="lead">${kw?esc(kw.t):`“${esc(q)}”`}</h2>${about(q)}`+results([
    {key:'guest',rows:here(guest)},
    {key:'main',rows:here(main),title:'Also comes up in',also:true},
    {key:'brief',rows:here(brief),title:'Only comes up briefly'},
    {key:'loose',rows:here(loose),title:found.vague?'Other uses of the word':'Only some of your words'},
  ],groups=>{
    const n=Object.fromEntries(groups.map(g=>[g.key,g.rows.length])),strong=(n.guest||0)+(n.main||0);
    const text=n.guest&&guest[0][1]===null?`${tally(n.guest)} with this guest.`
      :strong?`${tally(strong,kw?'other ':'')}. The ~% is a rough estimate of how much of the conversation covers it.`
      :n.brief?`No ${kw?'other ':''}unwatched episode covers this for long.`
      :n.loose?'No unwatched episode covers all of those words together.'
      :kw?'No other unwatched episode covers this.':'No unwatched episodes found. Try fewer words or another spelling.';
    return `<p class="note">${found.fixed?`Showing results for <strong>${esc(found.fixed)}</strong>. `:''}${text}</p>`+loading+other;
  },([n,share])=>card(get(n),{share,reason:reason(n)}));
}
function toggleTopic(id){
  if(kw){kw=null;$('q').value=''}
  word='';
  const p=T[id]?.parent;
  if(sel.has(id)){sel.delete(id);if(p&&!kids(p).some(k=>sel.has(k.id)))sel.add(p)}
  else{sel.add(id);if(p)sel.delete(p);else kids(id).forEach(k=>sel.delete(k.id))}
  limit=25;gone=false;view='find';render();$('chips').scrollLeft=$('subs').scrollLeft=0;scrollTo({top:0})}
// Marks an episode watched or hidden, or takes the mark off. If that takes its card away, the message offers to put it back.
function toggleMark(list,n){
  const was={watched:watched[n],hidden:hidden[n]},on=!was[list];
  delete watched[n];delete hidden[n];
  if(on)marks[list][n]={n:+n,at:Date.now()};
  saveLocal();navigator.storage?.persist?.().catch(()=>{});render();
  if(document.querySelector(`[data-mark][data-n="${n}"]`))return;
  toast(`#${n} ${on?list==='watched'?'marked as watched':'hidden':'is back in your lists'}.`,'Undo',()=>{
    for(const k in marks)if(was[k])marks[k][n]=was[k];else delete marks[k][n];
    saveLocal();render();
  });
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-back]'))return tapBack();
  const p=e.target.closest('[data-ep]');if(p)return go(()=>{ep=+p.dataset.ep});
  const k=e.target.closest('[data-kw]');if(k)return openKeyword(kws[k.dataset.n][k.dataset.kw],+k.dataset.n);
  const o=e.target.closest('[data-open]');if(o){opened.add(+o.dataset.open);return render()}
  const x=e.target.closest('[data-close]');if(x){opened.delete(+x.dataset.close);return render()}
  const f=e.target.closest('[data-from]');if(f){from=+f.dataset.from;opened.clear();render();return scrollTo({top:0})}
  const t=e.target.closest('[data-t]');if(t)return toggleTopic(t.dataset.t);
  if(e.target.closest('[data-home]')){leaveTrail();$('q').value='';sel.clear();fresh();view='find';render();return scrollTo({top:0})}
  if(e.target.closest('[data-alt]')){alt=!alt;limit=25;return render()}
  const w=e.target.closest('[data-mark]');if(w)return toggleMark(w.dataset.mark,w.dataset.n);
  const s=e.target.closest('[data-order]');if(s){order=s.dataset.order;limit=25;return render()}
  const l=e.target.closest('[data-shelf]');if(l){shelf=l.dataset.shelf;return render()}
  if(e.target.closest('[data-gone]')){gone=!gone;return render()}
  if(e.target.closest('[data-tip]')){try{localStorage.setItem(TIP,'1')}catch(e){}return render()}
  if(e.target.closest('[data-retry]'))return load();
  if(e.target.closest('[data-export]'))return exportMarks();
  if(e.target.closest('[data-import]'))return $('file').click();
  if(e.target.id==='more'){limit+=25;render()}
});
$('f').addEventListener('submit',e=>{e.preventDefault();$('q').blur()});
let tmr;$('q').addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(()=>{leaveTrail();fresh();view='find';render()},150)});
$('clr').addEventListener('click',()=>{leaveTrail();$('q').value='';sel.clear();fresh();render()});
// Tapping Discover while already there goes back to the topic list.
$('t-find').addEventListener('click',()=>{if(view==='find'){$('q').value='';sel.clear();fresh()}show('find')});
$('t-all').addEventListener('click',()=>show('all'));
$('t-watched').addEventListener('click',()=>show('watched'));
function show(v){leaveTrail();closeToast();view=v;shelf='watched';history.replaceState(null,'',v==='find'?'./':'#'+v);render();scrollTo({top:0})}
if(['#all','#watched'].includes(location.hash))view=location.hash.slice(1);

let toastTmr,waiting=null;
// A message with `stay` is there until its button is tapped. A shorter one can cover it for a few seconds.
function toast(text,label='',action,stay){
  const t=$('toast'),[msg,button]=t.children;
  if(stay)waiting=[text,label,action,stay];
  msg.textContent=text;button.textContent=label;button.hidden=!label;
  button.onclick=()=>{closeToast();action()};
  t.hidden=false;clearTimeout(toastTmr);if(!stay)toastTmr=setTimeout(closeToast,label?6000:4000);
}
function closeToast(){clearTimeout(toastTmr);$('toast').hidden=true;if(waiting)toast(...waiting)}

async function exportMarks(){
  const name='jrea-watched-'+new Date().toLocaleDateString('en-CA')+'.json';
  const file=new File([JSON.stringify({app:'JREA',watched:Object.values(watched),hidden:Object.values(hidden)})],name,{type:'application/json'});
  if(navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')toast('Could not open the share sheet.')}
    return;
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
$('file').addEventListener('change',async()=>{
  const f=$('file').files[0];$('file').value='';if(!f)return;
  try{
    const data=JSON.parse(await f.text());if(!Array.isArray(data.watched))throw 0;
    const added={watched:0,hidden:0};
    // Backups made before episodes could be hidden only have the watched list.
    for(const k in added)for(const x of data[k]||[]){
      if(!Number.isInteger(x?.n)||x.n<1||marks[k][x.n]||(k==='hidden'&&watched[x.n]))continue;
      added[k]++;marks[k][x.n]={n:x.n,at:Number(x.at)||0};
      if(k==='watched')delete hidden[x.n];
    }
    const total=added.watched+added.hidden,list=Object.keys(added).filter(k=>added[k]).map(k=>`${added[k]} ${k}`).join(' and ');
    saveLocal();render();toast(total?`Restored ${list} episode${total===1?'':'s'}.`:'Everything in that backup was already there.');
  }catch(e){toast('That file is not a JREA backup.')}
});

// Data files are kept in the Cache API by version, so each version downloads once and then works offline.
const DATA_V=document.querySelector('meta[name=data-version]').content,DATA_CACHE='jrea-data',DATA=['core','keywords','definitions','rundowns','search'];
async function getData(name){
  const path=`data/${name}.json`,url=`${path}?v=${DATA_V}`;
  const cache=await globalThis.caches?.open(DATA_CACHE).catch(()=>null);
  const hit=await cache?.match(url);if(hit)return hit.json();
  try{
    const res=await fetch(url);if(!res.ok)throw new Error(`${path}: ${res.status}`);
    const copy=res.clone(),data=await res.json();
    if(cache)try{
      const old=await cache.keys(path,{ignoreSearch:true});
      await cache.put(url,copy);await Promise.all(old.map(k=>cache.delete(k)));
    }catch(e){console.warn('Not saved for offline use',e)}
    return data;
  }catch(e){
    const old=await cache?.match(path,{ignoreSearch:true});if(old)return old.json();
    throw e;
  }
}
async function load(){
  $('main').innerHTML='<p class="note">Loading episodes…</p>';
  try{
    const [d,k]=await Promise.all([getData('core'),getData('keywords').catch(()=>({}))]);
    kws=k;
    d.episodes.forEach(e=>{e.topics??={};by[e.n]=e;max=Math.max(max,+e.n)});
    D=d;setData(d,k);from=max;T=Object.fromEntries(d.topics.map(t=>[t.id,t]));render();
  }catch(e){
    console.error(e);
    $('main').innerHTML='<p class="empty">Could not load the episode list. Check your connection.</p><button class="more" data-retry>Try again</button>';return;
  }
  getData('definitions').then(d=>{defs=d;if(kw||word||searching())render()}).catch(e=>console.warn(e));
  await Promise.all([loadRundowns(),loadText()]);
  // Files that only older versions of the app used would otherwise stay on the phone.
  const cache=await globalThis.caches?.open(DATA_CACHE).catch(()=>null);
  for(const k of await cache?.keys()||[])if(!DATA.some(f=>k.url.includes(`/data/${f}.json`)))cache.delete(k);
}
const searching=()=>view==='find'&&!ep&&!!$('q').value.trim();
async function loadRundowns(){
  runsFailed=false;
  try{runs=await getData('rundowns');setLists(runs.lists)}catch(e){console.error(e);runsFailed=true}
  if(ep||searching())render();
}
async function loadText(){
  textState='loading';
  try{setText(await getData('search'));textState='ready'}catch(e){console.error(e);textState='failed'}
  if(searching())render();
}
load();
addEventListener('online',()=>{if(!D.episodes.length)return load();if(runsFailed)loadRundowns();if(textState==='failed')loadText()});

if('serviceWorker'in navigator){
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg=>{
    // A home screen app can stay open for days, so look for updates whenever it comes back.
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})});
  }).catch(e=>console.warn(e));
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('JREA has been updated.','Refresh',()=>location.reload(),true);had=true});
}
