(() => {
  "use strict";
  const $=id=>document.getElementById(id), form=$("work-form"), feedback=$("work-feedback"), list=$("work-list");
  const typeNames={organization:"Etkinlik / organizasyon",social:"Sosyal medya paylaşımı",design:"Tasarım / içerik üretimi",sponsorship:"Sponsorluk / iş birliği",technical:"Teknik gezi / proje",meeting:"Toplantı / ekip koordinasyonu",other:"Diğer katkı"};
  const statusNames={pending:"İnceleme bekliyor",approved:"Onaylandı",rejected:"Reddedildi"};
  const outcomeNames={completed:"Gerçekleşti / tamamlandı",positive:"Olumlu dönüş",negative:"Olumsuz dönüş / red",waiting:"Yanıt bekleniyor",no_result:"Sonuçsuz kaldı"};
  const channels={email:"E-posta",phone:"Telefon",message:"Mesaj",meeting:"Yüz yüze",other:"Diğer"};
  let outreachUpdates=[];
  const flight=()=>document.body.classList.contains("oht-app-board");
  let flightDay=null,flightRail=null,flightAll=null,lastRailMonth="",flightAwardSummary=null;
  const weekday=iso=>new Intl.DateTimeFormat("tr-TR",{timeZone:"UTC",weekday:"short"}).format(new Date(iso+"T12:00:00Z"));
  const fullWeekday=iso=>new Intl.DateTimeFormat("tr-TR",{timeZone:"UTC",weekday:"long"}).format(new Date(iso+"T12:00:00Z"));
  function paintFlightDays(visibleRows=rows){
    if(!flightRail)return;
    const ym=currentMonth().slice(0,7),changed=ym!==lastRailMonth,scroll=flightRail.scrollLeft;
    if(flightDay&&!flightDay.startsWith(ym))flightDay=null;
    const counts=new Map();for(const r of visibleRows)counts.set(r.performed_on,(counts.get(r.performed_on)||0)+1);
    flightRail.replaceChildren();flightAll.setAttribute("aria-pressed",String(!flightDay));
    const end=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    for(let day=1;day<=end;day++){
      const iso=ym+"-"+String(day).padStart(2,"0"),count=counts.get(iso)||0,b=document.createElement("button");
      b.type="button";b.className="flight-day-chip";b.dataset.day=iso;b.setAttribute("aria-pressed",String(flightDay===iso));b.setAttribute("aria-label",fmtDate(iso)+(count?", "+count+" kayıt":"")+(iso===today()?", bugün":""));
      b.append(text("span",weekday(iso)),text("strong",String(day)));if(count)b.append(text("i","","flight-day-mark"));if(iso===today()){b.classList.add("today");b.setAttribute("aria-current","date")}
      b.addEventListener("click",()=>{flightDay=flightDay===iso?null:iso;renderList();flightRail.querySelector('[data-day="'+iso+'"]')?.focus({preventScroll:true})});flightRail.append(b);
    }
    lastRailMonth=ym;if(changed&&today().startsWith(ym)){const current=flightRail.querySelector(".today");if(current)flightRail.scrollLeft=Math.max(0,current.offsetLeft-flightRail.clientWidth/2+current.clientWidth/2);}else flightRail.scrollLeft=changed?0:scroll;
  }
  window.ohtFlightDiarySetup=()=>{
    if(!flight()||flightRail)return;
    const done=$("work-done-panel"),award=done.querySelector(".work-award"),monthNav=award.querySelector(".work-month-nav");
    const dateArea=document.createElement("section");dateArea.className="flight-diary-dates";dateArea.setAttribute("aria-label","Günlük tarih seçimi");dateArea.append(monthNav);
    const strip=document.createElement("div");strip.className="flight-date-strip";flightAll=createButton("Tüm ay",()=>{flightDay=null;renderList()});flightAll.className="flight-all-days";flightAll.setAttribute("aria-pressed","true");flightRail=document.createElement("div");flightRail.className="flight-day-rail";strip.append(flightAll,flightRail);dateArea.append(strip);done.prepend(dateArea);
    const awardDetails=document.createElement("details");awardDetails.className="flight-award-details";const summary=document.createElement("summary");summary.append(text("span","🏆","flight-award-emblem"));const copy=document.createElement("span");copy.append(text("strong","Ayın Çalışkanı"));flightAwardSummary=text("small",$("work-winner").textContent);copy.append(flightAwardSummary);summary.append(copy,text("span","›","flight-award-chevron"));award.before(awardDetails);awardDetails.append(summary,award);
    new MutationObserver(()=>{flightAwardSummary.textContent=$("work-winner").textContent}).observe($("work-winner"),{childList:true,characterData:true,subtree:true});
    $("work-filter").value="mine";
    const filters=done.querySelector(".work-filters");const filterDetails=document.createElement("details");filterDetails.className="flight-work-filters";filterDetails.append(text("summary","Filtrele ve ara"));filters.before(filterDetails);filterDetails.append(filters);
    const taskFilters=$("work-task-panel").querySelector(".work-filters"),taskDetails=document.createElement("details");taskDetails.className="flight-work-filters";taskDetails.append(text("summary","Filtrele ve ara"));taskFilters.before(taskDetails);taskDetails.append(taskFilters);
    const desc=done.querySelector(".work-toolbar").nextElementSibling;if(desc?.classList.contains("work-muted")){const info=document.createElement("details");info.className="flight-diary-info";info.append(text("summary","Kayıt görünürlüğü"));desc.before(info);info.append(desc);}
    updateMonth();renderList();
  };

  const today=()=>{const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).reduce((a,b)=>(a[b.type]=b.value,a),{});return p.year+"-"+p.month+"-"+p.day;};
  const fmtDate=iso=>new Intl.DateTimeFormat("tr-TR",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"}).format(new Date(iso+"T12:00:00Z"));
  const fmtMonth=(year,month)=>new Intl.DateTimeFormat("tr-TR",{timeZone:"UTC",month:"long",year:"numeric"}).format(new Date(Date.UTC(year,month,1)));
  const key=(year,month)=>year+"-"+String(month+1).padStart(2,"0")+"-01";
  const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;};
  const createButton=(label,fn,primary=false)=>{const b=text("button",label,"chat-button"+(primary?" primary":""));b.type="button";b.addEventListener("click",fn);return b;};
  let viewer=null,viewerName="",reviewer=false,view="home",rows=[],scores=[],editing=null,busy=false,generation=0;
  let year=Number(today().slice(0,4)),month=Number(today().slice(5,7))-1;
  function notice(s){feedback.textContent=s;}
  function currentMonth(){return key(year,month);}
  function setMonth(iso){year=Number(iso.slice(0,4));month=Number(iso.slice(5,7))-1;updateMonth();}
  function updateMonth(){
    $("work-month-title").textContent=fmtMonth(year,month);
    const current=currentMonth().slice(0,7)===today().slice(0,7);
    $("work-award-label").textContent=current?"Ayın Çalışkanı · Geçici lider":"Ayın Çalışkanı";
    $("work-next").disabled=currentMonth().slice(0,7)>=today().slice(0,7);if(flightRail&&lastRailMonth!==currentMonth().slice(0,7))paintFlightDays();
  }
  function renderScores(){
    updateMonth();
    const winners=scores.filter(s=>Number(s.place)===1);
    $("work-winner").textContent=winners.length?winners.map(s=>s.author_name).join(" · "):"Henüz onaylı katkı yok";
    $("work-winner-detail").textContent=winners.length?Number(winners[0].points)+" puan"+(winners.length>1?" · Ortak birincilik":""):"İlk bağımsız onayla aylık değerlendirme başlar.";
    $("work-my-points").textContent="Kendi puanın: "+Number(scores.find(s=>s.author_id===viewer)?.points||0);
    $("work-team-points").textContent="Ekip puanı: "+scores.reduce((a,s)=>a+Number(s.points),0);
  }
  function verifiedLink(value){try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password?url:null;}catch{return null;}}
  function renderList(){
    const mode=$("work-filter").value,type=$("work-type-filter").value,term=$("work-search").value.toLocaleLowerCase("tr-TR").trim();
    const visibleRows=rows.filter(r=>(mode==="all"||mode==="mine"&&r.author_id===viewer||r.status===mode)&&(!type||r.category===type)&&(!term||[r.author_name,r.title,r.details,r.target_name||"",r.contact_name||""].some(v=>String(v).toLocaleLowerCase("tr-TR").includes(term))));
    const filtered=flight()&&flightDay?visibleRows.filter(r=>r.performed_on===flightDay):visibleRows;
    list.replaceChildren();$("work-empty").hidden=filtered.length!==0;
    if(flightRail){paintFlightDays(visibleRows);$("work-empty").textContent=flightDay?fmtDate(flightDay)+" için bu filtreye uygun çalışma yok.":"Bu ay için bu filtreye uygun çalışma yok.";}
    let lastDate="";
    for(const r of filtered){
      if(flight()&&r.performed_on!==lastDate){lastDate=r.performed_on;const group=document.createElement("div");group.className="flight-journal-day";group.append(text("strong",String(Number(r.performed_on.slice(-2)))),text("span",fmtDate(r.performed_on)+" · "+fullWeekday(r.performed_on)));list.append(group);}
      const card=document.createElement("article");card.className="work-record";if(flight()){card.classList.add("flight-journal-page");card.dataset.category=r.category;}
      const header=document.createElement("div");header.className="work-record-header";const heading=document.createElement("div");
      heading.append(text("h4",r.title),text("p",r.author_name+" · "+(flight()?"":fmtDate(r.performed_on)+" · ")+(typeNames[r.category]||"Diğer"),"work-record-meta"));
      header.append(heading,text("span",statusNames[r.status]||r.status,"work-status "+r.status));card.append(header,text("p",r.details,"work-details"));
      const updates=outreachUpdates.filter(u=>u.report_id===r.id).sort((a,b)=>b.response_on.localeCompare(a.response_on)||b.created_at.localeCompare(a.created_at));
      const latest=updates[0];
      card.append(text("p","Sonuç: "+(outcomeNames[latest?.outcome||r.outcome]||"Tamamlandı"),"work-outcome"));
      if(r.target_name)card.append(text("p",[r.target_name,r.contact_name,channels[r.contact_channel]].filter(Boolean).join(" · "),"work-record-meta"));
      if(updates.length){const log=document.createElement("div");log.className="work-outreach-log";log.append(text("strong","Geri dönüş geçmişi","work-muted"));for(const u of updates){const entry=document.createElement("div");entry.className="work-outreach-entry";entry.append(text("strong",fmtDate(u.response_on)+" · "+outcomeNames[u.outcome],"work-outcome"),text("p",u.details));log.append(entry);}card.append(log);}
      if(r.target_name&&r.author_id===viewer){
        const outreach=document.createElement("div");outreach.className="work-outreach-log";
        const updateForm=document.createElement("form");updateForm.className="work-reject";updateForm.hidden=true;
        const dateLabel=text("label","Geri dönüş / takip tarihi"),dateInput=document.createElement("input");dateInput.type="date";dateInput.required=true;dateInput.value=today();dateInput.max=today();dateInput.min=r.performed_on;dateLabel.append(dateInput);
        const resultLabel=text("label","Sonuç"),resultInput=document.createElement("select");for(const [k,v] of Object.entries(outcomeNames)){const option=document.createElement("option");option.value=k;option.textContent=v;resultInput.append(option);}resultInput.value="waiting";resultLabel.append(resultInput);
        const noteLabel=text("label","Geri dönüş / iletişim detayı"),note=document.createElement("textarea");note.required=true;note.maxLength=3000;note.rows=2;noteLabel.append(note);
        const save=text("button","Geri dönüşü kaydet","chat-button primary");save.type="submit";
        updateForm.append(dateLabel,resultLabel,noteLabel,save,createButton("Vazgeç",()=>{updateForm.hidden=true;}));
        updateForm.addEventListener("submit",async e=>{e.preventDefault();if(busy||!note.value.trim())return;save.disabled=true;toggleBusy(true);try{const {error}=await supabaseClient.from("oht_work_outreach_updates").insert({report_id:r.id,response_on:dateInput.value,outcome:resultInput.value,details:note.value.trim()});if(error)throw error;await load();notice("Geri dönüş geçmişine eklendi.");}catch{notice("Geri dönüş kaydedilemedi.");}finally{save.disabled=false;toggleBusy(false);}});
        const buttons=document.createElement("div");buttons.className="work-actions";buttons.append(createButton("+ Geri dönüş ekle",()=>{updateForm.hidden=false;note.focus();}),createButton("Takip görevi oluştur",()=>window.dispatchEvent(new CustomEvent("oht-work-followup",{detail:{report:r,latest}}))));outreach.append(buttons,updateForm);card.append(outreach);
      }
      const url=verifiedLink(r.evidence_url);
      if(url){const a=text("a","Kanıt bağlantısı · "+url.hostname,"work-evidence");a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";card.append(a);}
      if(r.status==="approved")card.append(text("p",r.reviewer_name?(r.reviewed_by===r.author_id?"Kendi onayı · yarışmaya puan eklenmedi.":"Onaylayan: "+r.reviewer_name+" · 1 puan"):"Onaylandı","work-muted"));
      if(r.status==="rejected"&&r.review_note)card.append(text("p","İnceleme notu: "+r.review_note,"work-muted"));
      const actions=document.createElement("div");actions.className="work-actions";
      if(r.author_id===viewer&&r.status==="pending"){
        actions.append(createButton("Düzenle",()=>openForm(r)),createButton("Sil",()=>remove(r)));
      }
      if(reviewer){
        if(r.status!=="approved"){actions.append(createButton("Onayla",()=>review(r,"approved",""),true));}
        if(r.status!=="rejected"){
          const reject=document.createElement("div");reject.className="work-reject";reject.hidden=true;
          const label=document.createElement("label");label.textContent=r.status==="approved"?"Onayı kaldırma gerekçesi":"Reddetme gerekçesi";
          const reason=document.createElement("textarea");reason.rows=2;reason.maxLength=500;reason.placeholder="İnceleme gerekçesini belirt";label.append(reason);
          reject.append(label,createButton("Reddetmeyi kaydet",()=>{const v=reason.value.trim();if(v.length<5){notice("Lütfen en az 5 karakterlik bir gerekçe yaz.");reason.focus();return;}void review(r,"rejected",v);},true),createButton("Vazgeç",()=>{reject.hidden=true;}));
          actions.append(createButton(r.status==="approved"?"Onayı kaldır":"Reddet",()=>{if(!busy){reject.hidden=false;reason.focus();}}));
          if(actions.children.length)card.append(actions);card.append(reject);
        }else if(actions.children.length)card.append(actions);
      }else if(actions.children.length)card.append(actions);
      list.append(card);
    }
  }
  async function load(){
    if(!viewer||view!=="work")return;
    const token=++generation, start=currentMonth(),nextDate=new Date(Date.UTC(year,month+1,1)),end=key(nextDate.getUTCFullYear(),nextDate.getUTCMonth());
    notice("Çalışmalar yükleniyor…");
    try{
      const all=[];for(let offset=0;;offset+=300){
        const {data,error}=await supabaseClient.from("oht_work_reports").select("id,author_id,author_name,performed_on,category,title,details,evidence_url,status,reviewed_by,reviewer_name,reviewed_at,review_note,created_at,target_name,contact_name,contact_channel,outcome")
          .gte("performed_on",start).lt("performed_on",end).order("performed_on",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+299);
        if(error)throw error;if(token!==generation||view!=="work")return;all.push(...(data||[]));if(!data||data.length<300)break;
      }
      const {data,error}=await supabaseClient.rpc("oht_work_month_scores",{p_month:start});if(error)throw error;if(token!==generation||view!=="work")return;
      const nextUpdates=[];
      for(let pos=0;pos<all.length;pos+=100){const ids=all.slice(pos,pos+100).map(r=>r.id);for(let offset=0;;offset+=300){const {data:up,error:upError}=await supabaseClient.from("oht_work_outreach_updates").select("id,report_id,response_on,outcome,details,created_at").in("report_id",ids).order("id").range(offset,offset+299);if(upError)throw upError;if(token!==generation||view!=="work")return;nextUpdates.push(...(up||[]));if(!up||up.length<300)break;}}
      rows=all;scores=data||[];outreachUpdates=nextUpdates;renderScores();renderList();notice("");
    }catch{if(token===generation){rows=[];scores=[];list.replaceChildren();$("work-empty").hidden=true;$("work-winner").textContent="Çalışmalar yüklenemedi";$("work-winner-detail").textContent="";$("work-my-points").textContent="Kendi puanın: —";$("work-team-points").textContent="Ekip puanı: —";notice("Çalışma günlüğü yüklenemedi. Bağlantını kontrol et ve menüden yeniden aç.");}}
  }
  function move(delta){
    if(busy)return;
    const d=new Date(Date.UTC(year,month+delta,1)),next=key(d.getUTCFullYear(),d.getUTCMonth());
    if(next.slice(0,7)>today().slice(0,7))return;
    if(flight())flightDay=null;setMonth(next);rows=[];scores=[];if(flightRail)paintFlightDays();list.replaceChildren();$("work-empty").hidden=true;$("work-winner").textContent="Katkılar yükleniyor…";$("work-winner-detail").textContent="";$("work-my-points").textContent="Kendi puanın: —";$("work-team-points").textContent="Ekip puanı: —";void load();
  }
  function openForm(r=null){
    if(busy)return;
    if(!form.hidden&&!window.confirm("Açık kayıt taslağını bırakmak istiyor musun?"))return;
    editing=r?.id||null;form.hidden=false;$("work-form-title").textContent=editing?"Çalışma kaydını düzenle":"Tamamlanan çalışmayı kaydet";
    $("work-date").max=today();$("work-date").min="2020-01-01";$("work-date").value=r?.performed_on||today();
    $("work-category").value=r?.category||"organization";$("work-title").value=r?.title||"";$("work-details").value=r?.details||"";$("work-evidence").value=r?.evidence_url||"";
    $("work-target").value=r?.target_name||"";$("work-contact").value=r?.contact_name||"";$("work-channel").value=r?.contact_channel||"";$("work-outcome").value=r?.outcome||"completed";syncOutreachFields();
    notice("");$("work-title").focus();
  }
  function syncOutreachFields(){const required=$("work-category").value==="sponsorship";$("work-target").required=required;$("work-channel").required=required;}
  $("work-category").addEventListener("change",syncOutreachFields);
  function closeForm(){form.hidden=true;form.reset();editing=null;}
  function toggleBusy(v){busy=v;for(const id of ["work-add","work-submit","work-cancel","work-prev","work-next"])$(id).disabled=v;if(!v)updateMonth();}
  form.addEventListener("submit",async event=>{
    event.preventDefault();if(!viewer||busy)return;
    const performed_on=$("work-date").value,category=$("work-category").value,title=$("work-title").value.trim(),details=$("work-details").value.trim(),raw=$("work-evidence").value.trim();
    const evidence=raw?verifiedLink(raw):null;
    if(!title||!details||!performed_on||performed_on>today()||performed_on<"2020-01-01"||!typeNames[category]||raw&&!evidence){notice("Tamamlanan işin tarihini, başlığını ve detaylarını yaz. Bağlantı ekliyorsan geçerli bir HTTPS adresi kullan.");return;}
    const target_name=$("work-target").value.trim()||null,contact_name=$("work-contact").value.trim()||null,contact_channel=$("work-channel").value||null,outcome=$("work-outcome").value;
    if(category==="sponsorship"&&(!target_name||!contact_channel)){notice("Her sponsorluk çalışması için firma adını ve iletişim kanalını yaz.");return;}
    const fields={performed_on,category,title,details,evidence_url:evidence?.href||null,target_name,contact_name,contact_channel,outcome};toggleBusy(true);notice("Kaydediliyor…");
    try{
      const table=supabaseClient.from("oht_work_reports");
      const r=editing?await table.update(fields).eq("id",editing).eq("author_id",viewer).eq("status","pending").select("id").single():await table.insert({...fields,author_name:viewerName}).select("id").single();
      if(r.error)throw r.error;closeForm();if(flight())flightDay=null;setMonth(performed_on);$("work-filter").value="mine";$("work-type-filter").value="";$("work-search").value="";await load();notice("Çalışma incelemeye gönderildi.");
    }catch(e){notice(e?.code==="23505"?"Aynı tarihte aynı başlıkla bir çalışma zaten kayıtlı.":"Kayıt oluşturulamadı. Taslağın korunuyor; tekrar dene.");}
    finally{toggleBusy(false);}
  });
  async function remove(r){
    if(busy||r.author_id!==viewer||r.status!=="pending"||!window.confirm("İnceleme bekleyen çalışmayı silmek istiyor musun?"))return;
    toggleBusy(true);try{const result=await supabaseClient.from("oht_work_reports").delete().eq("id",r.id).eq("author_id",viewer).eq("status","pending").select("id").single();if(result.error)throw result.error;if(editing===r.id)closeForm();await load();notice("Kayıt silindi.");}catch{notice("Kayıt silinemedi; durumu değişmiş olabilir.");}finally{toggleBusy(false);}
  }
  async function review(r,status,reason){
    if(!reviewer||busy)return;
    if(status==="approved"&&r.author_id===viewer&&!window.confirm("Kendi çalışmanı onaylayabilirsin; bu kayıt yarışmaya puan kazandırmayacak. Devam edilsin mi?"))return;
    toggleBusy(true);try{const {error}=await supabaseClient.rpc("oht_work_review_report",{p_id:r.id,p_status:status,p_reason:reason});if(error)throw error;await load();notice(status==="approved"?"Çalışma onaylandı. Aylık puanlar güncellendi.":"Çalışma reddedildi. Puanlar güncellendi.");}catch{notice("İnceleme kaydedilemedi. Kayıt durumunu kontrol ederek tekrar dene.");}finally{toggleBusy(false);}
  }
  $("work-add").addEventListener("click",()=>openForm());
  $("work-cancel").addEventListener("click",()=>{if(!busy)closeForm();});
  $("work-prev").addEventListener("click",()=>move(-1));$("work-next").addEventListener("click",()=>move(1));
  for(const id of ["work-filter","work-type-filter"])$(id).addEventListener("change",renderList);
  $("work-search").addEventListener("input",renderList);
  window.addEventListener("oht-panel-view",event=>{view=event.detail.view;if(view==="work"&&viewer){updateMonth();void load();}else generation++;});
  window.addEventListener("oht-work-report-changed",()=>{if(view==="work"&&viewer)void load();});
  window.ohtWorkInit=async(id,name)=>{if(viewer)return;viewer=id;viewerName=name;$("panel-work-button").hidden=false;updateMonth();try{const {data,error}=await supabaseClient.rpc("oht_work_can_review");reviewer=!error&&data===true;if(view==="work")void load();}catch{reviewer=false;}};
})();