
/* =========================================================
   Shift+ 全体勤務表
   ファイル：js/shifts.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "shifts") return;

    const monthInput = document.getElementById("shiftMonth");
    const tableContainer = document.getElementById("shiftTable");

    if (!tableContainer) return;

    if (monthInput) {
        monthInput.value = getCurrentMonthString();
        monthInput.addEventListener("change", renderShiftTable);
    }

    const previous = document.getElementById("previousMonth");
    const next = document.getElementById("nextMonth");

    previous?.addEventListener("click", () => changeShiftMonth(-1));
    next?.addEventListener("click", () => changeShiftMonth(1));

    renderShiftTable();
});


function changeShiftMonth(amount) {
    const input = document.getElementById("shiftMonth");
    if (!input) return;

    const [year, month] = input.value.split("-").map(Number);
    const date = new Date(year, month - 1 + amount, 1);

    input.value =
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

    renderShiftTable();
}


function renderShiftTable() {
    const container = document.getElementById("shiftTable");
    const monthInput = document.getElementById("shiftMonth");

    if (!container || !monthInput?.value) return;

    const month = monthInput.value;
    const days = getDaysInMonth(month);
    const staffs = getActiveStaffs();
    const shifts = getShiftsByMonth(month);

    let html = `
        <div class="schedule-table-wrap">
        <table class="schedule-table">
        <thead>
        <tr>
            <th class="staff-name-cell">スタッフ</th>
    `;

    for (let day = 1; day <= days; day++) {
        const date = `${month}-${String(day).padStart(2, "0")}`;
        const weekday = getWeekday(date);

        html += `
            <th class="schedule-date">
                ${day}
                <small>${weekday}</small>
            </th>
        `;
    }

    html += `</tr></thead><tbody>`;

    staffs.forEach(staff => {
        html += `
            <tr>
                <th class="staff-name-cell">
                    ${escapeHTML(staff.name)}
                </th>
        `;

        for (let day = 1; day <= days; day++) {
            const date = `${month}-${String(day).padStart(2, "0")}`;

            const shift = shifts.find(item =>
                item.staffId === staff.id &&
                item.date === date
            );

            const type = shift
                ? getShiftTypeById(shift.shiftTypeId)
                : null;

            const color = type?.color || shift?.color || "#e8eef7";

            html += `
                <td class="schedule-cell"
                    data-staff-id="${escapeHTML(staff.id)}"
                    data-date="${date}"
                    style="${shift ? `background:${escapeHTML(color)};` : ""}">
                    ${
                        shift
                        ? `<button class="schedule-tag"
                            data-edit-shift="${escapeHTML(shift.id)}">
                            ${escapeHTML(type?.name || shift.name || "勤務")}
                           </button>`
                        : `<button class="schedule-empty"
                            data-new-staff="${escapeHTML(staff.id)}"
                            data-new-date="${date}"
                            aria-label="${escapeHTML(staff.name)} ${date} の勤務を追加">＋</button>`
                    }
                </td>
            `;
        }

        html += `</tr>`;
    });

    html += `</tbody></table></div>`;

    container.innerHTML = html;

    container.querySelectorAll("[data-edit-shift]").forEach(button => {
        button.addEventListener("click", () => {
            location.href =
                `shift-edit.html?id=${encodeURIComponent(button.dataset.editShift)}`;
        });
    });

    container.querySelectorAll("[data-new-staff]").forEach(button => {
        button.addEventListener("click", () => {
            location.href =
                `shift-edit.html?staffId=${encodeURIComponent(button.dataset.newStaff)}&date=${encodeURIComponent(button.dataset.newDate)}`;
        });
    });
}
