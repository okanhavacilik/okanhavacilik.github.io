(() => {
  "use strict";
  const $=id=>document.getElementById(id), form=$("work-form"), feedback=$("work-feedback"), list=$("work-list");
  const typeNames={organization:"Etkinlik / organizasyon",social:"Sosyal medya paylaşımı",design:"Tasarım / içerik üretimi",sponsorship:"Sponsorluk / iş birliği",technical:"Teknik gezi / proje",meeting:"Toplantı / ekip koordinasyonu",other:"Diğer katkı"};
  const statusNames={pending:"İnceleme bekliyor",approved:"Onaylandı",rejected:"Reddedildi"};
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
    $("work-next").disabled=currentMonth().slice(0,7)>=today().slice(0,7);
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
    const filtered=rows.filter(r=>(mode==="all"||mode==="mine"&&r.author_id===viewer||r.status===mode)&&(!type||r.category===type)&&(!term||[r.author_name,r.title,r.details].some(v=>String(v).toLocaleLowerCase("tr-TR").includes(term))));
    list.replaceChildren();$("work-empty").hidden=filtered.length!==0;
    for(const r of filtered){
      const card=document.createElement("article");card.className="work-record";
      const header=document.createElement("div");header.className="work-record-header";const heading=document.createElement("div");
      heading.append(text("h4",r.title),text("p",r.author_name+" · "+fmtDate(r.performed_on)+" · "+(typeNames[r.category]||"Diğer"),"work-record-meta"));
      header.append(heading,text("span",statusNames[r.status]||r.status,"work-status "+r.status));card.append(header,text("p",r.details,"work-details"));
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
        const {data,error}=await supabaseClient.from("oht_work_reports").select("id,author_id,author_name,performed_on,category,title,details,evidence_url,status,reviewed_by,reviewer_name,reviewed_at,review_note,created_at")
          .gte("performed_on",start).lt("performed_on",end).order("performed_on",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+299);
        if(error)throw error;if(token!==generation||view!=="work")return;all.push(...(data||[]));if(!data||data.length<300)break;
      }
      const {data,error}=await supabaseClient.rpc("oht_work_month_scores",{p_month:start});if(error)throw error;if(token!==generation||view!=="work")return;
      rows=all;scores=data||[];renderScores();renderList();notice("");
    }catch{if(token===generation){rows=[];scores=[];list.replaceChildren();$("work-empty").hidden=true;$("work-winner").textContent="Çalışmalar yüklenemedi";$("work-winner-detail").textContent="";$("work-my-points").textContent="Kendi puanın: —";$("work-team-points").textContent="Ekip puanı: —";notice("Çalışma günlüğü yüklenemedi. Bağlantını kontrol et ve menüden yeniden aç.");}}
  }
  function move(delta){
    if(busy)return;
    const d=new Date(Date.UTC(year,month+delta,1)),next=key(d.getUTCFullYear(),d.getUTCMonth());
    if(next.slice(0,7)>today().slice(0,7))return;
    setMonth(next);rows=[];scores=[];list.replaceChildren();$("work-empty").hidden=true;$("work-winner").textContent="Katkılar yükleniyor…";$("work-winner-detail").textContent="";$("work-my-points").textContent="Kendi puanın: —";$("work-team-points").textContent="Ekip puanı: —";void load();
  }
  function openForm(r=null){
    if(busy)return;
    if(!form.hidden&&!window.confirm("Açık kayıt taslağını bırakmak istiyor musun?"))return;
    editing=r?.id||null;form.hidden=false;$("work-form-title").textContent=editing?"Çalışma kaydını düzenle":"Tamamlanan çalışmayı kaydet";
    $("work-date").max=today();$("work-date").min="2020-01-01";$("work-date").value=r?.performed_on||today();
    $("work-category").value=r?.category||"organization";$("work-title").value=r?.title||"";$("work-details").value=r?.details||"";$("work-evidence").value=r?.evidence_url||"";
    notice("");$("work-title").focus();
  }
  function closeForm(){form.hidden=true;form.reset();editing=null;}
  function toggleBusy(v){busy=v;for(const id of ["work-add","work-submit","work-cancel","work-prev","work-next"])$(id).disabled=v;if(!v)updateMonth();}
  form.addEventListener("submit",async event=>{
    event.preventDefault();if(!viewer||busy)return;
    const performed_on=$("work-date").value,category=$("work-category").value,title=$("work-title").value.trim(),details=$("work-details").value.trim(),raw=$("work-evidence").value.trim();
    const evidence=raw?verifiedLink(raw):null;
    if(!title||!details||!performed_on||performed_on>today()||performed_on<"2020-01-01"||!typeNames[category]||raw&&!evidence){notice("Tamamlanan işin tarihini, başlığını ve detaylarını yaz. Bağlantı ekliyorsan geçerli bir HTTPS adresi kullan.");return;}
    const fields={performed_on,category,title,details,evidence_url:evidence?.href||null};toggleBusy(true);notice("Kaydediliyor…");
    try{
      const table=supabaseClient.from("oht_work_reports");
      const r=editing?await table.update(fields).eq("id",editing).eq("author_id",viewer).eq("status","pending").select("id").single():await table.insert({...fields,author_name:viewerName}).select("id").single();
      if(r.error)throw r.error;closeForm();setMonth(performed_on);$("work-filter").value="mine";$("work-type-filter").value="";$("work-search").value="";await load();notice("Çalışma incelemeye gönderildi.");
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
  window.ohtWorkInit=async(id,name)=>{if(viewer)return;viewer=id;viewerName=name;$("panel-work-button").hidden=false;updateMonth();try{const {data,error}=await supabaseClient.rpc("oht_work_can_review");reviewer=!error&&data===true;if(view==="work")void load();}catch{reviewer=false;}};
})();