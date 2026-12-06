
/* =========================================================
   Shift+ 個人別勤務表
   ファイル：js/personal.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "personal") return;

    const staffSelect = document.getElementById("personalStaff");
    const monthInput = document.getElementById("personalMonth");

    if (!staffSelect) return;

    staffSelect.innerHTML = `
        <option value="">スタッフを選択してください</option>
        ${getActiveStaffs().map(staff => `
            <option value="${escapeHTML(staff.id)}">
                ${escapeHTML(staff.name)}
            </option>
        `).join("")}
    `;

    monthInput.value = getCurrentMonthString();

    staffSelect.addEventListener("change", renderPersonalSchedule);
    monthInput.addEventListener("change", renderPersonalSchedule);

    const session = getSession();
    const current = getCurrentStaff();

    if (current && current.role !== "admin") {
        staffSelect.value = current.id;
        staffSelect.disabled = true;
    } else if (session) {
        staffSelect.value = session;
    }

    renderPersonalSchedule();
});


function renderPersonalSchedule() {
    const staffId = document.getElementById("personalStaff")?.value;
    const month = document.getElementById("personalMonth")?.value;
    const container = document.getElementById("personalSchedule");

    if (!container || !month) return;

    if (!staffId) {
        container.innerHTML = `
            <div class="empty-state">スタッフを選択してください。</div>
        `;
        return;
    }

    const staff = getStaffById(staffId);
    const shifts = getShiftsByStaff(staffId)
        .filter(shift => shift.date?.startsWith(month))
        .sort((a, b) => a.date.localeCompare(b.date));

    if (!staff) {
        container.innerHTML = `<div class="empty-state">スタッフが見つかりません。</div>`;
        return;
    }

    const totalMinutes = shifts.reduce((sum, shift) => {
        return sum + calculateWorkMinutes(
            shift.start,
            shift.end,
            Number(shift.breakMinutes || 0)
        );
    }, 0);

    let html = `
        <div class="content-card">
            <h3>${escapeHTML(staff.name)} さんの勤務</h3>
            <p>勤務登録：${shifts.length}件</p>
            <p>予定勤務時間：${formatMinutes(totalMinutes)}</p>
        </div>

        <div class="content-card">
        <div class="data-table-wrap">
        <table class="data-table">
        <thead>
            <tr>
                <th>日付</th>
                <th>勤務形態</th>
                <th>開始</th>
                <th>終了</th>
                <th>休憩</th>
                <th>操作</th>
            </tr>
        </thead>
        <tbody>
    `;

    if (shifts.length === 0) {
        html += `<tr><td colspan="6">勤務予定はありません。</td></tr>`;
    } else {
        shifts.forEach(shift => {
            const type = getShiftTypeById(shift.shiftTypeId);

            html += `
                <tr>
                    <td>${escapeHTML(formatDate(shift.date))}</td>
                    <td>${escapeHTML(type?.name || shift.name || "勤務")}</td>
                    <td>${escapeHTML(shift.start || "--:--")}</td>
                    <td>${escapeHTML(shift.end || "--:--")}</td>
                    <td>${Number(shift.breakMinutes || 0)}分</td>
                    <td>
                        <a href="shift-edit.html?id=${encodeURIComponent(shift.id)}">
                            編集
                        </a>
                    </td>
                </tr>
            `;
        });
    }

    html += `</tbody></table></div></div>`;

    container.innerHTML = html;
}
