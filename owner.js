(()=>{
const MN=['መስከረም','ጥቅምት','ኅዳር','ታኅሣሥ','ጥር','የካቲት','መጋቢት','ሚያዝያ','ግንቦት','ሰኔ','ሐምሌ','ነሐሴ','ጳጉሜን'];
const fmt=new Intl.DateTimeFormat('en-US-u-ca-ethiopic',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
const eth=d=>{const o={};fmt.formatToParts(new Date(d)).forEach(p=>o[p.type]=parseInt(p.value));return o};
const iso=t=>new Date(t).toISOString().slice(0,10),DAY=864e5;
const today=()=>iso(Date.now()+3*36e5),ago=n=>iso(Date.parse(today())-n*DAY);
let R,X=[],year,month=0,editing=null,view='rep',per=1,range=null,form=false,paying=null;
const btn=document.createElement('button');btn.textContent='📊 ባለቤት';btn.dataset.tab='owner';btn.className='hidden';
document.querySelector('.tabs').append(btn);
const sec=document.createElement('section');sec.id='owner';sec.className='hidden';
document.querySelector('main').append(sec);
const show=()=>btn.classList.toggle('hidden',role!=='admin');
const base=render;render=(...a)=>{base(...a);show()};show();
btn.onclick=()=>{tab('owner');load()};
async function load(){
  if(!R)sec.innerHTML='<div class="panel">እየጫነ ነው...</div>';
  const [a,b]=await Promise.all([sb.rpc('alm_report'),sb.from('alm_expenses').select('*').order('paid_on',{ascending:false})]);
  if(a.error||b.error){sec.innerHTML='<div class="notice">መረጃ አልመጣም፦ '+esc((a.error||b.error).message)+'</div>';return}
  R=a.data;X=b.data;year??=eth(today()).year;draw();
}
// each expense is spread evenly over the days it covers, counted up to today
function perDay(){
  const m={},now=today();
  X.forEach(x=>{const s=Date.parse(x.from_date),e=Date.parse(x.to_date),v=x.amount/((e-s)/DAY+1);
    for(let t=s;t<=e&&iso(t)<=now;t+=DAY)m[iso(t)]=(m[iso(t)]||0)+v});
  return m;
}
function sum(E,ok){
  const r={s:0,p:0,x:0};
  R.days.forEach(d=>{if(ok(d.d)){r.s+=+d.s;r.p+=+d.p}});
  for(const d in E)if(ok(d))r.x+=E[d];
  return r;
}
// Ethiopian date <-> ISO
const toG=(y,m,d)=>iso((1724221+365*(y-1)+Math.floor(y/4)+30*m+d-31-2440588)*DAY);
const et=d=>{const e=eth(d);return e.day+' '+MN[e.month-1]+' '+e.year};
const net=r=>`<b style="color:var(--${r.p<r.x?'red':'green'})">${money(r.p-r.x)}</b>`;
const table=(head,rows)=>`<div class="tablewrap"><table><thead><tr><th>${head}</th><th>ሽያጭ</th><th>ትርፍ</th><th>ወጪ</th><th>የተጣራ</th></tr></thead><tbody>${rows.map(([n,r,a=''])=>`<tr ${a}><td>${n}</td><td>${money(r.s)}</td><td>${money(r.p)}</td><td>${money(r.x)}</td><td>${net(r)}</td></tr>`).join('')}</tbody></table></div>`;
const card=(n,v)=>`<div class="stat"><small>${n}</small><strong>${v}</strong></div>`;
const b=(a,label,on)=>`<button class="mini ${on?'':'secondary'}" ${a} style="margin:0 6px 8px 0">${label}</button>`;
const opts=(list,sel)=>list.map(([v,n])=>`<option value="${v}" ${v==sel?'selected':''}>${n}</option>`).join('');
const nums=(a,z)=>Array.from({length:z-a+1},(_,i)=>[a+i,a+i]);
function dateIn(id,label,d,optional){
  const e=d?eth(d):{},blank=optional?[['','—']]:[],y=eth(today()).year;
  return `<label>${label}</label><div style="display:grid;grid-template-columns:1fr 2fr 1.3fr;gap:6px"><select id="${id}d">${opts([...blank,...nums(1,30)],e.day)}</select><select id="${id}m">${opts([...blank,...MN.map((n,i)=>[i+1,n])],e.month)}</select><select id="${id}y">${opts([...blank,...nums(y-3,y+7)],e.year)}</select></div>`;
}
function read(id){
  const [d,m,y]=['d','m','y'].map(k=>+$(id+k).value);if(!d||!m||!y)return null;
  const g=toG(y,m,d),e=eth(g);return e.day===d&&e.month===m?g:undefined;
}
const P=[[1,'ዛሬ'],[7,'7 ቀን'],[14,'2 ሳምንት'],[15,'15 ቀን'],...nums(1,11).map(([n])=>[n*30,n+' ወር']),[365,'1 አመት'],[730,'2 አመት']];
function report(E){
  const now=today(),r=range?sum(E,d=>d>=range[0]&&d<=range[1]):sum(E,d=>d>=ago(per-1)&&d<=now);
  const years=[...new Set([...R.days.map(d=>d.d),...Object.keys(E),now].map(d=>eth(d).year))].sort();
  const inM=(d,m)=>{const e=eth(d);return e.year===year&&(!m||e.month===m)};
  const dates=month?[...new Set([...R.days.map(d=>d.d),...Object.keys(E)])].filter(d=>inM(d,month)).sort():[];
  return `<div class="panel">${[1,7,30,365].map(n=>b(`data-p="${n}"`,P.find(p=>p[0]===n)[1],!range&&per===n)).join('')}
  <select id="oMore">${opts([['','ተጨማሪ ጊዜ...'],...P,['c','ከቀን እስከ ቀን']],range?'c':per)}</select>
  <div id="oCustom" class="hidden">${dateIn('oF','ከቀን',range?range[0]:now)}${dateIn('oT','እስከ ቀን',range?range[1]:now)}<button id="oRange" style="margin-top:12px">አስላ</button></div>
  ${range?`<p class="muted">${et(range[0])} – ${et(range[1])}</p>`:''}</div>
  <div class="grid">${card('ሽያጭ',money(r.s))}${card('ትርፍ',money(r.p))}${card('ወጪ',money(r.x))}${card('የተጣራ ትርፍ',net(r))}</div>
  <div class="panel"><h2>የወር ዝርዝር</h2><select id="oY">${opts(years.map(y=>[y,y+' ዓ.ም']),year)}</select>
  <p class="muted">ዕለታዊ ዝርዝር ለማየት ወሩን ንካ።</p>${table('ወር',[...MN.map((n,i)=>[n,sum(E,d=>inM(d,i+1)),`data-m="${i+1}"`]),['<b>ድምር</b>',sum(E,d=>inM(d))]])}
  ${month?`<h2>${MN[month-1]} ${year}</h2>`+table('ቀን',dates.map(d=>[eth(d).day,sum({[d]:E[d]||0},y=>y===d)])):''}</div>
  ${years.length>1?`<div class="panel"><h2>አመታት ንጽጽር</h2>${table('አመት',years.map(y=>[y,sum(E,d=>eth(d).year===y)]))}</div>`:''}`;
}
function expenses(){
  const now=today(),f=editing||paying||{kind:'ኪራይ'},from=editing?f.from_date:now;
  const dur=[...nums(1,6).map(([n])=>[n,n+' ወር']),...nums(1,6).map(([n])=>[n*12,n+' አመት']),['c','ራሴ ቀን ልምረጥ']];
  if(!form)return `<button id="oNew" class="full">＋ ወጪ ጨምር</button><div class="panel"><h2>የወጪ መዝገብ</h2>${X.map(x=>`<p>${esc(x.kind)} · <b>${money(x.amount)}</b> ${esc(x.note)}<br><small class="muted">${et(x.from_date)} – ${et(x.to_date)}</small><br>${b(`data-e="${x.id}"`,'አስተካክል')}${b(`data-d="${x.id}"`,'ሰርዝ')}${x.next_due?b(`data-pay="${x.id}"`,'ቀጣዩን ክፈል'):''}</p>`).join('')||'<p class="muted">ገና ወጪ አልተመዘገበም።</p>'}</div>`;
  return `<div class="panel"><h2>${editing?'ወጪ አስተካክል':'አዲስ ወጪ'}</h2>
  <label>አይነት</label><select id="oK">${opts(['ኪራይ','ደሞዝ','ግብር','ህክምና','ሌላ'].map(n=>[n,n]),f.kind)}</select>
  <label>መጠን (Br)</label><input id="oA" type="number" inputmode="decimal" value="${f.amount||''}">
  ${dateIn('oP','የተከፈለበት ቀን',editing?f.paid_on:now)}${dateIn('oS','የሚሸፍነው ከ',from)}
  <label>ለምን ያህል ጊዜ</label><select id="oL">${opts(dur,editing?'c':1)}</select>
  <div id="oEnd" class="${editing?'':'hidden'}">${dateIn('oE','እስከ',editing?f.to_date:now)}</div>
  ${dateIn('oD','ቀጣይ መክፈያ (ማስታወሻ፣ አማራጭ)',editing?f.next_due:null,true)}
  <label>ማብራሪያ</label><input id="oN" value="${esc(f.note||'')}">
  <button id="oSave" style="margin-top:14px">አስቀምጥ</button> <button id="oCancel" class="secondary">ተው</button></div>`;
}
function capital(){
  const k=R.stock,z=R.days.reduce((a,d)=>a+d.z,0);
  return `<div class="grid">${card('በገባበት ዋጋ',money(k.cost))}${card('በሚሸጥበት ዋጋ',money(k.price))}${card('የሚጠበቅ ትርፍ',money(k.price-k.cost))}</div>${k.none||z?`<div class="notice">⚠️ መግዣ ዋጋ የሌላቸው፦ ${k.none} ዕቃ፣ ${z} ሽያጭ። ትርፉ ከእውነቱ ሊበልጥ ይችላል።</div>`:''}`;
}
function draw(){
  const now=today(),due=X.filter(x=>x.next_due&&x.next_due<=iso(Date.parse(now)+7*DAY));
  sec.innerHTML=due.map(x=>`<div class="notice" style="margin-bottom:8px">⏰ ${esc(x.kind)} ${esc(x.note)}፦ ${x.next_due<now?'ጊዜው አልፏል':'መክፈያ'} ${et(x.next_due)}</div>`).join('')+
  `<div style="margin-bottom:6px">${[['rep','📈 ሪፖርት'],['exp','💸 ወጪ'],['cap','📦 ካፒታል']].map(([v,n])=>b(`data-v="${v}"`,n,view===v)).join('')}</div>`+
  (view==='rep'?report(perDay()):view==='exp'?expenses():capital());
}
sec.onchange=e=>{
  const {id,value}=e.target;
  if(id==='oY'){year=+value;month=0;draw()}
  if(id==='oL')$('oEnd').classList.toggle('hidden',value!=='c');
  if(id==='oMore'&&value){if(value==='c')$('oCustom').classList.remove('hidden');else{per=+value;range=null;draw()}}
};
const close=()=>{form=false;editing=paying=null};
sec.onclick=async e=>{
  const t=e.target,d=t.dataset,row=t.closest('[data-m]'),find=id=>X.find(x=>x.id==id);
  if(row){month=+row.dataset.m;return draw()}
  if(d.v){view=d.v;close();return draw()}
  if(d.p){per=+d.p;range=null;return draw()}
  if(t.id==='oRange'){const a=read('oF'),z=read('oT');if(!a||!z||z<a)return alert('ቀኖቹን አረጋግጥ');range=[a,z];return draw()}
  if(t.id==='oNew'){form=true;return draw()}
  if(t.id==='oCancel'){close();return draw()}
  if(d.e){editing=find(d.e);form=true;draw()}
  if(d.pay){paying=find(d.pay);form=true;draw()}
  if(d.d&&confirm('ይሰረዝ?')){const {error}=await sb.from('alm_expenses').delete().eq('id',d.d);if(error)alert(error.message);load()}
  if(t.id==='oSave'){
    const from=read('oS'),len=$('oL').value,next=read('oD');let to=len==='c'?read('oE'):null;
    if(from&&len!=='c'){const s=eth(from),i=s.year*12+s.month-1+ +len;to=iso(Date.parse(toG(Math.floor(i/12),i%12+1,s.day))-DAY)}
    const v={kind:$('oK').value,amount:+$('oA').value,paid_on:read('oP'),from_date:from,to_date:to,next_due:next,note:$('oN').value.trim()};
    if(!(v.amount>0)||!v.paid_on||!from||!to||to<from||next===undefined)return alert('መጠኑንና ቀኖቹን አረጋግጥ');
    t.disabled=true;
    const q=sb.from('alm_expenses'),{error}=await(editing?q.update(v).eq('id',editing.id):q.insert(v));
    if(error){t.disabled=false;return alert(error.message)}
    if(paying){const r=await sb.from('alm_expenses').update({next_due:null}).eq('id',paying.id);if(r.error)alert(r.error.message)}
    close();load();
  }
};
})();
