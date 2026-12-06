
/* =========================================================
   Shift+ 日別勤務表
   ファイル：js/daily.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "daily") return;

    const dateInput = document.getElementById("dailyDate");
    if (!dateInput) return;

    dateInput.value = getTodayString();
    dateInput.addEventListener("change", renderDailyTimeline);

    document.getElementById("dailyPrevious")?.addEventListener("click", () => {
        changeDailyDate(-1);
    });

    document.getElementById("dailyNext")?.addEventListener("click", () => {
        changeDailyDate(1);
    });

    renderDailyTimeline();
});


function changeDailyDate(amount) {
    const input = document.getElementById("dailyDate");
    if (!input?.value) return;

    const date = new Date(`${input.value}T00:00:00`);
    date.setDate(date.getDate() + amount);

    input.value = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");

    renderDailyTimeline();
}


function renderDailyTimeline() {
    const date = document.getElementById("dailyDate")?.value;
    const container = document.getElementById("dailyTimeline");

    if (!container || !date) return;

    const staffs = getActiveStaffs();
    const shifts = getShiftsByDate(date);

    const startHour = 0;
    const endHour = 24;
    const totalMinutes = (endHour - startHour) * 60;

    let html = `
        <div class="timeline-scroll">
        <div class="daily-timeline">
            <div class="timeline-header">
                <div class="timeline-staff-label">スタッフ</div>
                <div class="timeline-hours">
    `;

    for (let hour = startHour; hour <= endHour; hour += 2) {
        html += `<span>${String(hour).padStart(2, "0")}:00</span>`;
    }

    html += `
                </div>
            </div>
    `;

    staffs.forEach(staff => {
        const shift = shifts.find(item => item.staffId === staff.id);

        html += `
            <div class="timeline-row">
                <div class="timeline-staff-label">
                    ${escapeHTML(staff.name)}
                </div>
                <div class="timeline-track">
        `;

        if (shift && shift.start && shift.end) {
            const start = timeToMinutes(shift.start);
            let end = timeToMinutes(shift.end);

            if (end <= start) end += 24 * 60;

            const left = Math.max(0, start) / totalMinutes * 100;
            const width = Math.max(0, Math.min(end, totalMinutes) - Math.max(start, 0))
                / totalMinutes * 100;

            const type = getShiftTypeById(shift.shiftTypeId);
            const color = type?.color || shift.color || "#4385e8";

            html += `
                <button class="timeline-bar"
                    data-edit-shift="${escapeHTML(shift.id)}"
                    style="left:${left}%;width:${width}%;background:${escapeHTML(color)}"
                    title="${escapeHTML(type?.name || shift.name || "勤務")}">
                    ${escapeHTML(type?.name || shift.name || "勤務")}
                    <small>${escapeHTML(shift.start)}〜${escapeHTML(shift.end)}</small>
                </button>
            `;
        }

        html += `
                </div>
            </div>
        `;
    });

    html += `</div></div>`;

    container.innerHTML = html;

    container.querySelectorAll("[data-edit-shift]").forEach(button => {
        button.addEventListener("click", () => {
            location.href =
                `shift-edit.html?id=${encodeURIComponent(button.dataset.editShift)}`;
        });
    });
}
