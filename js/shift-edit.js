
/* =========================================================
   Shift+ 勤務登録・編集
   ファイル：js/shift-edit.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "shift-edit") return;

    const params = new URLSearchParams(location.search);
    const shiftId = params.get("id");
    const staffId = params.get("staffId");
    const date = params.get("date");

    const form = document.getElementById("shiftEditForm");
    const staffSelect = document.getElementById("shiftStaff");
    const typeSelect = document.getElementById("shiftType");

    if (!form || !staffSelect || !typeSelect) return;

    staffSelect.innerHTML = getActiveStaffs().map(staff => `
        <option value="${escapeHTML(staff.id)}">
            ${escapeHTML(staff.name)}
        </option>
    `).join("");

    typeSelect.innerHTML = `
        <option value="">勤務形態を選択</option>
        ${getAppData().shiftTypes.map(type => `
            <option value="${escapeHTML(type.id)}">
                ${escapeHTML(type.name)}
            </option>
        `).join("")}
    `;

    const shift = shiftId
        ? getAppData().shifts.find(item => item.id === shiftId)
        : null;

    if (shift) {
        document.getElementById("shiftEditTitle").textContent = "勤務を編集";
        staffSelect.value = shift.staffId;
        typeSelect.value = shift.shiftTypeId || "";
        document.getElementById("shiftDate").value = shift.date;
        document.getElementById("shiftStart").value = shift.start || "";
        document.getElementById("shiftEnd").value = shift.end || "";
        document.getElementById("shiftBreak").value = shift.breakMinutes || 0;
        document.getElementById("shiftMemo").value = shift.memo || "";
    } else {
        document.getElementById("shiftEditTitle").textContent = "勤務を登録";
        staffSelect.value = staffId || getSession() || "";
        document.getElementById("shiftDate").value = date || getTodayString();
        document.getElementById("shiftBreak").value = 0;
    }

    typeSelect.addEventListener("change", () => {
        const selected = getShiftTypeById(typeSelect.value);
        if (!selected) return;

        document.getElementById("shiftStart").value = selected.start || "";
        document.getElementById("shiftEnd").value = selected.end || "";
        document.getElementById("shiftBreak").value =
            selected.breakMinutes || 0;
    });

    form.addEventListener("submit", event => {
        event.preventDefault();

        const input = {
            staffId: staffSelect.value,
            shiftTypeId: typeSelect.value,
            date: document.getElementById("shiftDate").value,
            start: document.getElementById("shiftStart").value,
            end: document.getElementById("shiftEnd").value,
            breakMinutes: Number(document.getElementById("shiftBreak").value || 0),
            memo: document.getElementById("shiftMemo").value.trim()
        };

        if (!input.staffId || !input.date || !input.shiftTypeId) {
            alert("スタッフ・日付・勤務形態を入力してください。");
            return;
        }

        if (input.breakMinutes < 0 || input.breakMinutes > 1440) {
            alert("休憩時間を確認してください。");
            return;
        }

        if (shiftId) {
            updateShift(shiftId, input);
        } else {
            addShift(input);
        }

        alert("勤務を保存しました。");
        location.href = "shifts.html";
    });

    document.getElementById("deleteShift")?.addEventListener("click", () => {
        if (!shiftId) return;

        if (!confirm("この勤務を削除しますか？")) return;

        deleteShift(shiftId);
        location.href = "shifts.html";
    });
});
