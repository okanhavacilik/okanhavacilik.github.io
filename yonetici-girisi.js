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

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (!email || !password) {
    showLoginMessage(
      "Lütfen e-posta adresinizi ve şifrenizi girin.",
      "#ff8d8d"
    );

    return;
  }

  setLoginLoading(true);

  showLoginMessage(
    "Giriş kontrol ediliyor...",
    "#72d2f4"
  );

  const { data: loginData, error: loginError } =
    await supabaseClient.auth.signInWithPassword({
      email: email,
      password: password
    });

  if (loginError || !loginData.user) {
    console.error("Supabase giriş hatası:", loginError);

    showLoginMessage(
      "E-posta adresi veya şifre hatalı.",
      "#ff8d8d"
    );

    setLoginLoading(false);
    return;
  }

  const user = loginData.user;

  const { data: adminData, error: adminError } =
    await supabaseClient
      .from("admin_users")
      .select(
        "user_id, email, display_name, role, active"
      )
      .eq("user_id", user.id)
      .maybeSingle();

  if (!adminError && adminData && adminData.active === false) {
    const {data:setup,error:setupError}=await supabaseClient.functions.invoke("oht-board-onboarding",{body:{action:"status"}});
    if (!setupError && setup?.pending === true) {
      window.location.href = "ilk-giris.html?v=20261224-03";
      return;
    }
  }

  if (
    adminError ||
    !adminData ||
    adminData.active !== true
  ) {
    console.error(
      "Yönetici yetkisi kontrol edilemedi:",
      adminError
    );

    await supabaseClient.auth.signOut();

    showLoginMessage(
      "Bu hesap yönetim paneline giriş için yetkili değildir.",
      "#ff8d8d"
    );

    setLoginLoading(false);
    return;
  }

  const { error: logError } = await supabaseClient
    .from("admin_activity_logs")
    .insert([
      {
        actor_id: user.id,
        action: "login_success",
        target_type: "management_panel",
        target_id: null,
        details: {
          email: user.email,
          display_name: adminData.display_name,
          role: adminData.role
        }
      }
    ]);

  if (logError) {
    console.error(
      "Giriş hareketi kaydedilemedi:",
      logError
    );
  }

  showLoginMessage(
    `Hoş geldiniz ${adminData.display_name}. Panel açılıyor...`,
    "#72f4a1"
  );

  window.location.href = "yonetim-paneli.html?v=20261224-03";
});