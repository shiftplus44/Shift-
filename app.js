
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
  const role = isAdmin() ? "管理者" : "スタッフ";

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

  const monthShifts = organization.shifts.filter(shift =>
    shift.date?.startsWith(selectedMonth)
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

    if (!isAdmin()) {
      staffSelect.value = currentStaff.id;
    }
  }

  if (selectedScheduleView === "month-all") {
    renderMonthAll();
  } else if (selectedScheduleView === "day-all") {
    renderDayAll();
  } else if (selectedScheduleView === "month-person") {
    renderMonthPerson();
  }
}

/* =========================================================
   シフトセル
========================================================= */

function shiftCell(staffId, date) {
  const shifts = getStaffShift(staffId, date);
  const editable = isAdmin();
  const dateClass = getDateClass(date);

  return `
    <td class="schedule-cell ${dateClass}
      ${editable ? "" : "readonly"}
      ${shifts.length ? "" : "empty"}"
      ${editable
        ? `data-schedule-cell
           data-staff-id="${esc(staffId)}"
           data-date="${esc(date)}"`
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

  if ($("#scheduleResultTitle")) {
    $("#scheduleResultTitle").textContent = "月間・全職員";
  }

  if ($("#scheduleResultDescription")) {
    $("#scheduleResultDescription").textContent =
      `${selectedMonth.replace("-", "年")}月の勤務予定です。`;
  }

  const header = dates.map(date => {
    const d = parseLocalDate(date);
    const day = d.getDate();
    const weekday = d.getDay();
    const dateClass = getDateClass(date);

    return `
      <th class="${dateClass}">
        ${day}<br>
        <small>
          ${["日", "月", "火", "水", "木", "金", "土"][weekday]}
        </small>
      </th>
    `;
  }).join("");

  const rows = staff.map(person => `
    <tr>
      <th class="person-name">${esc(person.name)}</th>
      ${dates.map(date =>
        shiftCell(person.id, date)
      ).join("")}
    </tr>
  `).join("");

  $("#scheduleContent").innerHTML = `
    <div class="schedule-extra-tools">
      ${isAdmin() ? `
        <button type="button"
          class="button secondary small"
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
   時刻処理
========================================================= */

function timeToMinutes(value) {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) {
    return null;
  }

  const [hour, minute] = value.split(":").map(Number);

  if (hour > 23 || minute > 59) {
    return null;
  }

  return hour * 60 + minute;
}

function getShiftRange(shift) {
  const start = timeToMinutes(shift.start);
  let end = timeToMinutes(shift.end);

  if (start === null || end === null) {
    return null;
  }

  if (end <= start) {
    end += 1440;
  }

  return { start, end };
}

/* =========================================================
   日別・全職員
   05:00～翌05:00の24時間表示
========================================================= */

const TIMELINE_START_MINUTES = 5 * 60;
const TIMELINE_END_MINUTES = TIMELINE_START_MINUTES + 1440;
const TIMELINE_DURATION = 1440;

function renderTimelineBar(shift, dayOffset = 0, previousDay = false) {
  const range = getShiftRange(shift);

  if (!range) return "";

  const absoluteStart = range.start + dayOffset;
  const absoluteEnd = range.end + dayOffset;

  const clippedStart = Math.max(
    TIMELINE_START_MINUTES,
    absoluteStart
  );

  const clippedEnd = Math.min(
    TIMELINE_END_MINUTES,
    absoluteEnd
  );

  if (clippedEnd <= clippedStart) {
    return "";
  }

  const startFrom05 =
    clippedStart - TIMELINE_START_MINUTES;

  const duration = clippedEnd - clippedStart;

  const left =
    startFrom05 / TIMELINE_DURATION * 100;

  const width =
    duration / TIMELINE_DURATION * 100;

  const color =
    shift.color ||
    shiftType(shift.typeId)?.color ||
    "#3867e8";

  const label = previousDay
    ? `${esc(shift.typeName || "勤務")}（前日から）`
    : `${esc(shift.typeName || "勤務")} ${esc(shift.start)}～${esc(shift.end)}`;

  return `
    <button type="button"
      class="timeline-bar"
      style="
        left:${left}%;
        width:${width}%;
        background:${esc(color)};
      "
      data-edit-shift="${esc(shift.id)}"
      title="${esc(shift.staffName)} ${esc(shift.typeName)}
${esc(shift.start)}～${esc(shift.end)}">

      ${label}
    </button>
  `;
}

function renderDayAll() {
  const staff = getSelectedStaffList();
  const previousDate = addDays(selectedDate, -1);

  if ($("#scheduleResultTitle")) {
    $("#scheduleResultTitle").textContent = "日別・全職員";
  }

  if ($("#scheduleResultDescription")) {
    $("#scheduleResultDescription").textContent =
      `${dateText(selectedDate)} 05:00～翌05:00の勤務時間を表示しています。`;
  }

  const headerHours = Array.from({ length: 24 }, (_, index) => {
    const hour = (5 + index) % 24;

    return `
      <span class="timeline-hour">
        ${String(hour).padStart(2, "0")}:00
      </span>
    `;
  }).join("");

  const header = `
    <div class="timeline-header">
      <div class="timeline-name">職員</div>
      <div class="timeline-hours">
        ${headerHours}
      </div>
    </div>
  `;

  const rows = staff.map(person => {
    const todayShifts =
      getStaffShift(person.id, selectedDate);

    const previousShifts =
      getStaffShift(person.id, previousDate);

    /*
      前日の勤務を選択日の時間軸に変換する。
      前日の開始・終了時刻から1440分を引くことで、
      選択日05:00以降に続いている勤務だけを抽出する。
    */
    const overnightShifts = previousShifts.filter(shift => {
      const range = getShiftRange(shift);

      if (!range) return false;

      const previousStart = range.start - 1440;
      const previousEnd = range.end - 1440;

      return (
        previousEnd > TIMELINE_START_MINUTES &&
        previousStart < TIMELINE_END_MINUTES
      );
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
        <div class="timeline-name">
          ${esc(person.name)}
        </div>

        <div class="timeline-track"
          ${isAdmin()
            ? `data-timeline-track
               data-staff-id="${esc(person.id)}"`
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
          <div class="empty-state">
            職員が登録されていません。
          </div>
        `}
      </div>
    </div>
  `;
}

/* =========================================================
   月間・個人
   1行目：日付
   2行目：勤務形態
   3行目：勤務時間
========================================================= */

function renderMonthPerson() {
  const staffId = isAdmin()
    ? (
        $("#scheduleStaffFilter")?.value ||
        activeStaff()[0]?.id
      )
    : currentStaff.id;

  const person = getStaff(staffId);
  const dates = getMonthDates(selectedMonth);

  if ($("#scheduleResultTitle")) {
    $("#scheduleResultTitle").textContent =
      `月間・個人：${person?.name || ""}`;
  }

  if ($("#scheduleResultDescription")) {
    $("#scheduleResultDescription").textContent =
      "日付の下に勤務形態と勤務時間を表示します。";
  }

  if (!dates.length || !person) {
    $("#scheduleContent").innerHTML =
      `<div class="empty-state">表示できる日付がありません。</div>`;
    return;
  }

  const firstDate = parseLocalDate(dates[0]);
  const startOffset = firstDate.getDay();

  const cells = [];

  for (let i = 0; i < startOffset; i++) {
    cells.push(`
      <div class="calendar-day outside"
        aria-hidden="true"></div>
    `);
  }

  dates.forEach(date => {
    const shifts = getStaffShift(staffId, date);
    const day = parseLocalDate(date).getDate();

    const dateClass = getDateClass(date);
    const todayClass = date === today() ? "today" : "";

    const shiftRows = shifts.length
      ? shifts.map(shift => {
          const color =
            shift.color ||
            shiftType(shift.typeId)?.color ||
            "#3867e8";

          return `
            <div class="calendar-shift-entry">
              <div class="calendar-shift-type"
                style="border-left-color:${esc(color)}">
                ${esc(shift.typeName || "勤務")}
              </div>

              <div class="calendar-shift-time">
                ${esc(shift.start || "--:--")}～
                ${esc(shift.end || "--:--")}
              </div>
            </div>
          `;
        }).join("")
      : `
          <div class="calendar-no-shift">
            勤務なし
          </div>
        `;

    cells.push(`
      <button type="button"
        class="calendar-day ${dateClass} ${todayClass}"
        ${isAdmin()
          ? `data-schedule-cell
             data-staff-id="${esc(staffId)}"
             data-date="${esc(date)}"`
          : "disabled"}>

        <span class="day-number">${day}</span>

        <div class="calendar-shift-list">
          ${shiftRows}
        </div>
      </button>
    `);
  });

  const totalCells = startOffset + dates.length;
  const endOffset = (7 - totalCells % 7) % 7;

  for (let i = 0; i < endOffset; i++) {
    cells.push(`
      <div class="calendar-day outside"
        aria-hidden="true"></div>
    `);
  }

  $("#scheduleContent").innerHTML = `
    <div class="schedule-extra-tools">
      ${isAdmin() ? `
        <button type="button"
          class="button secondary small"
          id="holidaySettingButton">
          祝日設定
        </button>
      ` : ""}
    </div>

    <div class="person-calendar">
      ${["日", "月", "火", "水", "木", "金", "土"]
        .map((day, index) => `
          <div class="calendar-weekday ${
            index === 0
              ? "sunday"
              : index === 6
                ? "saturday"
                : ""
          }">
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

  if (b <= a) {
    b += 1440;
  }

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
      ${person.id === (shift?.staffId || defaults.staffId)
        ? "selected"
        : ""}>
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
          <select id="shiftStaff" required>
            ${staffOptions}
          </select>
        </div>

        <div class="full">
          <label for="shiftDate">勤務日</label>
          <input id="shiftDate" type="date"
            value="${esc(shift?.date || defaults.date || selectedDate)}"
            required>
        </div>

        <div class="full">
          <label for="shiftType">勤務種類</label>
          <select id="shiftType" required>
            ${typeOptions}
          </select>
        </div>

        <div>
          <label for="shiftStart">開始時刻</label>
          <input id="shiftStart" type="time"
            value="${esc(start)}" required>
        </div>

        <div>
          <label for="shiftEnd">終了時刻</label>
          <input id="shiftEnd" type="time"
            value="${esc(end)}" required>
        </div>

        <div>
          <label for="shiftBreakMode">休憩設定</label>
          <select id="shiftBreakMode">
            <option value="auto"
              ${!shift || shift.breakMode === "auto"
                ? "selected"
                : ""}>
              自動
            </option>

            <option value="manual"
              ${shift?.breakMode === "manual"
                ? "selected"
                : ""}>
              手動
            </option>
          </select>
        </div>

        <div>
          <label for="shiftBreak">休憩時間（分）</label>
          <input id="shiftBreak" type="number"
            min="0" step="5"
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
          <button type="button"
            class="danger-button"
            id="deleteShiftButton">
            削除
          </button>
        ` : ""}

        <button type="button"
          class="button secondary"
          id="cancelShiftButton">
          キャンセル
        </button>

        <button type="submit"
          class="button primary">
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
        getAutomaticBreakMinutes(
          startInput.value,
          endInput.value
        );
    }
  });

  function updateAutoBreak() {
    if (modeSelect.value === "auto") {
      breakInput.value =
        getAutomaticBreakMinutes(
          startInput.value,
          endInput.value
        );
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
    const date = $("#shiftDate").value;
    const type = shiftType(typeSelect.value);

    const shiftStart = startInput.value;
    const shiftEnd = endInput.value;
    const breakMode = modeSelect.value;

    if (!staff || !date || !type) {
      showToast("必要な項目を入力してください。");
      return;
    }

    if (
      timeToMinutes(shiftStart) === null ||
      timeToMinutes(shiftEnd) === null
    ) {
      showToast("開始時刻と終了時刻を入力してください。");
      return;
    }

    const breakMinutes = breakMode === "auto"
      ? getAutomaticBreakMinutes(shiftStart, shiftEnd)
      : Math.max(0, Number(breakInput.value || 0));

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
      shift
        ? "シフトを更新しました。"
        : "シフトを登録しました。"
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
      <button type="button"
        class="button secondary"
        style="width:100%;margin-bottom:8px"
        data-select-shift="${esc(shift.id)}">

        ${esc(shift.typeName)}
        （${esc(shift.start)}～${esc(shift.end)}）
      </button>
    `).join("")}

    <button type="button"
      class="button primary"
      id="addAnotherShift"
      style="width:100%">
      ＋ 追加登録
    </button>
  `);

  $$("[data-select-shift]").forEach(button => {
    button.addEventListener("click", () => {
      const selected = organization.shifts.find(item =>
        item.id === button.dataset.selectShift
      );

      if (selected) {
        shiftForm(selected);
      }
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
            <td>
              ${person.role === "admin"
                ? "管理者"
                : "スタッフ"}
            </td>
            <td>
              <div class="inline-actions">
                <button type="button"
                  class="icon-button"
                  data-edit-staff="${esc(person.id)}">
                  編集
                </button>

                <button type="button"
                  class="icon-button"
                  data-delete-staff="${esc(person.id)}">
                  削除
                </button>
              </div>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  ` : `
    <div class="empty-state">
      スタッフが登録されていません。
    </div>
  `;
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
          <label for="staffEmail">
            メールアドレス（任意）
          </label>
          <input id="staffEmail"
            type="email"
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
        メールアドレスは任意です。
        スタッフのログイン用アカウント発行は別途対応が必要です。
      </p>

      <div class="modal-actions">
        <button type="button"
          class="button secondary"
          id="cancelStaff">
          キャンセル
        </button>

        <button type="submit"
          class="button primary">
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

      organization.attendance.forEach(item => {
        if (item.staffId === person.id) {
          item.staffName = name;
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
  )) {
    return;
  }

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

  $("#typeGrid").innerHTML =
    organization.shiftTypes.map(type => `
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
          <button type="button"
            class="icon-button"
            data-edit-type="${esc(type.id)}">
            編集
          </button>

          <button type="button"
            class="icon-button"
            data-delete-type="${esc(type.id)}">
            削除
          </button>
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
            value="${esc(type?.name || "")}"
            required>
        </div>

        <div>
          <label for="typeStart">開始時刻</label>
          <input id="typeStart"
            type="time"
            value="${esc(type?.start || "09:00")}">
        </div>

        <div>
          <label for="typeEnd">終了時刻</label>
          <input id="typeEnd"
            type="time"
            value="${esc(type?.end || "18:00")}">
        </div>

        <div>
          <label for="typeColor">表示色</label>
          <input id="typeColor"
            type="color"
            value="${esc(type?.color || "#3867e8")}">
        </div>

        <div>
          <label for="typeBreakMode">休憩設定</label>
          <select id="typeBreakMode">
            <option value="auto"
              ${!type || type.breakMode === "auto"
                ? "selected"
                : ""}>
              自動
            </option>

            <option value="manual"
              ${type?.breakMode === "manual"
                ? "selected"
                : ""}>
              手動
            </option>
          </select>
        </div>

        <div class="full">
          <label for="typeBreak">
            手動休憩時間（分）
          </label>
          <input id="typeBreak"
            type="number"
            min="0"
            value="${Number(type?.breakMinutes || 0)}">
        </div>
      </div>

      <div class="modal-actions">
        <button type="button"
          class="button secondary"
          id="cancelType">
          キャンセル
        </button>

        <button type="submit"
          class="button primary">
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

  if (!confirm(`${type.name}を削除しますか？`)) {
    return;
  }

  organization.shiftTypes =
    organization.shiftTypes.filter(item => item.id !== id);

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
    $("#adminAttendanceList").innerHTML =
      activeStaff().map(person => {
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

  if ($("#attendanceNote")) {
    $("#attendanceNote").value = todayRecord?.note || "";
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

              <div class="muted">
                ${esc(item.reason || "")}
              </div>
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
                <button type="button"
                  class="icon-button"
                  data-request-status="${esc(item.id)}"
                  data-status="承認">
                  承認
                </button>

                <button type="button"
                  class="icon-button"
                  data-request-status="${esc(item.id)}"
                  data-status="却下">
                  却下
                </button>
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
          <input id="requestDate"
            type="date"
            required>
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
        <button type="button"
          class="button secondary"
          id="cancelRequest">
          キャンセル
        </button>

        <button type="submit"
          class="button primary">
          申請する
        </button>
      </div>
    </form>
  `);

  $("#cancelRequest").addEventListener("click", closeModal);

  $("#requestForm").addEventListener("submit", event => {
    event.preventDefault();

    const date = $("#requestDate").value;

    if (!date) {
      showToast("希望日を入力してください。");
      return;
    }

    organization.requests.push({
      id: uid("request"),
      staffId: currentStaff.id,
      staffName: currentStaff.name,
      date,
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
            <button type="button"
              class="icon-button"
              data-delete-message="${esc(item.id)}">
              削除
            </button>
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
      <input id="messageTitle"
        required maxlength="80">

      <label class="field-label" for="messageBody">
        本文
      </label>

      <textarea id="messageBody"
        rows="5"
        required></textarea>

      <div class="modal-actions">
        <button type="button"
          class="button secondary"
          id="cancelMessage">
          キャンセル
        </button>

        <button type="submit"
          class="button primary">
          公開する
        </button>
      </div>
    </form>
  `);

  $("#cancelMessage").addEventListener("click", closeModal);

  $("#messageForm").addEventListener("submit", event => {
    event.preventDefault();

    const title = $("#messageTitle").value.trim();
    const body = $("#messageBody").value.trim();

    if (!title || !body) {
      showToast("タイトルと本文を入力してください。");
      return;
    }

    organization.messages.push({
      id: uid("message"),
      title,
      body,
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

  if (!confirm("このお知らせを削除しますか？")) {
    return;
  }

  organization.messages =
    organization.messages.filter(item => item.id !== id);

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

  const holidayButton =
    event.target.closest("#holidaySettingButton");

  if (holidayButton) {
    openHolidaySettings();
    return;
  }

  const cell = event.target.closest("[data-schedule-cell]");

  if (cell) {
    if (!isAdmin()) return;

    chooseShiftForCell(
      cell.dataset.staffId,
      cell.dataset.date
    );

    return;
  }

  const editShift =
    event.target.closest("[data-edit-shift]");

  if (editShift) {
    if (!isAdmin()) return;

    const shift = organization.shifts.find(item =>
      item.id === editShift.dataset.editShift
    );

    if (shift) {
      shiftForm(shift);
    }

    return;
  }

  const editStaff =
    event.target.closest("[data-edit-staff]");

  if (editStaff) {
    if (!requireAdmin()) return;

    staffForm(getStaff(editStaff.dataset.editStaff));
    return;
  }

  const removeStaff =
    event.target.closest("[data-delete-staff]");

  if (removeStaff) {
    deleteStaff(removeStaff.dataset.deleteStaff);
    return;
  }

  const editType =
    event.target.closest("[data-edit-type]");

  if (editType) {
    typeForm(shiftType(editType.dataset.editType));
    return;
  }

  const removeType =
    event.target.closest("[data-delete-type]");

  if (removeType) {
    deleteType(removeType.dataset.deleteType);
    return;
  }

  const requestButton =
    event.target.closest("[data-request-status]");

  if (requestButton) {
    changeRequestStatus(
      requestButton.dataset.requestStatus,
      requestButton.dataset.status
    );

    return;
  }

  const removeMessage =
    event.target.closest("[data-delete-message]");

  if (removeMessage) {
    deleteMessage(removeMessage.dataset.deleteMessage);
    return;
  }

  const view =
    event.target.closest("[data-schedule-view]");

  if (view) {
    setScheduleView(view.dataset.scheduleView);
  }
});

/* =========================================================
   日別時間軸の空白部分をタップして新規登録
   05:00を開始位置として15分単位で計算
========================================================= */

$("#scheduleContent")?.addEventListener("click", event => {
  const track = event.target.closest("[data-timeline-track]");

  if (!track || !isAdmin()) return;

  // 勤務バーを押した場合は新規登録しない
  if (event.target.closest("[data-edit-shift]")) {
    return;
  }

  const rect = track.getBoundingClientRect();

  if (!rect.width) return;

  const ratio = Math.max(
    0,
    Math.min(1, (event.clientX - rect.left) / rect.width)
  );

  const minutesFrom05 =
    Math.round(ratio * TIMELINE_DURATION / 15) * 15;

  const absoluteMinutes =
    TIMELINE_START_MINUTES + minutesFrom05;

  const safeMinutes = Math.min(
    absoluteMinutes,
    TIMELINE_END_MINUTES - 15
  );

  const dateOffset = Math.floor(safeMinutes / 1440);
  const normalizedMinutes = safeMinutes % 1440;

  const hour = Math.floor(normalizedMinutes / 60);
  const minute = normalizedMinutes % 60;

  const start =
    `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  const date = addDays(selectedDate, dateOffset);

  shiftForm(null, {
    staffId: track.dataset.staffId,
    date,
    start
  });
});

/* =========================================================
   スケジュールの年月・日付・職員変更
========================================================= */

$("#scheduleMonth")?.addEventListener("change", event => {
  selectedMonth = event.target.value || selectedMonth;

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

$("#scheduleStaffFilter")?.addEventListener("change", () => {
  renderSchedule();
});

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

$("#addRequestButton")?.addEventListener("click", () => {
  requestForm();
});

$("#addMessageButton")?.addEventListener("click", () => {
  messageForm();
});

/* =========================================================
   勤怠打刻
========================================================= */

$("#clockInButton")?.addEventListener("click", () => {
  punch("in");
});

$("#clockOutButton")?.addEventListener("click", () => {
  punch("out");
});

$("#breakStartButton")?.addEventListener("click", () => {
  punch("breakStart");
});

$("#breakEndButton")?.addEventListener("click", () => {
  punch("breakEnd");
});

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
    $("#clockDate").textContent =
      now.toLocaleDateString("ja-JP", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "short"
      });
  }

  if ($("#clockTime")) {
    $("#clockTime").textContent =
      now.toLocaleTimeString("ja-JP", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
  }
}

/* =========================================================
   表示用CSS
========================================================= */

function addScheduleStyles() {
  if ($("#shiftScheduleFixStyles")) return;

  const style = document.createElement("style");
  style.id = "shiftScheduleFixStyles";

  style.textContent = `
    [hidden] {
      display: none !important;
    }

    /* SVGアイコン */
    .side-nav .nav-item svg,
    .welcome-icon svg,
    .stat-icon svg {
      width: 19px;
      height: 19px;
      flex: 0 0 19px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    /* スケジュール表示タブ */
    .schedule-view-tabs-top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }

    .schedule-view-tabs-top .schedule-tab,
    .schedule-view-tabs-top .schedule-tab-button {
      min-height: 38px;
    }

    /* シフト追加ボタン */
    .schedule-filter-row #addShiftButton {
      min-height: 40px;
      height: 40px;
      padding: 0 16px;
      font-size: 14px;
      line-height: 1;
      width: auto;
      flex: 0 0 auto;
    }

    /* 月間全職員 */
    .schedule-month-table {
      border-collapse: collapse;
      min-width: max-content;
      width: 100%;
    }

    .schedule-month-table th,
    .schedule-month-table td {
      border: 1px solid #dce2eb;
      text-align: center;
      vertical-align: middle;
      box-sizing: border-box;
    }

    .schedule-month-table th {
      padding: 8px 5px;
      min-width: 42px;
    }

    .schedule-month-table td {
      min-width: 54px;
      height: 48px;
      padding: 5px;
    }

    .schedule-month-table .person-name {
      min-width: 100px;
      position: sticky;
      left: 0;
      z-index: 2;
      background: #fff;
      text-align: left;
    }

    .schedule-month-table thead .person-name {
      z-index: 3;
    }

    .schedule-month-table .sunday,
    .schedule-month-table .holiday {
      background: #fff0f0;
      color: #c62828;
    }

    .schedule-month-table .saturday {
      background: #edf5ff;
      color: #2459a6;
    }

    .schedule-month-table td.schedule-cell {
      cursor: pointer;
    }

    .schedule-month-table td.schedule-cell.empty {
      color: transparent;
    }

    .schedule-month-table .shift-name {
      color: #263248;
      font-size: 12px;
      font-weight: 600;
      white-space: normal;
    }

    /* 日別全職員：05:00～翌05:00 */
    .timeline-wrap {
      width: 100%;
      overflow-x: auto;
      padding-bottom: 8px;
    }

    .timeline {
      min-width: 1000px;
      width: 100%;
    }

    .timeline-header,
    .timeline-row {
      display: grid;
      grid-template-columns: 120px minmax(0, 1fr);
    }

    .timeline-header {
      position: sticky;
      top: 0;
      z-index: 2;
      background: #f7f9fc;
      border-bottom: 1px solid #dce2eb;
    }

    .timeline-name {
      display: flex;
      align-items: center;
      padding: 8px 10px;
      border-right: 1px solid #dce2eb;
      border-bottom: 1px solid #dce2eb;
      background: #fff;
      font-weight: 600;
      min-height: 52px;
      box-sizing: border-box;
    }

    .timeline-hours {
      display: grid;
      grid-template-columns: repeat(24, minmax(0, 1fr));
      min-height: 52px;
      box-sizing: border-box;
    }

    .timeline-hour {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      padding-left: 3px;
      border-left: 1px solid #dce2eb;
      color: #526078;
      font-size: 11px;
      white-space: nowrap;
      box-sizing: border-box;
      min-width: 0;
    }

    .timeline-track {
      position: relative;
      min-height: 58px;
      border-bottom: 1px solid #dce2eb;
      cursor: crosshair;
      box-sizing: border-box;

      background-image:
        repeating-linear-gradient(
          to right,
          #e5e9f0 0,
          #e5e9f0 1px,
          transparent 1px,
          transparent calc(100% / 24)
        );
    }

    .timeline-bar {
      position: absolute;
      top: 10px;
      height: 36px;
      border: 0;
      border-radius: 6px;
      padding: 0 6px;
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      text-align: left;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      z-index: 1;
      box-sizing: border-box;
    }

    /* 月間個人 */
    .person-calendar {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 4px;
      width: 100%;
    }

    .calendar-weekday {
      text-align: center;
      padding: 8px 2px;
      font-weight: 700;
      background: #f3f5f8;
      border-radius: 5px;
    }

    .calendar-weekday.sunday {
      color: #c62828;
    }

    .calendar-weekday.saturday {
      color: #2459a6;
    }

    .calendar-day {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      justify-content: flex-start;
      position: relative;
      min-width: 0;
      min-height: 112px;
      padding: 5px;
      border: 1px solid #dce2eb;
      border-radius: 6px;
      background: #fff;
      color: #263248;
      text-align: left;
      overflow: hidden;
      box-sizing: border-box;
    }

    button.calendar-day {
      cursor: pointer;
    }

    button.calendar-day:disabled {
      cursor: default;
      opacity: 1;
    }

    .calendar-day.sunday,
    .calendar-day.holiday {
      background: #fff5f5;
    }

    .calendar-day.saturday {
      background: #f3f8ff;
    }

    .calendar-day.today {
      border: 2px solid #3867e8;
    }

    .calendar-day.outside {
      background: #f7f8fa;
      border-color: #edf0f4;
    }

    .calendar-day .day-number {
      display: block;
      align-self: flex-start;
      flex: 0 0 auto;
      margin: 0 0 5px;
      font-size: 13px;
      line-height: 1.3;
      font-weight: 800;
      text-align: left;
    }

    .calendar-shift-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
      width: 100%;
      min-width: 0;
    }

    .calendar-shift-type {
      display: block;
      width: 100%;
      min-width: 0;
      padding: 3px 4px;
      border-left: 3px solid #3867e8;
      border-radius: 2px;
      background: #f1f4f9;
      color: #263248;
      font-size: 11px;
      font-weight: 700;
      line-height: 1.3;
      overflow-wrap: anywhere;
      box-sizing: border-box;
    }

    .calendar-shift-time {
      display: block;
      padding-left: 5px;
      color: #526078;
      font-size: 10px;
      line-height: 1.3;
      white-space: nowrap;
    }

    .calendar-no-shift {
      color: #a0a8b5;
      font-size: 10px;
      padding: 3px 4px;
    }

    @media (max-width: 600px) {
      .person-calendar {
        gap: 2px;
      }

      .calendar-day {
        min-height: 100px;
        padding: 3px;
      }

      .calendar-day .day-number {
        font-size: 12px;
      }

      .calendar-shift-type {
        font-size: 9px;
        padding: 2px;
      }

      .calendar-shift-time {
        font-size: 9px;
        padding-left: 2px;
        white-space: normal;
        overflow-wrap: anywhere;
      }

      .calendar-no-shift {
        font-size: 9px;
      }
    }
  `;

  document.head.appendChild(style);
}

/* =========================================================
   初期化
========================================================= */

function initializeApp() {
  refreshData();
  refreshUserInfo();

  addScheduleStyles();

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
