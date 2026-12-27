(() => {
"use strict";
const $=id=>document.getElementById(id),form=$("task-form"),list=$("task-list"),feedback=$("task-feedback");
const stages={required:"Yapmam Gerekenler",planned:"Yapacaklarım"},priorityNames={urgent:"Acil",high:"Yüksek",normal:"Normal",low:"Düşük"},priorityOrder={urgent:0,high:1,normal:2,low:3};
const types={organization:"Etkinlik / organizasyon",social:"Sosyal medya paylaşımı",design:"Tasarım / içerik üretimi",sponsorship:"Sponsorluk / iş birliği",technical:"Teknik gezi / proje",meeting:"Toplantı / ekip koordinasyonu",other:"Diğer katkı"};
const outcomes={completed:"Gerçekleşti / tamamlandı",positive:"Olumlu dönüş",negative:"Olumsuz dönüş / red",waiting:"Yanıt bekleniyor",no_result:"Sonuçsuz kaldı"};
const today=()=>{const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).reduce((a,b)=>(a[b.type]=b.value,a),{});return p.year+"-"+p.month+"-"+p.day;};
const fmt=d=>d?new Intl.DateTimeFormat("tr-TR",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"}).format(new Date(d+"T12:00:00Z")):"Tarih belirlenmedi";
const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;};
const btn=(label,fn,primary=false)=>{const b=text("button",label,"chat-button"+(primary?" primary":""));b.type="button";b.addEventListener("click",fn);return b;};
let viewer=null,viewerName="",view="home",tab="done",tasks=[],assignable=[],editing=null,linkedReport=null,busy=false,request=0;
function say(s){feedback.textContent=s;}
function syncFields(){const sponsor=$("task-category").value==="sponsorship";$("task-target").required=sponsor;$("task-channel").required=sponsor;}
function syncAssignee(selected=null,locked=false,fallback=null){
 const el=$("task-assignee");el.replaceChildren();
 for(const p of assignable){const option=document.createElement("option");option.value=p.user_id;option.textContent=p.user_id===viewer?p.display_name+" (Ben)":p.display_name;el.append(option);}
 if(selected&&!assignable.some(p=>p.user_id===selected)&&fallback){const o=document.createElement("option");o.value=selected;o.textContent=fallback;el.append(o);}
 el.value=selected||viewer;el.disabled=locked;
}
function setTab(next){
 if(busy)return;
 tab=next;$("work-done-panel").hidden=next!=="done";$("work-task-panel").hidden=next==="done";
 for(const b of document.querySelectorAll("[data-work-tab]"))b.setAttribute("aria-pressed",String(b.dataset.workTab===next));
 if(next!=="done"){
 $("task-heading").textContent=stages[next];
 $("task-caption").textContent=next==="required"?"Öncelikli işler, yaklaşan tarihler ve sana atanan görevler.":"Sonraki döneme planlanan, henüz öncelik kazanmamış işler.";
 render();
 }else renderClosed();
}
function renderClosed(){
 const closed=tasks.filter(t=>t.status!=="open"&&(t.assignee_id===viewer||t.creator_id===viewer));
 $("work-closed-section").hidden=!closed.length;const target=$("work-closed-tasks");target.replaceChildren();
 for(const t of closed.slice(0,40)){const entry=document.createElement("article");entry.className="work-record";entry.append(text("strong",t.title),text("p",(t.status==="completed"?"Tamamlandı · çalışma kaydı oluşturuldu":"İptal edildi · puan yok")+" · "+t.assignee_name,"work-record-meta"));if(t.closure_note)entry.append(text("p",t.closure_note,"work-details"));target.append(entry);}
}
function render(){
 if(tab==="done"){renderClosed();return;}
 const scope=$("task-scope").value,term=$("task-search").value.toLocaleLowerCase("tr-TR").trim();
 const filtered=tasks.filter(t=>t.status==="open"&&t.stage===tab&&(scope==="all"||scope==="mine"&&t.assignee_id===viewer||scope==="assigned"&&t.creator_id===viewer)&&(!term||[t.title,t.details,t.target_name||"",t.assignee_name,t.creator_name].some(v=>String(v).toLocaleLowerCase("tr-TR").includes(term))));
 filtered.sort((a,b)=>{const overdue=t=>t.due_date&&t.due_date<today()?0:1;return overdue(a)-overdue(b)||(priorityOrder[a.priority]-priorityOrder[b.priority])||(a.due_date||"9999-12-31").localeCompare(b.due_date||"9999-12-31")||a.title.localeCompare(b.title,"tr");});
 list.replaceChildren();$("task-empty").hidden=filtered.length>0;
 for(const t of filtered){
   const card=document.createElement("article");card.className="work-record";if(document.body.classList.contains("oht-app-board")){card.classList.add("flight-task-page");card.dataset.priority=t.priority;}
   const header=document.createElement("div");header.className="work-record-header";const title=document.createElement("div");title.append(text("h4",t.title),text("p",types[t.category]+" · "+(t.due_date?fmt(t.due_date):"Tarihsiz"),"work-record-meta"));
   const overdue=t.due_date&&t.due_date<today();header.append(title,text("span",overdue?"Süresi geçti · "+priorityNames[t.priority]:priorityNames[t.priority],"task-priority "+(overdue?"overdue":t.priority)));card.append(header);
   card.append(text("p","Sorumlu: "+t.assignee_name+" · Atayan: "+t.creator_name,"work-record-meta"));if(t.target_name)card.append(text("p","Firma / konuk: "+t.target_name+(t.contact_name?" · "+t.contact_name:""),"work-outcome"));
   if(t.details)card.append(text("p",t.details,"work-details"));
   const canEdit=t.assignee_id===viewer||t.creator_id===viewer,actions=document.createElement("div");actions.className="work-actions";
   if(canEdit){actions.append(btn("Düzenle",()=>openForm(t)),btn(t.stage==="planned"?"Yapılacaklara öncelik ver":"İleriye planla",()=>moveStage(t)));
      if(t.assignee_id===viewer)actions.append(btn("Yaptıklarım'a taşı",()=>finishPanel(t,card,"complete"),true));
      actions.append(btn("İptal et",()=>finishPanel(t,card,"cancel")));}
   if(actions.children.length)card.append(actions);
   list.append(card);
 }
}
function finishPanel(t,card,action){
 if(busy)return;const old=card.querySelector(".task-completion");if(old){old.remove();return;}
 const f=document.createElement("form");f.className="work-reject task-completion";
 const noteLabel=text("label",action==="complete"?"Ne yaptın? Sonucu ve katkını yaz":"İptal gerekçesi"),note=document.createElement("textarea");note.required=true;note.rows=3;note.maxLength=action==="complete"?4000:500;noteLabel.append(note);
 let date=null,outcome=null;
 if(action==="complete"){const d=text("label","Çalışma tarihi");date=document.createElement("input");date.type="date";date.required=true;date.value=today();date.min="2020-01-01";date.max=today();d.append(date);const o=text("label","Girişimin sonucu");outcome=document.createElement("select");for(const [k,v] of Object.entries(outcomes)){const option=document.createElement("option");option.value=k;option.textContent=v;outcome.append(option);}o.append(outcome);f.append(d,o);}
 const submit=text("button",action==="complete"?"Çalışmayı kaydet ve kapat":"İptali kaydet","chat-button primary");submit.type="submit";
 f.append(noteLabel,submit,btn("Vazgeç",()=>f.remove()));
 f.addEventListener("submit",async e=>{e.preventDefault();if(busy||!note.value.trim())return;busy=true;submit.disabled=true;
 try{const {error}=await supabaseClient.rpc("oht_work_close_task",{p_id:t.id,p_action:action,p_date:date?.value||null,p_outcome:outcome?.value||null,p_note:note.value.trim()});if(error)throw error;await loadTasks();window.dispatchEvent(new CustomEvent("oht-work-report-changed"));say(action==="complete"?"Görev kapatıldı; çalışma incelemeye gönderildi.":"Görev iptal edildi.");}catch(e){say(e?.code==="23505"?"Aynı tarih, başlık ve firma için zaten çalışma kaydı var.":"Görev kapatılamadı. Yetkini ve çalışma bilgilerini kontrol et.");}finally{busy=false;submit.disabled=false;}});
 card.append(f);note.focus();
}
async function loadAssignable(){
 if(!viewer)return;try{const {data,error}=await supabaseClient.rpc("oht_work_assignable_members");if(error)throw error;assignable=data||[];if(!form.hidden&&!editing)syncAssignee($("task-assignee").value||viewer);}catch{assignable=[{user_id:viewer,display_name:viewerName}];}
}
async function loadTasks(){
 if(!viewer)return;const token=++request;
 try{const all=[];for(let offset=0;;offset+=300){const {data,error}=await supabaseClient.from("oht_work_tasks").select("id,creator_id,creator_name,assignee_id,assignee_name,stage,priority,category,title,details,due_date,target_name,contact_name,contact_channel,status,linked_report_id,completed_report_id,closed_at,closure_note,created_at").order("created_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+299);if(error)throw error;if(token!==request)return;all.push(...(data||[]));if(!data||data.length<300)break;}
 tasks=all;window.dispatchEvent(new CustomEvent("oht-work-tasks-loaded",{detail:{rows:tasks}}));if(view==="work"){render();renderClosed();}
 }catch{if(view==="work")say("Görevler yüklenemedi. Paneli yeniden açmayı dene.");}
}
function openForm(t=null,prefill=null){
 if(busy)return;if(!form.hidden&&!window.confirm("Açık görev taslağını bırakmak istiyor musun?"))return;
 editing=t?.id||null;linkedReport=prefill?.report?.id||null;
 if(!assignable.length)assignable=[{user_id:viewer,display_name:viewerName}];
 syncAssignee(t?.assignee_id||viewer,!!t,t?.assignee_name);form.hidden=false;
 $("task-form-title").textContent=t?"Görevi düzenle":"Görev oluştur / ata";
 $("task-stage").value=t?.stage||tab==="planned"&&"planned"||"required";$("task-priority").value=t?.priority||"normal";$("task-date").value=t?.due_date||"";$("task-date").min="2020-01-01";
 const report=prefill?.report;
 $("task-category").value=t?.category||report?.category||"organization";$("task-title").value=t?.title||(report?("Takip: "+(report.target_name||report.title)).slice(0,150):"");
 $("task-details").value=t?.details||(report?"Önceki girişim: "+report.title+(prefill.latest?"\nSon geri dönüş: "+prefill.latest.details:""):"");
 $("task-target").value=t?.target_name||report?.target_name||"";$("task-contact").value=t?.contact_name||report?.contact_name||"";$("task-channel").value=t?.contact_channel||report?.contact_channel||"";
 syncFields();say("");$("task-title").focus();
}
function closeForm(){form.hidden=true;form.reset();editing=null;linkedReport=null;}
$("task-category").addEventListener("change",syncFields);
$("task-add").addEventListener("click",()=>openForm());$("task-cancel").addEventListener("click",()=>{if(!busy)closeForm();});
$("task-scope").addEventListener("change",render);$("task-search").addEventListener("input",render);
for(const b of document.querySelectorAll("[data-work-tab]"))b.addEventListener("click",()=>setTab(b.dataset.workTab));
form.addEventListener("submit",async e=>{
 e.preventDefault();if(!viewer||busy)return;
 const category=$("task-category").value,title=$("task-title").value.trim(),target_name=$("task-target").value.trim()||null,contact_channel=$("task-channel").value||null;
 if(!title||!types[category]||category==="sponsorship"&&(!target_name||!contact_channel)){say("Görev başlığını ve sponsorluk ise firma ile iletişim kanalını belirt.");return;}
 const fields={stage:$("task-stage").value,priority:$("task-priority").value,category,title,details:$("task-details").value.trim(),due_date:$("task-date").value||null,target_name,contact_name:$("task-contact").value.trim()||null,contact_channel};
 const assignee=assignable.find(p=>p.user_id===$("task-assignee").value);
 if(!editing&&!assignee){say("Yetkili olduğun bir sorumlu seç.");return;}
 busy=true;$("task-save").disabled=true;
 try{const table=supabaseClient.from("oht_work_tasks");const r=editing?await table.update(fields).eq("id",editing).eq("status","open").select("id").single():await table.insert({...fields,creator_name:viewerName,assignee_id:assignee.user_id,assignee_name:assignee.display_name,linked_report_id:linkedReport}).select("id").single();if(r.error)throw r.error;closeForm();busy=false;setTab(fields.stage);$("task-scope").value=assignee?.user_id&&assignee.user_id!==viewer?"assigned":"all";await loadTasks();say("Görev kaydedildi."+(fields.due_date?" Takvime işlendi.":""));}
 catch{say("Görev kaydedilemedi. Atama yetkini ve alanları kontrol et.");}finally{busy=false;$("task-save").disabled=false;}
});
async function moveStage(t){if(busy)return;busy=true;const stage=t.stage==="planned"?"required":"planned";try{const {error}=await supabaseClient.from("oht_work_tasks").update({stage}).eq("id",t.id).eq("status","open").select("id").single();if(error)throw error;await loadTasks();say("Görev "+stages[stage]+" bölümüne taşındı.");}catch{say("Görev taşınamadı.");}finally{busy=false;}}
window.addEventListener("oht-work-followup",e=>{if(!viewer||busy)return;setTab("required");openForm(null,e.detail);});
window.addEventListener("oht-panel-view",e=>{view=e.detail.view;if(view==="work"&&viewer){void loadAssignable();void loadTasks();}if(view==="home"&&viewer)void loadTasks();});
window.addEventListener("oht-corp-task-created",()=>{if(viewer)void loadTasks();});
window.ohtTaskInit=(id,name)=>{if(viewer)return;viewer=id;viewerName=name;void loadAssignable();void loadTasks();};
})();