document.body.insertAdjacentHTML('beforeend','<div id="m" onclick="if(event.target===this)hide()"><div id="mb"></div></div><button id="up" onclick="scrollTo({top:0})" aria-label="Top"></button>');
$('#up').innerHTML=ic('up',20);addEventListener('scroll',()=>$('#up').classList.toggle('on',scrollY>600));document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
const L={g:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},s:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let B=[],cfg={pay:''},cat='',au='',CS=[],AU=[],W=L.g('w',[]),R=L.g('rv',[]);const $$=s=>[...document.querySelectorAll(s)];
const hue=s=>Math.abs([...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))|0,7))%360,pr=b=>b.price?'৳'+b.price:'FREE';
const cico=c=>{c=c.toLowerCase();for(const[k,v]of[['tech|code|program|web|comput|প্রযুক্তি','code'],['business|money|financ|market|ব্যবসা','briefcase'],['self|mind|psych|motiv','bulb'],['design|art|শিল্প','feather'],['scien|physic|math|বিজ্ঞান','flask'],['histor|ইতিহাস','landmark'],['kid|child|শিশু','smile']])if(new RegExp(k).test(c))return v;return'book'};
const cover=b=>b.cover?`<img src="${b.cover}" loading="lazy" alt="">`:`<div class="w-full h-full flex flex-col items-center justify-between p-5 text-center text-[#f3e6bd]" style="background:linear-gradient(135deg,hsl(${hue(b.title)} 45% 28%),hsl(${(hue(b.title)+30)%360} 50% 14%));box-shadow:inset 5px 0 8px #0006"><small class="tracking-[.2em] text-[9px]">DOCVAULT</small><b class="text-lg leading-tight">${esc(b.title)}</b><small>${esc(b.author)}</small></div>`;
const card=(b,i=0,w='')=>`<div class="rv ${w}" style="transition-delay:${(i%6)*70}ms"><div class="card tilt" onclick="detail('${b._id}')"><div class="cv">${cover(b)}${b.price?'':'<span class="fr">FREE</span>'}<button class="hrt ${W.includes(b._id)?'on':''}" aria-label="Save" onclick="wish(event,'${b._id}')">${ic('heart',16)}</button></div><div class="p-3"><p class="font-bold text-[15px] line-clamp-2 text-[var(--ink)]">${esc(b.title)}</p><p class="text-sm text-slate-500">${esc(b.author)}</p><p class="font-bold mt-1 text-[var(--g)]">${pr(b)}</p></div></div></div>`;
const show=h=>{$('#mb').innerHTML=h;$('#m').classList.add('on')},hide=()=>$('#m').classList.remove('on'),sl=(id,d)=>$('#'+id).scrollBy({left:d*320,behavior:'smooth'});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.1}),obs=()=>$$('.rv:not(.in)').forEach(e=>io.observe(e));
const nav=()=>renderNav();
function render(){const q=$('#q').value.trim().toLowerCase(),so=$('#so').value;let l=B.filter(b=>(!cat||b.category===cat)&&(!au||b.author===au)&&(!q||(b.title+b.author).toLowerCase().includes(q)));
 if(so==='pa')l.sort((a,b)=>a.price-b.price);if(so==='pd')l.sort((a,b)=>b.price-a.price);if(so==='az')l.sort((a,b)=>a.title.localeCompare(b.title));
 $('#gr').innerHTML=l.map((b,i)=>card(b,i)).join('')||'<p class="col-span-full text-center py-16 text-slate-500">কোনো বই পাওয়া যায়নি</p>';$('#cnt').textContent=l.length+' টি বই'+(au?' • '+au:'')+(cat?' • '+cat:'');obs()}
function hero(){$('#hav').innerHTML=`<span class="avp !ml-0">${B.length} Books</span>`;
 const f=B[0];if(f){const c=$('#fc');c.style.display='block';c.onclick=()=>detail(f._id);c.innerHTML=`<div class="fcv">${cover(f)}</div><p class="font-bold mt-2 line-clamp-1 text-white">${esc(f.title)}</p><p class="text-sm opacity-90">${pr(f)}</p>`}}
function strip(){const l=B.slice(0,12),el=$('#st');if(!l.length){el.innerHTML='<p class="text-slate-500 px-4 py-6">বই যোগ হলে এখানে দেখা যাবে।</p>';return}
 const h=l.map(b=>`<div class="si" onclick="detail('${b._id}')"><div class="sb3"><div>${cover(b)}</div></div><div><p class="font-bold leading-snug line-clamp-2">${esc(b.title)}</p><p class="text-sm text-slate-500">${esc(b.author)}</p><span class="pbtn">${b.price?'Buy Now':'Read Free'}</span></div></div>`).join('');
 const n=Math.max(2,Math.ceil(2.2*el.clientWidth/(l.length*332)));el.innerHTML=h.repeat(n);const per=el.scrollWidth/n,rm=matchMedia('(prefers-reduced-motion:reduce)').matches;let pz=0,pos=0;
 const tick=()=>{if(pz)pos=el.scrollLeft;else if(!rm){pos+=.7;if(pos>=per)pos-=per;el.scrollLeft=pos}
  const c=el.getBoundingClientRect(),mid=c.left+c.width*.3;[...el.children].forEach(x=>{const r=x.getBoundingClientRect(),d=Math.abs(r.left+r.width/2-mid);x.style.transform=`scale(${1+.22*Math.max(0,1-d/260)})`});requestAnimationFrame(tick)};
 el.onmouseenter=()=>pz=1;el.onmouseleave=()=>pz=0;el.ontouchstart=()=>pz=1;el.ontouchend=()=>setTimeout(()=>pz=0,1500);tick()}
function chips(){CS=['',...new Set(B.map(b=>b.category).filter(Boolean))];
 const one=CS.map((c,i)=>{const n=c?B.filter(b=>b.category===c).length:B.length;
  return `<button class="chip ${c===cat?'on':''}" onclick="setCat(${i})">${ic(c?cico(c):'grid',20)}<span>${esc(c)||'সব বই'}</span><small>${n}</small></button>`}).join('');
 $('#chips').innerHTML=one}
function authors(){const m={};B.forEach(b=>{if(b.author)m[b.author]=(m[b.author]||0)+1});AU=Object.keys(m).sort((x,y)=>m[y]-m[x]||x.localeCompare(y));
 $('#asec').classList.toggle('hidden',!AU.length);
 $('#auth').innerHTML=AU.slice(0,14).map(a=>`<button class="authpill" onclick="location.href='/books.html?author='+encodeURIComponent('${a.replace(/'/g,"\\'")}')">${avatar(a,34)}<span>${esc(a)}</span><small>${m[a]} বই</small></button>`).join('')}
const setCat=i=>{location.href='/books.html?cat='+encodeURIComponent(CS[i])},setAu=i=>{location.href='/books.html?author='+encodeURIComponent(AU[i])};
function lists(){$('#nw').innerHTML=B.slice(0,10).map((b,i)=>card(b,i,'w-40 md:w-44')).join('');const r=R.map(id=>B.find(b=>b._id===id)).filter(Boolean);$('#rsec').classList.toggle('hidden',!r.length);$('#rc').innerHTML=r.map((b,i)=>card(b,i,'w-36')).join('');obs()}
function count(el,n){let t0;const f=t=>{t0??=t;const p=Math.min((t-t0)/1200,1);el.textContent=Math.round(n*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
function wish(e,id){e.stopPropagation();W=W.includes(id)?W.filter(x=>x!==id):[...W,id];L.s('w',W);$('#wc').textContent=W.length;toast(W.includes(id)?'Wishlist-এ যোগ হয়েছে':'Wishlist থেকে সরানো হয়েছে');if(window.onWish)onWish()}
function detail(id){location.href='/book.html?id='+id}
function readBook(id){location.href='/read.html?id='+id} // লগইন না থাকলে প্রিভিউ, থাকলে পুরো বই
function buy(id){if(!tok())return authBox();const b=B.find(x=>x._id===id);
 show(`<h3 class="text-xl">${esc(b.title)}</h3><p class="text-[var(--g)] font-bold text-xl mb-3">৳${b.price}</p><p class="bg-[#f4efe2] rounded-lg p-3 mb-3 leading-7">${esc(cfg.pay)}<br>উপরের নাম্বারে Send Money করে Transaction ID দিন।</p><select id="mt" class="fi"><option>bKash</option><option>Nagad</option></select><input id="trx" placeholder="Transaction ID" class="fi"><button class="btn w-full justify-center" onclick="order('${id}',$('#mt').value,$('#trx').value)">Submit Order</button>`)}
async function order(id,m,t){try{await api('/orders',{method:'POST',body:{bookId:id,method:m,trxId:t}});hide();confetti();toast('অর্ডার হয়েছে! Approve হলে Library-তে পাবেন');setTimeout(()=>location.href='/library.html',1600)}catch(e){toast(e.message,1)}}
function authBox(){location.href='/login.html?next='+encodeURIComponent(location.pathname+location.search)}
function confetti(){for(let i=0;i<60;i++){const c=document.createElement('i');c.className='cf';c.style.cssText=`left:${Math.random()*100}vw;background:hsl(${Math.random()*360} 80% 58%);--x:${Math.random()*200-100}px;animation-delay:${Math.random()*.4}s`;document.body.append(c);setTimeout(()=>c.remove(),3000)}}

let AP={};
const avatar=(n,s=64)=>AP[n]?`<img src="${AP[n]}" class="rounded-full object-cover mx-auto" style="width:${s}px;height:${s}px" alt="">`:`<div class="rounded-full flex items-center justify-center text-[#f3e6bd] font-bold mx-auto" style="width:${s}px;height:${s}px;font-size:${Math.round(s/2.8)}px;background:linear-gradient(135deg,hsl(${hue(n)} 40% 30%),hsl(${(hue(n)+30)%360} 45% 16%))">${esc(String(n).trim().slice(0,1).toUpperCase())}</div>`;
async function loadAll(){try{[B,cfg]=await Promise.all([api('/books'),api('/config')])}catch(e){toast(e.message,1)}try{(await api('/authors')).forEach(a=>{if(a.photo)AP[a.name]=a.photo})}catch{}}
if(matchMedia('(pointer:fine)').matches){document.addEventListener('mousemove',e=>{const c=e.target.closest('.tilt');if(c){const r=c.getBoundingClientRect();c.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*10+'deg');c.style.setProperty('--rx',-((e.clientY-r.top)/r.height-.5)*10+'deg')}});
 document.addEventListener('mouseout',e=>{const c=e.target.closest('.tilt');if(c&&!c.contains(e.relatedTarget)){c.style.setProperty('--rx','0deg');c.style.setProperty('--ry','0deg')}})}
