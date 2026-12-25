// ===== simple layout: bottom bar, one "sell" place, big buttons. Changes the look only. =====
(()=>{
const css=document.createElement('style');css.textContent=`
body{padding-bottom:calc(86px + env(safe-area-inset-bottom))}
header{padding:12px 14px 18px}
.hero-text,.toolbar,#offlineNote{display:none}
.top{gap:8px}.brand{margin-right:auto}
.hbtn{background:rgba(255,255,255,.16);color:#fff;padding:8px 11px;font-size:13px}
main{margin-top:0;padding-top:10px}
main:not(.athome)>.grid{display:none}
.tabs{position:fixed;left:0;right:0;bottom:0;z-index:50;margin:0;gap:0;background:#fff;border-top:1px solid var(--line);
  padding:4px 4px calc(4px + env(safe-area-inset-bottom));box-shadow:0 -4px 16px rgba(20,40,28,.08);overflow:visible}
.tabs button{flex:1;min-width:0;border:0;background:none;padding:6px 2px;font-size:11.5px;border-radius:12px}
.tabs button::before{display:block;font-size:21px;line-height:1.3}
.tabs [data-tab=home]::before{content:'🏠'}.tabs [data-tab=sell]::before{content:'🛒'}
.tabs [data-tab=products]::before{content:'📦'}.tabs [data-tab=debts]::before{content:'📒'}.tabs [data-tab=owner]::before{content:'📊'}
.tabs button.active{background:var(--green-soft);color:var(--green);box-shadow:none}
.tabs [data-tab=scan],.tabs [data-tab=search]{display:none}
input,select{font-size:16px;min-height:48px}input[type=checkbox]{min-height:0}
button{min-height:44px}button.mini{min-height:34px}
.toast{bottom:96px}
.seg{display:flex;gap:6px;background:#e8eee9;padding:5px;border-radius:14px;margin-top:4px}
.seg button{flex:1;background:none;color:var(--muted)}
.seg button.on{background:#fff;color:var(--green);box-shadow:var(--shadow)}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
.tiles button{min-height:96px;border-radius:18px;font-size:15px}
.tiles b{display:block;font-size:28px;margin-bottom:4px}
.tiles .wide{grid-column:1/-1;min-height:58px}
.row{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px}
.row:last-child{border:0}
`;
document.head.append(css);
const main=document.querySelector('main'),top=document.querySelector('.top');

// header: search and log out
const hb=(label,title,fn)=>{const b=document.createElement('button');b.type='button';b.className='hbtn';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;top.insertBefore(b,$('langBtn'));return b};
hb('🔎','ፈልግ',()=>{tab('search');$('globalSearch').focus()});
hb('ውጣ','ውጣ',()=>{if(confirm('ከappው ትወጣለህ?'))$('logout').click()});
const owner=document.querySelector('.tabs [data-tab=owner]');if(owner)owner.textContent='ባለቤት';

// selling: one tab, two ways
let way=localStorage.getItem('alm_way')==='sell'?'sell':'scan';
const go=name=>{tab(name);if(name==='sell'||name==='scan'){way=name;try{localStorage.setItem('alm_way',name)}catch(e){}}};
['sell','scan'].forEach(id=>{
  const s=document.createElement('div');s.className='seg';
  s.innerHTML=`<button type="button" data-w="scan" class="${id==='scan'?'on':''}">📷 በscan</button><button type="button" data-w="sell" class="${id==='sell'?'on':''}">✍️ በእጅ</button>`;
  s.onclick=e=>{const w=e.target.dataset.w;if(!w||w===id)return;if(id==='scan')$('tabHome').click();go(w)}; // leaving scan also closes the camera
  $(id).prepend(s);
});
const oldScan=$('sell').querySelector(':scope>.panel button.full');
if(oldScan&&oldScan.textContent.includes('ስካን'))oldScan.parentElement.style.display='none';
const baseTab=tab;
tab=name=>{
  baseTab(name);main.classList.toggle('athome',name==='home');
  if(name==='scan')$('tabSell').classList.add('active');
  window.scrollTo(0,0);
};
$('tabSell').onclick=()=>go(way);
main.classList.add('athome');

// home: big buttons and today's latest sales
const home=$('home');home.querySelector('.actions').closest('.panel').style.display='none';
const tiles=document.createElement('div');tiles.className='tiles';
tiles.innerHTML=`<button type="button" data-t="scan"><b>📷</b>በscan ሽጥ</button><button type="button" data-t="sell" class="gold"><b>✍️</b>በእጅ ሽጥ</button>
<button type="button" data-t="in" class="secondary wide">📥 የገባ ዕቃ መዝግብ</button><button type="button" data-t="pay" class="secondary wide">💵 የዱቤ ክፍያ ተቀበል</button>`;
tiles.onclick=e=>{
  const t=e.target.closest('[data-t]')?.dataset.t;if(!t)return;
  if(t==='scan'){go('scan');$('scStart').click()}
  else if(t==='sell')go('sell');
  else if(t==='in')tab('products');
  else{tab('debts');dtab('dPay')}
};
const recent=document.createElement('div');recent.className='panel';
home.append(tiles,recent);
function paint(){
  tiles.querySelector('[data-t=in]').classList.toggle('hidden',role!=='admin');
  const day=new Date().toDateString(),list=db.sales.filter(s=>new Date(s.createdAt).toDateString()===day).slice(-5).reverse();
  recent.innerHTML='<h2>የዛሬ የቅርብ ሽያጮች</h2>'+(list.map(s=>`<div class="row"><span>${db.products.find(p=>p.name===s.name)?.code?'📷':'✍️'} ${esc(s.name)} × ${Number(Number(s.qty).toFixed(3))}</span><b>${money(s.total)}</b></div>`).join('')||'<p class="muted">ዛሬ ገና ሽያጭ የለም</p>');
}
const baseRender=render;render=(...a)=>{baseRender(...a);paint()};paint();

// short beep when a sale is recorded
let ac;
const beep=()=>{try{ac||=new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.12)}catch(e){}};
document.addEventListener('click',()=>{try{(ac||=new AudioContext()).resume()}catch(e){}},{once:true});
const baseAct=act;act=async(fn,args)=>{const ok=await baseAct(fn,args);if(ok&&fn==='sell')beep();return ok};
})();
;(()=>{
const box=document.createElement('div');box.className='panel';
$('home').append(box);
const paint=()=>{
  const low=db.products.filter(p=>p.qty>0&&p.qty<=5);
  box.classList.toggle('hidden',!low.length);
  box.innerHTML='<h2>⚠️ ሊያልቁ ያሉ ዕቃዎች</h2>'+low.map(p=>`<div class="row"><span>${esc(p.name)}</span><b>${Number(p.qty.toFixed(3))} ${esc(p.unit)}</b></div>`).join('');
};
const base=render;render=(...a)=>{base(...a);paint()};paint();
})();
;(()=>{
const box=document.createElement('div');$('home').prepend(box);
const day=new Intl.DateTimeFormat('am-ET-u-ca-ethiopic-nu-latn',{day:'numeric',month:'long',timeZone:'UTC'});
let last=0;
const show=async()=>{
  last=Date.now();
  if(role!=='admin'){box.innerHTML='';return}
  const until=new Date(Date.now()+7*864e5).toISOString().slice(0,10);
  const {data,error}=await sb.from('alm_expenses').select('*').lte('next_due',until).order('next_due');
  if(error)return;
  box.innerHTML=data.map(x=>`<div class="notice">⏰ ${esc(x.kind)} ${esc(x.note||'')}፦ ${money(x.amount)} — መክፈያ ${day.format(new Date(x.next_due))}</div>`).join('');
};
$('tabHome').addEventListener('click',show);
const base=render;render=(...a)=>{base(...a);if(Date.now()-last>60000)show()};
show();
})();
