
"use strict";

/* =========================================
   Shift+ 認証・初期データ管理
   デモ版：localStorageを使用
   ========================================= */

const SHIFTPLUS_DATA_KEY = "shiftPlusDemo_v1";
const SHIFTPLUS_SESSION_KEY = "shiftPlusSession_v1";

/* -----------------------------------------
   共通関数
----------------------------------------- */

function authCreateId() {
  return "id_" + Date.now().toString(36) +
    Math.random().toString(36).slice(2, 9);
}

function authNormalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function authNormalizeName(name) {
  return String(name || "").trim().toLowerCase();
}

function authReadData() {
  try {
    const raw = localStorage.getItem(SHIFTPLUS_DATA_KEY);
    if (!raw) return null;

    const data = JSON.parse(raw);

    if (!data || typeof data !== "object") {
      return null;
    }

    if (!Array.isArray(data.staffs)) data.staffs = [];
    if (!Array.isArray(data.shiftTypes)) data.shiftTypes = [];
    if (!Array.isArray(data.shifts)) data.shifts = [];
    if (!Array.isArray(data.requests)) data.requests = [];
    if (!Array.isArray(data.messages)) data.messages = [];
    if (!Array.isArray(data.attendances)) data.attendances = [];

    return data;
  } catch (error) {
    console.error("データ読み込みエラー", error);
    return null;
  }
}

function authSaveData(data) {
  localStorage.setItem(
    SHIFTPLUS_DATA_KEY,
    JSON.stringify(data)
  );
}

function authGetSession() {
  return localStorage.getItem(SHIFTPLUS_SESSION_KEY);
}

/* -----------------------------------------
   初期勤務形態
----------------------------------------- */

function authDefaultShiftTypes() {
  return [
    {
      id: authCreateId(),
      name: "早番",
      start: "07:00",
      end: "16:00",
      breakMinutes: 60,
      color: "#4b82e8",
      counted: true
    },
    {
      id: authCreateId(),
      name: "日勤",
      start: "09:00",
      end: "18:00",
      breakMinutes: 60,
      color: "#20a67a",
      counted: true
    },
    {
      id: authCreateId(),
      name: "遅番",
      start: "11:00",
      end: "20:00",
      breakMinutes: 60,
      color: "#956bd9",
      counted: true
    },
    {
      id: authCreateId(),
      name: "夜勤",
      start: "16:00",
      end: "09:00",
      breakMinutes: 60,
      color: "#53647f",
      counted: true
    }
  ];
}

/* -----------------------------------------
   新規登録
----------------------------------------- */

function authSignup(formData) {
  const orgName = String(formData.orgName || "").trim();
  const industry = String(formData.industry || "その他").trim();
  const adminName = String(formData.adminName || "").trim();
  const email = authNormalizeEmail(formData.email);

  if (!orgName) {
    throw new Error("事業所名を入力してください。");
  }

  if (!adminName) {
    throw new Error("管理者名を入力してください。");
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("メールアドレスの形式を確認してください。");
  }

  const existing = authReadData();

  if (existing) {
    throw new Error(
      "このブラウザには既に事業所データがあります。既存データを確認してください。"
    );
  }

  const admin = {
    id: authCreateId(),
    name: adminName,
    email: email,
    department: "管理者",
    role: "admin",
    active: true,
    createdAt: new Date().toISOString()
  };

  const data = {
    version: 1,

    organization: {
      id: authCreateId(),
      name: orgName,
      industry: industry,
      email: email,
      createdAt: new Date().toISOString()
    },

    staffs: [admin],

    shiftTypes: authDefaultShiftTypes(),

    shifts: [],

    attendances: [],

    requests: [],

    messages: [
      {
        id: authCreateId(),
        title: "Shift+へようこそ",
        body: "勤務管理を始めましょう。スタッフや勤務形態を登録してください。",
        createdAt: new Date().toISOString(),
        authorId: admin.id
      }
    ],

    settings: {
      weekStartsOn: 0
    }
  };

  authSaveData(data);
  localStorage.setItem(SHIFTPLUS_SESSION_KEY, admin.id);

  return data;
}

/* -----------------------------------------
   ログイン
----------------------------------------- */

function authLogin(identifier) {
  const value = String(identifier || "").trim();

  if (!value) {
    throw new Error("メールアドレスまたはスタッフ名を入力してください。");
  }

  const data = authReadData();

  if (!data) {
    throw new Error("事業所データがありません。先に新規登録してください。");
  }

  const normalizedEmail = authNormalizeEmail(value);
  const normalizedName = authNormalizeName(value);

  const activeStaffs = data.staffs.filter(staff => staff.active !== false);

  const emailMatches = activeStaffs.filter(staff =>
    staff.email &&
    authNormalizeEmail(staff.email) === normalizedEmail
  );

  if (emailMatches.length === 1) {
    localStorage.setItem(SHIFTPLUS_SESSION_KEY, emailMatches[0].id);
    return emailMatches[0];
  }

  if (emailMatches.length > 1) {
    throw new Error("同じメールアドレスが複数登録されています。管理者に確認してください。");
  }

  const nameMatches = activeStaffs.filter(staff =>
    authNormalizeName(staff.name) === normalizedName
  );

  if (nameMatches.length === 1) {
    localStorage.setItem(SHIFTPLUS_SESSION_KEY, nameMatches[0].id);
    return nameMatches[0];
  }

  if (nameMatches.length > 1) {
    throw new Error("同じ名前のスタッフが複数います。管理者に確認してください。");
  }

  throw new Error("該当するアカウントがありません。入力内容を確認してください。");
}

/* -----------------------------------------
   ログアウト
----------------------------------------- */

function authLogout() {
  localStorage.removeItem(SHIFTPLUS_SESSION_KEY);
  location.replace("login.html");
}

/* -----------------------------------------
   現在のユーザー取得
----------------------------------------- */

function authGetCurrentStaff() {
  const sessionId = authGetSession();
  const data = authReadData();

  if (!sessionId || !data) return null;

  return data.staffs.find(staff =>
    staff.id === sessionId &&
    staff.active !== false
  ) || null;
}

/* -----------------------------------------
   ログイン状態チェック
----------------------------------------- */

function authRequireLogin() {
  const staff = authGetCurrentStaff();

  if (!staff) {
    localStorage.removeItem(SHIFTPLUS_SESSION_KEY);
    location.replace("login.html");
    return null;
  }

  return staff;
}

/* -----------------------------------------
   管理者判定
----------------------------------------- */

function authIsAdmin(staff) {
  return !!staff && staff.role === "admin";
}

/* -----------------------------------------
   データ初期化・整合性確認
----------------------------------------- */

function authEnsureData() {
  const data = authReadData();

  if (!data) return null;

  if (!data.organization) {
    data.organization = {
      id: authCreateId(),
      name: "事業所",
      industry: "その他",
      email: ""
    };
  }

  if (!Array.isArray(data.staffs)) {
    data.staffs = [];
  }

  if (!Array.isArray(data.shiftTypes)) {
    data.shiftTypes = authDefaultShiftTypes();
  }

  if (!Array.isArray(data.shifts)) {
    data.shifts = [];
  }

  if (!Array.isArray(data.attendances)) {
    data.attendances = [];
  }

  if (!Array.isArray(data.requests)) {
    data.requests = [];
  }

  if (!Array.isArray(data.messages)) {
    data.messages = [];
  }

  data.staffs.forEach(staff => {
    if (staff.email == null) staff.email = "";
    if (staff.active == null) staff.active = true;
    if (!staff.role) staff.role = "staff";
  });

  data.shiftTypes.forEach(type => {
    if (type.breakMinutes == null) {
      type.breakMinutes = 0;
    }

    if (!type.color) {
      type.color = "#4b82e8";
    }

    if (type.counted == null) {
      type.counted = true;
    }
  });

  authSaveData(data);

  return data;
}

/* -----------------------------------------
   ログイン画面の初期処理
----------------------------------------- */

document.addEventListener("DOMContentLoaded", function () {
  const page = document.body.dataset.page;

  if (page === "login") {
    const form = document.getElementById("loginForm");
    const error = document.getElementById("loginError");

    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      if (error) {
        error.textContent = "";
        error.classList.remove("show");
      }

      try {
        const identifier = document.getElementById("loginIdentifier")?.value
          || document.getElementById("loginEmail")?.value
          || "";

        authLogin(identifier);

        location.href = "index.html";

      } catch (err) {
        if (error) {
          error.textContent = err.message;
          error.classList.add("show");
        } else {
          alert(err.message);
        }
      }
    });
  }

  if (page === "signup") {
    const form = document.getElementById("signupForm");
    const error = document.getElementById("signupError");

    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      if (error) {
        error.textContent = "";
        error.classList.remove("show");
      }

      try {
        authSignup({
          orgName: document.getElementById("orgName")?.value,
          industry: document.getElementById("industry")?.value,
          adminName: document.getElementById("adminName")?.value,
          email: document.getElementById("signupEmail")?.value
        });

        location.href = "index.html";

      } catch (err) {
        if (error) {
          error.textContent = err.message;
          error.classList.add("show");
        } else {
          alert(err.message);
        }
      }
    });
  }
});
