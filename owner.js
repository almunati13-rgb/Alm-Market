// show at most 2 decimals (santim) everywhere
{const m=money;money=n=>m(round2(n))}
(()=>{
const MN=['መስከረም','ጥቅምት','ኅዳር','ታኅሣሥ','ጥር','የካቲት','መጋቢት','ሚያዝያ','ግንቦት','ሰኔ','ሐምሌ','ነሐሴ','ጳጉሜን'];
const fmt=new Intl.DateTimeFormat('en-US-u-ca-ethiopic',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
const eth=d=>{const o={};fmt.formatToParts(new Date(d)).forEach(p=>o[p.type]=parseInt(p.value));return o};
const iso=t=>new Date(t).toISOString().slice(0,10),DAY=864e5;
const today=()=>iso(Date.now()+3*36e5),ago=n=>iso(Date.parse(today())-n*DAY);
let D=[],R,X=[],year,month=0,editing=null,view='rep',per=1,range=null,form=false,paying=null;
// deleting happens only in the protected correction center
document.head.insertAdjacentHTML('beforeend','<style>[data-void],[data-del-debt],[data-jump-del]{display:none!important}</style>');
const btn=document.createElement('button');btn.textContent='📊 ባለቤት';btn.dataset.tab='owner';btn.className='hidden';
document.querySelector('.tabs').append(btn);
const sec=document.createElement('section');sec.id='owner';sec.className='hidden';
document.querySelector('main').append(sec);
// shortcut at the bottom of the debt tab: opens the correction center on debts
const fixDebt=document.createElement('div');fixDebt.style.cssText='margin-top:40px;text-align:center';
fixDebt.innerHTML='<button type="button" class="mini secondary">🛠 ማስተካከያ</button>';
$('debts').append(fixDebt);
fixDebt.onclick=()=>{tab('owner');view='fix';fk='debt';open=false;sel=pend=null;load()};
const show=()=>{btn.classList.toggle('hidden',role!=='admin');fixDebt.classList.toggle('hidden',role!=='admin')};
const base=render;render=(...a)=>{db.products=db.products.filter(p=>!p.deleted_at);base(...a);show()};show();
btn.onclick=()=>{tab('owner');view='rep';open=false;sel=pend=null;load()};
async function load(){
  if(!R)sec.innerHTML='<div class="panel">እየጫነ ነው...</div>';
  const [a,b,c]=await Promise.all([sb.rpc('alm_report'),sb.from('alm_expenses').select('*').order('paid_on',{ascending:false}),sb.from('alm_sales').select('name,total,discount,discount_reason,at').gt('discount',0).order('id',{ascending:false}).limit(30)]);
  D=c.data||[];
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
  // every day of the opened month; Pagume has 5 or 6 days
  const len=m=>m<13?30:(Date.parse(toG(year+1,1,1))-Date.parse(toG(year,13,1)))/DAY;
  const rows=MN.flatMap((n,i)=>{
    const m=i+1,open=month===m,row=[n+(open?' ▴':' ▾'),sum(E,d=>inM(d,m)),`data-m="${m}"`];
    return open?[row,...nums(1,len(m)).map(([day])=>{const g=toG(year,m,day);return ['&nbsp;&nbsp;&nbsp;ቀን '+day,sum({[g]:E[g]||0},y=>y===g),'style="background:rgba(0,0,0,.04)"']})]:[row];
  });
  const cut=D.length?`<div class="panel"><h2>የተሰጡ ቅናሾች (የቅርብ 30)</h2>${D.map(x=>`<p>${esc(x.name)} · <b>${money(+x.discount)}</b> · ${esc(x.discount_reason||'')}<br><small class="muted">${et(iso(Date.parse(x.at)+3*36e5))} · የተከፈለበት ዋጋ ${money(+x.total)}</small></p>`).join('')}</div>`:'';
  return `<div class="panel">${[1,7,30,365].map(n=>b(`data-p="${n}"`,P.find(p=>p[0]===n)[1],!range&&per===n)).join('')}
  <select id="oMore">${opts([['','ተጨማሪ ጊዜ...'],...P,['c','ከቀን እስከ ቀን']],range?'c':per)}</select>
  <div id="oCustom" class="hidden">${dateIn('oF','ከቀን',range?range[0]:now)}${dateIn('oT','እስከ ቀን',range?range[1]:now)}<button id="oRange" style="margin-top:12px">አስላ</button></div>
  ${range?`<p class="muted">${et(range[0])} – ${et(range[1])}</p>`:''}</div>
  <div class="grid">${card('ሽያጭ',money(r.s))}${card('ትርፍ',money(r.p))}${card('ወጪ',money(r.x))}${card('የተጣራ ትርፍ',net(r))}</div>
  <div class="panel"><h2>የወር ዝርዝር</h2><select id="oY">${opts(years.map(y=>[y,y+' ዓ.ም']),year)}</select>
  <p class="muted">የየቀኑን ውጤት ለማየት ወሩን (▾) ንካ።</p>${table('ወር',[...rows,['<b>ድምር</b>',sum(E,d=>inM(d))]])}</div>
  ${years.length>1?`<div class="panel"><h2>አመታት ንጽጽር</h2>${table('አመት',years.map(y=>[y,sum(E,d=>eth(d).year===y)]))}</div>`:''}`+cut;
}
function expenses(){
  const now=today(),f=editing||paying||{kind:'ኪራይ'},from=editing?f.from_date:now;
  const dur=[['d1','1 ቀን (በዕለቱ ብቻ)'],['d2','2 ቀን'],['d3','3 ቀን'],['d7','7 ቀን'],['d15','15 ቀን'],...nums(1,6).map(([n])=>[n,n+' ወር']),...nums(1,6).map(([n])=>[n*12,n+' አመት']),['c','ራሴ ቀን ልምረጥ']];
  if(!form)return `<button id="oNew" class="full">＋ ወጪ ጨምር</button><div class="panel"><h2>የወጪ መዝገብ</h2>${X.map(x=>`<p>${esc(x.kind)} · <b>${money(x.amount)}</b> ${esc(x.note)}<br><small class="muted">${et(x.from_date)} – ${et(x.to_date)}</small><br>${x.next_due?b(`data-pay="${x.id}"`,'ቀጣዩን ክፈል'):''}</p>`).join('')||'<p class="muted">ገና ወጪ አልተመዘገበም።</p>'}</div>`;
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
  (view==='rep'?report(perDay()):view==='exp'?expenses():view==='fix'?fix():capital())+
  (view!=='fix'?'<div style="margin-top:120px;text-align:center"><button class="mini secondary" data-v="fix">🛠 ማስተካከያ</button></div>':'');
}
sec.oninput=e=>{if(e.target.id==='fQ')e.target.closest('.panel').querySelectorAll(':scope>p').forEach(p=>p.classList.toggle('hidden',!norm(p.textContent).includes(norm(e.target.value))))};
sec.onchange=e=>{
  const {id,value}=e.target;
  if(id==='fYes')$('fSend').disabled=!e.target.checked;
  if(id==='oY'){year=+value;month=0;draw()}
  if(id==='oL')$('oEnd').classList.toggle('hidden',value!=='c');
  if(id==='oMore'&&value){if(value==='c')$('oCustom').classList.remove('hidden');else{per=+value;range=null;draw()}}
};
const close=()=>{form=false;editing=paying=null};
// ===== correction center: password, then review, tick, submit =====
let open=false,fk='item',sel=null,pend=null,H=[];
const FL={name:'ስም',qty:'ብዛት',cost:'መግዣ ዋጋ',price:'መሸጫ ዋጋ',bulk_price:'ጅምላ ዋጋ',kind:'አይነት',amount:'መጠን',note:'ማብራሪያ',from_date:'ከ',to_date:'እስከ',total:'ጠቅላላ ብር',customer:'ደንበኛ',phone:'ስልክ'};
let S=[],B=[];
const show1=(k,v)=>v==null||v===''?'—':k.endsWith('date')?et(v):esc(String(v));
const rowsOf=()=>({item:db.products,expense:X,sale:S,debt:B})[fk];
const title=x=>fk==='item'?x.name:fk==='sale'?x.name+' × '+x.qty+' · '+money(+x.total)+' · '+et(iso(Date.parse(x.at)+3*36e5)):fk==='debt'?x.customer+' · ቀሪ '+money(x.total-x.paid):x.kind+' · '+money(+x.amount)+' '+(x.note||'');
const diff=(o,n)=>Object.keys(n).filter(k=>String(o[k]??'')!==String(n[k]??'')).map(k=>`<div>${FL[k]}፦ <s>${show1(k,o[k])}</s> → <b>${show1(k,n[k])}</b></div>`).join('');
function fix(){
  if(!open)return `<div class="panel"><h2>🔒 ማስተካከያ</h2><label>ፓስወርድ</label><input id="fPass" type="password"><button id="fOpen" style="margin-top:12px">ክፈት</button></div>`;
  if(pend)return `<div class="panel"><h2>እርግጠኛ ነህ?</h2><p><b>${esc(title(pend.x))}</b></p>${pend.n?diff(pend.x,pend.n):'<p style="color:var(--red)"><b>ይሰረዛል</b> (በ30 ቀን ውስጥ መመለስ ትችላለህ)</p>'}
    <p><label><input type="checkbox" id="fYes" style="width:auto"> አዎ፣ ✓ እርግጠኛ ነኝ</label></p><button id="fSend" disabled>Submit</button> <button id="fBack" class="secondary">ተመለስ</button></div>`;
  if(sel){
    const x=sel,f=(k,type='number')=>`<label>${FL[k]}</label><input id="f_${k}" type="${type}" value="${esc(String(x[k]??''))}">`;
    return `<div class="panel"><h2>${esc(title(x))}</h2>${fk==='item'?f('name','text')+f('qty')+`<p class="muted">ብዛት በ ${esc(x.unit)}</p>`+f('cost')+f('price')+(+x.bulk_size?f('bulk_price'):''):fk==='sale'?f('qty')+f('total'):fk==='debt'?f('customer','text')+f('phone','tel')+f('total')+`<p class="muted">እስካሁን የተከፈለ፦ ${money(+x.paid)}</p>`:
      f('kind','text')+f('amount')+f('note','text')+dateIn('fF','ከ',x.from_date)+dateIn('fT','እስከ',x.to_date)}
      <button id="fOk" style="margin-top:14px">✓ ጨርሻለሁ</button> <button id="fCancel" class="secondary">ተው</button>
      <p style="margin-top:40px"><button id="fDel" class="mini danger">ሰርዝ</button></p></div>`;
  }
  const month30=iso(Date.now()-30*DAY);
  return `<div class="panel"><h2>🛠 ማስተካከያ</h2>${b('data-k="item"','ዕቃዎች',fk==='item')}${b('data-k="expense"','ወጪ',fk==='expense')}${b('data-k="sale"','ሽያጮች',fk==='sale')}${b('data-k="debt"','ዱቤ',fk==='debt')}
    <input id="fQ" type="search" placeholder="ፈልግ...">
    ${rowsOf().map(x=>`<p>${esc(title(x))}<br>${b(`data-s="${x.id}"`,'✎ ምረጥ')}</p>`).join('')||'<p class="muted">ምንም የለም</p>'}</div>
    <div class="panel"><h2>የለውጥ ታሪክ</h2>${H.map(h=>`<p>${et(iso(Date.parse(h.at)+3*36e5))} · <b>${esc(h.old.name||h.old.customer||h.old.kind)}</b> · ${h.new?'ተስተካክሏል'+diff(h.old,h.new):h.restored?'ተሰርዞ ተመልሷል':'ተሰርዟል'}${!h.new&&!h.restored&&h.at>month30?'<br>'+b(`data-r="${h.id}"`,'↩ መልስ'):''}</p>`).join('')||'<p class="muted">ባዶ ነው</p>'}</div>`;
}
const history=async()=>{
  S=(await sb.from('alm_sales').select('*').order('id',{ascending:false}).limit(200)).data||[];
  B=(await sb.from('alm_debts').select('*').gt('total',0).order('customer')).data||[];
  H=(await sb.from('alm_history').select('*').order('id',{ascending:false}).limit(30)).data||[]};
const done=async()=>{sel=pend=null;await refresh();await history();await load()};
async function fixClick(t){
  const d=t.dataset;
  if(t.id==='fOpen'){
    const {data}=await sb.auth.getUser(),{error}=await sb.auth.signInWithPassword({email:data.user?.email,password:$('fPass').value});
    if(error)return alert('ፓስወርዱ ትክክል አይደለም');
    if(queue().length)return alert('ገና ያልተላኩ አሉ፤ እስኪላኩ ጠብቅ');
    open=true;await history();return draw();
  }
  if(d.k){fk=d.k;return draw()}
  if(d.s){sel=rowsOf().find(x=>x.id==d.s);return draw()}
  if(t.id==='fCancel'){sel=null;return draw()}
  if(t.id==='fBack'){pend=null;return draw()}
  if(t.id==='fDel'){pend={x:sel,n:null};return draw()}
  if(t.id==='fOk'){
    const v=k=>$('f_'+k).value.trim(),n={};
    if(fk==='item'){n.name=v('name');['qty','cost','price',...(+sel.bulk_size?['bulk_price']:[])].forEach(k=>n[k]=v(k)===''?NaN:+v(k));
      if(!n.name||!(n.qty>=0)||!(n.cost>=0)||!(n.price>0))return alert('የገባውን አረጋግጥ')}
    else if(fk==='sale'){n.qty=+v('qty');n.total=+v('total');if(!(n.qty>0)||!(n.total>0))return alert('የገባውን አረጋግጥ')}
    else if(fk==='debt'){Object.assign(n,{customer:v('customer'),phone:v('phone'),total:+v('total')});if(!n.customer||!(n.total>=+sel.paid))return alert('ጠቅላላው ከተከፈለው ማነስ የለበትም')}
    else{Object.assign(n,{kind:v('kind'),amount:+v('amount'),note:v('note'),from_date:read('fF'),to_date:read('fT')});
      if(!n.kind||!(n.amount>0)||!n.from_date||!n.to_date||n.to_date<n.from_date)return alert('የገባውን አረጋግጥ')}
    if(!diff(sel,n))return alert('ምንም አልተቀየረም');
    const changed={};for(const k in n)if(String(sel[k]??'')!==String(n[k]))changed[k]=n[k];
    pend={x:sel,n:changed};return draw();
  }
  if(t.id==='fSend'||d.r){
    if(d.r&&!confirm('ይመለስ?'))return;
    t.disabled=true;
    const {error}=d.r?await sb.rpc('alm_restore',{p_id:+d.r}):await sb.rpc(fk==='sale'||fk==='debt'?'alm_edit2':'alm_edit',{p_kind:fk,p_id:pend.x.id,p_new:pend.n});
    if(error){t.disabled=false;return alert(error.message)}
    toast(t2());await done();
  }
}
const t2=()=>'✓ ተስተካክሏል';
sec.onclick=async e=>{
  const t=e.target,d=t.dataset,row=t.closest('[data-m]'),find=id=>X.find(x=>x.id==id);
  if(row){month=month===+row.dataset.m?0:+row.dataset.m;return draw()}
  if(d.v){view=d.v;open=false;sel=pend=null;close();return draw()}
  if(view==='fix')return fixClick(t);
  if(d.p){per=+d.p;range=null;return draw()}
  if(t.id==='oRange'){const a=read('oF'),z=read('oT');if(!a||!z||z<a)return alert('ቀኖቹን አረጋግጥ');range=[a,z];return draw()}
  if(t.id==='oNew'){form=true;return draw()}
  if(t.id==='oCancel'){close();return draw()}
  if(d.e){editing=find(d.e);form=true;draw()}
  if(d.pay){paying=find(d.pay);form=true;draw()}
  if(d.d&&confirm('ይሰረዝ?')){const {error}=await sb.from('alm_expenses').delete().eq('id',d.d);if(error)alert(error.message);load()}
  if(t.id==='oSave'){
    const from=read('oS'),len=$('oL').value,next=read('oD');let to=len==='c'?read('oE'):null;
    if(from&&len[0]==='d')to=iso(Date.parse(from)+(len.slice(1)-1)*DAY);
    else if(from&&len!=='c'){const s=eth(from),i=s.year*12+s.month-1+ +len;to=iso(Date.parse(toG(Math.floor(i/12),i%12+1,s.day))-DAY)}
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

// ===== one simple item form: wholesale + retail =====
(()=>{
const main=document.querySelector('main');
const foot=[...main.children].find(e=>e.textContent.includes('Management v'));if(foot)main.append(foot);
const old=[$('pname').closest('.panel'),$('stockInPanel')];old.forEach(p=>p.style.display='none');
const PACK={'ኩንታል':100,'ማዳበሪያ':50,'ካርቶን':'','ደርዘን':12,'ጀሪካን':'','ከረጢት':'','ጥቅል':'','box':'','packet':''};
const UNITS=['kg','liter','pcs','packet','box','ጠርሙስ','ጣሳ','ሜትር','ጀሪካን'];
const o=(v,n=v)=>`<option value="${v}">${n}</option>`;
const inp=(id,label,ph='')=>`<div id="${id}W"><label id="${id}L">${label}</label><input id="${id}" type="number" inputmode="decimal" min="0" step="any" placeholder="${ph}"></div>`;
const card=document.createElement('div');card.className='panel';
card.innerHTML=`<h2>ዕቃ መመዝገብ / ማሻሻል</h2>
<label>ዕቃ</label><select id="iPick"></select>
<label>አሻሻጥ (አማራጭ አቋራጭ)</label><select id="iKind"></select>
<label>ስም</label><input id="iName" autocomplete="off" placeholder="ለምሳሌ ቡና">
<label>በችርቻሮ የሚሸጥበት መለኪያ</label><select id="iUnit">${UNITS.map(u=>o(u)).join('')}</select>
<label>በጅምላ የሚሸጥበት</label><select id="iPack">${o('','ጅምላ የለም')}${Object.keys(PACK).map(u=>o(u)).join('')}</select>
${inp('iSize','')}${inp('iCost','')}${inp('iPrice','')}${inp('iDisc','','ለምሳሌ 500')}${inp('iBulk','')}${inp('iPacks','')}${inp('iLoose','','0')}
<div id="iSum" class="notice" style="margin-top:12px"></div>
<button id="iSave" class="full" style="margin-top:12px">አስቀምጥ</button>`;
old[0].before(card);
const item=()=>db.products.find(p=>String(p.id)===$('iPick').value);
const num=id=>+$(id).value||0;
function list(){
  const v=$('iPick').value;
  $('iPick').innerHTML=o('','＋ አዲስ ዕቃ')+db.products.map(p=>o(p.id,esc(p.name))).join('');
  $('iPick').value=[...$('iPick').options].some(x=>x.value===v)?v:'';
}
function calc(){
  const u=$('iUnit').value,k=$('iPack').value,size=k?num('iSize'):1,p=item();
  $('iSizeW').classList.toggle('hidden',!k);$('iBulkW').classList.toggle('hidden',!k);$('iDiscW').classList.toggle('hidden',!k);$('iDiscL').textContent='ለ1 '+k+' የምትቀንሰው (ቅናሽ Br)';$('iLooseW').classList.toggle('hidden',!k);
  $('iSizeL').textContent='1 '+k+' ስንት '+u+' ነው?';
  $('iCostL').textContent='የ1 '+(k||u)+' መግዣ ዋጋ';
  $('iBulkL').textContent='የ1 '+k+' መሸጫ ዋጋ (ጅምላ)';
  $('iPriceL').textContent='የ1 '+u+' መሸጫ ዋጋ (ችርቻሮ)';
  $('iPacksL').textContent=(p?'አዲስ የገባ':'ያለህ')+' ብዛት በ'+(k||u);
  $('iLooseL').textContent='ትርፍራፊ በ'+u+' (ካለ)';
  const c=size?num('iCost')/size:0,r=num('iPrice'),w=num('iBulk'),add=num('iPacks')*size+(k?num('iLoose'):0);
  const line=(n,v)=>`<div>${n}፦ <b style="color:var(--${v<0?'red':'green'})">${money(round2(v))}</b></div>`;
  $('iSum').innerHTML=(p?`<div>አሁን ያለው፦ <b>${p.qty} ${esc(u)}</b></div>`:'')+(c&&r?line('ችርቻሮ ትርፍ በ1 '+u,r-c):'')+
    (k&&size&&r&&w?`<div>1 ${esc(k)}፦ በችርቻሮ ${money(round2(r*size))} − ቅናሽ ${money(round2(r*size-w))} = <b>${money(w)}</b></div>`:'')+
    (k&&size&&c&&w?line('ጅምላ ትርፍ በ1 '+k,w-num('iCost'))+(r?line('1 '+k+' በችርቻሮ ቢሸጥ ትርፍ',r*size-num('iCost')):''):'')+
    (add?`<div>ወደ ክምችት የሚገባ፦ <b>${round6(add)} ${esc(u)}</b></div>`:'');
}
function fill(){
  const p=item();
  ['iName','iSize','iCost','iDisc','iBulk','iPrice','iPacks','iLoose'].forEach(i=>$(i).value='');
  $('iPack').value='';$('iUnit').value='kg';
  $('iKind').value='';
  if(p){
    if(![...$('iUnit').options].some(x=>x.value===p.unit))$('iUnit').add(new Option(p.unit,p.unit));
    const size=+p.bulk_size||0;
    $('iName').value=p.name;$('iUnit').value=p.unit;$('iPrice').value=p.price;
    if(size){$('iPack').value=p.bulk_unit;$('iSize').value=size;$('iBulk').value=+p.bulk_price;sync('iBulk')}
    $('iCost').value=round2(p.cost*(size||1))||'';
  }
  calc();
}
// wholesale price = retail price × package size − discount; either one can be typed
const sync=id=>{
  const full=round2(num('iPrice')*num('iSize'));if(!full||!$('iPack').value)return;
  if(id==='iBulk')$('iDisc').value=$('iBulk').value===''?'':round2(full-num('iBulk'));
  else if($('iDisc').value!=='')$('iBulk').value=round2(full-num('iDisc'));
  else if($('iBulk').value!=='')$('iDisc').value=round2(full-num('iBulk'));
};
card.oninput=e=>{if(e.target.id!=='iPick'){sync(e.target.id);calc()}};
const KINDS=[['በኪሎ እና በኩንታል','kg','ኩንታል',100],['በኪሎ እና በማዳበሪያ','kg','ማዳበሪያ',50],['በሊትር እና በጀሪካን','liter','ጀሪካን',''],['በቁጥር እና በካርቶን','pcs','ካርቶን',''],['በቁጥር እና በደርዘን','pcs','ደርዘን',12],['በኪሎ ብቻ','kg','',''],['በቁጥር ብቻ','pcs','','']];
$('iKind').innerHTML=o('','— ምረጥ —')+KINDS.map((k,i)=>o(i,k[0])).join('');
card.onchange=e=>{
  if(e.target.id==='iKind'){const k=KINDS[e.target.value];if(k){$('iUnit').value=k[1];$('iPack').value=k[2];$('iSize').value=k[3];sync('iSize');calc()}return}
  if(e.target.id==='iPick')return fill();
  if(e.target.id==='iPack'){$('iSize').value=PACK[e.target.value]??'';sync('iSize');calc()}
};
$('iSave').onclick=async()=>{
  const p=item(),name=$('iName').value.trim(),u=$('iUnit').value,k=$('iPack').value,size=k?num('iSize'):1,other=name&&findProductByName(name);
  if(other&&other.id!==p?.id)return alert('ይህ ዕቃ አለ፤ ከ "ዕቃ" ዝርዝር ውስጥ ምረጠው');
  if(!name||!(size>0)||!(num('iCost')>0)||!(num('iPrice')>0)||(k&&!(num('iBulk')>0)))return alert('ስምና ዋጋዎችን ሙላ');
  if(k===u)return alert('የችርቻሮ እና የጅምላ መለኪያ መለያየት አለበት');
  const c=num('iCost')/size;
  if((num('iPrice')<c||(k&&num('iBulk')<num('iCost')))&&!confirm('መሸጫው ከመግዣው ያንሳል። ይቀመጥ?'))return;
  const args={p_id:p?p.id:null,p_name:name,p_unit:u,p_price:num('iPrice'),p_cost:c,p_add:round6(num('iPacks')*size+(k?num('iLoose'):0)),b_unit:k};
  if(k){args.b_size=size;args.b_price=num('iBulk')}
  if(await saveItem(args)){$('iPick').value='';fill()}
};
const show2=()=>card.classList.toggle('hidden',role!=='admin');
const prev=render;render=(...a)=>{prev(...a);list();show2()};
jumpToStockUpdate=id=>{list();$('iPick').value=String(id);fill();card.scrollIntoView({behavior:'smooth'})};
list();fill();show2();
})();

// ===== discount with a reason at sale time =====
(()=>{
const box=document.createElement('div');
box.innerHTML=`<label>ቅናሽ (Br፣ ካለ)</label><input id="sDisc" type="number" inputmode="decimal" min="0" step="any" placeholder="0">
<div id="sWhy" class="hidden"><label>የተቀነሰበት ምክንያት (አማራጭ)</label><select id="sReason"><option value="">— ምረጥ —</option><option>በብዛት ስለገዛ</option><option>ቋሚ ደንበኛ</option><option>ድርድር</option><option>የቆየ / የተጎዳ ዕቃ</option><option>ሌላ</option></select><input id="sNote" class="hidden" placeholder="ምክንያቱን ጻፍ" style="margin-top:8px"></div>
<p id="sNet" class="muted"></p>`;
$('saleTotalPreview').after(box);
const gross=()=>{const p=sellList().find(x=>x.id==$('sellProduct').value),e=$('sellUnit');const q=e.dataset.quantity!==undefined?+e.dataset.quantity:parseSaleQuantity(e.value);return p&&q>0?round2(p.price*q):0};
const show=()=>{const d=+$('sDisc').value||0;$('sWhy').classList.toggle('hidden',!d);$('sNote').classList.toggle('hidden',$('sReason').value!=='ሌላ');const g=gross();$('sNet').innerHTML=d&&g?'የሚከፈለው፦ <b>'+money(round2(g-d))+'</b>':''};
box.oninput=box.onchange=show;
const reset=()=>{['sDisc','sReason','sNote'].forEach(i=>$(i).value='');show()};
const baseApply=applyLocal;
applyLocal=o=>{
  const d=o.fn==='sell'&&o.args.p_discount;if(!d)return baseApply(o);
  const n=db.sales.length;baseApply({...o,args:{...o.args,p_paid:round2(o.args.p_paid+d)}});
  const s=db.sales[n];if(!s)return;
  s.total=round2(s.total-d);s.price=round2(s.total/s.qty);s.type=!s.creditAmount?'cash':s.creditAmount>=s.total?'credit':'split';
};
const baseAct=act;
act=async(fn,args)=>{
  if(fn!=='sell')return baseAct(fn,args);
  const d=round2(+$('sDisc').value||0);
  if(!d){const ok=await baseAct(fn,args);if(ok)reset();return ok}
  if(args.p_item<0){const v=sellList().find(x=>x.id===args.p_item);args={...args,p_item:-args.p_item,p_bulk:true,p_qty:round6(args.p_qty*v.size)}}
  const p=db.products.find(x=>x.id===args.p_item);
  if(!p||args.p_qty>p.qty){alert('በቂ ክምችት የለም');return false}
  const net=round2((args.p_bulk?p.bulk_price/p.bulk_size:p.price)*args.p_qty-d),why=$('sReason').value==='ሌላ'?$('sNote').value.trim():$('sReason').value;
  if(!(d>0&&net>0)){alert('ቅናሹ ትክክል አይደለም');return false}
  const paid=$('payType').value==='cash'?net:args.p_paid;
  if(paid>net){alert('የተከፈለው ከሚከፈለው ይበልጣል');return false}
  if(paid<net&&!args.p_customer.trim()){alert('የደንበኛ ስም አስገባ');return false}
  const op={op:crypto.randomUUID(),fn,args:{...args,p_paid:paid,p_discount:d,p_reason:why},at:new Date().toISOString()};
  setQueue([...queue(),op]);applyLocal(op);render();toast(t('saved'));reset();sync();return true;
};
})();
