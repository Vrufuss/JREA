const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let D={topics:[],episodes:[]},T={},sel=new Set(),view='find',limit=25,watched={},alt=false,all=false,details='loading';
const LS='jre-watched-v1';
try{watched=JSON.parse(localStorage.getItem(LS)||'{}')}catch(e){}
const saveLocal=()=>{try{localStorage.setItem(LS,JSON.stringify(watched))}catch(e){toast('Could not save on this phone. Storage may be full.')}};
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
const dur=m=>m?(m>=60?Math.floor(m/60)+' h '+(m%60?m%60+' min':''):m+' min').trim():'';
const fmtDate=d=>{if(!d)return'';const [y,m]=d.split('-');return new Date(+y,+m-1,1).toLocaleDateString(undefined,{month:'short',year:'numeric'})};
const scored=e=>!e.status;
const STATUS={'mma':['MMA','This numbered episode is a fight show, so it isn’t scored by topic.'],'no-transcript':['No transcript yet','No topic scores yet, because there’s no transcript to score.'],'unreleased':['Never released','This number was skipped.']};
const safe=u=>/^https:\/\//.test(u||'')?u:'';

const kids=id=>D.topics.filter(t=>t.parent===id);
const tops=()=>D.topics.filter(t=>!t.parent);
const hits=t=>D.episodes.filter(e=>!watched[e.n]&&(e.topics[t.id]||0)>=floor(t)).length;
const floor=t=>t?.parent?2:3; // subcategories are narrower, so a smaller share still counts
const hasWords=(s,q)=>(' '+s+' ').includes(' '+q+' ');
// Exact names and aliases win, then a multi-word alias inside the search, then the first name being typed.
function topicMatches(q){
  q=norm(q);if(!q)return[];
  const names=t=>[t.label,t.id,...(t.aliases||[])].map(norm);
  let m=D.topics.filter(t=>names(t).includes(q));if(m.length)return m;
  m=D.topics.filter(t=>names(t).some(a=>a.includes(' ')&&hasWords(q,a)));if(m.length)return m;
  if(q.length<3)return[];
  return[...D.topics.filter(t=>(' '+norm(t.label)).includes(' '+q)),...D.topics.filter(t=>names(t).some(a=>a.startsWith(q)))].slice(0,1);
}
// Searchable text is normalised once per episode, because doing it on every keystroke is slow on a phone.
const hay=e=>e.h??=norm([e.guest,e.title,e.summary,...(e.keywords||[]),...(e.sections||[])].join(' '));
const isGuest=q=>q.length>2&&D.episodes.some(e=>hasWords(e.g,q));
function chips(){
  const chip=(t,label)=>`<button class="chip" data-t="${esc(t.id)}" aria-pressed="${sel.has(t.id)}">${esc(label||t.label)}</button>`;
  // On the start screen the topic list itself is the picker.
  const browsing=view==='find'&&!all&&!sel.size&&!$('q').value.trim();
  const lit=t=>sel.has(t.id)||kids(t.id).some(k=>sel.has(k.id));
  const list=browsing?[]:tops().sort((a,b)=>lit(b)-lit(a));
  $('chips').innerHTML=list.length?`<button class="chip" data-home>All topics</button>`+list.map(t=>`<button class="chip" data-t="${esc(t.id)}" aria-pressed="${lit(t)}">${esc(t.label)}</button>`).join(''):'';
  const p=tops().find(t=>lit(t)&&kids(t.id).length);
  $('subs').innerHTML=p?kids(p.id).sort((a,b)=>sel.has(b.id)-sel.has(a.id)).map(t=>chip(t)).join(''):'';
}
function home(){
  const n=t=>{const c=hits(t);return c+' unwatched'};
  const groups=[...new Set(tops().map(t=>t.group||'More topics'))];
  return `<h2 class="lead">Pick a topic</h2><p class="note">${D.episodes.filter(scored).length} episodes scored so far.</p><button class="more all" data-all>Browse all ${D.episodes.length} episodes by number</button>`+groups.map(g=>`<h3 class="gh">${esc(g)}</h3><div class="grid">${tops().filter(t=>(t.group||'More topics')===g).map(t=>{
    const k=kids(t.id);
    const tile=`<button class="tile${k.length?' big':''}" data-t="${esc(t.id)}"><strong>${esc(t.label)}</strong><small>${n(t)}</small></button>`;
    return k.length?`<div style="grid-column:1/-1"><div class="grid">${tile}</div><div class="subs">${k.map(x=>`<button class="sub" data-t="${esc(x.id)}">${esc(x.label)}<small>${hits(x)}</small></button>`).join('')}</div></div>`:tile}).join('')}</div>`).join('');
}
function card(e,on){
  const score=on.length?on.reduce((s,t)=>s+(e.topics[t]||0),0):null;
  const rank=t=>on.includes(t)?2:on.includes(T[t]?.parent)?1:0;
  const top=Object.entries(e.topics).sort((a,b)=>(rank(b[0])-rank(a[0]))||b[1]-a[1]).slice(0,4);
  const yt=safe(e.youtube)||'https://www.youtube.com/results?search_query='+encodeURIComponent('Joe Rogan Experience #'+e.n);
  const sp=safe(e.spotify)||'https://open.spotify.com/search/'+encodeURIComponent('Joe Rogan Experience #'+e.n);
  const w=!!watched[e.n];
  return `<article class="ep">
   <div class="ring${score==null?' none':''}" style="--p:${Math.min(100,score??0)}"><span>${score==null?'#':Math.round(Math.min(100,score))+'%'}</span></div>
   <div class="num">${['#'+esc(e.n),esc(fmtDate(e.date)),esc(dur(e.duration_min))].filter(Boolean).join(' · ')}</div>
   <h2 class="guest">${esc(e.guest)}</h2>
   ${scored(e)?`<p class="sum">${esc(e.summary)}</p>`:`<p class="sum"><b class="tag">${esc((STATUS[e.status]||[e.status])[0])}</b> ${esc((STATUS[e.status]||[])[1]||'')}</p>`}
   ${top.length?`<div class="bars">${top.map(([t,p])=>`<div class="bar${on.includes(t)?' on':''}"><span>${esc(T[t]?.label||t)}</span><i><b style="width:${Math.min(100,+p||0)}%"></b></i><em>${Math.round(+p||0)}%</em></div>`).join('')}</div>`:''}
   ${e.sections?.length?`<details class="in"><summary>Inside this episode</summary><ul>${e.sections.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`:''}
   <div class="acts"><a class="yt" href="${esc(yt)}" target="_blank" rel="noopener">YouTube</a><a href="${esc(sp)}" target="_blank" rel="noopener">Spotify</a><button data-w="${esc(e.n)}" class="${w?'done':''}" aria-pressed="${w}">${w?'Watched ✓':'Mark watched'}</button></div>
  </article>`;
}
// iPhone Safari only: a home screen app keeps its own storage, so ticks made in a Safari tab don't follow it.
const TIP='jrea-tip-hidden';
function tip(){
  let off=false;try{off=!!localStorage.getItem(TIP)}catch(e){}
  if(navigator.standalone!==false||off)return'';
  return `<div class="tip"><p><strong>Install JREA first.</strong> Tap Share, then Add to Home Screen. Episodes you tick here in Safari won’t carry over to the installed app.</p><button data-tip>Hide</button></div>`;
}
function backup(){
  return `<section class="backup"><p class="note">Your watched list is stored only on this phone. Save a backup before you delete the app or change phones.</p><div>${Object.keys(watched).length?'<button class="more" data-export>Back up</button>':''}<button class="more" data-import>Restore</button></div></section>`;
}
function render(){
  $('wc').textContent=Object.keys(watched).length?'('+Object.keys(watched).length+')':'';
  for(const v of['find','watched'])view===v?$('t-'+v).setAttribute('aria-current','page'):$('t-'+v).removeAttribute('aria-current');
  chips();
  const q=$('q').value.trim();$('clr').hidden=!q&&!sel.size;
  const m=$('main');let h=tip();
  if(view==='watched'){
    const ws=D.episodes.filter(e=>watched[e.n]).sort((a,b)=>(watched[b.n].at||0)-(watched[a.n].at||0));
    h+=`<h2 class="lead">Watched</h2>`+(ws.length?ws.map(e=>card(e,[...sel])).join(''):'<p class="empty">Nothing ticked yet. Tap “Mark watched” on an episode and it moves here.</p>')+backup();
    m.innerHTML=h;return;
  }
  if(all||/^#?\s*\d{1,4}$/.test(q)){
    // Browsing by number and looking up a number show every episode, watched or not.
    const n=+q.replace(/\D/g,''),list=q?D.episodes.filter(e=>e.n===n):[...D.episodes].sort((a,b)=>b.n-a.n);
    h+=`<h2 class="lead">${q?'Episode #'+n:'All episodes'}</h2>`+(q?'':`<p class="note">Every numbered episode, newest first. ${D.episodes.filter(e=>!scored(e)).length} have no topic scores yet and say why.</p>`);
    h+=list.length?list.slice(0,limit).map(e=>card(e,[])).join(''):'<p class="empty">There’s no episode with that number yet.</p>';
    if(list.length>limit)h+='<button class="more" id="more">Show more</button>';
    m.innerHTML=h;return;
  }
  let on=[...sel];const found=q?topicMatches(q):[],nq=norm(q);
  // A guest's name searches episodes first; `alt` flips to the other reading.
  const plain=!nq.includes(' ')&&found.some(t=>[t.label,...(t.aliases||[])].some(a=>norm(a)===nq)),guestFirst=!plain&&isGuest(nq);
  const tm=found.length&&guestFirst===alt?found:[];
  tm.forEach(t=>on.includes(t.id)||on.push(t.id));
  let eps=D.episodes.filter(e=>!watched[e.n]),title;
  if(on.length){
    eps=eps.map(e=>[e,on.reduce((s,t)=>s+(e.topics[t]||0),0)]).filter(x=>x[1]>=Math.min(...on.map(t=>floor(T[t])))).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
    title=on.map(t=>T[t]?.label||t).join(' + ');
  }
  if(q&&!tm.length){
    eps=eps.filter(e=>hay(e).includes(nq));
    if(!on.length){const g=e=>hasWords(e.g,nq);eps=[...eps.filter(g),...eps.filter(e=>!g(e))]}
    title=(title?title+' · ':'')+'“'+q+'”';
  }
  if(!on.length&&!q){
    h+=home();
    m.innerHTML=h;return;
  }
  h+=`<h2 class="lead">${esc(title)}</h2><p class="note">${eps.length} unwatched episode${eps.length===1?'':'s'}, ${on.length?'ranked by how much of the conversation is about it':'newest first, with guest matches on top'}.</p>`;
  if(q&&!tm.length&&details!=='ready')h+=`<p class="note">${details==='loading'?'Still loading episode details, so more matches may appear.':'Episode details could not be downloaded, so this only searches guests, titles and summaries.'}</p>`;
  if(found.length)h+=`<button class="alt" data-alt>${tm.length?`Search episodes that mention “${esc(q)}” instead`:`See the topic ${esc(found.map(t=>t.label).join(' + '))} instead`}</button>`;
  h+=eps.length?eps.slice(0,limit).map(e=>card(e,on)).join(''):`<p class="empty">No unwatched episodes found for that yet.</p>`;
  if(eps.length>limit)h+=`<button class="more" id="more">Show more</button>`;
  m.innerHTML=h;
}
function toggleTopic(id){
  const p=T[id]?.parent;
  if(sel.has(id)){sel.delete(id);if(p&&!kids(p).some(k=>sel.has(k.id)))sel.add(p)}
  else{sel.add(id);if(p)sel.delete(p);else kids(id).forEach(k=>sel.delete(k.id))}
  limit=25;all=false;view='find';render();$('chips').scrollLeft=$('subs').scrollLeft=0;scrollTo({top:0})}
function toggleWatched(n){
  n=String(n);
  if(watched[n])delete watched[n];
  else{watched[n]={n:+n,at:Date.now()};navigator.storage?.persist?.().catch(()=>{})}
  saveLocal();render();
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-t]');if(t)return toggleTopic(t.dataset.t);
  if(e.target.closest('[data-home]')){$('q').value='';sel.clear();alt=all=false;limit=25;view='find';render();return scrollTo({top:0})}
  if(e.target.closest('[data-all]')){all=true;limit=25;render();return scrollTo({top:0})}
  if(e.target.closest('[data-alt]')){alt=!alt;limit=25;return render()}
  const w=e.target.closest('[data-w]');if(w)return toggleWatched(w.dataset.w);
  if(e.target.closest('[data-tip]')){try{localStorage.setItem(TIP,'1')}catch(e){}return render()}
  if(e.target.closest('[data-retry]'))return load();
  if(e.target.closest('[data-export]'))return exportWatched();
  if(e.target.closest('[data-import]'))return $('file').click();
  if(e.target.id==='more'){limit+=25;render()}
});
$('f').addEventListener('submit',e=>{e.preventDefault();$('q').blur()});
let tmr;$('q').addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(()=>{limit=25;alt=all=false;view='find';render()},150)});
$('clr').addEventListener('click',()=>{$('q').value='';sel.clear();alt=all=false;limit=25;render()});
$('t-find').addEventListener('click',()=>{view='find';history.replaceState(null,'','./');render();scrollTo({top:0})});
$('t-watched').addEventListener('click',()=>{view='watched';history.replaceState(null,'','#watched');render();scrollTo({top:0})});
if(location.hash==='#watched')view='watched';

let toastTmr;
function toast(text,action){
  const t=$('toast');t.textContent=text;t.onclick=()=>{t.hidden=true;action?.()};t.hidden=false;
  clearTimeout(toastTmr);if(!action)toastTmr=setTimeout(()=>{t.hidden=true},4000);
}

async function exportWatched(){
  const name='jrea-watched-'+new Date().toLocaleDateString('en-CA')+'.json';
  const file=new File([JSON.stringify({app:'JREA',watched:Object.values(watched)})],name,{type:'application/json'});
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
    const list=JSON.parse(await f.text()).watched;if(!Array.isArray(list))throw 0;
    let added=0;
    for(const w of list){
      if(!Number.isInteger(w?.n)||w.n<1)continue;
      if(!watched[w.n]){added++;watched[w.n]={n:w.n,at:Number(w.at)||0}}
    }
    saveLocal();render();toast(added?`Restored ${added} watched episode${added===1?'':'s'}.`:'Everything in that backup was already ticked.');
  }catch(e){toast('That file is not a JREA backup.')}
});

// Data files are kept in the Cache API by version, so each version downloads once and then works offline.
const DATA_V=document.querySelector('meta[name=data-version]').content,DATA_CACHE='jrea-data';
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
    const d=await getData('core');
    d.episodes.forEach(e=>{e.g=norm(e.guest)});
    D=d;T=Object.fromEntries(d.topics.map(t=>[t.id,t]));render();
  }catch(e){
    console.error(e);
    $('main').innerHTML='<p class="empty">Could not load the episode list. Check your connection.</p><button class="more" data-retry>Try again</button>';return;
  }
  loadDetails();
}
async function loadDetails(){
  details='loading';
  try{
    const x=await getData('details');
    D.episodes.forEach(e=>{const d=x[e.n];if(d){e.keywords=d.k;e.sections=d.s;e.h=undefined}});
    details='ready';
  }catch(e){console.error(e);details='failed'}
  // The start screen shows none of this, so leave it alone there.
  if(view==='watched'||sel.size||$('q').value.trim())render();
}
load();
addEventListener('online',()=>{if(!D.episodes.length)load();else if(details==='failed')loadDetails()});

if('serviceWorker'in navigator){
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg=>{
    // A home screen app can stay open for days, so look for updates whenever it comes back.
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})});
  }).catch(e=>console.warn(e));
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('JREA has been updated. Tap to refresh.',()=>location.reload());had=true});
}
