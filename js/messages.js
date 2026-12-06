
/* =========================================================
   Shift+ 連絡・お知らせ
   ファイル：js/messages.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "messages") return;

    const form = document.getElementById("messageForm");

    form?.addEventListener("submit", event => {
        event.preventDefault();

        const title = document.getElementById("messageTitle").value.trim();
        const body = document.getElementById("messageBody").value.trim();
        const target = document.getElementById("messageTarget").value;

        if (!title || !body) {
            alert("タイトルと内容を入力してください。");
            return;
        }

        const data = getAppData();

        data.messages.push({
            id: createId("message"),
            title,
            body,
            target: target || "all",
            staffId: getSession(),
            pinned: document.getElementById("messagePinned")?.checked || false,
            readBy: [],
            createdAt: new Date().toISOString()
        });

        saveAppData(data);

        form.reset();
        renderMessages();
    });

    renderMessages();
});


function renderMessages() {
    const container = document.getElementById("messageList");
    if (!container) return;

    const data = getAppData();
    const current = getCurrentStaff();

    const messages = [...data.messages]
        .filter(message =>
            message.target === "all" ||
            message.target === current?.id ||
            message.target === current?.department
        )
        .sort((a, b) => {
            if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });

    if (!messages.length) {
        container.innerHTML = `<div class="empty-state">連絡はありません。</div>`;
        return;
    }

    container.innerHTML = messages.map(message => {
        const author = getStaffById(message.staffId);
        const read = (message.readBy || []).includes(current?.id);

        return `
            <article class="content-card">
                <div class="list-row-main">
                    <strong>
                        ${message.pinned ? "📌 " : ""}
                        ${escapeHTML(message.title)}
                    </strong>
                    <small>
                        ${escapeHTML(author?.name || "管理者")}
                        ・${escapeHTML(message.createdAt?.slice(0, 16).replace("T", " ") || "")}
                    </small>
                </div>
                <p>${escapeHTML(message.body).replace(/\n/g, "<br>")}</p>
                <small>${read ? "既読" : "未読"}</small>
                <button class="btn btn-small"
                    data-read-message="${escapeHTML(message.id)}">
                    既読にする
                </button>
                ${isAdmin() ? `
                    <button class="btn btn-small btn-danger"
                        data-delete-message="${escapeHTML(message.id)}">
                        削除
                    </button>
                ` : ""}
            </article>
        `;
    }).join("");

    container.querySelectorAll("[data-read-message]").forEach(button => {
        button.addEventListener("click", () => {
            markMessageRead(button.dataset.readMessage);
        });
    });

    container.querySelectorAll("[data-delete-message]").forEach(button => {
        button.addEventListener("click", () => {
            deleteMessage(button.dataset.deleteMessage);
        });
    });
}


function markMessageRead(id) {
    const data = getAppData();
    const message = data.messages.find(item => item.id === id);
    const staffId = getSession();

    if (!message || !staffId) return;

    if (!message.readBy) message.readBy = [];

    if (!message.readBy.includes(staffId)) {
        message.readBy.push(staffId);
    }

    saveAppData(data);
    renderMessages();
}


function deleteMessage(id) {
    if (!confirm("この連絡を削除しますか？")) return;

    const data = getAppData();
    data.messages = data.messages.filter(item => item.id !== id);

    saveAppData(data);
    renderMessages();
}
