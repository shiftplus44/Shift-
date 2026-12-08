(()=>{
 const session=ShiftStore.getSession();
 if(!session){location.href="login.html";return;}
 let data=ShiftStore.load(),page="dashboard",month=dateISO(new Date()).slice(0,7),selectedDate=dateISO(new Date()),shiftTab="month",editingId=null,personId="";
 data.requests=Array.isArray(data.requests)?data.requests:[];
 data.leaveTypes=Array.isArray(data.leaveTypes)?data.leaveTypes:[
  {id:"lv_paid",name:"年次有給休暇",color:"#d99a36"},
  {id:"lv_sick",name:"病気休暇",color:"#d66b6b"},
  {id:"lv_special",name:"特別休暇",color:"#8b78c8"},
  {id:"lv_other",name:"その他",color:"#82909f"}
 ];
 // 旧版の「公休」「有休」は勤務形態から外し、休暇データとして扱う
 const legacyOff=data.types.filter(t=>["公休","有休","有給休暇"].includes(t.name));
 legacyOff.forEach(t=>{
  if(t.name==="公休"){
   // 公休は勤務形態にも休暇種類にもせず、旧版のサンプル勤務行から除外
   data.shifts=data.shifts.filter(sh=>sh.typeId!==t.id);
   return;
  }
  const leaveName="年次有給休暇";
  let lt=data.leaveTypes.find(x=>x.name===leaveName);
  if(!lt){lt={id:uid("lv"),name:leaveName,color:t.color||"#d99a36"};data.leaveTypes.push(lt);}
  data.shifts.forEach(sh=>{if(sh.typeId===t.id){sh.typeId="";sh.leaveTypeId=lt.id;sh.leaveName=lt.name;sh.isLeave=true;}});
 });
 data.leaveTypes=data.leaveTypes.filter(t=>t.name!=="公休");
 data.shifts=data.shifts.filter(sh=>!(sh.isLeave&&sh.leaveName==="公休"));
 data.types=data.types.filter(t=>!["公休","有休","有給休暇"].includes(t.name));
 // 旧版で保存された勤務希望届も新しい申請形式へ引き継ぐ
 data.requests.forEach(r=>{
  if(!r.requestType){const wasLeave=["希望休","有休","休暇申請"].includes(r.kind);r.requestType=wasLeave?"leave":"shift";if(wasLeave){const fallback=data.leaveTypes.find(x=>x.name===(r.kind==="有休"?"年次有給休暇":"その他"))||data.leaveTypes[0];r.leaveTypeId=r.leaveTypeId||fallback?.id;r.startDate=r.startDate||r.date;r.endDate=r.endDate||r.date;}}
  if(!r.status||["pending","未承認","審査中"].includes(r.status))r.status="申請中";
  if(["approved","承認済み"].includes(r.status))r.status="承認";
  if(["rejected","否認"].includes(r.status))r.status="却下";
 });
 ShiftStore.save(data);
 document.body.classList.toggle("dark-mode",localStorage.getItem("shiftPlusTheme")==="dark");
 const pageNames={dashboard:"ダッシュボード",shifts:"勤務表",requests:"勤務希望",staff:"職員管理",types:"勤務形態",attendance:"出退勤打刻",records:"勤怠実績",messages:"連絡・お知らせ",settings:"事業所設定"};
 const save=()=>{ShiftStore.save(data);};
 const dateOffset=(date,offset)=>{const d=new Date(date+"T00:00:00");d.setDate(d.getDate()+offset);return dateISO(d);};
 const roleIsAdmin=role=>["admin","administrator","管理者"].includes(String(role||"").trim().toLowerCase());
 const isAdmin=()=>{
  const email=String(session.email||"").trim().toLowerCase();
  const account=(data.users||[]).find(u=>String(u.email||"").trim().toLowerCase()===email);
  const staff=(data.staff||[]).find(st=>String(st.email||"").trim().toLowerCase()===email)
    ||(session.name?(data.staff||[]).find(st=>st.name===session.name):null);
  // ログインセッション・アカウント・職員台帳のいずれかに管理者権限があれば管理者として扱う。
  return roleIsAdmin(session.role)||roleIsAdmin(account?.role)||roleIsAdmin(staff?.role)
    ||(data.currentUser&&String(data.currentUser.email||"").trim().toLowerCase()===email&&roleIsAdmin(data.currentUser.role));
 };
 const currentStaff=()=>{
  const email=String(session.email||"").trim().toLowerCase();
  return (data.staff||[]).find(s=>s.email&&s.email.trim().toLowerCase()===email)
    ||(data.staff||[]).find(s=>s.name===session.name)
    ||(isAdmin()?(data.staff||[]).find(s=>s.role==="管理者"):null)||null;
 };
 const staffName=id=>data.staff.find(s=>s.id===id)?.name||"削除済み職員";
 const type=id=>data.types.find(t=>t.id===id);
 const typeName=id=>type(id)?.name||"未設定";
 const typeClass=id=>"work";
 const shiftLabel=sh=>sh?.isLeave?(sh.leaveName||data.leaveTypes.find(x=>x.id===sh.leaveTypeId)?.name||"休暇"):typeName(sh?.typeId);
 const shiftColor=sh=>sh?.isLeave?(data.leaveTypes.find(x=>x.id===sh.leaveTypeId)?.color||"#82909f"):(type(sh?.typeId)?.color||"#3978e8");
 const leaveTypeOptions=selected=>data.leaveTypes.map(t=>`<option value="${t.id}" ${t.id===selected?"selected":""}>${escapeHTML(t.name)}</option>`).join("");
 const applyLeaveRequest=r=>{
  const start=r.startDate||r.date,end=r.endDate||r.date;
  let d=new Date(start+"T00:00:00"),last=new Date(end+"T00:00:00");
  while(d<=last){const day=dateISO(d),existing=data.shifts.find(x=>x.staffId===r.staffId&&x.date===day);const lt=data.leaveTypes.find(x=>x.id===r.leaveTypeId);
   const entry={id:existing?.id||uid("sh"),staffId:r.staffId,date:day,typeId:"",leaveTypeId:r.leaveTypeId,leaveName:lt?.name||r.leaveName||"休暇",isLeave:true,leaveRequestId:r.id};
   if(existing)Object.assign(existing,entry);else data.shifts.push(entry);d.setDate(d.getDate()+1);
  }
 };
 const heading=(title,desc,actions="")=>`<div class="page-heading"><div><h1>${title}</h1><p>${desc}</p></div><div class="heading-actions">${actions}</div></div>`;
 const button=(label,action,cls="primary")=>`<button class="btn ${cls}" data-action="${action}">${label}</button>`;
 const stat=(label,value,foot,icon)=>`<div class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`;
 const modal=(title,body,submit="保存")=>{const old=$("#modalBackdrop");if(old)old.remove();document.body.insertAdjacentHTML("beforeend",`<div class="modal-backdrop" id="modalBackdrop"><section class="modal"><div class="modal-head"><h2>${title}</h2><button class="icon-button" data-action="close-modal">✕</button></div>${body}<div class="modal-footer"><button class="btn secondary" data-action="close-modal">キャンセル</button><button class="btn primary" data-action="modal-save">${submit}</button></div></section></div>`);};
 const staffOptions=selected=>data.staff.filter(s=>s.active).map(s=>`<option value="${s.id}" ${s.id===selected?"selected":""}>${escapeHTML(s.name)}</option>`).join("");
 const typeOptions=selected=>data.types.map(t=>`<option value="${t.id}" ${t.id===selected?"selected":""}>${escapeHTML(t.name)}</option>`).join("");
 function dashboard(){
  const today=dateISO(new Date()),admin=isAdmin(),me=currentStaff();
  const todayShifts=data.shifts.filter(s=>s.date===today&&!s.isLeave&&type(s.typeId)?.counted);
  const active=data.staff.filter(s=>s.active).length;
  const pending=data.requests.filter(r=>r.status==="申請中"&&(admin||r.staffId===me?.id)).sort((a,b)=>String(b.createdAt||b.date).localeCompare(String(a.createdAt||a.date)));
  const workingIds=new Set(data.attendance.filter(a=>a.date===today&&a.clockIn&&!a.clockOut).map(a=>a.staffId));
  const working=workingIds.size;
  const pendingList=pending.slice(0,5).map(r=>`<article class="dashboard-request-row"><div class="dashboard-request-main"><b>${escapeHTML(staffName(r.staffId))}</b><small>${r.requestType==="leave"?"休暇申請":"勤務形態の希望"} ・ ${formatDate(r.startDate||r.date,true)}${r.endDate&&r.endDate!==r.startDate?" ～ "+formatDate(r.endDate,true):""}</small><small>${escapeHTML(r.requestType==="leave"?(data.leaveTypes.find(x=>x.id===r.leaveTypeId)?.name||r.leaveName||"休暇"):(type(r.typeId)?.name||"勤務形態指定なし"))}${r.note?" ・ "+escapeHTML(r.note):""}</small></div><div class="dashboard-request-actions"><span class="pill orange">未承認</span>${admin?`<button class="text-button" data-action="request-status" data-id="${r.id}" data-status="承認">承認</button><button class="text-button danger-text" data-action="request-status" data-id="${r.id}" data-status="却下">却下</button>`:""}</div></article>`).join("");
  return heading("ダッシュボード","事業所の勤務状況を確認できます。")+`<div class="stats-grid">${stat("登録職員数",active+" 名","現在有効な職員","♙")}${stat("本日の勤務予定",todayShifts.length+" 名","本日の勤務登録","▦")}${stat("未承認の勤務希望",pending.length+" 件","確認が必要な申請","☷")}${stat("現在勤務中",working+" 名","出勤済み・退勤打刻前","◷")}</div><div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h2>本日の勤務</h2><p>${formatDate(today,true)} の勤務予定</p></div><button class="text-button" data-page="shifts">勤務表を見る →</button></div><div class="schedule-list">${todayShifts.length?todayShifts.map(s=>{const t=type(s.typeId);return `<div class="schedule-row"><div class="staff-avatar">${escapeHTML(staffName(s.staffId).slice(0,1))}</div><div class="schedule-info"><b>${escapeHTML(staffName(s.staffId))}</b><small>${t?.start||"—"}〜${t?.end||"—"}</small></div><span class="shift-tag">${escapeHTML(t?.name||"")}</span></div>`}).join(""):`<div class="empty">本日の勤務登録はありません。</div>`}</div></section><section class="panel"><div class="panel-head"><div><h2>未承認の勤務希望・休暇申請</h2><p>${admin?"全職員からの申請":"自分の申請"} ・ ${pending.length} 件</p></div><button class="text-button" data-page="requests">申請を確認 →</button></div><div class="activity-list">${pendingList||'<div class="empty">未承認の申請はありません。</div>'}</div></section><section class="panel"><div class="panel-head"><div><h2>最近のお知らせ</h2><p>事業所からの連絡</p></div><button class="text-button" data-page="messages">すべて見る →</button></div><div class="activity-list">${data.messages.slice().reverse().slice(0,4).map(m=>`<div class="activity"><span class="activity-dot"></span><div><b>${escapeHTML(m.title)}</b><small>${formatDate(m.date)} ・ ${escapeHTML(m.body.slice(0,48))}</small></div></div>`).join("")||'<div class="empty">お知らせはありません。</div>'}</div></section></div>`;
 }

 function shifts(){
  const [yy,mm]=month.split("-").map(Number),days=new Date(yy,mm,0).getDate();
  const dates=Array.from({length:days},(_,i)=>`${month}-${String(i+1).padStart(2,"0")}`);
  const typeLegend=`<div class="shift-legend">${data.types.map(t=>`<span><i style="background:${t.color||"#3978e8"}"></i>${escapeHTML(t.name)}</span>`).join("")}</div>`;
  let body="";
  if(shiftTab==="month"){
   body=`${typeLegend}<div class="content-card table-wrap"><table class="calendar-table"><thead><tr><th>職員名</th>${dates.map(d=>`<th>${Number(d.slice(-2))}<br><small>${["日","月","火","水","木","金","土"][new Date(d+"T00:00:00").getDay()]}</small></th>`).join("")}</tr></thead><tbody>${data.staff.filter(s=>s.active).map(st=>`<tr><td><b>${escapeHTML(st.name)}</b></td>${dates.map(d=>{const sh=data.shifts.find(x=>x.staffId===st.id&&x.date===d);return `<td><span class="calendar-cell ${sh?typeClass(sh.typeId):"empty-cell"}" ${sh?`style="background:${shiftColor(sh)};color:#fff"`:""} data-action="edit-cell" data-staff="${st.id}" data-date="${d}" title="クリックして勤務を登録">${sh?escapeHTML(shiftLabel(sh)):"＋"}</span></td>`}).join("")}</tr>`).join("")}</tbody></table></div>`;
  }else if(shiftTab==="day"){
   // 0:00〜24:00の時間軸。前日から続く夜勤も当日に表示する。
   const startHour=0,endHour=24,totalHours=24;
   const people=data.staff.filter(s=>s.active);
   const prevDate=dateOffset(selectedDate,-1);
   const dayShifts=data.shifts.filter(s=>s.date===selectedDate||s.date===prevDate);
   const ticks=Array.from({length:9},(_,i)=>i*3);
   const dateNav=`<div class="day-date-nav"><button class="day-arrow" data-action="day-offset" data-offset="-1" aria-label="前日">◀ 前日</button><strong>${formatDate(selectedDate,true)}</strong><button class="day-arrow" data-action="day-offset" data-offset="1" aria-label="翌日">明日 ▶</button><span class="day-nav-spacer"></span><button class="text-button" data-action="day-today">今日</button></div>`;
   body=`${dateNav}<div class="timeline-card"><div class="timeline-scroll"><div class="timeline-grid" style="--timeline-hours:${totalHours}"><div class="timeline-corner">職員名</div><div class="timeline-axis">${ticks.map(h=>`<span style="left:${h/totalHours*100}%">${String(h).padStart(2,"0")}:00</span>`).join("")}</div>${people.map(st=>{const staffShifts=dayShifts.filter(x=>x.staffId===st.id);let bars="";staffShifts.forEach(sh=>{const t=type(sh.typeId);if(!t?.start||!t?.end)return;const [a,b]=t.start.split(":").map(Number),[c,d]=t.end.split(":").map(Number);let from=a*60+b,to=c*60+d;if(to<=from)to+=1440;const shiftStart=sh.date===selectedDate?from:from-1440;const shiftEnd=sh.date===selectedDate?to:to-1440;const left=Math.max(0,shiftStart),right=Math.min(1440,shiftEnd);if(right<=left)return;const continues=sh.date===prevDate;const label=continues?`${t.name}（前日から）`:t.name;const editAttrs=continues?"disabled":`data-action="edit-shift" data-id="${sh.id}"`;bars+=`<button class="timeline-bar ${continues?"continued-bar":""}" style="left:${left/1440*100}%;width:${(right-left)/1440*100}%;background:${t.color||"#3978e8"}" ${editAttrs} title="${escapeHTML(t.name)} ${t.start}〜${t.end}"><b>${escapeHTML(label)}</b><small>${t.start}〜${t.end}</small></button>`;});const hasCurrent=staffShifts.some(x=>x.date===selectedDate);return `<div class="timeline-name">${escapeHTML(st.name)}</div><div class="timeline-track">${ticks.map(h=>`<i style="left:${h/totalHours*100}%"></i>`).join("")}${bars}${!hasCurrent?`<button class="timeline-empty" data-action="edit-cell" data-staff="${st.id}" data-date="${selectedDate}">＋ 勤務を登録</button>`:""}</div>`}).join("")}</div></div></div>`;
  }else{
   const active=data.staff.filter(s=>s.active),selected=active.some(s=>s.id===personId)?personId:(active[0]?.id||"");
   if(selected)personId=selected;
   const first=new Date(yy,mm-1,1),offset=first.getDay(),cells=Math.ceil((offset+days)/7)*7;
   body=`<div class="toolbar person-picker"><label>職員<select id="personPicker">${active.map(st=>`<option value="${st.id}" ${st.id===selected?"selected":""}>${escapeHTML(st.name)}</option>`).join("")}</select></label></div><div class="personal-calendar"><div class="personal-weekdays">${["日","月","火","水","木","金","土"].map(x=>`<b>${x}</b>`).join("")}</div><div class="personal-days">${Array.from({length:cells},(_,i)=>{const day=i-offset+1;if(day<1||day>days)return `<div class="personal-day outside"></div>`;const d=`${month}-${String(day).padStart(2,"0")}`,sh=data.shifts.find(x=>x.staffId===selected&&x.date===d),t=sh&&type(sh.typeId);return `<button class="personal-day ${sh?"has-shift":""}" data-action="edit-cell" data-staff="${selected}" data-date="${d}"><span class="personal-date">${day}</span>${sh?`<span class="personal-shift" style="background:${shiftColor(sh)}">${escapeHTML(shiftLabel(sh))}</span><small>${t?.start&&t?.end?`${t.start}〜${t.end}`:sh.isLeave?"休暇":""}</small>`:`<span class="personal-add">＋</span>`}</button>`}).join("")}</div></div>`;
  }
  return heading("勤務表","勤務の登録・変更・確認を行います。",`${button("＋ 勤務形態を登録","add-type","outline")} ${button("＋ 勤務を登録","add-shift")}`)+`<div class="tabs"><button class="tab ${shiftTab==="month"?"active":""}" data-tab="month">月間・全職員</button><button class="tab ${shiftTab==="day"?"active":""}" data-tab="day">日別・全職員</button><button class="tab ${shiftTab==="person"?"active":""}" data-tab="person">月間・個人</button></div><div class="toolbar">${shiftTab!=="day"?`<div class="month-nav"><button class="day-arrow" data-action="month-offset" data-offset="-1" aria-label="前月">◀</button><strong>${month.replace("-","年")}月</strong><button class="day-arrow" data-action="month-offset" data-offset="1" aria-label="翌月">▶</button></div>`:`<input type="date" id="datePicker" value="${selectedDate}">`}<span class="grow"></span><div class="shift-toolbar-actions">${button("前月コピー","copy-month","outline")} ${button("CSV出力","export-csv","outline")}</div></div>${body}<p class="muted" style="font-size:10px;margin-top:10px">※勤務表のセル・勤務バーをクリックすると勤務を登録・変更できます。</p>`;
 }
 function staffPage(){return heading("職員管理","職員の基本情報を登録・管理します。",button("＋ 職員を追加","add-staff"))+`<div class="toolbar"><input id="staffSearch" placeholder="職員名・メールアドレスで検索"><span class="grow"></span><span class="pill">${data.staff.filter(s=>s.active).length} 名 登録中</span></div><div class="content-card table-wrap staff-table-wrap"><table><thead><tr><th>職員名</th><th>役割</th><th>雇用形態</th><th>メールアドレス</th><th>状態</th><th>操作</th></tr></thead><tbody>${data.staff.map(s=>`<tr data-staff-row="${s.id}"><td data-label="職員名"><b>${escapeHTML(s.name)}</b></td><td data-label="役割">${escapeHTML(s.role)}</td><td data-label="雇用形態">${escapeHTML(s.employment)}</td><td data-label="メールアドレス">${escapeHTML(s.email||"—")}</td><td data-label="状態"><span class="pill ${s.active?"green":"red"}">${s.active?"在籍":"停止"}</span></td><td data-label="操作" class="staff-row-actions"><button class="text-button" data-action="edit-staff" data-id="${s.id}">編集</button> <button class="text-button" data-action="toggle-staff" data-id="${s.id}">${s.active?"停止":"再開"}</button> <button class="text-button danger-text" data-action="delete-staff" data-id="${s.id}">削除</button></td></tr>`).join("")}</tbody></table></div>`;}
 function typesPage(){return heading("勤務形態","実際に勤務する勤務形態だけを登録します。休暇は別に管理します。",button("＋ 勤務形態を追加","add-type"))+`<div class="content-card table-wrap"><table><thead><tr><th>勤務形態</th><th>開始</th><th>終了</th><th>休憩</th><th>集計対象</th><th></th></tr></thead><tbody>${data.types.map(t=>`<tr><td><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${t.color};margin-right:8px"></span><b>${escapeHTML(t.name)}</b></td><td>${t.start||"—"}</td><td>${t.end||"—"}</td><td>${t.break}分</td><td>${t.counted?"対象":"対象外"}</td><td><button class="text-button" data-action="edit-type" data-id="${t.id}">編集</button> <button class="text-button" data-action="delete-type" data-id="${t.id}">削除</button></td></tr>`).join("")||'<tr><td colspan="6" class="empty">勤務形態がありません。</td></tr>'}</tbody></table></div><section class="content-card leave-type-card"><div class="panel-head"><div><h2>休暇パターン</h2><p>有給休暇・病気休暇・特別休暇などを自由に登録・編集・削除できます。</p></div>${button("＋ 休暇パターンを追加","add-leave-type","outline")}</div><div class="leave-type-list">${data.leaveTypes.map(t=>`<div class="leave-type-item"><span class="leave-color" style="background:${t.color}"></span><b>${escapeHTML(t.name)}</b><span class="grow"></span><button class="text-button" data-action="edit-leave-type" data-id="${t.id}">編集</button><button class="text-button danger-text" data-action="delete-leave-type" data-id="${t.id}">削除</button></div>`).join("")||'<div class="empty">休暇の種類がありません。</div>'}</div></section>`;}
 function requestBubble(r,admin){
  const isLeave=r.requestType==="leave";
  const leave=data.leaveTypes.find(x=>x.id===r.leaveTypeId);
  const dateText=formatDate(r.startDate||r.date,true)+(r.endDate&&r.endDate!==r.startDate?" ～ "+formatDate(r.endDate,true):"");
  let detail="";
  if(isLeave) detail="休暇種類："+(leave?.name||r.leaveName||"未設定");
  else detail="希望勤務："+typeName(r.typeId)+((r.startTime||r.endTime)?" ・ "+(r.startTime||"未指定")+"～"+(r.endTime||"未指定"):"");
  const statusClass=r.status==="承認"?"green":r.status==="却下"?"red":"orange";
  const actions=admin&&r.status==="申請中"?`<div class="request-actions"><button class="text-button" data-action="request-status" data-id="${r.id}" data-status="承認">承認</button><button class="text-button danger-text" data-action="request-status" data-id="${r.id}" data-status="却下">却下</button></div>`:"";
  return `<article class="request-bubble"><div class="request-bubble-top"><b>${isLeave?"休暇申請":"勤務形態の希望"} ・ ${dateText}</b><span class="pill ${statusClass}">${escapeHTML(r.status||"申請中")}</span></div><div class="request-bubble-detail">${escapeHTML(detail)}</div>${r.note?`<p>${escapeHTML(r.note)}</p>`:""}${actions}</article>`;
 }
 function requestsPage(){
  const admin=isAdmin(),me=currentStaff();
  const allRequests=Array.isArray(data.requests)?data.requests:[];
  const visible=admin?allRequests.slice():allRequests.filter(r=>me&&r.staffId===me.id);
  const staffList=admin?data.staff.filter(s=>s.active):me?[me]:[];
  const grouped=staffList.map(st=>({staff:st,items:visible.filter(r=>r.staffId===st.id).sort((a,b)=>String(a.createdAt||a.date).localeCompare(String(b.createdAt||b.date)))})).filter(g=>g.items.length);
  const summary=staffList.map(st=>{const mine=visible.filter(r=>r.staffId===st.id);return `<div class="request-person-row"><span class="request-avatar">${escapeHTML(st.name.slice(0,1))}</span><span><b>${escapeHTML(st.name)}</b><small>${mine.length} 件の申請</small></span><span class="request-count">${mine.filter(r=>r.status==="申請中").length} 未承認</span></div>`}).join("");
  const chats=grouped.map(g=>`<section class="request-chat-group"><header><span class="request-avatar">${escapeHTML(g.staff.name.slice(0,1))}</span><div><b>${escapeHTML(g.staff.name)}</b><small>申請・勤務希望</small></div></header><div class="request-chat-messages">${g.items.map(r=>requestBubble(r,admin)).join("")}</div></section>`).join("")||'<div class="empty request-empty">スタッフからの勤務希望・休暇申請はまだありません。</div>';
  const actions=admin?button("＋ 休暇を手動登録","manual-leave","outline"):button("＋ 希望・休暇を申請","add-request");
  return heading("勤務希望・休暇申請",admin?"スタッフから届いた勤務形態の希望と休暇申請を確認・承認します。":"勤務形態の希望や休暇を申請できます。",actions)+`<div class="request-board"><aside class="request-people panel"><div class="panel-head"><div><h2>${admin?"職員ごとの申請状況":"提出状況"}</h2><p>申請件数と未承認件数</p></div></div>${summary||'<div class="empty">表示できる職員がいません。</div>'}</aside><section class="request-feed panel"><div class="panel-head"><div><h2>${admin?"スタッフからの申請":"自分の申請履歴"}</h2><p>${admin?"申請ごとに承認・却下できます。承認した休暇は勤務表に反映されます。":"申請の状況を確認できます。"}</p></div></div>${chats}</section></div>`;
 }

 function attendancePage(){
  const today=dateISO(new Date()),admin=isAdmin(),me=currentStaff();
  // 管理者は全員分を閲覧できるが、打刻操作は本人の行だけに表示する。
  const visibleStaff=admin?data.staff.filter(s=>s.active):(me?[me]:[]);
  const rows=data.attendance.filter(a=>a.date===today);
  const content=visibleStaff.map(st=>{const a=rows.find(x=>x.staffId===st.id),isMe=!!me&&st.id===me.id;const actions=isMe?(!a||!a.clockIn?`<button class="btn small primary" data-action="clock" data-id="${st.id}" data-kind="in">出勤</button>`:!a.clockOut?`<button class="btn small outline" data-action="clock" data-id="${st.id}" data-kind="out">退勤</button> <button class="text-button" data-action="break" data-id="${st.id}">休憩</button>`:'<span class="pill green">退勤済み</span>'):'<span class="muted">閲覧のみ</span>';
   return `<tr class="attendance-row ${isMe?"my-attendance":""}"><td data-label="職員"><b>${escapeHTML(st.name)}</b>${isMe?'<small class="me-label">自分</small>':''}</td><td data-label="出勤">${a?.clockIn||"—"}</td><td data-label="退勤">${a?.clockOut||"—"}</td><td data-label="休憩開始">${a?.breakStart||"—"}</td><td data-label="休憩終了">${a?.breakEnd||"—"}</td><td data-label="打刻">${actions}</td></tr>`}).join("");
  return heading("出退勤打刻",admin?"全職員の状況を閲覧できます。打刻できるのは自分の行だけです。":"自分の出勤・退勤・休憩を記録します。",`<span class="pill blue">${formatDate(today,true)}</span>`)+(!me?`<div class="content-card empty">ログイン中のアカウントに対応する職員情報が見つかりません。管理者に職員メールアドレスの登録を依頼してください。</div>`:`<div class="content-card table-wrap attendance-table-wrap"><table><thead><tr><th>職員</th><th>出勤</th><th>退勤</th><th>休憩開始</th><th>休憩終了</th><th>${admin?"操作・権限":"打刻"}</th></tr></thead><tbody>${content||'<tr><td colspan="6" class="empty">表示できる職員がいません。</td></tr>'}</tbody></table></div>`);
 }
 function recordsPage(){const admin=isAdmin(),me=currentStaff();let rows=data.attendance.slice().sort((a,b)=>b.date.localeCompare(a.date));if(!admin)rows=me?rows.filter(a=>a.staffId===me.id):[];return heading("勤怠実績",admin?"全職員の出退勤記録を確認できます。":"自分の出退勤記録を確認できます。",button("CSV出力","export-attendance","outline"))+`<div class="content-card table-wrap"><table><thead><tr><th>日付</th><th>職員</th><th>出勤</th><th>退勤</th><th>休憩</th><th>実働時間</th></tr></thead><tbody>${rows.map(a=>{let mins=0;if(a.clockIn&&a.clockOut){const [h1,m1]=a.clockIn.split(":").map(Number),[h2,m2]=a.clockOut.split(":").map(Number);let end=h2*60+m2;if(end<h1*60+m1)end+=1440;mins=Math.max(0,end-(h1*60+m1)-(a.breakMinutes||0));}return `<tr><td>${formatDate(a.date,true)}</td><td>${escapeHTML(staffName(a.staffId))}</td><td>${a.clockIn||"—"}</td><td>${a.clockOut||"—"}</td><td>${a.breakMinutes||0}分</td><td>${a.clockOut?Math.floor(mins/60)+"時間"+mins%60+"分":"—"}</td></tr>`}).join("")||'<tr><td colspan="6" class="empty">勤怠記録はありません。</td></tr>'}</tbody></table></div>`;}
 function messagesPage(){return heading("連絡・お知らせ","職員への連絡事項を掲載します。",button("＋ お知らせを作成","add-message"))+`<div class="content-card">${data.messages.slice().reverse().map(m=>`<article class="message-card"><b>${escapeHTML(m.title)}</b><p>${escapeHTML(m.body)}</p><small>${formatDate(m.date)}</small></article>`).join("")||'<div class="empty">お知らせはありません。</div>'}</div>`;}
 function settingsPage(){return heading("事業所設定","事業所の基本情報を設定します。")+`<form id="settingsForm" class="form-card"><h2 class="section-title">基本情報</h2><div class="form-grid"><label>事業所名<input name="name" value="${escapeHTML(data.org.name)}" required></label><label>電話番号<input name="phone" value="${escapeHTML(data.org.phone||"")}" placeholder="000-0000-0000"></label><label class="wide">住所<input name="address" value="${escapeHTML(data.org.address||"")}"></label><label>締め日<select name="closingDay"><option ${data.org.closingDay==="末日"?"selected":""}>末日</option>${Array.from({length:28},(_,i)=>`<option ${data.org.closingDay===String(i+1)?"selected":""}>${i+1}</option>`).join("")}</select></label></div><div class="form-actions"><button class="btn primary">設定を保存</button></div></form><div class="form-card appearance-card" style="margin-top:16px"><h2 class="section-title">表示設定</h2><label for="themeSelect">画面のテーマ<select id="themeSelect"><option value="light" ${localStorage.getItem("shiftPlusTheme")==="dark"?"":"selected"}>ライトモード</option><option value="dark" ${localStorage.getItem("shiftPlusTheme")==="dark"?"selected":""}>ダークモード</option></select></label><p class="muted">選択した表示モードは、このブラウザに保存されます。</p></div><div class="form-card" style="margin-top:16px"><h2 class="section-title">デモデータ</h2><p class="muted">このサイトは現在ブラウザ内のLocalStorageにデータを保存しています。ブラウザや端末が変わるとデータは共有されません。</p><button class="btn danger" data-action="reset-demo">サンプルデータに戻す</button></div>`;}

 const render=()=>{data=ShiftStore.load();data.requests=Array.isArray(data.requests)?data.requests:[];data.leaveTypes=Array.isArray(data.leaveTypes)?data.leaveTypes:[];$("#orgNameSide").textContent=data.org?.name||"Shift+";$("#sideUser").textContent=session.name||"管理者";$("#todayLabel").textContent=new Date().toLocaleDateString("ja-JP",{year:"numeric",month:"long",day:"numeric",weekday:"short"});$("#pageCrumb").textContent=pageNames[page]||"ダッシュボード";$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$$(".bottom-nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));const views={dashboard,shifts,staff:staffPage,types:typesPage,requests:requestsPage,attendance:attendancePage,records:recordsPage,messages:messagesPage,settings:settingsPage};try{$("#pageContent").innerHTML=views[page]();}catch(err){console.error("Shift+ page render error:",page,err);$("#pageContent").innerHTML=`<div class="content-card empty">画面の読み込みに失敗しました。ページを再読み込みしてください。<br><button class="btn outline" data-action="retry-render">再読み込み</button></div>`;}};
 function openShift(staffId="",date=selectedDate,id=""){editingId=id;const s=data.shifts.find(x=>x.id===id);if(s?.isLeave){modal("休暇表示を編集",`<form id="modalForm" class="modal-form"><label>職員<select name="staffId" required>${staffOptions(s.staffId)}</select></label><label>日付<input type="date" name="date" value="${s.date}" required></label><label>休暇の種類<select name="leaveTypeId" required>${leaveTypeOptions(s.leaveTypeId)}</select></label></form><button class="text-button" style="margin-top:12px" data-action="delete-shift" data-id="${s.id}">この休暇表示を削除</button>`);return;}modal(s?"勤務を編集":"勤務を登録",`<form id="modalForm" class="modal-form"><label>職員<select name="staffId" required>${staffOptions(s?.staffId||staffId)}</select></label><label>勤務日<input type="date" name="date" value="${s?.date||date}" required></label><label>勤務形態<select name="typeId" required>${typeOptions(s?.typeId)}</select></label><label>備考<input name="note" value="${escapeHTML(s?.note||"")}" placeholder="任意"></label></form>${s?`<button class="text-button" style="margin-top:12px" data-action="delete-shift" data-id="${s.id}">この勤務を削除</button>`:""}`);}
 function openStaff(id=""){const s=data.staff.find(x=>x.id===id);editingId=id;modal(s?"職員情報を編集":"職員を追加",`<form id="modalForm" class="modal-form"><label>職員名<input name="name" required value="${escapeHTML(s?.name||"")}"></label><label>役割<select name="role"><option ${s?.role==="職員"?"selected":""}>職員</option><option ${s?.role==="管理者"?"selected":""}>管理者</option></select></label><label>雇用形態<select name="employment"><option>常勤</option><option ${s?.employment==="非常勤"?"selected":""}>非常勤</option><option ${s?.employment==="パート"?"selected":""}>パート</option></select></label><label>メールアドレス<input type="email" name="email" value="${escapeHTML(s?.email||"")}"></label></form>`);}
 function openType(id=""){const t=data.types.find(x=>x.id===id);editingId=id;modal(t?"勤務形態を編集":"勤務形態を追加",`<form id="modalForm" class="modal-form"><label>勤務形態名<input name="name" required value="${escapeHTML(t?.name||"")}"></label><div class="form-grid"><label>開始時間<input type="time" name="start" value="${t?.start||"09:00"}"></label><label>終了時間<input type="time" name="end" value="${t?.end||"18:00"}"></label></div><p class="muted form-hint">終了時刻が開始時刻より早い場合は、翌日終了の勤務として扱います。</p><label>休憩時間（分）<input type="number" name="break" min="0" value="${t?.break??60}"></label><label>表示色<input type="color" name="color" value="${t?.color||"#3978e8"}"></label><label><span><input type="checkbox" name="counted" ${t?.counted!==false?"checked":""} style="width:auto"> 勤務時間の集計対象にする</span></label></form>`);}
 function openRequest(){const me=currentStaff();if(!me){showToast("ログイン中のアカウントに対応する職員情報がありません。");return;}modal("希望・休暇申請",`<form id="modalForm" class="modal-form"><p class="muted">提出者：${escapeHTML(me.name)}</p><label>申請の種類<select name="requestType" id="requestType"><option value="leave">休暇申請</option><option value="shift">勤務形態の希望</option></select></label><div id="leaveRequestFields"><label>休暇の種類<select name="leaveTypeId">${leaveTypeOptions()}</select></label><div class="form-grid"><label>開始日<input type="date" name="startDate" value="${selectedDate}" required></label><label>終了日<input type="date" name="endDate" value="${selectedDate}" required></label></div></div><div id="shiftRequestFields" hidden><label>希望日<input type="date" name="date" value="${selectedDate}"></label><label>希望する勤務形態<select name="typeId"><option value="">指定なし</option>${typeOptions()}</select></label><div class="form-grid"><label>希望開始時間<input type="time" name="startTime"></label><label>希望終了時間<input type="time" name="endTime"></label></div></div><label>備考・理由<textarea name="note" rows="3" placeholder="希望理由や連絡事項を入力"></textarea></label></form>`);}
 function openLeaveType(id=""){const t=data.leaveTypes.find(x=>x.id===id);editingId=id;modal(t?"休暇の種類を編集":"休暇の種類を追加",`<form id="modalForm" class="modal-form"><label>休暇名<input name="name" required value="${escapeHTML(t?.name||"")}" placeholder="例：年次有給休暇、病気休暇"></label><label>表示色<input type="color" name="color" value="${t?.color||"#82909f"}"></label></form>`);}
 function openManualLeave(){modal("休暇を手動登録",`<form id="modalForm" class="modal-form"><label>職員<select name="staffId" required>${staffOptions()}</select></label><label>休暇の種類<select name="leaveTypeId" required>${leaveTypeOptions()}</select></label><div class="form-grid"><label>開始日<input type="date" name="startDate" value="${selectedDate}" required></label><label>終了日<input type="date" name="endDate" value="${selectedDate}" required></label></div><label>備考<input name="note" placeholder="任意"></label></form>`);}


 function openMessage(){modal("お知らせを作成",`<form id="modalForm" class="modal-form"><label>タイトル<input name="title" required></label><label>本文<textarea name="body" rows="5" required></textarea></label></form>`,"公開する");}
 function saveModal(){const f=$("#modalForm");if(!f||!f.reportValidity())return;const v=Object.fromEntries(new FormData(f).entries());const title=$("#modalBackdrop .modal-head h2")?.textContent||"";
  if(title.includes("休暇表示を編集")){const sh=data.shifts.find(x=>x.id===editingId);const lt=data.leaveTypes.find(x=>x.id===v.leaveTypeId);if(sh)Object.assign(sh,{staffId:v.staffId,date:v.date,typeId:"",leaveTypeId:v.leaveTypeId,leaveName:lt?.name||"休暇",isLeave:true});}
  else if(title.includes("勤務を")){if(editingId){Object.assign(data.shifts.find(x=>x.id===editingId),v)}else data.shifts.push({id:uid("sh"),...v});}
  else if(title.includes("職員情報を編集")||title.includes("職員を追加")){
   const oldStaff=editingId?data.staff.find(x=>x.id===editingId):null;
   if(editingId&&oldStaff){
    const oldEmail=String(oldStaff.email||"").toLowerCase();
    Object.assign(oldStaff,v);
    const account=data.users.find(u=>String(u.email||"").trim().toLowerCase()===oldEmail||String(u.email||"").trim().toLowerCase()===String(v.email||"").trim().toLowerCase()||String(u.name||"").trim()===String(oldStaff.name||"").trim()||String(u.name||"").trim()===String(v.name||"").trim())||(oldStaff.role==="管理者"?data.users.find(u=>roleIsAdmin(u.role)):null);
    const accountEmailBefore=String(account?.email||"").toLowerCase();
    if(account){account.name=v.name;account.email=v.email;account.role=v.role==="管理者"?"admin":"staff";}
    if(oldEmail===String(session.email||"").trim().toLowerCase()||accountEmailBefore===String(session.email||"").trim().toLowerCase()||String(v.email||"").trim().toLowerCase()===String(session.email||"").trim().toLowerCase()||String(session.name||"").trim()===String(oldStaff.name||"").trim()){
     session.name=v.name;session.role=v.role==="管理者"?"admin":"staff";if(v.email)session.email=v.email;ShiftStore.setSession(session);
    }
    if(data.currentUser&&(String(data.currentUser.email||"").trim().toLowerCase()===oldEmail||String(data.currentUser.name||"").trim()===String(oldStaff.name||"").trim())){data.currentUser.name=v.name;if(v.email)data.currentUser.email=v.email;data.currentUser.role=v.role==="管理者"?"admin":"staff";}
   }else data.staff.push({id:uid("s"),...v,active:true});
  }
  else if(title.includes("勤務形態を")){v.break=Number(v.break||0);v.counted=f.elements.counted.checked;if(editingId)Object.assign(data.types.find(x=>x.id===editingId),v);else data.types.push({id:uid("t"),...v});}
  else if(title.includes("休暇の種類")){if(editingId)Object.assign(data.leaveTypes.find(x=>x.id===editingId),v);else data.leaveTypes.push({id:uid("lv"),...v});}
  else if(title.includes("希望・休暇申請")){const requestType=v.requestType||"leave";const request={id:uid("r"),staffId:currentStaff()?.id||"",requestType,status:"申請中",createdAt:new Date().toISOString(),note:v.note||"",...(requestType==="leave"?{leaveTypeId:v.leaveTypeId,startDate:v.startDate,endDate:v.endDate,date:v.startDate}:{date:v.date,typeId:v.typeId||"",startTime:v.startTime||"",endTime:v.endTime||""})};if(requestType==="leave"&&request.endDate<request.startDate){showToast("終了日は開始日以降の日付にしてください。");return;}data.requests.push(request);}
  else if(title.includes("休暇を手動登録")){if(v.endDate<v.startDate){showToast("終了日は開始日以降の日付にしてください。");return;}applyLeaveRequest({...v,id:uid("manual"),leaveName:data.leaveTypes.find(x=>x.id===v.leaveTypeId)?.name});}
  else if(title.includes("お知らせ"))data.messages.push({id:uid("m"),...v,date:dateISO(new Date())});
  save();$("#modalBackdrop").remove();render();showToast("保存しました");}

 function exportCSV(rows,headers,filename){const csv=[headers,...rows].map(r=>r.map(x=>`"${String(x??"").replace(/"/g,'""')}"`).join(",")).join("\r\n");const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);showToast("CSVを出力しました");}
 document.addEventListener("click",e=>{const nav=e.target.closest("button[data-page],a[data-page]");if(nav){e.preventDefault();const next=nav.dataset.page;if(pageNames[next]){page=next;$("#sidebar").classList.remove("open");render();}return;}const tab=e.target.closest("[data-tab]");if(tab){shiftTab=tab.dataset.tab;render();return;}const b=e.target.closest("[data-action]");if(!b)return;const a=b.dataset.action,id=b.dataset.id;
 switch(a){
 case"retry-render":render();break;
 case"month-offset":{const [y,m]=month.split("-").map(Number),d=new Date(y,m-1+Number(b.dataset.offset||0),1);month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;render();break;}
 case"day-offset":selectedDate=dateOffset(selectedDate,Number(b.dataset.offset||0));render();break;case"day-today":selectedDate=dateISO(new Date());render();break;
 case"add-shift":openShift();break;case"edit-cell":openShift(b.dataset.staff,b.dataset.date,data.shifts.find(s=>s.staffId===b.dataset.staff&&s.date===b.dataset.date)?.id||"");break;case"edit-shift":openShift("",selectedDate,id);break;
 case"add-staff":openStaff();break;case"edit-staff":openStaff(id);break;case"delete-staff":{const target=data.staff.find(x=>x.id===id);if(!target)break;if(target.email&&target.email.toLowerCase()===String(session.email||"").toLowerCase()){showToast("ログイン中の管理者は削除できません");break;}if(confirm(`${target.name}さんを削除しますか？\n関連する勤務・勤務希望・勤怠記録も削除されます。`)){data.staff=data.staff.filter(x=>x.id!==id);data.users=data.users.filter(x=>String(x.email||"").toLowerCase()!==String(target.email||"").toLowerCase());data.shifts=data.shifts.filter(x=>x.staffId!==id);data.requests=data.requests.filter(x=>x.staffId!==id);data.attendance=data.attendance.filter(x=>x.staffId!==id);save();render();showToast("職員を削除しました");}break;}case"toggle-staff":{const s=data.staff.find(x=>x.id===id);s.active=!s.active;save();render();showToast("職員の状態を変更しました");break;}
 case"add-type":openType();break;case"edit-type":openType(id);break;case"delete-type":if(confirm("この勤務形態を削除しますか？")){data.types=data.types.filter(t=>t.id!==id);save();render();}break;
 case"add-request":openRequest();break;case"add-leave-type":openLeaveType();break;case"edit-leave-type":openLeaveType(id);break;case"delete-leave-type":{const lt=data.leaveTypes.find(x=>x.id===id);if(lt&&confirm(`${lt.name}を削除しますか？既に勤務表へ登録された休暇表示は残ります。`)){data.leaveTypes=data.leaveTypes.filter(x=>x.id!==id);save();render();}break;}case"manual-leave":openManualLeave();break;case"request-status":{if(!isAdmin()){showToast("管理者のみ承認・却下できます。");break;}const r=data.requests.find(x=>x.id===id);if(r&&r.status==="申請中"){if(b.dataset.status==="承認"&&r.requestType==="leave"){const start=r.startDate||r.date,end=r.endDate||r.date;const conflicts=data.shifts.filter(sh=>sh.staffId===r.staffId&&sh.date>=start&&sh.date<=end&&!sh.isLeave);if(conflicts.length&&!confirm("対象日に勤務が登録されています。承認すると既存の勤務を休暇表示に置き換えます。続けますか？"))break;applyLeaveRequest(r);}r.status=b.dataset.status;r.reviewedAt=new Date().toISOString();save();render();showToast(r.status==="承認"&&r.requestType==="leave"?"休暇を承認し、勤務表に反映しました":"申請状態を更新しました");}break;}
 case"add-message":openMessage();break;case"close-modal":$("#modalBackdrop")?.remove();break;case"modal-save":saveModal();break;
 case"delete-shift":if(confirm("この勤務を削除しますか？")){data.shifts=data.shifts.filter(s=>s.id!==id);save();$("#modalBackdrop").remove();render();showToast("削除しました");}break;
 case"clock":{const today=dateISO(new Date()),now=new Date().toTimeString().slice(0,5);let at=data.attendance.find(x=>x.staffId===id&&x.date===today);if(!at){at={id:uid("a"),staffId:id,date:today,breakMinutes:0};data.attendance.push(at);}if(b.dataset.kind==="in")at.clockIn=now;else at.clockOut=now;save();render();showToast("打刻しました");break;}
 case"break":{const today=dateISO(new Date()),at=data.attendance.find(x=>x.staffId===id&&x.date===today);if(!at)break;const now=new Date().toTimeString().slice(0,5);if(!at.breakStart||at.breakEnd){at.breakStart=now;at.breakEnd="";}else{at.breakEnd=now;const [h1,m1]=at.breakStart.split(":").map(Number),[h2,m2]=now.split(":").map(Number);at.breakMinutes=(at.breakMinutes||0)+Math.max(0,h2*60+m2-h1*60-m1);}save();render();showToast("休憩記録を更新しました");break;}
 case"copy-month":if(confirm("前月の勤務を現在の月にコピーしますか？")){const [yy,mm]=month.split("-").map(Number),prev=new Date(yy,mm-2,1),pfx=`${prev.getFullYear()}-${String(prev.getMonth()+1).padStart(2,"0")}-`;const originals=data.shifts.filter(s=>s.date.startsWith(pfx));originals.forEach(s=>{const day=s.date.slice(-2),d=`${month}-${day}`;if(!data.shifts.some(x=>x.staffId===s.staffId&&x.date===d))data.shifts.push({...s,id:uid("sh"),date:d});});save();render();showToast("前月分をコピーしました");}break;
 case"export-csv":exportCSV(data.shifts.filter(s=>s.date.startsWith(month)).map(s=>[s.date,staffName(s.staffId),shiftLabel(s)]),["日付","職員","勤務形態"],"shift_"+month+".csv");break;
 case"export-attendance":{let exportRows=data.attendance.slice();if(!isAdmin()){const me=currentStaff();exportRows=me?exportRows.filter(a=>a.staffId===me.id):[];}exportCSV(exportRows.map(a=>[a.date,staffName(a.staffId),a.clockIn,a.clockOut,a.breakMinutes]),["日付","職員","出勤","退勤","休憩分"],"attendance.csv");break;}
 case"reset-demo":if(confirm("すべてのデモデータを初期状態に戻しますか？")){ShiftStore.reset();data=ShiftStore.load();render();showToast("初期状態に戻しました");}break;
 }
 });
 document.addEventListener("change",e=>{if(e.target.id==="themeSelect"){localStorage.setItem("shiftPlusTheme",e.target.value);document.body.classList.toggle("dark-mode",e.target.value==="dark");showToast(e.target.value==="dark"?"ダークモードに切り替えました":"ライトモードに切り替えました");}if(e.target.id==="monthPicker"){month=e.target.value;render();}if(e.target.id==="datePicker"){selectedDate=e.target.value;render();}if(e.target.id==="personPicker"){personId=e.target.value;render();}if(e.target.id==="staffSearch"){const q=e.target.value.toLowerCase();$$("[data-staff-row]").forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(q));}});
 document.addEventListener("change",e=>{if(e.target.id==="requestType"){const leave=e.target.value==="leave";$("#leaveRequestFields").hidden=!leave;$("#shiftRequestFields").hidden=leave;const start=$("#modalForm [name=startDate]"),end=$("#modalForm [name=endDate]"),date=$("#modalForm [name=date]");if(start)start.required=leave;if(end)end.required=leave;if(date)date.required=!leave;}});
 document.addEventListener("submit",e=>{if(e.target.id==="settingsForm"){e.preventDefault();const v=Object.fromEntries(new FormData(e.target).entries());data.org={...data.org,...v};save();render();showToast("事業所設定を保存しました");}});
 $("#menuToggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
 const doLogout=()=>{if(confirm("ログアウトしますか？")){ShiftStore.clearSession();location.href="login.html";}};
 [$("#logoutBtn"),$("#logoutTopBtn")].filter(Boolean).forEach(el=>el.addEventListener("click",doLogout));
 render();
 // 「現在勤務中」の人数を定期更新し、別タブから戻った際にも最新データを再読込
 window.setInterval(()=>{if(page==="dashboard"){data=ShiftStore.load();render();}},30000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&page==="dashboard"){data=ShiftStore.load();render();}});
})();
