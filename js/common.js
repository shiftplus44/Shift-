window.$=(s,root=document)=>root.querySelector(s);window.$$=(s,root=document)=>Array.from(root.querySelectorAll(s));
window.escapeHTML=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
window.uid=prefix=>prefix+"_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
window.dateISO=d=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`};
window.showToast=msg=>{const el=$("#toast");if(!el)return;el.textContent=msg;el.classList.add("show");clearTimeout(window._toastTimer);window._toastTimer=setTimeout(()=>el.classList.remove("show"),2300)};
window.formatDate=(s,weekday=false)=>{if(!s)return "";const d=new Date(s+"T00:00:00");return `${d.getMonth()+1}/${d.getDate()}${weekday?"（"+["日","月","火","水","木","金","土"][d.getDay()]+"）":""}`};

window.logoHTML=()=>`<span class="logo"><svg class="logo-mark" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#3978e8"/><rect x="12" y="5.5" width="3" height="7" rx="1.5" fill="#fff"/><rect x="21" y="5.5" width="3" height="7" rx="1.5" fill="#fff"/><rect x="7.5" y="9" width="21" height="20" rx="4.5" fill="#fff"/><path d="M7.5 13.5A4.5 4.5 0 0 1 12 9h12a4.5 4.5 0 0 1 4.5 4.5V17h-21z" fill="#bcd3ff"/><path d="M13 24l3.4 3.4L23 20.6" stroke="#3978e8" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="30" r="8" fill="#ffab2e" stroke="#3978e8" stroke-width="2"/><path d="M30 26v8M26 30h8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg><span class="logo-word">Shift<b>+</b></span></span>`;
document.addEventListener("DOMContentLoaded",()=>$$("[data-logo]").forEach(el=>{el.innerHTML=logoHTML();}));
