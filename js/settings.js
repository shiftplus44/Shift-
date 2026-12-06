
/* =========================================================
   Shift+ 設定
   ファイル：js/settings.js
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "settings") return;

    if (!requireAdmin()) return;

    loadSettings();

    document.getElementById("settingsForm")
        ?.addEventListener("submit", saveSettings);
});


function loadSettings() {
    const data = getAppData();

    const organizationName =
        document.getElementById("settingOrganizationName");

    const start =
        document.getElementById("settingWorkStart");

    const end =
        document.getElementById("settingWorkEnd");

    if (organizationName) {
        organizationName.value = data.organization?.name || "";
    }

    if (start) {
        start.value = data.settings?.workStart || "00:00";
    }

    if (end) {
        end.value = data.settings?.workEnd || "24:00";
    }
}


function saveSettings(event) {
    event.preventDefault();

    const data = getAppData();

    const name =
        document.getElementById("settingOrganizationName").value.trim();

    const start =
        document.getElementById("settingWorkStart").value;

    const end =
        document.getElementById("settingWorkEnd").value;

    if (!name) {
        alert("事業所名を入力してください。");
        return;
    }

    data.organization = {
        ...data.organization,
        name
    };

    data.settings = {
        ...data.settings,
        workStart: start,
        workEnd: end
    };

    saveAppData(data);

    alert("設定を保存しました。");
}
