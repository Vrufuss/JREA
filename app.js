const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let D={topics:[],episodes:[]},T={},sel=new Set(),view='find',limit=25,watched={},alt=false,details='loading',by={},max=0,from=0,opened=new Set();
// The episode page and keyword results sit on a trail, so Back returns to the exact screen and scroll position.
// `word` is a tapped keyword that opened a topic, kept so its definition can be shown there.
let kws={},defs={},runs=null,runsFailed=false,ep=0,kw=null,word='',trail=[];
const LS='jre-watched-v1';
try{watched=JSON.parse(localStorage.getItem(LS)||'{}')}catch(e){}
const saveLocal=()=>{try{localStorage.setItem(LS,JSON.stringify(watched))}catch(e){toast('Could not save on this phone. Storage may be full.')}};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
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
const get=n=>by[n]||{n:+n,guest:'Episode '+n,topics:{},status:'missing',g:'',h:''};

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
const hay=e=>e.h??=norm([e.guest,e.title,e.summary,...(e.keywords||[]),...(e.sections||[]),...(kws[e.n]||[])].join(' '));
const isGuest=q=>q.length>2&&D.episodes.some(e=>hasWords(e.g,q));
// "#911" always means the episode; a bare "911" is a topic first.
function numberSearch(raw){
  const m=/^(#?)\s*0*(\d+)$/.exec(raw);
  return m&&+m[2]>0&&+m[2]<=max&&(m[1]||!topicMatches(raw).length)?+m[2]:0;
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
// The beam under the saucer reaches further the more an episode is about the chosen topic.
function beam(e,score){
  let art,label;
  if(e.status==='mma'){
    label='MMA';
    art='<path d="M27 32h24l16 16v18L51 78H27L11 66V48Z" fill="none" stroke="#ff7d55" stroke-width="3"/><path d="m22 43 34 27M56 43 22 70M39 34v42M13 57h52" stroke="#ff7d55" stroke-width="1.5"/>';
  }else if(e.status){
    label='No score';
    art='<path d="M24 26h30l21 52H3Z" fill="none" stroke="#6b9a9b" stroke-width="2" stroke-dasharray="4 5"/>'+saucer(true);
  }else{
    const v=score==null?0:Math.round(Math.min(100,score)),x=21*v/100;
    label=score==null?'#'+e.n:v+'%';
    art='<path d="M24 26h30l21 52H3Z" fill="#1e4d54"/>'+(v?`<path d="M24 26h30L${54+x} ${26+52*v/100}H${24-x}Z" fill="#f1f59a"/>`:'')+saucer();
  }
  return `<div class="beam"><svg viewBox="0 0 78 82" aria-hidden="true">${art}</svg><b${e.status||score==null?' class="t"':''}>${esc(label)}</b></div>`;
}
const MAIN=6; // keywords shown on a card; the episode page shows them all
const words=(e,list)=>`<div class="kws">${list.map((k,i)=>`<button class="kw" data-kw="${i}" data-n="${esc(e.n)}">${esc(k)}</button>`).join('')}</div>`;
const bar=(t,p,on)=>`<div class="bar${on?' on':''}"><span>${esc(T[t]?.label||t)}</span><i><b style="width:${Math.min(100,+p||0)}%"></b></i><em>${Math.round(+p||0)}%</em></div>`;
const numLine=e=>`<div class="num">${['#'+esc(e.n),esc(fmtDate(e.date)),esc(dur(e.duration_min))].filter(Boolean).join(' · ')}</div>`;
function acts(e){
  const yt=safe(e.youtube)||'https://www.youtube.com/results?search_query='+encodeURIComponent('Joe Rogan Experience #'+e.n);
  const sp=safe(e.spotify)||'https://open.spotify.com/search/'+encodeURIComponent('Joe Rogan Experience #'+e.n);
  const w=!!watched[e.n];
  return `<div class="acts"><a class="yt" href="${esc(yt)}" target="_blank" rel="noopener">YouTube</a><a href="${esc(sp)}" target="_blank" rel="noopener">Spotify</a><button data-w="${esc(e.n)}" class="${w?'done':''}" aria-pressed="${w}">${w?'Watched ✓':'Mark watched'}</button></div>`;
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
   <div class="bars">${Object.entries(e.topics).filter(x=>x[1]>=3).sort((a,b)=>b[1]-a[1]).map(([t,p])=>bar(t,p)).join('')}</div>
   <p class="note">Topics overlap, so these can add up to more than 100%.</p>
  </article>`;
}
function card(e,on,closable){
  const score=on.length?on.reduce((s,t)=>s+(e.topics[t]||0),0):null;
  const rank=t=>on.includes(t)?2:on.includes(T[t]?.parent)?1:0;
  const top=Object.entries(e.topics).sort((a,b)=>(rank(b[0])-rank(a[0]))||b[1]-a[1]).slice(0,4);
  const r=kws[e.n];
  return `<article class="ep${r?' rich':''}${closable?' closable':''}">
   ${closable?`<button class="close" data-close="${esc(e.n)}" aria-label="Close episode ${esc(e.n)}">Close<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg></button>`:''}
   ${beam(e,score)}
   ${numLine(e)}
   <h2 class="guest">${r?`<button data-ep="${esc(e.n)}">${esc(e.guest||e.title)}</button>`:esc(e.guest||e.title)}</h2>
   ${e.status?`<p class="flag">${esc((STATUS[e.status]||STATUS.missing).text)}</p>`:''}
   ${r?words(e,r.slice(0,MAIN)):e.summary?`<p class="sum">${esc(e.summary)}</p>`:''}
   ${top.length?`<div class="bars">${top.map(([t,p])=>bar(t,p,on.includes(t))).join('')}</div>`:''}
   ${r?'<div class="open" aria-hidden="true">See the rundown<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m9 5 7 7-7 7"/></svg></div>':e.sections?.length?`<details class="in"><summary>Inside this episode</summary><ul>${e.sections.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`:''}
   ${e.status==='unreleased'?'':acts(e)}
  </article>`;
}
function row(n){
  const e=get(n);if(opened.has(n))return card(e,[],true);
  const top=Object.entries(e.topics).sort((a,b)=>b[1]-a[1])[0];
  const mma=e.status==='mma';
  const side=watched[n]&&!mma?'Watched ✓':e.status?(STATUS[e.status]||STATUS.missing).tag:top?`${T[top[0]]?.label||top[0]} ${Math.round(top[1])}%`:'';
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
  return `<section class="backup"><p class="note">Your watched list is stored only on this phone. Save a backup before you delete the app or change phones.</p><div>${Object.keys(watched).length?'<button class="more" data-export>Back up</button>':''}<button class="more" data-import>Restore</button></div></section>`;
}
const BACK='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
function go(change){
  trail.push({view,ep,kw,word,q:$('q').value,sel:[...sel],alt,limit,y:scrollY});
  change();render();scrollTo(0,0);
  try{history.pushState({depth:trail.length},'')}catch(e){}
}
function back(){
  const s=trail.pop();if(!s)return;
  ({view,ep,kw,word,alt,limit}=s);sel=new Set(s.sel);$('q').value=s.q;render();scrollTo(0,s.y);
}
// The Back button moves first and the history follows, so a swipe back and a tap end up the same.
function tapBack(){back();try{history.back()}catch(e){}}
history.scrollRestoration='manual'; // back() restores the position itself
addEventListener('popstate',e=>{const d=e.state?.depth||0;while(trail.length>d)back()});
function leaveTrail(){ep=0;kw=null;word='';trail=[]}
// Keywords and rundowns are compared without case, plurals or British and American spelling differences.
const stem=s=>norm(s).replace(/^the /,'').replace(/is(ations?|es?|ed|ing)\b/g,'iz$1').replace(/\bageing\b/g,'aging').replace(/\b(\w{2,}[^s\W])s\b/g,'$1');
// A few keywords are simply another name for a topic, which has better numbers behind it.
const SAME={ufo:'aliens-ufos',alien:'aliens-ufos','artificial intelligence':'ai','mixed martial arts':'mma','stand up comedy':'comedy','standup comedy':'comedy','stand up':'comedy',cannabi:'drugs-addiction',marijuana:'drugs-addiction',weed:'drugs-addiction','covid 19':'covid','ancient civilization':'ancient-civilisations','lost civilization':'ancient-civilisations','moon landing':'moon-landing',enoch:'book-of-enoch'};
const topicFor=k=>{const s=stem(k);return D.topics.find(t=>stem(t.label)===s||t.id===SAME[s])?.id};
// These words mean too many things to look for in the rundowns ("lead", "race"), so only episodes with the same keyword count.
const VAGUE=new Set(`2012 300 aid alone als android apple argo ark avatar badland bar barney billboard blade blue bombshell book
border bossy bowie bridge bumping burn business businesse cable cameo carnival carrie chad challenger
character chi children chip clinch clinton columbia columbu community competition copenhagen cover crack
crawford cream cue cutie dalla danger dating death density desert dexter dig dominion doom drag dune eagle ebi
emerson escape failure fall family fan felix ferguson fight fighting fine flore frozen gab georgia gi gin
glory goop gray greasing guard hack hail hamilton hash hawk health height hell him hulu icaru ice iceman
identity izzy jackass jaw jewel job joker judging justified kick kid kingdom kramer lance lead legit leonard
leverage local lost louie love magic management map mar mason meaning media mercury met meta mind mob molly
monopoly mose mustang nas nemesi nirvana noah nova opener orion outing paddle pain paul period pink play
plunder pool possum practice pride prince privilege progress prometheu punisher purpose quake queen race
rampage rating reaction reactor reading recovery regulation rescue reservation resistance restoration retreat
revolution roar rocky root rt rumble salt shadow shame showtime signal silo singer snap space speeding sphere
spirit splice sport staking stalling stargate statu stem stimulu strikeforce striking stroke subway success
survivor suspension tapping technology ted testing threat thriller titan tool tor trade training translation
troy truth turkey twilight uncharted undeniable undercover unplugged van venice weed x`.split(/\s+/));
let found={},lines,named;
function keywordEpisodes(k){
  const s=stem(k);if(found[s])return found[s];
  const list=runs?.lists[s];if(list)return found[s]=list;
  lines??=runs&&Object.fromEntries(Object.entries(runs.episodes).map(([n,run])=>[n,run.map(x=>' '+stem(x.join(' . '))+' ')]));
  // Which episodes have each keyword, and how far down their list it sits.
  if(!named){named={};for(const [n,list] of Object.entries(kws))list.forEach((x,i)=>{(named[stem(x)]??={})[n]??=i})}
  const score=Object.fromEntries(Object.entries(named[s]||{}).map(([n,i])=>[n,.5-i/50]));
  if(!VAGUE.has(s))for(const n in lines){
    const share=lines[n].filter(x=>x.includes(' '+s+' ')).length/lines[n].length;
    if(share)score[n]=(score[n]||0)+share;
  }
  // An episode with that very person as the guest comes first.
  if(s.includes(' '))for(const e of D.episodes)if(kws[e.n]&&hasWords(stem(e.guest),s))score[e.n]=2;
  const eps=Object.keys(score).sort((a,b)=>score[b]-score[a]||b-a).map(Number);
  return runs?found[s]=eps:eps;
}
// Everyday words and obscure names have no definition, and then nothing is shown.
const about=k=>{const d=defs[stem(k)];return d?`<p class="def">${esc(d)}</p>`:''};
function openKeyword(k,n){
  const topic=topicFor(k);
  go(()=>{ep=0;view='find';alt=false;limit=25;sel.clear();
    if(topic){kw=null;word=k;$('q').value='';sel.add(topic)}else{kw={t:k,n};word='';$('q').value=k}});
}
function render(){
  document.body.classList.toggle('on-page',!!ep);
  $('wc').textContent=Object.keys(watched).length?'('+Object.keys(watched).length+')':'';
  for(const v of['find','all','watched'])view===v?$('t-'+v).setAttribute('aria-current','page'):$('t-'+v).removeAttribute('aria-current');
  view==='all'?rangeChips():chips();
  const q=$('q').value.trim();$('clr').hidden=view!=='find'||(!q&&!sel.size);
  $('hero').hidden=!!ep||view!=='find'||!!q||!!sel.size;
  const m=$('main');
  if(ep){m.innerHTML=`<div class="backbar"><button data-back>${BACK}Back</button></div>`+episodePage(get(ep));return}
  let h=tip();
  const prev=trail.at(-1)?.ep;if(prev&&view==='find')h+=`<button class="alt to" data-back>${BACK}${esc(get(prev).guest)} #${prev}</button>`;
  if(view==='watched'){
    const ws=Object.keys(watched).map(get).sort((a,b)=>(watched[b.n].at||0)-(watched[a.n].at||0));
    h+=`<h2 class="lead">Watched</h2>`+(ws.length?ws.map(e=>card(e,[...sel])).join(''):'<p class="empty">Nothing ticked yet. Tap “Mark watched” on an episode and it moves here.</p>')+backup();
    m.innerHTML=h;return;
  }
  if(view==='all'){m.innerHTML=h+allEpisodes();return}
  if(kw){
    const eps=keywordEpisodes(kw.t).filter(n=>n!==kw.n&&!watched[n]).map(get);
    m.innerHTML=h+`<h2 class="lead">${esc(kw.t)}</h2>${about(kw.t)}<p class="note">${eps.length?`${eps.length} other unwatched episode${eps.length===1?'':'s'} where this comes up, with the ones that cover it most first.`:'No other unwatched episode covers this.'}</p>`+(runs||runsFailed?'':'<p class="note">Still loading rundowns, so more matches may appear.</p>')+eps.slice(0,limit).map(e=>card(e,[])).join('')+(eps.length>limit?'<button class="more" id="more">Show more</button>':'');
    return;
  }
  const num=numberSearch(q);
  if(num){m.innerHTML=h+`<h2 class="lead">Episode #${num}</h2>`+card(get(num),[...sel]);return}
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
  h+=`<h2 class="lead">${esc(title)}</h2>${word&&defs[stem(word)]&&stem(word)!==stem(title)?`<p class="def"><strong>${esc(word)}:</strong> ${esc(defs[stem(word)])}</p>`:about(word||q)}<p class="note">${eps.length} unwatched episode${eps.length===1?'':'s'}, ${on.length?'ranked by how much of the conversation is about it':'newest first, with guest matches on top'}.</p>`;
  if(q&&!tm.length&&details!=='ready')h+=`<p class="note">${details==='loading'?'Still loading episode details, so more matches may appear.':'Episode details could not be downloaded, so this only searches guests, titles and summaries.'}</p>`;
  if(found.length)h+=`<button class="alt" data-alt>${tm.length?`Search episodes that mention “${esc(q)}” instead`:`See the topic ${esc(found.map(t=>t.label).join(' + '))} instead`}</button>`;
  h+=eps.length?eps.slice(0,limit).map(e=>card(e,on)).join(''):`<p class="empty">No unwatched episodes found for that yet.</p>`;
  if(eps.length>limit)h+=`<button class="more" id="more">Show more</button>`;
  m.innerHTML=h;
}
function toggleTopic(id){
  if(kw){kw=null;$('q').value=''}
  word='';
  const p=T[id]?.parent;
  if(sel.has(id)){sel.delete(id);if(p&&!kids(p).some(k=>sel.has(k.id)))sel.add(p)}
  else{sel.add(id);if(p)sel.delete(p);else kids(id).forEach(k=>sel.delete(k.id))}
  limit=25;view='find';render();$('chips').scrollLeft=$('subs').scrollLeft=0;scrollTo({top:0})}
function toggleWatched(n){
  n=String(n);
  if(watched[n])delete watched[n];
  else{watched[n]={n:+n,at:Date.now()};navigator.storage?.persist?.().catch(()=>{})}
  saveLocal();render();
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-back]'))return tapBack();
  const p=e.target.closest('[data-ep]');if(p)return go(()=>{ep=+p.dataset.ep});
  const k=e.target.closest('[data-kw]');if(k)return openKeyword(kws[k.dataset.n][k.dataset.kw],+k.dataset.n);
  const o=e.target.closest('[data-open]');if(o){opened.add(+o.dataset.open);return render()}
  const x=e.target.closest('[data-close]');if(x){opened.delete(+x.dataset.close);return render()}
  const f=e.target.closest('[data-from]');if(f){from=+f.dataset.from;opened.clear();render();return scrollTo({top:0})}
  const t=e.target.closest('[data-t]');if(t)return toggleTopic(t.dataset.t);
  if(e.target.closest('[data-home]')){leaveTrail();$('q').value='';sel.clear();alt=false;view='find';render();return scrollTo({top:0})}
  if(e.target.closest('[data-alt]')){alt=!alt;limit=25;return render()}
  const w=e.target.closest('[data-w]');if(w)return toggleWatched(w.dataset.w);
  if(e.target.closest('[data-tip]')){try{localStorage.setItem(TIP,'1')}catch(e){}return render()}
  if(e.target.closest('[data-retry]'))return load();
  if(e.target.closest('[data-export]'))return exportWatched();
  if(e.target.closest('[data-import]'))return $('file').click();
  if(e.target.id==='more'){limit+=25;render()}
});
$('f').addEventListener('submit',e=>{e.preventDefault();$('q').blur()});
let tmr;$('q').addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(()=>{leaveTrail();limit=25;alt=false;view='find';render()},150)});
$('clr').addEventListener('click',()=>{leaveTrail();$('q').value='';sel.clear();alt=false;render()});
// Tapping Discover while already there goes back to the topic list.
$('t-find').addEventListener('click',()=>{if(view==='find'){$('q').value='';sel.clear();alt=false}show('find')});
$('t-all').addEventListener('click',()=>show('all'));
$('t-watched').addEventListener('click',()=>show('watched'));
function show(v){leaveTrail();view=v;history.replaceState(null,'',v==='find'?'./':'#'+v);render();scrollTo({top:0})}
if(['#all','#watched'].includes(location.hash))view=location.hash.slice(1);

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
    const [d,k]=await Promise.all([getData('core'),getData('keywords').catch(()=>({}))]);
    kws=k;
    d.episodes.forEach(e=>{e.g=norm(e.guest);e.topics??={};by[e.n]=e;max=Math.max(max,+e.n)});
    D=d;from=max;T=Object.fromEntries(d.topics.map(t=>[t.id,t]));render();
  }catch(e){
    console.error(e);
    $('main').innerHTML='<p class="empty">Could not load the episode list. Check your connection.</p><button class="more" data-retry>Try again</button>';return;
  }
  getData('definitions').then(d=>{defs=d;if(kw||word)render()}).catch(e=>console.warn(e));
  await loadRundowns();
  loadDetails();
}
async function loadRundowns(){
  runsFailed=false;
  try{runs=await getData('rundowns')}catch(e){console.error(e);runsFailed=true}
  if(ep||kw)render();
}
async function loadDetails(){
  details='loading';
  try{
    const x=await getData('details');
    D.episodes.forEach(e=>{const d=x[e.n];if(d){e.keywords=d.k;e.sections=d.s;e.h=undefined}});
    details='ready';
  }catch(e){console.error(e);details='failed'}
  // The start screen shows none of this, so leave it alone there.
  if(!ep&&!kw&&(view!=='find'||sel.size||$('q').value.trim()))render();
}
load();
addEventListener('online',()=>{if(!D.episodes.length)return load();if(runsFailed)loadRundowns();if(details==='failed')loadDetails()});

if('serviceWorker'in navigator){
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg=>{
    // A home screen app can stay open for days, so look for updates whenever it comes back.
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})});
  }).catch(e=>console.warn(e));
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('JREA has been updated. Tap to refresh.',()=>location.reload());had=true});
}
