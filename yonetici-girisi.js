const loginForm = document.querySelector("#login-form, form");

const emailInput = document.querySelector(
  "#email, input[type='email']"
);

const passwordInput = document.querySelector(
  "#password, input[type='password']"
);

const passwordToggle = document.getElementById("passwordToggle");

if (passwordToggle && passwordInput && passwordToggle.dataset.toggleBound !== "true") {
  passwordToggle.dataset.toggleBound = "true";
  passwordToggle.addEventListener("click", () => {
    const showPassword = passwordInput.type === "password";
    passwordInput.type = showPassword ? "text" : "password";

    passwordToggle.setAttribute(
      "aria-label",
      showPassword ? "Şifreyi gizle" : "Şifreyi göster"
    );

    const icon = passwordToggle.querySelector("i");
    if (icon) {
      icon.classList.toggle("fa-eye", !showPassword);
      icon.classList.toggle("fa-eye-slash", showPassword);
    }
  });
}

const submitButton = loginForm.querySelector(
  "button[type='submit']"
);

let loginMessage = document.getElementById("login-message");

if (!loginMessage) {
  loginMessage = document.createElement("p");
  loginMessage.id = "login-message";
  loginForm.appendChild(loginMessage);
}

function showLoginMessage(message, color) {
  loginMessage.textContent = message;
  loginMessage.style.color = color;
}

function setLoginLoading(isLoading) {
  if (!submitButton) {
    return;
  }

  submitButton.disabled = isLoading;

  submitButton.textContent = isLoading
    ? "Giriş kontrol ediliyor..."
    : "Giriş Yap";
}

let checkingSession=false;
const sessionRetryMessage="Bağlantı kurulamadı. Oturumun kapatılmadı; sayfayı yenileyip tekrar dene.";
async function enterBoard(user,recordLogin=false){
  const {data:adminData,error:adminError}=await supabaseClient
    .from("admin_users").select("user_id, email, display_name, role, active")
    .eq("user_id",user.id).maybeSingle();
  if(adminError)throw adminError;
  if(adminData?.active===false){
    const {data:setup,error:setupError}=await supabaseClient.functions.invoke("oht-board-onboarding",{body:{action:"status"}});
    if(setupError)throw setupError;
    if(setup?.pending===true){
      window.location.replace("ilk-giris.html?v=20261224-03");
      return;
    }
  }
  if(!adminData||adminData.active!==true){
    await window.ohtSession.signOut(supabaseClient,"board");
    showLoginMessage("Bu hesap yönetim paneline giriş için yetkili değildir.","#ff8d8d");
    return;
  }
  window.ohtSession.remember("board");
  if(recordLogin){
    try{
      const {error:logError}=await supabaseClient.from("admin_activity_logs").insert([{
        actor_id:user.id,action:"login_success",target_type:"management_panel",target_id:null,
        details:{email:user.email,display_name:adminData.display_name,role:adminData.role}
      }]);
      if(logError)console.error("Giriş hareketi kaydedilemedi:",logError);
    }catch(error){console.error("Giriş hareketi kaydedilemedi:",error)}
  }
  showLoginMessage(`Hoş geldiniz ${adminData.display_name}. Panel açılıyor...`,"#72f4a1");
  window.location.replace("yonetim-paneli.html?v=20261229-07");
}
loginForm.addEventListener("submit",async event=>{
  event.preventDefault();
  if(checkingSession)return;
  const email=emailInput.value.trim().toLowerCase(),password=passwordInput.value;
  if(!email||!password){showLoginMessage("Lütfen e-posta adresinizi ve şifrenizi girin.","#ff8d8d");return}
  checkingSession=true;setLoginLoading(true);showLoginMessage("Giriş kontrol ediliyor...","#72d2f4");
  try{
    const {data:loginData,error:loginError}=await supabaseClient.auth.signInWithPassword({email,password});
    if(loginError||!loginData?.user){
      showLoginMessage(loginError?.code==="invalid_credentials"?"E-posta adresi veya şifre hatalı.":"Giriş tamamlanamadı. Bağlantını ve bilgilerini kontrol edip yeniden dene.","#ff8d8d");
      return;
    }
    await enterBoard(loginData.user,true);
  }catch(error){showLoginMessage(sessionRetryMessage,"#ff8d8d")}
  finally{checkingSession=false;setLoginLoading(false)}
});
(async()=>{
  if(!window.ohtSession.hasStored("board"))return;
  checkingSession=true;setLoginLoading(true);showLoginMessage("Oturum kontrol ediliyor...","#72d2f4");
  try{
    const restored=await window.ohtSession.restore(supabaseClient,"board");
    if(restored.status==="ok")await enterBoard(restored.user);
    else if(restored.status==="retry")throw restored.error;
    else showLoginMessage("","#72d2f4");
  }catch(error){showLoginMessage(sessionRetryMessage,"#ff8d8d")}
  finally{checkingSession=false;setLoginLoading(false)}
})();
