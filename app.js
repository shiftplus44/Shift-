
"use strict";

/* =========================================================
   Shift+ メインアプリ
   ・日本時間での日付処理
   ・月間全職員の罫線、土日祝日表示
   ・日別全職員：05:00～翌05:00の24時間表示
   ・前日からの夜勤も表示
   ・月間個人：日付、勤務形態、勤務時間の順に表示
   ・祝日を登録・保存可能
========================================================= */

if (!authRequireLogin()) {
  throw new Error("ログインが必要です。");
}

let organization = authGetOrganization();
let currentStaff = authGetCurrentStaff();

function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

let selectedMonth = localDateString().slice(0, 7);
let selectedDate = localDateString();
let selectedScheduleView = "month-all";
let currentPage = "dashboard";
let toastTimer = null;

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

function uid(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function today() {
  return localDateString();
}

function nowTime() {
  return new Date().toTimeString().slice(0, 5);
}

function parseLocalDate(date) {
  const [year, month, day] = String(date).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, amount) {
  const d = parseLocalDate(date);
  d.setDate(d.getDate() + amount);
  return localDateString(d);
}

function dateText(date) {
  if (!date) return "";

  const d = parseLocalDate(date);

  if (Number.isNaN(d.getTime())) return date;

  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function timeText(value) {
  return value || "--:--";
}

function isAdmin() {
  return currentStaff?.role === "admin";
}

function saveData() {
  authSaveOrganization(organization);
}

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function activeStaff() {
  return (organization.staff || []).filter(person =>
    person.active !== false
  );
}

function getStaff(id) {
  return (organization.staff || []).find(person =>
    person.id === id
  );
}

function shiftType(id) {
  return (organization.shiftTypes || []).find(type =>
    type.id === id
  );
}

function getCurrentStaffShifts() {
  return (organization.shifts || []).filter(shift =>
    shift.staffId === currentStaff.id
  );
}

function requireAdmin() {
  if (!isAdmin()) {
    showToast("管理者のみ操作できます。");
    return false;
  }

  return true;
}

function refreshData() {
  organization = authGetOrganization();
  currentStaff = authGetCurrentStaff();
}

function refreshUserInfo() {
  const orgName = organization.name || "事業所";
  const name = currentStaff.name || "ユーザー";
  const role = currentStaff.roleLabel || (isAdmin() ? "管理者" : "スタッフ");

  if ($("#sidebarOrgName")) {
    $("#sidebarOrgName").textContent = orgName;
  }

  if ($("#topbarOrgName")) {
    $("#topbarOrgName").textContent = orgName;
  }

  if ($("#sideUserName")) {
    $("#sideUserName").textContent = name;
  }

  if ($("#sideUserRole")) {
    $("#sideUserRole").textContent = role;
  }

  if ($("#sideAvatar")) {
    $("#sideAvatar").textContent = name.slice(0, 1);
  }

  if ($("#topUserName")) {
    $("#topUserName").textContent = name;
  }

  if ($("#welcomeName")) {
    $("#welcomeName").textContent = name;
  }

  if ($("#settingsOrgName")) {
    $("#settingsOrgName").value = orgName;
  }

  if ($("#settingsIndustry")) {
    $("#settingsIndustry").innerHTML =
      SHIFTPLUS_INDUSTRIES.map(item =>
        `<option value="${esc(item)}">${esc(item)}</option>`
      ).join("");

    $("#settingsIndustry").value =
      organization.industry || "その他";
  }

  if ($("#settingsAccountName")) {
    $("#settingsAccountName").textContent = name;
  }

  if ($("#settingsAccountEmail")) {
    $("#settingsAccountEmail").textContent =
      currentStaff.email || "未登録";
  }

  if ($("#settingsAccountRole")) {
    $("#settingsAccountRole").textContent = role;
  }

  $$(".admin-only").forEach(element => {
    element.hidden = !isAdmin();
  });
}

/* =========================================================
   ページ切り替え
========================================================= */

const pageTitles = {
  dashboard: "ダッシュボード",
  schedule: "シフト管理",
  attendance: "勤怠管理",
  staff: "スタッフ管理",
  types: "シフト種類",
  requests: "休暇申請",
  messages: "お知らせ",
  settings: "設定"
};

function navigateTo(page) {
  if (!pageTitles[page]) return;

  if (!isAdmin() &&
      ["staff", "types", "settings"].includes(page)) {
    page = "dashboard";
  }

  currentPage = page;

  $$(".page").forEach(element => {
    element.classList.remove("active");
  });

  $(`#page-${page}`)?.classList.add("active");

  $$(".nav-item, .mobile-nav-item").forEach(element => {
    element.classList.toggle(
      "active",
      element.dataset.go === page
    );
  });

  if ($("#pageTitle")) {
    $("#pageTitle").textContent = pageTitles[page];
  }

  if ($("#pageBreadcrumb")) {
    $("#pageBreadcrumb").textContent =
      `Shift+ / ${pageTitles[page]}`;
  }

  renderPage(page);
}

function renderPage(page) {
  switch (page) {
    case "dashboard":
      renderDashboard();
      break;

    case "schedule":
      renderSchedule();
      break;

    case "attendance":
      renderAttendance();
      break;

    case "staff":
      renderStaff();
      break;

    case "types":
      renderTypes();
      break;

    case "requests":
      renderRequests();
      break;

    case "messages":
      renderMessages();
      break;

    case "settings":
      refreshUserInfo();
      break;
  }
}

function renderAll() {
  refreshData();
  refreshUserInfo();

  renderDashboard();
  renderSchedule();
  renderAttendance();
  renderStaff();
  renderTypes();
  renderRequests();
  renderMessages();
}

/* =========================================================
   モーダル
========================================================= */

function openModal(title, html) {
  if (!$("#modalTitle") || !$("#modalBody")) return;

  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;

  $("#modalBackdrop").classList.add("open");
  $("#modalBackdrop").setAttribute("aria-hidden", "false");
}

function closeModal() {
  if (!$("#modalBackdrop")) return;

  $("#modalBackdrop").classList.remove("open");
  $("#modalBackdrop").setAttribute("aria-hidden", "true");

  if ($("#modalBody")) {
    $("#modalBody").innerHTML = "";
  }
}

$("#modalClose")?.addEventListener("click", closeModal);

$("#modalBackdrop")?.addEventListener("click", event => {
  if (event.target.id === "modalBackdrop") {
    closeModal();
  }
});

/* =========================================================
   ダッシュボード
========================================================= */

function renderDashboard() {
  const staffCount = activeStaff().length;

  const activeIds = new Set(activeStaff().map(person => person.id));
  const monthShifts = organization.shifts.filter(shift =>
    activeIds.has(shift.staffId) && shift.date?.startsWith(selectedMonth)
  );

  const todayShifts = organization.shifts.filter(shift =>
    activeIds.has(shift.staffId) && shift.date === today()
  );

  const todayAttendance = organization.attendance.filter(item =>
    item.date === today()
  );

  const pendingRequests = organization.requests.filter(item =>
    item.status === "申請中"
  );

  if ($("#statStaff")) {
    $("#statStaff").textContent = staffCount;
  }

  if ($("#statShifts")) {
    $("#statShifts").textContent = monthShifts.length;
  }

  if ($("#statAttendance")) {
    $("#statAttendance").textContent =
      todayAttendance.filter(item => item.clockIn).length;
  }

  if ($("#statRequests")) {
    $("#statRequests").textContent = pendingRequests.length;
  }

  const visibleShifts = isAdmin()
    ? todayShifts
    : todayShifts.filter(shift =>
        shift.staffId === currentStaff.id
      );

  visibleShifts.sort((a, b) =>
    (a.start || "").localeCompare(b.start || "")
  );

  if ($("#todaySchedule")) {
    $("#todaySchedule").innerHTML = visibleShifts.length
      ? visibleShifts.map(shift => `
          <div class="list-row">
            <div>
              <strong>${esc(shift.staffName)}</strong>
              <div class="muted">${esc(shift.typeName)}</div>
            </div>
            <span>
              ${esc(shift.start || "")}～${esc(shift.end || "")}
            </span>
          </div>
        `).join("")
      : `<div class="empty-state">本日の勤務予定はありません。</div>`;
  }

  const messages = [...organization.messages]
    .sort((a, b) =>
      (b.createdAt || "").localeCompare(a.createdAt || "")
    )
    .slice(0, 4);

  if ($("#dashboardMessages")) {
    $("#dashboardMessages").innerHTML = messages.length
      ? messages.map(item => `
          <div class="list-row">
            <div>
              <strong>${esc(item.title)}</strong>
              <div class="muted">${esc(item.body || "")}</div>
            </div>
          </div>
        `).join("")
      : `<div class="empty-state">お知らせはありません。</div>`;
  }
}

/* =========================================================
   シフト管理：共通
========================================================= */

function getMonthDates(month) {
  const [year, mon] = month.split("-").map(Number);
  const last = new Date(year, mon, 0).getDate();

  return Array.from({ length: last }, (_, index) =>
    `${year}-${String(mon).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`
  );
}

function getSelectedStaffList() {
  return isAdmin() ? activeStaff() : [currentStaff];
}

function getStaffShift(staffId, date) {
  return organization.shifts.filter(shift =>
    shift.staffId === staffId && shift.date === date
  );
}

/* =========================================================
   祝日管理
========================================================= */

function getRegisteredHolidays() {
  if (!organization.settings) {
    organization.settings = {};
  }

  if (!Array.isArray(organization.settings.holidays)) {
    organization.settings.holidays = [];
  }

  return organization.settings.holidays;
}

function isHoliday(date) {
  return getRegisteredHolidays().includes(date);
}

function getDateClass(date) {
  const weekday = parseLocalDate(date).getDay();
  const classes = [];

  if (weekday === 0) classes.push("sunday");
  if (weekday === 6) classes.push("saturday");
  if (isHoliday(date)) classes.push("holiday");

  return classes.join(" ");
}

function openHolidaySettings() {
  if (!requireAdmin()) return;

  const holidays = getRegisteredHolidays();

  openModal("祝日設定", `
    <form id="holidayForm">
      <label for="holidayDates">祝日の日付</label>

      <textarea id="holidayDates" rows="9"
        placeholder="2026-01-01&#10;2026-01-12&#10;2026-02-11">${esc(holidays.join("\n"))}</textarea>

      <p class="form-hint">
        1行に1日ずつ、YYYY-MM-DD形式で入力してください。
        登録した日付は月間表示で赤色になります。
      </p>

      <div class="modal-actions">
        <button type="button" class="button secondary"
          id="cancelHoliday">
          キャンセル
        </button>

        <button type="submit" class="button primary">
          保存
        </button>
      </div>
    </form>
  `);

  $("#cancelHoliday").addEventListener("click", closeModal);

  $("#holidayForm").addEventListener("submit", event => {
    event.preventDefault();

    const values = $("#holidayDates").value
      .split(/\r?\n/)
      .map(value => value.trim())
      .filter(Boolean);

    const valid = values.every(value =>
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !Number.isNaN(parseLocalDate(value).getTime()) &&
      localDateString(parseLocalDate(value)) === value
    );

    if (!valid) {
      showToast("日付は YYYY-MM-DD 形式で入力してください。");
      return;
    }

    organization.settings.holidays =
      [...new Set(values)].sort();

    saveData();
    closeModal();
    renderSchedule();

    showToast("祝日設定を保存しました。");
  });
}

/* =========================================================
   シフト表示切り替え
========================================================= */

function setScheduleView(view) {
  const allowedViews = [
    "month-all",
    "day-all",
    "month-person"
  ];

  if (!allowedViews.includes(view)) return;

  selectedScheduleView = view;

  $$(".schedule-tab, .schedule-tab-button").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.scheduleView === view
    );
  });

  if ($("#scheduleMonthWrap")) {
    $("#scheduleMonthWrap").hidden = view === "day-all";
  }

  if ($("#scheduleDateWrap")) {
    $("#scheduleDateWrap").hidden = view !== "day-all";
  }

  if ($("#scheduleStaffWrap")) {
    $("#scheduleStaffWrap").hidden =
      view !== "month-person" || !isAdmin();
  }

  renderSchedule();
}

function renderSchedule() {
  if (!$("#scheduleContent")) return;

  if ($("#scheduleMonth")) {
    $("#scheduleMonth").value = selectedMonth;
  }

  if ($("#scheduleDate")) {
    $("#scheduleDate").value = selectedDate;
  }

  const staffSelect = $("#scheduleStaffFilter");

  if (staffSelect) {
    const previous = staffSelect.value || currentStaff.id;
    const staff = getSelectedStaffList();

    staffSelect.innerHTML = staff.map(person => `
      <option value="${esc(person.id)}">
        ${esc(person.name)}
      </option>
    `).join("");

    if (staff.some(person => person.id === previous)) {
      staffSelect.value = previous;
    }
  }

  const content = $("#scheduleContent");

  if (selectedScheduleView === "month-all") {
    renderMonthAll(content);
  } else if (selectedScheduleView === "day-all") {
    renderDayAll(content);
  } else {
    renderMonthPerson(content);
  }
}
