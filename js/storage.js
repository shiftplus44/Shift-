(function(){
 const KEY="shiftPlusDemoData", SESSION="shiftPlusDemoSession";
 const today=new Date(), y=today.getFullYear(), m=today.getMonth()+1, pad=n=>String(n).padStart(2,"0");
 const seed={
  org:{name:"サンプル事業所",address:"千葉県",phone:"",closingDay:"末日",hourlyWage:1200,lateNightPremiumRate:25,transportPerDay:500,overtimePremiumRate:25,annualIncomeLimit:1030000,minStaffPerDay:2,lockedMonths:[]},
  currentUser:{name:"管理者",email:"admin@example.com",role:"admin"},
  users:[
   {name:"管理者",email:"admin@example.com",password:"demo123",role:"admin"},
   {name:"佐藤 花子",email:"sato@example.com",password:"demo123",role:"staff"},
   {name:"鈴木 一郎",email:"suzuki@example.com",password:"demo123",role:"staff"},
   {name:"田中 美咲",email:"tanaka@example.com",password:"demo123",role:"staff"},
   {name:"高橋 健",email:"takahashi@example.com",password:"demo123",role:"admin"}
  ],
  staff:[
   {id:"s1",name:"山田 太郎",role:"管理者",employment:"常勤",email:"yamada@example.com",active:true},
   {id:"s2",name:"佐藤 花子",role:"職員",employment:"アルバイト",hourlyWage:1200,paidLeaveDays:10,email:"sato@example.com",active:true},
   {id:"s3",name:"鈴木 一郎",role:"職員",employment:"パート",hourlyWage:1250,transportPerDay:600,paidLeaveDays:10,email:"suzuki@example.com",active:true},
   {id:"s4",name:"田中 美咲",role:"職員",employment:"パート",hourlyWage:1150,email:"tanaka@example.com",active:true},
   {id:"s5",name:"高橋 健",role:"管理者",employment:"常勤",email:"takahashi@example.com",active:true}
  ],
  types:[
   {id:"t1",name:"早番",start:"07:00",end:"16:00",break:60,color:"#4c87e8",counted:true},
   {id:"t2",name:"日勤",start:"09:00",end:"18:00",break:60,color:"#28a879",counted:true},
   {id:"t3",name:"遅番",start:"12:00",end:"21:00",break:60,color:"#e6a044",counted:true},
   {id:"t4",name:"夜勤",start:"16:00",end:"09:00",break:120,color:"#9273d8",counted:true},
   {id:"t5",name:"公休",start:"",end:"",break:0,color:"#a0a7b2",counted:false},
   {id:"t6",name:"有休",start:"",end:"",break:0,color:"#e6a044",counted:false}
  ],
  shifts:[],requests:[],attendance:[],auditLog:[],events:[],leaveGrants:[],departments:[],messages:[{id:"m1",title:"Shift+デモ環境へようこそ",body:"勤務管理アプリのサンプルデータです。各画面から登録・編集をお試しください。",date:today.toISOString().slice(0,10)}]
 };
 for(let d=1;d<=Math.min(28,new Date(y,m,0).getDate());d++){
  seed.shifts.push({id:"sh"+d+"a",staffId:"s1",date:`${y}-${pad(m)}-${pad(d)}`,typeId:d%7===0?"t5":d%5===0?"t1":"t2"});
  if(d%3!==0)seed.shifts.push({id:"sh"+d+"b",staffId:"s2",date:`${y}-${pad(m)}-${pad(d)}`,typeId:d%6===0?"t5":"t3"});
  if(d%2===0)seed.shifts.push({id:"sh"+d+"c",staffId:"s3",date:`${y}-${pad(m)}-${pad(d)}`,typeId:"t2"});
 }
 function load(){try{const raw=localStorage.getItem(KEY),v=raw?JSON.parse(raw):structuredClone(seed);if(!localStorage.getItem("shiftPlusRoleAccountsV2")){v.users=Array.isArray(v.users)?v.users:[];seed.users.filter(u=>u.role==="staff").forEach(u=>{if(!v.users.some(x=>String(x.email||"").toLowerCase()===u.email.toLowerCase()))v.users.push({...u});});localStorage.setItem(KEY,JSON.stringify(v));localStorage.setItem("shiftPlusRoleAccountsV2","1");}if(!localStorage.getItem("shiftPlusV12Admin2")){const em="takahashi@example.com";v.users=Array.isArray(v.users)?v.users:[];v.staff=Array.isArray(v.staff)?v.staff:[];if(v.staff.some(x=>x.id==="s1"&&x.email==="yamada@example.com")){if(!v.users.some(x=>String(x.email||"").toLowerCase()===em))v.users.push({name:"高橋 健",email:em,password:"demo123",role:"admin"});if(!v.staff.some(x=>String(x.email||"").toLowerCase()===em))v.staff.push({id:"s5",name:"高橋 健",role:"管理者",employment:"常勤",email:em,active:true});localStorage.setItem(KEY,JSON.stringify(v));}localStorage.setItem("shiftPlusV12Admin2","1");}return v}catch(e){return JSON.parse(JSON.stringify(seed))}}
 function save(data){localStorage.setItem(KEY,JSON.stringify(data))}
 window.ShiftStore={KEY,SESSION,seed,load,save,reset(){save(JSON.parse(JSON.stringify(seed)));},getSession(){try{return JSON.parse(localStorage.getItem(SESSION)||"null")}catch(e){return null}},setSession(v){localStorage.setItem(SESSION,JSON.stringify(v))},clearSession(){localStorage.removeItem(SESSION)}};
 if(!localStorage.getItem(KEY))save(JSON.parse(JSON.stringify(seed)));
})();
