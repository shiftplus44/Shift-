
/* =========================================================
   Shift+ メインアプリケーション
   app.js

   現在はデモ版です。
   データはブラウザの localStorage に保存します。
   将来 Supabase に接続しやすいよう、データ処理を分離しています。

   主な機能
   ・ダッシュボード
   ・勤務表（月間／個人／日別）
   ・スタッフ管理（追加／編集／削除／権限変更）
   ・勤務種類管理
   ・休暇・勤務希望申請
   ・メッセージ
   ・勤怠打刻
   ・組織設定
========================================================= */

(() => {
  "use strict";

  /* ---------------------------------------------------------
     1. 初期設定・共通関数
  --------------------------------------------------------- */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const today = new Date();

  const toDateKey = (date = new Date()) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const currentMonthKey = () => {
    return toDateKey().slice(0, 7);
  };

  const escapeHtml = (value) => {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  };

  const formatDate = (dateString, options = {}) => {
    if (!dateString) return "-";

    const date = new Date(`${dateString}T00:00:00`);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("ja-JP", {
      year: options.year ? "numeric" : undefined,
      month: "long",
      day: "numeric",
      weekday: options.weekday ? "short" : undefined
    });
  };

  const formatTime = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return date.toLocaleTimeString("ja-JP", {
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const nowISO = () => new Date().toISOString();

  const createId = () => {
    if (typeof authCreateId === "function") {
      return authCreateId();
    }

    return `id_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  };

  const getInitial = (name) => {
    return String(name || "?").trim().charAt(0) || "?";
  };

  const getMonthDays = (monthString) => {
    const [year, month] = monthString.split("-").map(Number);
    return new Date(year, month, 0).getDate();
  };

  const isWeekend = (dateString) => {
    const day = new Date(`${dateString}T00:00:00`).getDay();
    return day === 0 || day === 6;
  };

  const showToast = (message) => {
    const toast = $("#toast");

    if (!toast) {
      alert(message);
      return;
    }

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2600);
  };

  const openModal = (title, content) => {
    const backdrop = $("#modalBackdrop");
    const titleElement = $("#modalTitle");
    const bodyElement = $("#modalBody");

    if (!backdrop || !bodyElement) return;

    if (titleElement) titleElement.textContent = title;
    bodyElement.innerHTML = content;

    backdrop.classList.add("open");
    document.body.classList.add("modal-open");
  };

  const closeModal = () => {
    $("#modalBackdrop")?.classList.remove("open");
    document.body.classList.remove("modal-open");
  };

  const getValue = (form, name) => {
    const element = form.elements.namedItem(name);
    return element ? element.value.trim() : "";
  };

  const getChecked = (form, name) => {
    const element = form.elements.namedItem(name);
    return Boolean(element?.checked);
  };

  /* ---------------------------------------------------------
     2. ログイン確認・データ取得
  --------------------------------------------------------- */

  if (typeof authEnsureData === "function") {
    authEnsureData();
  }

  if (typeof authRequireLogin === "function") {
    if (!authRequireLogin()) return;
  }

  let data = typeof authReadData === "function"
    ? authReadData()
    : null;

  if (!data) {
    alert("データを読み込めませんでした。ログインし直してください。");
    return;
  }

  data.staffs ||= [];
  data.shiftTypes ||= [];
  data.shifts ||= [];
  data.requests ||= [];
  data.messages ||= [];
  data.attendances ||= [];

  const session = typeof authGetSession === "function"
    ? authGetSession()
    : null;

  let currentStaff = data.staffs.find(staff => staff.id === session?.staffId);

  if (!currentStaff) {
    alert("ログイン情報を確認できません。もう一度ログインしてください。");

    if (typeof authLogout === "function") {
      authLogout();
    }

    return;
  }

  let currentPage = "dashboard";
  let selectedMonth = currentMonthKey();

  const isAdmin = () => currentStaff?.role === "admin";

  const requireAdmin = () => {
    if (isAdmin()) return true;

    showToast("この操作は管理者のみ利用できます。");
    return false;
  };

  const getStaff = (staffId) => {
    return data.staffs.find(staff => staff.id === staffId);
  };

  const getStaffName = (staffId, fallback = "削除済みスタッフ") => {
    return getStaff(staffId)?.name || fallback;
  };

  const getShiftType = (typeId) => {
    return data.shiftTypes.find(type => type.id === typeId);
  };

  const getShiftTypeName = (shift) => {
    const type = getShiftType(shift.typeId);
    return type?.name || shift.typeName || shift.name || "未設定";
  };

  const getShiftStart = (shift) => {
    const type = getShiftType(shift.typeId);
    return shift.start || type?.start || "-";
  };

  const getShiftEnd = (shift) => {
    const type = getShiftType(shift.typeId);
    return shift.end || type?.end || "-";
  };

  const saveData = (rerender = true) => {
    if (typeof authSaveData === "function") {
      authSaveData(data);
    }

    currentStaff = getStaff(currentStaff.id) || currentStaff;

    if (rerender) {
      renderAll();
    }
  };

  /* ---------------------------------------------------------
     3. 共通表示
  --------------------------------------------------------- */

  const pageTitles = {
    dashboard: "ダッシュボード",
    schedule: "勤務表",
    attendance: "勤怠管理",
    staff: "スタッフ管理",
    types: "勤務種類",
    requests: "申請管理",
    messages: "お知らせ",
    settings: "設定"
  };

  const updateUserInformation = () => {
    const name = currentStaff.name || "スタッフ";
    const role = isAdmin() ? "管理者" : "スタッフ";
    const initial = getInitial(name);

    const setText = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    };

    const setInitial = (id) => {
      const element = document.getElementById(id);
      if (element) element.textContent = initial;
    };

    setText("sideUserName", name);
    setText("sideUserRole", role);
    setText("topUserName", name);
    setText("welcomeName", name);
    setText("sidebarOrgName", data.organization?.name || data.orgName || "Shift+");

    setInitial("sideAvatar");
    setInitial("topAvatar");

    const roleElements = $$("[data-admin-only]");

    roleElements.forEach(element => {
      element.hidden = !isAdmin();
    });

    const staffElements = $$("[data-staff-only]");

    staffElements.forEach(element => {
      element.hidden = isAdmin();
    });
  };

  const updateClock = () => {
    const now = new Date();

    const timeElement = $("#clockTime");
    const dateElement = $("#clockDate");

    if (timeElement) {
      timeElement.textContent = now.toLocaleTimeString("ja-JP", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
    }

    if (dateElement) {
      dateElement.textContent = now.toLocaleDateString("ja-JP", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long"
      });
    }
  };

  const navigateTo = (pageName) => {
    const target = $(`#page-${pageName}`);

    if (!target) return;

    if (!isAdmin() && ["staff", "types", "settings"].includes(pageName)) {
      if (pageName === "staff") {
        // スタッフ本人の情報確認は可能
      } else {
        showToast("この画面は管理者のみ利用できます。");
        return;
      }
    }

    currentPage = pageName;

    $$(".page").forEach(page => {
      page.classList.toggle("active", page.id === `page-${pageName}`);
    });

    $$("[data-go]").forEach(button => {
      button.classList.toggle("active", button.dataset.go === pageName);
    });

    const title = pageTitles[pageName] || "Shift+";

    const pageTitle = $("#pageTitle");
    const breadcrumb = $("#pageBreadcrumb");

    if (pageTitle) pageTitle.textContent = title;
    if (breadcrumb) breadcrumb.textContent = title;

    if (pageName === "dashboard") renderDashboard();
    if (pageName === "schedule") renderSchedule();
    if (pageName === "attendance") renderAttendance();
    if (pageName === "staff") renderStaff();
    if (pageName === "types") renderTypes();
    if (pageName === "requests") renderRequests();
    if (pageName === "messages") renderMessages();
    if (pageName === "settings") renderSettings();
  };

  /* ---------------------------------------------------------
     4. ダッシュボード
  --------------------------------------------------------- */

  const renderDashboard = () => {
    const todayKey = toDateKey();

    const activeStaffs = data.staffs.filter(staff => staff.active !== false);

    const todayShifts = data.shifts.filter(shift => shift.date === todayKey);

    const todayAttendance = data.attendances.filter(item =>
      item.date === todayKey &&
      item.status !== "finished"
    );

    const pendingRequests = data.requests.filter(request =>
      request.status === "pending"
    );

    const setNumber = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    };

    setNumber("statStaff", activeStaffs.length);
    setNumber("statShifts", todayShifts.length);
    setNumber("statAttendance", todayAttendance.length);
    setNumber("statRequests", pendingRequests.length);

    const scheduleContainer = $("#todaySchedule");

    if (scheduleContainer) {
      if (!todayShifts.length) {
        scheduleContainer.innerHTML = `
          <div class="empty-state">
            <p>本日の勤務予定はありません。</p>
          </div>
        `;
      } else {
        scheduleContainer.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>スタッフ</th>
                  <th>勤務種類</th>
                  <th>勤務時間</th>
                </tr>
              </thead>
              <tbody>
                ${todayShifts.map(shift => `
                  <tr>
                    <td>${escapeHtml(
                      getStaffName(shift.staffId, shift.staffName)
                    )}</td>
                    <td>${escapeHtml(getShiftTypeName(shift))}</td>
                    <td>
                      ${escapeHtml(getShiftStart(shift))}
                      〜
                      ${escapeHtml(getShiftEnd(shift))}
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `;
      }
    }

    const messageContainer = $("#dashboardMessages");

    if (messageContainer) {
      const messages = [...data.messages]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 4);

      messageContainer.innerHTML = messages.length
        ? messages.map(message => `
            <div class="message-item">
              <strong>${escapeHtml(message.title)}</strong>
              <p>${escapeHtml(message.body)}</p>
              <small>
                ${escapeHtml(message.authorName || "管理者")}
                ・${formatDate((message.createdAt || "").slice(0, 10))}
              </small>
            </div>
          `).join("")
        : `<div class="empty-state">お知らせはありません。</div>`;
    }
  };

  /* ---------------------------------------------------------
     5. 勤務表
  --------------------------------------------------------- */

  const ensureScheduleControls = () => {
    const monthInput = $("#scheduleMonth");

    if (monthInput && !monthInput.value) {
      monthInput.value = selectedMonth;
    }

    const staffFilter = $("#scheduleStaffFilter");

    if (staffFilter) {
      const previousValue = staffFilter.value;

      staffFilter.innerHTML = `
        <option value="all">すべてのスタッフ</option>
        ${data.staffs
          .filter(staff => staff.active !== false)
          .map(staff => `
            <option value="${escapeHtml(staff.id)}">
              ${escapeHtml(staff.name)}
            </option>
          `).join("")}
      `;

      if (data.staffs.some(staff => staff.id === previousValue)) {
        staffFilter.value = previousValue;
      } else if (!isAdmin()) {
        staffFilter.value = currentStaff.id;
      }
    }

    const filterWrap = $("#scheduleStaffFilterWrap");

    if (filterWrap) {
      filterWrap.hidden = !isAdmin();
    }

    const addButton = $("#addShiftButton");

    if (addButton) {
      addButton.hidden = !isAdmin();
    }
  };

  const ensureDailyDateControl = () => {
    const toolbar = $("#page-schedule .page-toolbar");

    if (!toolbar || $("#scheduleDay")) return;

    const wrapper = document.createElement("div");
    wrapper.className = "field-inline";
    wrapper.id = "scheduleDayWrap";
    wrapper.hidden = true;

    wrapper.innerHTML = `
      <label for="scheduleDay">表示する日</label>
      <input type="date" id="scheduleDay">
    `;

    toolbar.appendChild(wrapper);

    $("#scheduleDay").value = toDateKey();
  };

  const renderSchedule = () => {
    ensureScheduleControls();
    ensureDailyDateControl();

    const monthInput = $("#scheduleMonth");

    if (monthInput?.value) {
      selectedMonth = monthInput.value;
    }

    const view = $("#scheduleView")?.value || "whole";
    const filterStaff = $("#scheduleStaffFilter")?.value || "all";

    const dailyWrap = $("#scheduleDayWrap");

    if (dailyWrap) {
      dailyWrap.hidden = view !== "daily";
    }

    const container =
      $("#scheduleTable") ||
      $("#scheduleContent") ||
      $("#scheduleGrid");

    if (!container) return;

    if (view === "daily") {
      renderDailySchedule(container);
    } else if (view === "personal") {
      renderPersonalSchedule(container, filterStaff);
    } else {
      renderWholeSchedule(container);
    }
  };

  const getMonthlyShifts = () => {
    return data.shifts.filter(shift =>
      String(shift.date || "").startsWith(selectedMonth)
    );
  };

  const renderWholeSchedule = (container) => {
    const [year, month] = selectedMonth.split("-").map(Number);
    const days = getMonthDays(selectedMonth);

    const staffs = data.staffs.filter(staff => staff.active !== false);

    if (!isAdmin()) {
      const ownIndex = staffs.findIndex(staff => staff.id === currentStaff.id);
      const ownStaff = staffs[ownIndex];
      container.innerHTML = renderStaffMonthTable(ownStaff, days);
      return;
    }

    if (!staffs.length) {
      container.innerHTML = `<div class="empty-state">スタッフが登録されていません。</div>`;
      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table class="schedule-table">
          <thead>
            <tr>
              <th class="sticky-column">スタッフ</th>
              ${Array.from({ length: days }, (_, index) => {
                const day = index + 1;
                const dateKey = `${selectedMonth}-${String(day).padStart(2, "0")}`;
                const weekend = isWeekend(dateKey);

                return `
                  <th class="${weekend ? "schedule-day weekend" : "schedule-day"}">
                    ${day}
                  </th>
                `;
              }).join("")}
            </tr>
          </thead>
          <tbody>
            ${staffs.map(staff => `
              <tr>
                <th class="sticky-column table-name">
                  ${escapeHtml(staff.name)}
                </th>
                ${Array.from({ length: days }, (_, index) => {
                  const day = index + 1;
                  const dateKey = `${selectedMonth}-${String(day).padStart(2, "0")}`;

                  const shift = data.shifts.find(item =>
                    item.staffId === staff.id && item.date === dateKey
                  );

                  return `
                    <td class="schedule-cell"
                        data-shift-cell="${escapeHtml(staff.id)}"
                        data-date="${dateKey}">
                      ${shift
                        ? renderShiftCell(shift)
                        : `<span class="shift-empty">－</span>`}
                    </td>
                  `;
                }).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    if (isAdmin()) {
      $$("[data-shift-cell]", container).forEach(cell => {
        cell.addEventListener("click", () => {
          openShiftForm(null, cell.dataset.shiftCell, cell.dataset.date);
        });
      });
    }
  };

  const renderStaffMonthTable = (staff, days) => {
    if (!staff) {
      return `<div class="empty-state">スタッフ情報がありません。</div>`;
    }

    return `
      <div class="table-wrap">
        <table class="schedule-table">
          <thead>
            <tr>
              <th>日付</th>
              <th>勤務種類</th>
              <th>勤務時間</th>
            </tr>
          </thead>
          <tbody>
            ${Array.from({ length: days }, (_, index) => {
              const day = index + 1;
              const dateKey = `${selectedMonth}-${String(day).padStart(2, "0")}`;

              const shift = data.shifts.find(item =>
                item.staffId === staff.id && item.date === dateKey
              );

              return `
                <tr>
                  <td>${day}日</td>
                  <td>${shift ? escapeHtml(getShiftTypeName(shift)) : "－"}</td>
                  <td>
                    ${shift
                      ? `${escapeHtml(getShiftStart(shift))}〜${escapeHtml(getShiftEnd(shift))}`
                      : "－"}
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  };

  const renderPersonalSchedule = (container, filterStaff) => {
    const staffId = isAdmin() && filterStaff !== "all"
      ? filterStaff
      : currentStaff.id;

    const staff = getStaff(staffId);

    const days = getMonthDays(selectedMonth);

    container.innerHTML = renderStaffMonthTable(staff, days);
  };

  const renderDailySchedule = (container) => {
    const selectedDate = $("#scheduleDay")?.value || toDateKey();

    const shifts = data.shifts.filter(shift => shift.date === selectedDate);

    const staffs = data.staffs.filter(staff => staff.active !== false);

    const visibleStaffs = isAdmin()
      ? staffs
      : staffs.filter(staff => staff.id === currentStaff.id);

    container.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>スタッフ</th>
              <th>勤務種類</th>
              <th>開始</th>
              <th>終了</th>
            </tr>
          </thead>
          <tbody>
            ${visibleStaffs.map(staff => {
              const shift = shifts.find(item => item.staffId === staff.id);

              return `
                <tr>
                  <td>${escapeHtml(staff.name)}</td>
                  <td>${shift ? escapeHtml(getShiftTypeName(shift)) : "－"}</td>
                  <td>${shift ? escapeHtml(getShiftStart(shift)) : "－"}</td>
                  <td>${shift ? escapeHtml(getShiftEnd(shift)) : "－"}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
      ${isAdmin()
        ? `<button class="button primary" id="dailyAddShift">勤務を追加</button>`
        : ""}
    `;

    $("#dailyAddShift")?.addEventListener("click", () => {
      openShiftForm(null, "", selectedDate);
    });
  };

  const renderShiftCell = (shift) => {
    const type = getShiftType(shift.typeId);
    const color = type?.color || "#dbeafe";

    return `
      <div class="shift-cell"
           style="background:${escapeHtml(color)}">
        <strong>${escapeHtml(getShiftTypeName(shift))}</strong>
        <small>
          ${escapeHtml(getShiftStart(shift))}
          -
          ${escapeHtml(getShiftEnd(shift))}
        </small>
      </div>
    `;
  };

  const openShiftForm = (shiftId = null, staffId = "", date = toDateKey()) => {
    if (!requireAdmin()) return;

    const shift = shiftId
      ? data.shifts.find(item => item.id === shiftId)
      : null;

    const selectedStaff = shift?.staffId || staffId;
    const selectedDate = shift?.date || date;

    const activeStaffs = data.staffs.filter(staff => staff.active !== false);

    const staffOptions = activeStaffs.map(staff => `
      <option value="${escapeHtml(staff.id)}"
        ${staff.id === selectedStaff ? "selected" : ""}>
        ${escapeHtml(staff.name)}
      </option>
    `).join("");

    const typeOptions = data.shiftTypes.map(type => `
      <option value="${escapeHtml(type.id)}"
        ${type.id === shift?.typeId ? "selected" : ""}>
        ${escapeHtml(type.name)}
      </option>
    `).join("");

    openModal(shift ? "勤務を編集" : "勤務を登録", `
      <form id="shiftForm" class="modal-form">
        <label>
          スタッフ
          <select name="staffId" required>
            <option value="">選択してください</option>
            ${staffOptions}
          </select>
        </label>

        <label>
          日付
          <input type="date" name="date"
            value="${escapeHtml(selectedDate)}" required>
        </label>

        <label>
          勤務種類
          <select name="typeId" required>
            <option value="">選択してください</option>
            ${typeOptions}
          </select>
        </label>

        <div class="modal-actions">
          ${shift
            ? `<button type="button" class="button danger" id="deleteShift">削除</button>`
            : ""}
          <button type="button" class="button secondary" data-close-modal>キャンセル</button>
          <button type="submit" class="button primary">保存する</button>
        </div>
      </form>
    `);

    $("#shiftForm")?.addEventListener("submit", event => {
      event.preventDefault();

      const form = event.currentTarget;
      const newStaffId = getValue(form, "staffId");
      const newDate = getValue(form, "date");
      const typeId = getValue(form, "typeId");

      if (!newStaffId || !newDate || !typeId) {
        showToast("必要な項目を入力してください。");
        return;
      }

      const duplicate = data.shifts.find(item =>
        item.id !== shiftId &&
        item.staffId === newStaffId &&
        item.date === newDate
      );

      if (duplicate) {
        showToast("同じスタッフ・同じ日付の勤務が登録されています。");
        return;
      }

      const type = getShiftType(typeId);

      if (shift) {
        shift.staffId = newStaffId;
        shift.staffName = getStaffName(newStaffId);
        shift.date = newDate;
        shift.typeId = typeId;
        shift.typeName = type?.name || "";
      } else {
        data.shifts.push({
          id: createId(),
          staffId: newStaffId,
          staffName: getStaffName(newStaffId),
          date: newDate,
          typeId,
          typeName: type?.name || "",
          createdAt: nowISO()
        });
      }

      closeModal();
      saveData();
      showToast("勤務を保存しました。");
    });

    $("#deleteShift")?.addEventListener("click", () => {
      if (!confirm("この勤務を削除しますか？")) return;

      data.shifts = data.shifts.filter(item => item.id !== shiftId);

      closeModal();
      saveData();
      showToast("勤務を削除しました。");
    });
  };

  /* ---------------------------------------------------------
     6. スタッフ管理
  --------------------------------------------------------- */

  const renderStaff = () => {
    const container = $("#staffTable") || $("#staffContent");

    if (!container) return;

    const staffs = isAdmin()
      ? data.staffs
      : data.staffs.filter(staff => staff.id === currentStaff.id);

    const addButton = $("#addStaffButton");

    if (addButton) {
      addButton.hidden = !isAdmin();
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>スタッフ名</th>
              <th>メールアドレス</th>
              <th>部署</th>
              <th>権限</th>
              <th>状態</th>
              ${isAdmin() ? "<th>操作</th>" : ""}
            </tr>
          </thead>
          <tbody>
            ${staffs.map(staff => `
              <tr>
                <td class="table-name">${escapeHtml(staff.name)}</td>
                <td>${escapeHtml(staff.email || "未登録")}</td>
                <td>${escapeHtml(staff.department || "－")}</td>
                <td>
                  <span class="role-chip ${staff.role === "admin" ? "role-admin" : "role-staff"}">
                    ${staff.role === "admin" ? "管理者" : "スタッフ"}
                  </span>
                </td>
                <td>
                  <span class="status-chip ${staff.active === false ? "status-inactive" : "status-active"}">
                    ${staff.active === false ? "停止中" : "有効"}
                  </span>
                </td>
                ${isAdmin() ? `
                  <td>
                    <button class="button small secondary"
                      data-edit-staff="${escapeHtml(staff.id)}">
                      編集
                    </button>
                    <button class="button small danger"
                      data-delete-staff="${escapeHtml(staff.id)}">
                      削除
                    </button>
                  </td>
                ` : ""}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    $$("[data-edit-staff]", container).forEach(button => {
      button.addEventListener("click", () => {
        openStaffForm(button.dataset.editStaff);
      });
    });

    $$("[data-delete-staff]", container).forEach(button => {
      button.addEventListener("click", () => {
        deleteStaff(button.dataset.deleteStaff);
      });
    });
  };

  const openStaffForm = (staffId = null) => {
    if (!requireAdmin()) return;

    const staff = staffId ? getStaff(staffId) : null;

    openModal(staff ? "スタッフ情報を編集" : "スタッフを追加", `
      <form id="staffForm" class="modal-form">
        <label>
          スタッフ名
          <input type="text" name="name"
            value="${escapeHtml(staff?.name || "")}"
            placeholder="例：山田 太郎" required>
        </label>

        <label>
          メールアドレス
          <input type="email" name="email"
            value="${escapeHtml(staff?.email || "")}"
            placeholder="任意">
          <small>メールアドレスは登録しなくても利用できます。</small>
        </label>

        <label>
          部署・所属
          <input type="text" name="department"
            value="${escapeHtml(staff?.department || "")}"
            placeholder="例：寄宿舎">
        </label>

        <label>
          権限
          <select name="role">
            <option value="staff" ${staff?.role !== "admin" ? "selected" : ""}>
              スタッフ
            </option>
            <option value="admin" ${staff?.role === "admin" ? "selected" : ""}>
              管理者
            </option>
          </select>
        </label>

        <label>
          利用状態
          <select name="active">
            <option value="true" ${staff?.active !== false ? "selected" : ""}>
              有効
            </option>
            <option value="false" ${staff?.active === false ? "selected" : ""}>
              停止中
            </option>
          </select>
        </label>

        <div class="modal-actions">
          <button type="button" class="button secondary" data-close-modal>
            キャンセル
          </button>
          <button type="submit" class="button primary">
            保存する
          </button>
        </div>
      </form>
    `);

    $("#staffForm")?.addEventListener("submit", event => {
      event.preventDefault();

      const form = event.currentTarget;

      const name = getValue(form, "name");
      const email = getValue(form, "email");
      const department = getValue(form, "department");
      const role = getValue(form, "role");
      const active = getValue(form, "active") === "true";

      if (!name) {
        showToast("スタッフ名を入力してください。");
        return;
      }

      if (email) {
        const duplicateEmail = data.staffs.find(item =>
          item.id !== staffId &&
          String(item.email || "").toLowerCase() === email.toLowerCase()
        );

        if (duplicateEmail) {
          showToast("このメールアドレスは既に登録されています。");
          return;
        }
      }

      if (staff) {
        if (
          staff.role === "admin" &&
          role !== "admin" &&
          data.staffs.filter(item => item.role === "admin" && item.active !== false).length <= 1
        ) {
          showToast("最後の管理者の権限は変更できません。");
          return;
        }

        if (staff.id === currentStaff.id && !active) {
          showToast("ログイン中のアカウントは停止できません。");
          return;
        }

        staff.name = name;
        staff.email = email;
        staff.department = department;
        staff.role = role;
        staff.active = active;
      } else {
        data.staffs.push({
          id: createId(),
          organizationId: currentStaff.organizationId,
          name,
          email,
          department,
          role,
          active,
          createdAt: nowISO()
        });
      }

      closeModal();
      saveData();
      showToast("スタッフ情報を保存しました。");
    });
  };

  const deleteStaff = (staffId) => {
    if (!requireAdmin()) return;

    const staff = getStaff(staffId);

    if (!staff) return;

    if (staff.id === currentStaff.id) {
      showToast("ログイン中のアカウントは削除できません。");
      return;
    }

    const activeAdmins = data.staffs.filter(item =>
      item.role === "admin" && item.active !== false
    );

    if (staff.role === "admin" && activeAdmins.length <= 1) {
      showToast("最後の管理者は削除できません。");
      return;
    }

    const message =
      `${staff.name} を削除しますか？\n\n` +
      "過去の勤務表や勤怠記録は履歴として残ります。";

    if (!confirm(message)) return;

    data.staffs = data.staffs.filter(item => item.id !== staffId);

    // 勤務表・勤怠履歴は削除せず、スタッフ名を記録して残す
    data.shifts.forEach(item => {
      if (item.staffId === staffId) {
        item.staffName = staff.name;
      }
    });

    data.attendances.forEach(item => {
      if (item.staffId === staffId) {
        item.staffName = staff.name;
      }
    });

    data.requests.forEach(item => {
      if (item.staffId === staffId) {
        item.staffName = staff.name;
      }
    });

    saveData();
    showToast("スタッフを削除しました。");
  };

  /* ---------------------------------------------------------
     7. 勤務種類管理
  --------------------------------------------------------- */

  const getDurationMinutes = (start, end) => {
    if (!start || !end) return 0;

    const [startHour, startMinute] = start.split(":").map(Number);
    const [endHour, endMinute] = end.split(":").map(Number);

    const startTotal = startHour * 60 + startMinute;
    let endTotal = endHour * 60 + endMinute;

    if (endTotal <= startTotal) {
      endTotal += 1440;
    }

    return endTotal - startTotal;
  };

  const getAutomaticBreakMinutes = (start, end) => {
    const duration = getDurationMinutes(start, end);

    if (duration < 360) return 0;
    if (duration < 420) return 45;

    return 60;
  };

  const renderTypes = () => {
    const container = $("#typeGrid") || $("#typesContent");

    if (!container) return;

    const addButton = $("#addTypeButton");

    if (addButton) {
      addButton.hidden = !isAdmin();
    }

    if (!isAdmin()) {
      container.innerHTML = `
        <div class="empty-state">
          勤務種類の管理は管理者のみ利用できます。
        </div>
      `;
      return;
    }

    if (!data.shiftTypes.length) {
      container.innerHTML = `
        <div class="empty-state">
          勤務種類が登録されていません。
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="type-grid">
        ${data.shiftTypes.map(type => `
          <article class="type-card">
            <div class="type-color-bar"
              style="background:${escapeHtml(type.color || "#dbeafe")}"></div>

            <div class="type-detail">
              <h3>${escapeHtml(type.name)}</h3>

              <div class="type-time">
                ${escapeHtml(type.start || "--:--")}
                〜
                ${escapeHtml(type.end || "--:--")}
              </div>

              <p>
                休憩時間：
                ${Number(type.breakMinutes || 0)}分
              </p>

              <p>
                ${type.breakMode === "auto" ? "自動設定" : "手動設定"}
              </p>

              <div class="type-card-actions">
                <button class="button small secondary"
                  data-edit-type="${escapeHtml(type.id)}">
                  編集
                </button>
                <button class="button small danger"
                  data-delete-type="${escapeHtml(type.id)}">
                  削除
                </button>
              </div>
            </div>
          </article>
        `).join("")}
      </div>
    `;

    $$("[data-edit-type]", container).forEach(button => {
      button.addEventListener("click", () => {
        openTypeForm(button.dataset.editType);
      });
    });

    $$("[data-delete-type]", container).forEach(button => {
      button.addEventListener("click", () => {
        deleteType(button.dataset.deleteType);
      });
    });
  };

  const openTypeForm = (typeId = null) => {
    if (!requireAdmin()) return;

    const type = typeId ? getShiftType(typeId) : null;

    const start = type?.start || "09:00";
    const end = type?.end || "18:00";

    // 既存データに設定方法がない場合は、現在の休憩時間を維持するため手動扱い
    const breakMode = type?.breakMode || (type ? "manual" : "auto");

    const initialBreak = type
      ? Number(type.breakMinutes || 0)
      : getAutomaticBreakMinutes(start, end);

    openModal(type ? "勤務種類を編集" : "勤務種類を追加", `
      <form id="typeForm" class="modal-form type-form">
        <div class="type-form-section">
          <h3>基本情報</h3>

          <div class="type-form-grid">
            <label>
              勤務種類名
              <input type="text" name="name"
                value="${escapeHtml(type?.name || "")}"
                placeholder="例：早番" required>
            </label>

            <label>
              表示色
              <input type="color" name="color"
                value="${escapeHtml(type?.color || "#dbeafe")}">
            </label>

            <label>
              勤務開始
              <input type="time" name="start"
                value="${escapeHtml(start)}" required>
            </label>

            <label>
              勤務終了
              <input type="time" name="end"
                value="${escapeHtml(end)}" required>
            </label>
          </div>
        </div>

        <div class="type-form-section">
          <h3>休憩時間の設定</h3>

          <p class="break-help">
            勤務時間に応じて休憩時間を自動設定できます。
          </p>

          <div class="break-help">
            ・6時間未満：0分<br>
            ・6時間以上7時間未満：45分<br>
            ・7時間以上：60分
          </div>

          <label>
            休憩時間の設定方法
            <select name="breakMode" id="breakMode">
              <option value="auto" ${breakMode === "auto" ? "selected" : ""}>
                自動設定
              </option>
              <option value="manual" ${breakMode === "manual" ? "selected" : ""}>
                手動設定
              </option>
            </select>
          </label>

          <label class="break-manual" id="breakManualWrap">
            休憩時間（分）
            <input type="number" name="breakMinutes"
              id="breakMinutes"
              min="0" max="1440" step="1"
              value="${initialBreak}">
          </label>

          <p class="break-help" id="breakPreview"></p>
        </div>

        <div class="type-preview">
          <div class="type-preview-bar"
            id="typePreviewBar"
            style="background:${escapeHtml(type?.color || "#dbeafe")}"></div>
          <div>
            <strong id="typePreviewName">
              ${escapeHtml(type?.name || "勤務種類名")}
            </strong>
            <p id="typePreviewTime">
              ${escapeHtml(start)} 〜 ${escapeHtml(end)}
            </p>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="button secondary" data-close-modal>
            キャンセル
          </button>
          <button type="submit" class="button primary">
            保存する
          </button>
        </div>
      </form>
    `);

    const form = $("#typeForm");

    const nameInput = form.elements.namedItem("name");
    const startInput = form.elements.namedItem("start");
    const endInput = form.elements.namedItem("end");
    const colorInput = form.elements.namedItem("color");
    const modeInput = form.elements.namedItem("breakMode");
    const breakInput = form.elements.namedItem("breakMinutes");

    const updateTypePreview = () => {
      const name = nameInput.value || "勤務種類名";
      const startValue = startInput.value;
      const endValue = endInput.value;
      const color = colorInput.value;

      $("#typePreviewName").textContent = name;
      $("#typePreviewTime").textContent = `${startValue} 〜 ${endValue}`;
      $("#typePreviewBar").style.background = color;
    };

    const updateBreakDisplay = () => {
      const automatic = getAutomaticBreakMinutes(
        startInput.value,
        endInput.value
      );

      const manual = modeInput.value === "manual";

      $("#breakManualWrap").hidden = !manual;
      breakInput.disabled = !manual;

      if (!manual) {
        breakInput.value = automatic;
      }

      const duration = getDurationMinutes(
        startInput.value,
        endInput.value
      );

      const hours = Math.floor(duration / 60);
      const minutes = duration % 60;

      $("#breakPreview").textContent =
        `勤務時間：約${hours}時間${minutes}分 ／ ` +
        `設定される休憩時間：${manual ? breakInput.value : automatic}分`;
    };

    [nameInput, startInput, endInput, colorInput].forEach(input => {
      input.addEventListener("input", updateTypePreview);
    });

    [startInput, endInput, modeInput, breakInput].forEach(input => {
      input.addEventListener("input", updateBreakDisplay);
      input.addEventListener("change", updateBreakDisplay);
    });

    updateTypePreview();
    updateBreakDisplay();

    form.addEventListener("submit", event => {
      event.preventDefault();

      const name = getValue(form, "name");
      const startValue = getValue(form, "start");
      const endValue = getValue(form, "end");
      const color = getValue(form, "color");
      const mode = getValue(form, "breakMode");

      const breakMinutes = mode === "auto"
        ? getAutomaticBreakMinutes(startValue, endValue)
        : Number(getValue(form, "breakMinutes"));

      if (!name || !startValue || !endValue) {
        showToast("必要な項目を入力してください。");
        return;
      }

      if (!Number.isFinite(breakMinutes) || breakMinutes < 0 || breakMinutes > 1440) {
        showToast("休憩時間は0〜1440分で入力してください。");
        return;
      }

      if (type) {
        type.name = name;
        type.start = startValue;
        type.end = endValue;
        type.color = color;
        type.breakMode = mode;
        type.breakMinutes = breakMinutes;
      } else {
        data.shiftTypes.push({
          id: createId(),
          name,
          start: startValue,
          end: endValue,
          color,
          breakMode: mode,
          breakMinutes,
          createdAt: nowISO()
        });
      }

      closeModal();
      saveData();
      showToast("勤務種類を保存しました。");
    });
  };

  const deleteType = (typeId) => {
    if (!requireAdmin()) return;

    const type = getShiftType(typeId);

    if (!type) return;

    const used = data.shifts.some(shift => shift.typeId === typeId);

    if (used) {
      showToast("勤務表で使用されているため削除できません。");
      return;
    }

    if (!confirm(`${type.name} を削除しますか？`)) return;

    data.shiftTypes = data.shiftTypes.filter(item => item.id !== typeId);

    saveData();
    showToast("勤務種類を削除しました。");
  };

  /* ---------------------------------------------------------
     8. 休暇・勤務希望申請
  --------------------------------------------------------- */

  const renderRequests = () => {
    const container = $("#requestsList") || $("#requestsContent");

    if (!container) return;

    const requests = isAdmin()
      ? data.requests
      : data.requests.filter(request => request.staffId === currentStaff.id);

    const sorted = [...requests].sort((a, b) =>
      new Date(b.createdAt) - new Date(a.createdAt)
    );

    container.innerHTML = sorted.length
      ? sorted.map(request => `
          <div class="request-item">
            <div>
              <strong>${escapeHtml(request.staffName || getStaffName(request.staffId))}</strong>
              <p>
                ${escapeHtml(request.requestType || "申請")}
                ・${escapeHtml(request.date || "")}
              </p>
              <p>${escapeHtml(request.note || "")}</p>
              <small>${formatDate((request.createdAt || "").slice(0, 10))}</small>
            </div>

            <div>
              <span class="status-chip ${
                request.status === "approved"
                  ? "status-active"
                  : request.status === "rejected"
                    ? "status-inactive"
                    : ""
              }">
                ${
                  request.status === "approved"
                    ? "承認"
                    : request.status === "rejected"
                      ? "却下"
                      : "確認待ち"
                }
              </span>

              ${isAdmin() && request.status === "pending" ? `
                <div class="request-actions">
                  <button class="button small primary"
                    data-request-approve="${escapeHtml(request.id)}">
                    承認
                  </button>
                  <button class="button small danger"
                    data-request-reject="${escapeHtml(request.id)}">
                    却下
                  </button>
                </div>
              ` : ""}
            </div>
          </div>
        `).join("")
      : `<div class="empty-state">申請はありません。</div>`;

    $$("[data-request-approve]", container).forEach(button => {
      button.addEventListener("click", () => {
        updateRequestStatus(button.dataset.requestApprove, "approved");
      });
    });

    $$("[data-request-reject]", container).forEach(button => {
      button.addEventListener("click", () => {
        updateRequestStatus(button.dataset.requestReject, "rejected");
      });
    });

    const addButton = $("#addRequestButton");

    if (addButton) {
      addButton.hidden = false;
    }
  };

  const openRequestForm = () => {
    openModal("申請を作成", `
      <form id="requestForm" class="modal-form">
        <label>
          申請の種類
          <select name="requestType">
            <option value="休暇希望">休暇希望</option>
            <option value="勤務希望">勤務希望</option>
            <option value="その他">その他</option>
          </select>
        </label>

        <label>
          希望日
          <input type="date" name="date" value="${toDateKey()}" required>
        </label>

        <label>
          備考
          <textarea name="note" rows="4"
            placeholder="申請内容を入力してください"></textarea>
        </label>

        <div class="modal-actions">
          <button type="button" class="button secondary" data-close-modal>
            キャンセル
          </button>
          <button type="submit" class="button primary">
            申請する
          </button>
        </div>
      </form>
    `);

    $("#requestForm")?.addEventListener("submit", event => {
      event.preventDefault();

      const form = event.currentTarget;

      const requestType = getValue(form, "requestType");
      const date = getValue(form, "date");
      const note = getValue(form, "note");

      if (!date) {
        showToast("希望日を入力してください。");
        return;
      }

      data.requests.push({
        id: createId(),
        staffId: currentStaff.id,
        staffName: currentStaff.name,
        requestType,
        date,
        note,
        status: "pending",
        createdAt: nowISO()
      });

      closeModal();
      saveData();
      showToast("申請を送信しました。");
    });
  };

  const updateRequestStatus = (requestId, status) => {
    if (!requireAdmin()) return;

    const request = data.requests.find(item => item.id === requestId);

    if (!request) return;

    request.status = status;
    request.updatedAt = nowISO();

    saveData();

    showToast(status === "approved" ? "申請を承認しました。" : "申請を却下しました。");
  };

  /* ---------------------------------------------------------
     9. メッセージ・お知らせ
  --------------------------------------------------------- */

  const renderMessages = () => {
    const container = $("#messagesList") || $("#messagesContent");

    if (!container) return;

    const messages = [...data.messages].sort((a, b) =>
      new Date(b.createdAt) - new Date(a.createdAt)
    );

    container.innerHTML = messages.length
      ? messages.map(message => `
          <div class="message-item">
            <strong>${escapeHtml(message.title)}</strong>
            <p>${escapeHtml(message.body)}</p>
            <small>
              ${escapeHtml(message.authorName || "管理者")}
              ・${formatDate((message.createdAt || "").slice(0, 10))}
            </small>
            ${isAdmin() ? `
              <button class="button small danger"
                data-delete-message="${escapeHtml(message.id)}">
                削除
              </button>
            ` : ""}
          </div>
        `).join("")
      : `<div class="empty-state">お知らせはありません。</div>`;

    const addButton = $("#addMessageButton");

    if (addButton) {
      addButton.hidden = !isAdmin();
    }

    $$("[data-delete-message]", container).forEach(button => {
      button.addEventListener("click", () => {
        deleteMessage(button.dataset.deleteMessage);
      });
    });
  };

  const openMessageForm = () => {
    if (!requireAdmin()) return;

    openModal("お知らせを作成", `
      <form id="messageForm" class="modal-form">
        <label>
          タイトル
          <input type="text" name="title"
            placeholder="お知らせのタイトル" required>
        </label>

        <label>
          内容
          <textarea name="body" rows="6"
            placeholder="お知らせの内容を入力してください"
            required></textarea>
        </label>

        <div class="modal-actions">
          <button type="button" class="button secondary" data-close-modal>
            キャンセル
          </button>
          <button type="submit" class="button primary">
            公開する
          </button>
        </div>
      </form>
    `);

    $("#messageForm")?.addEventListener("submit", event => {
      event.preventDefault();

      const form = event.currentTarget;
      const title = getValue(form, "title");
      const body = getValue(form, "body");

      if (!title || !body) {
        showToast("タイトルと内容を入力してください。");
        return;
      }

      data.messages.push({
        id: createId(),
        title,
        body,
        authorId: currentStaff.id,
        authorName: currentStaff.name,
        createdAt: nowISO()
      });

      closeModal();
      saveData();
      showToast("お知らせを公開しました。");
    });
  };

  const deleteMessage = (messageId) => {
    if (!requireAdmin()) return;

    if (!confirm("このお知らせを削除しますか？")) return;

    data.messages = data.messages.filter(item => item.id !== messageId);

    saveData();
    showToast("お知らせを削除しました。");
  };

  /* ---------------------------------------------------------
     10. 勤怠管理・打刻
  --------------------------------------------------------- */

  const getTodayAttendance = (staffId = currentStaff.id) => {
    return data.attendances.find(item =>
      item.staffId === staffId &&
      item.date === toDateKey()
    );
  };

  const getAttendanceStatusText = (attendance) => {
    if (!attendance) return "未出勤";
    if (attendance.status === "working") return "勤務中";
    if (attendance.status === "break") return "休憩中";
    if (attendance.status === "finished") return "退勤済み";

    return "未出勤";
  };

  const getAttendanceStatusClass = (attendance) => {
    if (!attendance) return "status-inactive";
    if (attendance.status === "working") return "status-active";
    if (attendance.status === "break") return "status-inactive";
    if (attendance.status === "finished") return "status-inactive";

    return "";
  };

  const getBreakSummary = (attendance) => {
    if (!attendance?.breaks?.length) return "0分";

    let total = 0;

    attendance.breaks.forEach(item => {
      if (!item.start || !item.end) return;

      total += Math.max(
        0,
        (new Date(item.end) - new Date(item.start)) / 60000
      );
    });

    return `${Math.round(total)}分`;
  };

  const renderAttendance = () => {
    const attendance = getTodayAttendance();

    const statusElement = $("#attendanceStatus");
    const inElement = $("#attendanceClockIn");
    const outElement = $("#attendanceClockOut");
    const breakStartElement = $("#attendanceBreakStart");
    const breakEndElement = $("#attendanceBreakEnd");

    if (statusElement) {
      statusElement.textContent = getAttendanceStatusText(attendance);
      statusElement.className =
        `status-chip ${getAttendanceStatusClass(attendance)}`;
    }

    if (inElement) {
      inElement.textContent = attendance?.clockIn
        ? formatTime(attendance.clockIn)
        : "--:--";
    }

    if (outElement) {
      outElement.textContent = attendance?.clockOut
        ? formatTime(attendance.clockOut)
        : "--:--";
    }

    const isWorking = attendance?.status === "working";
    const isBreak = attendance?.status === "break";
    const isFinished = attendance?.status === "finished";

    const clockInButton = $("#clockInButton");
    const clockOutButton = $("#clockOutButton");
    const breakStartButton = $("#breakStartButton");
    const breakEndButton = $("#breakEndButton");

    if (clockInButton) {
      clockInButton.disabled = Boolean(attendance);
    }

    if (clockOutButton) {
      clockOutButton.disabled = !isWorking;
    }

    if (breakStartButton) {
      breakStartButton.disabled = !isWorking;
    }

    if (breakEndButton) {
      breakEndButton.disabled = !isBreak;
    }

    const note = $("#attendanceNote");

    if (note) {
      if (!attendance) {
        note.textContent = "出勤時に「出勤」ボタンを押してください。";
      } else if (isWorking) {
        note.textContent = "勤務中です。休憩または退勤を打刻できます。";
      } else if (isBreak) {
        note.textContent = "休憩中です。休憩が終わったら「休憩終了」を押してください。";
      } else if (isFinished) {
        note.textContent = "本日の勤怠は終了しています。";
      }
    }

    const ownHistory = $("#attendanceHistory");

    if (ownHistory) {
      const history = data.attendances
        .filter(item => item.staffId === currentStaff.id)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 10);

      ownHistory.innerHTML = history.length
        ? `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>日付</th>
                  <th>出勤</th>
                  <th>退勤</th>
                  <th>休憩</th>
                  <th>状態</th>
                </tr>
              </thead>
              <tbody>
                ${history.map(item => `
                  <tr>
                    <td>${escapeHtml(item.date)}</td>
                    <td>${formatTime(item.clockIn)}</td>
                    <td>${formatTime(item.clockOut)}</td>
                    <td>${getBreakSummary(item)}</td>
                    <td>${getAttendanceStatusText(item)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `
        : `<div class="empty-state">勤怠履歴はありません。</div>`;
    }

    renderAdminAttendance();
  };

  const renderAdminAttendance = () => {
    const container =
      $("#adminAttendanceList") ||
      $("#attendanceAdminList");

    if (!container) return;

    const adminPanel = $("#adminAttendancePanel");

    if (adminPanel) {
      adminPanel.hidden = !isAdmin();
    }

    if (!isAdmin()) {
      container.innerHTML = "";
      return;
    }

    const todayKey = toDateKey();

    const activeStaffs = data.staffs.filter(staff => staff.active !== false);

    container.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>スタッフ</th>
              <th>出勤</th>
              <th>退勤</th>
              <th>状態</th>
              <th>休憩時間</th>
            </tr>
          </thead>
          <tbody>
            ${activeStaffs.map(staff => {
              const attendance = data.attendances.find(item =>
                item.staffId === staff.id &&
                item.date === todayKey
              );

              return `
                <tr>
                  <td>${escapeHtml(staff.name)}</td>
                  <td>${formatTime(attendance?.clockIn)}</td>
                  <td>${formatTime(attendance?.clockOut)}</td>
                  <td>
                    <span class="status-chip ${getAttendanceStatusClass(attendance)}">
                      ${getAttendanceStatusText(attendance)}
                    </span>
                  </td>
                  <td>${getBreakSummary(attendance)}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
      <p class="attendance-note">
        管理者も打刻できるのはログイン中の本人のみです。
      </p>
    `;
  };

  const punch = (action) => {
    const todayKey = toDateKey();

    let attendance = getTodayAttendance();

    if (action === "in") {
      if (attendance) {
        showToast("本日の出勤記録は既にあります。");
        return;
      }

      attendance = {
        id: createId(),
        staffId: currentStaff.id,
        staffName: currentStaff.name,
        date: todayKey,
        clockIn: nowISO(),
        clockOut: null,
        breaks: [],
        status: "working"
      };

      data.attendances.push(attendance);
    }

    if (!attendance) {
      showToast("先に出勤打刻をしてください。");
      return;
    }

    if (action === "breakStart") {
      if (attendance.status !== "working") {
        showToast("休憩開始できる状態ではありません。");
        return;
      }

      attendance.breaks ||= [];
      attendance.breaks.push({
        start: nowISO(),
        end: null
      });

      attendance.status = "break";
    }

    if (action === "breakEnd") {
      if (attendance.status !== "break") {
        showToast("現在は休憩中ではありません。");
        return;
      }

      const openBreak = [...(attendance.breaks || [])]
        .reverse()
        .find(item => item.start && !item.end);

      if (openBreak) {
        openBreak.end = nowISO();
      }

      attendance.status = "working";
    }

    if (action === "out") {
      if (attendance.status === "break") {
        showToast("先に休憩終了を打刻してください。");
        return;
      }

      if (attendance.status !== "working") {
        showToast("退勤できる状態ではありません。");
        return;
      }

      attendance.clockOut = nowISO();
      attendance.status = "finished";
    }

    saveData();

    const messages = {
      in: "出勤を記録しました。",
      out: "退勤を記録しました。",
      breakStart: "休憩開始を記録しました。",
      breakEnd: "休憩終了を記録しました。"
    };

    showToast(messages[action] || "勤怠を記録しました。");
  };

  /* ---------------------------------------------------------
     11. 設定
  --------------------------------------------------------- */

  const renderSettings = () => {
    const form = $("#settingsForm");

    if (!form) return;

    const organization = data.organization || {};

    const orgName = form.elements.namedItem("orgName");
    const industry = form.elements.namedItem("industry");

    if (orgName) {
      orgName.value = organization.name || data.orgName || "";
    }

    if (industry) {
      industry.value = organization.industry || data.industry || "";
    }

    const accountName = $("#settingsAccountName");
    const accountEmail = $("#settingsAccountEmail");
    const accountRole = $("#settingsAccountRole");

    if (accountName) accountName.textContent = currentStaff.name || "";
    if (accountEmail) accountEmail.textContent = currentStaff.email || "未登録";
    if (accountRole) accountRole.textContent = isAdmin() ? "管理者" : "スタッフ";

    form.querySelectorAll("input, select, textarea").forEach(element => {
      element.disabled = !isAdmin();
    });

    const saveButton = form.querySelector('[type="submit"]');

    if (saveButton) {
      saveButton.hidden = !isAdmin();
    }
  };

  const saveSettings = (event) => {
    event.preventDefault();

    if (!requireAdmin()) return;

    const form = event.currentTarget;

    const name = getValue(form, "orgName");
    const industry = getValue(form, "industry");

    if (!name) {
      showToast("組織名を入力してください。");
      return;
    }

    data.organization ||= {};
    data.organization.name = name;
    data.organization.industry = industry;

    // 旧データ形式との互換性
    data.orgName = name;
    data.industry = industry;

    saveData();

    showToast("設定を保存しました。");
  };

  /* ---------------------------------------------------------
     12. イベント登録
  --------------------------------------------------------- */

  const bindEvents = () => {
    // ページ切り替え
    $$("[data-go]").forEach(button => {
      button.addEventListener("click", () => {
        navigateTo(button.dataset.go);
      });
    });

    // ログアウト
    $("#logoutButton")?.addEventListener("click", () => {
      if (!confirm("ログアウトしますか？")) return;

      if (typeof authLogout === "function") {
        authLogout();
      } else {
        location.href = "login.html";
      }
    });

    // モーダルを閉じる
    $("#modalClose")?.addEventListener("click", closeModal);

    $("#modalBackdrop")?.addEventListener("click", event => {
      if (event.target.id === "modalBackdrop") {
        closeModal();
      }
    });

    document.addEventListener("click", event => {
      const closeButton = event.target.closest("[data-close-modal]");

      if (closeButton) {
        closeModal();
      }
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        closeModal();
      }
    });

    // スタッフ追加
    $("#addStaffButton")?.addEventListener("click", () => {
      openStaffForm();
    });

    // 勤務種類追加
    $("#addTypeButton")?.addEventListener("click", () => {
      openTypeForm();
    });

    // 勤務追加
    $("#addShiftButton")?.addEventListener("click", () => {
      openShiftForm();
    });

    // 申請追加
    $("#addRequestButton")?.addEventListener("click", openRequestForm);

    // メッセージ追加
    $("#addMessageButton")?.addEventListener("click", openMessageForm);

    // 勤務表の表示切り替え
    $("#scheduleMonth")?.addEventListener("change", () => {
      selectedMonth = $("#scheduleMonth").value || currentMonthKey();
      renderSchedule();
    });

    $("#scheduleView")?.addEventListener("change", renderSchedule);
    $("#scheduleStaffFilter")?.addEventListener("change", renderSchedule);

    document.addEventListener("change", event => {
      if (event.target.id === "scheduleDay") {
        renderSchedule();
      }
    });

    // 勤怠打刻
    $("#clockInButton")?.addEventListener("click", () => punch("in"));
    $("#clockOutButton")?.addEventListener("click", () => punch("out"));
    $("#breakStartButton")?.addEventListener("click", () => punch("breakStart"));
    $("#breakEndButton")?.addEventListener("click", () => punch("breakEnd"));

    // 設定保存
    $("#settingsForm")?.addEventListener("submit", saveSettings);

    // 日付表示の更新
    updateClock();
    setInterval(updateClock, 1000);
  };

  /* ---------------------------------------------------------
     13. 全画面更新
  --------------------------------------------------------- */

  const renderAll = () => {
    updateUserInformation();

    renderDashboard();
    renderSchedule();
    renderAttendance();
    renderStaff();
    renderTypes();
    renderRequests();
    renderMessages();
    renderSettings();
  };

  /* ---------------------------------------------------------
     14. 起動
  --------------------------------------------------------- */

  const initialize = () => {
    // 月表示の初期値
    const monthInput = $("#scheduleMonth");

    if (monthInput) {
      monthInput.value = selectedMonth;
    }

    // 初期日付表示
    const todayElement = $("#todayLabel");

    if (todayElement) {
      todayElement.textContent = formatDate(toDateKey(), {
        weekday: true
      });
    }

    bindEvents();
    renderAll();
    navigateTo("dashboard");
  };

  initialize();

})();
