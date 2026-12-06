
/* =========================================================
   Shift+ 認証処理
   ファイル：js/auth.js

   現在：localStorageを利用したデモ認証
   将来：Supabase Authへ移行予定

   対応画面：
   ・ログイン画面
   ・新規登録画面
========================================================= */

"use strict";


/* =========================================================
   1. 起動処理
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
   2. ログイン画面
========================================================= */

function initializeLogin() {

    // ログイン済みならダッシュボードへ
    if (typeof getSession === "function" && getSession()) {
        location.href = "dashboard.html";
        return;
    }

    const loginForm = document.getElementById("loginForm");
    const staffSelect = document.getElementById("loginStaff");
    const errorArea = document.getElementById("loginError");

    if (!loginForm || !staffSelect) {
        console.error("ログイン画面のHTMLを確認してください。");
        return;
    }

    // スタッフ一覧を取得
    const staffs = getActiveStaffs();

    // 選択肢を作成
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

        hideAuthError(errorArea);

        const staffId = staffSelect.value;

        if (!staffId) {
            showAuthError(
                errorArea,
                "スタッフを選択してください。"
            );
            return;
        }

        const staff = getStaffById(staffId);

        if (!staff || staff.active === false) {
            showAuthError(
                errorArea,
                "スタッフ情報を確認できません。"
            );
            return;
        }

        // セッション保存
        const saved = setSession(staffId);

        if (!saved) {
            showAuthError(
                errorArea,
                "ログイン情報を保存できませんでした。"
            );
            return;
        }

        // ダッシュボードへ移動
        location.href = "dashboard.html";

    });

}


/* =========================================================
   3. 新規登録画面
========================================================= */

function initializeSignup() {

    // ログイン済みならダッシュボードへ
    if (typeof getSession === "function" && getSession()) {
        location.href = "dashboard.html";
        return;
    }

    const signupForm =
        document.getElementById("signupForm");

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

    const agreeTerms =
        document.getElementById("agreeTerms");

    const signupButton =
        document.getElementById("signupButton");

    const errorArea =
        document.getElementById("signupError");


    // HTMLの存在確認
    if (
        !signupForm ||
        !organizationInput ||
        !nameInput ||
        !emailInput ||
        !passwordInput ||
        !passwordConfirmInput ||
        !agreeTerms ||
        !signupButton
    ) {

        console.error(
            "新規登録画面のHTMLとJavaScriptが一致していません。"
        );

        showAuthError(
            errorArea,
            "登録画面の読み込みに問題があります。ページを再読み込みしてください。"
        );

        return;
    }


    // 登録処理
    signupForm.addEventListener("submit", (event) => {

        // 通常のフォーム送信を停止
        event.preventDefault();

        hideAuthError(errorArea);


        /* -----------------------------------------
           入力内容取得
        ----------------------------------------- */

        const organizationName =
            organizationInput.value.trim();

        const name =
            nameInput.value.trim();

        const email =
            emailInput.value.trim().toLowerCase();

        const password =
            passwordInput.value;

        const passwordConfirm =
            passwordConfirmInput.value;


        /* -----------------------------------------
           入力チェック
        ----------------------------------------- */

        if (!organizationName) {

            showAuthError(
                errorArea,
                "事業所・会社名を入力してください。"
            );

            organizationInput.focus();
            return;
        }


        if (!name) {

            showAuthError(
                errorArea,
                "管理者氏名を入力してください。"
            );

            nameInput.focus();
            return;
        }


        if (!email || !isValidEmail(email)) {

            showAuthError(
                errorArea,
                "正しいメールアドレスを入力してください。"
            );

            emailInput.focus();
            return;
        }


        if (password.length < 8) {

            showAuthError(
                errorArea,
                "パスワードは8文字以上で入力してください。"
            );

            passwordInput.focus();
            return;
        }


        if (password !== passwordConfirm) {

            showAuthError(
                errorArea,
                "パスワードが一致しません。"
            );

            passwordConfirm.focus();
            return;
        }


        if (!agreeTerms.checked) {

            showAuthError(
                errorArea,
                "利用規約・プライバシーポリシーへの同意が必要です。"
            );

            agreeTerms.focus();
            return;
        }


        /* -----------------------------------------
           データ取得
        ----------------------------------------- */

        let data;

        try {

            data = getAppData();

        } catch (error) {

            console.error("データ取得エラー:", error);

            showAuthError(
                errorArea,
                "登録データを読み込めませんでした。"
            );

            return;
        }


        if (!data || !Array.isArray(data.staffs)) {

            showAuthError(
                errorArea,
                "登録データの形式が正しくありません。"
            );

            return;
        }


        /* -----------------------------------------
           メールアドレス重複確認
        ----------------------------------------- */

        const duplicatedEmail = data.staffs.some(staff => {

            return (
                staff.email &&
                staff.email.toLowerCase() === email
            );

        });


        if (duplicatedEmail) {

            showAuthError(
                errorArea,
                "このメールアドレスはすでに登録されています。"
            );

            emailInput.focus();
            return;
        }


        /* -----------------------------------------
           事業所情報作成
        ----------------------------------------- */

        const organizationId = createId("org");

        data.organization = {

            ...data.organization,

            id: organizationId,

            name: organizationName,

            email: email

        };


        /* -----------------------------------------
           管理者スタッフ作成
        ----------------------------------------- */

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


        /* -----------------------------------------
           データ保存
        ----------------------------------------- */

        let saved = false;

        try {

            saved = saveAppData(data);

        } catch (error) {

            console.error("登録保存エラー:", error);

        }


        if (!saved) {

            showAuthError(
                errorArea,
                "登録情報を保存できませんでした。ブラウザの保存領域を確認してください。"
            );

            return;
        }


        /* -----------------------------------------
           保存内容の確認
        ----------------------------------------- */

        const savedData = getAppData();

        const savedStaff = savedData.staffs.find(
            staff => staff.id === adminStaff.id
        );


        if (!savedStaff) {

            showAuthError(
                errorArea,
                "登録情報を確認できませんでした。もう一度お試しください。"
            );

            return;
        }


        /* -----------------------------------------
           ログイン状態保存
        ----------------------------------------- */

        let sessionSaved = false;

        try {

            sessionSaved = setSession(adminStaff.id);

        } catch (error) {

            console.error("セッション保存エラー:", error);

        }


        if (!sessionSaved) {

            showAuthError(
                errorArea,
                "ログイン状態を保存できませんでした。"
            );

            return;
        }


        /* -----------------------------------------
           セッション確認
        ----------------------------------------- */

        const session = getSession();

        if (!session || session.staffId !== adminStaff.id) {

            showAuthError(
                errorArea,
                "ログイン情報を確認できませんでした。"
            );

            return;
        }


        /* -----------------------------------------
           登録完了
        ----------------------------------------- */

        signupButton.disabled = true;

        signupButton.textContent = "登録完了！移動しています...";

        // ダッシュボードへ移動
        location.replace("dashboard.html");

    });

}


/* =========================================================
   4. エラー表示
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
   5. エラー非表示
========================================================= */

function hideAuthError(element) {

    if (!element) {
        return;
    }

    element.textContent = "";

    element.style.display = "none";

}


/* =========================================================
   6. メールアドレス形式チェック
========================================================= */

function isValidEmail(email) {

    const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return pattern.test(email);

}


/* =========================================================
   auth.js 終了
========================================================= */
