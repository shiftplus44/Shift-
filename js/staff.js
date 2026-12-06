
/* =========================================================
   Shift+ スタッフ管理
   ファイル：js/staff.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "staff") return;

    if (!requireAdmin()) return;

    document.getElementById("staffForm")?.addEventListener("submit", saveStaff);

    renderStaffList();

    document.getElementById("staffCancel")?.addEventListener("click", resetStaffForm);
});


function saveStaff(event) {
    event.preventDefault();

    const data = getAppData();
    const id = document.getElementById("staffId").value;

    const staff = {
        id: id || createId("staff"),
        name: document.getElementById("staffName").value.trim(),
        email: document.getElementById("staffEmail").value.trim().toLowerCase(),
        department: document.getElementById("staffDepartment").value.trim(),
        role: document.getElementById("staffRole").value,
        active: document.getElementById("staffActive").value !== "false"
    };

    if (!staff.name) {
        alert("スタッフ名を入力してください。");
        return;
    }

    const duplicate = data.staffs.some(item =>
        item.email &&
        item.email === staff.email &&
        item.id !== id
    );

    if (staff.email && duplicate) {
        alert("このメールアドレスはすでに登録されています。");
        return;
    }

    if (id) {
        const index = data.staffs.findIndex(item => item.id === id);
        if (index !== -1) {
            data.staffs[index] = {
                ...data.staffs[index],
                ...staff
            };
        }
    } else {
        data.staffs.push(staff);
    }

    saveAppData(data);
    resetStaffForm();
    renderStaffList();
}


function renderStaffList() {
    const container = document.getElementById("staffList");
    if (!container) return;

    const staffs = getAppData().staffs;

    container.innerHTML = `
        <div class="data-table-wrap">
        <table class="data-table">
            <thead>
                <tr>
                    <th>氏名</th>
                    <th>メール</th>
                    <th>部署</th>
                    <th>権限</th>
                    <th>状態</th>
                    <th>操作</th>
                </tr>
            </thead>
            <tbody>
                ${staffs.map(staff => `
                    <tr>
                        <td>${escapeHTML(staff.name)}</td>
                        <td>${escapeHTML(staff.email || "")}</td>
                        <td>${escapeHTML(staff.department || "")}</td>
                        <td>${staff.role === "admin" ? "管理者" : "スタッフ"}</td>
                        <td>${staff.active === false ? "無効" : "有効"}</td>
                        <td>
                            <button class="btn btn-small"
                                data-edit-staff="${escapeHTML(staff.id)}">
                                編集
                            </button>
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
        </div>
    `;

    container.querySelectorAll("[data-edit-staff]").forEach(button => {
        button.addEventListener("click", () => {
            editStaff(button.dataset.editStaff);
        });
    });
}


function editStaff(id) {
    const staff = getStaffById(id);
    if (!staff) return;

    document.getElementById("staffId").value = staff.id;
    document.getElementById("staffName").value = staff.name || "";
    document.getElementById("staffEmail").value = staff.email || "";
    document.getElementById("staffDepartment").value = staff.department || "";
    document.getElementById("staffRole").value = staff.role || "staff";
    document.getElementById("staffActive").value =
        staff.active === false ? "false" : "true";

    document.getElementById("staffFormTitle").textContent = "スタッフを編集";
}


function resetStaffForm() {
    document.getElementById("staffForm")?.reset();
    document.getElementById("staffId").value = "";
    document.getElementById("staffFormTitle").textContent = "スタッフを追加";
}
