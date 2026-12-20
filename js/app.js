(()=>{
 const session=ShiftStore.getSession();
 if(!session){location.href="login.html";return;}
 let data=ShiftStore.load(),page="dashboard",month=dateISO(new Date()).slice(0,7),selectedDate=dateISO(new Date()),shiftTab="month",editingId=null,personId="";
 data=data&&typeof data==="object"?data:{};
 data.org=data.org&&typeof data.org==="object"?data.org:{name:"会社名未設定"};
 data.users=Array.isArray(data.users)?data.users:[];
 data.staff=Array.isArray(data.staff)?data.staff:[];
 data.types=Array.isArray(data.types)?data.types:[];
 data.shifts=Array.isArray(data.shifts)?data.shifts:[];
 data.attendance=Array.isArray(data.attendance)?data.attendance:[];
 data.messages=Array.isArray(data.messages)?data.messages:[];
 data.requests=Array.isArray(data.requests)?data.requests.filter(Boolean):[];
 data.leaveTypes=Array.isArray(data.leaveTypes)?data.leaveTypes.filter(t=>t&&typeof t==="object"):[
  {id:"lv_paid",name:"年次有給休暇",color:"#d99a36"},
  {id:"lv_sick",name:"病気休暇",color:"#d66b6b"},
  {id:"lv_special",name:"特別休暇",color:"#8b78c8"},
  {id:"lv_other",name:"その他",color:"#82909f"}
 ];
 data.types=data.types.filter(t=>t&&typeof t==="object");
 data.shifts=data.shifts.filter(sh=>sh&&typeof sh==="object");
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
 // v12：デモ職員に検索用のよみがなを補う（職員名が一致する場合のみ）
 Object.entries({s1:["山田 太郎","やまだ たろう"],s2:["佐藤 花子","さとう はなこ"],s3:["鈴木 一郎","すずき いちろう"],s4:["田中 美咲","たなか みさき"],s5:["高橋 健","たかはし けん"]}).forEach(([id,[n,k]])=>{const st=data.staff.find(x=>x.id===id&&x.name===n);if(st&&!st.kana)st.kana=k;});
 ShiftStore.save(data);
 document.body.classList.toggle("dark-mode",localStorage.getItem("shiftPlusTheme")==="dark");
 // スマートフォンで入力欄をタップした際の自動拡大・ピンチ拡大を抑制
 document.addEventListener("gesturestart",e=>e.preventDefault(),{passive:false});
 document.addEventListener("gesturechange",e=>e.preventDefault(),{passive:false});
 document.addEventListener("gestureend",e=>e.preventDefault(),{passive:false});
 const pageNames={dashboard:"ダッシュボード",shifts:"勤務表",requests:"申請・承認",staff:"職員管理",types:"勤務形態",leaveAdmin:"休暇管理",attendance:"出退勤打刻",records:"勤怠実績",messages:"連絡・お知らせ",events:"カレンダー",settings:"事業所設定"};
 const save=()=>{ShiftStore.save(data);};
 const dateOffset=(date,offset)=>{const d=new Date(date+"T00:00:00");d.setDate(d.getDate()+offset);return dateISO(d);};
 const roleIsAdmin=role=>["admin","administrator","管理者"].includes(String(role||"").trim().toLowerCase());
 const isAdmin=()=>{
  const email=String(session.email||"").trim().toLowerCase();
  const account=(data.users||[]).find(u=>String(u.email||"").trim().toLowerCase()===email);
  const linkedStaff=(data.staff||[]).find(st=>String(st.email||"").trim().toLowerCase()===email)
    ||(session.name?(data.staff||[]).find(st=>String(st.name||"").trim()===String(session.name||"").trim()):null);
  // 職員台帳に本人の登録がある場合は、その役割を最優先。古いアカウント権限の残存で全員が管理者になることを防ぐ。
  if(linkedStaff)return roleIsAdmin(linkedStaff.role);
  if(account)return roleIsAdmin(account.role);
  return roleIsAdmin(session.role)||(data.currentUser&&String(data.currentUser.email||"").trim().toLowerCase()===email&&roleIsAdmin(data.currentUser.role));
 };
 const currentStaff=()=>{
  const email=String(session.email||"").trim().toLowerCase();
  return (data.staff||[]).find(s=>s.email&&s.email.trim().toLowerCase()===email)
    ||(data.staff||[]).find(s=>s.name===session.name)
    ||null;
 };
 const punchId=()=>currentStaff()?.id||("account:"+String(session.email||session.name||"admin").toLowerCase());
 const logAudit=(action,detail="")=>{
   data.auditLog=Array.isArray(data.auditLog)?data.auditLog:[];
   data.auditLog.unshift({at:new Date().toISOString(),by:session.name||session.email||"",action,detail});
   data.auditLog=data.auditLog.slice(0,200);
 };
 const isLockedMonth=m=>{const s=String(m);const date=s.length===7?s+"-01":s.slice(0,10);const closing=String(data.org?.closingDay||"末日");const [y,mo,d]=date.split("-").map(Number);let end;if(closing==="末日")end=new Date(y,mo,0);else{const cd=Number(closing);end=d<=cd?new Date(y,mo-1,cd):new Date(y,mo,cd);}return dateISO(new Date())>dateISO(end);};
 const staffName=id=>data.staff.find(s=>s.id===id)?.name||(String(id).startsWith("account:")?(session.name||"管理者"):"削除済み職員");
 let staffQ="",deptFilter="";
 const kana=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s　]+/g,"");
 const matchStaff=st=>{if(!staffQ.trim())return true;const q=kana(staffQ);return kana(st.name).includes(q)||kana(st.kana).includes(q)||kana(st.email).includes(q);};
 const departments=()=>Array.isArray(data.departments)?data.departments:[];
 const deptName=id=>departments().find(d=>d.id===id)?.name||"未所属";
 const visibleStaff=()=>data.staff.filter(s=>s.active&&matchStaff(s)&&(page!=="shifts"||!deptFilter||s.departmentId===deptFilter));
 const searchBox=()=>`<div class="staff-search"><span aria-hidden="true">🔍</span><input id="staffSearch" type="search" value="${escapeHTML(staffQ)}" placeholder="職員名・よみがなで検索" autocomplete="off" enterkeyhint="search"></div>`;
 const canReview=r=>{const me=currentStaff();return isAdmin()&&r.status==="申請中"&&!(me&&r.staffId===me.id);};
 const otherAdminCount=()=>{const me=currentStaff();return data.staff.filter(s=>s.active&&roleIsAdmin(s.role)&&(!me||s.id!==me.id)).length;};
 const requestKind=r=>r.requestType==="leave"?"休暇申請":r.requestType==="outing"?"外出・出張申請":"勤務形態の希望";
 const reqDates=r=>{const s=r.startDate||r.date||"",e=r.endDate||s;return s?formatDate(s,true)+(e&&e!==s?" ～ "+formatDate(e,true):""):"日付未指定";};
 const reqDetail=r=>{
  if(r.requestType==="leave")return "休暇種類："+(data.leaveTypes.find(x=>x&&x.id===r.leaveTypeId)?.name||r.leaveName||"未設定");
  if(r.requestType==="outing")return "行き先："+(r.destination||"未入力")+((r.departTime||r.returnTime)?" ・ "+(r.departTime||"—")+" 出発 〜 "+(r.returnTime||"—")+" 帰着予定":"")+(r.directHome?" ・ 直帰":"");
  const t=data.types.find(x=>x&&x.id===r.typeId);return "希望勤務："+(t?.name||"指定なし")+((r.startTime||r.endTime)?" ・ "+(r.startTime||"未指定")+"～"+(r.endTime||"未指定"):"");
 };
 const plannedBreak=(sid,date)=>{const sh=data.shifts.find(x=>x.staffId===sid&&x.date===date&&!x.isLeave);return Number(type(sh?.typeId)?.break||0);};

 // ===== 給与計算（パート・アルバイトのみ） =====
 const isPartTime=st=>!!st&&["パート","アルバイト","パート・アルバイト"].includes(String(st.employment||"").trim());
 const hourlyWage=st=>Number(st?.hourlyWage||data.org?.hourlyWage||0);
 const yen=n=>"¥"+Math.round(Number(n||0)).toLocaleString("ja-JP");
 const hoursLabel=min=>{min=Math.round(Number(min||0));return Math.floor(min/60)+"時間"+(min%60?String(min%60).padStart(2,"0")+"分":"");};
 const timeMin=t=>{if(!t)return null;const [h,m]=String(t).split(":").map(Number);return Number.isFinite(h)&&Number.isFinite(m)?h*60+m:null;};
 const spanRange=(start,end)=>{const a=timeMin(start);let b=timeMin(end);if(a==null||b==null)return null;if(b<=a)b+=1440;return[a,b];};
 const lateNightGross=(a,b)=>{let total=0;for(const base of[-1440,0,1440]){const s=Math.max(a,base+22*60),e=Math.min(b,base+29*60);if(e>s)total+=e-s;}return total;};
 const payForSpan=(st,start,end,breakMin)=>{
   const r=spanRange(start,end),wage=hourlyWage(st);
   if(!r||!wage)return{minutes:0,lateMinutes:0,amount:0};
   const gross=r[1]-r[0],paid=Math.max(0,gross-Number(breakMin||0));
   const late=paid&&gross?lateNightGross(r[0],r[1])*paid/gross:0;
   const rate=Number(data.org?.lateNightPremiumRate??25);
   return{minutes:paid,lateMinutes:late,amount:wage*(paid+late*rate/100)/60};
 };
 const transportPerDay=st=>{
   if(st&&st.transportPerDay!==""&&st.transportPerDay!=null)return Number(st.transportPerDay||0);
   return Number(data.org?.transportPerDay||0);
 };
 // 締め日で集計期間を決める。例：15日締めの「2026年12月分」は 11/16〜12/15
 const payPeriod=monthPrefix=>{
   const [yy,mm]=String(monthPrefix).split("-").map(Number);
   const closing=String(data.org?.closingDay||"末日");
   const pad=n=>String(n).padStart(2,"0");
   if(closing==="末日"||!Number(closing)){
     const last=new Date(yy,mm,0).getDate();
     return{start:`${yy}-${pad(mm)}-01`,end:`${yy}-${pad(mm)}-${pad(last)}`,label:`${yy}年${mm}月分`,rangeLabel:`${mm}/1〜${mm}/${last}`};
   }
   const cd=Math.min(28,Math.max(1,Number(closing)));
   const prev=new Date(yy,mm-2,1),py=prev.getFullYear(),pm=prev.getMonth()+1;
   return{start:`${py}-${pad(pm)}-${pad(cd+1)}`,end:`${yy}-${pad(mm)}-${pad(cd)}`,label:`${yy}年${mm}月分（${cd}日締め）`,rangeLabel:`${pm}/${cd+1}〜${mm}/${cd}`};
 };
 const currentPayMonth=()=>{
   const now=new Date(),closing=String(data.org?.closingDay||"末日");
   let yy=now.getFullYear(),mm=now.getMonth()+1;
   if(closing!=="末日"&&Number(closing)&&now.getDate()>Number(closing)){mm++;if(mm>12){mm=1;yy++;}}
   return `${yy}-${String(mm).padStart(2,"0")}`;
 };
 const inPeriod=(date,period)=>!!date&&date>=period.start&&date<=period.end;
 const plannedPay=(st,monthPrefix)=>{
   const period=payPeriod(monthPrefix);
   if(!isPartTime(st))return{minutes:0,lateMinutes:0,amount:0,transport:0,total:0,days:0,period};
   let out={minutes:0,lateMinutes:0,amount:0,transport:0,total:0,days:0,period};
   const countedDays=new Set(),perDay={};
   data.shifts.filter(sh=>sh.staffId===st.id&&!sh.isLeave&&inPeriod(sh.date,period)).forEach(sh=>{
     const t=type(sh.typeId);if(!t?.counted||!t.start||!t.end)return;
     const p=payForSpan(st,t.start,t.end,t.break);
     out.minutes+=p.minutes;out.lateMinutes+=p.lateMinutes;out.amount+=p.amount;countedDays.add(sh.date);
     perDay[sh.date]=(perDay[sh.date]||0)+p.minutes;
   });
   out.overtimeMinutes=Object.values(perDay).reduce((s,m)=>s+Math.max(0,m-480),0);
   out.amount+=hourlyWage(st)*out.overtimeMinutes*Number(data.org?.overtimePremiumRate??25)/100/60;
   out.days=countedDays.size;
   out.transport=out.days*transportPerDay(st);
   out.total=out.amount+out.transport;
   return out;
 };
 const actualPay=(st,monthPrefix)=>{
   const period=payPeriod(monthPrefix);
   if(!isPartTime(st))return{minutes:0,lateMinutes:0,amount:0,transport:0,total:0,days:0,period};
   let out={minutes:0,lateMinutes:0,amount:0,transport:0,total:0,days:0,period};
   const workedDays=new Set(),perDay={};
   data.attendance.filter(a=>a.staffId===st.id&&a.clockIn&&a.clockOut&&inPeriod(a.date,period)).forEach(a=>{
     const p=payForSpan(st,a.clockIn,a.clockOut,a.breakMinutes);
     out.minutes+=p.minutes;out.lateMinutes+=p.lateMinutes;out.amount+=p.amount;workedDays.add(a.date);
     perDay[a.date]=(perDay[a.date]||0)+p.minutes;
   });
   out.overtimeMinutes=Object.values(perDay).reduce((s,m)=>s+Math.max(0,m-480),0);
   out.amount+=hourlyWage(st)*out.overtimeMinutes*Number(data.org?.overtimePremiumRate??25)/100/60;
   out.days=workedDays.size;
   out.transport=out.days*transportPerDay(st);
   out.total=out.amount+out.transport;
   return out;
 };
 const payCard=(st,monthPrefix)=>{
   const plan=plannedPay(st,monthPrefix),act=actualPay(st,monthPrefix),wage=hourlyWage(st);
   return `<section class="pay-card"><div class="pay-card-head"><div><small>${plan.period.label}の見込み収入（予定）・ ${plan.period.rangeLabel}</small><b class="pay-amount">${yen(plan.total)}</b></div><span class="pay-badge">時給 ${wage?yen(wage):"未設定"}</span></div><div class="pay-grid"><div><small>予定勤務</small><b>${plan.days}日 ・ ${hoursLabel(plan.minutes)}</b></div><div><small>給与（予定）</small><b>${yen(plan.amount)}</b></div><div><small>交通費（予定）</small><b>${yen(plan.transport)}</b></div><div><small>実績合計</small><b>${yen(act.total)}</b></div><div><small>実績勤務</small><b>${act.days}日 ・ ${hoursLabel(act.minutes)}</b></div><div><small>給与（実績）</small><b>${yen(act.amount)}</b></div><div><small>交通費（実績）</small><b>${yen(act.transport)}</b></div><div><small>割増対象（予定）</small><b>残業 ${hoursLabel(plan.overtimeMinutes||0)} ・ 深夜 ${hoursLabel(plan.lateMinutes)}</b></div></div>${(()=>{const year=new Date().getFullYear();let ytd=0;for(let m=1;m<=12;m++)ytd+=actualPay(st,`${year}-${String(m).padStart(2,"0")}`).total;const limit=Number(st.annualLimit||data.org?.annualIncomeLimit||1030000);const pct=limit?Math.min(100,ytd/limit*100):0;return `<div class="pay-annual"><div class="pay-annual-head"><small>${year}年の実績合計（交通費込み）</small><b>${yen(ytd)} <span>／ 年収の壁 ${yen(limit)} まで残り ${yen(Math.max(0,limit-ytd))}</span></b></div><div class="pay-progress"><i style="width:${pct}%"></i></div></div>`;})()}<p class="pay-note">締め日までの期間で集計します。交通費は勤務日数 × ${yen(transportPerDay(st))}／日。休憩を除いた時間で計算し、1日8時間超は残業割増${Number(data.org?.overtimePremiumRate??25)}%、22時〜翌5時は深夜割増${Number(data.org?.lateNightPremiumRate??25)}%を含みます。税金・社会保険料などの控除前の金額です。</p></section>`;
 };
 const isFutureTime=(date,time)=>!!time&&new Date(date+"T"+time+":00").getTime()>Date.now();
 const STATE_LABEL={none:["未出勤","gray"],working:["勤務中","green"],done:["退勤済み","blue"]};
 const workState=sid=>{
  const t=dateISO(new Date()),y=dateOffset(t,-1);
  // 夜勤などで日付をまたいで勤務中の場合は、前日の未退勤レコードを現在の勤務として扱う
  let r=data.attendance.find(a=>a.staffId===sid&&a.date===y&&a.clockIn&&!a.clockOut&&(Date.now()-new Date(y+"T"+a.clockIn+":00").getTime())<20*3600e3);
  if(!r)r=data.attendance.find(a=>a.staffId===sid&&a.date===t);
  if(!r||!r.clockIn)return{key:"none",rec:r};
  if(r.clockOut)return{key:"done",rec:r};
  return{key:"working",rec:r};
 };
 const closeBreak=(at,now)=>{const [h1,m1]=at.breakStart.split(":").map(Number),[h2,m2]=now.split(":").map(Number);let diff=h2*60+m2-(h1*60+m1);if(diff<0)diff+=1440;at.breakEnd=now;at.breakMinutes=Number(at.breakMinutes||0)+diff;};
 // 承認済みの外出・出張だけを「外出中」として扱う（申請中は対象外）
 const outingActive=(r,now=new Date())=>{
  if(!r||r.requestType!=="outing"||r.status!=="承認")return false;
  const s=r.startDate,e=r.endDate||r.startDate,t=dateISO(now),hm=now.toTimeString().slice(0,5);
  if(!s||t<s||t>e)return false;
  if(t===s&&r.departTime&&hm<r.departTime)return false;
  if(t===e&&r.returnTime&&hm>r.returnTime)return false;
  return true;
 };


 const outingDay=(r,date)=>{const p=(r.punches&&r.punches[date])||{};const legacy=date===(r.startDate||r.date)?{outAt:r.outAt||"",backAt:r.backAt||""}:{};return{outAt:p.outAt||legacy.outAt||"",backAt:p.backAt||legacy.backAt||""};};
 const setOutingDay=(r,date,patch)=>{r.punches=r.punches||{};r.punches[date]={...outingDay(r,date),...patch};};
 const approvedOutingToday=staffId=>{const today=dateISO(new Date());return data.requests.find(r=>r.requestType==="outing"&&r.status==="承認"&&r.staffId===staffId&&(r.startDate||r.date)<=today&&today<=(r.endDate||r.startDate||r.date)&&!outingDay(r,today).backAt);};
 function outingPunchCard(){
  const me=currentStaff();if(!me)return "";
  const r=approvedOutingToday(me.id);if(!r)return "";
  const dest=escapeHTML(r.destination||"行き先未入力"),dp=outingDay(r,dateISO(new Date()));
  if(!dp.outAt)return `<section class="panel outing-punch"><div class="panel-head"><div><h2>外出・出張</h2><p>${dest}${r.departTime?" ・ "+r.departTime+"出発予定":""}${r.directHome?" ・ 直帰":""}</p></div></div><div class="punch-buttons"><button type="button" class="punch-btn in" data-action="outing-out" data-id="${r.id}">外出する</button></div></section>`;
  if(r.directHome)return `<section class="panel outing-punch"><div class="panel-head"><div><h2>外出中（直帰）</h2><p>${dest} ・ ${dp.outAt}に出発。戻らずそのまま退勤する場合は、出退勤打刻の「退勤（直帰）」を押してください。</p></div></div><div class="punch-buttons"><button type="button" class="punch-btn out" data-action="punch" data-kind="out">退勤（直帰）</button></div></section>`;
  return `<section class="panel outing-punch"><div class="panel-head"><div><h2>外出中</h2><p>${dest} ・ ${dp.outAt}に出発${r.returnTime?" ・ "+r.returnTime+"帰着予定":""}</p></div></div><div class="punch-buttons"><button type="button" class="punch-btn in" data-action="outing-back" data-id="${r.id}">帰着する</button></div></section>`;
 }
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
  const today=dateISO(new Date()),admin=isAdmin(),me=currentStaff(),now=new Date();
  const active=data.staff.filter(s=>s.active),isActive=id=>active.some(s=>s.id===id);
  const working=active.map(s=>({s,w:workState(s.id)})).filter(x=>x.w.key==="working");
  const outing=data.requests.filter(r=>r.requestType==="outing"&&r.status==="承認"&&outingDay(r,today).outAt&&!outingDay(r,today).backAt&&isActive(r.staffId));
  const outingToday=data.requests.filter(r=>r.requestType==="outing"&&r.status==="承認"&&isActive(r.staffId)&&(r.startDate||r.date)<=today&&today<=(r.endDate||r.startDate||r.date));
  const leaving=data.shifts.filter(sh=>sh.isLeave&&sh.date===today&&isActive(sh.staffId));
  const pending=data.requests.filter(r=>r.status==="申請中"&&(admin||r.staffId===me?.id)).sort((a,b)=>String(b.createdAt||b.date).localeCompare(String(a.createdAt||a.date)));
  const todayShifts=data.shifts.filter(s=>s.date===today&&!s.isLeave&&type(s.typeId)?.counted);
  const row=(name,sub,tag="")=>`<div class="schedule-row"><div class="staff-avatar">${escapeHTML(String(name).slice(0,1))}</div><div class="schedule-info"><b>${escapeHTML(name)}</b><small>${sub}</small></div>${tag}</div>`;
  const panel=(title,count,items,emptyText)=>`<section class="panel status-panel"><div class="panel-head"><div><h2>${title}</h2><p>${count}</p></div></div><div class="schedule-list">${items||`<div class="empty">${emptyText}</div>`}</div></section>`;
  const workingList=working.map(({s,w})=>row(s.name,`出勤 ${w.rec.clockIn}`,`<span class="pill green">勤務中</span>`)).join("");
  const outingList=outingToday.map(r=>{const dp=outingDay(r,today);const st=dp.backAt?(r.directHome?"直帰済み":"帰着済み"):dp.outAt?"外出中":"外出予定";const sub=escapeHTML(r.destination||"行き先未入力")+(dp.outAt?" ・ "+dp.outAt+"出発":"")+(dp.backAt?" ・ "+dp.backAt+(r.directHome?"直帰":"帰着"):"")+(r.directHome&&!dp.backAt?" ・ 直帰予定":"");return row(staffName(r.staffId),sub,`<span class="pill ${dp.outAt&&!dp.backAt?"blue":"orange"}">${st}</span>`);}).join("");
  const leaveList=leaving.map(sh=>row(staffName(sh.staffId),escapeHTML(shiftLabel(sh)),`<span class="pill orange">休暇中</span>`)).join("");
  const pendingList=pending.slice(0,6).map(r=>`<article class="dashboard-request-row"><div class="dashboard-request-main"><b>${escapeHTML(staffName(r.staffId))}</b><small>${requestKind(r)} ・ ${reqDates(r)}</small><small>${escapeHTML(reqDetail(r))}${r.note?" ・ "+escapeHTML(r.note):""}</small></div><div class="dashboard-request-actions"><span class="pill orange">承認待ち</span>${canReview(r)?`<button class="text-button" data-action="request-status" data-id="${r.id}" data-status="承認">承認</button><button class="text-button danger-text" data-action="request-status" data-id="${r.id}" data-status="却下">却下</button>`:""}</div></article>`).join("");
  const forgot=admin?data.attendance.filter(a=>a.clockIn&&!a.clockOut&&a.date<today):[];
  const notices=data.messages.slice().reverse().slice(0,3);
  const todayEvents=sharedEvents().filter(e=>e.date===today).sort((a,b)=>String(a.time||"").localeCompare(String(b.time||"")));
  const taskRow=(label,count,page)=>count?`<button type="button" class="task-row" data-page="${page}"><span>${label}</span><b>${count}件</b><span class="task-arrow">›</span></button>`:"";
  const adminTasks=admin&&(pending.length||forgot.length)?`<section class="panel task-panel"><div class="panel-head"><div><h2>管理者の対応事項</h2><p>承認と打刻忘れの確認</p></div></div>${taskRow("承認待ちの申請",pending.length,"requests")}${taskRow("退勤打刻忘れの可能性",forgot.length,"records")}</section>`:"";
  const myPending=!admin&&pending.length?`<section class="panel task-panel"><div class="panel-head"><div><h2>自分の申請</h2><p>承認待ち</p></div></div>${taskRow("承認待ちの申請",pending.length,"requests")}</section>`:"";
  const noticePanel=notices.length?`<section class="panel notice-panel"><div class="panel-head"><div><h2>お知らせ</h2><p>事業所からの連絡</p></div><button class="text-button" data-page="messages">すべて見る →</button></div><div class="activity-list">${notices.map(m=>`<div class="activity"><span class="activity-dot"></span><div><b>${escapeHTML(m.title)}</b><small>${formatDate(m.date)} ・ ${escapeHTML(m.body.slice(0,60))}</small></div></div>`).join("")}</div></section>`:"";
  const eventPanel=todayEvents.length?`<section class="panel"><div class="panel-head"><div><h2>今日の予定</h2><p>事業所の共有予定 ・ ${todayEvents.length}件</p></div><button class="text-button" data-page="events">カレンダーを見る →</button></div>${todayEvents.map(e=>`<article class="event-row"><span class="event-bar" style="background:${escapeHTML(e.color||"#ff3b30")}"></span><div class="event-main"><b>${escapeHTML(e.title)}</b><small>${e.time?escapeHTML(e.time)+(e.endTime?"〜"+escapeHTML(e.endTime):""):"終日"}${e.note?" ・ "+escapeHTML(e.note):""}</small></div></article>`).join("")}</section>`:"";
  const unscheduled=data.attendance.filter(a=>a.date===today&&a.clockIn&&!todayShifts.some(s=>s.staffId===a.staffId));
  const shiftPanel=`<section class="panel"><div class="panel-head"><div><h2>本日の勤務</h2><p>${formatDate(today,true)} ・ 予定と出勤状況</p></div><button class="text-button" data-page="shifts">勤務表を見る →</button></div><div class="schedule-list">${todayShifts.length?todayShifts.map(s=>{const ty=type(s.typeId),w=workState(s.staffId);const st=w.key==="working"?["出勤中","green"]:w.rec?.clockOut?["退勤済み","orange"]:["予定","blue"];return row(staffName(s.staffId),`${escapeHTML(ty?.name||"")} ${ty?.start||"—"}〜${ty?.end||"—"}${w.rec?.clockIn?" ・ 出勤 "+w.rec.clockIn:""}${w.rec?.clockOut?" ・ 退勤 "+w.rec.clockOut:""}`,`<span class="pill ${st[1]}">${st[0]}</span>`)}).join(""):""}${unscheduled.map(a=>row(staffName(a.staffId),`予定なし ・ 出勤 ${a.clockIn}${a.clockOut?" ・ 退勤 "+a.clockOut:""}`,`<span class="pill ${a.clockOut?"orange":"green"}">${a.clockOut?"退勤済み":"出勤中"}</span>`)).join("")}${!todayShifts.length&&!unscheduled.length?`<div class="empty">本日の勤務登録はありません。</div>`:""}</div></section>`;
  return heading("ダッシュボード","職員の現在の状況を確認できます。")+
  noticePanel+adminTasks+myPending+outingPunchCard()+eventPanel+
  panel("本日の外出・出張",outingToday.length+" 人",outingList,"本日の外出・出張はありません。")+
  shiftPanel+
  panel("休暇中の職員",leaving.length+" 人",leaveList,"本日休暇の職員はいません。")+
  (!admin&&isPartTime(me)?payCard(me,currentPayMonth()):"")+
  (admin?(()=>{const pts=active.filter(isPartTime);if(!pts.length)return "";const mp=currentPayMonth();const rows=pts.map(st=>{const pp=plannedPay(st,mp),aa=actualPay(st,mp);return `<div class="payroll-row"><b>${escapeHTML(st.name)}</b><span>時給 ${yen(hourlyWage(st))}</span><span>見込み <b>${yen(pp.total)}</b></span><span>実績 <b>${yen(aa.total)}</b></span><span>交通費 <b>${yen(aa.transport)}</b></span></div>`;}).join("");return `<section class="panel payroll-panel"><div class="panel-head"><div><h2>パート・アルバイト給与</h2><p>${payPeriod(mp).label} ・ ${payPeriod(mp).rangeLabel} ・ 交通費込み</p></div><button class="text-button" data-action="export-payroll">給与CSV出力</button></div>${rows}</section>`;})():"")+
  leaveBalanceCard(currentStaff());
 }
 function shifts(){
  const [yy,mm]=month.split("-").map(Number),days=new Date(yy,mm,0).getDate();
  const dates=Array.from({length:days},(_,i)=>`${month}-${String(i+1).padStart(2,"0")}`);
  const typeLegend=`<div class="shift-legend">${data.types.map(t=>`<span><i style="background:${t.color||"#3978e8"}"></i>${escapeHTML(t.name)}</span>`).join("")}</div>`;
  let body="";
  if(shiftTab==="month"){
   body=`${typeLegend}<div class="content-card table-wrap"><table class="calendar-table"><thead><tr><th>職員名</th>${dates.map(d=>`<th>${Number(d.slice(-2))}<br><small>${["日","月","火","水","木","金","土"][new Date(d+"T00:00:00").getDay()]}</small></th>`).join("")}</tr></thead><tbody>${visibleStaff().map(st=>`<tr><td><b>${escapeHTML(st.name)}</b></td>${dates.map(d=>{const sh=data.shifts.find(x=>x.staffId===st.id&&x.date===d);return `<td><span class="calendar-cell ${sh?typeClass(sh.typeId):"empty-cell"}" ${sh?`style="background:${shiftColor(sh)};color:#fff"`:""} data-action="edit-cell" data-staff="${st.id}" data-date="${d}" title="クリックして勤務を登録">${sh?escapeHTML(shiftLabel(sh)):"＋"}</span></td>`}).join("")}</tr>`).join("")}</tbody></table></div>`;
  }else if(shiftTab==="day"){
   // 0:00〜24:00の時間軸。前日から続く夜勤も当日に表示する。
   const startHour=0,endHour=24,totalHours=24;
   const people=visibleStaff();
   const prevDate=dateOffset(selectedDate,-1);
   const dayShifts=data.shifts.filter(s=>s.date===selectedDate||s.date===prevDate);
   const ticks=Array.from({length:9},(_,i)=>i*3);
   const dateNav=`<div class="day-date-nav"><button class="day-arrow" data-action="day-offset" data-offset="-1" aria-label="前日">◀ 前日</button><button class="day-date-open" data-action="open-day-calendar" type="button" aria-label="日付を選択">${formatDate(selectedDate,true)} ▾</button><button class="day-arrow" data-action="day-offset" data-offset="1" aria-label="翌日">明日 ▶</button><span class="day-nav-spacer"></span><button class="text-button" data-action="day-today">今日</button></div>`;
   body=`${dateNav}<div class="timeline-card"><div class="timeline-scroll"><div class="timeline-grid" style="--timeline-hours:${totalHours}"><div class="timeline-corner">職員名</div><div class="timeline-axis">${ticks.map(h=>`<span style="left:${h/totalHours*100}%">${String(h).padStart(2,"0")}:00</span>`).join("")}</div>${people.map(st=>{const staffShifts=dayShifts.filter(x=>x.staffId===st.id);let bars="";staffShifts.forEach(sh=>{const t=type(sh.typeId);if(!t?.start||!t?.end)return;const [a,b]=t.start.split(":").map(Number),[c,d]=t.end.split(":").map(Number);let from=a*60+b,to=c*60+d;if(to<=from)to+=1440;const shiftStart=sh.date===selectedDate?from:from-1440;const shiftEnd=sh.date===selectedDate?to:to-1440;const left=Math.max(0,shiftStart),right=Math.min(1440,shiftEnd);if(right<=left)return;const continues=sh.date===prevDate;const label=continues?`${t.name}（前日から）`:t.name;const editAttrs=continues?"disabled":`data-action="edit-shift" data-id="${sh.id}"`;bars+=`<button class="timeline-bar ${continues?"continued-bar":""}" style="left:${left/1440*100}%;width:${(right-left)/1440*100}%;background:${t.color||"#3978e8"}" ${editAttrs} title="${escapeHTML(t.name)} ${t.start}〜${t.end}"><b>${escapeHTML(label)}</b><small>${t.start}〜${t.end}</small></button>`;});const hasCurrent=staffShifts.some(x=>x.date===selectedDate);return `<div class="timeline-name">${escapeHTML(st.name)}</div><div class="timeline-track">${ticks.map(h=>`<i style="left:${h/totalHours*100}%"></i>`).join("")}${bars}${!hasCurrent?`<button class="timeline-empty" data-action="edit-cell" data-staff="${st.id}" data-date="${selectedDate}">＋ 勤務を登録</button>`:""}</div>`}).join("")}</div></div></div>`;
  }else{
   const active=visibleStaff(),selected=active.some(s=>s.id===personId)?personId:(active[0]?.id||"");
   if(selected)personId=selected;
   const first=new Date(yy,mm-1,1),offset=first.getDay(),cells=Math.ceil((offset+days)/7)*7;
   body=`<div class="toolbar person-picker"><label>職員<select id="personPicker">${active.map(st=>`<option value="${st.id}" ${st.id===selected?"selected":""}>${escapeHTML(st.name)}</option>`).join("")}</select></label></div>${(()=>{const st=active.find(x=>x.id===selected);return st&&isPartTime(st)&&(isAdmin()||st.id===currentStaff()?.id)?payCard(st,month):"";})()}<div class="personal-calendar"><div class="personal-weekdays">${["日","月","火","水","木","金","土"].map(x=>`<b>${x}</b>`).join("")}</div><div class="personal-days">${Array.from({length:cells},(_,i)=>{const day=i-offset+1;if(day<1||day>days)return `<div class="personal-day outside"></div>`;const d=`${month}-${String(day).padStart(2,"0")}`,sh=data.shifts.find(x=>x.staffId===selected&&x.date===d),t=sh&&type(sh.typeId);const dow=new Date(d+"T00:00:00").getDay();return `<button class="personal-day ${sh?"has-shift":""} ${d===dateISO(new Date())?"today":""} ${dow===0?"weekend-sun":dow===6?"weekend-sat":""}" data-action="edit-cell" data-staff="${selected}" data-date="${d}"><span class="personal-date">${day}</span>${sh?`<span class="personal-shift" style="background:${shiftColor(sh)}">${escapeHTML(shiftLabel(sh))}</span><small>${t?.start&&t?.end?`${t.start}〜${t.end}`:sh.isLeave?"休暇":""}</small>`:`<span class="personal-add">＋</span>`}</button>`}).join("")}</div></div>`;
  }
  const deptFilterHTML=shiftTab==="person"?"":'<label class="dept-filter"><span>表示</span><select id="deptFilter"><option value="">全体</option>'+departments().map(d=>`<option value="${d.id}" ${deptFilter===d.id?"selected":""}>${escapeHTML(d.name)}</option>`).join("")+'</select></label>';
  return heading("勤務表",isAdmin()?"勤務の登録・変更・確認を行います。":"勤務予定の確認ができます。",isAdmin()?`${button("＋ 勤務形態を登録","add-type","outline")} ${button("＋ 勤務を登録","add-shift")}`:"")+`<div class="tabs"><button class="tab ${shiftTab==="month"?"active":""}" data-tab="month">月間・全職員</button><button class="tab ${shiftTab==="day"?"active":""}" data-tab="day">日別・全職員</button><button class="tab ${shiftTab==="person"?"active":""}" data-tab="person">月間・個人</button></div><div class="toolbar">${shiftTab!=="day"?`<div class="month-nav"><button class="day-arrow" data-action="month-offset" data-offset="-1" aria-label="前月">◀</button><strong>${month.replace("-","年")}月</strong><button class="day-arrow" data-action="month-offset" data-offset="1" aria-label="翌月">▶</button></div>`:""}<span class="grow"></span><div class="shift-toolbar-actions">${isAdmin()?button("前月コピー","copy-month","outline")+" "+button("入力フォーマットDL","download-shift-template","outline")+" "+button("CSV一括入力","import-shifts-csv","outline")+'<input type="file" id="shiftCsvFile" accept=".csv,text/csv" hidden>':""} ${button("CSV出力","export-csv","outline")}</div></div><div class="search-row">${searchBox()}${deptFilterHTML}</div>${visibleStaff().length?"":'<div class="content-card empty">該当する職員がいません。</div>'}${body}`;
 }
 function staffPage(){
  if(!isAdmin()){
   const me=currentStaff();
   return heading("職員情報","自分の登録情報を確認できます。")+
    `<div class="content-card"><p><b>${escapeHTML(me?.name||session.name||"")}</b></p><p class="muted">職員情報の編集は管理者のみ行えます。</p></div>`;
  }
  const admins=data.staff.filter(st=>st.active&&roleIsAdmin(st.role)&&matchStaff(st));
  const employees=data.staff.filter(st=>st.active&&!roleIsAdmin(st.role)&&matchStaff(st));
  const inactive=data.staff.filter(st=>!st.active&&matchStaff(st));
  const inviteOf=st=>(data.invites||[]).find(i=>i.staffId===st.id&&!i.usedAt&&!i.revokedAt&&(!i.expiresAt||new Date(i.expiresAt)>new Date()));
  const table=(items)=>`<div class="staff-card-grid">${items.map(st=>{const inv=inviteOf(st),registered=(data.users||[]).some(u=>String(u.email||"").toLowerCase()===String(st.email||"").toLowerCase()&&st.email);return `<article class="staff-card"><div class="staff-card-top"><span class="staff-avatar">${escapeHTML(String(st.name||"?").slice(0,1))}</span><div class="staff-card-name"><b>${escapeHTML(st.name||"")}</b><small>${escapeHTML(deptName(st.departmentId))} ・ ${escapeHTML(st.employment||"—")}${isPartTime(st)?" ・ "+yen(hourlyWage(st))+"/時":""}</small></div><span class="pill ${st.active?"green":"red"}">${st.active?"在籍":"停止"}</span></div><div class="staff-card-meta"><span>${registered?"登録済み":inv?"招待発行済み":"未登録"}</span><span>${escapeHTML(st.email||"メール未設定")}</span></div><div class="staff-card-actions"><button class="text-button" data-action="invite-staff" data-id="${escapeHTML(st.id)}">招待URL</button><button class="text-button" data-action="edit-staff" data-id="${escapeHTML(st.id)}">編集</button><button class="text-button" data-action="toggle-staff" data-id="${escapeHTML(st.id)}">${st.active?"停止":"再開"}</button><button class="text-button danger-text" data-action="delete-staff" data-id="${escapeHTML(st.id)}">削除</button></div></article>`;}).join("")||'<div class="empty">該当する職員はいません。</div>'}</div>`;
  return heading("職員管理","職員情報の編集・削除は管理者のみ行えます。",button("＋ 職員を追加","add-staff"))+
   `<div class="toolbar">${searchBox()}<span class="grow"></span><span class="pill">${data.staff.filter(st=>st.active).length} 名 登録中</span></div>
    <section class="panel" style="margin-bottom:16px"><div class="panel-head"><div><h2>部署</h2><p>管理者が部署を作成し、職員登録時に選択できます</p></div>${button("＋ 部署を作成","add-department","outline")}</div>${departments().length?departments().map(d=>`<div class="schedule-row"><div class="schedule-info"><b>${escapeHTML(d.name)}</b><small>${data.staff.filter(s=>s.active&&s.departmentId===d.id).length}名</small></div><button class="text-button" data-action="edit-department" data-id="${d.id}">編集</button><button class="text-button danger-text" data-action="delete-department" data-id="${d.id}">削除</button></div>`).join(""):'<div class="empty">部署はまだありません。</div>'}</section>
    <section class="staff-role-section"><div class="panel-head"><div><h2>管理者</h2><p>${admins.length} 名</p></div></div>${table(admins)}</section>
    <section class="staff-role-section"><div class="panel-head"><div><h2>一般職員</h2><p>${employees.length} 名</p></div></div>${table(employees)}</section>
    ${inactive.length?`<section class="staff-role-section"><div class="panel-head"><div><h2>利用停止中</h2><p>${inactive.length} 名</p></div></div>${table(inactive)}</section>`:""}`;
 }
 function typesPage(){return heading("勤務形態","実際に勤務する勤務形態だけを登録します。休暇の種類や職員への休暇登録は「休暇管理」で行います。",button("＋ 勤務形態を追加","add-type"))+`<div class="content-card table-wrap"><table><thead><tr><th>勤務形態</th><th>開始</th><th>終了</th><th>休憩</th><th>集計対象</th><th></th></tr></thead><tbody>${data.types.map(t=>`<tr><td><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${t.color};margin-right:8px"></span><b>${escapeHTML(t.name)}</b></td><td>${t.start||"—"}</td><td>${t.end||"—"}</td><td>${t.break}分</td><td>${t.counted?"対象":"対象外"}</td><td><button class="text-button" data-action="edit-type" data-id="${t.id}">編集</button> <button class="text-button" data-action="delete-type" data-id="${t.id}">削除</button></td></tr>`).join("")||'<tr><td colspan="6" class="empty">勤務形態がありません。</td></tr>'}</tbody></table></div>`;}

 function requestBubble(r,admin){
  if(!r||typeof r!=="object")return "";
  const status=["承認","却下","申請中"].includes(r.status)?r.status:"申請中";
  const statusClass=status==="承認"?"green":status==="却下"?"red":"orange";
  const me=currentStaff(),own=!!me&&r.staffId===me.id;
  let actions="";
  const btns=[];
  if(canReview(r))btns.push(`<button class="text-button" data-action="request-status" data-id="${escapeHTML(r.id||"")}" data-status="承認">承認</button><button class="text-button danger-text" data-action="request-status" data-id="${escapeHTML(r.id||"")}" data-status="却下">却下</button>`);
  if(own&&status==="申請中")btns.push(`<button class="text-button danger-text" data-action="cancel-request" data-id="${escapeHTML(r.id||"")}">申請を取り消す</button>`);
  if(admin)btns.push(`<button class="text-button danger-text" data-action="delete-request" data-id="${escapeHTML(r.id||"")}">削除</button>`);
  if(btns.length)actions=`<div class="request-actions">${btns.join("")}</div>`;
  else if(admin&&own&&status==="申請中")actions=`<p class="request-wait">${otherAdminCount()?"別の管理者の承認待ちです。":"承認できる別の管理者が登録されていません。"}</p>`;
  return `<article class="request-bubble"><div class="request-bubble-top"><b>${requestKind(r)} ・ ${reqDates(r)}</b><span class="pill ${statusClass}">${status==="申請中"?"承認待ち":escapeHTML(status)}</span></div><div class="request-bubble-detail">${escapeHTML(reqDetail(r))}</div>${r.note?`<p>${escapeHTML(r.note)}</p>`:""}${actions}</article>`;
 }
 function requestsPage(){
  const admin=isAdmin(),me=currentStaff();
  const allRequests=Array.isArray(data.requests)?data.requests.filter(r=>r&&typeof r==="object"):[];
  const visible=admin?allRequests.slice():allRequests.filter(r=>me&&r.staffId===me.id);
  const staffList=admin?(data.staff||[]).filter(st=>st&&(st.active||visible.some(r=>r.staffId===st.id))):me?[me]:[];
  const grouped=staffList.map(st=>({staff:st,items:visible.filter(r=>r.staffId===st.id).sort((a,b)=>String(a.createdAt||a.date).localeCompare(String(b.createdAt||b.date)))})).filter(g=>g.items.length);
  const summary=staffList.map(st=>{const mine=visible.filter(r=>r.staffId===st.id);return `<div class="request-person-row"><span class="request-avatar">${escapeHTML(String(st.name||"?").slice(0,1))}</span><span><b>${escapeHTML(st.name)}</b><small>${mine.length} 件の申請</small></span><span class="request-count">${mine.filter(r=>r.status==="申請中").length} 承認待ち</span></div>`}).join("");
  const chats=grouped.map(g=>`<section class="request-chat-group"><header><span class="request-avatar">${escapeHTML(String(g.staff.name||"?").slice(0,1))}</span><div><b>${escapeHTML(g.staff.name)}</b><small>休暇・外出・出張・勤務希望</small></div></header><div class="request-chat-messages">${g.items.map(r=>requestBubble(r,admin)).join("")}</div></section>`).join("")||'<div class="empty request-empty">申請はまだありません。</div>';
  const actions=button("＋ 申請する","add-request")+(admin?" "+button("休暇を手動登録","manual-leave","outline"):"");
  return heading("申請・承認",admin?"休暇・外出・出張・勤務希望の申請を確認し、承認・却下します。自分の申請は別の管理者が承認します。":"休暇、外出・出張、勤務形態の希望を申請できます。",actions)+`<div class="request-board"><aside class="request-people panel"><div class="panel-head"><div><h2>${admin?"職員ごとの申請状況":"提出状況"}</h2><p>申請件数と承認待ち件数</p></div></div>${summary||'<div class="empty">表示できる職員がいません。</div>'}</aside><section class="request-feed panel"><div class="panel-head"><div><h2>${admin?"申請一覧":"自分の申請履歴"}</h2><p>${admin?"承認した休暇は勤務表に自動反映されます。承認した外出・出張はダッシュボードに外出中として表示されます。":"申請の状況を確認できます。"}</p></div></div>${chats}</section></div>`;
 }
 function attendancePage(){
  const admin=isAdmin(),me=currentStaff(),today=dateISO(new Date());
  let mine;
  {
   const w=workState(punchId()),[label,tone]=STATE_LABEL[w.key],r=w.rec||{};
   const btn=(kind,text,cls,on)=>`<button type="button" class="punch-btn ${cls}" data-action="punch" data-kind="${kind}" ${on?"":"disabled"}>${text}</button>`;
   mine=`<section class="punch-card"><div class="punch-top"><div><small>現在の勤務状態</small><div class="punch-state ${tone}"><i></i>${label}</div></div><div class="punch-clock"><b id="liveClock">${new Date().toTimeString().slice(0,8)}</b><small>${formatDate(today,true)}</small></div></div><div class="punch-times"><div><small>出勤</small><b>${r.clockIn||"—"}</b></div><div><small>休憩（規定）</small><b>${r.clockIn?Number(r.breakMinutes||0)+"分":"—"}</b></div><div><small>退勤</small><b>${r.clockOut||"—"}</b></div></div><div class="punch-buttons">${btn("in","出勤","in",w.key==="none")}${btn("out",(()=>{const o=me&&approvedOutingToday(me.id);return o&&o.directHome&&outingDay(o,dateISO(new Date())).outAt?"退勤（直帰）":"退勤";})(),"out",w.key==="working")}</div></section>`;
  }
  let all="";
  if(admin){
   const everyone=data.staff.filter(s=>s.active).map(s=>({s,w:workState(s.id)}));
   const count=k=>everyone.filter(x=>x.w.key===k).length;
   const list=everyone.filter(x=>matchStaff(x.s));
   all=`<section class="panel"><div class="panel-head"><div><h2>全職員の勤務状態</h2><p>閲覧のみ。打刻できるのは本人だけです。</p></div></div><div class="state-counts">${Object.keys(STATE_LABEL).map(k=>`<span class="pill ${STATE_LABEL[k][1]}">${STATE_LABEL[k][0]} ${count(k)}</span>`).join("")}</div>${searchBox()}<div class="schedule-list">${list.map(({s,w})=>{const r=w.rec||{};return `<div class="schedule-row"><div class="staff-avatar">${escapeHTML(s.name.slice(0,1))}</div><div class="schedule-info"><b>${escapeHTML(s.name)}${me&&s.id===me.id?' <small class="me-label">自分</small>':""}</b><small>出勤 ${r.clockIn||"—"} ・ 退勤 ${r.clockOut||"—"}${(()=>{const sh=data.shifts.find(x=>x.staffId===s.id&&x.date===(r.date||today)&&!x.isLeave);const t=sh&&type(sh.typeId);if(!t?.start||!r.clockIn)return "";const late=timeMin(r.clockIn)-timeMin(t.start);const early=t.end&&r.clockOut?timeMin(t.end)+(t.end<=t.start?1440:0)-(timeMin(r.clockOut)+(r.clockOut<r.clockIn?1440:0)):0;return (late>0?` ・ <b class="late-text">遅刻${late}分</b>`:"")+(early>0?` ・ <b class="late-text">早退${early}分</b>`:"");})()}</small></div><span class="pill ${STATE_LABEL[w.key][1]}">${STATE_LABEL[w.key][0]}</span></div>`}).join("")||'<div class="empty">該当する職員がいません。</div>'}</div></section>`;
  }
  return heading("出退勤打刻",admin?"自分の打刻と、全職員の勤務状態の確認ができます。":"自分の出勤・退勤を記録します。休憩は勤務形態の規定時間が自動で入ります。")+mine+outingPunchCard()+all;
 }
 function attendanceMinutes(a){
  if(!a?.clockIn||!a?.clockOut)return 0;
  const [h1,m1]=a.clockIn.split(":").map(Number),[h2,m2]=a.clockOut.split(":").map(Number);
  let end=h2*60+m2;if(end<h1*60+m1)end+=1440;
  return Math.max(0,end-(h1*60+m1)-Number(a.breakMinutes||0));
 }
 function attendanceEditColor(a,key){return a?.[key+"EditedBy"]==="admin"?"attendance-edited-admin":a?.[key+"EditedBy"]==="staff"?"attendance-edited-staff":"";}
 function recordsPage(){
  const admin=isAdmin(),me=currentStaff(),[yy,mm]=month.split("-").map(Number),days=new Date(yy,mm,0).getDate();
  const people=admin?data.staff.filter(st=>st.active&&matchStaff(st)):me?[me]:[];
  const selected=admin?(people.some(st=>st.id===personId)?personId:(people[0]?.id||"")):(me?.id||"");
  if(admin)personId=selected;
  const staff=data.staff.find(st=>st.id===selected),dates=Array.from({length:days},(_,i)=>`${month}-${String(i+1).padStart(2,"0")}`);
  const records=dates.map(d=>({date:d,shift:data.shifts.find(x=>x.staffId===selected&&x.date===d),actual:data.attendance.find(x=>x.staffId===selected&&x.date===d)}));
  const total=records.reduce((sum,x)=>sum+attendanceMinutes(x.actual),0),worked=records.filter(x=>x.actual?.clockIn||x.actual?.clockOut).length;
  const W=["日","月","火","水","木","金","土"];
  const rows=records.map(({date,shift,actual})=>{
   const t=shift&&!shift.isLeave?type(shift.typeId):null,dow=new Date(date+"T00:00:00").getDay(),wk=dow===0?"rec-sun":dow===6?"rec-sat":"";
   const plan=shift&&shift.isLeave?`<td colspan="3" class="rec-leave" style="color:${shiftColor(shift)}">${escapeHTML(shiftLabel(shift))}</td>`:t?`<td>${t.start||"—"}</td><td>${t.end||"—"}</td><td>${Number(t.break??0)}分</td>`:`<td>—</td><td>—</td><td>—</td>`;
   const fut=date>dateISO(new Date()),ed=fut?"":`data-action="edit-attendance-record" data-staff="${selected}" data-date="${date}"`;
   const cell=(key,val)=>`<td class="rec-cell ${fut?"rec-future":""} ${attendanceEditColor(actual,key)}" ${ed}>${val}</td>`;
   return `<tr class="rec-plan ${wk}"><td class="rec-date" rowspan="2">${Number(date.slice(-2))}</td><td class="rec-dow" rowspan="2">${W[dow]}</td><td class="rec-kind">予定</td>${plan}<td class="rec-edit" rowspan="2"><button type="button" class="btn small outline" ${ed} ${fut?"disabled":""}>編集</button></td></tr><tr class="rec-act ${wk}"><td class="rec-kind act">実績</td>${cell("clockIn",actual?.clockIn||"—")}${cell("clockOut",actual?.clockOut||"—")}${cell("breakMinutes",actual?`${Number(actual.breakMinutes||0)}分`:"—")}</tr>`;
  }).join("");
  const monthNav=`<div class="month-nav"><button class="day-arrow" data-action="month-offset" data-offset="-1" aria-label="前月">◀</button><strong>${yy}年${mm}月</strong><button class="day-arrow" data-action="month-offset" data-offset="1" aria-label="翌月">▶</button></div>`;
  const picker=admin?`<div class="records-picker">${searchBox()}<label>職員<select id="personPicker">${people.map(st=>`<option value="${st.id}" ${st.id===selected?"selected":""}>${escapeHTML(st.name)}</option>`).join("")}</select></label></div>`:`<p class="muted records-self-name">対象職員：${escapeHTML(staff?.name||"未登録")}</p>`;
  const legend=`<div class="records-legend"><span><i class="legend-black"></i>通常</span><span><i class="legend-red"></i>職員が編集</span><span><i class="legend-green"></i>管理者が編集</span><span class="muted">実績の数字や「編集」をタップして修正</span></div>`;
  return heading("勤怠実績",admin?"職員を選択して、勤務予定（上段）と出退勤の実績（下段）を確認・編集できます。":"勤務予定（上段）と出退勤の実績（下段）を確認・編集できます。",button("CSV出力","export-attendance","outline"))+`<div class="records-toolbar">${monthNav}</div>${picker}<div class="records-summary"><div><small>対象職員</small><b>${escapeHTML(staff?.name||"—")}</b></div><div><small>実績のある日</small><b>${worked}日</b></div><div><small>月間実働時間</small><b>${Math.floor(total/60)}時間${total%60}分</b></div>${staff&&isPartTime(staff)?`<div><small>見込み収入（交通費込み）</small><b>${yen(plannedPay(staff,month).total)}</b></div><div><small>実績合計（交通費込み）</small><b>${yen(actualPay(staff,month).total)}</b></div><div><small>集計期間</small><b>${payPeriod(month).rangeLabel}</b></div>`:""}</div>${legend}<div class="content-card rec-card"><table class="rec-table"><colgroup><col style="width:10%"><col style="width:8%"><col style="width:11%"><col style="width:20%"><col style="width:20%"><col style="width:14%"><col style="width:17%"></colgroup><thead><tr><th>日</th><th>曜</th><th></th><th>開始</th><th>終了</th><th>休憩</th><th>操作</th></tr></thead><tbody>${selected?rows:'<tr><td colspan="7" class="empty">表示できる職員がいません。</td></tr>'}</tbody></table></div>`;
 }

 const leaveGrants=()=>Array.isArray(data.leaveGrants)?data.leaveGrants:[];
 const isPaidLeaveName=name=>/有休|有給|年次/.test(String(name||""));
 function leaveBalance(staffId){
  const grants=leaveGrants().filter(g=>g.staffId===staffId).sort((a,b)=>String(a.grantDate).localeCompare(String(b.grantDate)))
    .map(g=>({...g,days:Number(g.days)||0,used:0}));
  const usedDates=data.shifts.filter(sh=>sh.staffId===staffId&&sh.isLeave&&isPaidLeaveName(shiftLabel(sh)))
    .map(sh=>sh.date).sort();
  let unallocated=0;
  usedDates.forEach(d=>{
    const g=grants.find(x=>x.grantDate<=d&&(!x.expireDate||d<=x.expireDate)&&x.used<x.days);
    if(g)g.used++;else unallocated++;
  });
  const granted=grants.reduce((s,g)=>s+g.days,0),used=grants.reduce((s,g)=>s+g.used,0)+unallocated;
  const today=dateISO(new Date());
  const remaining=grants.filter(g=>!g.expireDate||g.expireDate>=today).reduce((s,g)=>s+Math.max(0,g.days-g.used),0);
  const nextExpire=grants.filter(g=>g.days-g.used>0&&g.expireDate&&g.expireDate>=today).sort((a,b)=>a.expireDate.localeCompare(b.expireDate))[0]?.expireDate||"";
  return {grants,granted,used,remaining,nextExpire};
 }
 function leaveBalanceCard(staff){
  if(!staff)return "";
  const b=leaveBalance(staff.id);
  if(!b.grants.length)return "";
  return `<section class="panel" style="margin-bottom:20px"><div class="panel-head"><div><h2>年次有給休暇</h2><p>付与 ${b.granted}日 ・ 取得 ${b.used}日${b.nextExpire?" ・ 次の有効期限 "+formatDate(b.nextExpire,true):""}</p></div></div>
  <div class="records-summary"><div><small>残日数</small><b>${b.remaining}日</b></div><div><small>付与日数</small><b>${b.granted}日</b></div><div><small>取得日数</small><b>${b.used}日</b></div></div>
  <div class="table-wrap"><table><thead><tr><th>付与日</th><th>付与日数</th><th>取得日数</th><th>残日数</th><th>有効期限</th></tr></thead><tbody>
  ${b.grants.map(g=>`<tr><td>${formatDate(g.grantDate,true)}</td><td>${g.days}日</td><td>${g.used}日</td><td><b>${Math.max(0,g.days-g.used)}日</b></td><td>${g.expireDate?formatDate(g.expireDate,true):"—"}</td></tr>`).join("")}
  </tbody></table></div></section>`;
 }
 function openLeaveGrant(id=""){
  if(!isAdmin()){showToast("有給の付与は管理者のみ可能です。");return;}
  const g=leaveGrants().find(x=>x.id===id);editingId=id;
  modal(g?"有給付与を編集":"有給を付与",`<form id="modalForm" class="modal-form"><label>職員<select name="staffId" required>${data.staff.filter(s=>s.active).map(s=>`<option value="${s.id}" ${g?.staffId===s.id?"selected":""}>${escapeHTML(s.name)}</option>`).join("")}</select></label><label>付与日<input type="date" name="grantDate" required value="${g?.grantDate||dateISO(new Date())}"></label><label>付与日数<input type="number" name="days" min="0" step="0.5" required value="${g?.days??10}"></label><label>有効期限<input type="date" name="expireDate" value="${g?.expireDate||""}"><small>空欄なら付与日から2年後（前日）になります</small></label><label>メモ<input name="note" value="${escapeHTML(g?.note||"")}" placeholder="任意"></label></form>${g?`<button class="text-button danger-text" style="margin-top:12px" data-action="delete-leave-grant" data-id="${g.id}">この付与を削除</button>`:""}`);
 }
 function leaveAdminPage(){
  if(!isAdmin())return heading("休暇管理","この画面は管理者のみ利用できます。");
  const leaveRows=data.shifts.filter(sh=>sh.isLeave&&String(sh.date||"").startsWith(month)).sort((a,b)=>a.date.localeCompare(b.date)||staffName(a.staffId).localeCompare(staffName(b.staffId)));
  const typeRows=data.leaveTypes.map(t=>`<tr><td><span class="leave-color" style="background:${t.color||"#82909f"}"></span><b>${escapeHTML(t.name)}</b></td><td><button class="text-button" data-action="edit-leave-type" data-id="${t.id}">編集</button><button class="text-button danger-text" data-action="delete-leave-type" data-id="${t.id}">削除</button></td></tr>`).join("")||'<tr><td colspan="2" class="empty">休暇の種類がありません。</td></tr>';
  const assignedRows=leaveRows.map(sh=>`<tr><td>${formatDate(sh.date,true)}</td><td>${escapeHTML(staffName(sh.staffId))}</td><td>${escapeHTML(shiftLabel(sh))}</td><td><button class="text-button danger-text" data-action="delete-leave-entry" data-id="${sh.id}">登録を削除</button></td></tr>`).join("")||'<tr><td colspan="4" class="empty">この月に登録された休暇はありません。</td></tr>';
  return heading("休暇管理","休暇の種類を追加・編集・削除し、職員ごとの休暇を勤務表に登録できます。",button("＋ 有給を付与","add-leave-grant")+" "+button("＋ 職員に休暇を登録","manual-leave","outline"))+`<section class="content-card leave-type-card"><div class="panel-head"><div><h2>休暇の種類</h2><p>例：年次有給休暇・病気休暇・特別休暇・忌引休暇・子の看護休暇など</p></div>${button("＋ 休暇の種類を追加","add-leave-type","outline")}</div><div class="table-wrap"><table><thead><tr><th>休暇名</th><th>操作</th></tr></thead><tbody>${typeRows}</tbody></table></div></section><section class="content-card leave-type-card"><div class="panel-head"><div><h2>登録済みの休暇</h2><p>${month.replace("-","年")}月 ・ 勤務表に反映された休暇</p></div><div class="month-nav"><button class="day-arrow" data-action="month-offset" data-offset="-1">◀</button><button class="day-arrow" data-action="month-offset" data-offset="1">▶</button></div></div><div class="table-wrap"><table><thead><tr><th>日付</th><th>職員</th><th>休暇の種類</th><th>操作</th></tr></thead><tbody>${assignedRows}</tbody></table></div></section>`+(()=>{const rows=data.staff.filter(s=>s.active).map(s=>({s,b:leaveBalance(s.id)})).filter(x=>x.b.grants.length);
   const detail=rows.flatMap(({s,b})=>b.grants.map(g=>`<tr><td>${escapeHTML(s.name)}</td><td>${formatDate(g.grantDate,true)}</td><td>${g.days}日</td><td>${g.used}日</td><td><b>${Math.max(0,g.days-g.used)}日</b></td><td>${g.expireDate?formatDate(g.expireDate,true):"—"}</td><td><button class="text-button" data-action="edit-leave-grant" data-id="${g.id}">編集</button></td></tr>`)).join("");
   return `<section class="content-card leave-type-card"><div class="panel-head"><div><h2>年次有給休暇の付与状況</h2><p>付与日数・取得日数・残日数・有効期限（取得は勤務表の有休登録から自動集計）</p></div></div><div class="table-wrap"><table><thead><tr><th>職員</th><th>付与日</th><th>付与日数</th><th>取得日数</th><th>残日数</th><th>有効期限</th><th>操作</th></tr></thead><tbody>${detail||'<tr><td colspan="7" class="empty">まだ有給が付与されていません。「＋ 有給を付与」から登録してください。</td></tr>'}</tbody></table></div></section>`;})();
 }

function openAttendanceEdit(staffId,date){
  const admin=isAdmin(),me=currentStaff();
  if(!admin&&(!me||me.id!==staffId)){showToast("自分の勤怠実績のみ編集できます。");return;}
  if(date>dateISO(new Date())){showToast("未来の日付の実績は入力できません。");return;}
  const at=data.attendance.find(x=>x.staffId===staffId&&x.date===date),shift=data.shifts.find(x=>x.staffId===staffId&&x.date===date);
  editingId=at?.id||"";
  const brk=at?Number(at.breakMinutes||0):plannedBreak(staffId,date);
  const adminFields=admin?`<label>職員（入れ替え・移動）<select name="staffId">${staffOptions(staffId)}</select></label>${shift&&shift.isLeave?'<p class="muted form-hint">この日は休暇のため、勤務形態は変更できません。</p>':`<label>勤務形態（予定）<select name="typeId"><option value="">勤務予定なし</option>${typeOptions(shift?.typeId)}</select></label>`}<p class="muted form-hint">職員を変更すると、この日の勤務予定と実績を選んだ職員と入れ替えます（管理者のみ）。</p>`:"";
  modal("出退勤実績を編集",`<form id="modalForm" class="modal-form"><p class="muted">${escapeHTML(staffName(staffId))} ・ ${formatDate(date,true)}</p>${adminFields}<div class="form-grid"><label>出勤時刻<input type="time" name="clockIn" value="${at?.clockIn||""}"></label><label>退勤時刻<input type="time" name="clockOut" value="${at?.clockOut||""}"></label></div><label>休憩時間（分）<input type="number" inputmode="numeric" name="breakMinutes" min="0" max="1440" value="${brk}"></label><p class="muted form-hint">未来の日付・時刻は入力できません。休憩は勤務形態で決められた時間が自動で入ります。編集した項目は文字色で編集者を判別できます。</p></form>`);
  const backdrop=$("#modalBackdrop");backdrop.dataset.attendanceStaff=staffId;backdrop.dataset.attendanceDate=date;
 }


 const sharedEvents=()=>Array.isArray(data.events)?data.events:[];
 function eventsPage(){
  const admin=isAdmin(),[yy,mm]=month.split("-").map(Number),days=new Date(yy,mm,0).getDate();
  const first=new Date(yy,mm-1,1),offset=first.getDay(),cells=Math.ceil((offset+days)/7)*7;
  const today=dateISO(new Date());
  const monthEvents=sharedEvents().filter(e=>String(e.date||"").startsWith(month)).sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.time||"").localeCompare(String(b.time||"")));
  const grid=Array.from({length:cells},(_,i)=>{
    const day=i-offset+1;
    if(day<1||day>days)return `<div class="apple-day outside"></div>`;
    const d=`${month}-${String(day).padStart(2,"0")}`,dow=new Date(d+"T00:00:00").getDay();
    const evs=monthEvents.filter(e=>e.date===d);
    const myShift=(()=>{const me=currentStaff();return me?data.shifts.find(x=>x.staffId===me.id&&x.date===d):null;})();
    return `<button type="button" class="apple-day ${d===today?"today":""} ${dow===0?"sun":dow===6?"sat":""}" data-action="${admin?"add-event-day":"view-event-day"}" data-date="${d}" aria-label="${formatDate(d,true)}${evs.length?" 予定"+evs.length+"件":""}">
      <span class="apple-date">${day}</span>
      ${myShift?`<span class="apple-shift" style="background:${shiftColor(myShift)}">${escapeHTML(shiftLabel(myShift))}</span>`:""}
      ${evs.slice(0,2).map(e=>`<span class="apple-event"><i style="background:${escapeHTML(e.color||"#ff3b30")}"></i>${e.time?escapeHTML(e.time)+" ":""}${escapeHTML(e.title)}</span>`).join("")}
      ${evs.length>2?`<span class="apple-more">ほか${evs.length-2}件</span>`:""}
    </button>`;
  }).join("");
  const list=monthEvents.map(e=>`<article class="event-row"><span class="event-bar" style="background:${escapeHTML(e.color||"#ff3b30")}"></span><div class="event-main"><b>${escapeHTML(e.title)}</b><small>${formatDate(e.date,true)}${e.time?" ・ "+escapeHTML(e.time):""}${e.endTime?"〜"+escapeHTML(e.endTime):""}${e.note?" ・ "+escapeHTML(e.note):""}</small></div>${admin?`<button class="text-button" data-action="edit-event" data-id="${e.id}">編集</button>`:""}</article>`).join("");
  return heading("カレンダー",admin?"事業所の予定を登録して全職員に共有できます。日付をタップすると予定を追加できます。":"事業所の共有予定を確認できます。自分の勤務も表示されます。",admin?button("＋ 予定を追加","add-event"):"")+
  `<div class="toolbar"><div class="month-nav"><button class="day-arrow" data-action="month-offset" data-offset="-1" aria-label="前月">◀</button><strong>${yy}年${mm}月</strong><button class="day-arrow" data-action="month-offset" data-offset="1" aria-label="翌月">▶</button></div></div>
   <section class="apple-calendar"><div class="apple-weekdays">${["日","月","火","水","木","金","土"].map((x,i)=>`<b class="${i===0?"sun":i===6?"sat":""}">${x}</b>`).join("")}</div><div class="apple-days">${grid}</div></section>
   <section class="panel" style="margin-top:18px"><div class="panel-head"><div><h2>${mm}月の予定</h2><p>${monthEvents.length}件 ・ 全職員に共有中</p></div></div>${list||'<div class="empty">この月の予定はありません。</div>'}</section>`;
 }
 function openEvent(id="",date=selectedDate){
  if(!isAdmin()){showToast("予定の登録・変更は管理者のみ可能です。");return;}
  const e=sharedEvents().find(x=>x.id===id);editingId=id;
  modal(e?"予定を編集":"予定を追加",`<form id="modalForm" class="modal-form"><label>タイトル<input name="title" required value="${escapeHTML(e?.title||"")}" placeholder="例：職員会議、研修、行事"></label><label>日付<input type="date" name="date" required value="${e?.date||date}"></label><div class="form-grid"><label>開始時刻<input type="time" name="time" value="${e?.time||""}"></label><label>終了時刻<input type="time" name="endTime" value="${e?.endTime||""}"></label></div><label>色<input type="color" name="color" value="${e?.color||"#ff3b30"}"></label><label>メモ<textarea name="note" rows="3" placeholder="場所や持ち物など（任意）">${escapeHTML(e?.note||"")}</textarea></label></form>${e?`<button class="text-button danger-text" style="margin-top:12px" data-action="delete-event" data-id="${e.id}">この予定を削除</button>`:""}`);
 }
 function messagesPage(){return heading("連絡・お知らせ","職員への連絡事項を掲載します。",isAdmin()?button("＋ お知らせを作成","add-message"):"")+`<div class="content-card">${data.messages.slice().reverse().map(m=>`<article class="message-card"><b>${escapeHTML(m.title)}</b><p>${escapeHTML(m.body)}</p><small>${formatDate(m.date)}</small></article>`).join("")||'<div class="empty">お知らせはありません。</div>'}</div>`;}
 function settingsPage(){return heading("会社設定","会社の基本情報を設定します。")+`<form id="settingsForm" class="form-card"><h2 class="section-title">基本情報</h2><div class="form-grid"><label>会社名<input name="name" value="${escapeHTML(data.org.name)}" required></label><label>電話番号<input name="phone" value="${escapeHTML(data.org.phone||"")}" placeholder="000-0000-0000"></label><label class="wide">住所<input name="address" value="${escapeHTML(data.org.address||"")}"></label><label>締め日（給与集計と編集ロック）<select name="closingDay"><option ${data.org.closingDay==="末日"?"selected":""}>末日</option>${Array.from({length:28},(_,i)=>`<option ${data.org.closingDay===String(i+1)?"selected":""}>${i+1}</option>`).join("")}</select></label></div><h2 class="section-title" style="margin-top:22px">給与設定（パート・アルバイト）</h2><div class="form-grid"><label>事業所の基本時給（円）<input type="number" name="hourlyWage" min="0" step="1" inputmode="numeric" value="${Number(data.org.hourlyWage||0)||""}" placeholder="例：1200"></label><label>深夜割増率（％）<input type="number" name="lateNightPremiumRate" min="0" max="200" step="1" inputmode="numeric" value="${Number(data.org.lateNightPremiumRate??25)}"></label><label>残業割増率（％・1日8時間超）<input type="number" name="overtimePremiumRate" min="0" max="200" step="1" inputmode="numeric" value="${Number(data.org.overtimePremiumRate??25)}"></label><label>年収の壁（円）<input type="number" name="annualIncomeLimit" min="0" step="10000" inputmode="numeric" value="${Number(data.org.annualIncomeLimit||1030000)}"></label><label>1日の最低人員（勤務表チェック用）<input type="number" name="minStaffPerDay" min="0" step="1" inputmode="numeric" value="${Number(data.org.minStaffPerDay||0)}"></label><label>交通費（1日あたり・円）<input type="number" name="transportPerDay" min="0" step="1" inputmode="numeric" value="${Number(data.org.transportPerDay||0)||""}" placeholder="例：500"></label></div><p class="muted">給与は締め日までの期間で集計し、締め日を過ぎた期間の勤務・勤怠は自動で編集できなくなります（例：15日締めなら前月16日〜当月15日、16日以降はその期間を編集不可）。職員ごとに時給・交通費を設定した場合はそちらを優先します。22時〜翌5時の勤務に割増を加算します。</p><div class="form-actions"><button class="btn primary">設定を保存</button></div></form><div class="form-card appearance-card" style="margin-top:16px"><h2 class="section-title">表示設定</h2><label for="themeSelect">画面のテーマ<select id="themeSelect"><option value="light" ${localStorage.getItem("shiftPlusTheme")==="dark"?"":"selected"}>ライトモード</option><option value="dark" ${localStorage.getItem("shiftPlusTheme")==="dark"?"selected":""}>ダークモード</option></select></label><p class="muted">選択した表示モードは、このブラウザに保存されます。</p></div><div class="form-card" style="margin-top:16px"><h2 class="section-title">GPS打刻制限</h2><p class="muted">有効にすると、会社の位置から許可範囲内にいないと出勤・退勤ボタンを押せなくなります。承認済みの外出・出張がある日（直行・直帰）は会社外でも打刻できます。会社にいる状態で「現在地を会社の位置に設定」を押してください。</p><div class="form-grid"><label><span><input type="checkbox" name="geoEnabled" ${data.org.geo?.enabled?"checked":""} style="width:auto"> GPS打刻制限を有効にする</span></label><label>許可範囲（m）<input type="number" name="geoRadius" min="50" step="50" inputmode="numeric" value="${Number(data.org.geo?.radius||200)}"></label></div><p class="muted">${data.org.geo?.lat?"会社の位置：設定済み":"会社の位置：未設定"}</p><div class="form-actions" style="justify-content:flex-start"><button type="button" class="btn outline" data-action="set-company-location">現在地を会社の位置に設定</button></div></div><div class="form-card" style="margin-top:16px"><h2 class="section-title">バックアップ</h2><p class="muted">職員・勤務表・勤怠・申請などの全データをJSONファイルに書き出します。読み込むと現在のデータを置き換えます。</p><div class="form-actions" style="justify-content:flex-start"><button class="btn outline" data-action="export-backup">バックアップを書き出す</button><button class="btn outline" data-action="import-backup">バックアップを読み込む</button><input type="file" id="backupFile" accept="application/json" hidden></div></div><div class="form-card" style="margin-top:16px"><h2 class="section-title">変更履歴</h2>${(data.auditLog||[]).length?`<ul class="audit-list">${data.auditLog.slice(0,20).map(a=>`<li><small>${new Date(a.at).toLocaleString("ja-JP")}</small><b>${escapeHTML(a.action)}</b><span>${escapeHTML(a.by||"")}${a.detail?" ・ "+escapeHTML(a.detail):""}</span></li>`).join("")}</ul>`:'<p class="muted">まだ変更履歴はありません。</p>'}</div><div class="form-card" style="margin-top:16px"><h2 class="section-title">デモデータ</h2><p class="muted">このサイトは現在ブラウザ内のLocalStorageにデータを保存しています。ブラウザや端末が変わるとデータは共有されません。</p><button class="btn danger" data-action="reset-demo">サンプルデータに戻す</button></div>`;}

 const render=()=>{data=ShiftStore.load();data.requests=Array.isArray(data.requests)?data.requests.filter(Boolean):[];data.leaveTypes=Array.isArray(data.leaveTypes)?data.leaveTypes.filter(Boolean):[];data.staff=(Array.isArray(data.staff)?data.staff:[]).filter(Boolean);data.staff.forEach(st=>{const linkedAccount=(data.users||[]).find(u=>String(u.email||"").trim().toLowerCase()===String(st.email||"").trim().toLowerCase());st.role=roleIsAdmin(linkedAccount?linkedAccount.role:st.role)?"管理者":"職員";});$("#orgNameSide").textContent=data.org?.name||"会社名未設定";$("#sideUser").textContent=session.name||"ユーザー";$("#sideRole").textContent=isAdmin()?"管理者アカウント":"一般職員アカウント";$("#sideAvatar").textContent=String(session.name||"職").slice(0,1);$("#topAvatar").textContent=String(session.name||"職").slice(0,1);$("#todayLabel").textContent=new Date().toLocaleDateString("ja-JP",{year:"numeric",month:"long",day:"numeric",weekday:"short"});$("#pageCrumb").textContent=data.org?.name||"会社名未設定";$$(".nav-item").forEach(b=>{b.classList.toggle("active",b.dataset.page===page);if(["staff","types","leaveAdmin","settings"].includes(b.dataset.page))b.hidden=!isAdmin();});$$(".bottom-nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));const views={dashboard,shifts,staff:staffPage,types:typesPage,leaveAdmin:leaveAdminPage,requests:requestsPage,attendance:attendancePage,records:recordsPage,messages:messagesPage,events:eventsPage,settings:settingsPage};try{$("#pageContent").innerHTML=views[page]();}catch(err){console.error("Shift+ page render error:",page,err);$("#pageContent").innerHTML=`<div class="content-card empty">画面の読み込みに失敗しました。ページを再読み込みしてください。<br><button class="btn outline" data-action="retry-render">再読み込み</button></div>`;}};
 function openDayCalendar(){modal("日付を選択",`<form id="modalForm" class="modal-form"><label>表示する日付<input type="date" name="selectedDate" value="${selectedDate}" required></label></form>`,"この日を表示");}
 function openShift(staffId="",date=selectedDate,id=""){if(!isAdmin()){showToast("勤務表の登録・変更は管理者のみ可能です。");return;}editingId=id;const s=data.shifts.find(x=>x.id===id);if(s?.isLeave){modal("休暇表示を編集",`<form id="modalForm" class="modal-form"><label>職員<select name="staffId" required>${staffOptions(s.staffId)}</select></label><label>日付<input type="date" name="date" value="${s.date}" required></label><label>休暇の種類<select name="leaveTypeId" required>${leaveTypeOptions(s.leaveTypeId)}</select></label></form><button class="text-button" style="margin-top:12px" data-action="delete-shift" data-id="${s.id}">この休暇表示を削除</button>`);return;}modal(s?"勤務を編集":"勤務を登録",`<form id="modalForm" class="modal-form"><label>職員<select name="staffId" required>${staffOptions(s?.staffId||staffId)}</select></label><label>勤務日<input type="date" name="date" value="${s?.date||date}" required></label><label>勤務形態<select name="typeId" required>${typeOptions(s?.typeId)}</select></label><label>備考<input name="note" value="${escapeHTML(s?.note||"")}" placeholder="任意"></label></form>${s?`<button class="text-button" style="margin-top:12px" data-action="delete-shift" data-id="${s.id}">この勤務を削除</button>`:""}`);}
 function openStaff(id=""){if(!isAdmin()){showToast("職員情報の編集は管理者のみ可能です。");return;}const s=data.staff.find(x=>x.id===id);editingId=id;modal(s?"職員情報を編集":"職員を追加",`<form id="modalForm" class="modal-form"><label>職員名<input name="name" required value="${escapeHTML(s?.name||"")}"></label><label>よみがな（検索用・任意）<input name="kana" value="${escapeHTML(s?.kana||"")}" placeholder="例：さとう はなこ"></label><label>部署<select name="departmentId"><option value="">未所属</option>${departments().map(d=>`<option value="${d.id}" ${s?.departmentId===d.id?"selected":""}>${escapeHTML(d.name)}</option>`).join("")}</select></label><label>役割<select name="role"><option ${s?.role==="職員"?"selected":""}>職員</option><option ${s?.role==="管理者"?"selected":""}>管理者</option></select></label><label>雇用形態<select name="employment"><option>常勤</option><option ${s?.employment==="非常勤"?"selected":""}>非常勤</option><option ${s?.employment==="パート"?"selected":""}>パート</option><option ${s?.employment==="アルバイト"?"selected":""}>アルバイト</option></select></label><label>時給（円・パート／アルバイト用）<input type="number" name="hourlyWage" min="0" step="1" inputmode="numeric" value="${s?.hourlyWage||""}" placeholder="空欄なら事業所の基本時給"></label><label>交通費（1日あたり・円）<input type="number" name="transportPerDay" min="0" step="1" inputmode="numeric" value="${s?.transportPerDay??""}" placeholder="空欄なら事業所設定、0ならなし"></label><div class="form-grid"><label>有給付与日数（年）<input type="number" name="paidLeaveDays" min="0" step="0.5" inputmode="decimal" value="${s?.paidLeaveDays??""}" placeholder="例：10"></label><label>年収の壁（円・任意）<input type="number" name="annualLimit" min="0" step="10000" inputmode="numeric" value="${s?.annualLimit||""}" placeholder="空欄なら事業所設定"></label></div><label>メールアドレス<input type="email" name="email" value="${escapeHTML(s?.email||"")}"></label></form>`);}
 function openDepartment(id=""){if(!isAdmin()){showToast("部署の作成・変更は管理者のみ可能です。");return;}const d=departments().find(x=>x.id===id);editingId=id;modal(d?"部署を編集":"部署を作成",`<form id="modalForm" class="modal-form"><label>部署名<input name="name" required value="${escapeHTML(d?.name||"")}" placeholder="例：介護部、看護部、事務部"></label></form>`);}
 function openType(id=""){const t=data.types.find(x=>x.id===id);editingId=id;modal(t?"勤務形態を編集":"勤務形態を追加",`<form id="modalForm" class="modal-form"><label>勤務形態名<input name="name" required value="${escapeHTML(t?.name||"")}"></label><div class="form-grid"><label>開始時間<input type="time" name="start" value="${t?.start||"09:00"}"></label><label>終了時間<input type="time" name="end" value="${t?.end||"18:00"}"></label></div><p class="muted form-hint">終了時刻が開始時刻より早い場合は、翌日終了の勤務として扱います。</p><label>休憩時間（分）<input type="number" name="break" min="0" value="${t?.break??60}"></label><label>表示色<input type="color" name="color" value="${t?.color||"#3978e8"}"></label><label><span><input type="checkbox" name="counted" ${t?.counted!==false?"checked":""} style="width:auto"> 勤務時間の集計対象にする</span></label></form>`);}
 function openRequest(){const me=currentStaff(),admin=isAdmin();if(!me&&!admin){showToast("ログイン中のアカウントに対応する職員情報がありません。");return;}modal("休暇・外出・勤務希望の申請",`<form id="modalForm" class="modal-form">${admin?`<label>申請者（管理者は別の職員分も申請できます）<select name="staffId">${staffOptions(me?.id)}</select></label>`:`<p class="muted">申請者：<b>${escapeHTML(me.name)}</b>（ログイン中の職員）</p>`}<label>申請の種類<select name="requestType" id="requestType"><option value="leave">休暇申請</option><option value="outing">外出・出張申請</option><option value="shift">勤務形態の希望</option></select></label><div id="leaveRequestFields"><label>休暇の種類<select name="leaveTypeId">${leaveTypeOptions()}</select></label><div class="form-grid"><label>開始日<input type="date" name="startDate" value="${selectedDate}" required></label><label>終了日<input type="date" name="endDate" value="${selectedDate}" required></label></div></div><div id="outingRequestFields" hidden><label>行き先・場所<input name="destination" placeholder="例：市役所、東京本社"></label><div class="form-grid"><label>開始日<input type="date" name="oStartDate" value="${selectedDate}"></label><label>終了日<input type="date" name="oEndDate"></label></div><p class="muted form-hint">終了日が空欄の場合は、開始日と同じ日になります。1日を超える出張も申請できます。</p><div class="form-grid"><label>出発時刻<input type="time" name="departTime"></label><label>帰着予定時刻<input type="time" name="returnTime"></label></div><label><span><input type="checkbox" name="directHome" style="width:auto"> 直帰する（帰着せずそのまま退勤）</span></label></div><div id="shiftRequestFields" hidden><label>希望日<input type="date" name="date" value="${selectedDate}"></label><label>希望する勤務形態<select name="typeId"><option value="">指定なし</option>${typeOptions()}</select></label><div class="form-grid"><label>希望開始時間<input type="time" name="startTime"></label><label>希望終了時間<input type="time" name="endTime"></label></div></div><label>理由・備考<textarea name="note" rows="3" placeholder="理由や連絡事項を入力"></textarea></label></form>`,"申請する");}
 function openLeaveType(id=""){const t=data.leaveTypes.find(x=>x.id===id);editingId=id;modal(t?"休暇の種類を編集":"休暇の種類を追加",`<form id="modalForm" class="modal-form"><label>休暇名<input name="name" required value="${escapeHTML(t?.name||"")}" placeholder="例：年次有給休暇、病気休暇"></label><label>表示色<input type="color" name="color" value="${t?.color||"#82909f"}"></label></form>`);}
 function openManualLeave(){if(!isAdmin()){showToast("休暇の登録は管理者のみ可能です。");return;}modal("休暇を手動登録",`<form id="modalForm" class="modal-form"><label>職員<select name="staffId" required>${staffOptions()}</select></label><label>休暇の種類<select name="leaveTypeId" required>${leaveTypeOptions()}</select></label><div class="form-grid"><label>開始日<input type="date" name="startDate" value="${selectedDate}" required></label><label>終了日<input type="date" name="endDate" value="${selectedDate}" required></label></div><label>備考<input name="note" placeholder="任意"></label></form>`);}


 function openMessage(){if(!isAdmin()){showToast("お知らせの作成は管理者のみ可能です。");return;}modal("お知らせを作成",`<form id="modalForm" class="modal-form"><label>タイトル<input name="title" required></label><label>本文<textarea name="body" rows="5" required></textarea></label></form>`,"公開する");}
 function saveModal(){const f=$("#modalForm");if(!f||!f.reportValidity())return;const v=Object.fromEntries(new FormData(f).entries());const title=$("#modalBackdrop .modal-head h2")?.textContent||"";
  if(title.includes("出退勤実績を編集")){
   const backdrop=$("#modalBackdrop"),staffId=backdrop.dataset.attendanceStaff,date=backdrop.dataset.attendanceDate,admin=isAdmin(),me=currentStaff();
   if(!admin&&(!me||me.id!==staffId)){showToast("自分の勤怠実績のみ編集できます。");return;}
   if(isLockedMonth(date)){showToast("この月は締め済みのため編集できません。");return;}
   if(date>dateISO(new Date())){showToast("未来の日付の実績は入力できません。");return;}
   const cin=v.clockIn||"",cout=v.clockOut||"",outDate=(cin&&cout&&cout<cin)?dateOffset(date,1):date;
   if(isFutureTime(date,cin)||isFutureTime(outDate,cout)){showToast("未来の時刻は入力できません。現在時刻以前を入力してください。");return;}
   let at=data.attendance.find(x=>x.staffId===staffId&&x.date===date);
   if(!at){at={id:uid("a"),staffId,date,breakMinutes:plannedBreak(staffId,date)};data.attendance.push(at);}
   const editor=admin?"admin":"staff",br=(v.breakMinutes===""||v.breakMinutes==null)?plannedBreak(staffId,date):Number(v.breakMinutes);
   [["clockIn",cin],["clockOut",cout],["breakMinutes",br]].forEach(([key,value])=>{
    const old=key==="breakMinutes"?Number(at[key]||0):(at[key]||"");
    if(old!==value){at[key]=value;at[key+"EditedBy"]=editor;at[key+"EditedAt"]=new Date().toISOString();}
   });
   if(admin){
    const shift=data.shifts.find(x=>x.staffId===staffId&&x.date===date);
    if(v.typeId!==undefined&&!(shift&&shift.isLeave)){const nt=v.typeId;if(shift){if(!nt)data.shifts=data.shifts.filter(x=>x!==shift);else if(shift.typeId!==nt)shift.typeId=nt;}else if(nt)data.shifts.push({id:uid("sh"),staffId,date,typeId:nt,note:""});}
    const target=v.staffId;
    if(target&&target!==staffId){
     const mine=x=>x.staffId===staffId&&x.date===date,theirs=x=>x.staffId===target&&x.date===date;
     if((data.attendance.some(theirs)||data.shifts.some(theirs))&&!confirm(staffName(target)+"さんの同日の勤務予定・実績と入れ替えます。よろしいですか？"))return;
     const m=[...data.attendance.filter(mine),...data.shifts.filter(mine)],t=[...data.attendance.filter(theirs),...data.shifts.filter(theirs)];
     m.forEach(x=>{x.staffId=target;});t.forEach(x=>{x.staffId=staffId;});
    }
   }
   save();$("#modalBackdrop").remove();render();showToast("勤怠実績を保存しました");return;
  }
  if(title.includes("日付を選択")){selectedDate=v.selectedDate;$("#modalBackdrop").remove();render();return;}
  if(title.includes("休暇表示を編集")){const sh=data.shifts.find(x=>x.id===editingId);const lt=data.leaveTypes.find(x=>x.id===v.leaveTypeId);if(sh)Object.assign(sh,{staffId:v.staffId,date:v.date,typeId:"",leaveTypeId:v.leaveTypeId,leaveName:lt?.name||"休暇",isLeave:true});}
  else if(title.includes("勤務を")){if(!isAdmin()){showToast("勤務表の登録・変更は管理者のみ可能です。");return;}if(isLockedMonth(v.date)){showToast("この月は締め済みのため編集できません。");return;}if(editingId){Object.assign(data.shifts.find(x=>x.id===editingId),v)}else data.shifts.push({id:uid("sh"),...v});}
  else if(title.includes("職員情報を編集")||title.includes("職員を追加")){
   if(!isAdmin()){showToast("職員情報の変更は管理者のみ可能です。");return;}
   v.hourlyWage=v.hourlyWage===""||v.hourlyWage==null?0:Number(v.hourlyWage);v.transportPerDay=v.transportPerDay===""||v.transportPerDay==null?"":Number(v.transportPerDay);v.paidLeaveDays=v.paidLeaveDays===""||v.paidLeaveDays==null?0:Number(v.paidLeaveDays);v.annualLimit=v.annualLimit===""||v.annualLimit==null?0:Number(v.annualLimit);
   const oldStaff=editingId?data.staff.find(x=>x.id===editingId):null;
   if(editingId&&oldStaff){
    const oldEmail=String(oldStaff.email||"").toLowerCase(),oldName=String(oldStaff.name||"").trim(),oldRole=oldStaff.role;
    Object.assign(oldStaff,v);
    oldStaff.role=roleIsAdmin(v.role)?"管理者":"職員";
    const account=data.users.find(u=>String(u.email||"").trim().toLowerCase()===oldEmail||String(u.email||"").trim().toLowerCase()===String(v.email||"").trim().toLowerCase()||String(u.name||"").trim()===oldName||String(u.name||"").trim()===String(v.name||"").trim())||(roleIsAdmin(oldRole)?data.users.find(u=>roleIsAdmin(u.role)):null);
    const accountEmailBefore=String(account?.email||"").toLowerCase();
    if(account){account.name=v.name;account.email=v.email;account.role=roleIsAdmin(v.role)?"admin":"staff";}
    if(oldEmail===String(session.email||"").trim().toLowerCase()||accountEmailBefore===String(session.email||"").trim().toLowerCase()||String(v.email||"").trim().toLowerCase()===String(session.email||"").trim().toLowerCase()||String(session.name||"").trim()===String(oldStaff.name||"").trim()){
     session.name=v.name;session.role=roleIsAdmin(v.role)?"admin":"staff";if(v.email)session.email=v.email;ShiftStore.setSession(session);
    }
    if(data.currentUser&&(String(data.currentUser.email||"").trim().toLowerCase()===oldEmail||String(data.currentUser.name||"").trim()===String(oldStaff.name||"").trim())){data.currentUser.name=v.name;if(v.email)data.currentUser.email=v.email;data.currentUser.role=roleIsAdmin(v.role)?"admin":"staff";}
   }else data.staff.push({id:uid("s"),...v,active:true});
  }
  else if(title.includes("勤務形態を")){v.break=Number(v.break||0);v.counted=f.elements.counted.checked;if(editingId)Object.assign(data.types.find(x=>x.id===editingId),v);else data.types.push({id:uid("t"),...v});}
  else if(title.includes("休暇の種類")){if(!isAdmin()){showToast("休暇の種類の管理は管理者のみ可能です。");return;}if(editingId)Object.assign(data.leaveTypes.find(x=>x.id===editingId),v);else data.leaveTypes.push({id:uid("lv"),...v});}
  else if(title.includes("の申請")){const me=currentStaff(),admin=isAdmin();const targetId=admin&&v.staffId?v.staffId:me?.id;if(!targetId){showToast("申請者を選択してください。");return;}const proxy=admin&&targetId!==me?.id;const requestType=v.requestType||"leave";const base={id:uid("r"),staffId:targetId,requestType,status:proxy?"承認":"申請中",createdAt:new Date().toISOString(),note:v.note||"",...(proxy?{proxyBy:session.name||"管理者",reviewedAt:new Date().toISOString()}:{})};let request;
   if(requestType==="leave"){if(v.endDate<v.startDate){showToast("終了日は開始日以降の日付にしてください。");return;}request={...base,leaveTypeId:v.leaveTypeId,startDate:v.startDate,endDate:v.endDate,date:v.startDate};}
   else if(requestType==="outing"){const end=v.oEndDate||v.oStartDate;if(end<v.oStartDate){showToast("終了日は開始日以降の日付にしてください。");return;}if(end===v.oStartDate&&v.departTime&&v.returnTime&&v.returnTime<=v.departTime){showToast("帰着予定時刻は出発時刻より後にしてください。");return;}request={...base,destination:String(v.destination||"").trim(),startDate:v.oStartDate,endDate:end,date:v.oStartDate,departTime:v.departTime||"",returnTime:v.returnTime||"",directHome:!!v.directHome};}
   else request={...base,date:v.date,typeId:v.typeId||"",startTime:v.startTime||"",endTime:v.endTime||""};
   data.requests.push(request);if(proxy&&requestType==="leave")applyLeaveRequest(request);}
  else if(title.includes("休暇を手動登録")){if(!isAdmin()){showToast("休暇の登録は管理者のみ可能です。");return;}if(v.endDate<v.startDate){showToast("終了日は開始日以降の日付にしてください。");return;}applyLeaveRequest({...v,id:uid("manual"),leaveName:data.leaveTypes.find(x=>x.id===v.leaveTypeId)?.name});}
  else if(title.includes("部署を")){if(!isAdmin()){showToast("部署の作成・変更は管理者のみ可能です。");return;}data.departments=departments();if(editingId)Object.assign(data.departments.find(x=>x.id===editingId),v);else data.departments.push({id:uid("dp"),name:v.name});}
  else if(title.includes("有給")){if(!isAdmin()){showToast("有給の付与は管理者のみ可能です。");return;}data.leaveGrants=leaveGrants();v.days=Number(v.days)||0;if(!v.expireDate&&v.grantDate){const d=new Date(v.grantDate+"T00:00:00");d.setFullYear(d.getFullYear()+2);d.setDate(d.getDate()-1);v.expireDate=dateISO(d);}if(editingId)Object.assign(data.leaveGrants.find(x=>x.id===editingId),v);else data.leaveGrants.push({id:uid("lg"),...v});}
  else if(title.includes("予定を")){if(!isAdmin()){showToast("予定の登録・変更は管理者のみ可能です。");return;}data.events=sharedEvents();if(editingId)Object.assign(data.events.find(x=>x.id===editingId),v);else data.events.push({id:uid("ev"),...v,createdBy:session.name||""});}
  else if(title.includes("お知らせ"))data.messages.push({id:uid("m"),...v,date:dateISO(new Date())});
  logAudit(title||"保存");save();$("#modalBackdrop").remove();render();showToast("保存しました");}


 function parseCSV(text){
  const rows=[];let row=[],cell="",quoted=false;
  const s=String(text).replace(/^\uFEFF/,"");
  for(let i=0;i<s.length;i++){const c=s[i];
   if(quoted){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++;}else quoted=false;}else cell+=c;}
   else if(c==='"')quoted=true;
   else if(c===","){row.push(cell);cell="";}
   else if(c==="\n"||c==="\r"){if(c==="\r"&&s[i+1]==="\n")i++;row.push(cell);cell="";if(row.some(x=>x.trim()!==""))rows.push(row);row=[];}
   else cell+=c;
  }
  row.push(cell);if(row.some(x=>x.trim()!==""))rows.push(row);
  return rows;
 }
 function importShiftsCSV(text){
  if(!isAdmin()){showToast("CSV一括入力は管理者のみ可能です。");return;}
  const rows=parseCSV(text);
  if(rows.length<2){alert("CSVにデータ行がありません。フォーマットをダウンロードして入力してください。");return;}
  const head=rows[0].map(h=>h.trim());
  const col=name=>head.findIndex(h=>h.includes(name));
  const ci={staff:col("職員"),date:col("日付"),type:col("勤務形態"),note:col("備考")};
  if(ci.staff<0||ci.date<0||ci.type<0){alert("CSVの見出しが違います。「職員名・日付・勤務形態」の列が必要です。フォーマットをダウンロードしてください。");return;}
  const entries=[],errors=[];
  rows.slice(1).forEach((r,i)=>{
   const line=i+2,name=(r[ci.staff]||"").trim(),rawDate=(r[ci.date]||"").trim(),dm=rawDate.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/),date=dm?dm[1]+"-"+dm[2].padStart(2,"0")+"-"+dm[3].padStart(2,"0"):rawDate,label=(r[ci.type]||"").trim(),note=ci.note>=0?(r[ci.note]||"").trim():"";
   if(!name&&!date&&!label)return;
   if(!label)return; // 空欄は変更しない
   const staff=data.staff.find(s=>s.active&&s.name===name);
   if(!staff){errors.push(line+"行目：職員「"+name+"」が見つかりません");return;}
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(new Date(date+"T00:00:00"))){errors.push(line+"行目：日付「"+date+"」の形式が違います（例：2026-12-01）");return;}
   if(isLockedMonth(date)){errors.push(line+"行目："+date+" は締め済みの月です");return;}
   if(label==="削除"){entries.push({staff,date,remove:true});return;}
   const ty=data.types.find(x=>x.name===label),lt=data.leaveTypes.find(x=>x.name===label);
   if(!ty&&!lt){errors.push(line+"行目：勤務形態「"+label+"」が見つかりません");return;}
   entries.push({staff,date,type:ty,leave:lt,note});
  });
  if(!entries.length){alert("取り込める行がありませんでした。"+(errors.length?"\n\n"+errors.slice(0,10).join("\n"):""));return;}
  const msg=entries.length+"件を取り込みます（同じ職員・同じ日の既存勤務は上書き、勤務形態が「削除」の行は削除、空欄は変更なし）。"+(errors.length?"\n\n取り込めない行 "+errors.length+"件：\n"+errors.slice(0,10).join("\n")+(errors.length>10?"\nほか"+(errors.length-10)+"件":""):"")+"\n\n続けますか？";
  if(!confirm(msg))return;
  entries.forEach(e=>{
   const existing=data.shifts.find(x=>x.staffId===e.staff.id&&x.date===e.date);
   if(e.remove){if(existing)data.shifts=data.shifts.filter(x=>x.id!==existing.id);return;}
   const entry=e.leave?{id:existing?.id||uid("sh"),staffId:e.staff.id,date:e.date,typeId:"",leaveTypeId:e.leave.id,leaveName:e.leave.name,isLeave:true,note:e.note}
                      :{id:existing?.id||uid("sh"),staffId:e.staff.id,date:e.date,typeId:e.type.id,leaveTypeId:"",leaveName:"",isLeave:false,note:e.note};
   if(existing)Object.assign(existing,entry);else data.shifts.push(entry);
  });
  logAudit("勤務表CSV一括入力",entries.length+"件");save();render();showToast(entries.length+"件を取り込みました");
 }
 function exportCSV(rows,headers,filename){const csv=[headers,...rows].map(r=>r.map(x=>`"${String(x??"").replace(/"/g,'""')}"`).join(",")).join("\r\n");const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);showToast("CSVを出力しました");}

 const geoSetting=()=>data.org?.geo||{};
 const distanceM=(lat1,lng1,lat2,lng2)=>{const R=6371000,toRad=x=>x*Math.PI/180;const dLat=toRad(lat2-lat1),dLng=toRad(lng2-lng1);const a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));};
 function doPunch(k){
  const pid=punchId(),me=currentStaff(),w=workState(pid),now=new Date().toTimeString().slice(0,5),today=dateISO(new Date());let at=w.rec,msg="";
  if(k==="in"&&w.key==="none"){if(!at){at={id:uid("a"),staffId:pid,date:today,breakMinutes:0};data.attendance.push(at);}at.clockIn=now;at.clockOut="";if(!Number(at.breakMinutes))at.breakMinutes=plannedBreak(pid,today);msg="出勤を打刻しました"+(at.breakMinutes?"（休憩"+at.breakMinutes+"分を自動入力）":"");}
  else if(k==="out"&&w.key==="working"){at.clockOut=now;if(!Number(at.breakMinutes))at.breakMinutes=plannedBreak(at.staffId,at.date);const o=me&&approvedOutingToday(me.id);if(o&&o.directHome&&outingDay(o,today).outAt){setOutingDay(o,today,{backAt:now});msg="直帰として退勤を打刻しました";}else msg="退勤を打刻しました";}
  else{render();return;}
  logAudit(k==="in"?"出勤打刻":"退勤打刻",me?.name||session.name||"");save();render();showToast(msg);
 }
 function punchWithGeo(k){
  const geo=geoSetting(),me=currentStaff();
  // 直行・直帰（承認済み外出・出張がある日）は会社外でも打刻できる
  const direct=me&&approvedOutingToday(me.id);
  if(!geo.enabled||!geo.lat||direct){doPunch(k);return;}
  if(!navigator.geolocation){alert("この端末では位置情報が使えないため打刻できません。管理者に連絡してください。");return;}
  showToast("位置情報を確認しています…");
  navigator.geolocation.getCurrentPosition(pos=>{
   const dist=distanceM(pos.coords.latitude,pos.coords.longitude,Number(geo.lat),Number(geo.lng));
   const radius=Number(geo.radius||200);
   if(dist<=radius)doPunch(k);
   else alert("会社から約"+Math.round(dist)+"m離れているため打刻できません（許可範囲："+radius+"m以内）。直行・直帰の場合は外出・出張申請を承認してもらってください。");
  },()=>alert("位置情報を取得できませんでした。ブラウザの位置情報の許可を確認してください。"),{enableHighAccuracy:true,timeout:10000});
 }
 document.addEventListener("click",e=>{const nav=e.target.closest("button[data-page],a[data-page]");if(nav){e.preventDefault();const next=nav.dataset.page;if(pageNames[next]){if(["staff","types","leaveAdmin","settings"].includes(next)&&!isAdmin()){showToast("この画面は管理者のみ利用できます。");return;}page=next;$("#sidebar").classList.remove("open");const ov=$("#sidebarOverlay");if(ov)ov.hidden=true;render();}return;}const tab=e.target.closest("[data-tab]");if(tab){shiftTab=tab.dataset.tab;render();return;}const b=e.target.closest("[data-action]");if(!b)return;const a=b.dataset.action,id=b.dataset.id;
 switch(a){
 case"retry-render":render();break;
 case"month-offset":{const [y,m]=month.split("-").map(Number),d=new Date(y,m-1+Number(b.dataset.offset||0),1);month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;render();break;}
 case"day-offset":selectedDate=dateOffset(selectedDate,Number(b.dataset.offset||0));render();break;case"open-day-calendar":openDayCalendar();break;case"day-today":selectedDate=dateISO(new Date());render();break;
 case"add-shift":openShift();break;case"edit-cell":openShift(b.dataset.staff,b.dataset.date,data.shifts.find(s=>s.staffId===b.dataset.staff&&s.date===b.dataset.date)?.id||"");break;case"edit-shift":openShift("",selectedDate,id);break;
 case"add-staff":if(isAdmin())openStaff();else showToast("職員の追加は管理者のみ可能です。");break;case"edit-staff":if(isAdmin())openStaff(id);else showToast("職員情報の編集は管理者のみ可能です。");break;case"delete-staff":{if(!isAdmin()){showToast("職員の削除は管理者のみ可能です。");break;}const target=data.staff.find(x=>x.id===id);if(!target)break;if(target.email&&target.email.toLowerCase()===String(session.email||"").toLowerCase()){showToast("ログイン中の管理者は削除できません");break;}if(confirm(`${target.name}さんを削除しますか？\n関連する勤務・勤務希望・勤怠記録も削除されます。`)){data.staff=data.staff.filter(x=>x.id!==id);data.users=data.users.filter(x=>String(x.email||"").toLowerCase()!==String(target.email||"").toLowerCase());data.shifts=data.shifts.filter(x=>x.staffId!==id);data.requests=data.requests.filter(x=>x.staffId!==id);data.attendance=data.attendance.filter(x=>x.staffId!==id);save();render();showToast("職員を削除しました");}break;}case"toggle-staff":{if(!isAdmin()){showToast("職員の変更は管理者のみ可能です。");break;}const s=data.staff.find(x=>x.id===id);s.active=!s.active;save();render();showToast("職員の状態を変更しました");break;}
 case"add-type":if(isAdmin())openType();else showToast("勤務形態の管理は管理者のみ可能です。");break;case"edit-type":if(isAdmin())openType(id);else showToast("勤務形態の管理は管理者のみ可能です。");break;case"delete-type":if(!isAdmin()){showToast("勤務形態の管理は管理者のみ可能です。");break;}if(confirm("この勤務形態を削除しますか？")){data.types=data.types.filter(t=>t.id!==id);save();render();}break;
 case"add-request":openRequest();break;case"add-leave-type":if(isAdmin())openLeaveType();else showToast("休暇パターンの管理は管理者のみ可能です。");break;case"edit-leave-type":if(isAdmin())openLeaveType(id);else showToast("休暇パターンの管理は管理者のみ可能です。");break;case"delete-leave-type":{if(!isAdmin()){showToast("休暇パターンの管理は管理者のみ可能です。");break;}const lt=data.leaveTypes.find(x=>x.id===id);if(lt&&confirm(`${lt.name}を削除しますか？既に勤務表へ登録された休暇表示は残ります。`)){data.leaveTypes=data.leaveTypes.filter(x=>x.id!==id);save();render();}break;}case"manual-leave":if(isAdmin())openManualLeave();else showToast("休暇の登録は管理者のみ可能です。");break;case"delete-leave-entry":{if(!isAdmin()){showToast("休暇の削除は管理者のみ可能です。");break;}const entry=data.shifts.find(sh=>sh.id===id&&sh.isLeave);if(entry&&confirm(`${staffName(entry.staffId)}さんの${formatDate(entry.date,true)}の休暇登録を削除しますか？`)){data.shifts=data.shifts.filter(sh=>sh.id!==id);save();render();showToast("休暇登録を削除しました");}break;} case"request-status":{const r=data.requests.find(x=>x.id===id);if(!r||r.status!=="申請中")break;if(!isAdmin()){showToast("管理者のみ承認・却下できます。");break;}const me=currentStaff();if(me&&r.staffId===me.id){showToast("自分の申請は別の管理者が承認・却下します。");break;}const st=b.dataset.status;
  if(st==="承認"&&r.requestType==="leave"){const start=r.startDate||r.date,end=r.endDate||r.date;const conflicts=data.shifts.filter(sh=>sh.staffId===r.staffId&&sh.date>=start&&sh.date<=end&&!sh.isLeave);if(conflicts.length&&!confirm("対象日に勤務が登録されています。承認すると既存の勤務を休暇表示に置き換えます。続けますか？"))break;applyLeaveRequest(r);}
  else if(st==="承認"&&r.requestType==="shift"){const day=r.date||r.startDate;const conflict=data.shifts.find(sh=>sh.staffId===r.staffId&&sh.date===day);if(conflict&&!confirm("この職員には対象日の勤務が登録されています。承認すると既存の勤務を希望勤務に置き換えます。続けますか？"))break;if(r.typeId){const entry={id:conflict?.id||uid("sh"),staffId:r.staffId,date:day,typeId:r.typeId,note:r.note||"",requestId:r.id};if(conflict)Object.assign(conflict,entry);else data.shifts.push(entry);}}
  r.status=st;r.reviewedAt=new Date().toISOString();r.reviewedBy=me?.id||"";save();render();showToast(st==="承認"?(r.requestType==="leave"?"休暇を承認し、勤務表に反映しました":r.requestType==="outing"?"外出・出張を承認しました":"承認しました"):"却下しました");break;}
 case"outing-out":{const r=data.requests.find(x=>x.id===id),today=dateISO(new Date());if(r&&!outingDay(r,today).outAt){setOutingDay(r,today,{outAt:new Date().toTimeString().slice(0,5)});logAudit("外出打刻",staffName(r.staffId));save();render();showToast("外出を打刻しました");}break;}
 case"outing-back":{const r=data.requests.find(x=>x.id===id),today=dateISO(new Date()),dp=r&&outingDay(r,today);if(r&&dp.outAt&&!dp.backAt){setOutingDay(r,today,{backAt:new Date().toTimeString().slice(0,5)});logAudit("帰着打刻",staffName(r.staffId));save();render();showToast("帰着を打刻しました");}break;}
 case"cancel-request":{const r=data.requests.find(x=>x.id===id),me=currentStaff();if(!r||!me||r.staffId!==me.id)break;if(r.status!=="申請中"){showToast("承認後は取り消しできません。管理者に削除を依頼してください。");break;}if(confirm("この申請を取り消しますか？")){data.requests=data.requests.filter(x=>x.id!==id);logAudit("申請を取り消し",requestKind(r));save();render();showToast("申請を取り消しました");}break;}
 case"delete-request":{if(!isAdmin()){showToast("申請の削除は管理者のみ可能です。");break;}const r=data.requests.find(x=>x.id===id);if(!r)break;if(confirm("この申請を削除しますか？"+(r.status==="承認"&&r.requestType==="leave"?"勤務表に反映された休暇も削除されます。":""))){data.requests=data.requests.filter(x=>x.id!==id);data.shifts=data.shifts.filter(sh=>sh.leaveRequestId!==id);logAudit("申請を削除",staffName(r.staffId)+" "+requestKind(r));save();render();showToast("申請を削除しました");}break;}
 case"invite-staff":{if(!isAdmin())break;const st=data.staff.find(s=>s.id===id);if(!st)break;data.invites=Array.isArray(data.invites)?data.invites:[];const active=data.invites.find(i=>i.staffId===id&&!i.usedAt&&!i.revokedAt&&(!i.expiresAt||new Date(i.expiresAt)>new Date()));
  if(active){const choice=prompt(st.name+" さんの招待URLは発行済みです（有効期限："+(active.expiresAt?new Date(active.expiresAt).toLocaleDateString("ja-JP"):"なし")+"）。\n\n1: URLをコピー\n2: 再発行（古いURLを無効化）\n3: 無効化\n\n番号を入力してください","1");if(choice===null)break;if(choice.trim()==="3"){active.revokedAt=new Date().toISOString();logAudit("招待URLを無効化",st.name);save();render();showToast("招待URLを無効化しました");break;}if(choice.trim()==="2"){active.revokedAt=new Date().toISOString();}else if(choice.trim()!=="1")break;else{const url=location.origin+location.pathname.replace(/index\.html$/,"")+"signup.html?invite="+active.token;if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url).then(()=>alert("招待URLをコピーしました。\n\n"+url)).catch(()=>prompt("招待URLをコピーしてください",url));else prompt("招待URLをコピーしてください",url);break;}}
  const inv={token:uid("inv")+Math.random().toString(36).slice(2,10),staffId:id,createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+7*24*60*60*1000).toISOString(),usedAt:"",revokedAt:""};data.invites.push(inv);logAudit("招待URLを発行",st.name);save();render();
  const url=location.origin+location.pathname.replace(/index\.html$/,"")+"signup.html?invite="+inv.token;const done=()=>alert(st.name+" さんの招待URLをコピーしました（有効期限："+new Date(inv.expiresAt).toLocaleDateString("ja-JP")+"まで）。\n\n"+url+"\n\nこのURLからメールアドレスとパスワードで登録してもらってください。");if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url).then(done).catch(()=>prompt("招待URLをコピーしてください",url));else prompt("招待URLをコピーしてください",url);break;}
 case"add-department":openDepartment();break;case"edit-department":openDepartment(id);break;
 case"delete-department":{if(!isAdmin())break;if(confirm("この部署を削除しますか？所属職員は未所属になります。")){data.departments=departments().filter(d=>d.id!==id);data.staff.forEach(s=>{if(s.departmentId===id)s.departmentId="";});if(deptFilter===id)deptFilter="";logAudit("部署を削除");save();render();showToast("部署を削除しました");}break;}
 case"add-leave-grant":openLeaveGrant();break;case"edit-leave-grant":openLeaveGrant(id);break;
 case"delete-leave-grant":{if(!isAdmin())break;if(confirm("この有給付与を削除しますか？")){data.leaveGrants=leaveGrants().filter(g=>g.id!==id);logAudit("有給付与を削除");save();$("#modalBackdrop")?.remove();render();showToast("付与を削除しました");}break;}
 case"add-event":openEvent();break;case"add-event-day":openEvent("",b.dataset.date);break;case"edit-event":openEvent(id);break;
 case"view-event-day":{const evs=sharedEvents().filter(e=>e.date===b.dataset.date);showToast(evs.length?evs.map(e=>(e.time?e.time+" ":"")+e.title).join(" ／ "):formatDate(b.dataset.date,true)+"の予定はありません");break;}
 case"delete-event":{if(!isAdmin()){showToast("予定の削除は管理者のみ可能です。");break;}if(confirm("この予定を削除しますか？")){data.events=sharedEvents().filter(e=>e.id!==id);logAudit("予定を削除");save();$("#modalBackdrop")?.remove();render();showToast("予定を削除しました");}break;}
 case"add-message":openMessage();break;case"close-modal":$("#modalBackdrop")?.remove();break;case"modal-save":saveModal();break;
 case"delete-shift":{const target=data.shifts.find(s=>s.id===id);if(target&&isLockedMonth(target.date)){showToast("この月は締め済みのため削除できません。");break;}if(confirm("この勤務を削除しますか？")){data.shifts=data.shifts.filter(s=>s.id!==id);logAudit("勤務を削除",target?staffName(target.staffId)+" "+target.date:"");save();$("#modalBackdrop").remove();render();showToast("削除しました");}break;}
 case"edit-attendance-record":openAttendanceEdit(b.dataset.staff,b.dataset.date);break;
  case"punch":punchWithGeo(b.dataset.kind);break;
 case"copy-month":{if(!isAdmin()){showToast("前月コピーは管理者のみ可能です。");break;}if(isLockedMonth(month)){showToast("この月は締め済みのためコピーできません。");break;}if(confirm("前月の勤務を現在の月にコピーしますか？（休暇はコピーされません）")){const [yy,mm]=month.split("-").map(Number),prev=new Date(yy,mm-2,1),pfx=`${prev.getFullYear()}-${String(prev.getMonth()+1).padStart(2,"0")}-`,lastDay=new Date(yy,mm,0).getDate();let copied=0;data.shifts.filter(s=>s.date.startsWith(pfx)&&!s.isLeave).forEach(s=>{const day=Number(s.date.slice(-2));if(day>lastDay)return;const d=`${month}-${String(day).padStart(2,"0")}`;if(!data.shifts.some(x=>x.staffId===s.staffId&&x.date===d)){data.shifts.push({...s,id:uid("sh"),date:d});copied++;}});save();render();showToast(copied?`前月分を${copied}件コピーしました`:"コピーできる勤務がありませんでした");}break;}
 case"download-shift-template":{const [yy,mm]=month.split("-").map(Number),days=new Date(yy,mm,0).getDate();const rows=[];data.staff.filter(s=>s.active).forEach(st=>{for(let d=1;d<=days;d++){const date=`${month}-${String(d).padStart(2,"0")}`,sh=data.shifts.find(x=>x.staffId===st.id&&x.date===date);rows.push([st.name,date,sh?shiftLabel(sh):"",sh?.note||""]);}});exportCSV(rows,["職員名","日付","勤務形態","備考"],"shift_template_"+month+".csv");showToast("フォーマットをダウンロードしました。勤務形態の列に入力してCSV一括入力してください");break;}
 case"import-shifts-csv":$("#shiftCsvFile")?.click();break;
 case"export-csv":exportCSV(data.shifts.filter(s=>s.date.startsWith(month)).map(s=>[s.date,staffName(s.staffId),shiftLabel(s)]),["日付","職員","勤務形態"],"shift_"+month+".csv");break;
 case"export-attendance":{let exportRows=data.attendance.filter(a=>a.date.startsWith(month));if(!isAdmin()){const me=currentStaff();exportRows=me?exportRows.filter(a=>a.staffId===me.id):[];}else if(personId){exportRows=exportRows.filter(a=>a.staffId===personId);}exportCSV(exportRows.map(a=>[a.date,staffName(a.staffId),a.clockIn,a.clockOut,a.breakMinutes]),["日付","職員","出勤","退勤","休憩分"],"attendance_"+month+".csv");break;}
 case"toggle-lock":{if(!isAdmin())break;data.org.lockedMonths=Array.isArray(data.org.lockedMonths)?data.org.lockedMonths:[];if(isLockedMonth(month)){data.org.lockedMonths=data.org.lockedMonths.filter(m=>m!==month);logAudit("月の締めを解除",month);showToast(month+"の締めを解除しました");}else{if(!confirm(month+"を締めますか？締めた月の勤務・勤怠は編集できなくなります。"))break;data.org.lockedMonths.push(month);logAudit("月を締めた",month);showToast(month+"を締めました");}save();render();break;}
 case"export-payroll":{if(!isAdmin())break;const mp=currentPayMonth(),period=payPeriod(mp);const rows=data.staff.filter(s=>s.active&&isPartTime(s)).map(st=>{const p=plannedPay(st,mp),a=actualPay(st,mp);return[st.name,st.employment,hourlyWage(st),p.days,Math.round(p.minutes),Math.round(p.amount),Math.round(p.transport),Math.round(p.total),a.days,Math.round(a.minutes),Math.round(a.amount),Math.round(a.transport),Math.round(a.total)];});exportCSV(rows,["職員名","雇用形態","時給","予定日数","予定分","給与（予定）","交通費（予定）","合計（予定）","実績日数","実績分","給与（実績）","交通費（実績）","合計（実績）"],"payroll_"+mp+".csv");break;}
 case"set-company-location":{if(!isAdmin())break;if(!navigator.geolocation){alert("この端末では位置情報が使えません。");break;}showToast("現在地を取得しています…");navigator.geolocation.getCurrentPosition(pos=>{data.org.geo={...(data.org.geo||{}),lat:pos.coords.latitude,lng:pos.coords.longitude};logAudit("会社の位置を設定");save();render();showToast("会社の位置を設定しました");},()=>alert("位置情報を取得できませんでした。ブラウザの位置情報の許可を確認してください。"),{enableHighAccuracy:true,timeout:10000});break;}
 case"export-backup":{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="shift-plus-backup-"+dateISO(new Date())+".json";a.click();URL.revokeObjectURL(url);showToast("バックアップを書き出しました");break;}
 case"import-backup":$("#backupFile")?.click();break;
 case"reset-demo":if(confirm("すべてのデモデータを初期状態に戻しますか？")){ShiftStore.reset();data=ShiftStore.load();render();showToast("初期状態に戻しました");}break;
 }
 });
 document.addEventListener("change",e=>{if(e.target.id==="shiftCsvFile"&&e.target.files?.[0]){e.target.files[0].text().then(importShiftsCSV);e.target.value="";}if(e.target.id==="backupFile"&&e.target.files?.[0]){const file=e.target.files[0];file.text().then(text=>{try{const v=JSON.parse(text);if(!Array.isArray(v.staff)||!Array.isArray(v.shifts)||!Array.isArray(v.users))throw new Error("invalid");if(!confirm("バックアップを読み込むと現在のデータを置き換えます。続けますか？"))return;data=v;logAudit("バックアップを読み込んだ");save();render();showToast("バックアップを読み込みました");}catch(_){showToast("バックアップファイルの形式が正しくありません。");}});}if(e.target.id==="themeSelect"){localStorage.setItem("shiftPlusTheme",e.target.value);document.body.classList.toggle("dark-mode",e.target.value==="dark");showToast(e.target.value==="dark"?"ダークモードに切り替えました":"ライトモードに切り替えました");}if(e.target.id==="monthPicker"){month=e.target.value;render();}if(e.target.id==="personPicker"){personId=e.target.value;render();}});
 document.addEventListener("change",e=>{if(e.target.id==="deptFilter"){deptFilter=e.target.value;render();}if(e.target.id==="requestType"){const v=e.target.value,req={leave:["startDate","endDate"],outing:["destination","oStartDate"],shift:["date"]};Object.keys(req).forEach(t=>{const box=$("#"+t+"RequestFields");if(box)box.hidden=t!==v;req[t].forEach(n=>{const i=$('#modalForm [name="'+n+'"]');if(i)i.required=(t===v);});});}});
 // 職員検索：入力のたびに絞り込み（日本語入力の変換中は確定後に反映）
 const applySearch=el=>{const pos=el.selectionStart;staffQ=el.value;render();const n=$("#staffSearch");if(n){n.focus();try{n.setSelectionRange(pos,pos);}catch(_){}}};
 document.addEventListener("input",e=>{if(e.target.id==="staffSearch"&&!e.isComposing)applySearch(e.target);});
 document.addEventListener("compositionend",e=>{if(e.target.id==="staffSearch")applySearch(e.target);});
 window.setInterval(()=>{const c=$("#liveClock");if(c)c.textContent=new Date().toTimeString().slice(0,8);},1000);
 document.addEventListener("submit",e=>{if(e.target.id==="settingsForm"){e.preventDefault();const v=Object.fromEntries(new FormData(e.target).entries());data.org={...data.org,...v,geo:{...(data.org.geo||{}),enabled:!!v.geoEnabled,radius:Number(v.geoRadius||200)},hourlyWage:Number(v.hourlyWage||0),lateNightPremiumRate:Number(v.lateNightPremiumRate??25),transportPerDay:Number(v.transportPerDay||0),overtimePremiumRate:Number(v.overtimePremiumRate??25),annualIncomeLimit:Number(v.annualIncomeLimit||1030000),minStaffPerDay:Number(v.minStaffPerDay||0)};logAudit("会社設定を変更");save();render();showToast("事業所設定を保存しました");}});
 const setSidebar=open=>{$("#sidebar").classList.toggle("open",open);const ov=$("#sidebarOverlay");if(ov)ov.hidden=!open;};
 $("#menuToggle").addEventListener("click",e=>{e.stopPropagation();setSidebar(!$("#sidebar").classList.contains("open"));});
 $("#sidebarOverlay")?.addEventListener("click",()=>setSidebar(false));
 const closeSidebarOutside=e=>{if($("#sidebar").classList.contains("open")&&!e.target.closest("#sidebar")&&!e.target.closest("#menuToggle")){e.preventDefault();e.stopPropagation();setSidebar(false);}};
 document.addEventListener("pointerdown",closeSidebarOutside,true);
 document.addEventListener("click",closeSidebarOutside,true);
 const doLogout=()=>{if(confirm("ログアウトしますか？")){ShiftStore.clearSession();location.href="login.html";}};
 [$("#logoutBtn"),$("#logoutTopBtn")].filter(Boolean).forEach(el=>el.addEventListener("click",doLogout));
 render();
 // 「現在勤務中」の人数を定期更新し、別タブから戻った際にも最新データを再読込
 window.setInterval(()=>{if(page==="dashboard"){data=ShiftStore.load();render();}},30000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&page==="dashboard"){data=ShiftStore.load();render();}});
})();
