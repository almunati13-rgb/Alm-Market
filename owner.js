(()=>{
const MN=['መስከረም','ጥቅምት','ኅዳር','ታኅሣሥ','ጥር','የካቲት','መጋቢት','ሚያዝያ','ግንቦት','ሰኔ','ሐምሌ','ነሐሴ','ጳጉሜን'];
const fmt=new Intl.DateTimeFormat('en-US-u-ca-ethiopic',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
const eth=d=>{const o={};fmt.formatToParts(new Date(d)).forEach(p=>o[p.type]=parseInt(p.value));return o};
const iso=t=>new Date(t).toISOString().slice(0,10),DAY=864e5;
const today=()=>iso(Date.now()+3*36e5),ago=n=>iso(Date.parse(today())-n*DAY);
let R,X=[],year,month=0,editing=null;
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
const table=(head,rows)=>`<div class="tablewrap"><table><thead><tr><th>${head}</th><th>ሽያጭ</th><th>ትርፍ</th><th>ወጪ</th><th>የተጣራ</th></tr></thead><tbody>${rows.map(([n,r,a=''])=>`<tr ${a}><td>${n}</td><td>${money(r.s)}</td><td>${money(r.p)}</td><td>${money(r.x)}</td><td><b style="color:var(--${r.p<r.x?'red':'green'})">${money(r.p-r.x)}</b></td></tr>`).join('')}</tbody></table></div>`;
const field=(id,label,type,v='')=>`<div><label>${label}</label><input id="${id}" type="${type}" value="${esc(String(v??''))}"></div>`;
function draw(){
  const E=perDay(),now=today(),k=R.stock,f=editing||{paid_on:now,from_date:now,to_date:now,kind:'ኪራይ'};
  const periods=[['ዛሬ',1],['1 ሳምንት',7],['2 ሳምንት',14],['15 ቀን',15],...[1,2,3,4,5,6,7,8,9,10,11].map(n=>[n+' ወር',n*30]),['1 አመት',365],['2 አመት',730]];
  const years=[...new Set([...R.days.map(d=>d.d),...Object.keys(E),now].map(d=>eth(d).year))].sort();
  const inM=(d,m)=>{const e=eth(d);return e.year===year&&(!m||e.month===m)};
  const due=X.filter(x=>x.next_due&&x.next_due<=iso(Date.parse(now)+7*DAY));
  const dates=month?[...new Set([...R.days.map(d=>d.d),...Object.keys(E)])].filter(d=>inM(d,month)).sort():[];
  const z=R.days.reduce((a,d)=>a+d.z,0);
  sec.innerHTML=due.map(x=>`<div class="notice" style="margin-bottom:8px">⏰ ${esc(x.kind)} ${esc(x.note)}፦ ${x.next_due<now?'ጊዜው አልፏል':'መክፈያ'} ${x.next_due}</div>`).join('')+
  `<div class="panel"><h2>ካፒታል</h2><p>በገባበት ዋጋ፦ <b>${money(k.cost)}</b><br>በሚሸጥበት ዋጋ፦ <b>${money(k.price)}</b><br>የሚጠበቅ ትርፍ፦ <b>${money(k.price-k.cost)}</b></p>${k.none||z?`<p class="muted">⚠️ መግዣ ዋጋ የሌላቸው፦ ${k.none} ዕቃ፣ ${z} ሽያጭ። ትርፉ ከእውነቱ ሊበልጥ ይችላል።</p>`:''}</div>
  <div class="panel"><h2>በጊዜ</h2>${table('ጊዜ',periods.map(([n,c])=>[n,sum(E,d=>d>=ago(c-1)&&d<=now)]))}
  <div class="formgrid">${field('oF','ከቀን','date',now)}${field('oT','እስከ ቀን','date',now)}</div><button id="oRange" class="secondary">አስላ</button><div id="oOut"></div></div>
  <div class="panel"><h2>በአመት</h2>${table('አመት',years.map(y=>[y,sum(E,d=>eth(d).year===y)]))}
  <label>አመት ምረጥ</label><select id="oY">${years.map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select>
  <p class="muted">ዕለታዊ ዝርዝር ለማየት ወሩን ንካ።</p>${table('ወር',[...MN.map((n,i)=>[n,sum(E,d=>inM(d,i+1)),`data-m="${i+1}"`]),['<b>ድምር</b>',sum(E,d=>inM(d))]])}
  ${month?`<h2>${MN[month-1]} ${year}</h2>`+table('ቀን',dates.map(d=>[eth(d).day,sum({[d]:E[d]||0},y=>y===d)])):''}</div>
  <div class="panel"><h2>${editing?'ወጪ አስተካክል':'ወጪ መዝግብ'}</h2><div class="formgrid">
  <div><label>አይነት</label><select id="oK">${['ኪራይ','ደሞዝ','ግብር','ህክምና','ሌላ'].map(n=>`<option ${n===f.kind?'selected':''}>${n}</option>`).join('')}</select></div>
  ${field('oA','መጠን (Br)','number',f.amount)}${field('oP','የተከፈለበት ቀን','date',f.paid_on)}${field('oS','የሚሸፍነው ከ','date',f.from_date)}${field('oE','እስከ','date',f.to_date)}${field('oD','ቀጣይ መክፈያ (ማስታወሻ)','date',f.next_due)}${field('oN','ማብራሪያ','text',f.note)}</div>
  <button id="oSave">አስቀምጥ</button> ${editing?'<button id="oCancel" class="secondary">ተው</button>':''}
  ${X.map(x=>`<p>${esc(x.kind)} · <b>${money(x.amount)}</b> · ${x.paid_on} ${esc(x.note)}<br><button class="mini secondary" data-e="${x.id}">አስተካክል</button> <button class="mini danger" data-d="${x.id}">ሰርዝ</button></p>`).join('')}</div>`;
}
sec.onchange=e=>{if(e.target.id==='oY'){year=+e.target.value;month=0;draw()}};
sec.onclick=async e=>{
  const t=e.target,row=t.closest('[data-m]');
  if(row){month=+row.dataset.m;return draw()}
  if(t.id==='oRange'){const a=$('oF').value,b=$('oT').value;$('oOut').innerHTML=table('ጊዜ',[[a+' – '+b,sum(perDay(),d=>d>=a&&d<=b)]])}
  if(t.id==='oCancel'){editing=null;draw()}
  if(t.dataset.e){editing=X.find(x=>x.id==t.dataset.e);draw();$('oK').scrollIntoView()}
  if(t.dataset.d&&confirm('ይሰረዝ?')){const {error}=await sb.from('alm_expenses').delete().eq('id',t.dataset.d);if(error)alert(error.message);load()}
  if(t.id==='oSave'){
    const v={kind:$('oK').value,amount:+$('oA').value,paid_on:$('oP').value,from_date:$('oS').value,to_date:$('oE').value,next_due:$('oD').value||null,note:$('oN').value.trim()};
    if(!(v.amount>0)||!v.paid_on||!v.from_date||!(v.to_date>=v.from_date))return alert('መጠኑንና ቀኖቹን አረጋግጥ');
    const q=sb.from('alm_expenses'),{error}=await(editing?q.update(v).eq('id',editing.id):q.insert(v));
    if(error)return alert(error.message);editing=null;load();
  }
};
})();
