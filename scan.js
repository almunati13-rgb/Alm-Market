// ===== scan selling: a separate tab; it uses the same stock, sales and credit records =====
(()=>{
const LIB='https://cdnjs.cloudflare.com/ajax/libs/html5-qrcode/2.3.8/html5-qrcode.min.js';
let cam=null,code='',starting=false;
const btn=document.createElement('button');btn.textContent='📷 ስካን';btn.dataset.tab='scan';
document.querySelector('.tabs').append(btn);
const sec=document.createElement('section');sec.id='scan';sec.className='hidden';
sec.innerHTML=`<div class="panel"><h2>📷 በስካን / በኮድ መመዝገብና መሸጥ</h2>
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
  const c=cam;cam=null;$('scStart').textContent='ካሜራ ክፈት';
  if(c)try{await c.stop();c.clear()}catch(e){}
}
function lib(){
  if(window.Html5Qrcode)return Promise.resolve();
  return new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});
}
async function start(){
  if(starting)return;starting=true;
  try{
    await lib();out.innerHTML='';
    cam=new Html5Qrcode('scView');
    await cam.start({facingMode:'environment'},{fps:10,qrbox:{width:240,height:180}},text=>{
      if(!cam)return;stop();navigator.vibrate?.(80);show(text);
    });
    $('scStart').textContent='ካሜራ ዝጋ';
  }catch(e){cam=null;alert('ካሜራው አልተከፈተም። የካሜራ ፈቃድ ስጥ ወይም ኮዱን በእጅ ጻፍ።')}
  finally{starting=false}
}

function show(text){
  code=String(text).trim().toUpperCase();if(!code)return;
  $('scCode').value=code;
  const p=find(code);
  if(!p){
    out.innerHTML=`<div class="panel"><h2 style="color:var(--red)">✗ ${esc(code)} አልተመዘገበም፤ አይሸጥም</h2>`+(role==='admin'
      ?`<p class="muted">አዲስ ዕቃ ከሆነ ከታች መዝግበው፤ የተሳሳተ ስካን ከሆነ «ተው» በል።</p>
        <label>የዕቃ ስም</label><input id="nName" autocomplete="off">
        <label>መለኪያ</label><select id="nUnit">${['pcs','packet','box','ጠርሙስ','kg','liter','ደርዘን'].map(u=>`<option>${u}</option>`).join('')}</select>
        <label>መግዣ ዋጋ</label><input id="nCost" type="number" inputmode="decimal" min="0" step="any">
        <label>መሸጫ ዋጋ</label><input id="nPrice" type="number" inputmode="decimal" min="0" step="any">
        <label>ብዛት</label><input id="nQty" type="number" inputmode="decimal" min="0" step="any">
        <button type="button" id="scAdd" class="full" style="margin-top:12px">ዕቃውን መዝግብ</button>`
      :'<p class="muted">ለአስተዳዳሪው ይንገሩ።</p>')+cancel+'</div>';
    return;
  }
  out.innerHTML=`<div class="panel"><h2>${esc(p.name)}</h2>
  <p class="muted">${esc(code)} · ${money(p.price)} / ${esc(p.unit)} · ቀሪ ${p.qty>0?Number(p.qty.toFixed(3))+' '+esc(p.unit):'<span class="pill red">አለቀ</span>'}</p>
  <label>መጠን (${esc(p.unit)})</label><input id="scQty" type="number" inputmode="decimal" min="0" step="any" value="1">
  <label>አከፋፈል</label><select id="scPay"><option value="cash">ጥሬ ገንዘብ</option><option value="credit">ዱቤ</option><option value="split">ከፊል</option></select>
  <div id="scCust" class="hidden"><label>የደንበኛ ስም</label><input id="scName" list="customerSuggestions" autocomplete="off"><label>ስልክ (አማራጭ)</label><input id="scPhone" type="tel"></div>
  <div id="scPart" class="hidden"><label>አሁን የከፈለው (Br)</label><input id="scPaid" type="number" inputmode="decimal" min="0" step="any"></div>
  <p>ድምር፦ <b id="scTotal">${money(p.price)}</b></p>
  <button type="button" id="scSubmit" class="full">Submit · ሽጥ</button>${cancel}
  ${role==='admin'?`<div style="margin-top:28px;border-top:1px solid var(--line)"><label>አዲስ የገባ ብዛት (${esc(p.unit)})</label><input id="scAddQty" type="number" inputmode="decimal" min="0" step="any">
  <button type="button" id="scStock" class="secondary full" style="margin-top:8px">ክምችት ጨምር</button>
  <button type="button" id="scUnlink" class="danger mini" style="margin-top:20px">ኮዱን አስወግድ</button></div>`:''}</div>`;
}

async function submit(t){
  const p=find(code);if(!p)return show(code);
  const qty=+$('scQty').value;if(!(qty>0))return alert('መጠኑን አረጋግጥ');
  const total=round2(qty*p.price),type=$('scPay').value;
  let paid=type==='cash'?total:0;
  if(type==='split'){paid=+$('scPaid').value;if(!(paid>0&&paid<total))return alert('የተከፈለው ከ0 በላይ እና ከ'+money(total)+' በታች መሆን አለበት')}
  t.disabled=true;
  // a discount typed on the normal sale tab must not apply to a scanned sale
  const d=$('sDisc'),keep=d?d.value:'';if(d)d.value='';
  const ok=await act('sell',{p_item:p.id,p_qty:qty,p_paid:paid,p_customer:type==='cash'?'':$('scName').value,p_phone:type==='cash'?'':$('scPhone').value});
  if(d)d.value=keep;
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
async function add(t){
  const name=$('nName').value.trim(),price=+$('nPrice').value,cost=+$('nCost').value,qty=+$('nQty').value;
  if(!name||!(price>0)||$('nCost').value===''||!(cost>=0)||!(qty>=0))return alert('ስም፣ ዋጋና ብዛት አረጋግጥ');
  if(await save(t,'alm_scan_add',{p_code:code,p_name:name,p_unit:$('nUnit').value,p_price:price,p_cost:cost,p_qty:qty},'✓ ዕቃው ተመዝግቧል'))show(code);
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
  if(t.id==='scStart')return cam?stop():start();
  if(t.id==='scNext'){out.innerHTML='';return start()}
  if(t.id==='scFind')return show($('scCode').value);
  if(t.id==='scSubmit')return submit(t);
  if(t.id==='scAdd')return add(t);
  if(t.id==='scStock')return restock(t);
  if(t.id==='scUnlink')return unlink(t);
  if(t.id==='scCancel')return clearResult();
});
sec.addEventListener('keydown',e=>{if(e.target.id==='scCode'&&e.key==='Enter')show(e.target.value)});
const update=()=>{
  if(!$('scQty'))return;
  const type=$('scPay').value,p=find(code);
  $('scCust').classList.toggle('hidden',type==='cash');$('scPart').classList.toggle('hidden',type!=='split');
  if(p)$('scTotal').textContent=money(round2((+$('scQty').value||0)*p.price));
};
sec.addEventListener('input',update);sec.addEventListener('change',update);
btn.onclick=()=>tab('scan');
document.querySelector('.tabs').addEventListener('click',e=>{if(e.target!==btn)stop()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
})();
