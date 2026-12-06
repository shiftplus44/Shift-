
/* =========================================================
   Shift+ 勤怠一覧
   ファイル：js/attendance-list.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "attendance-list") return;

    if (!requireAdmin()) return;

    const dateInput = document.getElementById("attendanceDate");
    if (dateInput) {
        dateInput.value = getTodayString();
        dateInput.addEventListener("change", renderAttendanceList);
    }

    document.getElementById("attendanceExport")
        ?.addEventListener("click", exportAttendanceCSV);

    renderAttendanceList();
});


function renderAttendanceList() {
    const date = document.getElementById("attendanceDate")?.value;
    const container = document.getElementById("attendanceList");

    if (!container || !date) return;

    const data = getAppData();
    const staffs = getActiveStaffs();

    const records = data.attendance.filter(item => item.date === date);

    container.innerHTML = `
        <div class="data-table-wrap">
        <table class="data-table">
            <thead>
                <tr>
                    <th>スタッフ</th>
                    <th>出勤</th>
                    <th>退勤</th>
                    <th>休憩</th>
                    <th>状態</th>
                </tr>
            </thead>
            <tbody>
                ${staffs.map(staff => {
                    const record = records.find(item => item.staffId === staff.id);
                    const breaks = record?.breaks || [];

                    const breakText = breaks.map(item => {
                        const start = item.start
                            ? new Date(item.start).toLocaleTimeString("ja-JP", {
                                hour: "2-digit", minute: "2-digit"
                            })
                            : "--:--";

                        const end = item.end
                            ? new Date(item.end).toLocaleTimeString("ja-JP", {
                                hour: "2-digit", minute: "2-digit"
                            })
                            : "休憩中";

                        return `${start}〜${end}`;
                    }).join(" / ") || "－";

                    const clockIn = record?.clockIn
                        ? new Date(record.clockIn).toLocaleTimeString("ja-JP", {
                            hour: "2-digit", minute: "2-digit"
                        })
                        : "－";

                    const clockOut = record?.clockOut
                        ? new Date(record.clockOut).toLocaleTimeString("ja-JP", {
                            hour: "2-digit", minute: "2-digit"
                        })
                        : "－";

                    const status = record?.clockOut
                        ? "退勤済み"
                        : record?.clockIn
                            ? "勤務中"
                            : "未打刻";

                    return `
                        <tr>
                            <td>${escapeHTML(staff.name)}</td>
                            <td>${clockIn}</td>
                            <td>${clockOut}</td>
                            <td>${escapeHTML(breakText)}</td>
                            <td>${status}</td>
                        </tr>
                    `;
                }).join("")}
            </tbody>
        </table>
        </div>
    `;
}


function exportAttendanceCSV() {
    const date = document.getElementById("attendanceDate")?.value;
    if (!date) return;

    const data = getAppData();
    const staffs = getActiveStaffs();

    const rows = [
        ["日付", "スタッフ", "出勤", "退勤", "状態"]
    ];

    staffs.forEach(staff => {
        const record = data.attendance.find(item =>
            item.staffId === staff.id && item.date === date
        );

        const time = value => value
            ? new Date(value).toLocaleTimeString("ja-JP", {
                hour: "2-digit", minute: "2-digit"
            })
            : "";

        rows.push([
            date,
            staff.name,
            time(record?.clockIn),
            time(record?.clockOut),
            record?.clockOut ? "退勤済み" : record?.clockIn ? "勤務中" : "未打刻"
        ]);
    });

    const csv = "\uFEFF" + rows.map(row =>
        row.map(value =>
            `"${String(value).replace(/"/g, '""')}"`
        ).join(",")
    ).join("\r\n");

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `勤怠一覧_${date}.csv`;
    link.click();

    URL.revokeObjectURL(url);
}
