
/* =========================================================
   Shift+ 認証処理
   ファイル：js/auth.js

   現在は localStorage を利用したデモ認証です。
   本番公開時には Supabase Auth に置き換えます。
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.page;

    if (page === "login") {
        initializeLogin();
    }

    if (page === "signup") {
        initializeSignup();
    }
});


/* =========================================================
   ログイン画面
========================================================= */

function initializeLogin() {

    // すでにログインしている場合
    if (typeof getSession === "function" && getSession()) {
        location.href = "dashboard.html";
        return;
    }

    const loginForm = document.getElementById("loginForm");
    const staffSelect = document.getElementById("loginStaff");
    const errorArea = document.getElementById("loginError");

    if (!loginForm || !staffSelect) return;

    // スタッフ一覧を取得
    const staffs = getActiveStaffs();

    // スタッフ選択肢を作成
    staffSelect.innerHTML = `
        <option value="">スタッフを選択してください</option>
        ${staffs.map(staff => `
            <option value="${escapeHTML(staff.id)}">
                ${escapeHTML(staff.name)}
                ${staff.role === "admin" ? "（管理者）" : ""}
            </option>
        `).join("")}
    `;

    // ログイン処理
    loginForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const staffId = staffSelect.value;

        if (!staffId) {
            showAuthError(errorArea, "スタッフを選択してください。");
            return;
        }

        const staff = getStaffById(staffId);

        if (!staff || staff.active === false) {
            showAuthError(errorArea, "スタッフ情報を確認できません。");
            return;
        }

        // セッションを保存
        setSession(staffId);

        // 管理画面へ移動
        location.href = "dashboard.html";
    });
}


/* =========================================================
   新規登録画面
========================================================= */

function initializeSignup() {

    // すでにログインしている場合
    if (typeof getSession === "function" && getSession()) {
        location.href = "dashboard.html";
        return;
    }

    const signupForm = document.getElementById("signupForm");

    const organizationInput =
        document.getElementById("organizationName");

    const nameInput =
        document.getElementById("signupName");

    const emailInput =
        document.getElementById("signupEmail");

    const passwordInput =
        document.getElementById("signupPassword");

    const passwordConfirmInput =
        document.getElementById("signupPasswordConfirm");

    const errorArea =
        document.getElementById("signupError");

    if (!signupForm) return;

    signupForm.addEventListener("submit", (event) => {

        event.preventDefault();

        const organizationName = organizationInput.value.trim();
        const name = nameInput.value.trim();
        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const passwordConfirm = passwordConfirmInput.value;

        // 入力チェック
        if (!organizationName) {
            showAuthError(errorArea, "事業所名を入力してください。");
            return;
        }

        if (!name) {
            showAuthError(errorArea, "管理者名を入力してください。");
            return;
        }

        if (!email || !isValidEmail(email)) {
            showAuthError(errorArea, "正しいメールアドレスを入力してください。");
            return;
        }

        if (password.length < 8) {
            showAuthError(errorArea, "パスワードは8文字以上で入力してください。");
            return;
        }

        if (password !== passwordConfirm) {
            showAuthError(errorArea, "パスワードが一致しません。");
            return;
        }

        // 現在のデータを取得
        const data = getAppData();

        // 既存メールアドレスの確認
        const duplicatedEmail = data.staffs.some(staff =>
            staff.email &&
            staff.email.toLowerCase() === email
        );

        if (duplicatedEmail) {
            showAuthError(errorArea, "このメールアドレスはすでに登録されています。");
            return;
        }

        // 事業所情報を更新
        data.organization = {
            ...data.organization,
            name: organizationName
        };

        // 管理者スタッフを作成
        const adminStaff = {
            id: createId("staff"),
            name: name,
            email: email,
            role: "admin",
            department: "管理者",
            position: "管理者",
            active: true,
            createdAt: new Date().toISOString()
        };

        data.staffs.push(adminStaff);

        // データを保存
        saveAppData(data);

        // ログイン状態にする
        setSession(adminStaff.id);

        // 管理画面へ移動
        location.href = "dashboard.html";
    });
}


/* =========================================================
   エラー表示
========================================================= */

function showAuthError(element, message) {

    if (!element) {
        alert(message);
        return;
    }

    element.textContent = message;
    element.style.display = "block";
}


/* =========================================================
   メールアドレス形式チェック
========================================================= */

function isValidEmail(email) {

    const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return pattern.test(email);
}
