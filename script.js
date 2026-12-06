const form = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("formMessage");
const togglePassword = document.getElementById("togglePassword");
const forgotLink = document.getElementById("forgotLink");

togglePassword.addEventListener("click", () => {
  const isPassword = passwordInput.type === "password";
  passwordInput.type = isPassword ? "text" : "password";
  togglePassword.textContent = isPassword ? "隠す" : "表示する";
  togglePassword.setAttribute("aria-pressed", String(isPassword));
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  message.textContent = "";

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    message.textContent = "メールアドレスとパスワードを入力してください。";
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    message.textContent = "メールアドレスの形式を確認してください。";
    emailInput.focus();
    return;
  }

  // 現段階は画面デザインの試作です。認証処理はまだ接続していません。
  message.textContent = "ログイン機能は現在準備中です。次の開発段階で認証を接続します。";
});

forgotLink.addEventListener("click", (event) => {
  event.preventDefault();
  message.textContent = "パスワード再設定機能は、認証機能とあわせて実装します。";
});
