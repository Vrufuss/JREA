// Works out which episodes answer a search, and how much of each one covers it.
// There is no page code in here, because tools/build.mjs uses it too.

export const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
// Text is compared without case, plurals or British and American spelling differences.
export const stem=s=>norm(s).replace(/^the /,'').replace(/is(ations?|es?|ed|ing)\b/g,'iz$1').replace(/\bageing\b/g,'aging').replace(/\b(\w{2,}[^s\W])s\b/g,'$1');
const SKIP=new Set(`a an and are as at be been but by can did do does for from had has have he her him his how i if in into is it its not
of on or our out she so that the their them then there they this to up us was we were what when where which who why will with you your
about after over than more dr best talk talking talked discus discuss discussed discusse discussing episode podcast jre joe rogan`.split(/\s+/));
// The words of a text that say something about its subject.
export const terms=s=>stem(s).split(' ').filter(w=>w&&!SKIP.has(w));

// Different names for one thing, so a search for any of them finds them all.
const ALSO=`sasquatch|bigfoot
mk ultra|mkultra
cold plunge|ice bath
float tank|isolation tank|sensory deprivation
microbiome|gut bacteria
anunnaki|annunaki|anunaki
vegan|veganism
testosterone|trt|hormone replacement
near death experience|nde
jiu jitsu|bjj|jujitsu|jiujitsu|ju jitsu
muay thai|muaythai
chatgpt|chat gpt|gpt
freemason|freemasonry|masonic|mason
hypnosis|hypnotist|hypnotize|hypnotherapy
marijuana|cannabis|weed|pot
psilocybin|magic mushroom|shroom
world war ii|world war 2|world war two|second world war|wwii|ww2
world war 1|world war one|first world war|wwi|ww1
russia|russian
china|chinese
israel|israeli
ukraine|ukrainian
mexico|mexican
iran|iranian
egypt|egyptian
islam|islamic|muslim
christianity|christian
judaism|jewish
native american|american indian
wolf|wolves
chimp|chimpanzee
orca|killer whale
mountain lion|cougar
steroid|peds|performance enhancing drug
donald trump|trump
barack obama|obama
vladimir putin|putin
anthony fauci|fauci
adolf hitler|hitler
mark zuckerberg|zuckerberg
joey diaz|joey coco diaz
robert f kennedy|robert kennedy|rfk`.split('\n').map(l=>l.split('|').map(a=>terms(a).join(' ')));

// Searches that name a whole topic, which has better numbers behind it than a search for the word.
const NAMES={
  'aliens-ufos':'aliens|ufo|uap|extraterrestrials|non human intelligence',
  conspiracies:'conspiracy|conspiracies|conspiracy theory|conspiracy theories',
  'moon-landing':'moon landing|moon hoax|fake moon landing|faked moon landing|moon landing fake|moon landing faked|nasa hoax',
  'jfk-assassinations':'assassination|jfk assassination|kennedy assassination|killed jfk|killed kennedy',
  '911-false-flags':'911|9/11|september 11',
  epstein:'epstein|jeffrey epstein',
  'election-rigging':'rigged election|stolen election|election fraud',
  'covid-cover-ups':'covid origins',
  'secret-societies':'secret society|secret societies|global elites',
  'suspicious-deaths':'suspicious deaths',
  'hidden-history':'hidden history|suppressed history|suppressed technology',
  'media-manipulation':'media manipulation',
  'book-of-enoch':'enoch',
  'ark-of-the-covenant':'lost ark|arc of the covenant',
  'ancient-civilisations':'ancient civilisations|lost civilisations|ancient history',
  paranormal:'paranormal|supernatural|cryptids',
  religion:'religion',
  consciousness:'consciousness',
  'space-physics':'space|outer space',
  ai:'ai|artificial intelligence',
  'tech-internet':'tech|technology',
  'science-evolution':'science',
  environment:'environment',
  psychedelics:'psychedelics',
  'drugs-addiction':'drugs',
  health:'health',
  covid:'covid|covid 19|coronavirus|pandemic',
  fitness:'fitness',
  mindset:'psychology|mindset',
  mma:'mma|mixed martial arts|martial arts|fighting',
  'sports-games':'sports',
  hunting:'hunting',
  animals:'animals|wildlife',
  adventure:'adventure',
  cars:'cars',
  politics:'politics',
  'free-speech-media':'free speech',
  'culture-identity':'culture war',
  'war-world':'war|military|geopolitics',
  crime:'crime',
  history:'history',
  'money-business':'money|business|economy',
  comedy:'comedy|comedian|stand up|stand up comedy|standup|standup comedy',
  music:'music|musicians',
  'film-tv':'movies|films',
  'relationships-family':'relationships',
  'food-drink':'food',
};

// These words mean too many things to look for in the text ("lead", "race"), so episodes that have them as a keyword come first.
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
troy truth turkey twilight uncharted undeniable undercover unplugged van venice x`.split(/\s+/));

const pad=s=>` ${s} `;
// A list of phrases is kept as one string, " first phrase | second phrase ", because one long string is quick to search on a phone.
const line=list=>pad(list.map(x=>terms(x).join(' ')).join(' | '));
// What tools/build.mjs saves for an episode: the words of its section summaries, one for every four minutes or so,
// then the keywords and the rundown lines that say something no single section does.
export function pack({k=[],s=[]},run=[]){
  const words=x=>[...new Set(terms(x))],parts=s.map(words),join=l=>pad(l.map(p=>p.join(' ')).join(' | '));
  const extra=l=>join(l.map(words).filter(ws=>ws.length&&!parts.some(p=>ws.every(w=>p.includes(w)))));
  return[join(parts),extra(k),extra(run.map(x=>x.join(' ')))];
}

let topics=[],episodes=[],keywords={},texts=null,lists={},all=null,memo=new Map(),names=null,known=null,holders=null;
export function setData(core,kws){({topics,episodes}=core);keywords=kws;all=names=known=holders=null;memo.clear()}
export function setText(t){texts=t;all=null;memo.clear();records()} // ready before the first search, not during it
export function setLists(l){lists=Object.fromEntries(Object.entries(l).map(([k,v])=>[terms(k).join(' '),v]))}

const FIELDS=['text','kw','sum','more','run'];
const records=()=>all??=episodes.map(e=>{
  const [text,more,run]=texts?.[e.n]||[' ',' ',' '];
  return{n:+e.n,guest:line(String(e.guest).replace(/\(.*?\)/g,'').split(/[&,]/)),text,more,run,kw:line(keywords[e.n]||[]),sum:line([e.summary]),parts:text.split('|').length};
});
// Every episode a word turns up in, and where: the guest's name, or the place it has in each field.
function scan(p){
  let m=memo.get(p);if(m)return m;
  m=new Map();
  for(const r of records()){
    const h={guest:r.guest.includes(p)};let hit=h.guest;
    for(const f of FIELDS){h[f]=[];if(r[f].includes(p)){hit=true;r[f].split('|').forEach((x,i)=>x.includes(p)&&h[f].push(i))}}
    if(hit)m.set(r,h);
  }
  if(memo.size>80)memo.delete(memo.keys().next().value);
  memo.set(p,m);return m;
}
// Which words each place in a field has, as bits.
function places(hs,f){
  const out=new Map();
  hs.forEach((h,i)=>h?.[f].forEach(at=>out.set(at,out.get(at)|1<<i)));
  return out;
}
const given=hs=>hs.reduce((b,h,i)=>h?.guest?b|1<<i:b,0);
// How many episodes have all the words in one place. The guest is there the whole time, so their name counts everywhere.
function together(ps){
  const ms=ps.map(scan).sort((a,b)=>a.size-b.size),full=(1<<ms.length)-1;let n=0;
  ms[0].forEach((_,r)=>{
    const hs=ms.map(m=>m.get(r));if(!hs.every(Boolean))return;
    const g=given(hs);
    if(g===full||FIELDS.some(f=>[...places(hs,f).values()].some(b=>(b|g)===full)))n++;
  });
  return n;
}

// Letters to add, drop, change or swap to turn one word into another, or 9 if that takes more than `max`.
function slips(a,b,max){
  if(Math.abs(a.length-b.length)>max)return 9;
  let before,prev=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){
    const row=[i];
    for(let j=1;j<=b.length;j++){
      row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1]!==b[j-1]));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],before[j-2]+1);
    }
    if(Math.min(...row)>max)return 9;
    before=prev;prev=row;
  }
  return prev[b.length];
}
// Correctly spelt words that are close to a typed one, nearest and commonest first.
function near(w,max){
  if(/\d/.test(w))return[];
  if(!known){known=new Map();for(const r of records())for(const x of new Set((r.guest+r.kw+r.sum).split(' ')))if(x&&x!=='|')known.set(x,(known.get(x)||0)+1)}
  const out=[];
  known.forEach((n,x)=>{const d=slips(w,x,max);if(d&&d<=max)out.push({x,d,n,first:x[0]===w[0]})});
  return out.sort((a,b)=>a.d-b.d||b.first-a.first||b.n-a.n).slice(0,12);
}
// How a word is really written, for "Showing results for".
function written(w){
  for(const list of [episodes.map(e=>e.guest),...Object.values(keywords)])for(const s of list){
    const x=norm(s).split(' ').find(x=>terms(x)[0]===w);if(x)return x;
  }
  return w;
}
// Reads the words as typed unless that finds next to nothing. Then the last word may be unfinished, or one may be misspelt.
function settle(ws){
  const ps=ws.map(pad),n=together(ps),short=ws.length>1&&ws.at(-1).length<3;
  if(n>2&&!short)return{ps};
  const open=[...ps.slice(0,-1),' '+ws.at(-1)],m=together(open);
  if(m>2&&m>=5*n)return{ps:open};
  if(n>2)return{ps};
  const fixes={},rare=ws.map((w,i)=>[scan(ps[i]).size,i]).filter(([size])=>size<=10).sort((a,b)=>a[0]-b[0]);
  for(const [found,i] of rare){
    const w=ws[i],rest=ps.filter((p,j)=>j!==i&&scan(p).size);
    const max=rest.length?(w.length<3?0:w.length<4?1:2):w.length<4?0:w.length<7||found?1:2;
    if(!max||(found&&Object.keys(fixes).length))continue;
    const best=near(w,max).map(c=>({...c,hits:together([...rest,pad(c.x)])})).sort((a,b)=>b.hits/b.d-a.hits/a.d)[0];
    // A word that does exist is only replaced when the other spelling is far more likely.
    if(best&&(found?best.hits>=5*(n+1)*best.d:best.hits||!rest.length)){ps[i]=pad(best.x);fixes[w]=best.x}
  }
  return{ps:m&&!Object.keys(fixes).length?open:ps,fixes};
}

// One way of wording the search. `worth` says how much a section counts when it has only some of the words:
// "Musk" nearly always comes with "Elon", so it is enough on its own, while "diet" is not enough for "carnivore diet".
function reading(ps){
  const ms=ps.map(scan),full=(1<<ps.length)-1,has=new Map(),count=new Uint32Array(full+1);
  ms.forEach((m,i)=>m.forEach((_,r)=>has.set(r,has.get(r)|1<<i)));
  has.forEach(b=>{for(let s=b;s;s=s-1&b)count[s]++});
  const worth=(b,g=0)=>{if(!(b&~g))return 0;const v=count[full]/count[b|g];return v>=.5?v:0};
  return{ps,ms,full,has,worth};
}
// Rare words say more about a search, so an episode without all of them still counts if it has enough of the rare ones.
function some({ps,ms}){
  const v=ms.map(m=>Math.log(1+records().length/(1+m.size))),total=v.reduce((a,b)=>a+b,0);
  return b=>{const s=v.reduce((s,x,i)=>b>>i&1?s+x:s,0)/total;return s>=.55?s:0};
}

// Finds the episodes for a search. Each one gets a score from 0 to 1, a cautious estimate of how much of the conversation covers it:
// checked against 1,787 full transcripts, the average for each score is about right up to 15% and too low above that.
// Groups: `guest` has them on the show, `main` covers it, `brief` only touches on it, `loose` has some of the words.
export function find(q,{tapped=false}={}){
  let ws=[...new Set(terms(q))];
  const s=ws.join(' ')||stem(q),out={guest:[],main:[],brief:[],loose:[],vague:VAGUE.has(s),fixed:'',line:()=>{},has:()=>false};
  holders??=episodes.reduce((m,{n})=>{(keywords[n]||[]).forEach(k=>{const x=[...new Set(terms(k))].join(' ')||stem(k);m.has(x)||m.set(x,new Set());m.get(x).add(+n)});return m},new Map());
  const own=holders.get(s),list=lists[s]&&new Set(lists[s]);
  // Nothing but small words, like "the WHO" or "Joe".
  if(!ws.length){episodes.forEach(e=>{if(own?.has(+e.n))out.main.push([+e.n,0]);else if(pad(stem(e.guest)).includes(pad(s)))out.guest.push([+e.n,null])});return out}
  ws=ws.slice(0,6);
  const {ps,fixes={}}=tapped||own||ALSO.some(l=>l.includes(s))?{ps:ws.map(pad)}:settle(ws);
  const base=ps.map(p=>p.endsWith(' ')?p.trim():p.trim()+'*');
  if(Object.keys(fixes).length)out.fixed=norm(q).split(' ').map(w=>fixes[terms(w)[0]]?written(fixes[terms(w)[0]]):w).join(' ');
  // The same search in other words: as typed, corrected, with another name for the thing, or with two words joined ("skin walker").
  const wordings=new Set([base.join(' ')]);
  if(out.fixed&&together(ws.map(pad)))wordings.add(ws.join(' '));
  const said=pad(base.join(' '));
  for(const group of ALSO){const hit=group.filter(a=>said.includes(pad(a))).sort((a,b)=>b.length-a.length)[0];if(hit)for(const a of group)if(a!==hit)wordings.add(said.replace(pad(hit),pad(a)).trim())}
  base.forEach((w,i)=>{if(i&&/^[a-z]+$/.test(base[i-1]+w)&&scan(pad(base[i-1]+w)).size>1)wordings.add([...base.slice(0,i-1),base[i-1]+w,...base.slice(i+1)].join(' '))});
  const rs=[...wordings].map(x=>reading([...new Set(x.split(' '))].slice(0,6).map(w=>w.endsWith('*')?' '+w.slice(0,-1):pad(w))));

  const score=(r,rs,worth)=>{
    const best=new Map();let bonus=0,firm=false,guest=false,byName=false,told=false;
    for(const x of rs){
      const hs=x.ms.map(m=>m.get(r));let g=given(hs);
      // Robb Wolf is a guest for "wolf", but not for "wolves".
      if(g===x.full&&x!==rs[0]&&x.ps.length<2)continue;
      if(g===x.full){guest=true;g=0}
      else if(g&&r.guest.split('|').some(p=>{const ws=p.trim().split(' ');return ws.length>1&&ws.every(w=>x.ps.includes(pad(w)))}))byName=true;
      const whole=b=>(b&~g)&&(b|g)===x.full;
      places(hs,'text').forEach((b,at)=>{const v=(worth||x.worth)(b,g);if(v>(best.get(at)||0))best.set(at,v);if(whole(b))firm=true});
      const first=f=>Math.min(...[...places(hs,f)].filter(([,b])=>whole(b)).map(([at])=>at));
      const k=first('kw'),o=first('sum'),m=first('more');
      if(first('run')<Infinity)told=true;
      if(told||Math.min(k,o,m)<Infinity)firm=true;
      bonus=Math.max(bonus,(k<Infinity?.03*Math.max(0,1-k/20):0)+(o<Infinity?.02:0)+(m<Infinity?.01:0));
    }
    let sum=0;best.forEach(v=>sum+=v);
    // Episodes that only the rundown places cover it for about 5% on average, so they aren't left to the brief ones.
    return{guest,byName,firm,score:Math.max(sum/r.parts+bonus,told&&!sum?.04:0)};
  };
  const rest=[];
  for(const r of new Set(rs.flatMap(x=>[...x.has.keys()]))){
    const x=score(r,rs),row=[r.n,Math.min(1,x.score)];
    if(list){if(list.delete(r.n))out.main.push(row);continue}
    if(x.guest&&!(tapped&&ws.length<2))out.guest.push([r.n,null]); // a tapped "ICE" isn't about Ice Cube
    else if(!x.firm||!x.score)rest.push(r);
    else if(out.vague&&!own?.has(r.n)){if(!tapped)out.loose.push(row)}
    else if(x.byName)out.guest.push(row);
    else out[!texts||Math.round(x.score*100)>=4||out.vague?'main':'brief'].push(row);
  }
  list?.forEach(n=>out.main.push([n,0])); // picked by hand for what they cover, without the word itself
  // Nothing much has every word, so offer what has most of them.
  if(!tapped&&!list&&!out.vague&&out.guest.length+out.main.length<(ws.length>2?3:1)){
    const part=some(rs[0]);
    for(const r of rest){const x=score(r,[rs[0]],part);if(x.score)out.loose.push([r.n,Math.min(1,x.score)])}
  }
  for(const k of['guest','main','brief','loose'])out[k].sort((a,b)=>(b[1]??2)-(a[1]??2)||b[0]-a[0]);
  const bits=(x,text)=>{const t=pad(terms(text).join(' '));return x.ps.reduce((b,p,i)=>t.includes(p)?b|1<<i:b,0)};
  // The part of an episode's rundown that matches best, and whether a word in it is one of the reasons.
  out.line=(n,run)=>{
    const r=records().find(r=>r.n===n),gs=rs.map(x=>given(x.ms.map(m=>m.get(r))));let best,top=0;
    const rate=text=>Math.max(...rs.map((x,i)=>x.worth(bits(x,text),gs[i])));
    for(const part of run){const v=rate(part.join(' '))+rate(part[0])/2;if(v>top){top=v;best=part}}
    return best;
  };
  out.has=word=>rs.some(x=>bits(x,word));
  return out;
}

// The words of a name in a fixed order, so "hoax moon landing" is the same as "Moon landing hoax".
const key=s=>terms(s).sort().join(' ');
const named=()=>names??=new Map(topics.flatMap(t=>[t.label,...(NAMES[t.id]||'').split('|')].map(a=>[key(a),t.id])).filter(([k])=>k));
// The topic a search names, if it names one.
export const topicFor=q=>named().get(key(q));
// A topic worth offering beside a search for words: one with that name among others, or whose label starts with what was typed.
export function topicNear(q){
  const ws=terms(q),has=a=>{const t=terms(a);return t.length&&t.every(w=>ws.includes(w))};
  if(!ws.length)return;
  const aliases=topics.flatMap(t=>(t.aliases||[]).map(a=>[a,t.id]));
  const best=list=>list.sort((a,b)=>terms(b[0]).length-terms(a[0]).length)[0]?.[1];
  return aliases.find(([a])=>key(a)===key(q))?.[1]
    ||best([...named(),...aliases.filter(([a])=>terms(a).length>1)].filter(([a])=>has(a)))
    ||topics.find(t=>{const l=terms(t.label);return ws.slice(0,-1).every(w=>l.includes(w))&&ws.at(-1).length>2&&l.some(w=>w.startsWith(ws.at(-1)))})?.id;
}
