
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
      <textarea id="almAiQuestion" rows="3" style="width:100%;box-sizing:border-box" placeholder="ለምሳሌ፦ በጣም ፈጣን የሚሸጡት ዕቃዎች የትኞቹ ናቸው?"></textarea>
      <div style="display:flex;gap:8px;margin-top:8px">
        <label class="full" style="flex:1;text-align:center;cursor:pointer;padding:12px;border-radius:12px;background:var(--green-soft)">📷 ፎቶ<input type="file" id="almAiPhoto" accept="image/*" hidden></label>
        <button type="button" id="almAiMic" style="flex:1;border:0;border-radius:12px;padding:12px;background:var(--green-soft)">🎤 ተናገር</button>
      </div>
      <div id="almAiAttach" style="font-size:12px;color:var(--muted);margin-top:6px"></div>
      <button type="button" id="almAiWeb" class="full" style="margin-top:8px">🌐 አቅራቢ ከኢንተርኔት ፈልግ</button>
      <button type="button" id="almAiAsk" class="full" style="margin-top:8px">ጠይቅ / Ask</button>
      <p style="font-size:11px;color:var(--muted)">AI የሚሰጠው ምክር በመዝገብህ ውስጥ ባለው መረጃ ላይ ይመሰረታል። ያልተመዘገቡ ወጪዎች ትክክለኛ ትርፍን ሊያሳንሱ ይችላሉ።</p>
    </div>`;
  sec.insertAdjacentHTML('beforeend',`<div class="panel"><h3>🚚 የአቅራቢ ደብተር</h3>
      <input id="supItem" placeholder="የዕቃ ስም"><input id="supName" placeholder="አቅራቢ"><input id="supPhone" type="tel" placeholder="ስልክ">
      <input id="supPlace" placeholder="አድራሻ"><input id="supPrice" type="number" min="0" step="any" placeholder="የመግዣ ዋጋ (ብር)">
      <button type="button" id="supSave" class="full">መዝግብ</button><div id="supList"></div></div>`);
  document.querySelector('main').append(sec);
  btn.onclick=()=>{tab('ai');loadSuppliers()};
  const $ai=id=>document.getElementById(id);
  let busy=false, langNow='am';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const say=(text,who='ai')=>{
    const d=document.createElement('div');d.style.cssText='padding:10px;margin:7px 0;border-radius:12px;background:'+(who==='user'?'var(--green-soft)':'#f1f3f1')+';white-space:pre-wrap';
    d.innerHTML='<b>'+(who==='user'?'You':'ALM AI')+'</b><div>'+esc(text)+'</div>';if(who!=='user'){const b=document.createElement('button');b.type='button';b.textContent='🔊 አንብብ';b.onclick=()=>speak(text);d.append(b)}$ai('almAiChat').append(d);$ai('almAiChat').scrollTop=$ai('almAiChat').scrollHeight;
  };
  function confirmCard(a){
    const d=document.createElement('div');d.className='hint';
    d.innerHTML=`<b>${esc(a.name)}</b><br>${a.field==='price'?'ዋጋ':'ክምችት'}፦ ${esc(a.old)} → <b>${esc(a.value)}</b><br><button type="button">✅ አረጋግጥ</button> <button type="button">❌ ተው</button>`;
    const [yes,no]=d.querySelectorAll('button');
    no.onclick=()=>d.remove();
    yes.onclick=async()=>{
      yes.disabled=true;
      const {error}=await sb.rpc('alm_ai_set',{p_id:a.id,p_field:a.field,p_old:a.old,p_value:a.value});
      if(error){yes.disabled=false;return alert(error.message)}
      d.textContent='✅ ተቀይሯል፦ '+a.name;load();
    };
    $ai('almAiChat').append(d);$ai('almAiChat').scrollTop=$ai('almAiChat').scrollHeight;
  }
  async function call(message,report=false,media={}){
    if(busy)return;busy=true;
    const status=$ai('almAiStatus');status.textContent='እየተተነተነ ነው… / Analyzing…';
    $ai('almAiAsk').disabled=true;$ai('almAiRefresh').disabled=true;
    try{
      const {data,error}=await sb.functions.invoke('alm-ai',{body:{message:message||'',report,language:lang,...media}});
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
      (data.actions||[]).forEach(confirmCard);
    }catch(e){
      status.textContent='AI አልተገናኘም። Supabase Edge Function እና GEMINI_API_KEY መዋቀራቸውን ያረጋግጡ።';
      say('ስህተት: '+(e.message||e),'ai');
    }finally{busy=false;$ai('almAiAsk').disabled=false;$ai('almAiRefresh').disabled=false}
  }
  $ai('almAiRefresh').onclick=()=>call('',true);
  let image=null, rec=null;
  const note=t=>$ai('almAiAttach').textContent=t;
  const b64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(blob)});
  function speak(text){
    if(!window.speechSynthesis)return note('ይህ ስልክ ድምፅ ማንበብ አይችልም።');
    const am=/[\u1200-\u137F]/.test(text), v=speechSynthesis.getVoices().find(x=>x.lang.startsWith(am?'am':'en'));
    if(am&&!v)note('የአማርኛ ድምፅ ካልተሰማ በስልክዎ Text-to-speech ውስጥ አማርኛ ይጫኑ።');
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text.replace(/[*#_]/g,''));u.lang=am?'am-ET':'en-US';if(v)u.voice=v;speechSynthesis.speak(u);
  }
  $ai('almAiPhoto').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    try{
      const img=await createImageBitmap(f), k=Math.min(1,1280/Math.max(img.width,img.height));
      const c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      image=c.toDataURL('image/jpeg',0.8).split(',')[1];note('📷 ፎቶ ተያይዟል። ጥያቄ ጽፈው ወይም ተናግረው ይላኩ።');
    }catch{note('ፎቶውን ማንበብ አልተቻለም።')}
  };
  // Gemini reads WAV reliably, so convert the phone recording to 16 kHz mono WAV.
  async function toWav(blob){
    const ac=new AudioContext(), src=await ac.decodeAudioData(await blob.arrayBuffer());ac.close();
    const off=new OfflineAudioContext(1,Math.ceil(src.duration*16000),16000), n=off.createBufferSource();
    n.buffer=src;n.connect(off.destination);n.start();
    const d=(await off.startRendering()).getChannelData(0), v=new DataView(new ArrayBuffer(44+d.length*2));
    const w=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
    w(0,'RIFF');v.setUint32(4,36+d.length*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
    v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,d.length*2,true);
    d.forEach((x,i)=>v.setInt16(44+i*2,Math.max(-1,Math.min(1,x))*32767,true));
    return new Blob([v],{type:'audio/wav'});
  }
  function send(audio){
    const q=$ai('almAiQuestion').value.trim();
    if(!q&&!image&&!audio)return;
    if(busy)return note('እባክዎ ትንሽ ይጠብቁ።');
    say((audio?'🎤 ድምፅ ':'')+(image?'📷 ፎቶ ':'')+q,'user');
    const media={};if(image)media.image=image;if(audio)media.audio=audio;
    image=null;note('');$ai('almAiQuestion').value='';
    call(q||(audio?'የድምፅ ጥያቄዬን መልስ።':'ይህን ፎቶ አብራራ።'),false,media);
  }
  $ai('almAiAsk').onclick=()=>send();
  $ai('almAiMic').onclick=async()=>{
    const m=$ai('almAiMic');
    if(rec)return rec.state==='recording'&&rec.stop();
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true}), parts=[];
      rec=new MediaRecorder(stream);rec.ondataavailable=e=>parts.push(e.data);
      const timer=setTimeout(()=>rec&&rec.stop(),60000);
      rec.onstop=async()=>{
        clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());rec=null;m.textContent='🎤 ተናገር';
        try{send(await b64(await toWav(new Blob(parts))))}catch{note('ድምፁን ማዘጋጀት አልተቻለም።')}
      };
      rec.start();m.textContent='⏹️ ጨርሻለሁ';
    }catch{note('ማይክሮፎን አልተፈቀደም።')}
  };
  async function loadSuppliers(){
    const {data,error}=await sb.from('alm_suppliers').select('*').order('item_name').order('price').limit(200);
    $ai('supList').innerHTML=error?'<p class="hint">ደብተሩን ማንበብ አልተቻለም፦ '+esc(error.message)+'</p>':
      data.map(r=>`<p><b>${esc(r.item_name)}</b>: ${esc(r.price)} ብር<br>${esc(r.supplier)} ${esc(r.location)} <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></p>`).join('');
  }
  $ai('supSave').onclick=async()=>{
    const v=id=>$ai(id).value.trim();
    if(!v('supItem')||!v('supName')||!v('supPrice'))return alert('የዕቃ ስም፣ አቅራቢና ዋጋ ያስገቡ።');
    const {error}=await sb.from('alm_suppliers').insert({item_name:v('supItem'),supplier:v('supName'),phone:v('supPhone'),location:v('supPlace'),price:Number(v('supPrice'))});
    if(error)return alert(error.message);
    ['supItem','supName','supPhone','supPlace','supPrice'].forEach(id=>$ai(id).value='');loadSuppliers();
  };
  $ai('almAiWeb').onclick=()=>{
    const q=$ai('almAiQuestion').value.trim();
    if(!q)return note('በጥያቄ ሳጥኑ ውስጥ የዕቃውን ስምና ከተማ ይጻፉ።');
    if(busy)return note('እባክዎ ትንሽ ይጠብቁ።');
    say('🌐 '+q,'user');$ai('almAiQuestion').value='';call(q,false,{search:true});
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
