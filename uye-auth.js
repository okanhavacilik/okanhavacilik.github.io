const SUPABASE_URL = "https://awapebbdectaxxfwumyp.supabase.co";

const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF3YXBlYmJkZWN0YXh4Znd1bXlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MzE2MTMsImV4cCI6MjEwNjEwNzYxM30.66jOjYDHlE7wsZrLIfMaGow-kMxXpGsh4droDhP5IpE";

// Member sessions are isolated from the existing board session.
const memberClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:"oht-member-auth-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const MEMBER_ENTRY="uye-girisi.html",MEMBER_PANEL="uye-paneli.html";
const $=id=>document.getElementById(id);
function setStatus(id,message,error=false){const el=$(id);el.textContent=message||"";el.classList.toggle("error",error)}
function authError(e){const m=(e?.message||"").toLowerCase();if(m.includes("not confirmed"))return "E-posta adresini doğrula, ardından giriş yap.";if(m.includes("invalid login")||m.includes("invalid credentials"))return "E-posta adresi veya şifre hatalı.";if(m.includes("rate limit")||m.includes("over_email_send_rate_limit"))return "E-posta gönderim sınırına ulaşıldı. Biraz sonra tekrar dene.";if(m.includes("signups not allowed"))return "Yeni hesap oluşturma şu an kapalı. Yönetimle iletişime geç.";return "İşlem tamamlanamadı. Bilgilerini kontrol edip tekrar dene."}
async function isBoard(user){const {data,error}=await memberClient.from("admin_users").select("user_id,active").eq("user_id",user.id).maybeSingle();if(error)throw error;return !!data}
function bindEyes(){document.querySelectorAll("[data-eye]").forEach(b=>b.addEventListener("click",()=>{const input=$(b.dataset.eye);const shown=input.type==="password";input.type=shown?"text":"password";b.textContent=shown?"Gizle":"Göster";b.setAttribute("aria-pressed",String(shown))}))}
const redirectURL=()=>new URL(MEMBER_ENTRY,location.origin+"/").href;
