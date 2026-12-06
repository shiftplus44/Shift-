
(() => {
"use strict";

const $ = id => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2,10);

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

const escapeHTML = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));

const colors = [
  "#5278e8","#17a27a","#e59a42",
  "#9a72d8","#e16c7a","#3b9eae"
];

const createInitialData = () => ({
  org:"サンプル事業所",
  admin:"管理者",
  breakDefault:60,

  staff:[
    {id:"s1",name:"山田 花子",role:"介護スタッフ",email:"",color:"#5278e8"},
    {id:"s2",name:"佐藤 健",role:"介護スタッフ",email:"",color:"#17a27a"},
    {id:"s3",name:"鈴木 美咲",role:"看護スタッフ",email:"",color:"#9a72d8"},
    {id:"s4",name:"田中 一郎",role:"事務",email:"",color:"#e59a42"}
  ],

  patterns:[
    {id:"p1",name:"早番",start:"07:00",end:"16:00",break:60,color:"#5278e8",count:true},
    {id:"p2",name:"日勤",start:"09:00",end:"18:00",break:60,color:"#17a27a",count:true},
    {id:"p3",name:"遅番",start:"11:00",end:"20:00",break:60,color:"#e59a42",count:true},
    {id:"p4",name:"夜勤",start:"16:00",end:"09:00",break:120,color:"#9a72d8",count:true},
    {id:"p5",name:"明け",start:"09:00",end:"09:00",break:0,color:"#3b9eae",count:false},
    {id:"p6",name:"公休",start:"",end:"",break:0,color:"#9aa4b3",count:false},
    {id:"p7",name:"有休",start:"09:00",end:"18:00",break:60,color:"#e16c7a",count:true}
  ],

  shifts:[],
  attendance:[],
  requests:[],
  activity:[]
});

let db;

try {
  db = JSON.parse(localStorage.getItem("shiftplus_v3_data")) || createInitialData();
} catch {
  db = createInitialData();
}

let month = new Date();
month.setDate(1);

let attendanceMonth = new Date();
attendanceMonth.setDate(1);

let view = "all";
let editingId = null;
let toastTimer = null;

const save = () => {
  localStorage.setItem("shiftplus_v3_data",JSON.stringify(db));
};

const getStaff = id => db.staff.find(x => x.id === id);
const getPattern = id => db.patterns.find(x => x.id === id);

const dateLabel = date =>
  new Date(date+"T00:00:00").toLocaleDateString("ja-JP",{
    year:"numeric",
    month:"long",
    day:"numeric",
    weekday:"short"
  });

const monthKey = date => date.slice(0,7);

const monthDays = date =>
  new Date(date.getFullYear(),date.getMonth()+1,0).getDate();

const monthText = date =>
  `${date.getFullYear()}年 ${date.getMonth()+1}月`;

const minutes = time => {
  if(!time) return 0;
  const [h,m] = time.split(":").map(Number);
  return h*60+m;
};

const duration = (start,end) => {
  if(!start || !end) return 0;
  let result = minutes(end)-minutes(start);
  if(result<0) result+=1440;
  return result;
};

function notify(message) {
  const el=$("toast");
  el.textContent=message;
  el.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer=setTimeout(()=>{
    el.classList.remove("show");
  },2400);
}

function addActivity(message) {
  db.activity.unshift({
    id:uid(),
    message,
    time:new Date().toLocaleString("ja-JP")
  });

  db.activity=db.activity.slice(0,20);
  save();
}

function navigate(page) {
  document.querySelectorAll(".page").forEach(el=>{
    el.classList.toggle("active",el.id==="page-"+page);
  });

  document.querySelectorAll(".nav-item").forEach(el=>{
    el.classList.toggle("active",el.dataset.page===page);
  });

  const names={
    dashboard:"ダッシュボード",
    shifts:"勤務表",
    requests:"勤務希望",
    attendance:"勤怠・打刻",
    staff:"スタッフ管理",
    patterns:"勤務パターン",
    settings:"設定"
  };

  $("pageCrumb").textContent=names[page]||page;
  $("sidebar").classList.remove("open");

  render();
}

function openModal(kind,title,html,saveText="保存する") {
  $("modalEyebrow").textContent=kind.toUpperCase();
  $("modalTitle").textContent=title;
  $("modalBody").innerHTML=html;
  $("modalSave").textContent=saveText;
  $("modalBackdrop").hidden=false;
}

function closeModal() {
  $("modalBackdrop").hidden=true;
  $("modalForm").onsubmit=null;
  editingId=null;
}

function field(label,name,value="",type="text") {
  return `
    <div class="field">
      <label>${label}</label>
      <input name="${name}" type="${type}" value="${escapeHTML(value)}">
    </div>
  `;
}

function selectField(label,name,options,value) {
  return `
    <div class="field">
      <label>${label}</label>
      <select name="${name}">
        ${options.map(o=>`
          <option value="${escapeHTML(o.value)}"
            ${o.value===value?"selected":""}>
            ${escapeHTML(o.label)}
          </option>
        `).join("")}
      </select>
    </div>
  `;
}

/* -------------------------
   勤務登録・編集
------------------------- */

function showShiftModal(shift=null,defaults={}) {
  editingId=shift?.id||null;

  const data=shift||{
    staffId:defaults.staffId||db.staff[0]?.id||"",
    date:defaults.date||todayISO(),
    patternId:defaults.patternId||db.patterns[0]?.id||"",
    memo:""
  };

  if(!db.staff.length || !db.patterns.length) {
    notify("先にスタッフと勤務パターンを登録してください");
    return;
  }

  const staffOptions=db.staff.map(s=>({
    value:s.id,
    label:s.name
  }));

  const patternOptions=db.patterns.map(p=>({
    value:p.id,
    label:p.name
  }));

  openModal(
    "shift",
    shift?"勤務を編集":"勤務を登録",
    `
      <div class="form-grid">
        ${selectField("スタッフ","staffId",staffOptions,data.staffId)}
        ${field("勤務日","date",data.date,"date")}
        ${selectField("勤務パターン","patternId",patternOptions,data.patternId)}
        <div class="field full">
          <label>メモ</label>
          <input name="memo" value="${escapeHTML(data.memo||"")}"
            placeholder="勤務場所・申し送りなど">
        </div>
      </div>
    `,
    shift?"変更を保存":"勤務を登録"
  );

  $("modalForm").onsubmit=e=>{
    e.preventDefault();

    const f=new FormData(e.target);

    const item={
      id:editingId||uid(),
      staffId:f.get("staffId"),
      date:f.get("date"),
      patternId:f.get("patternId"),
      memo:f.get("memo")
    };

    if(!item.date || !getStaff(item.staffId) || !getPattern(item.patternId)) {
      notify("入力内容を確認してください");
      return;
    }

    if(editingId) {
      db.shifts=db.shifts.map(x=>x.id===editingId?item:x);
      addActivity(`${getStaff(item.staffId).name}さんの勤務を変更しました`);
    } else {
      db.shifts.push(item);
      addActivity(`${getStaff(item.staffId).name}さんの勤務を登録しました`);
    }

    save();
    closeModal();
    render();
    notify("勤務を保存しました");
  };
}

/* -------------------------
   スタッフ登録・編集
------------------------- */

function showStaffModal(item=null) {
  editingId=item?.id||null;

  const s=item||{
    name:"",
    role:"",
    email:"",
    color:colors[db.staff.length%colors.length]
  };

  openModal(
    "staff",
    item?"スタッフを編集":"スタッフを追加",
    `
      <div class="form-grid">
        ${field("氏名","name",s.name)}
        ${field("所属・職種","role",s.role)}
        ${field("メールアドレス","email",s.email,"email")}
        <div class="field">
          <label>表示カラー</label>
          <input name="color" type="color" value="${s.color}">
        </div>
      </div>
    `
  );

  $("modalForm").onsubmit=e=>{
    e.preventDefault();

    const f=new FormData(e.target);

    const itemData={
      id:editingId||uid(),
      name:f.get("name").trim(),
      role:f.get("role").trim(),
      email:f.get("email").trim(),
      color:f.get("color")
    };

    if(!itemData.name) {
      notify("氏名を入力してください");
      return;
    }

    if(editingId) {
      db.staff=db.staff.map(x=>x.id===editingId?itemData:x);
    } else {
      db.staff.push(itemData);
    }

    addActivity(`${itemData.name}さんを登録・更新しました`);
    save();
    closeModal();
    render();
    notify("スタッフ情報を保存しました");
  };
}

/* -------------------------
   勤務パターン登録・編集
------------------------- */

function showPatternModal(item=null) {
  editingId=item?.id||null;

  const p=item||{
    name:"",
    start:"09:00",
    end:"18:00",
    break:60,
    color:colors[db.patterns.length%colors.length],
    count:true
  };

  openModal(
    "pattern",
    item?"勤務パターンを編集":"勤務パターンを追加",
    `
      <div class="form-grid">
        ${field("パターン名","name",p.name)}
        ${field("開始時刻","start",p.start,"time")}
        ${field("終了時刻","end",p.end,"time")}
        ${field("休憩時間（分）","break",p.break,"number")}
        <div class="field">
          <label>表示カラー</label>
          <input name="color" type="color" value="${p.color}">
        </div>
        <div class="field">
          <label>勤務時間集計</label>
          <label>
            <input name="count" type="checkbox" ${p.count?"checked":""}>
            集計対象にする
          </label>
        </div>
      </div>
    `
  );

  $("modalForm").onsubmit=e=>{
    e.preventDefault();

    const f=new FormData(e.target);

    const itemData={
      id:editingId||uid(),
      name:f.get("name").trim(),
      start:f.get("start"),
      end:f.get("end"),
      break:Number(f.get("break")||0),
      color:f.get("color"),
      count:f.has("count")
    };

    if(!itemData.name) {
      notify("パターン名を入力してください");
      return;
    }

    if(editingId) {
      db.patterns=db.patterns.map(x=>x.id===editingId?itemData:x);
    } else {
      db.patterns.push(itemData);
    }

    addActivity(`勤務パターン「${itemData.name}」を保存しました`);
    save();
    closeModal();
    render();
    notify("勤務パターンを保存しました");
  };
}

/* -------------------------
   勤務希望
------------------------- */

function showRequestModal() {
  if(!db.staff.length) {
    notify("先にスタッフを登録してください");
    return;
  }

  openModal(
    "request",
    "勤務希望を登録",
    `
      <div class="form-grid">
        ${selectField(
          "スタッフ",
          "staffId",
          db.staff.map(s=>({value:s.id,label:s.name})),
          db.staff[0].id
        )}
        ${field("希望日","date",todayISO(),"date")}
        ${selectField("希望内容","kind",[
          {value:"休み希望",label:"休み希望"},
          {value:"勤務希望",label:"勤務希望"},
          {value:"早番希望",label:"早番希望"},
          {value:"遅番希望",label:"遅番希望"}
        ],"休み希望")}
        <div class="field full">
          <label>コメント</label>
          <input name="memo" placeholder="希望の理由など">
        </div>
      </div>
    `
  );

  $("modalForm").onsubmit=e=>{
    e.preventDefault();

    const f=new FormData(e.target);

    db.requests.push({
      id:uid(),
      staffId:f.get("staffId"),
      date:f.get("date"),
      kind:f.get("kind"),
      memo:f.get("memo"),
      status:"pending"
    });

    save();
    closeModal();
    render();
    notify("勤務希望を登録しました");
  };
}

/* -------------------------
   ダッシュボード
------------------------- */

function renderDashboard() {
  const today=todayISO();

  const shifts=db.shifts.filter(s=>s.date===today);

  const active=db.attendance.filter(a=>
    a.date===today&&!a.out
  );

  const stats=[
    ["登録スタッフ",db.staff.length+"名"],
    ["本日の勤務予定",shifts.length+"名"],
    ["現在出勤中",active.length+"名"],
    ["勤務パターン",db.patterns.length+"種類"]
  ];

  $("dashboardStats").innerHTML=stats.map(s=>`
    <div class="stat-card">
      <div class="stat-top">${s[0]}</div>
      <div class="stat-value">${s[1]}</div>
      <div class="stat-foot">登録データから自動集計</div>
    </div>
  `).join("");

  $("todaySub").textContent=dateLabel(today);

  $("todayShiftList").innerHTML=shifts.length?
    shifts.map(s=>{
      const st=getStaff(s.staffId);
      const p=getPattern(s.patternId);

      return `
        <div class="today-row">
          <div class="person-info">
            <strong>${escapeHTML(st?.name||"不明")}</strong>
            <small>${escapeHTML(st?.role||"")}</small>
          </div>
          <span class="pill"
            style="background:${p?.color||"#aaa"}20;color:${p?.color||"#777"}">
            ${escapeHTML(p?.name||"未設定")}
          </span>
          <span>${p?.start||"—"} – ${p?.end||"—"}</span>
        </div>
      `;
    }).join("")
    :`<div class="empty-state">今日の勤務予定はありません。</div>`;

  $("liveAttendance").innerHTML=active.length?
    active.map(a=>`
      <div class="live-row">
        <div>
          <strong>${escapeHTML(getStaff(a.staffId)?.name||"不明")}</strong>
          <small>${a.in} 出勤</small>
        </div>
        <span class="live-time">勤務中</span>
      </div>
    `).join("")
    :`<div class="empty-state">現在出勤中のスタッフはいません。</div>`;

  $("recentActivity").innerHTML=db.activity.length?
    db.activity.slice(0,5).map(a=>`
      <div class="activity-item">
        <div>${escapeHTML(a.message)}
          <small>${escapeHTML(a.time)}</small>
        </div>
      </div>
    `).join("")
    :`<div class="empty-state">更新履歴はありません。</div>`;
}

/* -------------------------
   勤務表
------------------------- */

function renderShifts() {
  const year=month.getFullYear();
  const mon=month.getMonth();
  const days=monthDays(month);

  $("monthTitle").textContent=monthText(month);

  $("personFilter").hidden=view!=="person";
  $("dayFilter").hidden=view!=="day";

  document.querySelectorAll("[data-view]").forEach(b=>{
    b.classList.toggle("selected",b.dataset.view===view);
  });

  $("personSelect").innerHTML=db.staff.map(s=>`
    <option value="${s.id}">${escapeHTML(s.name)}</option>
  `).join("");

  if(!$("daySelect").value) {
    $("daySelect").value=todayISO();
  }

  $("patternLegend").innerHTML=db.patterns.map(p=>`
    <span class="pill"
      style="color:${p.color};border:1px solid ${p.color}55">
      ${escapeHTML(p.name)}
    </span>
  `).join("");

  if(view==="all") {
    const header=Array.from({length:days},(_,i)=>{
      const d=new Date(year,mon,i+1);
      const wd=d.getDay();

      return `
        <th class="${wd===0?"is-sun":wd===6?"is-sat":""}">
          ${i+1}
          <small>${["日","月","火","水","木","金","土"][wd]}</small>
        </th>
      `;
    }).join("");

    const rows=db.staff.map(st=>{
      const cells=Array.from({length:days},(_,i)=>{
        const date=`${year}-${String(mon+1).padStart(2,"0")}-${String(i+1).padStart(2,"0")}`;

        const items=db.shifts.filter(s=>
          s.staffId===st.id&&s.date===date
        );

        return `
          <td class="shift-cell"
            data-add-date="${date}"
            data-add-staff="${st.id}">
            ${items.map(s=>{
              const p=getPattern(s.patternId);
              return `
                <span class="pill"
                  data-edit-shift="${s.id}"
                  style="background:${p?.color||"#aaa"}20;color:${p?.color||"#777"}">
                  ${escapeHTML(p?.name||"?")}
                </span>
              `;
            }).join("")}
          </td>
        `;
      }).join("");

      return `<tr><td class="staff-cell">${escapeHTML(st.name)}</td>${cells}</tr>`;
    }).join("");

    $("shiftContent").innerHTML=`
      <div class="schedule-wrap">
        <table class="schedule-table">
          <thead>
            <tr><th>スタッフ / 日付</th>${header}</tr>
          </thead>
          <tbody>
            ${rows||`<tr><td>スタッフを登録してください。</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  }

  if(view==="person") {
    const id=$("personSelect").value;
    const st=getStaff(id);

    const arr=db.shifts.filter(s=>
      s.staffId===id&&
      monthKey(s.date)===`${year}-${String(mon+1).padStart(2,"0")}`
    ).sort((a,b)=>a.date.localeCompare(b.date));

    $("shiftContent").innerHTML=`
      <div class="panel-head">
        <div class="person-summary">
          <div>
            <strong>${escapeHTML(st?.name||"スタッフ未選択")}</strong>
            <small>${arr.length}件の勤務</small>
          </div>
        </div>
        <button class="btn btn-primary btn-sm" id="personAdd">
          ＋ このスタッフの勤務
        </button>
      </div>

      <table class="person-table">
        <thead>
          <tr>
            <th>日付</th>
            <th>勤務</th>
            <th>時間</th>
            <th>休憩</th>
            <th>メモ</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          ${arr.map(s=>{
            const p=getPattern(s.patternId);

            return `
              <tr>
                <td>${dateLabel(s.date)}</td>
                <td>${escapeHTML(p?.name||"不明")}</td>
                <td>${p?.start||"—"} – ${p?.end||"—"}</td>
                <td>${p?.break||0}分</td>
                <td>${escapeHTML(s.memo||"")}</td>
                <td>
                  <button class="mini-action" data-edit-shift="${s.id}">編集</button>
                  <button class="mini-action" data-delete-shift="${s.id}">削除</button>
                </td>
              </tr>
            `;
          }).join("")||`
            <tr><td colspan="6" class="empty-state">勤務はありません。</td></tr>
          `}
        </tbody>
      </table>
    `;

    $("personAdd")?.addEventListener("click",()=>{
      showShiftModal(null,{
        staffId:id,
        date:`${year}-${String(mon+1).padStart(2,"0")}-01`
      });
    });
  }

  if(view==="day") {
    const date=$("daySelect").value||todayISO();
    const arr=db.shifts.filter(s=>s.date===date);

    $("shiftContent").innerHTML=`
      <div class="panel-head">
        <h2>${dateLabel(date)}</h2>
        <button class="btn btn-primary btn-sm" id="dayAdd">
          ＋ この日の勤務
        </button>
      </div>

      ${db.staff.map(st=>{
        const items=arr.filter(s=>s.staffId===st.id);

        return `
          <div class="today-row">
            <div class="person-info">
              <strong>${escapeHTML(st.name)}</strong>
            </div>
            ${items.map(s=>{
              const p=getPattern(s.patternId);

              return `
                <button class="pill"
                  data-edit-shift="${s.id}"
                  style="border:0;background:${p?.color||"#aaa"}20;color:${p?.color||"#777"}">
                  ${escapeHTML(p?.name||"不明")}
                  ${p?.start||""} – ${p?.end||""}
                </button>
              `;
            }).join("")}
            ${items.length?"":`<span class="muted">勤務なし</span>`}
          </div>
        `;
      }).join("")}
    `;

    $("dayAdd")?.addEventListener("click",()=>{
      showShiftModal(null,{date});
    });
  }
}

/* -------------------------
   勤務希望一覧
------------------------- */

function renderRequests() {
  const filter=$("requestFilter").value;

  const arr=db.requests.filter(r=>
    filter==="all"||r.status===filter
  );

  $("requestList").innerHTML=arr.length?
    arr.map(r=>`
      <div class="request-row">
        <div>
          <strong>${escapeHTML(getStaff(r.staffId)?.name||"不明")}</strong>
          <div>${dateLabel(r.date)}</div>
        </div>
        <div>${escapeHTML(r.kind)}</div>
        <div>${escapeHTML(r.memo||"")}</div>
        <div>
          ${r.status==="pending"
            ?`<button class="mini-action" data-approve="${r.id}">承認</button>`
            :`承認済み`}
          <button class="mini-action" data-delete-request="${r.id}">削除</button>
        </div>
      </div>
    `).join("")
    :`<div class="empty-state">勤務希望はありません。</div>`;
}

/* -------------------------
   打刻・勤怠集計
------------------------- */

function clockNow() {
  return new Date().toLocaleTimeString("ja-JP",{
    hour:"2-digit",
    minute:"2-digit",
    second:"2-digit",
    hour12:false
  });
}

function renderAttendance() {
  const today=todayISO();

  $("punchStaff").innerHTML=db.staff.map(s=>`
    <option value="${s.id}">${escapeHTML(s.name)}</option>
  `).join("");

  $("attendanceTodayList").innerHTML=db.staff.map(s=>{
    const a=db.attendance.find(x=>
      x.staffId===s.id&&x.date===today
    );

    return `
      <div class="live-row">
        <div>
          <strong>${escapeHTML(s.name)}</strong>
          <small>
            ${a?`出勤 ${a.in}${a.out?" / 退勤 "+a.out:" / 出勤中"}`:"未打刻"}
          </small>
        </div>
        <span>
          ${a?.out?"退勤済":a?"出勤中":"未打刻"}
        </span>
      </div>
    `;
  }).join("")||`<div class="empty-state">スタッフがいません。</div>`;

  $("attMonth").textContent=monthText(attendanceMonth);

  const key=`${attendanceMonth.getFullYear()}-${String(attendanceMonth.getMonth()+1).padStart(2,"0")}`;

  $("attendanceTable").innerHTML=`
    <table class="attendance-table">
      <thead>
        <tr>
          <th>スタッフ</th>
          <th>打刻日数</th>
          <th>実働時間（概算）</th>
          <th>状況</th>
        </tr>
      </thead>
      <tbody>
        ${db.staff.map(s=>{
          const records=db.attendance.filter(a=>
            a.staffId===s.id&&monthKey(a.date)===key
          );

          const total=records.reduce((sum,a)=>{
            return sum+(a.out?
              Math.max(0,duration(a.in,a.out)-Number(a.break||0)):0);
          },0);

          return `
            <tr>
              <td>${escapeHTML(s.name)}</td>
              <td>${records.length}日</td>
              <td>${Math.floor(total/60)}時間 ${total%60}分</td>
              <td>${records.some(a=>!a.out)?"勤務中":"—"}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function updatePunchStatus() {
  const id=$("punchStaff").value;
  const today=todayISO();

  const active=db.attendance.find(a=>
    a.staffId===id&&a.date===today&&!a.out
  );

  $("punchStatus").textContent=
    active
      ?`${getStaff(id)?.name}さんは ${active.in} に出勤済みです。`
      :`${getStaff(id)?.name||""}さんは未出勤です。`;
}

function punch(type) {
  const id=$("punchStaff").value;

  if(!id) {
    notify("スタッフを登録してください");
    return;
  }

  const today=todayISO();

  const active=db.attendance.find(a=>
    a.staffId===id&&a.date===today&&!a.out
  );

  if(type==="in") {
    if(active) {
      notify("すでに出勤しています");
      return;
    }

    db.attendance.push({
      id:uid(),
      staffId:id,
      date:today,
      in:clockNow().slice(0,5),
      out:"",
      break:0
    });

    addActivity(`${getStaff(id).name}さんが出勤しました`);
    notify("出勤を記録しました");
  } else {
    if(!active) {
      notify("出勤記録がありません");
      return;
    }

    active.out=clockNow().slice(0,5);

    addActivity(`${getStaff(id).name}さんが退勤しました`);
    notify("退勤を記録しました");
  }

  save();
  renderAttendance();
  renderDashboard();
  updatePunchStatus();
}

/* -------------------------
   スタッフ一覧
------------------------- */

function renderStaff() {
  const q=$("staffSearch").value.toLowerCase();

  const arr=db.staff.filter(s=>
    (s.name+s.role+s.email).toLowerCase().includes(q)
  );

  $("staffCount").textContent=`${db.staff.length}名 登録中`;

  $("staffGrid").innerHTML=arr.map(s=>`
    <div class="staff-card">
      <div class="avatar" style="background:${s.color}22;color:${s.color}">
        ${escapeHTML(s.name.slice(0,1))}
      </div>

      <div class="staff-card-info">
        <strong>${escapeHTML(s.name)}</strong>
        <small>${escapeHTML(s.role||"所属未設定")}</small>
      </div>

      <div class="card-actions">
        <button class="mini-action" data-edit-staff="${s.id}">編集</button>
        <button class="mini-action" data-delete-staff="${s.id}">削除</button>
      </div>
    </div>
  `).join("")||`<div class="empty-state">スタッフがいません。</div>`;
}

/* -------------------------
   勤務パターン一覧
------------------------- */

function renderPatterns() {
  $("patternGrid").innerHTML=db.patterns.map(p=>`
    <div class="pattern-card">
      <div class="pattern-top">
        <div class="pattern-name">
          <span class="color-dot" style="background:${p.color}"></span>
          ${escapeHTML(p.name)}
        </div>

        <div class="card-actions">
          <button class="mini-action" data-edit-pattern="${p.id}">編集</button>
          <button class="mini-action" data-delete-pattern="${p.id}">削除</button>
        </div>
      </div>

      <div class="pattern-time">
        ${p.start||"時刻なし"}
        ${p.start?"– "+p.end:""}
      </div>

      <div class="pattern-meta">
        休憩 ${p.break}分 ・ ${p.count?"集計対象":"集計対象外"}
      </div>
    </div>
  `).join("");
}

/* -------------------------
   画面更新
------------------------- */

function render() {
  $("orgNameSide").textContent=db.org;
  $("todayLabel").textContent=new Date().toLocaleDateString("ja-JP");
  $("attendanceDate").textContent=dateLabel(todayISO());

  renderDashboard();
  renderShifts();
  renderRequests();
  renderAttendance();
  renderStaff();
  renderPatterns();

  $("settingOrg").value=db.org;
  $("settingAdmin").value=db.admin;
  $("settingBreak").value=db.breakDefault;
}

/* -------------------------
   クリック処理
------------------------- */

document.addEventListener("click",e=>{
  const b=e.target.closest("button");

  if(b?.dataset.editShift) {
    const item=db.shifts.find(s=>s.id===b.dataset.editShift);
    if(item) showShiftModal(item);
  }

  if(b?.dataset.deleteShift) {
    if(confirm("この勤務を削除しますか？")) {
      db.shifts=db.shifts.filter(s=>s.id!==b.dataset.deleteShift);
      save();
      render();
      notify("勤務を削除しました");
    }
  }

  if(b?.dataset.editStaff) {
    showStaffModal(getStaff(b.dataset.editStaff));
  }

  if(b?.dataset.deleteStaff) {
    const id=b.dataset.deleteStaff;

    if(confirm("スタッフと関連データを削除しますか？")) {
      db.staff=db.staff.filter(s=>s.id!==id);
      db.shifts=db.shifts.filter(s=>s.staffId!==id);
      db.attendance=db.attendance.filter(s=>s.staffId!==id);
      db.requests=db.requests.filter(s=>s.staffId!==id);

      save();
      render();
      notify("スタッフを削除しました");
    }
  }

  if(b?.dataset.editPattern) {
    showPatternModal(getPattern(b.dataset.editPattern));
  }

  if(b?.dataset.deletePattern) {
    const id=b.dataset.deletePattern;

    if(db.shifts.some(s=>s.patternId===id)) {
      notify("使用中の勤務パターンは削除できません");
      return;
    }

    if(confirm("勤務パターンを削除しますか？")) {
      db.patterns=db.patterns.filter(p=>p.id!==id);
      save();
      render();
      notify("削除しました");
    }
  }

  if(b?.dataset.approve) {
    const r=db.requests.find(x=>x.id===b.dataset.approve);

    if(r) {
      r.status="approved";
      save();
      renderRequests();
      notify("希望を承認しました");
    }
  }

  if(b?.dataset.deleteRequest) {
    db.requests=db.requests.filter(r=>r.id!==b.dataset.deleteRequest);
    save();
    renderRequests();
    notify("希望を削除しました");
  }

  if(b?.dataset.goto) {
    navigate(b.dataset.goto);
  }

  const cell=e.target.closest("[data-add-date]");

  if(cell&&!e.target.closest("[data-edit-shift]")) {
    showShiftModal(null,{
      date:cell.dataset.addDate,
      staffId:cell.dataset.addStaff
    });
  }
});

/* -------------------------
   イベント登録
------------------------- */

document.querySelectorAll(".nav-item").forEach(b=>{
  b.addEventListener("click",()=>navigate(b.dataset.page));
});

$("mobileMenu").onclick=()=>{
  $("sidebar").classList.toggle("open");
};

$("topAdd").onclick=()=>showShiftModal();
$("dashAdd").onclick=()=>showShiftModal();
$("shiftAdd").onclick=()=>showShiftModal();

$("staffAdd").onclick=()=>showStaffModal();
$("patternAdd").onclick=()=>showPatternModal();
$("requestAdd").onclick=showRequestModal;

$("clockIn").onclick=()=>punch("in");
$("clockOut").onclick=()=>punch("out");

$("punchStaff").onchange=updatePunchStatus;

$("modalClose").onclick=closeModal;
$("modalCancel").onclick=closeModal;

$("modalBackdrop").onclick=e=>{
  if(e.target===$("modalBackdrop")) closeModal();
};

$("viewSwitch").onclick=e=>{
  const b=e.target.closest("[data-view]");
  if(!b) return;
  view=b.dataset.view;
  renderShifts();
};

$("prevMonth").onclick=()=>{
  month.setMonth(month.getMonth()-1);
  renderShifts();
};

$("nextMonth").onclick=()=>{
  month.setMonth(month.getMonth()+1);
  renderShifts();
};

$("thisMonth").onclick=()=>{
  month=new Date();
  month.setDate(1);
  renderShifts();
};

$("personSelect").onchange=renderShifts;
$("daySelect").onchange=renderShifts;
$("requestFilter").onchange=renderRequests;
$("staffSearch").oninput=renderStaff;

$("attPrev").onclick=()=>{
  attendanceMonth.setMonth(attendanceMonth.getMonth()-1);
  renderAttendance();
};

$("attNext").onclick=()=>{
  attendanceMonth.setMonth(attendanceMonth.getMonth()+1);
  renderAttendance();
};

$("saveSettings").onclick=()=>{
  db.org=$("settingOrg").value.trim()||"事業所";
  db.admin=$("settingAdmin").value.trim()||"管理者";
  db.breakDefault=Number($("settingBreak").value||0);

  save();
  render();
  notify("設定を保存しました");
};

$("exportData").onclick=()=>{
  const blob=new Blob(
    [JSON.stringify(db,null,2)],
    {type:"application/json"}
  );

  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");

  a.href=url;
  a.download="shift-plus-data.json";
  a.click();

  URL.revokeObjectURL(url);
};

setInterval(()=>{
  $("clockDisplay").textContent=clockNow();
},1000);

$("clockDisplay").textContent=clockNow();

render();
updatePunchStatus();

})();
