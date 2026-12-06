
/* =========================================================
   Shift+ 勤務形態管理
   ファイル：js/shift-types.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "shift-types") return;

    if (!requireAdmin()) return;

    document.getElementById("shiftTypeForm")
        ?.addEventListener("submit", saveShiftType);

    document.getElementById("shiftTypeCancel")
        ?.addEventListener("click", resetShiftTypeForm);

    renderShiftTypes();
});


function saveShiftType(event) {
    event.preventDefault();

    const data = getAppData();
    const id = document.getElementById("shiftTypeId").value;

    const type = {
        id: id || createId("type"),
        name: document.getElementById("shiftTypeName").value.trim(),
        start: document.getElementById("shiftTypeStart").value,
        end: document.getElementById("shiftTypeEnd").value,
        breakMinutes: Number(
            document.getElementById("shiftTypeBreak").value || 0
        ),
        color: document.getElementById("shiftTypeColor").value || "#4385e8",
        countAsWork: document.getElementById("shiftTypeCount").checked
    };

    if (!type.name) {
        alert("勤務形態名を入力してください。");
        return;
    }

    if (type.breakMinutes < 0 || type.breakMinutes > 1440) {
        alert("休憩時間を確認してください。");
        return;
    }

    if (id) {
        const index = data.shiftTypes.findIndex(item => item.id === id);
        if (index !== -1) data.shiftTypes[index] = type;
    } else {
        data.shiftTypes.push(type);
    }

    saveAppData(data);
    resetShiftTypeForm();
    renderShiftTypes();
}


function renderShiftTypes() {
    const container = document.getElementById("shiftTypeList");
    if (!container) return;

    const types = getAppData().shiftTypes;

    container.innerHTML = types.map(type => `
        <div class="list-row">
            <div class="list-row-main">
                <strong>
                    <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${escapeHTML(type.color || "#4385e8")}"></span>
                    ${escapeHTML(type.name)}
                </strong>
                <span>
                    ${escapeHTML(type.start || "--:--")}
                    〜
                    ${escapeHTML(type.end || "--:--")}
                    ・休憩${Number(type.breakMinutes || 0)}分
                </span>
                <small>${type.countAsWork === false ? "勤務時間に集計しない" : "勤務時間に集計する"}</small>
            </div>
            <div>
                <button class="btn btn-small"
                    data-edit-type="${escapeHTML(type.id)}">編集</button>
                <button class="btn btn-small btn-danger"
                    data-delete-type="${escapeHTML(type.id)}">削除</button>
            </div>
        </div>
    `).join("");

    container.querySelectorAll("[data-edit-type]").forEach(button => {
        button.addEventListener("click", () => {
            editShiftType(button.dataset.editType);
        });
    });

    container.querySelectorAll("[data-delete-type]").forEach(button => {
        button.addEventListener("click", () => {
            deleteShiftType(button.dataset.deleteType);
        });
    });
}


function editShiftType(id) {
    const type = getShiftTypeById(id);
    if (!type) return;

    document.getElementById("shiftTypeId").value = type.id;
    document.getElementById("shiftTypeName").value = type.name || "";
    document.getElementById("shiftTypeStart").value = type.start || "";
    document.getElementById("shiftTypeEnd").value = type.end || "";
    document.getElementById("shiftTypeBreak").value = type.breakMinutes || 0;
    document.getElementById("shiftTypeColor").value = type.color || "#4385e8";
    document.getElementById("shiftTypeCount").checked =
        type.countAsWork !== false;

    document.getElementById("shiftTypeFormTitle").textContent = "勤務形態を編集";
}


function deleteShiftType(id) {
    const data = getAppData();

    const used = data.shifts.some(shift => shift.shiftTypeId === id);

    if (used) {
        alert("この勤務形態は勤務表で使用中のため削除できません。");
        return;
    }

    if (!confirm("この勤務形態を削除しますか？")) return;

    data.shiftTypes = data.shiftTypes.filter(type => type.id !== id);
    saveAppData(data);
    renderShiftTypes();
}


function resetShiftTypeForm() {
    document.getElementById("shiftTypeForm")?.reset();
    document.getElementById("shiftTypeId").value = "";
    document.getElementById("shiftTypeFormTitle").textContent = "勤務形態を追加";
}
