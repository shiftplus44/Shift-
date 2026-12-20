document.addEventListener("DOMContentLoaded",()=>{
 const $ = (selector) => document.querySelector(selector);
 const login=$("#loginForm"), signup=$("#signupForm");
 const showLoading=()=>{const el=document.createElement("div");el.className="auth-loading";el.innerHTML=`<div class="auth-loading-inner">${window.logoHTML?logoHTML():"<b>Shift+</b>"}<div class="auth-loading-bar"><i></i></div><p>読み込んでいます…</p></div>`;document.body.appendChild(el);requestAnimationFrame(()=>el.classList.add("show"));};
 const goHome=()=>{showLoading();setTimeout(()=>{location.href="index.html";},900);};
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
   goHome();
 });
 const inviteToken=new URLSearchParams(location.search).get("invite");
 const inviteValid=i=>{if(!i||i.usedAt||i.revokedAt)return false;const exp=i.expiresAt?new Date(i.expiresAt):(i.createdAt?new Date(new Date(i.createdAt).getTime()+7*24*60*60*1000):null);return !!exp&&exp>new Date();};
 if(signup&&inviteToken){
   const data=ShiftStore.load(),inv=(data.invites||[]).find(i=>i.token===inviteToken&&inviteValid(i)),st=inv&&(data.staff||[]).find(s=>s.id===inv.staffId);
   const orgInput=$("#org");if(orgInput){orgInput.required=false;orgInput.closest("label").style.display="none";}
   if(st){$("#name").value=st.name;if(st.email)$("#email").value=st.email;const h=document.querySelector("h1,h2");if(h)h.textContent=st.name+" さんの登録";$("#authMessage").textContent="招待URLからの登録です。メールアドレスとパスワードを設定してください。";}
   else $("#authMessage").textContent="この招待URLは無効か、期限切れか、すでに使用されています。管理者に再発行を依頼してください。";
 }
 if(signup)signup.addEventListener("submit",e=>{
   e.preventDefault();
   const data=ShiftStore.load(),email=$("#email").value.trim();
   if(data.users.some(u=>u.email.toLowerCase()===email.toLowerCase())){
     $("#authMessage").textContent="このメールアドレスはすでに登録されています。";
     return;
   }
   if(inviteToken){
     const inv=(data.invites||[]).find(i=>i.token===inviteToken&&inviteValid(i)),st=inv&&(data.staff||[]).find(s=>s.id===inv.staffId);
     if(!st){$("#authMessage").textContent="この招待URLは無効か、期限切れか、すでに使用されています。";return;}
     const role=["admin","administrator","管理者"].includes(String(st.role||"").trim().toLowerCase())?"admin":"staff";
     const user={name:st.name,email,password:$("#password").value,role,staffId:st.id};
     data.users.push(user);st.email=email;inv.usedAt=new Date().toISOString();
     ShiftStore.save(data);
     ShiftStore.setSession({email,name:st.name,role});
     goHome();return;
   }
   const user={name:$("#name").value.trim(),email,password:$("#password").value,role:"admin"};
   data.users.push(user);
   data.currentUser={name:user.name,email,role:"admin"};
   data.org.name=$("#org").value.trim();
   data.staff.push({id:"s_"+Date.now().toString(36),name:user.name,role:"管理者",employment:"常勤",email,active:true});
   ShiftStore.save(data);
   ShiftStore.setSession({email,name:user.name,role:"admin"});
   goHome();
 });
});
