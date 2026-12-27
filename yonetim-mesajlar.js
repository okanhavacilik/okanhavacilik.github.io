(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const dateFormat=new Intl.DateTimeFormat("tr-TR",{timeZone:"Europe/Istanbul",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
  const istanbulInput=(date)=>{const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date).reduce((a,b)=>(a[b.type]=b.value,a),{});return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute;};
  const asIstanbulIso=value=>new Date(value+":00+03:00").toISOString();
  const initials=name=>name.trim().split(/\s+/).slice(0,2).map(x=>x[0].toLocaleUpperCase("tr-TR")).join("");
  const text=(tag,value,cls)=>{const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;return el;};
  let viewer=null, directory=[], peer=null, view="home", limit=100, pending=false, loading=false, generation=0, signature="", auditAllowed=false, scheduleMode=false, auditBusy=false, auditGeneration=0;
  const GROUP={user_id:"oht-general-group",display_name:"Genel Grup"};
  const isGroup=id=>id===GROUP.user_id;
  const drafts=new Map();
  const flight=()=>document.body.classList.contains("oht-app-board");
  let flightConversation=false, inboxToken=0, inboxLatest=new Map(), inboxLoading=false, flightBack=null, inboxStatus=null, flightInboxFilter="all";
  const dayFormat=new Intl.DateTimeFormat("tr-TR",{timeZone:"Europe/Istanbul",day:"numeric",month:"long",year:"numeric"});
  const clockFormat=new Intl.DateTimeFormat("tr-TR",{timeZone:"Europe/Istanbul",hour:"2-digit",minute:"2-digit"});
  const roster={
    "miray arslan":"miray-arslan","furkan duran":"furkan-duran","elif othan":"elif-othan","beril yıldırım":"beril-yildirim","sema eren":"sema-eren","sema nur eren":"sema-eren","semanur eren":"sema-eren","emir kekil":"emir-kekil","emir abdullah kekil":"emir-kekil","hakan atalay":"hakan-atalay","senay uyanık":"senay-uyanik","kubilay dündar":"kubilay-dundar","ömer haznevi":"omer-haznevi","barkın karabağ":"barkin-karabag","arda demirci":"arda-demirci"
  };
  function flightAvatar(el,person){
    el.textContent=isGroup(person.user_id)?"GG":initials(person.display_name);
    if(isGroup(person.user_id)){el.classList.add("flight-group-avatar");return;}
    el.classList.remove("flight-group-avatar");
    const name=person.display_name.trim().replace(/\s+/g," ").toLocaleLowerCase("tr-TR"),file=roster[name];
    if(file){const img=document.createElement("img");img.alt="";img.loading="lazy";img.src="assets/team/"+file+".webp";img.addEventListener("error",()=>img.remove());el.append(img);}
  }
  function setFlightConversation(on){
    if(!flight())return;
    flightConversation=!!on;
    $("panel-chat").classList.toggle("flight-thread-open",flightConversation);
    document.body.classList.toggle("flight-chat-thread-open",flightConversation&&view==="chat");
  }
  function backToInbox(){
    if(pending||!flight())return;
    rememberDraft();generation++;signature="";messageList.replaceChildren();setFlightConversation(false);renderContacts();void refreshInbox();
    requestAnimationFrame(()=>$("chat-view-title").focus({preventScroll:true}));
  }
  function inboxWhen(value){
    if(!value)return "";
    const date=new Date(value),now=new Date();
    return dayFormat.format(date)===dayFormat.format(now)?clockFormat.format(date):new Intl.DateTimeFormat("tr-TR",{timeZone:"Europe/Istanbul",day:"numeric",month:"short"}).format(date);
  }
  async function refreshInbox(){
    if(!flight()||!viewer||view!=="chat"||flightConversation||document.hidden||inboxLoading)return;
    const token=++inboxToken,people=[GROUP,...directory.filter(x=>x.user_id!==viewer)];
    inboxLoading=true;
    try{
      const now=new Date().toISOString();
      const results=await Promise.all(people.map(async p=>{
        const query=isGroup(p.user_id)?supabaseClient.from("oht_group_messages").select("sender_id,sender_name,body,deliver_at"):supabaseClient.from("oht_chat_messages").select("sender_id,recipient_id,body,deliver_at").or("and(sender_id.eq."+viewer+",recipient_id.eq."+p.user_id+"),and(sender_id.eq."+p.user_id+",recipient_id.eq."+viewer+")");
        const {data,error}=await query.lte("deliver_at",now).order("deliver_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle();
        return {id:p.user_id,data,error};
      }));
      if(token!==inboxToken||view!=="chat")return;
      for(const item of results)if(!item.error){if(item.data)inboxLatest.set(item.id,item.data);else inboxLatest.delete(item.id);}
      if(inboxStatus)inboxStatus.textContent=results.some(x=>x.error)?"Bazı son mesajlar yüklenemedi.":"";
      if(!flightConversation)renderContacts();
    }catch{if(inboxStatus)inboxStatus.textContent="Son mesajlar yenilenemedi.";}
    finally{inboxLoading=false;}
  }
  window.ohtFlightChatSetup=()=>{
    if(!flight()||flightBack)return;
    const header=document.querySelector("#panel-chat .chat-thread-header");$("chat-peer-name").tabIndex=-1;
    flightBack=text("button","‹","flight-thread-back");flightBack.type="button";flightBack.setAttribute("aria-label","Sohbet listesine dön");flightBack.addEventListener("click",backToInbox);header.prepend(flightBack);
    const privacy=document.querySelector("#panel-chat .chat-privacy"),disclosure=document.createElement("details");disclosure.className="flight-chat-privacy";disclosure.append(text("summary","Gizlilik ve denetim"),privacy);const listTop=document.querySelector("#panel-chat .chat-list-top");listTop.append(disclosure);
    const contactsHeading=listTop.querySelector("h3");contactsHeading.textContent="Sohbetler";
    const tabs=document.createElement("div");tabs.className="flight-chat-filters";tabs.setAttribute("aria-label","Sohbet filtreleri");for(const [value,label] of [["all","Tümü"],["unread","Okunmamış"]]){const b=text("button",label);b.type="button";b.setAttribute("aria-pressed",String(value==="all"));b.addEventListener("click",()=>{flightInboxFilter=value;for(const item of tabs.children)item.setAttribute("aria-pressed",String(item===b));renderContacts()});tabs.append(b)}listTop.append(tabs);
    inboxStatus=text("p","","flight-inbox-status");inboxStatus.setAttribute("role","status");listTop.append(inboxStatus);
    scheduleButton.setAttribute("aria-label","Gönderimi planla");send.setAttribute("aria-label","Mesajı gönder");
    const viewport=window.visualViewport;const resize=()=>{if(viewport)document.documentElement.style.setProperty("--flight-chat-height",Math.round(viewport.height)+"px")};resize();viewport?.addEventListener("resize",resize);window.addEventListener("resize",resize);
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&view==="chat"&&flightConversation&&!pending){e.preventDefault();backToInbox();}});
    setInterval(()=>{if(view==="chat"&&!flightConversation)void refreshInbox()},30000);
  };

  let unreadBySender=new Map(), unreadGeneration=0, unreadSignature="";
  const readingIds=new Set(), groupReadIds=new Set();
  const unreadLabel=count=>count>99?"99+":String(count);
  function paintUnreadBadge(id,total){
    const badge=$(id);badge.hidden=!total;badge.textContent=total?unreadLabel(total):"";
  }
  function renderUnread(next){
    const key=JSON.stringify([...next.values()].map(x=>[x.user_id,x.display_name,x.count]));
    if(key===unreadSignature)return;
    unreadSignature=key;unreadBySender=next;
    const total=[...next.values()].reduce((sum,p)=>sum+p.count,0);
    paintUnreadBadge("chat-menu-unread",total);
    paintUnreadBadge("chat-toggle-unread",total);
    $("panel-chat-button").setAttribute("aria-label",total?"Mesajlar, "+total+" okunmamış mesaj":"Mesajlar");
    $("panel-menu-toggle").setAttribute("aria-label",total?"Yönetim menüsü, "+total+" okunmamış mesaj":"Yönetim menüsünü aç");
    $("chat-home-notice").hidden=!total;
    $("chat-home-summary").textContent=total?total+" okunmamış mesajınız var":"";
    const noticeList=$("chat-home-senders");noticeList.replaceChildren();
    for(const person of next.values()){
      const b=document.createElement("button");b.type="button";b.className="chat-notice-row";
      b.append(text("span",initials(person.display_name),"chat-avatar"),text("span",person.display_name,"chat-notice-name"),text("strong",person.count+" yeni mesaj","chat-notice-count"));
      b.addEventListener("click",()=>{if(!viewer||pending)return;$("panel-chat-button").click();selectPeer({user_id:person.user_id,display_name:person.display_name});});
      noticeList.append(b);
    }
    renderContacts();
  }
  async function refreshUnread(){
    if(!viewer||document.hidden)return;
    const token=++unreadGeneration;
    try {
      const [{data,error},groupResult]=await Promise.all([supabaseClient.rpc("oht_chat_unread_counts"),supabaseClient.from("oht_notifications").select("id",{count:"exact",head:true}).eq("user_id",viewer).eq("audience","board").eq("kind","group-chat").is("read_at",null).lte("available_at",new Date().toISOString())]);
      if(error)throw error;
      if(token!==unreadGeneration)return;
      const next=new Map();
      for(const row of data||[]){
        const count=Number(row.unread_count);
        if(Number.isSafeInteger(count)&&count>0)next.set(row.sender_id,{user_id:row.sender_id,display_name:row.sender_name||"Ekip üyesi",count});
      }
      const groupCount=groupResult.error?unreadBySender.get(GROUP.user_id)?.count||0:Number(groupResult.count||0);
      if(groupCount>0)next.set(GROUP.user_id,{...GROUP,count:groupCount});
      renderUnread(next);
    } catch(error) { console.warn("Mesaj bildirimleri yenilenemedi:",error.message||error); }
  }
  async function markRenderedRead(rows,token,other){
    if(document.hidden||view!=="chat"||token!==generation||peer?.user_id!==other||!$("panel-menu").hidden||(flight()&&!flightConversation))return;
    const group=isGroup(other);
    const ids=rows.filter(m=>group?(m.sender_id!==viewer&&!readingIds.has(m.id)&&!groupReadIds.has(m.id)&&new Date(m.deliver_at).getTime()<=Date.now()):(m.recipient_id===viewer&&m.sender_id===other&&!m.read_at&&!readingIds.has(m.id))).map(m=>m.id);
    if(!ids.length)return;
    ids.forEach(id=>readingIds.add(id));
    try{
      for(let offset=0;offset<ids.length;offset+=100){
        if(document.hidden||view!=="chat"||token!==generation||peer?.user_id!==other||!$("panel-menu").hidden||(flight()&&!flightConversation))break;
        const batch=ids.slice(offset,offset+100);
        const {error}=group?await supabaseClient.from("oht_notifications").update({read_at:new Date().toISOString()}).eq("user_id",viewer).eq("audience","board").eq("kind","group-chat").is("read_at",null).in("target_id",batch):await supabaseClient.rpc("oht_chat_mark_read",{p_message_ids:batch});
        if(error)throw error;
        if(group)batch.forEach(id=>groupReadIds.add(id));
      }
    }catch(error){console.warn("Okundu bilgisi kaydedilemedi:",error.message||error);}
    finally{ids.forEach(id=>readingIds.delete(id));void refreshUnread();}
  }
  const contactList=$("chat-contact-list"), body=$("chat-body"), send=$("chat-send"), schedule=$("chat-schedule"), scheduleInput=$("chat-deliver-at"), scheduleButton=$("chat-schedule-toggle"), messageList=$("chat-messages"), history=messageList.parentElement, feedback=$("chat-feedback");
  function showFeedback(value){feedback.textContent=value;}
  function setSchedule(on){scheduleMode=on;if(flight()){scheduleButton.setAttribute("aria-label",on?"Planlamayı kapat":"Gönderimi planla");send.setAttribute("aria-label",on?"Planla ve kaydet":"Mesajı gönder");}schedule.hidden=!on;scheduleButton.setAttribute("aria-expanded",String(on));scheduleButton.textContent=on?"Planlamayı kapat":"◷ Gönderimi planla";send.textContent=on?"Planla ve kaydet":"Gönder";scheduleInput.required=on;if(on){scheduleInput.min=istanbulInput(new Date(Date.now()+60000));if(!scheduleInput.value)scheduleInput.value=istanbulInput(new Date(Date.now()+3600000));scheduleInput.max=istanbulInput(new Date(Date.now()+365*86400000));}}
  function setBusy(value){pending=value;if(flightBack)flightBack.disabled=value;send.disabled=value;body.disabled=value;scheduleInput.disabled=value;scheduleButton.disabled=value;for(const button of contactList.querySelectorAll("button"))button.disabled=value;}
  function renderContacts(){
    const term=$("chat-search").value.toLocaleLowerCase("tr-TR").trim();
    let list=[GROUP,...directory.filter(x=>x.user_id!==viewer)].filter(x=>x.display_name.toLocaleLowerCase("tr-TR").includes(term));
    if(flight()){
      if(flightInboxFilter==="unread")list=list.filter(p=>(unreadBySender.get(p.user_id)?.count||0)>0);
      list.sort((a,b)=>Number(isGroup(b.user_id))-Number(isGroup(a.user_id))||(inboxLatest.get(b.user_id)?.deliver_at||"").localeCompare(inboxLatest.get(a.user_id)?.deliver_at||"")||a.display_name.localeCompare(b.display_name,"tr"));
    }
    contactList.replaceChildren();
    for(const person of list){const b=document.createElement("button");b.type="button";b.className="chat-contact"+(isGroup(person.user_id)?" chat-group-contact":"");b.setAttribute("aria-pressed",String(peer?.user_id===person.user_id&&(!flight()||flightConversation)));b.disabled=pending;
      const av=text("span",isGroup(person.user_id)?"GG":initials(person.display_name),"chat-avatar"),name=text("span",person.display_name,"chat-contact-name");
      if(flight()){
        flightAvatar(av,person);av.setAttribute("aria-hidden","true");
        const latest=inboxLatest.get(person.user_id),copy=document.createElement("span");copy.className="flight-chat-copy";
        const preview=latest?(latest.sender_id===viewer?"Sen: ":isGroup(person.user_id)?(latest.sender_name||"Ekip üyesi")+": ":"")+latest.body:isGroup(person.user_id)?"Tüm yönetim kurulu":"Sohbet başlat";
        copy.append(name,text("span",preview,"flight-chat-preview"));b.append(av,copy);
        const meta=document.createElement("span");meta.className="flight-chat-meta";if(latest)meta.append(text("time",inboxWhen(latest.deliver_at),"flight-chat-time"));
        const count=unreadBySender.get(person.user_id)?.count||0;
        if(count){meta.append(text("b",unreadLabel(count),"chat-unread-badge"));b.setAttribute("aria-label",person.display_name+", "+count+" okunmamış mesaj");}
        b.append(meta);
      }else{
        b.append(av,name);const count=unreadBySender.get(person.user_id)?.count||0;
        if(count){b.append(text("b",unreadLabel(count),"chat-unread-badge"));b.setAttribute("aria-label",person.display_name+", "+count+" okunmamış mesaj");}
      }
      b.addEventListener("click",()=>selectPeer(person));contactList.append(b);}
    $("chat-contacts-empty").hidden=list.length>0;$("chat-contacts-empty").textContent=term?"Eşleşen ekip üyesi yok.":flight()&&flightInboxFilter==="unread"?"Okunmamış mesajın yok.":"Henüz başka yetkili ekip hesabı yok.";
  }
  function renderAuditDirectory(){
    for(const id of ["chat-audit-first","chat-audit-second"]){const select=$(id),old=select.value;select.replaceChildren(new Option("Tümü",""));
      for(const p of directory)select.append(new Option(p.display_name,p.user_id));
      if(directory.some(p=>p.user_id===old))select.value=old;}
  }
  async function loadDirectory(){
    if(!viewer)return;
    try{const {data,error}=await supabaseClient.from("oht_chat_directory").select("user_id,display_name").order("display_name");if(error)throw error;directory=data||[];
      renderContacts();renderAuditDirectory();if(flight()&&view==="chat"&&!flightConversation)void refreshInbox();
      if(isGroup(peer?.user_id))$("chat-peer-status").textContent="Yönetim kurulu · "+directory.length+" üye";
      if(peer&&!isGroup(peer.user_id)&&!directory.some(x=>x.user_id===peer.user_id)){peer=null;generation++;signature="";messageList.replaceChildren();$("chat-thread-content").hidden=true;$("chat-peer-name").textContent="Sohbet seç";$("chat-peer-status").textContent="Bu ekip hesabı artık etkin değil.";if(flight())setFlightConversation(false);}}
    catch{showFeedback("Ekip üyeleri yüklenemedi. Tekrar deneyin.");}
  }
  function rememberDraft(){if(peer)drafts.set(peer.user_id,{body:body.value,scheduled:scheduleMode,time:scheduleInput.value});}
  function selectPeer(person){
    if(pending||!viewer)return;
    if(peer?.user_id===person.user_id){if(flight()){setFlightConversation(true);$("chat-peer-name").focus({preventScroll:true});renderContacts();void loadMessages(true);}return;}
    rememberDraft();peer=person;if(flight())setFlightConversation(true);generation++;limit=100;signature="";messageList.replaceChildren();$("chat-older").hidden=true;
    $("chat-peer-name").textContent=person.display_name;if(flight())flightAvatar($("chat-peer-avatar"),person);else $("chat-peer-avatar").textContent=initials(person.display_name);
    $("chat-peer-status").textContent=isGroup(person.user_id)?"Yönetim kurulu · "+(directory.length||"Tüm")+(directory.length?" üye":" ekip üyeleri"):"Bire bir yönetim sohbeti";$("chat-thread-content").hidden=false;
    const draft=drafts.get(person.user_id);body.value=draft?.body||"";scheduleInput.value=draft?.time||"";setSchedule(draft?.scheduled||false);showFeedback("");renderContacts();if(flight())$("chat-peer-name").focus({preventScroll:true});
    void loadMessages(true);
  }
  function renderMessages(rows,forceBottom=false,older=false){
    const now=Date.now();
    const nextSignature=JSON.stringify(rows.map(m=>[m.id,m.body,m.deliver_at,new Date(m.deliver_at).getTime()>now,flight()?m.read_at:null]));
    if(nextSignature===signature&&!forceBottom&&!older)return;signature=nextSignature;
    const nearBottom=history.scrollHeight-history.scrollTop-history.clientHeight<100,oldHeight=history.scrollHeight,oldTop=history.scrollTop;
    messageList.replaceChildren();
    if(!rows.length)messageList.append(text("p","Henüz mesaj yok. İlk mesajını gönder.","chat-muted"));
    const delivered=rows.filter(m=>new Date(m.deliver_at).getTime()<=now || m.sender_id!==viewer);
    const scheduled=rows.filter(m=>m.sender_id===viewer&&new Date(m.deliver_at).getTime()>now);
    function bubble(m,planned){
      const mine=m.sender_id===viewer;const el=document.createElement("article");el.className="chat-bubble"+(mine?" mine":"")+(planned?" scheduled":"");
      if(isGroup(peer?.user_id)&&!mine)el.append(text("strong",m.sender_name||"Ekip üyesi","chat-group-sender"));
      el.append(text("p",m.body),text("small",flight()&&!planned?clockFormat.format(new Date(m.deliver_at))+(mine&&!isGroup(peer.user_id)?(m.read_at?" · Okundu":" · Gönderildi"):""):(planned?"Planlandı · ":mine?"Sen · ":"")+dateFormat.format(new Date(m.deliver_at))));
      if(planned){const cancel=text("button","Gönderimi iptal et","chat-button chat-cancel");cancel.type="button";cancel.addEventListener("click",()=>cancelMessage(m.id));el.append(cancel);}
      messageList.append(el);
    }
    let lastDay="";delivered.forEach(m=>{if(flight()){const day=dayFormat.format(new Date(m.deliver_at));if(day!==lastDay){messageList.append(text("div",day,"flight-chat-day"));lastDay=day}}bubble(m,false)});
    if(scheduled.length)messageList.append(text("p","Planlanmış mesajlar · yalnızca sen görürsün","chat-muted"));
    scheduled.forEach(m=>bubble(m,true));
    if(older)history.scrollTop=oldTop+(history.scrollHeight-oldHeight);
    else if(forceBottom||nearBottom)history.scrollTop=history.scrollHeight;
  }
  async function loadMessages(forceBottom=false,older=false){
    if(!viewer||!peer||view!=="chat"||(flight()&&!flightConversation))return;
    const token=generation, other=peer.user_id;
    if(loading&&!forceBottom&&!older)return;
    loading=true;
    try{
      const rows=[];let more=false;
      for(let offset=0;offset<limit;offset+=100){
        const query=isGroup(other)?supabaseClient.from("oht_group_messages").select("id,sender_id,sender_name,body,deliver_at,created_at"):supabaseClient.from("oht_chat_messages").select("id,sender_id,recipient_id,body,deliver_at,created_at,read_at").or("and(sender_id.eq."+viewer+",recipient_id.eq."+other+"),and(sender_id.eq."+other+",recipient_id.eq."+viewer+")");
        const {data,error}=await query.order("deliver_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+99);
        if(error)throw error;if(token!==generation||view!=="chat")return;
        rows.push(...(data||[]));more=(data||[]).length===100;if(!more)break;
      }
      if(token!==generation||view!=="chat")return;
      $("chat-older").hidden=!more;renderMessages(rows.reverse(),forceBottom,older);
      void markRenderedRead(rows,token,other);
    }catch{if(token===generation)showFeedback("Sohbet yüklenemedi. Bağlantını kontrol et.");}
    finally{loading=false;}
  }
  async function cancelMessage(id){
    if(pending||!window.confirm("Planlanan mesajın gönderimini iptal etmek istiyor musun?"))return;
    setBusy(true);
    try{const {error}=await supabaseClient.from(isGroup(peer?.user_id)?"oht_group_messages":"oht_chat_messages").delete().eq("id",id).eq("sender_id",viewer).select("id").single();if(error)throw error;
      showFeedback("Planlanan mesaj iptal edildi.");await loadMessages(true);}
    catch{showFeedback("İptal edilemedi. Mesajın gönderim saati gelmiş olabilir.");await loadMessages(true);}
    finally{setBusy(false);}
  }
  $("chat-search").addEventListener("input",renderContacts);
  scheduleButton.addEventListener("click",()=>setSchedule(!scheduleMode));
  $("chat-older").addEventListener("click",()=>{if(!pending){limit+=100;void loadMessages(false,true);}});
  $("chat-compose").addEventListener("submit",async event=>{
    event.preventDefault();if(!viewer||!peer||pending)return;
    const message=body.value.trim();if(!message||message.length>6000){showFeedback("Geçerli bir mesaj yaz.");return;}
    const group=isGroup(peer.user_id),payload=group?{body:message}:{recipient_id:peer.user_id,body:message};
    if(scheduleMode){
      try{payload.deliver_at=asIstanbulIso(scheduleInput.value);const timestamp=Date.parse(payload.deliver_at);
        if(timestamp<=Date.now()||timestamp>Date.now()+365*86400000){showFeedback("Gelecekte, en fazla bir yıl içerisindeki bir tarih ve saat seç.");return;}}
      catch{showFeedback("Geçerli bir gönderim tarihi ve saati seç.");return;}
    }
    setBusy(true);showFeedback(scheduleMode?"Planlanıyor…":"Gönderiliyor…");
    try{const {error}=await supabaseClient.from(group?"oht_group_messages":"oht_chat_messages").insert(payload).select("id").single();if(error)throw error;
      const wasScheduled=scheduleMode;body.value="";scheduleInput.value="";setSchedule(false);drafts.delete(peer.user_id);
      showFeedback(wasScheduled?(group?"Grup mesajı planlandı. Zamanı geldiğinde ekibe görünür.":"Mesaj planlandı. Zamanı geldiğinde alıcıya görünür."):(group?"Mesaj gruba gönderildi.":"Mesaj gönderildi."));await loadMessages(true);
    }catch{showFeedback("Mesaj kaydedilemedi. Tekrar dene; yazdığın mesaj korunuyor.");}
    finally{setBusy(false);}
  });
  $("chat-audit-form").addEventListener("submit",async event=>{
    event.preventDefault();if(!auditAllowed||auditBusy||view!=="chatAudit")return;
    const reason=$("chat-audit-reason").value.trim(),first=$("chat-audit-first").value||null,second=$("chat-audit-second").value||null,cutoff=$("chat-audit-before").value;
    const status=$("chat-audit-feedback"),results=$("chat-audit-results");
    if(reason.length<5||first&&first===second){status.textContent="Geçerli bir inceleme gerekçesi ve farklı kişiler seç.";return;}
    let before=null;try{if(cutoff)before=asIstanbulIso(cutoff);}catch{status.textContent="Geçerli tarih seç.";return;}
    const token=++auditGeneration;
    auditBusy=true;$("chat-audit-submit").disabled=true;results.replaceChildren();status.textContent="İnceleniyor…";
    try{const {data,error}=await supabaseClient.rpc("oht_chat_review_messages",{p_reason:reason,p_person_a:first,p_person_b:second,p_before:before});if(error)throw error;
      if(token!==auditGeneration||view!=="chatAudit")return;
      for(const m of data||[]){const item=document.createElement("article");item.className="chat-audit-message";item.append(text("strong",m.sender_name+" → "+m.recipient_name),text("small",dateFormat.format(new Date(m.deliver_at))),text("p",m.body));results.append(item);}
      status.textContent=(data||[]).length?(data.length+" gönderilmiş mesaj · Denetim kaydedildi."+(data.length===100?" Daha eski mesajlar için tarih filtresini kullan.":"")):"Bu filtreye uygun gönderilmiş mesaj yok. Denetim kaydedildi.";
    }catch{if(token===auditGeneration)status.textContent="İnceleme yapılamadı. Yetkini ve bağlantını kontrol et.";}
    finally{auditBusy=false;$("chat-audit-submit").disabled=false;}
  });
  window.addEventListener("oht-panel-view",event=>{
    if(!viewer)return;
    if(view==="chat"&&event.detail.view!=="chat"){rememberDraft();generation++;signature="";messageList.replaceChildren();if(flight())setFlightConversation(false);}
    if(view==="chatAudit"&&event.detail.view!=="chatAudit"){auditGeneration++;$("chat-audit-results").replaceChildren();$("chat-audit-feedback").textContent="";$("chat-audit-reason").value="";}
    view=event.detail.view;
    if(view==="chat"){if(flight()){setFlightConversation(false);renderContacts();}void loadDirectory();void loadMessages(true);}
    void refreshUnread();
    if(view==="chatAudit"&&auditAllowed)void loadDirectory();
  });
  window.ohtChatOpenGroup=()=>{if(!viewer)return;$("panel-chat-button").click();selectPeer(GROUP);void loadMessages(true);};
  window.ohtChatOpenPeer=async id=>{if(isGroup(id)){window.ohtChatOpenGroup();return;}if(!viewer||id===viewer)return; $("panel-chat-button").click();await loadDirectory();const person=directory.find(x=>x.user_id===id);if(person)selectPeer(person);else showFeedback("Bu ekip üyesinin sohbet hesabı henüz etkin değil.");};
  window.ohtChatInit=async userId=>{
    if(viewer)return;viewer=userId;
    $("panel-chat-button").hidden=false;
    setSchedule(false);
    void refreshUnread();
    setInterval(()=>{if(!document.hidden)void refreshUnread();},8000);
    window.addEventListener("focus",()=>{if(!document.hidden){void refreshUnread();if(view==="chat"&&!pending){if(flight()&&!flightConversation)void refreshInbox();else void loadMessages();}}});
    try{const {data,error}=await supabaseClient.rpc("oht_chat_can_audit");auditAllowed=!error&&data===true;$("panel-chat-audit-button").hidden=!auditAllowed;}catch{auditAllowed=false;}
    setInterval(()=>{if(view==="chat"&&!document.hidden&&!pending)void loadMessages();},8000);
    setInterval(()=>{if(view==="chat"&&!document.hidden&&!pending)void loadDirectory();},45000);
    document.addEventListener("visibilitychange",()=>{if(!document.hidden){void refreshUnread();if(view==="chat"&&!pending){void loadDirectory();void loadMessages(true);}}});
  };
})();