const applicationList =
  document.getElementById("application-list");

const logoutButton =
  document.getElementById("logout-button");

const changePasswordButton =
  document.getElementById("change-password-button");

const auditButton =
  document.getElementById("audit-button");

const auditSection =
  document.getElementById("audit-section");

const auditCloseButton =
  document.getElementById("audit-close-button");

const auditList =
  document.getElementById("audit-list");

const adminName =
  document.getElementById("admin-name");

const adminRole =
  document.getElementById("admin-role");

const resultsTitle =
  document.getElementById("results-title");

const typeFilterButtons =
  document.querySelectorAll(".type-filter");

const statusFilterButtons =
  document.querySelectorAll(".status-filter");

const totalCount =
  document.getElementById("total-count");

const pendingCount =
  document.getElementById("pending-count");

const reviewCount =
  document.getElementById("review-count");

const approvedCount =
  document.getElementById("approved-count");

const rejectedCount =
  document.getElementById("rejected-count");

let applications = [];
let currentUser = null;
let currentAdmin = null;
let canReviewApplications = false;

let activeTypeFilter = "tumu";
let activeStatusFilter = "tumu";

function safeText(value) {
  const element = document.createElement("div");
  element.textContent = value ?? "-";
  return element.innerHTML;
}

function normalizeApplicationType(type) {
  if (type === "yayim") {
    return "yayin";
  }

  return type || "";
}

function normalizeStatus(status) {
  return status || "beklemede";
}

function getApplicationType(type) {
  const normalizedType =
    normalizeApplicationType(type);

  const types = {
    topluluk: "Topluluk Üyeliği",
    yonetim: "Yönetim Kurulu",
    yayin: "Yayım Ekibi"
  };

  return types[normalizedType] || "Başvuru";
}

function getStatusText(status) {
  const normalizedStatus =
    normalizeStatus(status);

  const statuses = {
    beklemede: "Beklemede",
    inceleniyor: "İnceleniyor",
    onaylandi: "Onaylandı",
    reddedildi: "Reddedildi"
  };

  return (
    statuses[normalizedStatus] ||
    "Beklemede"
  );
}

function getRoleText(role) {
  const roles = {
    owner: "Sistem Sahibi",
    reviewer: "Başvuru Değerlendiricisi"
  };

  return roles[role] || "Yönetici";
}

function formatDate(dateValue) {
  if (!dateValue) {
    return "-";
  }

  return new Date(dateValue).toLocaleString(
    "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short"
    }
  );
}

function createAnswersHTML(answers) {
  if (
    !answers ||
    typeof answers !== "object" ||
    Array.isArray(answers)
  ) {
    return `
      <p>
        Bu başvuru için ek cevap bulunmuyor.
      </p>
    `;
  }

  const answerEntries = Object.entries(answers);

  if (answerEntries.length === 0) {
    return `
      <p>
        Bu başvuru için ek cevap bulunmuyor.
      </p>
    `;
  }

  return answerEntries
    .map(([question, answer]) => {
      return `
        <div class="answer-item">
          <strong>${safeText(question)}</strong>
          <p>${safeText(answer)}</p>
        </div>
      `;
    })
    .join("");
}

function updateCounters() {
  totalCount.textContent =
    applications.length;

  pendingCount.textContent =
    applications.filter(application => {
      return (
        normalizeStatus(application.status) ===
        "beklemede"
      );
    }).length;

  reviewCount.textContent =
    applications.filter(application => {
      return (
        normalizeStatus(application.status) ===
        "inceleniyor"
      );
    }).length;

  approvedCount.textContent =
    applications.filter(application => {
      return (
        normalizeStatus(application.status) ===
        "onaylandi"
      );
    }).length;

  rejectedCount.textContent =
    applications.filter(application => {
      return (
        normalizeStatus(application.status) ===
        "reddedildi"
      );
    }).length;
}

function getFilteredApplications() {
  return applications.filter(application => {
    const applicationType =
      normalizeApplicationType(
        application.application_type
      );

    const applicationStatus =
      normalizeStatus(application.status);

    const typeMatches =
      activeTypeFilter === "tumu" ||
      applicationType === activeTypeFilter;

    const statusMatches =
      activeStatusFilter === "tumu" ||
      applicationStatus === activeStatusFilter;

    return typeMatches && statusMatches;
  });
}

function updateResultsTitle(resultCount) {
  const typeText =
    activeTypeFilter === "tumu"
      ? "Tüm Başvurular"
      : getApplicationType(activeTypeFilter);

  const statusText =
    activeStatusFilter === "tumu"
      ? ""
      : ` – ${getStatusText(activeStatusFilter)}`;

  resultsTitle.textContent =
    `${typeText}${statusText} (${resultCount})`;
}

function displayApplications() {
  const filteredApplications =
    getFilteredApplications();

  updateResultsTitle(
    filteredApplications.length
  );

  if (filteredApplications.length === 0) {
    applicationList.innerHTML = `
      <p class="empty-message">
        Bu filtrelere uygun bir başvuru bulunmuyor.
      </p>
    `;

    return;
  }

  applicationList.innerHTML =
    filteredApplications
      .map(application => {
        const status =
          normalizeStatus(application.status);

        return `
          <article class="application-card">

            <div class="application-top">

              <div>
                <h2>
                  ${safeText(application.full_name)}
                </h2>

                <p class="application-type">
                  ${safeText(
                    getApplicationType(
                      application.application_type
                    )
                  )}
                </p>
              </div>

              <span
                class="status status-${safeText(status)}">
                ${safeText(getStatusText(status))}
              </span>

            </div>

            <div class="applicant-info">

              <div class="info-item">
                <small>E-posta</small>
                ${safeText(application.email)}
              </div>

              <div class="info-item">
                <small>Telefon</small>
                ${safeText(application.phone)}
              </div>

              <div class="info-item">
                <small>Öğrenci numarası</small>
                ${safeText(
                  application.student_number
                )}
              </div>

              <div class="info-item">
                <small>Bölüm</small>
                ${safeText(application.department)}
              </div>

              <div class="info-item">
                <small>Sınıf</small>
                ${safeText(application.class_level)}
              </div>

              <div class="info-item">
                <small>Başvuru tarihi</small>
                ${safeText(
                  formatDate(application.created_at)
                )}
              </div>

            </div>

            <div class="answers">
              <h3>Başvuru Cevapları</h3>

              ${createAnswersHTML(
                application.answers
              )}
            </div>

            <div class="card-actions">

              <button
                type="button"
                class="status-button pending-button"
                data-id="${safeText(application.id)}"
                data-new-status="beklemede">
                Beklemeye Al
              </button>

              <button
                type="button"
                class="status-button review-button"
                data-id="${safeText(application.id)}"
                data-new-status="inceleniyor">
                İnceleniyor
              </button>

              <button
                type="button"
                class="status-button approve-button"
                data-id="${safeText(application.id)}"
                data-new-status="onaylandi">
                Onayla
              </button>

              <button
                type="button"
                class="status-button reject-button"
                data-id="${safeText(application.id)}"
                data-new-status="reddedildi">
                Reddet
              </button>

            </div>

          </article>
        `;
      })
      .join("");
}

async function createActivityLog(
  action,
  targetType = null,
  targetId = null,
  details = {}
) {
  if (!currentUser || !currentAdmin) {
    return;
  }

  const completeDetails = {
    ...details,
    administrator_name:
      currentAdmin.display_name,
    administrator_email:
      currentAdmin.email,
    administrator_role:
      currentAdmin.role
  };

  const { error } = await supabaseClient
    .from("admin_activity_logs")
    .insert([
      {
        actor_id: currentUser.id,
        action: action,
        target_type: targetType,
        target_id:
          targetId === null
            ? null
            : String(targetId),
        details: completeDetails
      }
    ]);

  if (error) {
    console.error(
      "Hareket kaydı oluşturulamadı:",
      error
    );
  }
}

async function loadApplications() {
  if (!canReviewApplications) return;
  applicationList.innerHTML = `
    <p class="empty-message">
      Başvurular yükleniyor...
    </p>
  `;

  const { data, error } = await supabaseClient
    .from("applications")
    .select("*")
    .order(
      "created_at",
      { ascending: false }
    );

  if (error) {
    console.error(
      "Başvurular alınamadı:",
      error
    );

    applicationList.innerHTML = `
      <p class="empty-message">
        Başvurular yüklenemedi:
        ${safeText(error.message)}
      </p>
    `;

    return;
  }

  applications = data || [];

  updateCounters();
  displayApplications();
}

async function updateApplicationStatus(
  applicationId,
  newStatus,
  clickedButton
) {
  if (!canReviewApplications) return;
  const selectedApplication =
    applications.find(application => {
      return (
        String(application.id) ===
        String(applicationId)
      );
    });

  if (!selectedApplication) {
    alert("Başvuru bulunamadı.");
    return;
  }

  const oldStatus =
    normalizeStatus(
      selectedApplication.status
    );

  if (oldStatus === newStatus) {
    alert(
      "Bu başvuru zaten seçtiğiniz durumda."
    );

    return;
  }

  const actionButtons =
    document.querySelectorAll(
      `[data-id="${CSS.escape(
        String(applicationId)
      )}"]`
    );

  actionButtons.forEach(button => {
    button.disabled = true;
  });

  if (clickedButton) {
    clickedButton.textContent =
      "Güncelleniyor...";
  }

  const { error } = await supabaseClient
    .from("applications")
    .update({
      status: newStatus
    })
    .eq("id", applicationId);

  if (error) {
    console.error(
      "Durum güncellenemedi:",
      error
    );

    alert(
      "Başvuru durumu güncellenemedi: " +
      error.message
    );

    displayApplications();
    return;
  }

  selectedApplication.status =
    newStatus;

  await createActivityLog(
    "application_status_changed",
    "application",
    applicationId,
    {
      applicant_name:
        selectedApplication.full_name,
      application_type:
        normalizeApplicationType(
          selectedApplication.application_type
        ),
      old_status: oldStatus,
      new_status: newStatus
    }
  );

  updateCounters();
  displayApplications();
}

function getActionText(action) {
  const actions = {
    login_success: "Yönetim paneline giriş yaptı",
    logout: "Yönetim panelinden çıkış yaptı",
    application_status_changed:
      "Başvuru durumunu değiştirdi",
    password_changed:
      "Yönetici şifresini değiştirdi"
  };

  return actions[action] || action;
}

function createAuditDetails(details) {
  if (
    !details ||
    typeof details !== "object"
  ) {
    return "";
  }

  const lines = [];

  if (details.administrator_name) {
    lines.push(
      `Yönetici: ${details.administrator_name}`
    );
  } else if (details.display_name) {
    lines.push(
      `Yönetici: ${details.display_name}`
    );
  }

  if (details.applicant_name) {
    lines.push(
      `Başvuru sahibi: ${details.applicant_name}`
    );
  }

  if (details.application_type) {
    lines.push(
      `Başvuru türü: ${
        getApplicationType(
          details.application_type
        )
      }`
    );
  }

  if (
    details.old_status &&
    details.new_status
  ) {
    lines.push(
      `Değişiklik: ${
        getStatusText(details.old_status)
      } → ${
        getStatusText(details.new_status)
      }`
    );
  }

  if (lines.length === 0) {
    return "";
  }

  return lines
    .map(line => safeText(line))
    .join("<br>");
}

async function loadAuditLogs() {
  if (
    !currentAdmin ||
    currentAdmin.role !== "owner"
  ) {
    return;
  }

  auditList.innerHTML = `
    <p class="empty-message">
      Yönetici hareketleri yükleniyor...
    </p>
  `;

  const { data, error } = await supabaseClient
    .from("admin_activity_logs")
    .select("*")
    .order(
      "created_at",
      { ascending: false }
    )
    .limit(200);

  if (error) {
    console.error(
      "Hareket kayıtları alınamadı:",
      error
    );

    auditList.innerHTML = `
      <p class="empty-message">
        Hareket kayıtları yüklenemedi:
        ${safeText(error.message)}
      </p>
    `;

    return;
  }

  const logs = data || [];

  if (logs.length === 0) {
    auditList.innerHTML = `
      <p class="empty-message">
        Henüz yönetici hareketi bulunmuyor.
      </p>
    `;

    return;
  }

  auditList.innerHTML = logs
    .map(log => {
      const detailsHTML =
        createAuditDetails(log.details);

      return `
        <article class="audit-item">

          <strong>
            ${safeText(
              getActionText(log.action)
            )}
          </strong>

          ${
            detailsHTML
              ? `<p>${detailsHTML}</p>`
              : ""
          }

          <time>
            ${safeText(
              formatDate(log.created_at)
            )}
          </time>

        </article>
      `;
    })
    .join("");
}

applicationList.addEventListener(
  "click",
  event => {
    const button =
      event.target.closest(
        "[data-new-status]"
      );

    if (!button) {
      return;
    }

    updateApplicationStatus(
      button.dataset.id,
      button.dataset.newStatus,
      button
    );
  }
);

typeFilterButtons.forEach(button => {
  button.addEventListener("click", () => {
    typeFilterButtons.forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    activeTypeFilter =
      button.dataset.type;

    displayApplications();
  });
});

statusFilterButtons.forEach(button => {
  button.addEventListener("click", () => {
    statusFilterButtons.forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    activeStatusFilter =
      button.dataset.status;

    displayApplications();
  });
});

changePasswordButton.addEventListener(
  "click",
  async () => {
    const newPassword = prompt(
      "Yeni şifrenizi girin. Şifre en az 8 karakter olmalıdır:"
    );

    if (newPassword === null) {
      return;
    }

    if (newPassword.length < 8) {
      alert(
        "Yeni şifre en az 8 karakter olmalıdır."
      );

      return;
    }

    const passwordConfirmation = prompt(
      "Yeni şifrenizi tekrar girin:"
    );

    if (passwordConfirmation === null) {
      return;
    }

    if (
      newPassword !== passwordConfirmation
    ) {
      alert(
        "Girdiğiniz şifreler birbiriyle aynı değil."
      );

      return;
    }

    changePasswordButton.disabled = true;
    changePasswordButton.textContent =
      "Şifre değiştiriliyor...";

    const { error } =
      await supabaseClient.auth.updateUser({
        password: newPassword
      });

    if (error) {
      console.error(
        "Şifre değiştirilemedi:",
        error
      );

      alert(
        "Şifre değiştirilemedi: " +
        error.message
      );

      changePasswordButton.disabled = false;
      changePasswordButton.textContent =
        "Şifremi Değiştir";

      return;
    }

    await createActivityLog(
      "password_changed",
      "admin_user",
      currentUser.id
    );

    alert(
      "Şifreniz başarıyla değiştirildi."
    );

    changePasswordButton.disabled = false;
    changePasswordButton.textContent =
      "Şifremi Değiştir";
  }
);

auditButton.addEventListener(
  "click",
  async () => {
    auditSection.classList.add("visible");

    await loadAuditLogs();

    auditSection.scrollIntoView({
      behavior: "smooth"
    });
  }
);

auditCloseButton.addEventListener(
  "click",
  () => {
    auditSection.classList.remove("visible");
  }
);

logoutButton.addEventListener(
  "click",
  async () => {
    logoutButton.disabled = true;
    logoutButton.textContent =
      "Çıkış yapılıyor...";

    try {
      try { await createActivityLog("logout", "management_panel"); } catch {}
      try { await window.ohtNotificationsLogout?.(); } catch {}
      await window.ohtSession.signOut(supabaseClient,"board");
      window.location.replace("yonetici-girisi.html");
    } catch {
      alert("Çıkış tamamlanamadı. Bağlantını kontrol edip tekrar dene.");
      logoutButton.disabled = false;
      logoutButton.textContent = "Güvenli Çıkış";
    }
  }
);

async function loadManagementCalendar() {
  try {
    const { data, error } = await supabaseClient
      .from("oht_calendar_events")
      .select("id,title,start_date,end_date,status,notes")
      .order("start_date", { ascending: true, nullsFirst: false });
    if (error) throw error;
    window.dispatchEvent(new CustomEvent("oht-calendar-loaded", { detail: { rows: data || [] } }));
  } catch (error) {
    console.error("Yönetim takvimi yüklenemedi:", error.message || error);
    window.dispatchEvent(new CustomEvent("oht-calendar-loaded", { detail: { error: true } }));
  }
}

async function loadManagementNotes() {
  try {
    const rows=[];
    const pageSize=500;
    for(let offset=0;;offset+=pageSize){
      const {data,error}=await supabaseClient.from("oht_calendar_notes")
        .select("id,author_id,author_name,note_date,title,body,visibility,category,status,created_at")
        .order("note_date",{ascending:true}).order("id",{ascending:true})
        .range(offset,offset+pageSize-1);
      if(error)throw error;
      rows.push(...(data||[]));
      if(!data||data.length<pageSize)break;
    }
    window.dispatchEvent(new CustomEvent("oht-notes-loaded",{detail:{rows,viewerId:currentUser.id}}));
    return true;
  } catch {
    window.dispatchEvent(new CustomEvent("oht-notes-loaded",{detail:{error:true}}));
    return false;
  }
}
function requireCalendarSession(){
  if(!currentUser||!currentAdmin||currentAdmin.active!==true)throw new Error("Calendar authorization required");
}
window.ohtCalendarNotes={
  async save(fields,id){
    requireCalendarSession();
    const payload={title:fields.title,body:fields.body,note_date:fields.note_date,category:fields.category,status:fields.status,visibility:fields.visibility};
    const table=supabaseClient.from("oht_calendar_notes");
    const result=id?await table.update(payload).eq("id",id).eq("author_id",currentUser.id).select("id").single():await table.insert({...payload,author_name:currentAdmin.display_name}).select("id").single();
    if(result.error)throw result.error;
    return await loadManagementNotes();
  },
  async remove(id){
    requireCalendarSession();
    const {error}=await supabaseClient.from("oht_calendar_notes").delete().eq("id",id).eq("author_id",currentUser.id).select("id").single();
    if(error)throw error;
    return await loadManagementNotes();
  }
};

async function renderManagementProfile(adminData) {
  const position = document.getElementById("profile-position");
  const avatar = document.getElementById("profile-photo");
  const initials = document.getElementById("profile-initials");
  const archiveButton = document.getElementById("panel-archive-button");
  let profile = null;
  try {
    const { data, error } = await supabaseClient.rpc("oht_get_panel_profile");
    if (error) throw error;
    profile = Array.isArray(data) && data.length === 1 ? data[0] : null;
  } catch (error) {
    console.error("Profil bilgileri alınamadı:", error);
  }
  const name = profile?.full_name || adminData.display_name || "Yönetici";
  adminName.textContent = name;
  position.textContent = profile?.position_title || "Yönetim Kurulu Üyesi";
  adminRole.textContent = profile?.profile_badge || "";
  adminRole.hidden = !profile?.profile_badge;
  canReviewApplications = profile?.can_review_applications === true;
  archiveButton.hidden = !canReviewApplications;
  const memberAdminButton = document.getElementById("member-admin-button");
  if (memberAdminButton) { memberAdminButton.hidden = !canReviewApplications; memberAdminButton.onclick = () => { location.href = "uye-icerik-yonetim.html?v=20261224-01"; }; }
  initials.textContent = name.trim().split(/\s+/).slice(0,2).map(part => part.charAt(0).toLocaleUpperCase("tr-TR")).join("") || "OHT";
  avatar.hidden = true;
  initials.hidden = false;
  avatar.removeAttribute("src");
  if (typeof profile?.photo_path === "string" && /^assets\/team\/[a-z0-9-]+\.webp$/.test(profile.photo_path)) {
    avatar.onload = () => { avatar.hidden = false; initials.hidden = true; };
    avatar.onerror = () => { avatar.hidden = true; initials.hidden = false; };
    avatar.src = profile.photo_path;
  }
}

function boardSessionError(){
  const status=document.getElementById("oht-board-session-status");
  status.hidden=false;
  status.textContent="Bağlantı kurulamadı. Oturumun kapatılmadı.";
  const retry=document.createElement("button");
  retry.type="button";retry.textContent="Tekrar dene";retry.className="panel-menu-item";
  retry.onclick=()=>location.reload();
  status.append(document.createElement("br"),retry);
}
async function protectManagementPanel() {
  const restored=await window.ohtSession.restore(supabaseClient,"board");
  if(restored.status==="missing"){location.replace("yonetici-girisi.html");return}
  if(restored.status==="retry"){boardSessionError();return}
  const user=restored.user;
  const {data:adminData,error:adminError}=await supabaseClient.from("admin_users")
    .select("user_id, email, display_name, role, active").eq("user_id",user.id).maybeSingle();
  if(adminError){boardSessionError();return}
  if(!adminData||adminData.active!==true){
    if(adminData?.active===false){
      // The login page verifies whether this is a pending onboarding account.
      location.replace("yonetici-girisi.html");return;
    }
    await window.ohtSession.signOut(supabaseClient,"board");
    location.replace("yonetici-girisi.html");return;
  }
  window.ohtSession.remember("board");
  document.getElementById("oht-board-session-status").hidden=true;
  document.getElementById("panel-overview").hidden=false;
  document.getElementById("panel-menu-toggle").disabled=false;
  currentUser = user;
  currentAdmin = adminData;
  const eventCheckinButton=document.getElementById("event-checkin-button");
  if(eventCheckinButton){eventCheckinButton.hidden=false;eventCheckinButton.onclick=()=>{location.href="yonetim-etkinlik-katilim.html";};}

  await renderManagementProfile(adminData);

  if (adminData.role === "owner") {
    auditButton.hidden = false;
  } else {
    auditButton.hidden = true;
    auditSection.classList.remove("visible");
  }

  if (typeof window.ohtChatInit === "function") window.ohtChatInit(currentUser.id);
  if (typeof window.ohtWorkInit === "function") window.ohtWorkInit(currentUser.id,currentAdmin.display_name);
  if (typeof window.ohtTaskInit === "function") window.ohtTaskInit(currentUser.id,currentAdmin.display_name);
  if (typeof window.ohtCorporateInit === "function") await window.ohtCorporateInit(currentUser.id);
  if (typeof window.ohtNotificationsInit === "function") void window.ohtNotificationsInit(supabaseClient,"board",currentUser.id);
  if (canReviewApplications && typeof window.ohtAccountSupportInit === "function") void window.ohtAccountSupportInit();
  await Promise.all([loadApplications(), loadManagementCalendar(), loadManagementNotes()]);
}

protectManagementPanel().catch(boardSessionError);