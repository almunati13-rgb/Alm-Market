// ===== scan selling: a separate tab; it uses the same stock, sales and credit records =====
(()=>{
const LIB='https://cdnjs.cloudflare.com/ajax/libs/html5-qrcode/2.3.8/html5-qrcode.min.js';
let cam=null,camBtn=null,code='',starting=false;
const btn=document.createElement('button');btn.textContent='📷 ስካን';btn.dataset.tab='scan';
document.querySelector('.tabs').append(btn);
const sec=document.createElement('section');sec.id='scan';sec.className='hidden';
sec.innerHTML=`<div class="panel"><h2>📷 በስካን / በኮድ መሸጥ</h2>
<button type="button" id="scStart" class="full" style="margin-top:10px">ካሜራ ክፈት</button>
<div id="scView" style="margin-top:10px"></div>
<label>ወይም ኮዱን ጻፍ</label><div style="display:flex;gap:8px"><input id="scCode" placeholder="ALM0001" autocomplete="off"><button type="button" id="scFind">ፈልግ</button></div>
</div><div id="scResult"></div>`;
const main=document.querySelector('main');
main.insertBefore(sec,[...main.children].find(e=>e.textContent.includes('Management v'))||null);
const out=$('scResult');
const cancel='<button type="button" id="scCancel" class="secondary full" style="margin-top:8px">ተው</button>';
const find=c=>db.products.find(p=>String(p.code||'').toUpperCase()===c);

async function stop(){
  const c=cam;cam=null;if(camBtn)camBtn.textContent=camBtn.dataset.label;
  if(c)try{await c.stop();c.clear()}catch(e){}
}
function lib(){
  if(window.Html5Qrcode)return Promise.resolve();
  return new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});
}
async function scanWith(view,button,done){
  if(starting)return;starting=true;
  try{
    await stop();await lib();
    camBtn=button;button.dataset.label||=button.textContent;
    cam=new Html5Qrcode(view);
    await cam.start({facingMode:'environment'},{fps:10,qrbox:{width:240,height:180}},text=>{
      if(!cam)return;stop();navigator.vibrate?.(80);done(text);
    });
    button.textContent='ካሜራ ዝጋ';
  }catch(e){cam=null;alert('ካሜራው አልተከፈተም። የካሜራ ፈቃድ ስጥ ወይም ኮዱን በእጅ ጻፍ።')}
  finally{starting=false}
}
const start=()=>{out.innerHTML='';return scanWith('scView',$('scStart'),show)};
// read a code from a gallery picture or screenshot
function galleryButton(after,view,done){
  const b=document.createElement('button'),f=document.createElement('input');
  b.type='button';b.className='secondary full';b.style.marginTop='8px';b.textContent='🖼 ከጋለሪ ምስል ምረጥ';
  f.type='file';f.accept='image/*';f.hidden=true;
  after.after(b,f);b.onclick=()=>f.click();
  f.onchange=async()=>{
    const file=f.files[0];f.value='';if(!file)return;
    let reader,text;
    try{await stop();await lib()}catch(e){return alert('ስካነሩ አልተጫነም፤ ኢንተርኔት አብራና እንደገና ሞክር')}
    try{reader=new Html5Qrcode(view);text=await reader.scanFile(file,false)}
    catch(e){return alert('በምስሉ ላይ ኮድ አልተገኘም። ኮዱ በግልጽ የሚታይበት ምስል ምረጥ።')}
    finally{try{reader?.clear()}catch(e){}}
    done(text);
  };
}
galleryButton($('scStart'),'scView',text=>{out.innerHTML='';show(text)});

function show(text){
  code=String(text).trim().toUpperCase();if(!code)return;
  $('scCode').value=code;
  const p=find(code);
  if(!p){
    out.innerHTML=`<div class="panel"><h2 style="color:var(--red)">✗ ${esc(code)} አልተመዘገበም፤ አይሸጥም</h2>`+(role==='admin'
      ?'<p class="muted">አዲስ የገባ ዕቃ ከሆነ መጀመሪያ በ«ዕቃዎች» ገጽ መዝግበው።</p><button type="button" id="scGo" class="full">ወደ ዕቃ ማስገቢያ</button>'
      :'<p class="muted">ለአስተዳዳሪው ይንገሩ።</p>')+cancel+'</div>';
    return;
  }
  out.innerHTML=`<div class="panel"><h2>${esc(p.name)}</h2>
  <p class="muted">${esc(code)} · ${money(p.price)} / ${esc(p.unit)} · ቀሪ ${p.qty>0?Number(p.qty.toFixed(3))+' '+esc(p.unit):'<span class="pill red">አለቀ</span>'}</p>
  ${+p.bulk_size>0?`<label>አሻሻጥ</label><select id="scMode"><option value="">ችርቻሮ (${esc(p.unit)})</option><option value="bulk">ጅምላ (${esc(p.bulk_unit)} = ${p.bulk_size} ${esc(p.unit)}) · ${money(+p.bulk_price)}</option></select>`:''}
  <label id="scQtyL">መጠን (${esc(p.unit)})</label><input id="scQty" type="number" inputmode="decimal" min="0" step="any" value="1">
  <label>አከፋፈል</label><select id="scPay"><option value="cash">ጥሬ ገንዘብ</option><option value="credit">ዱቤ</option><option value="split">ከፊል</option></select>
  <div id="scCust" class="hidden"><label>የደንበኛ ስም</label><input id="scName" list="customerSuggestions" autocomplete="off"><label>ስልክ (አማራጭ)</label><input id="scPhone" type="tel"></div>
  <div id="scPart" class="hidden"><label>አሁን የከፈለው (Br)</label><input id="scPaid" type="number" inputmode="decimal" min="0" step="any"></div>
  <label>ቅናሽ (Br፣ ካለ)</label><input id="scDisc" type="number" inputmode="decimal" min="0" step="any" placeholder="0">
  <label>የተቀነሰበት ምክንያት (አማራጭ)</label><input id="scWhy" autocomplete="off">
  <p>ድምር፦ <b id="scTotal">${money(p.price)}</b></p>
  <button type="button" id="scSubmit" class="full">Submit · ሽጥ</button>${cancel}
  ${role==='admin'?`<div style="margin-top:28px;border-top:1px solid var(--line)"><label>አዲስ የገባ ብዛት (${esc(p.unit)})</label><input id="scAddQty" type="number" inputmode="decimal" min="0" step="any">
  <button type="button" id="scStock" class="secondary full" style="margin-top:8px">ክምችት ጨምር</button>
  <button type="button" id="scUnlink" class="danger mini" style="margin-top:20px">ኮዱን አስወግድ</button></div>`:''}</div>`;
}

// the scanned item, as retail or wholesale
const chosen=()=>{const p=find(code);return p&&$('scMode')?.value==='bulk'?sellList().find(x=>x.id===-p.id):p};
async function submit(t){
  const p=chosen();if(!p)return show(code);
  const qty=+$('scQty').value;if(!(qty>0))return alert('መጠኑን አረጋግጥ');
  const disc=round2(+$('scDisc').value||0),total=round2(qty*p.price-disc),type=$('scPay').value;
  if(disc<0||!(total>0))return alert('ቅናሹ ትክክል አይደለም');
  let paid=type==='cash'?total:0;
  if(type==='split'){paid=+$('scPaid').value;if(!(paid>0&&paid<total))return alert('የተከፈለው ከ0 በላይ እና ከ'+money(total)+' በታች መሆን አለበት')}
  t.disabled=true;
  // the existing discount logic reads these fields
  const set={sDisc:disc||'',sReason:'ሌላ',sNote:$('scWhy').value,payType:type},keep={};
  for(const id in set){keep[id]=$(id).value;$(id).value=set[id]}
  const ok=await act('sell',{p_item:p.id,p_qty:qty,p_paid:paid,p_customer:type==='cash'?'':$('scName').value,p_phone:type==='cash'?'':$('scPhone').value});
  for(const id in keep)$(id).value=keep[id];
  if(!ok){t.disabled=false;return}
  $('scCode').value='';
  out.innerHTML=`<div class="panel"><h2>✓ ተሸጠ</h2><p>${esc(p.name)} × ${qty} = <b>${money(total)}</b></p><button type="button" id="scNext" class="full">📷 ቀጣይ ስካን</button></div>`;
}

// server call shared by the admin actions
async function save(t,fn,args,message){
  if(!navigator.onLine)return alert('ለዚህ ኢንተርኔት ያስፈልጋል');
  t.disabled=true;
  const {error}=await sb.rpc(fn,args);
  if(error){t.disabled=false;return alert(error.message)}
  await refresh();toast(message);return true;
}
async function restock(t){
  const p=find(code),n=+$('scAddQty').value;if(!p||!(n>0))return alert('የገባውን ብዛት ጻፍ');
  if(await save(t,'alm_save_item',{p_id:p.id,p_name:p.name,p_unit:p.unit,p_price:p.price,p_cost:p.cost,p_add:n},'✓ ክምችት ተጨምሯል'))show(code);
}
async function unlink(t){
  const p=find(code);if(!p||!confirm('ኮዱ '+code+' ከ'+p.name+' ይወገድ?'))return;
  if(await save(t,'alm_set_code',{p_item:p.id,p_code:''},'✓ ኮዱ ተወግዷል'))clearResult();
}
function clearResult(){out.innerHTML='';code='';$('scCode').value=''}

sec.addEventListener('click',e=>{
  const t=e.target;
  if(t.id==='scStart')return cam&&camBtn===t?stop():start();
  if(t.id==='scNext'){out.innerHTML='';return start()}
  if(t.id==='scFind')return show($('scCode').value);
  if(t.id==='scSubmit')return submit(t);
  if(t.id==='scGo'){const c=code;tab('products');return setIntake(c)}
  if(t.id==='scStock')return restock(t);
  if(t.id==='scUnlink')return unlink(t);
  if(t.id==='scCancel')return clearResult();
});
sec.addEventListener('keydown',e=>{if(e.target.id==='scCode'&&e.key==='Enter')show(e.target.value)});
const update=()=>{
  if(!$('scQty'))return;
  const type=$('scPay').value,p=chosen();
  $('scCust').classList.toggle('hidden',type==='cash');$('scPart').classList.toggle('hidden',type!=='split');
  if(p){$('scQtyL').textContent='መጠን ('+p.unit+')';$('scTotal').textContent=money(round2((+$('scQty').value||0)*p.price-(+$('scDisc').value||0)))}
};
sec.addEventListener('input',update);sec.addEventListener('change',update);
btn.onclick=()=>tab('scan');
document.querySelector('.tabs').addEventListener('click',e=>{if(e.target!==btn)stop()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});

// ===== stock intake: a code is required =====
const card=$('iSave').closest('.panel');
const box=document.createElement('div');
box.innerHTML=`<label>አሰራር</label><div style="display:flex;gap:8px"><button type="button" id="mHand" style="flex:1">✍️ በእጅ</button><button type="button" id="mScan" style="flex:1">📷 በscan</button></div>
<div id="inArea" class="hidden"><label>የዕቃው ኮድ</label>
<button type="button" id="inStart" class="full">📷 የገባውን ዕቃ ስካን አድርግ</button><div id="inView" style="margin-top:10px"></div>
<input id="inCode" placeholder="ወይም ኮዱን ጻፍ" autocomplete="off" style="margin-top:8px"><p id="inNote" class="muted"></p></div>`;
card.querySelector('h2').after(box);
const clean=v=>String(v||'').trim().toUpperCase();
let scanMode=false;
const mode=on=>{scanMode=on;$('inArea').classList.toggle('hidden',!on);$('mScan').className=on?'':'secondary';$('mHand').className=on?'secondary':'';if(!on){stop();$('inCode').value=$('inNote').textContent=''}};
$('mScan').onclick=()=>mode(true);
$('mHand').onclick=()=>{if(db.products.find(x=>String(x.id)===$('iPick').value)?.code)return alert('ይህ ዕቃ ኮድ አለው፤ በscan አሰራር ነው');mode(false)};
mode(false);
const pick=id=>{$('iPick').value=String(id);$('iPick').dispatchEvent(new Event('change',{bubbles:true}))};
function setIntake(text){
  mode(true);
  const c=clean(text),p=c&&find(c),cur=db.products.find(x=>String(x.id)===$('iPick').value);
  if(p)pick(p.id);else if(cur?.code)pick('');
  $('inCode').value=c;
  $('inNote').textContent=!c?'':p?'✓ የተመዘገበ ዕቃ፦ '+p.name+' (የገባውን ብዛት ጨምር)':'አዲስ ኮድ፦ ዝርዝሩን ሞልተህ አስቀምጥ';
}
$('inStart').onclick=e=>cam&&camBtn===e.target?stop():scanWith('inView',e.target,setIntake);
$('inCode').onchange=e=>setIntake(e.target.value);
galleryButton($('inStart'),'inView',setIntake);
$('iPick').addEventListener('change',()=>{
  const p=db.products.find(x=>String(x.id)===$('iPick').value);
  if(p)mode(!!p.code);
  $('inCode').value=clean(p?.code);$('inNote').textContent='';
});
// units: more choices, or type your own
const unit=$('iUnit'),addUnit=u=>{if(![...unit.options].some(o=>o.value===u))unit.add(new Option(u,u))};
['ኩንታል','ሃይላንድ','ወረቀት'].forEach(addUnit);
unit.add(new Option('✎ ሌላ (ጻፍ)','__other'));
unit.addEventListener('change',e=>{
  if(unit.value!=='__other')return;
  e.stopPropagation();
  const u=(prompt('መለኪያውን ጻፍ')||'').trim();
  if(u)addUnit(u);unit.value=u||'kg';unit.dispatchEvent(new Event('input',{bubbles:true}));
});
// saving from this form goes straight to the server, then links the code
let saving=false;
const baseSave=saveItem;
saveItem=async args=>{
  if(role!=='admin'){alert('Admin ብቻ');return false}
  const c=scanMode?clean($('inCode').value):'',used=c&&find(c);
  // manual items save as before (works offline); a new item with a wholesale price needs the two-step save
  if(!scanMode&&(args.p_id||!args.b_unit||!navigator.onLine))return baseSave(args);
  if(scanMode&&!c){alert('መጀመሪያ ዕቃውን ስካን አድርግ ወይም ኮዱን ጻፍ');return false}
  if(used&&used.id!==args.p_id){alert('ይህ ኮድ የ«'+used.name+'» ነው');return false}
  if(!navigator.onLine){alert('ዕቃ ለመመዝገብ ኢንተርኔት ያስፈልጋል');return false}
  if(saving)return false;saving=true;$('iSave').disabled=true;
  const call=async(fn,a)=>{const {error}=await sb.rpc(fn,a);if(error)throw error};
  const put=a=>call('alm_apply',{p_op:crypto.randomUUID(),p_fn:'item',p_args:a,p_at:new Date().toISOString()});
  let saved=false;
  try{
    await sync();
    await put(args);saved=true;
    await refresh();
    const p=args.p_id?db.products.find(x=>x.id===args.p_id):findProductByName(args.p_name);
    if(!p)throw new Error('ዕቃው አልተገኘም');
    // a brand-new item needs a second call to keep its wholesale price
    if(!args.p_id&&args.b_unit)await put({...args,p_id:p.id,p_add:0});
    if(c&&clean(p.code)!==c)await call('alm_set_code',{p_item:p.id,p_code:c});
    await refresh();toast(t('saved'));
  }catch(e){
    alert(saved?'ዕቃው ተቀምጧል ግን አልተጠናቀቀም፦ '+e.message+'\nከ«ዕቃ» ዝርዝር መርጠህ ኮዱን እንደገና አስቀምጥ (ብዛት ሳትጨምር)።':e.message);
    if(saved)await refresh().catch(()=>{});
  }finally{saving=false;$('iSave').disabled=false}
  if(saved)mode(false);
  return saved;
};

// ===== two ways of selling side by side: ✍️ by hand, 📷 by code =====
const mark=p=>p?.code?'📷':'✍️';
const byName=n=>db.products.find(p=>p.name===n);
// the manual sale form lists every item; 📷 marks the ones that also have a code
const baseOptions=renderSellProductOptions;
renderSellProductOptions=q=>{
  baseOptions(q);
  [...$('sellProduct').options].forEach(o=>{o.text=mark(db.products.find(p=>p.id===Math.abs(+o.value)))+' '+o.text});
  updateSaleOptions();
};
const split=document.createElement('small');split.style.marginTop='4px';$('salesTotal').after(split);
function marks(){
  [...$('productRows').rows].forEach((r,i)=>{if(db.products[i])r.cells[0].prepend(mark(db.products[i])+' ')});
  const recent=db.sales.slice().reverse().slice(0,15);
  [...$('saleRows').rows].forEach((r,i)=>{if(recent[i])r.cells[0].prepend(mark(byName(recent[i].name))+' ')});
  [...$('iPick').options].forEach(o=>{const p=db.products.find(x=>String(x.id)===o.value);if(p)o.text=mark(p)+' '+p.name});
  const sum={'📷':0,'✍️':0},day=new Date().toDateString();
  db.sales.forEach(s=>{if(new Date(s.createdAt).toDateString()===day)sum[mark(byName(s.name))]+=s.total});
  split.textContent=role==='admin'?'📷 '+money(sum['📷'])+' · ✍️ '+money(sum['✍️']):'';
}
const baseSearch=searchRender;
searchRender=()=>{baseSearch();$('searchResults').querySelectorAll('.resultcard h3>span:first-child').forEach(el=>{const p=byName(el.textContent);if(p)el.prepend(mark(p)+' ')})};
$('globalSearch').oninput=searchRender;
const baseRender=render;
render=(...a)=>{baseRender(...a);marks()};
if(db.products.length)render();

})();

// ===== shortcut on the scan tab: receive stock by scanning (admin) =====
(()=>{
const b=document.createElement('button');b.type='button';b.id='scIn';b.className='gold full';b.style.marginTop='12px';
b.textContent='📥 የገባ ዕቃ በscan መዝግብ';
$('scan').querySelector('.panel').append(b);
b.onclick=()=>{tab('products');$('mScan').click();$('mScan').closest('.panel').scrollIntoView();$('inStart').click()};
const show=()=>b.classList.toggle('hidden',role!=='admin');
const base=render;render=(...a)=>{base(...a);show()};show();
})();
