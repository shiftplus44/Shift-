"use strict";

/* =========================================================
   Shift+ メインアプリ
   修正版
   ・日本時間での日付処理
   ・月間全職員の罫線、土日祝日表示
   ・日別全職員の24時間軸を修正
   ・前日からの夜勤も表示
   ・月間個人カレンダーの配置修正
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
  const [year, month, day] = date.split("-").map(Number);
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
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function activeStaff() {
  return organization.staff.filter(person => person.active !== false);
}

function getStaff(id) {
  return organization.staff.find(person => person.id === id);
}

function shiftType(id) {
  return organization.shiftTypes.find(type => type.id === id);
}

function getCurrentStaffShifts() {
  return organization.shifts.filter(shift => shift.staffId === currentStaff.id);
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
  const role = isAdmin() ? "管理者" : "スタッフ";

  if ($("#sidebarOrgName")) $("#sidebarOrgName").textContent = orgName;
  if ($("#topbarOrgName")) $("#topbarOrgName").textContent = orgName;
  if ($("#sideUserName")) $("#sideUserName").textContent = name;
  if ($("#sideUserRole")) $("#sideUserRole").textContent = role;
  if ($("#sideAvatar")) $("#sideAvatar").textContent = name.slice(0, 1);
  if ($("#topUserName")) $("#topUserName").textContent = name;
  if ($("#welcomeName")) $("#welcomeName").textContent = name;

  if ($("#settingsOrgName")) $("#settingsOrgName").value = orgName;

  if ($("#settingsIndustry")) {
    $("#settingsIndustry").innerHTML = SHIFTPLUS_INDUSTRIES.map(item =>
      `<option value="${esc(item)}">${esc(item)}</option>`
    ).join("");
    $("#settingsIndustry").value = organization.industry || "その他";
  }

  if ($("#settingsAccountName")) $("#settingsAccountName").textContent = name;
  if ($("#settingsAccountEmail")) {
    $("#settingsAccountEmail").textContent = currentStaff.email || "未登録";
  }
  if ($("#settingsAccountRole")) $("#settingsAccountRole").textContent = role;

  $$(".admin-only").forEach(element => {
    element.hidden = !isAdmin();
  });
}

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

  if (!isAdmin() && ["staff", "types", "settings"].includes(page)) {
    page = "dashboard";
  }

  currentPage = page;

  $$(".page").forEach(el => el.classList.remove("active"));
  $(`#page-${page}`)?.classList.add("active");

  $$(".nav-item, .mobile-nav-item").forEach(el => {
    el.classList.toggle("active", el.dataset.go === page);
  });

  if ($("#pageTitle")) $("#pageTitle").textContent = pageTitles[page];

  if ($("#pageBreadcrumb")) {
    $("#pageBreadcrumb").textContent = `Shift+ / ${pageTitles[page]}`;
  }

  renderPage(page);
}

function renderPage(page) {
  switch (page) {
    case "dashboard": renderDashboard(); break;
    case "schedule": renderSchedule(); break;
    case "attendance": renderAttendance(); break;
    case "staff": renderStaff(); break;
    case "types": renderTypes(); break;
    case "requests": renderRequests(); break;
    case "messages": renderMessages(); break;
    case "settings": refreshUserInfo(); break;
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
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;
  $("#modalBackdrop").classList.add("open");
  $("#modalBackdrop").setAttribute("aria-hidden", "false");
}

function closeModal() {
  $("#modalBackdrop").classList.remove("open");
  $("#modalBackdrop").setAttribute("aria-hidden", "true");
  $("#modalBody").innerHTML = "";
}

$("#modalClose")?.addEventListener("click", closeModal);

$("#modalBackdrop")?.addEventListener("click", event => {
  if (event.target.id === "modalBackdrop") closeModal();
});

/* =========================================================
   ダッシュボード
========================================================= */

function renderDashboard() {
  const staffCount = activeStaff().length;

  const monthShifts = organization.shifts.filter(shift =>
    shift.date.startsWith(selectedMonth)
  );

  const todayShifts = organization.shifts.filter(shift =>
    shift.date === today()
  );

  const todayAttendance = organization.attendance.filter(item =>
    item.date === today()
  );

  const pendingRequests = organization.requests.filter(item =>
    item.status === "申請中"
  );

  if ($("#statStaff")) $("#statStaff").textContent = staffCount;
  if ($("#statShifts")) $("#statShifts").textContent = monthShifts.length;

  if ($("#statAttendance")) {
    $("#statAttendance").textContent =
      todayAttendance.filter(item => item.clockIn).length;
  }

  if ($("#statRequests")) {
    $("#statRequests").textContent = pendingRequests.length;
  }

  let visibleShifts = isAdmin()
    ? todayShifts
    : todayShifts.filter(shift => shift.staffId === currentStaff.id);

  visibleShifts.sort((a, b) =>
    (a.start || "").localeCompare(b.start || "")
  );

  $("#todaySchedule").innerHTML = visibleShifts.length
    ? visibleShifts.map(shift => `
      <div class="list-row">
        <div>
          <strong>${esc(shift.staffName)}</strong>
          <div class="muted">${esc(shift.typeName)}</div>
        </div>
        <span>${esc(shift.start || "")}～${esc(shift.end || "")}</span>
      </div>
    `).join("")
    : `<div class="empty-state">本日の勤務予定はありません。</div>`;

  const messages = [...organization.messages]
    .sort((a, b) =>
      (b.createdAt || "").localeCompare(a.createdAt || "")
    )
    .slice(0, 4);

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

/* =========================================================
   シフト管理：共通
========================================================= */

function getMonthDates(month) {
  const [year, mon] = month.split("-").map(Number);
  const last = new Date(year, mon, 0).getDate();

  return Array.from({ length: last }, (_, i) =>
    `${year}-${String(mon).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`
  );
}

function getSelectedStaffList() {
  if (isAdmin()) return activeStaff();
  return [currentStaff];
}

function getStaffShift(staffId, date) {
  return organization.shifts.filter(shift =>
    shift.staffId === staffId && shift.date === date
  );
}

/* =========================================================
   祝日管理
   organization.settings.holidays に保存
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
        <button type="button" class="button secondary" id="cancelHoliday">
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

    organization.settings.holidays = [...new Set(values)].sort();

    saveData();
    closeModal();
    renderSchedule();
    showToast("祝日設定を保存しました。");
  });
}

function setScheduleView(view) {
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
    $("#scheduleStaffWrap").hidden = view !== "month-person" || !isAdmin();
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

    staffSelect.innerHTML = staff.map(person =>
      `<option value="${esc(person.id)}">${esc(person.name)}</option>`
    ).join("");

    if (staff.some(person => person.id === previous)) {
      staffSelect.value = previous;
    }

    if (!isAdmin()) {
      staffSelect.value = currentStaff.id;
    }
  }

  if (selectedScheduleView === "month-all") renderMonthAll();
  if (selectedScheduleView === "day-all") renderDayAll();
  if (selectedScheduleView === "month-person") renderMonthPerson();
}

/* =========================================================
   シフトセル
   空欄の＋・－は表示しない
========================================================= */

function shiftCell(staffId, date) {
  const shifts = getStaffShift(staffId, date);
  const editable = isAdmin();
  const dateClass = getDateClass(date);

  return `
    <td class="schedule-cell ${dateClass} ${editable ? "" : "readonly"} ${shifts.length ? "" : "empty"}"
      ${editable
        ? `data-schedule-cell data-staff-id="${esc(staffId)}" data-date="${esc(date)}"`
        : ""}>
      ${shifts.map(shift => `
        <div class="shift-name">
          ${esc(shift.typeName || "勤務")}
        </div>
      `).join("")}
    </td>
  `;
}

/* =========================================================
   月間・全職員
========================================================= */

function renderMonthAll() {
  const dates = getMonthDates(selectedMonth);
  const staff = getSelectedStaffList();

  $("#scheduleResultTitle").textContent = "月間・全職員";

  $("#scheduleResultDescription").textContent =
    `${selectedMonth.replace("-", "年")}月の勤務予定です。`;

  const header = dates.map(date => {
    const d = parseLocalDate(date);
    const day = d.getDate();
    const weekday = d.getDay();
    const dateClass = getDateClass(date);

    return `
      <th class="${dateClass}">
        ${day}<br>
        <small>${["日", "月", "火", "水", "木", "金", "土"][weekday]}</small>
      </th>
    `;
  }).join("");

  const rows = staff.map(person => `
    <tr>
      <th class="person-name">${esc(person.name)}</th>
      ${dates.map(date => shiftCell(person.id, date)).join("")}
    </tr>
  `).join("");

  $("#scheduleContent").innerHTML = `
    <div class="schedule-extra-tools">
      ${isAdmin() ? `
        <button type="button" class="button secondary small"
          id="holidaySettingButton">
          祝日設定
        </button>
      ` : ""}
    </div>

    <div class="table-wrap schedule-month-wrap">
      <table class="data-table schedule-month-table">
        <thead>
          <tr>
            <th class="person-name">職員</th>
            ${header}
          </tr>
        </thead>
        <tbody>
          ${rows || `
            <tr>
              <td colspan="${dates.length + 1}" class="empty-state">
                職員が登録されていません。
              </td>
            </tr>
          `}
        </tbody>
      </table>
    </div>
  `;
}

/* =========================================================
   日別・全職員：時間軸
========================================================= */

function timeToMinutes(value) {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return null;

  const [h, m] = value.split(":").map(Number);

  if (h > 23 || m > 59) return null;

  return h * 60 + m;
}

function getShiftRange(shift) {
  const start = timeToMinutes(shift.start);
  let end = timeToMinutes(shift.end);

  if (start === null || end === null) return null;

  if (end <= start) end += 1440;

  return { start, end };
}

/*
  offsetMinutes:
  当日勤務       0
  前日からの勤務 -1440

  0～1440分の範囲だけを表示することで、
  24時間軸からバーがはみ出さないようにする。
*/

function renderTimelineBar(shift, offsetMinutes = 0, previousDay = false) {
  const range = getShiftRange(shift);
  if (!range) return "";

  const start = Math.max(0, range.start + offsetMinutes);
  const end = Math.min(1440, range.end + offsetMinutes);

  if (end <= start) return "";

  const left = start / 1440 * 100;
  const width = (end - start) / 1440 * 100;

  const color =
    shift.color ||
    shiftType(shift.typeId)?.color ||
    "#3867e8";

  const label = previousDay
    ? `${esc(shift.typeName || "勤務")}（前日から）`
    : `${esc(shift.typeName || "勤務")} ${esc(shift.start)}～${esc(shift.end)}`;

  return `
    <button class="timeline-bar"
      style="
        left:${left}%;
        width:${width}%;
        background:${esc(color)};
      "
      data-edit-shift="${esc(shift.id)}"
      title="${esc(shift.staffName)} ${esc(shift.typeName)} ${esc(shift.start)}～${esc(shift.end)}">
      ${label}
    </button>
  `;
}

function renderDayAll() {
  const staff = getSelectedStaffList();
  const previousDate = addDays(selectedDate, -1);

  $("#scheduleResultTitle").textContent = "日別・全職員";

  $("#scheduleResultDescription").textContent =
    `${dateText(selectedDate)}の勤務時間を時間軸で表示しています。`;

  const header = `
    <div class="timeline-header">
      <div class="timeline-name">職員</div>
      <div class="timeline-hours">
        ${Array.from({ length: 24 }, (_, i) => `
          <span>${String(i).padStart(2, "0")}</span>
        `).join("")}
      </div>
    </div>
  `;

  const rows = staff.map(person => {
    const todayShifts = getStaffShift(person.id, selectedDate);
    const previousShifts = getStaffShift(person.id, previousDate);

    // 前日から翌日にまたがる勤務のみを抽出
    const overnightShifts = previousShifts.filter(shift => {
      const range = getShiftRange(shift);
      return range && range.end > 1440;
    });

    const bars = [
      ...overnightShifts.map(shift =>
        renderTimelineBar(shift, -1440, true)
      ),
      ...todayShifts.map(shift =>
        renderTimelineBar(shift, 0, false)
      )
    ].join("");

    return `
      <div class="timeline-row">
        <div class="timeline-name">${esc(person.name)}</div>
        <div class="timeline-track"
          ${isAdmin()
            ? `data-timeline-track data-staff-id="${esc(person.id)}"`
            : ""}>
          ${bars}
        </div>
      </div>
    `;
  }).join("");

  $("#scheduleContent").innerHTML = `
    <div class="timeline-wrap">
      <div class="timeline">
        ${header}
        ${rows || `
          <div class="empty-state">職員が登録されていません。</div>
        `}
      </div>
    </div>
  `;
}

/* =========================================================
   月間・個人：カレンダー
========================================================= */

function renderMonthPerson() {
  const staffId = isAdmin()
    ? ($("#scheduleStaffFilter")?.value || activeStaff()[0]?.id)
    : currentStaff.id;

  const person = getStaff(staffId);

  const dates = getMonthDates(selectedMonth);

  $("#scheduleResultTitle").textContent =
    `月間・個人：${person?.name || ""}`;

  $("#scheduleResultDescription").textContent =
    "日付をタップするとシフトを登録・編集できます。";

  if (!dates.length) {
    $("#scheduleContent").innerHTML =
      `<div class="empty-state">表示できる日付がありません。</div>`;
    return;
  }

  const firstDate = parseLocalDate(dates[0]);
  const startOffset = firstDate.getDay();

  const cells = [];

  // 月初より前の空白
  for (let i = 0; i < startOffset; i++) {
    cells.push(`
      <div class="calendar-day outside" aria-hidden="true"></div>
    `);
  }

  dates.forEach(date => {
    const shifts = getStaffShift(staffId, date);
    const d = parseLocalDate(date);
    const day = d.getDate();
    const dateClass = getDateClass(date);

    const todayClass = date === today() ? "today" : "";

    cells.push(`
      <button type="button"
        class="calendar-day ${dateClass} ${todayClass}"
        ${isAdmin()
          ? `data-schedule-cell data-staff-id="${esc(staffId)}" data-date="${esc(date)}"`
          : "disabled"}>

        <span class="day-number">${day}</span>

        ${shifts.map(shift => `
          <span class="calendar-shift-chip"
            style="background:${esc(
              shift.color ||
              shiftType(shift.typeId)?.color ||
              "#3867e8"
            )}">
            ${esc(shift.typeName || "勤務")}
          </span>
        `).join("")}
      </button>
    `);
  });

  // 月末の空白を追加して最終週も7列に揃える
  const totalCells = startOffset + dates.length;
  const endOffset = (7 - totalCells % 7) % 7;

  for (let i = 0; i < endOffset; i++) {
    cells.push(`
      <div class="calendar-day outside" aria-hidden="true"></div>
    `);
  }

  $("#scheduleContent").innerHTML = `
    <div class="schedule-extra-tools">
      ${isAdmin() ? `
        <button type="button" class="button secondary small"
          id="holidaySettingButton">
          祝日設定
        </button>
      ` : ""}
    </div>

    <div class="person-calendar">
      ${["日", "月", "火", "水", "木", "金", "土"].map((day, index) => `
        <div class="calendar-weekday ${index === 0 ? "sunday" : index === 6 ? "saturday" : ""}">
          ${day}
        </div>
      `).join("")}

      ${cells.join("")}
    </div>
  `;
}

/* =========================================================
   シフト登録・編集
========================================================= */

function getDurationMinutes(start, end) {
  const a = timeToMinutes(start);
  let b = timeToMinutes(end);

  if (a === null || b === null) return 0;
  if (b <= a) b += 1440;

  return b - a;
}

function getAutomaticBreakMinutes(start, end) {
  const duration = getDurationMinutes(start, end);

  if (duration < 360) return 0;
  if (duration < 420) return 45;

  return 60;
}

function shiftForm(shift = null, defaults = {}) {
  if (!requireAdmin()) return;

  const staffOptions = activeStaff().map(person => `
    <option value="${esc(person.id)}"
      ${person.id === (shift?.staffId || defaults.staffId) ? "selected" : ""}>
      ${esc(person.name)}
    </option>
  `).join("");

  const typeOptions = organization.shiftTypes.map(type => `
    <option value="${esc(type.id)}"
      ${type.id === shift?.typeId ? "selected" : ""}>
      ${esc(type.name)}
    </option>
  `).join("");

  const selectedType = shiftType(
    shift?.typeId || organization.shiftTypes[0]?.id
  );

  const start =
    shift?.start ||
    defaults.start ||
    selectedType?.start ||
    "09:00";

  const end =
    shift?.end ||
    defaults.end ||
    selectedType?.end ||
    "18:00";

  openModal(shift ? "シフト編集" : "シフト登録", `
    <form id="shiftForm">
      <div class="modal-form-grid">

        <div class="full">
          <label for="shiftStaff">職員</label>
          <select id="shiftStaff" required>${staffOptions}</select>
        </div>

        <div class="full">
          <label for="shiftDate">勤務日</label>
          <input id="shiftDate" type="date"
            value="${esc(shift?.date || defaults.date || selectedDate)}"
            required>
        </div>

        <div class="full">
          <label for="shiftType">勤務種類</label>
          <select id="shiftType" required>${typeOptions}</select>
        </div>

        <div>
          <label for="shiftStart">開始時刻</label>
          <input id="shiftStart" type="time" value="${esc(start)}">
        </div>

        <div>
          <label for="shiftEnd">終了時刻</label>
          <input id="shiftEnd" type="time" value="${esc(end)}">
        </div>

        <div>
          <label for="shiftBreakMode">休憩設定</label>
          <select id="shiftBreakMode">
            <option value="auto"
              ${!shift || shift.breakMode === "auto" ? "selected" : ""}>
              自動
            </option>
            <option value="manual"
              ${shift?.breakMode === "manual" ? "selected" : ""}>
              手動
            </option>
          </select>
        </div>

        <div>
          <label for="shiftBreak">休憩時間（分）</label>
          <input id="shiftBreak" type="number" min="0" step="5"
            value="${Number(
              shift?.breakMinutes ??
              getAutomaticBreakMinutes(start, end)
            )}">
        </div>
      </div>

      <p class="form-hint">
        自動休憩：6時間未満は0分、6時間以上7時間未満は45分、7時間以上は60分です。
      </p>

      <div class="modal-actions">
        ${shift ? `
          <button type="button" class="danger-button" id="deleteShiftButton">
            削除
          </button>
        ` : ""}

        <button type="button" class="button secondary" id="cancelShiftButton">
          キャンセル
        </button>

        <button type="submit" class="button primary">
          保存
        </button>
      </div>
    </form>
  `);

  const typeSelect = $("#shiftType");
  const startInput = $("#shiftStart");
  const endInput = $("#shiftEnd");
  const modeSelect = $("#shiftBreakMode");
  const breakInput = $("#shiftBreak");

  typeSelect.addEventListener("change", () => {
    const type = shiftType(typeSelect.value);
    if (!type) return;

    startInput.value = type.start || "";
    endInput.value = type.end || "";

    if (modeSelect.value === "auto") {
      breakInput.value =
        getAutomaticBreakMinutes(startInput.value, endInput.value);
    }
  });

  function updateAutoBreak() {
    if (modeSelect.value === "auto") {
      breakInput.value =
        getAutomaticBreakMinutes(startInput.value, endInput.value);
    }
  }

  startInput.addEventListener("change", updateAutoBreak);
  endInput.addEventListener("change", updateAutoBreak);

  modeSelect.addEventListener("change", () => {
    breakInput.disabled = modeSelect.value === "auto";
    updateAutoBreak();
  });

  breakInput.disabled = modeSelect.value === "auto";

  $("#cancelShiftButton").addEventListener("click", closeModal);

  $("#shiftForm").addEventListener("submit", event => {
    event.preventDefault();

    const staff = getStaff($("#shiftStaff").value);

    if (!staff) {
      showToast("職員を選択してください。");
      return;
    }

    const date = $("#shiftDate").value;
    const type = shiftType(typeSelect.value);
    const shiftStart = startInput.value;
    const shiftEnd = endInput.value;
    const breakMode = modeSelect.value;

    const breakMinutes = breakMode === "auto"
      ? getAutomaticBreakMinutes(shiftStart, shiftEnd)
      : Math.max(0, Number(breakInput.value || 0));

    if (!date || !type) {
      showToast("勤務日と勤務種類を入力してください。");
      return;
    }

    const record = {
      id: shift?.id || uid("shift"),
      staffId: staff.id,
      staffName: staff.name,
      date,
      typeId: type.id,
      typeName: type.name,
      start: shiftStart,
      end: shiftEnd,
      breakMode,
      breakMinutes,
      updatedAt: new Date().toISOString()
    };

    if (shift) {
      const index = organization.shifts.findIndex(item =>
        item.id === shift.id
      );

      if (index >= 0) {
        organization.shifts[index] = record;
      }
    } else {
      organization.shifts.push(record);
    }

    saveData();
    closeModal();
    renderAll();

    showToast(
      shift ? "シフトを更新しました。" : "シフトを登録しました。"
    );
  });

  if (shift) {
    $("#deleteShiftButton").addEventListener("click", () => {
      if (!confirm("このシフトを削除しますか？")) return;

      organization.shifts = organization.shifts.filter(item =>
        item.id !== shift.id
      );

      saveData();
      closeModal();
      renderAll();
      showToast("シフトを削除しました。");
    });
  }
}

function chooseShiftForCell(staffId, date) {
  const shifts = getStaffShift(staffId, date);

  if (!shifts.length) {
    shiftForm(null, { staffId, date });
    return;
  }

  if (shifts.length === 1) {
    shiftForm(shifts[0]);
    return;
  }

  openModal("シフトを選択", `
    <div class="empty-state">
      編集するシフトを選択してください。
    </div>

    ${shifts.map(shift => `
      <button class="button secondary"
        style="width:100%;margin-bottom:8px"
        data-select-shift="${esc(shift.id)}">
        ${esc(shift.typeName)}
        （${esc(shift.start)}～${esc(shift.end)}）
      </button>
    `).join("")}

    <button class="button primary" id="addAnotherShift"
      style="width:100%">
      ＋ 追加登録
    </button>
  `);

  $$("[data-select-shift]").forEach(button => {
    button.addEventListener("click", () => {
      const selected = organization.shifts.find(item =>
        item.id === button.dataset.selectShift
      );

      if (selected) shiftForm(selected);
    });
  });

  $("#addAnotherShift").addEventListener("click", () => {
    shiftForm(null, { staffId, date });
  });
}

/* =========================================================
   スタッフ管理
========================================================= */

function renderStaff() {
  if (!$("#staffContent")) return;

  if (!isAdmin()) {
    $("#staffContent").innerHTML = "";
    return;
  }

  const list = activeStaff();

  $("#staffContent").innerHTML = list.length ? `
    <table class="data-table">
      <thead>
        <tr>
          <th>氏名</th>
          <th>メールアドレス</th>
          <th>権限</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(person => `
          <tr>
            <td>${esc(person.name)}</td>
            <td>${esc(person.email || "未登録")}</td>
            <td>${person.role === "admin" ? "管理者" : "スタッフ"}</td>
            <td>
              <div class="inline-actions">
                <button class="icon-button"
                  data-edit-staff="${esc(person.id)}">編集</button>
                <button class="icon-button"
                  data-delete-staff="${esc(person.id)}">削除</button>
              </div>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  ` : `<div class="empty-state">スタッフが登録されていません。</div>`;
}

function staffForm(person = null) {
  if (!requireAdmin()) return;

  openModal(person ? "スタッフ編集" : "スタッフ登録", `
    <form id="staffForm">
      <div class="modal-form-grid">

        <div class="full">
          <label for="staffName">氏名</label>
          <input id="staffName"
            value="${esc(person?.name || "")}"
            required maxlength="40">
        </div>

        <div class="full">
          <label for="staffEmail">メールアドレス（任意）</label>
          <input id="staffEmail" type="email"
            value="${esc(person?.email || "")}">
        </div>

        <div class="full">
          <label for="staffRole">権限</label>
          <select id="staffRole">
            <option value="staff"
              ${person?.role !== "admin" ? "selected" : ""}>
              スタッフ
            </option>
            <option value="admin"
              ${person?.role === "admin" ? "selected" : ""}>
              管理者
            </option>
          </select>
        </div>
      </div>

      <p class="form-hint">
        メールアドレスは任意です。スタッフのログイン用アカウント発行は別途対応が必要です。
      </p>

      <div class="modal-actions">
        <button type="button" class="button secondary" id="cancelStaff">
          キャンセル
        </button>
        <button type="submit" class="button primary">
          保存
        </button>
      </div>
    </form>
  `);

  $("#cancelStaff").addEventListener("click", closeModal);

  $("#staffForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = $("#staffName").value.trim();
    const email = authEmail($("#staffEmail").value);

    if (!name) return;

    if (email) {
      const duplicate = organization.staff.find(item =>
        item.id !== person?.id &&
        authEmail(item.email) === email
      );

      if (duplicate) {
        showToast("このメールアドレスはすでに登録されています。");
        return;
      }
    }

    if (person) {
      person.name = name;
      person.email = email;
      person.role = $("#staffRole").value;

      organization.shifts.forEach(shift => {
        if (shift.staffId === person.id) {
          shift.staffName = name;
        }
      });
    } else {
      organization.staff.push({
        id: uid("staff"),
        name,
        email,
        role: $("#staffRole").value,
        active: true,
        createdAt: new Date().toISOString()
      });
    }

    saveData();
    closeModal();
    renderAll();
    showToast("スタッフ情報を保存しました。");
  });
}

function deleteStaff(id) {
  if (!requireAdmin()) return;

  const person = getStaff(id);
  if (!person) return;

  if (person.id === currentStaff.id) {
    showToast("自分自身は削除できません。");
    return;
  }

  if (!confirm(
    `${person.name}さんを削除しますか？関連するシフト・勤怠記録は残ります。`
  )) return;

  person.active = false;

  saveData();
  renderAll();
  showToast("スタッフを削除しました。");
}

/* =========================================================
   シフト種類管理
========================================================= */

function renderTypes() {
  if (!$("#typeGrid")) return;

  if (!isAdmin()) {
    $("#typeGrid").innerHTML = "";
    return;
  }

  $("#typeGrid").innerHTML = organization.shiftTypes.map(type => `
    <article class="type-card">
      <h3>
        <span class="type-color"
          style="background:${esc(type.color)}"></span>
        ${esc(type.name)}
      </h3>

      <p>
        勤務時間：
        ${esc(type.start || "設定なし")}
        ～
        ${esc(type.end || "設定なし")}
      </p>

      <p>
        休憩：
        ${type.breakMode === "auto"
          ? "自動"
          : `${Number(type.breakMinutes || 0)}分`}
      </p>

      <div class="type-card-actions">
        <button class="icon-button"
          data-edit-type="${esc(type.id)}">編集</button>
        <button class="icon-button"
          data-delete-type="${esc(type.id)}">削除</button>
      </div>
    </article>
  `).join("");
}

function typeForm(type = null) {
  if (!requireAdmin()) return;

  openModal(type ? "勤務種類の編集" : "勤務種類の追加", `
    <form id="typeForm">
      <div class="modal-form-grid">

        <div class="full">
          <label for="typeName">勤務種類名</label>
          <input id="typeName"
            value="${esc(type?.name || "")}" required>
        </div>

        <div>
          <label for="typeStart">開始時刻</label>
          <input id="typeStart" type="time"
            value="${esc(type?.start || "09:00")}">
        </div>

        <div>
          <label for="typeEnd">終了時刻</label>
          <input id="typeEnd" type="time"
            value="${esc(type?.end || "18:00")}">
        </div>

        <div>
          <label for="typeColor">表示色</label>
          <input id="typeColor" type="color"
            value="${esc(type?.color || "#3867e8")}">
        </div>

        <div>
          <label for="typeBreakMode">休憩設定</label>
          <select id="typeBreakMode">
            <option value="auto"
              ${!type || type.breakMode === "auto" ? "selected" : ""}>
              自動
            </option>
            <option value="manual"
              ${type?.breakMode === "manual" ? "selected" : ""}>
              手動
            </option>
          </select>
        </div>

        <div class="full">
          <label for="typeBreak">手動休憩時間（分）</label>
          <input id="typeBreak" type="number" min="0"
            value="${Number(type?.breakMinutes || 0)}">
        </div>
      </div>

      <div class="modal-actions">
        <button type="button" class="button secondary" id="cancelType">
          キャンセル
        </button>
        <button type="submit" class="button primary">
          保存
        </button>
      </div>
    </form>
  `);

  $("#cancelType").addEventListener("click", closeModal);

  $("#typeForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = $("#typeName").value.trim();
    if (!name) return;

    const record = {
      id: type?.id || uid("type"),
      name,
      start: $("#typeStart").value,
      end: $("#typeEnd").value,
      color: $("#typeColor").value,
      breakMode: $("#typeBreakMode").value,
      breakMinutes: Number($("#typeBreak").value || 0)
    };

    if (type) {
      const index = organization.shiftTypes.findIndex(item =>
        item.id === type.id
      );

      if (index >= 0) {
        organization.shiftTypes[index] = record;
      }
    } else {
      organization.shiftTypes.push(record);
    }

    saveData();
    closeModal();
    renderAll();
    showToast("勤務種類を保存しました。");
  });
}

function deleteType(id) {
  if (!requireAdmin()) return;

  const type = shiftType(id);
  if (!type) return;

  const used = organization.shifts.some(shift =>
    shift.typeId === id
  );

  if (used) {
    showToast("使用中の勤務種類は削除できません。");
    return;
  }

  if (!confirm(`${type.name}を削除しますか？`)) return;

  organization.shiftTypes = organization.shiftTypes.filter(item =>
    item.id !== id
  );

  saveData();
  renderTypes();
  showToast("勤務種類を削除しました。");
}

/* =========================================================
   勤怠管理
========================================================= */

function getTodayAttendance(staffId = currentStaff.id) {
  return organization.attendance.find(item =>
    item.staffId === staffId &&
    item.date === today()
  );
}

function renderAttendance() {
  if (!$("#attendanceHistory")) return;

  const own = organization.attendance
    .filter(item => item.staffId === currentStaff.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  $("#attendanceHistory").innerHTML = own.length
    ? own.slice(0, 20).map(item => `
      <div class="list-row">
        <div>
          <strong>${dateText(item.date)}</strong>
          <div class="muted">${esc(item.note || "")}</div>
        </div>
        <span>
          ${esc(item.clockIn || "--:--")}
          ～
          ${esc(item.clockOut || "--:--")}
        </span>
      </div>
    `).join("")
    : `<div class="empty-state">打刻履歴はありません。</div>`;

  const todayRecord = getTodayAttendance();

  if ($("#attendanceStatus")) {
    $("#attendanceStatus").textContent = !todayRecord
      ? "勤務開始前"
      : todayRecord.clockOut
        ? "退勤済み"
        : todayRecord.breakStart && !todayRecord.breakEnd
          ? "休憩中"
          : todayRecord.clockIn
            ? "勤務中"
            : "勤務開始前";
  }

  const adminPanel = $("#adminAttendancePanel");

  if (adminPanel) {
    adminPanel.hidden = !isAdmin();
  }

  if (isAdmin() && $("#adminAttendanceList")) {
    $("#adminAttendanceList").innerHTML = activeStaff().map(person => {
      const record = getTodayAttendance(person.id);

      return `
        <div class="list-row">
          <strong>${esc(person.name)}</strong>
          <span>
            ${record
              ? `${esc(record.clockIn || "--:--")} ～ ${esc(record.clockOut || "勤務中")}`
              : "未打刻"}
          </span>
        </div>
      `;
    }).join("");
  }

  if ($("#attendanceNote") && todayRecord) {
    $("#attendanceNote").value = todayRecord.note || "";
  }
}

function punch(action) {
  let record = getTodayAttendance();

  if (!record) {
    record = {
      id: uid("attendance"),
      staffId: currentStaff.id,
      staffName: currentStaff.name,
      date: today(),
      clockIn: "",
      clockOut: "",
      breakStart: "",
      breakEnd: "",
      note: ""
    };

    organization.attendance.push(record);
  }

  const time = nowTime();

  if (action === "in") {
    if (record.clockIn) {
      return showToast("すでに出勤打刻されています。");
    }

    record.clockIn = time;
  }

  if (action === "out") {
    if (!record.clockIn) {
      return showToast("先に出勤打刻をしてください。");
    }

    if (record.clockOut) {
      return showToast("すでに退勤打刻されています。");
    }

    if (record.breakStart && !record.breakEnd) {
      return showToast("休憩を終了してください。");
    }

    record.clockOut = time;
  }

  if (action === "breakStart") {
    if (!record.clockIn || record.clockOut) {
      return showToast("勤務中のみ休憩を開始できます。");
    }

    if (record.breakStart && !record.breakEnd) {
      return showToast("すでに休憩中です。");
    }

    record.breakStart = time;
    record.breakEnd = "";
  }

  if (action === "breakEnd") {
    if (!record.breakStart || record.breakEnd) {
      return showToast("休憩開始の記録がありません。");
    }

    record.breakEnd = time;
  }

  record.note = $("#attendanceNote")?.value || "";

  saveData();
  renderAttendance();
  renderDashboard();
  showToast("打刻しました。");
}

/* =========================================================
   休暇申請
========================================================= */

function renderRequests() {
  if (!$("#requestsContent")) return;

  const list = isAdmin()
    ? organization.requests
    : organization.requests.filter(item =>
        item.staffId === currentStaff.id
      );

  $("#requestsContent").innerHTML = list.length
    ? [...list]
      .sort((a, b) =>
        (b.createdAt || "").localeCompare(a.createdAt || "")
      )
      .map(item => `
        <div class="list-row">
          <div>
            <strong>${esc(item.staffName)}</strong>
            <div>
              ${esc(item.date)}　${esc(item.category || "休暇")}
            </div>
            <div class="muted">${esc(item.reason || "")}</div>
          </div>

          <div class="inline-actions">
            <span class="badge ${
              item.status === "承認"
                ? "success"
                : item.status === "却下"
                  ? "danger"
                  : "warning"
            }">
              ${esc(item.status)}
            </span>

            ${isAdmin() && item.status === "申請中" ? `
              <button class="icon-button"
                data-request-status="${esc(item.id)}"
                data-status="承認">承認</button>

              <button class="icon-button"
                data-request-status="${esc(item.id)}"
                data-status="却下">却下</button>
            ` : ""}
          </div>
        </div>
      `).join("")
    : `<div class="empty-state">申請はありません。</div>`;
}

function requestForm() {
  openModal("休暇申請", `
    <form id="requestForm">
      <div class="modal-form-grid">

        <div class="full">
          <label for="requestDate">希望日</label>
          <input id="requestDate" type="date" required>
        </div>

        <div class="full">
          <label for="requestCategory">申請区分</label>
          <select id="requestCategory">
            <option>有給休暇</option>
            <option>希望休</option>
            <option>特別休暇</option>
            <option>その他</option>
          </select>
        </div>

        <div class="full">
          <label for="requestReason">理由・備考</label>
          <textarea id="requestReason" rows="3"></textarea>
        </div>
      </div>

      <div class="modal-actions">
        <button type="button" class="button secondary" id="cancelRequest">
          キャンセル
        </button>
        <button type="submit" class="button primary">
          申請する
        </button>
      </div>
    </form>
  `);

  $("#cancelRequest").addEventListener("click", closeModal);

  $("#requestForm").addEventListener("submit", event => {
    event.preventDefault();

    organization.requests.push({
      id: uid("request"),
      staffId: currentStaff.id,
      staffName: currentStaff.name,
      date: $("#requestDate").value,
      category: $("#requestCategory").value,
      reason: $("#requestReason").value.trim(),
      status: "申請中",
      createdAt: new Date().toISOString()
    });

    saveData();
    closeModal();
    renderRequests();
    renderDashboard();
    showToast("休暇申請を送信しました。");
  });
}

function changeRequestStatus(id, status) {
  if (!requireAdmin()) return;

  const request = organization.requests.find(item =>
    item.id === id
  );

  if (!request) return;

  request.status = status;
  request.updatedAt = new Date().toISOString();

  saveData();
  renderRequests();
  renderDashboard();
  showToast(`申請を${status}しました。`);
}

/* =========================================================
   お知らせ
========================================================= */

function renderMessages() {
  if (!$("#messagesContent")) return;

  const list = [...organization.messages]
    .sort((a, b) =>
      (b.createdAt || "").localeCompare(a.createdAt || "")
    );

  $("#messagesContent").innerHTML = list.length
    ? list.map(item => `
      <div class="list-row">
        <div>
          <strong>${esc(item.title)}</strong>
          <div class="muted">
            ${esc(item.createdAt?.slice(0, 10) || "")}
          </div>
          <p style="margin:6px 0 0;white-space:pre-wrap">
            ${esc(item.body || "")}
          </p>
        </div>

        ${isAdmin() ? `
          <button class="icon-button"
            data-delete-message="${esc(item.id)}">削除</button>
        ` : ""}
      </div>
    `).join("")
    : `<div class="empty-state">お知らせはありません。</div>`;
}

function messageForm() {
  if (!requireAdmin()) return;

  openModal("お知らせ作成", `
    <form id="messageForm">
      <label for="messageTitle">タイトル</label>
      <input id="messageTitle" required maxlength="80">

      <label class="field-label" for="messageBody">本文</label>
      <textarea id="messageBody" rows="5" required></textarea>

      <div class="modal-actions">
        <button type="button" class="button secondary" id="cancelMessage">
          キャンセル
        </button>
        <button type="submit" class="button primary">
          公開する
        </button>
      </div>
    </form>
  `);

  $("#cancelMessage").addEventListener("click", closeModal);

  $("#messageForm").addEventListener("submit", event => {
    event.preventDefault();

    organization.messages.push({
      id: uid("message"),
      title: $("#messageTitle").value.trim(),
      body: $("#messageBody").value.trim(),
      createdAt: new Date().toISOString(),
      createdBy: currentStaff.id
    });

    saveData();
    closeModal();
    renderMessages();
    renderDashboard();
    showToast("お知らせを公開しました。");
  });
}

function deleteMessage(id) {
  if (!requireAdmin()) return;
  if (!confirm("このお知らせを削除しますか？")) return;

  organization.messages = organization.messages.filter(item =>
    item.id !== id
  );

  saveData();
  renderMessages();
  renderDashboard();
  showToast("お知らせを削除しました。");
}

/* =========================================================
   設定
========================================================= */

$("#settingsForm")?.addEventListener("submit", event => {
  event.preventDefault();

  if (!requireAdmin()) return;

  organization.name = $("#settingsOrgName").value.trim();
  organization.industry = $("#settingsIndustry").value;

  saveData();
  refreshUserInfo();
  showToast("設定を保存しました。");
});

/* =========================================================
   イベント登録
========================================================= */

document.addEventListener("click", event => {
  const nav = event.target.closest("[data-go]");

  if (nav) {
    navigateTo(nav.dataset.go);
    return;
  }

  // 祝日設定
  const holidayButton = event.target.closest("#holidaySettingButton");

  if (holidayButton) {
    openHolidaySettings();
    return;
  }

  // 月間カレンダーのセル
  const cell = event.target.closest("[data-schedule-cell]");

  if (cell) {
    if (!isAdmin()) return;

    chooseShiftForCell(
      cell.dataset.staffId,
      cell.dataset.date
    );

    return;
  }

  // シフト編集
  const editShift = event.target.closest("[data-edit-shift]");

  if (editShift) {
    if (!isAdmin()) return;

    const shift = organization.shifts.find(item =>
      item.id === editShift.dataset.editShift
    );

    if (shift) shiftForm(shift);
    return;
  }

  const editStaff = event.target.closest("[data-edit-staff]");

  if (editStaff) {
    if (!requireAdmin()) return;
    staffForm(getStaff(editStaff.dataset.editStaff));
    return;
  }

  const removeStaff = event.target.closest("[data-delete-staff]");

  if (removeStaff) {
    deleteStaff(removeStaff.dataset.deleteStaff);
    return;
  }

  const editType = event.target.closest("[data-edit-type]");

  if (editType) {
    typeForm(shiftType(editType.dataset.editType));
    return;
  }

  const removeType = event.target.closest("[data-delete-type]");

  if (removeType) {
    deleteType(removeType.dataset.deleteType);
    return;
  }

  const requestButton = event.target.closest("[data-request-status]");

  if (requestButton) {
    changeRequestStatus(
      requestButton.dataset.requestStatus,
      requestButton.dataset.status
    );
    return;
  }

  const removeMessage = event.target.closest("[data-delete-message]");

  if (removeMessage) {
    deleteMessage(removeMessage.dataset.deleteMessage);
    return;
  }

  const view = event.target.closest("[data-schedule-view]");

  if (view) {
    setScheduleView(view.dataset.scheduleView);
  }
});

/* =========================================================
   日別時間軸の空白部分をタップして新規登録
========================================================= */

$("#scheduleContent")?.addEventListener("click", event => {
  const track = event.target.closest("[data-timeline-track]");

  if (!track || !isAdmin()) return;

  // 勤務バーを押した場合は編集処理に任せる
  if (event.target.closest("[data-edit-shift]")) return;

  const rect = track.getBoundingClientRect();

  if (!rect.width) return;

  const ratio = Math.max(
    0,
    Math.min(1, (event.clientX - rect.left) / rect.width)
  );

  const minutes = Math.round(ratio * 1440 / 15) * 15;

  // 24:00になった場合は23:45に補正
  const safeMinutes = Math.min(minutes, 1425);

  const hour = Math.floor(safeMinutes / 60);
  const minute = safeMinutes % 60;

  const start =
    `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  shiftForm(null, {
    staffId: track.dataset.staffId,
    date: selectedDate,
    start
  });
});

/* =========================================================
   画面切り替え
========================================================= */

$("#scheduleMonth")?.addEventListener("change", event => {
  selectedMonth = event.target.value || selectedMonth;

  // 月を変更したら、選択日も同じ月に合わせる
  if (!selectedDate.startsWith(selectedMonth)) {
    selectedDate = `${selectedMonth}-01`;
  }

  renderSchedule();
});

$("#scheduleDate")?.addEventListener("change", event => {
  selectedDate = event.target.value || today();
  selectedMonth = selectedDate.slice(0, 7);
  renderSchedule();
});

$("#scheduleStaffFilter")?.addEventListener("change", renderSchedule);

/* =========================================================
   追加ボタン
========================================================= */

$("#addShiftButton")?.addEventListener("click", () => {
  if (!requireAdmin()) return;

  shiftForm(null, { date: selectedDate });
});

$("#addStaffButton")?.addEventListener("click", () => {
  staffForm();
});

$("#addTypeButton")?.addEventListener("click", () => {
  typeForm();
});

$("#addRequestButton")?.addEventListener("click", requestForm);

$("#addMessageButton")?.addEventListener("click", messageForm);

/* =========================================================
   勤怠打刻
========================================================= */

$("#clockInButton")?.addEventListener("click", () => punch("in"));
$("#clockOutButton")?.addEventListener("click", () => punch("out"));
$("#breakStartButton")?.addEventListener("click", () => punch("breakStart"));
$("#breakEndButton")?.addEventListener("click", () => punch("breakEnd"));

$("#attendanceNote")?.addEventListener("change", () => {
  const record = getTodayAttendance();

  if (!record) return;

  record.note = $("#attendanceNote").value;
  saveData();
});

/* =========================================================
   ログアウト
========================================================= */

$("#logoutButton")?.addEventListener("click", () => {
  if (confirm("ログアウトしますか？")) {
    authLogout();
  }
});

/* =========================================================
   時計
========================================================= */

function updateClock() {
  const now = new Date();

  if ($("#clockDate")) {
    $("#clockDate").textContent = now.toLocaleDateString("ja-JP", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "short"
    });
  }

  if ($("#clockTime")) {
    $("#clockTime").textContent = now.toLocaleTimeString("ja-JP", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }
}

/* =========================================================
   初期化
========================================================= */

function initializeApp() {
  refreshData();
  refreshUserInfo();

  if ($("#scheduleMonth")) {
    $("#scheduleMonth").value = selectedMonth;
  }

  if ($("#scheduleDate")) {
    $("#scheduleDate").value = selectedDate;
  }

  setScheduleView("month-all");
  navigateTo("dashboard");

  updateClock();
  renderAll();
}

initializeApp();

setInterval(updateClock, 1000);
