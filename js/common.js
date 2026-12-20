window.$=(s,root=document)=>root.querySelector(s);window.$$=(s,root=document)=>Array.from(root.querySelectorAll(s));
window.escapeHTML=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
window.uid=prefix=>prefix+"_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
window.dateISO=d=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`};
window.showToast=msg=>{const el=$("#toast");if(!el)return;el.textContent=msg;el.classList.add("show");clearTimeout(window._toastTimer);window._toastTimer=setTimeout(()=>el.classList.remove("show"),2300)};
window.formatDate=(s,weekday=false)=>{if(!s)return "";const d=new Date(s+"T00:00:00");return `${d.getMonth()+1}/${d.getDate()}${weekday?"（"+["日","月","火","水","木","金","土"][d.getDay()]+"）":""}`};

window.logoHTML=()=>`<span class="logo"><svg class="logo-mark" viewBox="0 0 48 48" role="img" aria-label="Shift+"><defs><linearGradient id="shiftPlusGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5568d8"/><stop offset="1" stop-color="#3546a8"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="12" fill="url(#shiftPlusGrad)"/><path d="M24 13v22M13 24h22" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg><span class="logo-word">Shift<b>+</b></span></span>`;
document.addEventListener("DOMContentLoaded",()=>$$("[data-logo]").forEach(el=>{el.innerHTML=logoHTML();}));
