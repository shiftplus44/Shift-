
/* =========================================================
   Shift+
   common.js
   全ページ共通処理・データ管理
   ========================================================= */

"use strict";

/* ---------------------------------------------------------
   1. 基本設定
   --------------------------------------------------------- */

const SHIFT_APP = {
  name: "Shift+",
  version: "1.0.0",
  storageKey: "shiftPlusData",
  sessionKey: "shiftPlusSession"
};

/* ---------------------------------------------------------
   2. 共通データ初期値
   --------------------------------------------------------- */

function getDefaultData() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");

  const todayString = `${year}-${month}-${String(today.getDate()).padStart(2, "0")}`;

  return {
    organization: {
      id: "org-default",
      name: "サンプル事業所",
      address: "",
      phone: "",
      email: ""
    },

    settings: {
      defaultStartTime: "09:00",
      defaultEndTime: "18:00",
      weekStart: "1",
      timeFormat: "24"
    },

    staffs: [
      {
        id: "staff-001",
        name: "山田 太郎",
        email: "yamada@example.com",
        department: "事務",
        role: "admin",
        active: true
      },
      {
        id: "staff-002",
        name: "佐藤 花子",
        email: "sato@example.com",
        department: "現場",
        role: "staff",
        active: true
      },
      {
        id: "staff-003",
        name: "鈴木 一郎",
        email: "suzuki@example.com",
        department: "現場",
        role: "staff",
        active: true
      },
      {
        id: "staff-004",
        name: "田中 美咲",
        email: "tanaka@example.com",
        department: "現場",
        role: "staff",
        active: true
      }
    ],

    shiftTypes: [
      {
        id: "type-001",
        name: "早番",
        start: "07:00",
        end: "16:00",
        breakMinutes: 60,
        color: "#3478f6",
        counted: true
      },
      {
        id: "type-002",
        name: "日勤",
        start: "09:00",
        end: "18:00",
        breakMinutes: 60,
        color: "#20a46b",
        counted: true
      },
      {
        id: "type-003",
        name: "遅番",
        start: "12:00",
        end: "21:00",
        breakMinutes: 60,
        color: "#e7a23b",
        counted: true
      },
      {
        id: "type-004",
        name: "夜勤",
        start: "16:00",
        end: "09:00",
        breakMinutes: 120,
        color: "#7656d8",
        counted: true
      },
      {
        id: "type-005",
        name: "明け",
        start: "",
        end: "",
        breakMinutes: 0,
        color: "#8b98a9",
        counted: false
      },
      {
        id: "type-006",
        name: "公休",
        start: "",
        end: "",
        breakMinutes: 0,
        color: "#c4cbd5",
        counted: false
      },
      {
        id: "type-007",
        name: "有休",
        start: "",
        end: "",
        breakMinutes: 0,
        color: "#e77e9b",
        counted: false
      }
    ],

    shifts: [],

    attendance: [],

    requests: [],

    messages: [],

    calendarTokens: []
  };
}

/* ---------------------------------------------------------
   3. データ取得
   --------------------------------------------------------- */

function getAppData() {
  const saved = localStorage.getItem(SHIFT_APP.storageKey);

  if (!saved) {
    const initialData = getDefaultData();

    localStorage.setItem(
      SHIFT_APP.storageKey,
      JSON.stringify(initialData)
    );

    return initialData;
  }

  try {
    const data = JSON.parse(saved);
    const defaults = getDefaultData();

    return {
      ...defaults,
      ...data,

      organization: {
        ...defaults.organization,
        ...(data.organization || {})
      },

      settings: {
        ...defaults.settings,
        ...(data.settings || {})
      },

      staffs: Array.isArray(data.staffs) ? data.staffs : defaults.staffs,

      shiftTypes: Array.isArray(data.shiftTypes)
        ? data.shiftTypes
        : defaults.shiftTypes,

      shifts: Array.isArray(data.shifts) ? data.shifts : [],

      attendance: Array.isArray(data.attendance)
        ? data.attendance
        : [],

      requests: Array.isArray(data.requests)
        ? data.requests
        : [],

      messages: Array.isArray(data.messages)
        ? data.messages
        : [],

      calendarTokens: Array.isArray(data.calendarTokens)
        ? data.calendarTokens
        : []
    };

  } catch (error) {
    console.error("Shift+データの読み込みに失敗しました。", error);

    const initialData = getDefaultData();

    localStorage.setItem(
      SHIFT_APP.storageKey,
      JSON.stringify(initialData)
    );

    return initialData;
  }
}

/* ---------------------------------------------------------
   4. データ保存
   --------------------------------------------------------- */

function saveAppData(data) {
  try {
    localStorage.setItem(
      SHIFT_APP.storageKey,
      JSON.stringify(data)
    );

    return true;

  } catch (error) {
    console.error("Shift+データの保存に失敗しました。", error);

    alert("データを保存できませんでした。");

    return false;
  }
}

/* ---------------------------------------------------------
   5. データ更新
   --------------------------------------------------------- */

function updateAppData(callback) {
  const data = getAppData();

  callback(data);

  return saveAppData(data);
}

/* ---------------------------------------------------------
   6. ID発行
   --------------------------------------------------------- */

function createId(prefix = "item") {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return `${prefix}-${window.crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/* ---------------------------------------------------------
   7. ログイン状態
   --------------------------------------------------------- */

function getSession() {
  const saved = localStorage.getItem(SHIFT_APP.sessionKey);

  if (!saved) {
    return null;
  }

  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

function setSession(staffId) {
  const data = getAppData();

  const staff = data.staffs.find(item => item.id === staffId);

  if (!staff) {
    return false;
  }

  const session = {
    staffId: staff.id,
    name: staff.name,
    role: staff.role,
    organizationId: data.organization.id,
    loggedInAt: new Date().toISOString()
  };

  localStorage.setItem(
    SHIFT_APP.sessionKey,
    JSON.stringify(session)
  );

  return true;
}

function clearSession() {
  localStorage.removeItem(SHIFT_APP.sessionKey);
}

function getCurrentStaff() {
  const session = getSession();

  if (!session) {
    return null;
  }

  const data = getAppData();

  return data.staffs.find(staff => staff.id === session.staffId) || null;
}

function isAdmin() {
  const staff = getCurrentStaff();

  return !!staff && staff.role === "admin";
}

/* ---------------------------------------------------------
   8. ログイン確認
   --------------------------------------------------------- */

function requireLogin() {
  const page = document.body.dataset.page;

  const publicPages = [
    "login",
    "signup",
    ""
  ];

  if (publicPages.includes(page)) {
    return true;
  }

  const session = getSession();

  if (!session) {
    location.href = "index.html";
    return false;
  }

  return true;
}

/* ---------------------------------------------------------
   9. 管理者確認
   --------------------------------------------------------- */

function requireAdmin() {
  if (!isAdmin()) {
    alert("この画面を利用する権限がありません。");
    location.href = "dashboard.html";
    return false;
  }

  return true;
}

/* ---------------------------------------------------------
   10. 共通メニュー設定
   --------------------------------------------------------- */

const MENU_ITEMS = [
  {
    section: "メイン",
    items: [
      {
        label: "ダッシュボード",
        icon: "⌂",
        url: "dashboard.html",
        page: "dashboard"
      }
    ]
  },

  {
    section: "勤務管理",
    items: [
      {
        label: "全体勤務表",
        icon: "▦",
        url: "shifts.html",
        page: "shifts"
      },
      {
        label: "個人別勤務表",
        icon: "▤",
        url: "personal.html",
        page: "personal"
      },
      {
        label: "日別・時間軸",
        icon: "◷",
        url: "daily.html",
        page: "daily"
      },
      {
        label: "勤務登録",
        icon: "＋",
        url: "shift-edit.html",
        page: "shift-edit"
      },
      {
        label: "勤務希望",
        icon: "☆",
        url: "requests.html",
        page: "requests"
      }
    ]
  },

  {
    section: "スタッフ・勤怠",
    items: [
      {
        label: "スタッフ管理",
        icon: "♙",
        url: "staff.html",
        page: "staff"
      },
      {
        label: "勤務形態",
        icon: "◈",
        url: "shift-types.html",
        page: "shift-types"
      },
      {
        label: "出退勤打刻",
        icon: "◉",
        url: "attendance.html",
        page: "attendance"
      },
      {
        label: "勤怠実績一覧",
        icon: "▥",
        url: "attendance-list.html",
        page: "attendance-list"
      }
    ]
  },

  {
    section: "コミュニケーション",
    items: [
      {
        label: "連絡・お知らせ",
        icon: "✉",
        url: "messages.html",
        page: "messages"
      }
    ]
  },

  {
    section: "システム",
    items: [
      {
        label: "事業所設定",
        icon: "⚙",
        url: "settings.html",
        page: "settings"
      }
    ]
  }
];

/* ---------------------------------------------------------
   11. サイドバー生成
   --------------------------------------------------------- */

function renderSidebar() {
  const sidebar = document.getElementById("sidebar");

  if (!sidebar) {
    return;
  }

  const currentPage = document.body.dataset.page || "";

  let html = `
    <div class="sidebar-brand">
      <a href="dashboard.html" class="logo">
        <span>Shift</span><span class="logo-plus">+</span>
      </a>
    </div>

    <nav class="sidebar-menu">
  `;

  MENU_ITEMS.forEach(section => {
    html += `
      <div class="sidebar-section">
        ${section.section}
      </div>
    `;

    section.items.forEach(item => {
      const active = currentPage === item.page ? "active" : "";

      html += `
        <a href="${item.url}" class="sidebar-link ${active}">
          <span class="sidebar-icon">${item.icon}</span>
          <span>${item.label}</span>
        </a>
      `;
    });
  });

  html += `
    </nav>

    <div class="sidebar-bottom">
      <a href="settings.html" class="sidebar-link">
        <span class="sidebar-icon">⚙</span>
        <span>設定</span>
      </a>
    </div>
  `;

  sidebar.innerHTML = html;
}

/* ---------------------------------------------------------
   12. 上部バー生成
   --------------------------------------------------------- */

function renderTopbar() {
  const topbar = document.getElementById("topbar");

  if (!topbar) {
    return;
  }

  const data = getAppData();
  const staff = getCurrentStaff();

  const staffName = staff ? staff.name : "ゲスト";
  const roleName = staff && staff.role === "admin"
    ? "管理者"
    : "スタッフ";

  const initial = staffName.charAt(0);

  topbar.innerHTML = `
    <div class="topbar-left">
      <div class="topbar-title">
        ${escapeHTML(data.organization.name)}
      </div>
    </div>

    <div class="topbar-right">
      <a href="messages.html" class="notification-button" aria-label="お知らせ">
        ✉
      </a>

      <div class="topbar-user">
        <div class="user-avatar">${escapeHTML(initial)}</div>

        <div>
          <div class="user-name">${escapeHTML(staffName)}</div>
          <span class="user-role">${roleName}</span>
        </div>
      </div>
    </div>
  `;
}

/* ---------------------------------------------------------
   13. スマートフォン下部メニュー生成
   --------------------------------------------------------- */

function renderMobileNav() {
  let nav = document.getElementById("mobile-nav");

  if (!nav) {
    nav = document.createElement("nav");
    nav.id = "mobile-nav";
    document.body.appendChild(nav);
  }

  const currentPage = document.body.dataset.page || "";

  const mobileItems = [
    {
      label: "ホーム",
      icon: "⌂",
      url: "dashboard.html",
      page: "dashboard"
    },
    {
      label: "勤務表",
      icon: "▦",
      url: "shifts.html",
      page: "shifts"
    },
    {
      label: "打刻",
      icon: "◉",
      url: "attendance.html",
      page: "attendance"
    },
    {
      label: "スタッフ",
      icon: "♙",
      url: "staff.html",
      page: "staff"
    },
    {
      label: "その他",
      icon: "•••",
      url: "settings.html",
      page: "settings"
    }
  ];

  nav.innerHTML = mobileItems.map(item => {
    const active = currentPage === item.page ? "active" : "";

    return `
      <a href="${item.url}" class="mobile-nav-link ${active}">
        <span class="mobile-nav-icon">${item.icon}</span>
        <span>${item.label}</span>
      </a>
    `;
  }).join("");
}

/* ---------------------------------------------------------
   14. ダイアログ共通処理
   --------------------------------------------------------- */

function setupDialogs() {
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-close-dialog]");

    if (!button) {
      return;
    }

    const dialogId = button.dataset.closeDialog;
    const dialog = document.getElementById(dialogId);

    if (dialog && typeof dialog.close === "function") {
      dialog.close();
    }
  });
}

/* ---------------------------------------------------------
   15. ログアウト共通処理
   --------------------------------------------------------- */

function setupLogout() {
  document.addEventListener("click", event => {
    const button = event.target.closest("#logoutButton");

    if (!button) {
      return;
    }

    const confirmed = confirm("ログアウトしますか？");

    if (!confirmed) {
      return;
    }

    clearSession();

    location.href = "index.html";
  });
}

/* ---------------------------------------------------------
   16. HTMLエスケープ
   --------------------------------------------------------- */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return map[character];
  });
}

/* ---------------------------------------------------------
   17. 日付関連
   --------------------------------------------------------- */

function getTodayString() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function getCurrentMonthString() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0")
  ].join("-");
}

function formatDate(dateString) {
  if (!dateString) {
    return "";
  }

  const date = new Date(`${dateString}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

function getWeekday(dateString) {
  const date = new Date(`${dateString}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return ["日", "月", "火", "水", "木", "金", "土"][date.getDay()];
}

function getDaysInMonth(monthString) {
  if (!monthString) {
    return 0;
  }

  const [year, month] = monthString.split("-").map(Number);

  if (!year || !month) {
    return 0;
  }

  return new Date(year, month, 0).getDate();
}

/* ---------------------------------------------------------
   18. 時刻関連
   --------------------------------------------------------- */

function timeToMinutes(time) {
  if (!time || !time.includes(":")) {
    return 0;
  }

  const [hours, minutes] = time.split(":").map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return 0;
  }

  return hours * 60 + minutes;
}

function calculateWorkMinutes(start, end, breakMinutes = 0) {
  if (!start || !end) {
    return 0;
  }

  let startMinutes = timeToMinutes(start);
  let endMinutes = timeToMinutes(end);

  if (endMinutes <= startMinutes) {
    endMinutes += 24 * 60;
  }

  return Math.max(
    0,
    endMinutes - startMinutes - Number(breakMinutes || 0)
  );
}

function formatMinutes(minutes) {
  const total = Math.max(0, Math.floor(Number(minutes) || 0));

  const hours = Math.floor(total / 60);
  const remainingMinutes = total % 60;

  return `${hours}:${String(remainingMinutes).padStart(2, "0")}`;
}

/* ---------------------------------------------------------
   19. スタッフ取得
   --------------------------------------------------------- */

function getActiveStaffs() {
  return getAppData().staffs.filter(staff => staff.active);
}

function getStaffById(id) {
  return getAppData().staffs.find(staff => staff.id === id) || null;
}

/* ---------------------------------------------------------
   20. 勤務形態取得
   --------------------------------------------------------- */

function getShiftTypeById(id) {
  return getAppData().shiftTypes.find(type => type.id === id) || null;
}

/* ---------------------------------------------------------
   21. 勤務データ取得
   --------------------------------------------------------- */

function getShiftsByDate(date) {
  return getAppData().shifts.filter(shift => shift.date === date);
}

function getShiftsByStaff(staffId) {
  return getAppData().shifts.filter(shift => shift.staffId === staffId);
}

function getShiftsByMonth(month) {
  return getAppData().shifts.filter(shift => {
    return shift.date && shift.date.startsWith(month);
  });
}

/* ---------------------------------------------------------
   22. 勤務登録
   --------------------------------------------------------- */

function addShift(shiftData) {
  return updateAppData(data => {
    const shift = {
      id: createId("shift"),
      staffId: shiftData.staffId,
      date: shiftData.date,
      shiftTypeId: shiftData.shiftTypeId,
      start: shiftData.start || "",
      end: shiftData.end || "",
      breakMinutes: Number(shiftData.breakMinutes || 0),
      color: shiftData.color || "#3478f6",
      memo: shiftData.memo || "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    data.shifts.push(shift);
  });
}

/* ---------------------------------------------------------
   23. 勤務更新
   --------------------------------------------------------- */

function updateShift(shiftId, shiftData) {
  return updateAppData(data => {
    const index = data.shifts.findIndex(shift => shift.id === shiftId);

    if (index === -1) {
      return;
    }

    data.shifts[index] = {
      ...data.shifts[index],
      ...shiftData,
      updatedAt: new Date().toISOString()
    };
  });
}

/* ---------------------------------------------------------
   24. 勤務削除
   --------------------------------------------------------- */

function deleteShift(shiftId) {
  return updateAppData(data => {
    data.shifts = data.shifts.filter(shift => shift.id !== shiftId);
  });
}

/* ---------------------------------------------------------
   25. 初期データの確認
   --------------------------------------------------------- */

function initializeAppData() {
  getAppData();
}

/* ---------------------------------------------------------
   26. 共通初期化
   --------------------------------------------------------- */

function initializeCommon() {
  initializeAppData();

  const page = document.body.dataset.page || "";

  const publicPages = ["login", "signup", ""];

  if (!publicPages.includes(page)) {
    if (!requireLogin()) {
      return;
    }

    renderSidebar();
    renderTopbar();
    renderMobileNav();

    setupLogout();
  }

  setupDialogs();
}

/* ---------------------------------------------------------
   27. 起動
   --------------------------------------------------------- */

document.addEventListener("DOMContentLoaded", () => {
  initializeCommon();
});

/* =========================================================
   common.js 終了
   ========================================================= */
