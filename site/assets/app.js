/* Cottonwood Local front end. Reads the JSON files in /data that scripts/update.py keeps fresh. */
{
'use strict';
// ===== SITE OWNER: event submissions go to this address, through the same Google Apps Script as NAZ Veterans Local =====
const CONTACT='geicoflagstaff@gmail.com';
const ENDPOINT='https://script.google.com/macros/s/AKfycby5J6LX-eCBzfAMmP8L6Qz3vtIMJPWzqPp7ssM7mKG142pXuQqoNErCw0eq5XXIpKoK/exec';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'),ext='target="_blank" rel="noopener"';
const safe=u=>/^https?:\/\//i.test(u||'')?esc(u):'#',tel=p=>`<a href="tel:${p.replace(/^\+1/,'').replace(/ext.*/,'').replace(/\D/g,'')}">${esc(p.replace(/^\+1[ -]?/,'').replace(/ /g,(m,i,s)=>/ext/.test(s)?' ':'-'))}</a>`;
const maps=q=>'https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(q);
const pills=(a,on)=>a.map((l,i)=>`<button type="button" data-i="${i}" aria-pressed="${i==on}">${esc(l)}</button>`).join('');

// ---------- hero art ----------
$('balloons').innerHTML=[[1130,92,1.05,'#d8342b','#ffd02e'],[985,58,.62,'#7a2f8f','#ff9d2e'],[1330,130,.72,'#0b7fa8','#fff']].map(([x,y,s,a,b])=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-14 62-9 84M14 62 9 84" stroke="#5b3216" stroke-width="3"/><path d="M0-62C58-62 62 10 14 62H-14C-62 10-58-62 0-62z" fill="${a}"/><path d="M0-62C26-40 26 20 6 62H-6C-26 20-26-40 0-62z" fill="${b}"/><path d="M-46-22Q0-2 46-22L44-4Q0 16-44-4z" fill="#fff" opacity=".35"/><rect x="-11" y="82" width="22" height="17" rx="4" fill="#8a5a2b"/></g>`).join('');
$('vines').innerHTML=Array.from({length:4},(_,r)=>Array.from({length:9},(_,i)=>`<g transform="translate(${1010+i*48+r*10} ${376+r*13}) scale(${.6+r*.12})"><path d="M0 12V-6" stroke="#6b3f1d" stroke-width="4"/><ellipse cy="-8" rx="17" ry="9" fill="#2f7d3c"/><circle cx="-5" cy="-3" r="4" fill="#7a2f8f"/><circle cx="4" cy="-2" r="4" fill="#8f3fa6"/></g>`).join('')).join('');
const car=(x,c)=>`<g transform="translate(${x} 372)"><rect width="78" height="32" rx="5" fill="${c}"/><rect y="21" width="78" height="5" fill="#ffd02e"/>${[8,25,42,59].map(w=>`<rect x="${w}" y="6" width="12" height="11" rx="2" fill="#dff6ff"/>`).join('')}<circle cx="16" cy="34" r="6" fill="#222"/><circle cx="62" cy="34" r="6" fill="#222"/></g>`;
$('train').innerHTML='<path d="M0 413H480" stroke="#7a5a3a" stroke-width="5"/>'+car(100,'#1d5fa8')+car(184,'#0b6b63')+car(268,'#1d5fa8')+'<g transform="translate(352 366)"><path d="M0 0H50L56 10H84Q96 12 98 38H0z" fill="#c2410c"/><rect x="26" y="7" width="20" height="13" rx="2" fill="#dff6ff"/><path d="M0 27H97" stroke="#ffd02e" stroke-width="5"/><circle cx="18" cy="40" r="7" fill="#222"/><circle cx="76" cy="40" r="7" fill="#222"/></g>';
$('shops').innerHTML=[[520,84,96,'#d8342b','#fff','Café'],[606,70,120,'#ffc62e','#0b6b63','Books'],[678,96,104,'#0b7fa8','#ffd02e','Old Town'],[776,72,128,'#f2ede2','#c2410c','Wine'],[850,88,98,'#7a2f8f','#ffd02e','Music'],[940,70,114,'#e8773a','#fff','Bakery']].map(([x,w,h,c,a,n])=>{const st=w/8;return`<g transform="translate(${x} ${470-h})"><path d="M0 8H${w*.25}V0H${w*.75}V8H${w}V${h+4}H0z" fill="${c}"/><path d="M0 14H${w}" stroke="#0003" stroke-width="4"/><rect x="${w*.12}" y="21" width="${w*.76}" height="18" rx="3" fill="#143431"/><text x="${w/2}" y="35" text-anchor="middle" font-family="Lilita One,sans-serif" font-size="13.500" fill="#fff">${n}</text>${Array.from({length:8},(_,i)=>`<path d="M${i*st} ${h-52}h${st}v14q-${st/2} 9-${st} 0z" fill="${i%2?a:'#fff8ea'}"/>`).join('')}<rect x="${w*.1}" y="${h-32}" width="${w*.42}" height="26" rx="2" fill="#ffe9a8"/><rect x="${w*.62}" y="${h-33}" width="${w*.26}" height="37" rx="2" fill="#5b3216"/></g>`}).join('');
$('trees').innerHTML=[[58,512,1.35],[205,498,.95],[452,492,.9],[1078,490,.9],[1210,506,1.15],[1385,516,1.4]].map(([x,y,s],k)=>{const g=k%3==1?['#6fb03c','#8ec64a','#4f9234']:['#f0a81c','#ffc933','#d98a10'];return`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-10 8Q-5-40-7-62L-34-92-28-97-3-74 0-108 7-108 7-74 30-98 36-93 9-60Q8-30 13 8z" fill="#8b6a4a"/>${[[-38,-98,34,2],[38,-100,34,2],[0,-86,36,2],[-24,-126,34,0],[26,-128,35,0],[0,-152,32,0],[-32,-112,22,1],[12,-140,26,1],[34,-114,19,1],[-8,-104,20,1]].map(([a,b,r,c])=>`<circle cx="${a}" cy="${b}" r="${r}" fill="${g[c]}"/>`).join('')}</g>`}).join('');

// ---------- dates (Arizona time, yyyy-mm-dd) ----------
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Phoenix'}).format(new Date());
const D=s=>new Date(s+'T12:00:00Z'),fm=(s,o)=>D(s).toLocaleDateString('en-US',{timeZone:'UTC',...o}),gap=s=>Math.round((D(s)-D(today))/864e5),add=(s,n)=>new Date(+D(s)+n*864e5).toISOString().slice(0,10);
if(+today.slice(0,4)>2026)$('yr').textContent='2026–'+today.slice(0,4);

// ---------- built-in lists ----------
const card=(w,h,p,s,f)=>`<article class="card">${w?`<strong class="w">${w}</strong>`:''}<h3>${h}</h3>${p?`<p>${p}</p>`:''}${s?`<p class="s">${s}</p>`:''}<div class="f">${f}</div></article>`;
$('annual').innerHTML=[
['January to March','Eagle watch season','Clarkdale','Canyon train trips timed for bald and golden eagles.','https://verdecanyonrr.com/seasons/'],
['April','Cottonwood Vintage Run','Cottonwood','Held April 18 in 2026.','https://runcottonwood.com/'],
['April and May','Verde Valley Fair','Verde Valley Fairgrounds, 800 E Cherry St','Carnival, livestock and food. Held April 29 to May 3 in 2026. Vendor calendars list April 28 to May 2 for 2027, so confirm with the fair.','https://journalaz.com/?p=43803'],
['May','Verde Valley Wine Festival','Riverfront Park','More than 20 wineries, music and food trucks. Held May 9 in 2026, 11 am to 6 pm.','https://verdevalleywinefestival.com/'],
['October','Trick-or-treat in Old Town','Main Street','A yearly Old Town tradition for the little ones.','https://oldtown.org/featuredevents.html'],
['November','Walkin\' on Main','Old Town','Street fair with a car show, art and live music. Free to attend. Held November 14 in 2026, 11 am to 5 pm.','https://www.azwom.com/'],
['December','Cottonwood Christmas Parade','Main Street','The 72nd parade was December 5, 2026, at 11 am.','https://visitcottonwoodaz.org/holiday-events/'],
['December','Old Town Chocolate Walk','Old Town','Ticketed tastings at shops and tasting rooms. The 33rd walk was December 5, 2026, 3 to 7 pm.','https://www.oldtown.org/chocolate.html']
].map(a=>card(a[0],a[1],a[2],a[3],`<a href="${a[4]}" ${ext}>More about it</a>`)).join('');
$('off').innerHTML=[['City Hall','928-634-5526','827 N Main St'],['Police, not urgent','928-649-1397','199 S 6th St. Dispatch answers day and night.'],['Public Library','928-634-7559','100 S 6th St'],['Recreation Center','928-639-3200','150 S 6th St']].map(o=>`<div><h3>${o[0]}</h3><a class="big" href="tel:${o[1].replace(/-/g,'')}">${o[1]}</a><p>${o[2]} <a href="${maps(o[2].split('. ')[0]+', Cottonwood, AZ 86326')}" ${ext}>Map</a></p></div>`).join('');
$('nums').innerHTML=[['911','911','Emergency','Police, fire or ambulance'],['928-634-2251','9286342251','Verde Valley Medical Center','269 S Candy Ln. The emergency room is open 24 hours.'],['988','988','Suicide and Crisis Lifeline','Call or text, any hour, for yourself or someone else'],['211','211','211 Arizona','Housing, bills, food and family services'],['928-634-7869','9286347869','Old Town Mission','Food pantry and children\'s clothing'],['928-649-1397','9286491397','Police, not urgent','Cottonwood dispatch']].map(a=>`<div><b><a href="tel:${a[1]}">${a[0]}</a></b><strong>${a[2]}</strong><p>${a[3]}</p></div>`).join('');

// ---------- trivia ----------
const Q=[['How did Cottonwood get its name?',['A cotton farm','A circle of 16 cottonwood trees','A rancher named Cotton','A brand of lumber'],1,'The trees stood near the Verde River.'],['Which river runs past town?',['The Salt','The Gila','The Verde','The Little Colorado'],2,'Verde means green in Spanish.'],['When did Cottonwood become an incorporated town?',['1879','1912','1936','1960'],3,'It was settled in 1879 and incorporated in 1960.'],['Which nearby town does the Verde Canyon Railroad leave from?',['Jerome','Clarkdale','Cornville','Sedona'],1,'The round trip covers about 40 miles.'],['Who built the hilltop village at Tuzigoot?',['The Sinagua people','The U.S. Army','Copper miners','Spanish explorers'],0,'It has about 110 rooms and is around 1,000 years old.'],['What does the Old Town Jail Trail connect?',['Jerome and Clarkdale','The library and City Hall','Old Town and Riverfront Park','Two wineries'],2,'It starts at 1101 N Main St, by the old jail.']];
let qi=0,sc=0;const qz=()=>{const q=Q[qi];$('qz').innerHTML=q?`<p>Question ${qi+1} of ${Q.length}</p><h3>${q[0]}</h3>`+q[1].map((o,i)=>`<button type="button" class="o" data-i="${i}">${o}</button>`).join(''):`<h3>You got ${sc} of ${Q.length}</h3><p class="w">${sc>4?'Pure Old Town. Somebody hand you a sash.':sc>2?'Solid. You clearly know your way to Main Street.':'Good try. Time for a walk by the river.'}</p><button type="button" class="btn" data-n="r">Play again</button>`};
$('qz').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.n){if(b.dataset.n=='r')qi=sc=0;else qi++;return qz()}const q=Q[qi],i=+b.dataset.i,os=[...$('qz').querySelectorAll('.o')];os.forEach(o=>o.disabled=true);os[q[2]].classList.add('ok');if(i==q[2])sc++;else b.classList.add('no');$('qz').insertAdjacentHTML('beforeend',`<p class="w">${i==q[2]?'Correct.':'Not quite.'} ${q[3]}</p><button type="button" class="btn" data-n="1">${qi<Q.length-1?'Next question':'See my score'}</button>`)});

// ---------- live data ----------
let E=[],P=[],I=[],site={},full=false,qk=0,pk=0,pfull=false,bi=0;
const TC={'Arts & Music':'#a3187a',Recreation:'#2c7a3d',Community:'#5a3fd6',Family:'#c2410c',Closures:'#5a6664',Government:'#1d5fa8',Library:'#0b6b73','Food & Drink':'#8f2f5b',Fundraiser:'#b8231f'};
const TOWNS=['Camp Verde','Sedona','Jerome','Clarkdale','Cornville','Rimrock'];
const clean=e=>{const raw=e.location||'',loc=raw.replace(/\s*-?\s*Cottonwood,? AZ( \d{5})?$/,'').replace(/^-\s*/,'').trim(),x=(e.description||'').trim(),link=/^https?:\S+$/.test(x)?x:e.url,st=e.date<today?today:e.date;
return{t:e.title,d:st,end:e.end_date&&e.end_date>st?e.end_date:'',time:(e.time||'').replace(/:00/g,'').replace(/ ?AM/g,' am').replace(/ ?PM/g,' pm').replace(/ – /,' to '),raw:e.time||'',loc,town:/across the Verde Valley/.test(raw)?'Verde Valley':TOWNS.find(t=>(raw+' '+e.title).includes(t))||'Cottonwood',c:e.category||'Community',note:/^https?:/.test(x)?'':x,url:link,src:e.source}};
const QK=[['Everything',()=>1],['Fun stuff',e=>!/Closures|Government/.test(e.c)],['Next 7 days',e=>gap(e.d)<=7],['In Cottonwood',e=>e.town=='Cottonwood'&&e.c!='Closures'],['Free',e=>/\bfree\b/i.test(e.note)]];
const h24=s=>{const m=/(\d+):(\d\d) ?(AM|PM)/i.exec(s||'');return m?String(m[1]%12+(/p/i.test(m[3])?12:0)).padStart(2,'0')+m[2]+'00':''};
const gcal=e=>{const[a,b]=e.raw.split('–'),c=e.d.replace(/-/g,''),s=e.end?'':h24(a),z=h24(b)||(s?String(Math.min(+s.slice(0,2)+1,23)).padStart(2,'0')+s.slice(2):'');return esc('https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(e.t)+'&dates='+(s?c+'T'+s+'/'+c+'T'+z:c+'/'+add(e.end||e.d,1).replace(/-/g,''))+'&ctz=America/Phoenix&location='+encodeURIComponent([e.loc,e.town+', AZ'].filter(Boolean).join(', '))+'&details='+encodeURIComponent(e.url||''))};
const list=()=>{$('qk').innerHTML=pills(QK.map(k=>k[0]),qk);const a=$('f-town').value,b=$('f-type').value,w=+$('f-when').value,q=$('f-q').value.trim().toLowerCase();let m='';
const r=E.filter(e=>QK[qk][1](e)&&(!a||e.town==a)&&(!b||e.c==b)&&gap(e.d)<=w&&(!q||[e.t,e.loc,e.town,e.c,e.note].join(' ').toLowerCase().includes(q)));
$('list').innerHTML=(full?r:r.slice(0,12)).map(e=>{const k=fm(e.d,{month:'long',year:'numeric'}),h=k!=m?`<h3 class="mo">${m=k}</h3>`:'',c=TC[e.c]||'#5a3fd6';return h+`<article class="ev"><div class="d" style="background:${c}">${fm(e.d,{weekday:'short'})}<b>${fm(e.d,{day:'numeric'})}</b>${fm(e.d,{month:'short'})}</div><div><h3>${esc(e.t)}</h3><p><span class="tag" style="background:${c}">${esc(e.c)}</span><strong>${esc(e.town)}</strong>${e.time?', '+esc(e.time):e.c=='Closures'?'':', see link for time'}${e.end?', through '+fm(e.end,{month:'short',day:'numeric'}):''}</p><p class="s">${esc([e.loc,e.note].filter(Boolean).join('. ').replace(/\.\. /g,'. '))}</p></div><div class="l"><a href="${safe(e.url)}" ${ext}>Details</a><a href="${gcal(e)}" ${ext}>Add to Google Calendar</a></div></article>`}).join('')||'<p>Nothing matches. Try another town or clear the search.</p>';
if(!full&&r.length>12)$('list').insertAdjacentHTML('beforeend',`<button type="button" class="btn" id="more">Show all ${r.length} events</button>`)};
$('list').addEventListener('click',e=>{if(e.target.id=='more'){full=true;list()}});
$('qk').addEventListener('click',e=>{const b=e.target.closest('button');if(b){qk=+b.dataset.i;$('f-town').value=$('f-type').value='';list()}});
for(const i of['f-town','f-type','f-when','f-q'])$(i).addEventListener('input',()=>list());

const groups=()=>[{id:'*',label:'Must-see'},...(site.categories||[]).filter(c=>P.some(p=>p.category==c.id)),{id:'',label:'All'}];
const inG=(p,g)=>g.id=='*'?p.featured:!g.id||p.category==g.id;
const pl=()=>{const G=groups(),q=$('p-q').value.trim().toLowerCase(),g=G[pk]||G[0];$('pc').innerHTML=pills(G.map(x=>`${x.label} (${P.filter(p=>inG(p,x)).length})`),pk);
const r=P.filter(p=>q?[p.name,p.address,p.description].join(' ').toLowerCase().includes(q):inG(p,g));
$('pl').innerHTML=(pfull?r:r.slice(0,18)).map(p=>card('',esc(p.name),esc(p.address),esc([p.description,p.hours].filter(Boolean).join(' ')),(p.phone?tel(p.phone):'')+`<a href="${p.lat!=null&&!p.address?maps(p.lat+','+p.lon):maps(p.name+', '+(p.address||'Cottonwood')+(/AZ/.test(p.address||'')?'':', AZ'))}" ${ext}>Map</a>`+(p.website?`<a href="${safe(p.website)}" ${ext}>Website</a>`:''))).join('')+(!pfull&&r.length>18?`<div><button type="button" class="btn" id="pmore">Show all ${r.length}</button></div>`:'')||'<p>No matches. Try a shorter name.</p>'};
$('pc').addEventListener('click',e=>{const b=e.target.closest('button');if(b){pk=+b.dataset.i;pfull=false;$('p-q').value='';pl()}});
$('pl').addEventListener('click',e=>{if(e.target.id=='pmore'){pfull=true;pl()}});$('p-q').addEventListener('input',()=>pl());
$('cats').addEventListener('click',e=>{const b=e.target.closest('button');if(b){pk=groups().findIndex(g=>g.id==b.dataset.c);pfull=false;$('p-q').value='';pl();$('directory').scrollIntoView()}});

const brief=()=>{const i=I[bi];$('brs').innerHTML=pills(I.slice(0,5).map(x=>gap(x.date)?fm(x.date,{weekday:'short',month:'short',day:'numeric'}):'Today'),bi);if(!i){$('brief').innerHTML='<p>The first one appears after the next refresh.</p>';return}
const li=(x,t)=>`<li><a href="${safe(x.url)}" ${ext}>${esc(x.title)}</a>${t}</li>`;
$('brief').innerHTML=(bi>4?`<p><strong>${fm(i.date,{weekday:'long',month:'long',day:'numeric'})}</strong></p>`:'')+(i.weather?`<p>${esc(i.weather)}</p>`:'')+`<ul>${(i.events||[]).slice(0,5).map(x=>li(x,', '+fm(x.date,{weekday:'short',month:'short',day:'numeric'}))).join('')}${(i.news||[]).slice(0,3).map(x=>li(x,' ('+esc(x.source)+')')).join('')}</ul>`};
$('brs').addEventListener('click',e=>{const b=e.target.closest('button');if(b){bi=+b.dataset.i;brief()}});
const hash=()=>{const m=/^#issue-(\d{4}-\d\d-\d\d)$/.exec(location.hash),k=m?I.findIndex(i=>i.date==m[1]):-1;if(k>-1){bi=k;brief();$('newsletter').scrollIntoView()}};addEventListener('hashchange',hash);

// ---------- forms ----------
$('sub').addEventListener('submit',async e=>{e.preventDefault();const i=$('nl-mail'),m=$('nl-msg'),b=e.target.querySelector('button'),u=site.newsletter_url;
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value.trim())){m.textContent='Enter a valid email address.';return}if(!u){m.textContent='Signups open soon. Please check back in a few days.';return}
b.disabled=true;m.textContent='One moment…';
try{const r=await(await fetch(u,{method:'POST',body:JSON.stringify({email:i.value.trim(),town:'cottonwood',website:$('nl-hp').value})})).json();if(!r.success)throw 0;i.value='';m.textContent='Almost done. Check your inbox (and spam) for a link to confirm.'}catch{m.textContent='That didn’t go through. Please try again in a minute.'}b.disabled=false});
const ids=['s-name','s-date','s-time','s-place','s-link','s-note'];
$('sf').addEventListener('submit',async e=>{e.preventDefault();const v=ids.map(i=>$(i).value.trim()),day=fm(v[1],{weekday:'long',month:'long',day:'numeric',year:'numeric'}),tx=`Site: Cottonwood Local\nEvent: ${v[0]}\nDate: ${day}\nTime: ${v[2]||'not given'}\nPlace: ${v[3]}\nContact: ${v[4]||'not given'}\nNotes: ${v[5]||'none'}`,b=$('s-go');
b.disabled=true;b.textContent='Sending…';$('so').textContent='';let ok=false;
try{const x=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({website:$('s-hp').value,name:'Cottonwood Local: '+v[0],date:day,time:v[2],place:v[3],link:v[4],notes:v[5]})});ok=x.ok&&(await x.json()).success===true}catch{}
b.disabled=false;b.textContent='Send my event';
if(ok){$('sf').reset();$('so').innerHTML='<h3>Thank you. Your event was sent.</h3><p>A person checks each one before it goes on the calendar.</p>';return}
$('so').innerHTML=`<h3>One more step: email your event</h3><pre>${esc(tx)}</pre><p style="margin:10px 0">It hasn't been sent yet. Email it to <a href="mailto:${CONTACT}?subject=${encodeURIComponent('Cottonwood event: '+v[0])}&amp;body=${encodeURIComponent(tx)}">${CONTACT}</a>, or copy it.</p><button type="button" class="btn y" id="cp">Copy listing</button>`;
$('cp').onclick=async()=>{try{await navigator.clipboard.writeText(tx);$('cp').textContent='Copied'}catch{$('cp').textContent='Select the text above to copy'}}});

// ---------- start ----------
const get=async(f,d)=>{try{const r=await fetch(f+'.json',{cache:'no-cache'});return r.ok?await r.json():d}catch{return d}};
const keep=['f-town','f-type','f-when','f-q','p-q','nl-mail',...ids],hot=window.claude?.hot;
const start=async s=>{qz();
const[a,nw,ev,ps,w,al,is,st,rec]=await Promise.all([get('site',{}),get('data/news',[]),get('data/events',[]),get('data/places',[]),get('data/weather',null),get('data/alerts',[]),get('data/issues',[]),get('data/status',{}),get('data/recurring',[])]);
site=a;P=ps;I=[...is].sort((x,y)=>y.date<x.date?-1:1);E=ev.filter(e=>(e.end_date||e.date)>=today).map(clean).sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);
const opt=(x,l)=>`<option value="">${l}</option>`+[...new Set(x)].sort().map(o=>`<option>${esc(o)}</option>`).join('');
$('f-town').innerHTML=opt(E.map(e=>e.town),'All towns');$('f-type').innerHTML=opt(E.map(e=>e.c),'All types');
$('alerts').innerHTML=al.slice(0,2).map(x=>`<p>Alert: <a href="${safe(x.url)}" ${ext}>${esc(x.title)}</a></p>`).join('');
const n=E.find(e=>!/Closures|Government/.test(e.c));
$('glance').innerHTML=(n?`<div><b>${gap(n.d)?gap(n.d)+(gap(n.d)==1?' day':' days'):'Today'}</b><span>${gap(n.d)?'until ':''}${esc(n.t)}, ${esc(n.town)}</span></div>`:'')+`<div><b>${E.length} events</b><span>on the calendar across the Verde Valley</span></div><div><b>${P.length} places</b><span>in the local directory</span></div>`;
// weather only shows while the forecast is fresh
if(w?.periods?.length&&Date.now()-new Date(w.updated.replace(/T(\d\d:\d\d)([-+])/,'T$1:00$2'))<864e5)$('wx').innerHTML=w.periods.slice(0,8).reduce((r,p)=>{if(p.isDaytime||!r.length)r.push({n:p.name,s:p.short,hi:p.isDaytime?p.temp:null,lo:p.isDaytime?null:p.temp});else r[r.length-1].lo=p.temp;return r},[]).slice(0,4).map(d=>`<div>${esc(d.n)}<br><b>${d.hi!=null?d.hi+'°':''}${d.hi==null?d.lo+'°':''}</b>${d.hi!=null&&d.lo!=null?` <i>low ${d.lo}°</i>`:''}<p>${esc(d.s)}</p></div>`).join('');
$('wk').innerHTML=rec.map(r=>card(esc(r.when)+(r.time?', '+esc(r.time.replace(/:00/g,'').replace(/ ?AM/g,' am').replace(/ ?PM/g,' pm').replace(/ – /,' to ')):''),esc(r.title),esc(r.location),esc(r.note),`<a href="${maps((r.location||'').split(',')[0]+', Cottonwood, AZ')}" ${ext}>Map</a>`)).join('')
+card('First Saturday, 5 to 8 pm','Jerome Art &amp; Wine Walk','Downtown Jerome','Galleries and tasting rooms stay open late. Free to stroll.',`<a href="https://www.verdevalleyevents.com/event/jerome-art-walk/" ${ext}>Details</a><a href="${maps('Downtown Jerome, AZ')}" ${ext}>Map</a>`)
+card('Tuesday, Wednesday, Friday, Saturday','Clemenceau Heritage Museum','1 N Willard St','Tuesday and Wednesday 9 am to noon, Friday and Saturday 11 am to 3 pm. Free.',`<a href="https://clemenceaumuseum.com/" ${ext}>Website</a><a href="${maps('Clemenceau Heritage Museum, Cottonwood, AZ')}" ${ext}>Map</a>`);
const when=x=>x?new Date(x.replace(/T(\d\d:\d\d)([-+])/,'T$1:00$2')).toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'America/Phoenix'}):'',f=nw[0];
$('top1').innerHTML=f?`<div class="top1"><p style="margin:0">${esc(f.source)}, ${when(f.published)}</p><h3>${esc(f.title)}</h3>${f.summary?`<p>${esc(f.summary)}</p>`:''}<a class="btn y" href="${safe(f.url)}" ${ext}>Read the story</a></div>`:'<p>News appears here after the next refresh.</p>';
$('nw').innerHTML=nw.slice(1,13).map(x=>`<article><p class="w">${when(x.published)}</p><h3>${esc(x.title)}</h3>${x.summary?`<p class="s">${esc(x.summary)}</p>`:''}<a href="${safe(x.url)}" ${ext}>${esc(x.source)}</a></article>`).join('');
$('links').innerHTML=(site.city_links||[]).map(l=>`<li><a href="${safe(l.url)}" ${ext}>${esc(l.label)}</a></li>`).join('');
$('cats').innerHTML=(site.categories||[]).map(c=>[c,P.filter(p=>p.category==c.id).length]).filter(x=>x[1]&&/restaurants|shopping|services|lodging|health|entertainment/.test(x[0].id)).map(([c,k])=>`<button type="button" data-c="${esc(c.id)}"><b>${k}</b>${esc(c.label)}</button>`).join('');
document.querySelectorAll('[data-gh]').forEach(x=>{if(site.github_repo){x.href='https://github.com/'+site.github_repo+'/issues/new?template='+x.dataset.gh;x.target='_blank';x.rel='noopener'}});
const so=st.sources||{};$('src').innerHTML='<ul>'+Object.keys(so).filter(k=>!/Buttondown/.test(k)).map(k=>`<li>${esc(k)}: ${so[k].ok?'working, '+esc(so[k].count)+' items':'not responding'}</li>`).join('')+'</ul>';
$('updated').textContent=st.updated?'Last refreshed '+new Date(st.updated.replace(/T(\d\d:\d\d)([-+])/,'T$1:00$2')).toLocaleString('en-US',{timeZone:'America/Phoenix',dateStyle:'medium',timeStyle:'short'})+', Arizona time.':'';
if(s?.v){keep.forEach((i,k)=>{$(i).value=s.v[k]??''});if(!$('f-when').value)$('f-when').value='9999';qk=s.qk||0;pk=s.pk||0;qi=s.qi||0;sc=s.sc||0;qz()}
list();pl();brief();hash();
if(!s&&location.hash.length>1&&!/issue-/.test(location.hash))document.getElementById(location.hash.slice(1))?.scrollIntoView()};
hot?.snapshot?.(()=>({v:keep.map(i=>$(i).value),qk,pk,qi,sc}));
if(hot?.ready)hot.ready(start);else start();
}
