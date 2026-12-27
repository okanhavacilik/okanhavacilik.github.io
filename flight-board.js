(()=>{"use strict";
if(!document.body.classList.contains("oht-app-board"))return;
const $=id=>document.getElementById(id);
window.ohtFlightChatSetup?.();
window.ohtFlightDiarySetup?.();
const chat=$("panel-chat"),work=$("panel-work");
const updateView=()=>{document.body.classList.toggle("flight-inbox-view",!chat.hidden);document.body.classList.toggle("flight-diary-view",!work.hidden);if(chat.hidden)document.body.classList.remove("flight-chat-thread-open")};
const observer=new MutationObserver(updateView);observer.observe(chat,{attributes:true,attributeFilter:["hidden"]});observer.observe(work,{attributes:true,attributeFilter:["hidden"]});updateView();
for(const [id,label] of [["chat-back","Ana panele dön"],["work-back","Ana panele dön"]]){const b=$(id);b.textContent="‹";b.classList.add("flight-page-back");b.setAttribute("aria-label",label);}
const title=work.querySelector(".panel-view-header");title.querySelector("p").textContent="Kayıtların, görevlerin ve katkıların";
$("work-add").textContent="+ Yeni kayıt";$("task-add").textContent="+ Yeni görev";
function editor(kind){
  if(typeof HTMLDialogElement==="undefined"||typeof HTMLDialogElement.prototype.showModal!=="function")return;
  const form=$(kind+"-form"),name=$(kind+"-title"),desc=$(kind+"-details"),cancel=$(kind+"-cancel"),heading=$(kind+"-form-title"),status=$(kind==="work"?"work-feedback":"task-feedback");
  const dialog=document.createElement("dialog");dialog.className="flight-editor-dialog work-view";dialog.setAttribute("aria-labelledby",heading.id);
  const originalParent=form.parentElement,anchor=document.createComment("FlightOHT editor position");form.before(anchor);
  const toolbar=document.createElement("div");toolbar.className="flight-editor-header";
  const close=document.createElement("button");close.type="button";close.className="flight-editor-close";close.textContent="‹";close.setAttribute("aria-label","Düzenleyiciyi kapat");close.addEventListener("click",()=>cancel.click());
  toolbar.append(close,heading);
  form.prepend(toolbar);
  const nameLabel=name.parentElement,detailsLabel=desc.parentElement;toolbar.after(nameLabel,detailsLabel);
  const msg=document.createElement("p");msg.className="flight-editor-feedback";msg.setAttribute("role","status");
  const actions=form.querySelector(".work-actions");actions.before(msg);dialog.append(form);document.body.append(dialog);
  let previousFocus=null;
  function sync(){
    if(form.hidden){if(dialog.open){dialog.close();previousFocus?.focus?.({preventScroll:true});}return;}
    if(!dialog.open){
      previousFocus=document.activeElement;
      try{dialog.showModal();name.focus({preventScroll:true});}
      catch{anchor.after(form);dialog.remove();return;}
    }
    msg.textContent=status.textContent;
  }
  new MutationObserver(sync).observe(form,{attributes:true,attributeFilter:["hidden"]});
  new MutationObserver(()=>{if(dialog.open)msg.textContent=status.textContent}).observe(status,{childList:true,characterData:true,subtree:true});
  dialog.addEventListener("cancel",e=>{e.preventDefault();cancel.click();});
  dialog.addEventListener("close",()=>{if(!form.hidden)cancel.click()});
  sync();
}
editor("work");editor("task");
const filter=$("work-filter"),summary=$("work-done-panel").querySelector(".flight-work-filters summary");
function describeFilter(){if(summary)summary.textContent=filter.options[filter.selectedIndex]?.textContent+" · Filtrele";}
filter.addEventListener("change",describeFilter);
new MutationObserver(describeFilter).observe($("work-list"),{childList:true});describeFilter();
// Restore a sensible current-month position when the diary is first opened.
let shownDiary=false;
window.addEventListener("oht-panel-view",e=>{if(e.detail.view==="work"&&!shownDiary){shownDiary=true;requestAnimationFrame(()=>{const rail=document.querySelector(".flight-day-rail"),today=rail?.querySelector(".today");if(rail&&today)rail.scrollLeft=Math.max(0,today.offsetLeft-rail.clientWidth/2+today.clientWidth/2)})}});
const dock=document.querySelector(".oht-app-bottom"),original=$("chat-menu-unread"),dockChat=dock?.querySelector("button:nth-child(2)");
if(dockChat&&original){const badge=document.createElement("span");badge.className="flight-dock-unread";badge.hidden=true;dockChat.append(badge);const sync=()=>{badge.hidden=original.hidden;badge.textContent=original.textContent;dockChat.setAttribute("aria-label",original.hidden?"Mesajlar":"Mesajlar, "+original.textContent+" okunmamış")};new MutationObserver(sync).observe(original,{attributes:true,attributeFilter:["hidden"],childList:true,characterData:true,subtree:true});sync();}
})();