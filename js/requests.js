
/* =========================================================
   Shift+ 勤務希望
   ファイル：js/requests.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "requests") return;

    const form = document.getElementById("requestForm");

    form?.addEventListener("submit", event => {
        event.preventDefault();

        const data = getAppData();

        const request = {
            id: createId("request"),
            staffId: getSession(),
            date: document.getElementById("requestDate").value,
            type: document.getElementById("requestType").value,
            memo: document.getElementById("requestMemo").value.trim(),
            status: "pending",
            createdAt: new Date().toISOString()
        };

        if (!request.date || !request.type) {
            alert("希望日と希望内容を入力してください。");
            return;
        }

        data.requests.push(request);
        saveAppData(data);

        form.reset();
        alert("勤務希望を登録しました。");
        renderRequests();
    });

    renderRequests();
});


function renderRequests() {
    const container = document.getElementById("requestList");
    if (!container) return;

    const data = getAppData();
    const current = getCurrentStaff();
    const admin = isAdmin();

    const requests = [...data.requests]
        .filter(request => admin || request.staffId === current?.id)
        .sort((a, b) => a.date.localeCompare(b.date));

    if (!requests.length) {
        container.innerHTML = `<div class="empty-state">勤務希望はありません。</div>`;
        return;
    }

    container.innerHTML = requests.map(request => {
        const staff = getStaffById(request.staffId);

        return `
            <div class="list-row">
                <div class="list-row-main">
                    <strong>${escapeHTML(staff?.name || "スタッフ")}</strong>
                    <span>${escapeHTML(formatDate(request.date))} ・ ${escapeHTML(request.type)}</span>
                    <small>${escapeHTML(request.memo || "")}</small>
                </div>
                <div>
                    <span class="status-label">${escapeHTML(request.status || "pending")}</span>
                    ${admin ? `
                        <button class="btn btn-small"
                            data-approve="${escapeHTML(request.id)}">
                            承認
                        </button>
                        <button class="btn btn-small btn-danger"
                            data-reject="${escapeHTML(request.id)}">
                            却下
                        </button>
                    ` : ""}
                </div>
            </div>
        `;
    }).join("");

    container.querySelectorAll("[data-approve]").forEach(button => {
        button.addEventListener("click", () => {
            updateRequestStatus(button.dataset.approve, "approved");
        });
    });

    container.querySelectorAll("[data-reject]").forEach(button => {
        button.addEventListener("click", () => {
            updateRequestStatus(button.dataset.reject, "rejected");
        });
    });
}


function updateRequestStatus(id, status) {
    const data = getAppData();
    const request = data.requests.find(item => item.id === id);

    if (!request) return;

    request.status = status;
    request.updatedAt = new Date().toISOString();

    saveAppData(data);
    renderRequests();
}
