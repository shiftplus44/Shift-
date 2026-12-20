window.$=(s,root=document)=>root.querySelector(s);window.$$=(s,root=document)=>Array.from(root.querySelectorAll(s));
window.escapeHTML=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
window.uid=prefix=>prefix+"_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
window.dateISO=d=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`};
window.showToast=msg=>{const el=$("#toast");if(!el)return;el.textContent=msg;el.classList.add("show");clearTimeout(window._toastTimer);window._toastTimer=setTimeout(()=>el.classList.remove("show"),2300)};
window.formatDate=(s,weekday=false)=>{if(!s)return "";const d=new Date(s+"T00:00:00");return `${d.getMonth()+1}/${d.getDate()}${weekday?"（"+["日","月","火","水","木","金","土"][d.getDay()]+"）":""}`};

window.logoHTML=()=>`<img class="logo-img" src="assets/logo.png" alt="Shift+" width="720" height="174" decoding="async">`;
document.addEventListener("DOMContentLoaded",()=>$$("[data-logo]").forEach(el=>{el.innerHTML=logoHTML();}));
