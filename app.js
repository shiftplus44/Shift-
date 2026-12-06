
"use strict";

if (!authRequireLogin()) {
  throw new Error("ログインが必要です。");
}

let organization = authGetOrganization();
let currentStaff = authGetCurrentStaff();
let selectedMonth = new Date().toISOString().slice(0, 7);
let selectedScheduleView = "month-all";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

function saveData() {
  authSaveOrganization(organization);
  organization = authGetOrganization();
  currentStaff = authGetCurrentStaff();
}

function uid() {
  return "id_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function nowTime() {
  return new Date().toISOString();
}

function timeText(value) {
  if (!value) return "－";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit"});
}

function dateText(value) {
  if (!value) return "";
  const d = new Date(value + "T00:00:00");
  return `${d.getMonth()+1}/${d.getDate()}（${["日","月","火","水","木","金","土"][d.getDay()]}）`;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2400);
}

function openModal(title, html) {
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;
  $("#modalBackdrop").classList.add("open");
}

function closeModal() {
  $("#modalBackdrop").classList.remove("open");
  $("#modalBody").innerHTML = "";
}

function isAdmin() {
  return authIsAdmin(currentStaff);
}

function getStaff(id) {
  return organization.staffs.find(s => s.id === id);
}

function activeStaff() {
  return organization.staffs.filter(s => s.active !== false);
}

function shiftType(id) {
  return organization.shiftTypes.find(t => t.id === id);
}

function requireAdmin() {
  if (!isAdmin()) {
    showToast("管理者のみ利用できる機能です。");
    return false;
  }
  return true;
}

function refreshUserInfo() {
  $("#sidebarOrgName").textContent = organization.name;
  $("#topbarOrgName").textContent = organization.name;

  $("#sideUserName").textContent = currentStaff.name;
  $("#sideUserRole").textContent = isAdmin() ? "管理者" : "スタッフ";
  $("#sideAvatar").textContent = currentStaff.name.slice(0,1);
  $("#topUserName").textContent = currentStaff.name;
  $("#welcomeName").textContent = currentStaff.name;

  $("#settingsOrgName").value = organization.name;
  $("#settingsIndustry").value = organization.industry || "その他";
  $("#settingsAccountName").textContent = currentStaff.name;
  $("#settingsAccountEmail").textContent = currentStaff.email || "未登録";
  $("#settingsAccountRole").textContent = isAdmin() ? "管理者" : "スタッフ";

  $$(".admin-only").forEach(el => {
    el.hidden = !isAdmin();
  });

  if (!isAdmin() && ["staff","types","settings"].includes(activePage)) {
    navigateTo("dashboard");
  }
}

let activePage = "dashboard";

function navigateTo(page) {
  if (!$("#page-" + page)) return;

  if (!isAdmin() && ["staff","types","settings"].includes(page)) {
    showToast("管理者のみ利用できる機能です。");
    return;
  }

  activePage = page;
  $$(".page").forEach(el => el.classList.remove("active"));
  $("#page-" + page).classList.add("active");

  $$(".nav-item,.mobile-nav-item").forEach(el => {
    el.classList.toggle("active",el.dataset.go === page);
  });

  const titles = {
    dashboard:"ダッシュボード",schedule:"シフト管理",
    attendance:"勤怠管理",staff:"スタッフ管理",
    types:"シフト種類",requests:"休暇申請",
    messages:"お知らせ",settings:"設定"
  };

  $("#pageTitle").textContent = titles[page] || page;
  $("#pageBreadcrumb").textContent = "Shift+ / " + titles[page];
  renderPage(page);
}

function renderPage(page) {
  if (page==="dashboard") renderDashboard();
  if (page==="schedule") renderSchedule();
  if (page==="attendance") renderAttendance();
  if (page==="staff") renderStaff();
  if (page==="types") renderTypes();
  if (page==="requests") renderRequests();
  if (page==="messages") renderMessages();
  if (page==="settings") refreshUserInfo();
}

function renderAll() {
  refreshUserInfo();
  renderDashboard();
  renderSchedule();
  renderAttendance();
  renderStaff();
  renderTypes();
  renderRequests();
  renderMessages();
}

function renderDashboard() {
  const month = today().slice(0,7);
  $("#statStaff").textContent = activeStaff().length;
  $("#statShifts").textContent = organization.shifts.filter(s=>s.date.startsWith(month)).length;
  $("#statAttendance").textContent = organization.attendances.filter(a=>a.date===today()&&a.clockIn).length;
  $("#statRequests").textContent = organization.requests.filter(r=>r.status==="申請中").length;

  const shifts = organization.shifts
    .filter(s=>s.date===today())
    .filter(s=>isAdmin()||s.staffId===currentStaff.id)
    .sort((a,b)=>(a.start||"").localeCompare(b.start||""));

  $("#todaySchedule").innerHTML = shifts.length
    ? shifts.map(s=>{
        const staff=getStaff(s.staffId);
        const type=shiftType(s.typeId);
        return `<div class="request-item">
          <strong>${esc(staff?.name||s.staffName||"スタッフ")}</strong>
          <small>${esc(type?.name||s.typeName||"勤務")}　${esc(s.start)}～${esc(s.end)}</small>
        </div>`;
      }).join("")
    : `<div class="empty-state">本日の勤務予定はありません。</div>`;

  const messages=organization.messages.slice()
    .sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).slice(0,4);

  $("#dashboardMessages").innerHTML=messages.length
    ? messages.map(m=>`<div class="message-item">
        <strong>${esc(m.title)}</strong><p>${esc(m.body)}</p>
        <small>${esc(m.createdAt?new Date(m.createdAt).toLocaleDateString("ja-JP"):"")}</small>
      </div>`).join("")
    : `<div class="empty-state">お知らせはありません。</div>`;
}

/* スタッフ管理 */
function renderStaff() {
  if (!isAdmin()) return;

  $("#staffContent").innerHTML=`
    <table>
      <thead><tr><th>スタッフ名</th><th>メールアドレス</th><th>権限</th><th>状態</th><th>操作</th></tr></thead>
      <tbody>
      ${activeStaff().map(s=>`<tr>
        <td class="table-name">${esc(s.name)}</td>
        <td>${esc(s.email||"未登録")}</td>
        <td><span class="role-chip ${s.role==="admin"?"role-admin":"role-staff"}">${s.role==="admin"?"管理者":"スタッフ"}</span></td>
        <td><span class="status-chip status-active">有効</span></td>
        <td>
          <button class="button secondary small" data-edit-staff="${s.id}">編集</button>
          <button class="button danger small" data-delete-staff="${s.id}" ${s.id===currentStaff.id?"disabled":""}>削除</button>
        </td>
      </tr>`).join("")}
      </tbody>
    </table>`;
}

function staffForm(staff=null) {
  const editing=!!staff;

  openModal(editing?"スタッフ編集":"スタッフ登録",`
    <form id="staffForm">
      <div class="staff-form-grid">
        <div class="form-field">
          <label class="field-label">スタッフ名</label>
          <input name="name" required maxlength="40" value="${esc(staff?.name||"")}">
        </div>
        <div class="form-field">
          <label class="field-label">権限</label>
          <select name="role">
            <option value="staff" ${staff?.role!=="admin"?"selected":""}>スタッフ</option>
            <option value="admin" ${staff?.role==="admin"?"selected":""}>管理者</option>
          </select>
        </div>
        <div class="form-field staff-form-full">
          <label class="field-label">メールアドレス（任意）</label>
          <input name="email" type="email" value="${esc(staff?.email||"")}" placeholder="未入力でも登録できます">
        </div>
      </div>
      <div class="staff-form-actions">
        <button type="button" class="button secondary" id="cancelModal">キャンセル</button>
        <button class="button primary" type="submit">保存する</button>
      </div>
    </form>
  `);

  $("#cancelModal").onclick=closeModal;

  $("#staffForm").onsubmit=event=>{
    event.preventDefault();
    const fd=new FormData(event.currentTarget);
    const name=String(fd.get("name")).trim();
    const email=String(fd.get("email")).trim().toLowerCase();
    const role=fd.get("role");

    if(!name) return showToast("スタッフ名を入力してください。");
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return showToast("メールアドレスの形式を確認してください。");
    }

    const duplicate=email&&organization.staffs.some(s=>
      s.id!==staff?.id&&s.active!==false&&s.email===email
    );
    if(duplicate) return showToast("このメールアドレスは既に登録されています。");

    if(editing) {
      staff.name=name;
      staff.email=email;
      staff.role=role;
    } else {
      organization.staffs.push({
        id:uid(),organizationId:organization.id,
        name,email,role,active:true,createdAt:nowTime()
      });
    }

    saveData();
    closeModal();
    renderAll();
    showToast("スタッフ情報を保存しました。");
  };
}

function deleteStaff(id) {
  if(!requireAdmin()) return;
  const staff=getStaff(id);
  if(!staff||staff.id===currentStaff.id) return;

  if(staff.role==="admin"&&activeStaff().filter(s=>s.role==="admin").length<=1) {
    return showToast("最後の管理者は削除できません。");
  }

  if(!confirm(`${staff.name} さんを削除しますか？\n過去の勤務記録は残ります。`)) return;
  staff.active=false;
  staff.deletedAt=nowTime();
  saveData();
  renderAll();
  showToast("スタッフを削除しました。");
}

/* シフト管理：3種類の表示 */
function getMonthDates(month) {
  const [year,m]=month.split("-").map(Number);
  const count=new Date(year,m,0).getDate();
  return Array.from({length:count},(_,i)=>
    `${year}-${String(m).padStart(2,"0")}-${String(i+1).padStart(2,"0")}`
  );
}

function getSelectedStaffList() {
  return isAdmin()?activeStaff():[currentStaff];
}

function getStaffShift(staffId,date) {
  return organization.shifts.filter(s=>s.staffId===staffId&&s.date===date);
}

function setScheduleView(view) {
  selectedScheduleView=view;

  $$(".schedule-tab").forEach(button=>{
    button.classList.toggle("active",button.dataset.scheduleView===view);
  });

  $("#scheduleMonthWrap").hidden=view==="day-all";
  $("#scheduleDateWrap").hidden=view!=="day-all";
  $("#scheduleStaffWrap").hidden=view!=="month-person";

  renderSchedule();
}

function renderSchedule() {
  const monthInput=$("#scheduleMonth");
  if(!monthInput.value) monthInput.value=selectedMonth;
  selectedMonth=monthInput.value||selectedMonth;

  const staffSelect=$("#scheduleStaffFilter");
  const oldStaff=staffSelect.value;

  staffSelect.innerHTML=`<option value="">職員を選択</option>`+
    activeStaff().map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("");

  if(activeStaff().some(s=>s.id===oldStaff)) staffSelect.value=oldStaff;

  if(selectedScheduleView==="month-all") renderMonthAll();
  if(selectedScheduleView==="day-all") renderDayAll();
  if(selectedScheduleView==="month-person") renderMonthPerson();
}

function renderMonthAll() {
  const dates=getMonthDates(selectedMonth);
  const staffs=getSelectedStaffList();

  $("#scheduleResultTitle").textContent="月間・全職員の勤務形態";
  $("#scheduleResultDescription").textContent=
    `${selectedMonth.replace("-","年")}月　全職員の勤務一覧`;

  $("#scheduleContent").innerHTML=`
    <table class="schedule-table">
      <thead><tr><th>職員名</th>${dates.map(d=>`<th>${Number(d.slice(-2))}<br>${["日","月","火","水","木","金","土"][new Date(d+"T00:00:00").getDay()]}</th>`).join("")}</tr></thead>
      <tbody>
      ${staffs.map(staff=>`<tr>
        <td>${esc(staff.name)}</td>
        ${dates.map(date=>{
          const shifts=getStaffShift(staff.id,date);
          return `<td class="schedule-cell">
            ${shifts.length?shifts.map(s=>shiftCell(s)).join(""):`<span class="shift-empty">－</span>`}
            ${isAdmin()?`<button class="text-button" data-add-shift-date="${date}" data-add-shift-staff="${staff.id}">＋</button>`:""}
          </td>`;
        }).join("")}
      </tr>`).join("")}
      </tbody>
    </table>`;
}

function renderDayAll() {
  const date=$("#scheduleDate").value||today();
  $("#scheduleDate").value=date;

  const staffs=getSelectedStaffList();

  $("#scheduleResultTitle").textContent="日別・全職員の勤務形態";
  $("#scheduleResultDescription").textContent=dateText(date)+" の勤務一覧";

  $("#scheduleContent").innerHTML=`
    <table class="day-staff-table">
      <thead><tr><th>職員名</th><th>勤務形態</th><th>開始</th><th>終了</th><th>休憩</th><th>操作</th></tr></thead>
      <tbody>
      ${staffs.map(staff=>{
        const shifts=getStaffShift(staff.id,date);
        if(!shifts.length) {
          return `<tr><td>${esc(staff.name)}</td><td colspan="4">勤務予定なし</td>
            <td>${isAdmin()?`<button class="button primary small" data-add-shift-date="${date}" data-add-shift-staff="${staff.id}">登録</button>`:"－"}</td></tr>`;
        }
        return shifts.map(s=>`<tr>
          <td>${esc(staff.name)}</td>
          <td>${esc(shiftType(s.typeId)?.name||s.typeName||"勤務")}</td>
          <td>${esc(s.start)}</td><td>${esc(s.end)}</td>
          <td>${Number(s.breakMinutes||0)}分</td>
          <td>${isAdmin()?`<button class="button secondary small" data-edit-shift="${s.id}">変更</button>`:"－"}</td>
        </tr>`).join("");
      }).join("")}
      </tbody>
    </table>`;
}

function renderMonthPerson() {
  const staffId=$("#scheduleStaffFilter").value;
  const staff=getStaff(staffId);

  $("#scheduleResultTitle").textContent="月間・個人の勤務形態";
  $("#scheduleResultDescription").textContent=staff
    ? `${staff.name} さんの勤務一覧`
    : "表示する職員を選択してください。";

  if(!staff) {
    $("#scheduleContent").innerHTML=`<div class="empty-state">職員を選択してください。</div>`;
    return;
  }

  const dates=getMonthDates(selectedMonth);
  $("#scheduleContent").innerHTML=`
    <table class="personal-shift-table">
      <thead><tr><th>日付</th><th>勤務形態</th><th>勤務時間</th><th>休憩</th><th>操作</th></tr></thead>
      <tbody>
      ${dates.map(date=>{
        const shifts=getStaffShift(staff.id,date);
        if(!shifts.length) {
          return `<tr><td>${dateText(date)}</td><td>休み</td><td>－</td><td>－</td>
            <td>${isAdmin()?`<button class="text-button" data-add-shift-date="${date}" data-add-shift-staff="${staff.id}">＋登録</button>`:"－"}</td></tr>`;
        }
        return shifts.map(s=>`<tr>
          <td>${dateText(date)}</td>
          <td>${esc(shiftType(s.typeId)?.name||s.typeName||"勤務")}</td>
          <td>${esc(s.start)}～${esc(s.end)}</td>
          <td>${Number(s.breakMinutes||0)}分</td>
          <td>${isAdmin()?`<button class="button secondary small" data-edit-shift="${s.id}">変更</button>`:"－"}</td>
        </tr>`).join("");
      }).join("")}
      </tbody>
    </table>`;
}

function shiftCell(shift) {
  const type=shiftType(shift.typeId);
  return `<div class="shift-cell">
    ${esc(type?.name||shift.typeName||"勤務")}
    <br>${esc(shift.start)}～${esc(shift.end)}
    ${isAdmin()?`<button class="shift-edit-button" data-edit-shift="${shift.id}">変更</button>`:""}
  </div>`;
}

function getDurationMinutes(start,end) {
  if(!start||!end) return 0;
  const [sh,sm]=start.split(":").map(Number);
  const [eh,em]=end.split(":").map(Number);
  let minutes=eh*60+em-(sh*60+sm);
  if(minutes<0) minutes+=1440;
  return minutes;
}

function getAutomaticBreakMinutes(start,end) {
  const duration=getDurationMinutes(start,end);
  if(duration<360) return 0;
  if(duration<420) return 45;
  return 60;
}

function shiftForm(shift=null,defaults={}) {
  if(!requireAdmin()) return;

  const staffOptions=activeStaff().map(s=>
    `<option value="${s.id}" ${shift?.staffId===s.id||defaults.staffId===s.id?"selected":""}>${esc(s.name)}</option>`
  ).join("");

  const typeOptions=organization.shiftTypes.map(t=>
    `<option value="${t.id}" ${shift?.typeId===t.id?"selected":""}>${esc(t.name)}</option>`
  ).join("");

  openModal(shift?"勤務形態の変更":"シフト登録",`
    <form id="shiftForm">
      <div class="form-field">
        <label class="field-label">職員</label>
        <select name="staffId" required>${staffOptions}</select>
      </div>
      <div class="form-field">
        <label class="field-label">日付</label>
        <input type="date" name="date" required value="${esc(shift?.date||defaults.date||today())}">
      </div>
      <div class="form-field">
        <label class="field-label">勤務形態</label>
        <select name="typeId" id="shiftTypeSelect" required>${typeOptions}</select>
      </div>
      <div class="form-grid">
        <div class="form-field">
          <label class="field-label">開始時刻</label>
          <input type="time" name="start" id="shiftStart" required value="${esc(shift?.start||"09:00")}">
        </div>
        <div class="form-field">
          <label class="field-label">終了時刻</label>
          <input type="time" name="end" id="shiftEnd" required value="${esc(shift?.end||"18:00")}">
        </div>
      </div>
      <div class="form-field">
        <label class="field-label">休憩時間</label>
        <select name="breakMode" id="breakMode">
          <option value="auto" ${shift?.breakMode!=="manual"?"selected":""}>自動設定</option>
          <option value="manual" ${shift?.breakMode==="manual"?"selected":""}>手動設定</option>
        </select>
        <small id="breakHelp" class="type-detail"></small>
      </div>
      <div class="form-field" id="manualBreakWrap">
        <label class="field-label">手動休憩時間（分）</label>
        <input type="number" name="breakMinutes" min="0" max="600" value="${Number(shift?.breakMinutes??60)}">
      </div>
      <div class="form-actions">
        <button type="button" class="button secondary" id="cancelModal">キャンセル</button>
        ${shift?`<button type="button" class="button danger" id="deleteShift">削除</button>`:""}
        <button class="button primary" type="submit">保存する</button>
      </div>
    </form>
  `);

  function updateBreakHelp() {
    const mode=$("#breakMode").value;
    const minutes=getAutomaticBreakMinutes($("#shiftStart").value,$("#shiftEnd").value);
    $("#manualBreakWrap").hidden=mode!=="manual";
    $("#breakHelp").textContent=`自動設定：6時間未満0分／6時間以上7時間未満45分／7時間以上60分（現在${minutes}分）`;
  }

  $("#cancelModal").onclick=closeModal;
  $("#shiftStart").addEventListener("change",updateBreakHelp);
  $("#shiftEnd").addEventListener("change",updateBreakHelp);
  $("#breakMode").addEventListener("change",updateBreakHelp);
  updateBreakHelp();

  if($("#deleteShift")) {
    $("#deleteShift").onclick=()=>{
      if(!confirm("このシフトを削除しますか？")) return;
      organization.shifts=organization.shifts.filter(s=>s.id!==shift.id);
      saveData();
      closeModal();
      renderAll();
      showToast("シフトを削除しました。");
    };
  }

  $("#shiftForm").onsubmit=event=>{
    event.preventDefault();
    const fd=new FormData(event.currentTarget);
    const staff=getStaff(fd.get("staffId"));
    const type=shiftType(fd.get("typeId"));
    const mode=fd.get("breakMode");

    const record={
      id:shift?.id||uid(),
      staffId:staff.id,
      staffName:staff.name,
      date:fd.get("date"),
      typeId:type?.id||"",
      typeName:type?.name||"",
      start:fd.get("start"),
      end:fd.get("end"),
      breakMode:mode,
      breakMinutes:mode==="auto"
        ?getAutomaticBreakMinutes(fd.get("start"),fd.get("end"))
        :Math.max(0,Number(fd.get("breakMinutes")||0)),
      updatedAt:nowTime()
    };

    if(shift) Object.assign(shift,record);
    else organization.shifts.push(record);

    saveData();
    closeModal();
    renderAll();
    showToast("勤務形態を保存しました。");
  };
}

/* シフト種類 */
function renderTypes() {
  if(!isAdmin()) return;
  $("#typeGrid").innerHTML=organization.shiftTypes.length
    ?organization.shiftTypes.map(t=>`
      <article class="type-card">
        <div class="type-color-bar" style="background:${esc(t.color||"#3478f6")}"></div>
        <h3>${esc(t.name)}</h3>
        <div class="type-time">${esc(t.start)}～${esc(t.end)}</div>
        <div class="type-detail">休憩 ${Number(t.breakMinutes||0)} 分</div>
        <div class="type-card-actions">
          <button class="button secondary small" data-edit-type="${t.id}">編集</button>
          <button class="button danger small" data-delete-type="${t.id}">削除</button>
        </div>
      </article>`).join("")
    :`<div class="empty-state">シフト種類がありません。</div>`;
}

function typeForm(type=null) {
  if(!requireAdmin()) return;
  openModal(type?"シフト種類の編集":"シフト種類の登録",`
    <form id="typeForm">
      <div class="form-field"><label class="field-label">シフト名</label>
        <input name="name" required maxlength="30" value="${esc(type?.name||"")}"></div>
      <div class="form-grid">
        <div class="form-field"><label class="field-label">開始時刻</label>
          <input name="start" type="time" required value="${esc(type?.start||"09:00")}"></div>
        <div class="form-field"><label class="field-label">終了時刻</label>
          <input name="end" type="time" required value="${esc(type?.end||"18:00")}"></div>
      </div>
      <div class="form-field"><label class="field-label">休憩時間（分）</label>
        <input name="breakMinutes" type="number" min="0" max="600" value="${Number(type?.breakMinutes??60)}"></div>
      <div class="form-field"><label class="field-label">表示色</label>
        <input name="color" type="color" value="${esc(type?.color||"#3478f6")}"></div>
      <div class="form-actions">
        <button type="button" class="button secondary" id="cancelModal">キャンセル</button>
        <button class="button primary" type="submit">保存する</button>
      </div>
    </form>`);
  $("#cancelModal").onclick=closeModal;
  $("#typeForm").onsubmit=event=>{
    event.preventDefault();
    const fd=new FormData(event.currentTarget);
    const data={
      name:String(fd.get("name")).trim(),start:fd.get("start"),
      end:fd.get("end"),breakMinutes:Number(fd.get("breakMinutes")||0),
      color:fd.get("color")
    };
    if(type) Object.assign(type,data);
    else organization.shiftTypes.push({id:uid(),...data});
    saveData();closeModal();renderTypes();renderSchedule();
    showToast("シフト種類を保存しました。");
  };
}

function deleteType(id) {
  if(!requireAdmin()) return;
  const type=shiftType(id);
  if(!type) return;
  if(organization.shifts.some(s=>s.typeId===id)) return showToast("使用中のシフト種類は削除できません。");
  if(!confirm(`${type.name}を削除しますか？`)) return;
  organization.shiftTypes=organization.shiftTypes.filter(t=>t.id!==id);
  saveData();renderTypes();renderSchedule();showToast("削除しました。");
}

/* 勤怠 */
function getTodayAttendance(staffId=currentStaff.id) {
  return organization.attendances.find(a=>a.staffId===staffId&&a.date===today());
}

function renderAttendance() {
  const record=getTodayAttendance();
  let status="勤務開始前";
  if(record?.clockIn&&!record?.clockOut) {
    const lastBreak=record.breaks?.[record.breaks.length-1];
    status=lastBreak&&!lastBreak.end?"休憩中":"勤務中";
  }
  if(record?.clockOut) status="退勤済み";

  $("#attendanceStatus").textContent=status;
  $("#clockInButton").disabled=!!record?.clockIn;
  $("#clockOutButton").disabled=!record?.clockIn||!!record?.clockOut;
  $("#breakStartButton").disabled=!record?.clockIn||!!record?.clockOut||
    !!record?.breaks?.some(b=>b.start&&!b.end);
  $("#breakEndButton").disabled=!record?.breaks?.some(b=>b.start&&!b.end);
  $("#attendanceNote").value=record?.note||"";

  const history=organization.attendances.filter(a=>a.staffId===currentStaff.id)
    .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,15);

  $("#attendanceHistory").innerHTML=history.length
    ?history.map(a=>`<div class="request-item">
      <strong>${dateText(a.date)}</strong>
      <small>出勤 ${timeText(a.clockIn)}　退勤 ${timeText(a.clockOut)}</small>
    </div>`).join("")
    :`<div class="empty-state">打刻履歴はありません。</div>`;

  if(isAdmin()) {
    const all=organization.attendances.filter(a=>a.date===today());
    $("#adminAttendanceList").innerHTML=all.length
      ?`<div class="table-wrap"><table><thead><tr><th>スタッフ</th><th>出勤</th><th>退勤</th><th>状態</th></tr></thead><tbody>
        ${all.map(a=>`<tr><td>${esc(a.staffName||getStaff(a.staffId)?.name||"削除済み")}</td>
        <td>${timeText(a.clockIn)}</td><td>${timeText(a.clockOut)}</td>
        <td>${a.clockOut?"退勤済み":a.clockIn?"勤務中":"未出勤"}</td></tr>`).join("")}
      </tbody></table></div>`
      :`<div class="empty-state">本日の打刻はありません。</div>`;
  }
}

function punch(action) {
  let record=getTodayAttendance();
  if(!record) {
    record={id:uid(),staffId:currentStaff.id,staffName:currentStaff.name,
      date:today(),clockIn:null,clockOut:null,breaks:[],note:""};
    organization.attendances.push(record);
  }

  if(action==="in") {
    if(record.clockIn) return showToast("すでに出勤打刻があります。");
    record.clockIn=nowTime();
  }
  if(action==="out") {
    if(!record.clockIn||record.clockOut) return showToast("退勤できる状態ではありません。");
    if(record.breaks.some(b=>b.start&&!b.end)) return showToast("先に休憩終了を打刻してください。");
    record.clockOut=nowTime();
  }
  if(action==="breakStart") {
    if(!record.clockIn||record.clockOut) return showToast("現在は休憩を開始できません。");
    if(record.breaks.some(b=>b.start&&!b.end)) return showToast("すでに休憩中です。");
    record.breaks.push({start:nowTime(),end:null});
  }
  if(action==="breakEnd") {
    const open=record.breaks.find(b=>b.start&&!b.end);
    if(!open) return showToast("休憩中ではありません。");
    open.end=nowTime();
  }

  record.note=$("#attendanceNote").value;
  saveData();renderAttendance();renderDashboard();
  showToast("打刻を登録しました。");
}

/* 休暇申請 */
function renderRequests() {
  const list=organization.requests.filter(r=>isAdmin()||r.staffId===currentStaff.id)
    .sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||""));

  $("#requestsContent").innerHTML=list.length
    ?list.map(r=>`<div class="request-item">
      <strong>${esc(r.staffName||getStaff(r.staffId)?.name||"スタッフ")}　${esc(r.type)}</strong>
      <p>${esc(r.date)}　${esc(r.reason||"")}</p>
      <small>状態：${esc(r.status)}</small>
      ${isAdmin()&&r.status==="申請中"?`
        <div class="type-card-actions">
          <button class="button primary small" data-request-status="${r.id}" data-status="承認">承認</button>
          <button class="button danger small" data-request-status="${r.id}" data-status="却下">却下</button>
        </div>`:""}
    </div>`).join("")
    :`<div class="empty-state">申請はありません。</div>`;
}

function requestForm() {
  openModal("休暇申請",`
    <form id="requestForm">
      <div class="form-field"><label class="field-label">申請種類</label>
        <select name="type"><option>有給休暇</option><option>希望休</option><option>その他</option></select></div>
      <div class="form-field"><label class="field-label">希望日</label>
        <input type="date" name="date" required></div>
      <div class="form-field"><label class="field-label">理由・備考</label>
        <textarea name="reason" rows="3"></textarea></div>
      <div class="form-actions">
        <button type="button" class="button secondary" id="cancelModal">キャンセル</button>
        <button class="button primary" type="submit">申請する</button>
      </div>
    </form>`);
  $("#cancelModal").onclick=closeModal;
  $("#requestForm").onsubmit=event=>{
    event.preventDefault();
    const fd=new FormData(event.currentTarget);
    organization.requests.push({
      id:uid(),staffId:currentStaff.id,staffName:currentStaff.name,
      type:fd.get("type"),date:fd.get("date"),reason:String(fd.get("reason")||""),
      status:"申請中",createdAt:nowTime()
    });
    saveData();closeModal();renderRequests();renderDashboard();
    showToast("休暇申請を登録しました。");
  };
}

function changeRequestStatus(id,status) {
  if(!requireAdmin()) return;
  const request=organization.requests.find(r=>r.id===id);
  if(!request) return;
  request.status=status;request.updatedAt=nowTime();
  saveData();renderRequests();renderDashboard();
  showToast("申請状況を更新しました。");
}

/* お知らせ */
function renderMessages() {
  const messages=organization.messages.slice()
    .sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||""));

  $("#messagesContent").innerHTML=messages.length
    ?messages.map(m=>`<div class="message-item">
      <strong>${esc(m.title)}</strong><p>${esc(m.body)}</p>
      <small>${esc(m.authorName||"管理者")}　${m.createdAt?new Date(m.createdAt).toLocaleString("ja-JP"):""}</small>
      ${isAdmin()?`<button class="button danger small" data-delete-message="${m.id}">削除</button>`:""}
    </div>`).join("")
    :`<div class="empty-state">お知らせはありません。</div>`;
}

function messageForm() {
  if(!requireAdmin()) return;
  openModal("お知らせ作成",`
    <form id="messageForm">
      <div class="form-field"><label class="field-label">タイトル</label><input name="title" required maxlength="80"></div>
      <div class="form-field"><label class="field-label">本文</label><textarea name="body" rows="5" required></textarea></div>
      <div class="form-actions">
        <button type="button" class="button secondary" id="cancelModal">キャンセル</button>
        <button class="button primary" type="submit">投稿する</button>
      </div>
    </form>`);
  $("#cancelModal").onclick=closeModal;
  $("#messageForm").onsubmit=event=>{
    event.preventDefault();
    const fd=new FormData(event.currentTarget);
    organization.messages.push({
      id:uid(),title:String(fd.get("title")).trim(),
      body:String(fd.get("body")).trim(),
      authorId:currentStaff.id,authorName:currentStaff.name,createdAt:nowTime()
    });
    saveData();closeModal();renderMessages();renderDashboard();
    showToast("お知らせを投稿しました。");
  };
}

function deleteMessage(id) {
  if(!requireAdmin()) return;
  if(!confirm("このお知らせを削除しますか？")) return;
  organization.messages=organization.messages.filter(m=>m.id!==id);
  saveData();renderMessages();renderDashboard();
  showToast("お知らせを削除しました。");
}

/* 事業所設定 */
function saveSettings(event) {
  event.preventDefault();
  if(!requireAdmin()) return;
  const name=$("#settingsOrgName").value.trim();
  if(!name) return showToast("事業所名を入力してください。");
  organization.name=name;
  organization.industry=$("#settingsIndustry").value;
  saveData();refreshUserInfo();
  showToast("設定を保存しました。");
}

/* 共通イベント */
document.addEventListener("click",event=>{
  const go=event.target.closest("[data-go]");
  if(go) navigateTo(go.dataset.go);

  const view=event.target.closest("[data-schedule-view]");
  if(view) setScheduleView(view.dataset.scheduleView);

  const editStaff=event.target.closest("[data-edit-staff]");
  if(editStaff) staffForm(getStaff(editStaff.dataset.editStaff));

  const deleteStaffButton=event.target.closest("[data-delete-staff]");
  if(deleteStaffButton) deleteStaff(deleteStaffButton.dataset.deleteStaff);

  const editType=event.target.closest("[data-edit-type]");
  if(editType) typeForm(shiftType(editType.dataset.editType));

  const deleteTypeButton=event.target.closest("[data-delete-type]");
  if(deleteTypeButton) deleteType(deleteTypeButton.dataset.deleteType);

  const addDate=event.target.closest("[data-add-shift-date]");
  if(addDate) shiftForm(null,{
    date:addDate.dataset.addShiftDate,
    staffId:addDate.dataset.addShiftStaff
  });

  const editShift=event.target.closest("[data-edit-shift]");
  if(editShift) {
    const shift=organization.shifts.find(s=>s.id===editShift.dataset.editShift);
    if(shift) shiftForm(shift);
  }

  const requestStatus=event.target.closest("[data-request-status]");
  if(requestStatus) changeRequestStatus(
    requestStatus.dataset.requestStatus,requestStatus.dataset.status
  );

  const deleteMsg=event.target.closest("[data-delete-message]");
  if(deleteMsg) deleteMessage(deleteMsg.dataset.deleteMessage);
});

$("#modalClose").addEventListener("click",closeModal);
$("#modalBackdrop").addEventListener("click",event=>{
  if(event.target===$("#modalBackdrop")) closeModal();
});
$("#logoutButton").addEventListener("click",()=>{
  if(confirm("ログアウトしますか？")) authLogout();
});

$("#addStaffButton").addEventListener("click",()=>staffForm());
$("#addShiftButton").addEventListener("click",()=>shiftForm());
$("#addTypeButton").addEventListener("click",()=>typeForm());
$("#addRequestButton").addEventListener("click",requestForm);
$("#addMessageButton").addEventListener("click",messageForm);

$("#clockInButton").addEventListener("click",()=>punch("in"));
$("#clockOutButton").addEventListener("click",()=>punch("out"));
$("#breakStartButton").addEventListener("click",()=>punch("breakStart"));
$("#breakEndButton").addEventListener("click",()=>punch("breakEnd"));

$("#scheduleMonth").addEventListener("change",()=>{
  selectedMonth=$("#scheduleMonth").value;
  renderSchedule();
});
$("#scheduleDate").addEventListener("change",renderSchedule);
$("#scheduleStaffFilter").addEventListener("change",renderSchedule);
$("#settingsForm").addEventListener("submit",saveSettings);
$("#attendanceNote").addEventListener("change",()=>{
  const record=getTodayAttendance();
  if(record) {
    record.note=$("#attendanceNote").value;
    saveData();
  }
});

function updateClock() {
  const now=new Date();
  $("#clockTime").textContent=now.toLocaleTimeString("ja-JP");
  $("#clockDate").textContent=now.toLocaleDateString("ja-JP",{
    year:"numeric",month:"long",day:"numeric",weekday:"long"
  });
}

/* 初期化 */
$("#scheduleMonth").value=selectedMonth;
$("#scheduleDate").value=today();

refreshUserInfo();
renderAll();
setScheduleView("month-all");
navigateTo("dashboard");
updateClock();
setInterval(updateClock,1000);
