
// ALM Market AI Business Manager — uses authenticated Supabase Edge Function.
(()=>{
  const btn=document.createElement('button');
  btn.type='button'; btn.textContent='🤖 AI Manager'; btn.dataset.tab='ai';
  document.querySelector('.tabs').append(btn);
  const sec=document.createElement('section'); sec.id='ai'; sec.className='hidden';
  sec.innerHTML=`
    <div class="panel">
      <h2>🤖 AI Business Manager</h2>
      <p style="color:var(--muted);font-size:13px">የሽያጭ፣ የክምችት፣ የትርፍና የዱቤ ትንተና</p>
      <div id="almAiStatus" class="hint">AI መረጃ ለማዘጋጀት ይጫኑ።</div>
      <button type="button" id="almAiRefresh" class="full" style="margin:10px 0">📊 የንግድ ሪፖርት አዘጋጅ</button>
      <div id="almAiReport"></div>
    </div>
    <div class="panel">
      <h3>💬 AI ጠይቅ / Ask AI</h3>
      <div id="almAiChat" style="max-height:300px;overflow:auto;margin:8px 0"></div>
      <textarea id="almAiQuestion" rows="3" placeholder="ለምሳሌ፦ በጣም ፈጣን የሚሸጡት ዕቃዎች የትኞቹ ናቸው?"></textarea>
      <button type="button" id="almAiAsk" class="full" style="margin-top:8px">ጠይቅ / Ask</button>
      <p style="font-size:11px;color:var(--muted)">AI የሚሰጠው ምክር በመዝገብህ ውስጥ ባለው መረጃ ላይ ይመሰረታል። ያልተመዘገቡ ወጪዎች ትክክለኛ ትርፍን ሊያሳንሱ ይችላሉ።</p>
    </div>`;
  document.querySelector('main').append(sec);
  btn.onclick=()=>tab('ai');
  const $ai=id=>document.getElementById(id);
  let busy=false, langNow='am';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const say=(text,who='ai')=>{
    const d=document.createElement('div');d.style.cssText='padding:10px;margin:7px 0;border-radius:12px;background:'+(who==='user'?'var(--green-soft)':'#f1f3f1')+';white-space:pre-wrap';
    d.innerHTML='<b>'+(who==='user'?'You':'ALM AI')+'</b><div>'+esc(text)+'</div>';$ai('almAiChat').append(d);$ai('almAiChat').scrollTop=$ai('almAiChat').scrollHeight;
  };
  async function call(message,report=false){
    if(busy)return;busy=true;
    const status=$ai('almAiStatus');status.textContent='እየተተነተነ ነው… / Analyzing…';
    $ai('almAiAsk').disabled=true;$ai('almAiRefresh').disabled=true;
    try{
      const {data,error}=await sb.functions.invoke('alm-ai',{body:{message:message||'',report,language:lang}});
      if(error){const d=await error.context?.json?.().catch(()=>null);throw new Error(d?.error||d?.message||error.message)}
      if(!data||!data.ok)throw new Error(data?.error||'AI function failed');
      status.textContent='ትንተናው ተጠናቋል / Analysis ready';
      if(report){
        const r=data.analytics||{};
        const top=(r.fastMoving||[]).map(x=>`<li><b>${esc(x.name)}</b>: ${esc(x.qty)} ${esc(x.unit||'')} / 30d</li>`).join('');
        const low=(r.stockAlerts||[]).map(x=>`<li><b>${esc(x.name)}</b>: ${esc(x.stock)} ቀሪ — ${esc(x.daysLeft)} ቀን ይበቃል፤ ምክር ${esc(x.reorderQty)}</li>`).join('');
        $ai('almAiReport').innerHTML=`<div class="hint"><b>የ30 ቀን ሽያጭ:</b> ${Number(r.totalSales||0).toLocaleString()} ብር<br><b>የተመዘገበ ጠቅላላ ትርፍ:</b> ${Number(r.grossProfit||0).toLocaleString()} ብር<br><b>የቀረ ዱቤ:</b> ${Number(r.debtBalance||0).toLocaleString()} ብር</div>
        <h3>🔥 ፈጣን ሽያጭ</h3><ol>${top||'<li>በቂ የሽያጭ መረጃ የለም</li>'}</ol>
        <h3>⚠️ የክምችት ማስጠንቀቂያ</h3><ul>${low||'<li>አሁን የተገኘ አስቸኳይ እጥረት የለም</li>'}</ul>`;
      }
      if(data.answer)say(data.answer);
    }catch(e){
      status.textContent='AI አልተገናኘም። Supabase Edge Function እና GEMINI_API_KEY መዋቀራቸውን ያረጋግጡ።';
      say('ስህተት: '+(e.message||e),'ai');
    }finally{busy=false;$ai('almAiAsk').disabled=false;$ai('almAiRefresh').disabled=false}
  }
  $ai('almAiRefresh').onclick=()=>call('',true);
  $ai('almAiAsk').onclick=()=>{
    const q=$ai('almAiQuestion').value.trim();if(!q)return;
    say(q,'user');$ai('almAiQuestion').value='';call(q,false);
  };
  const originalTab=window.tab;
  if(typeof originalTab==='function'){
    // Existing tab router reads data-tab buttons and section IDs; no override needed.
  }
  const show=()=>{
    const isAdmin=role==='admin';
    btn.classList.toggle('hidden',!isAdmin);
    if(!isAdmin&&sec.classList.contains('hidden')===false){sec.classList.add('hidden')}
  };
  const oldRender=window.render;
  if(typeof oldRender==='function')window.render=(...a)=>{const v=oldRender(...a);show();return v};
  show();
})();
