
/* =========================================================
   Shift+ ダッシュボード
   ファイル：js/dashboard.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "dashboard") return;

    const data = getAppData();
    const today = getTodayString();
    const month = getCurrentMonthString();

    const staffs = getActiveStaffs();
    const todayShifts = getShiftsByDate(today);
    const monthShifts = getShiftsByMonth(month);

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    setText("dashboardDate", formatDate(today));
    setText("staffCount", staffs.length);
    setText("todayShiftCount", todayShifts.length);
    setText("monthShiftCount", monthShifts.length);

    const organizationName =
        document.getElementById("dashboardOrganization");

    if (organizationName) {
        organizationName.textContent =
            data.organization?.name || "Shift+";
    }

    renderTodayShifts(todayShifts);
    renderDashboardMessages(data.messages || []);
    renderDashboardStats(monthShifts);
});


function renderTodayShifts(shifts) {
    const container = document.getElementById("todayShiftList");
    if (!container) return;

    if (shifts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                今日の勤務予定はありません。
            </div>
        `;
        return;
    }

    container.innerHTML = shifts.map(shift => {
        const staff = getStaffById(shift.staffId);
        const type = getShiftTypeById(shift.shiftTypeId);

        return `
            <div class="list-row">
                <div class="list-row-main">
                    <strong>${escapeHTML(staff?.name || "不明")}</strong>
                    <span>${escapeHTML(type?.name || shift.name || "勤務")}</span>
                </div>
                <div class="list-row-time">
                    ${escapeHTML(shift.start || "--:--")}
                    〜
                    ${escapeHTML(shift.end || "--:--")}
                </div>
            </div>
        `;
    }).join("");
}


function renderDashboardMessages(messages) {
    const container = document.getElementById("dashboardMessages");
    if (!container) return;

    const latest = [...messages]
        .sort((a, b) =>
            new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        )
        .slice(0, 5);

    if (latest.length === 0) {
        container.innerHTML = `
            <div class="empty-state">お知らせはありません。</div>
        `;
        return;
    }

    container.innerHTML = latest.map(message => `
        <div class="list-row">
            <div class="list-row-main">
                <strong>${escapeHTML(message.title || "お知らせ")}</strong>
                <span>${escapeHTML(message.body || message.content || "")}</span>
            </div>
            <small>${escapeHTML(message.createdAt?.slice(0, 10) || "")}</small>
        </div>
    `).join("");
}


function renderDashboardStats(shifts) {
    const container = document.getElementById("dashboardStats");
    if (!container) return;

    const totalMinutes = shifts.reduce((sum, shift) => {
        return sum + calculateWorkMinutes(
            shift.start,
            shift.end,
            Number(shift.breakMinutes || 0)
        );
    }, 0);

    container.innerHTML = `
        <div class="stat-card">
            <span>月間勤務登録数</span>
            <strong>${shifts.length}</strong>
            <small>件</small>
        </div>
        <div class="stat-card">
            <span>月間予定勤務時間</span>
            <strong>${formatMinutes(totalMinutes)}</strong>
        </div>
    `;
}
