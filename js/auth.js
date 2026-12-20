document.addEventListener("DOMContentLoaded",()=>{
 const $ = (selector) => document.querySelector(selector);
 const login=$("#loginForm"), signup=$("#signupForm");
 if(login)login.addEventListener("submit",e=>{
   e.preventDefault();
   const data=ShiftStore.load(),email=$("#email").value.trim(),pass=$("#password").value;
   const u=data.users.find(x=>x.email.toLowerCase()===email.toLowerCase()&&x.password===pass);
   if(!u){
     $("#authMessage").textContent="メールアドレスまたはパスワードが正しくありません。デモ初期ログイン：admin@example.com / demo123";
     return;
   }
   const linkedStaff=(data.staff||[]).find(s=>String(s.email||"").trim().toLowerCase()===email.toLowerCase()||String(s.name||"").trim()===String(u.name||"").trim());
   const linkedIsAdmin=linkedStaff?["admin","administrator","管理者"].includes(String(linkedStaff.role||"").trim().toLowerCase()):["admin","administrator","管理者"].includes(String(u.role||"").trim().toLowerCase());
   const adminRole=linkedIsAdmin;
   u.role=adminRole?"admin":"staff";
   ShiftStore.save(data);
   ShiftStore.setSession({email:u.email,name:linkedStaff?.name||u.name,role:adminRole?"admin":"staff"});
   location.href="index.html";
 });
 if(signup)signup.addEventListener("submit",e=>{
   e.preventDefault();
   const data=ShiftStore.load(),email=$("#email").value.trim();
   if(data.users.some(u=>u.email.toLowerCase()===email.toLowerCase())){
     $("#authMessage").textContent="このメールアドレスはすでに登録されています。";
     return;
   }
   const user={name:$("#name").value.trim(),email,password:$("#password").value,role:"admin"};
   data.users.push(user);
   data.currentUser={name:user.name,email,role:"admin"};
   data.org.name=$("#org").value.trim();
   data.staff.push({id:"s_"+Date.now().toString(36),name:user.name,role:"管理者",employment:"常勤",email,active:true});
   ShiftStore.save(data);
   ShiftStore.setSession({email,name:user.name,role:"admin"});
   location.href="index.html";
 });
});
