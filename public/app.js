const $=s=>document.querySelector(s),tok=()=>localStorage.getItem('t');
const me=()=>{try{return JSON.parse(atob(tok().split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))}catch{return null}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(u,o={}){const h={...(o.headers||{})};if(tok())h.Authorization='Bearer '+tok();
 if(o.body&&!(o.body instanceof FormData)){h['Content-Type']='application/json';o.body=JSON.stringify(o.body)}
 const r=await fetch('/api'+u,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Error');return d}
function toast(m,bad){const t=document.createElement('div');t.className='fixed bottom-5 right-5 z-[60] px-4 py-2 rounded-lg text-black '+(bad?'bg-red-400':'bg-emerald-400');t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),3000)}
async function download(id,title){const r=await fetch('/api/download/'+id,{headers:{Authorization:'Bearer '+tok()}});
 if(!r.ok)return toast('Download করা যাচ্ছে না',1);const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download=title+'.pdf';a.click()}
