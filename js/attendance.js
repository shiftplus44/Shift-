
/* =========================================================
   Shift+ 打刻画面
   ファイル：js/attendance.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "attendance") return;

    const current = getCurrentStaff();

    if (!current) return;

    const name = document.getElementById("attendanceStaffName");
    if (name) name.textContent = current.name;

    document.getElementById("clockInButton")
        ?.addEventListener("click", clockIn);

    document.getElementById("clockOutButton")
        ?.addEventListener("click", clockOut);

    document.getElementById("breakStartButton")
        ?.addEventListener("click", startBreak);

    document.getElementById("breakEndButton")
        ?.addEventListener("click", endBreak);

    renderAttendanceStatus();
});


function getTodayAttendance() {
    const data = getAppData();
    const staffId = getSession();
    const today = getTodayString();

    let record = data.attendance.find(item =>
        item.staffId === staffId &&
        item.date === today
    );

    return record || null;
}


function saveAttendanceRecord(record) {
    const data = getAppData();
    const index = data.attendance.findIndex(item => item.id === record.id);

    if (index >= 0) {
        data.attendance[index] = record;
    } else {
        data.attendance.push(record);
    }

    saveAppData(data);
}


function clockIn() {
    let record = getTodayAttendance();

    if (record?.clockIn) {
        alert("すでに出勤打刻されています。");
        return;
    }

    const now = new Date();

    record = {
        id: createId("attendance"),
        staffId: getSession(),
        date: getTodayString(),
        clockIn: now.toISOString(),
        clockOut: null,
        breaks: [],
        status: "working"
    };

    saveAttendanceRecord(record);
    renderAttendanceStatus();
}


function clockOut() {
    const record = getTodayAttendance();

    if (!record?.clockIn) {
        alert("先に出勤打刻をしてください。");
        return;
    }

    if (record.clockOut) {
        alert("すでに退勤打刻されています。");
        return;
    }

    if (record.breaks?.some(item => item.start && !item.end)) {
        alert("休憩中です。先に休憩終了を打刻してください。");
        return;
    }

    record.clockOut = new Date().toISOString();
    record.status = "finished";

    saveAttendanceRecord(record);
    renderAttendanceStatus();
}


function startBreak() {
    const record = getTodayAttendance();

    if (!record?.clockIn || record.clockOut) {
        alert("出勤後に休憩を開始してください。");
        return;
    }

    if (!record.breaks) record.breaks = [];

    if (record.breaks.some(item => item.start && !item.end)) {
        alert("すでに休憩中です。");
        return;
    }

    record.breaks.push({
        id: createId("break"),
        start: new Date().toISOString(),
        end: null
    });

    saveAttendanceRecord(record);
    renderAttendanceStatus();
}


function endBreak() {
    const record = getTodayAttendance();

    if (!record) return;

    const activeBreak = [...(record.breaks || [])]
        .reverse()
        .find(item => item.start && !item.end);

    if (!activeBreak) {
        alert("開始中の休憩がありません。");
        return;
    }

    activeBreak.end = new Date().toISOString();

    saveAttendanceRecord(record);
    renderAttendanceStatus();
}


function renderAttendanceStatus() {
    const record = getTodayAttendance();

    const status = document.getElementById("attendanceStatus");
    const clockInButton = document.getElementById("clockInButton");
    const clockOutButton = document.getElementById("clockOutButton");
    const breakStartButton = document.getElementById("breakStartButton");
    const breakEndButton = document.getElementById("breakEndButton");

    const started = !!record?.clockIn;
    const finished = !!record?.clockOut;
    const onBreak = !!record?.breaks?.some(item => item.start && !item.end);

    if (status) {
        status.textContent = finished
            ? "退勤済み"
            : onBreak
                ? "休憩中"
                : started
                    ? "勤務中"
                    : "未出勤";
    }

    if (clockInButton) clockInButton.disabled = started;
    if (clockOutButton) clockOutButton.disabled = !started || finished;
    if (breakStartButton) breakStartButton.disabled = !started || finished || onBreak;
    if (breakEndButton) breakEndButton.disabled = !onBreak;

    const inTime = document.getElementById("attendanceClockIn");
    const outTime = document.getElementById("attendanceClockOut");

    if (inTime) {
        inTime.textContent = record?.clockIn
            ? new Date(record.clockIn).toLocaleTimeString("ja-JP", {
                hour: "2-digit", minute: "2-digit"
            })
            : "--:--";
    }

    if (outTime) {
        outTime.textContent = record?.clockOut
            ? new Date(record.clockOut).toLocaleTimeString("ja-JP", {
                hour: "2-digit", minute: "2-digit"
            })
            : "--:--";
    }
}
