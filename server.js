require('dotenv').config();
const express=require('express'),{Pool}=require('pg'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),multer=require('multer'),{PDFDocument}=require('pdf-lib'),path=require('path'),crypto=require('crypto');
const app=express();
app.disable('x-powered-by'); // সার্ভারের তথ্য হেডারে দেখানো বন্ধ
app.set('trust proxy',1); // Render-এর প্রক্সির পেছনে আসল IP পেতে
app.use(express.json());app.use(express.static(path.join(__dirname,'public')));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:15*1024*1024}});
const db=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.PGSSL==='off'?false:{rejectUnauthorized:false},max:5});
const Q=(t,p)=>db.query(t,p).then(r=>r.rows),Q1=(t,p)=>Q(t,p).then(r=>r[0]),nid=()=>crypto.randomBytes(12).toString('hex');
const sign=u=>jwt.sign({id:u.id,role:u.role,name:u.name},process.env.JWT_SECRET,{expiresIn:'7d'});
const auth=(q,r,n)=>{try{q.user=jwt.verify((q.headers.authorization||'').replace('Bearer ',''),process.env.JWT_SECRET);n()}catch{r.status(401).json({error:'আগে লগইন করো'})}};
const admin=(q,r,n)=>q.user.role==='admin'?n():r.status(403).json({error:'Admin only'});
const wrap=f=>(q,r)=>f(q,r).catch(e=>{console.error(e);r.status(500).json({error:e.message})});
const up3=upload.fields([{name:'cover',maxCount:1},{name:'pdf',maxCount:1},{name:'authorPhoto',maxCount:1}]);
// নাম/ক্যাটাগরির আগেপিছের ও মাঝের বাড়তি স্পেস সরিয়ে একরকম করা
const clean=v=>String(v||'').trim().replace(/\s+/g,' ');
// পরিচিত ভুল বানান ঠিক করা, যাতে একই ক্যাটাগরি দুই ভাগ না হয়
const CAT_FIX={'ব্যাক্তিত্ব':'ব্যক্তিত্ব','সাধারন':'সাধারণ'};
const cleanCat=v=>CAT_FIX[clean(v)]||clean(v);
// আপলোড করা ফাইল আসলেই ছবি/PDF কিনা যাচাই
const isImg=f=>f&&/^image\/(png|jpe?g|webp|gif)$/.test(f.mimetype);
const isPdf=f=>f&&f.mimetype==='application/pdf';
const saveImg=async f=>{if(!f)return'';const id=nid();await Q("insert into files(id,data,type,kind) values($1,$2,$3,'cover')",[id,f.buffer,f.mimetype]);return'/api/files/'+id};
const delFile=id=>id?Q('delete from files where id=$1',[id]):0,delImg=u=>u&&u.startsWith('/api/files/')?delFile(u.split('/').pop()):0;
async function authorPhoto(name,f){if(!f||!name)return;const a=await Q1('select id,photo from authors where name=$1',[name]),u=await saveImg(f);
 if(a){await delImg(a.photo);await Q('update authors set photo=$1 where id=$2',[u,a.id])}else await Q('insert into authors(id,name,photo) values($1,$2,$3)',[nid(),name,u])}
const BC='id as "_id",title,author,description,category,price,cover,created_at as "createdAt"';
const canGet=async(q,b)=>q.user.role==='admin'||!!await Q1("select 1 from orders where user_id=$1 and book_id=$2 and status='approved'",[q.user.id,b.id]);

// একই IP+ইমেইল থেকে ১৫ মিনিটে ১০ বারের বেশি ভুল চেষ্টা হলে কিছুক্ষণ বন্ধ
const tries=new Map();
const guard=(q,r,n)=>{const k=q.ip+'|'+String(q.body.email||'').trim().toLowerCase(),t=tries.get(k);
 if(t&&t.until>Date.now())return r.status(429).json({error:'অনেকবার ভুল চেষ্টা হয়েছে, ১৫ মিনিট পর আবার চেষ্টা করুন'});
 q.tryKey=k;n()};
const fail=q=>{const t=tries.get(q.tryKey)||{n:0,until:0};t.n++;if(t.n>=10){t.until=Date.now()+15*60*1000;t.n=0}tries.set(q.tryKey,t)};
const okTry=q=>tries.delete(q.tryKey);

app.get('/api/config',(q,r)=>r.json({pay:process.env.PAY_INFO||''}));
app.post('/api/register',guard,wrap(async(q,r)=>{const name=(q.body.name||'').trim(),email=(q.body.email||'').trim().toLowerCase(),pw=q.body.password||'';
 if(!name||!email||pw.length<6)return r.status(400).json({error:'নাম, ইমেইল ও ৬+ অক্ষরের পাসওয়ার্ড দাও'});
 if(await Q1('select 1 from users where email=$1',[email])){fail(q);return r.status(400).json({error:'এই ইমেইল আগে থেকেই আছে'})}
 const u={id:nid(),name,role:'user'};await Q('insert into users(id,name,email,password) values($1,$2,$3,$4)',[u.id,name,email,await bcrypt.hash(pw,10)]);r.json({token:sign(u)})}));
app.post('/api/login',guard,wrap(async(q,r)=>{const u=await Q1('select * from users where email=$1',[(q.body.email||'').trim().toLowerCase()]);
 if(!u||!await bcrypt.compare(q.body.password||'',u.password)){fail(q);return r.status(400).json({error:'ইমেইল বা পাসওয়ার্ড ভুল'})}okTry(q);r.json({token:sign(u)})}));

app.get('/api/books',wrap(async(q,r)=>{const w=[],p=[];if(q.query.category){p.push(q.query.category);w.push(`category=$${p.length}`)}
 if(q.query.q){p.push('%'+q.query.q.replace(/[%_\\]/g,'\\$&')+'%');w.push(`title ilike $${p.length}`)}
 r.json(await Q(`select ${BC} from books ${w.length?'where '+w.join(' and '):''} order by created_at desc`,p))}));
app.get('/api/files/:id',wrap(async(q,r)=>{const f=await Q1("select data,type from files where id=$1 and kind='cover'",[q.params.id]);
 if(!f)return r.sendStatus(404);r.set('Content-Type',f.type).set('Cache-Control','public,max-age=86400').send(f.data)}));
app.get('/api/authors',wrap(async(q,r)=>r.json(await Q('select id as "_id",name,photo from authors'))));

app.post('/api/orders',auth,wrap(async(q,r)=>{const b=await Q1('select id,price from books where id=$1',[q.body.bookId]);
 if(!b)return r.status(404).json({error:'বই পাওয়া যায়নি'});if(!q.body.trxId)return r.status(400).json({error:'TrxID দাও'});
 if(await Q1("select 1 from orders where user_id=$1 and book_id=$2 and status<>'rejected'",[q.user.id,b.id]))return r.status(400).json({error:'এই বইয়ের অর্ডার আগেই আছে'});
 await Q('insert into orders(id,user_id,book_id,amount,method,trx_id,status) values($1,$2,$3,$4,$5,$6,$7)',[nid(),q.user.id,b.id,b.price,q.body.method,q.body.trxId,b.price===0?'approved':'pending']);r.json({ok:true})}));
app.get('/api/my-orders',auth,wrap(async(q,r)=>r.json(await Q(`select o.id as "_id",o.amount,o.method,o.status,o.created_at as "createdAt",case when b.id is null then null else json_build_object('_id',b.id,'title',b.title,'cover',b.cover) end as book from orders o left join books b on b.id=o.book_id where o.user_id=$1 order by o.created_at desc`,[q.user.id]))));
// ফ্রি প্রিভিউ: লগইন ছাড়া শুধু বইয়ের প্রথম ১০ পেজ পড়া যাবে
// পুরো PDF অতিথির কাছে যায় না, তাই রিলোড করেও ১০ পেজের বেশি পাওয়া যায় না
// মোট পেজসংখ্যা হেডারে যায়, যাতে রিডারে পুরো বইয়ের পেজসংখ্যা দেখানো যায়
app.get('/api/preview/:bookId',wrap(async(q,r)=>{const b=await Q1('select id,pdf,preview from books where id=$1',[q.params.bookId]);
 if(!b)return r.sendStatus(404);
 const src=await Q1('select data from files where id=$1',[b.pdf]);if(!src)return r.sendStatus(404);
 const doc=await PDFDocument.load(src.data),total=doc.getPageCount(),n=Math.min(10,total);
 const head={'Content-Type':'application/pdf','Content-Disposition':'inline','Cache-Control':'no-store','X-Total-Pages':String(total)};
 // আগের তৈরি প্রিভিউ ঠিক ১০ পেজের হলেই সেটা ব্যবহার করা হবে, নাহলে নতুন করে বানানো হবে
 if(b.preview){const f=await Q1('select data from files where id=$1',[b.preview]);
  if(f&&(await PDFDocument.load(f.data)).getPageCount()===n)return r.set(head).send(f.data)}
 const out=await PDFDocument.create();(await out.copyPages(doc,[...Array(n).keys()])).forEach(pg=>out.addPage(pg));
 const buf=Buffer.from(await out.save()),pid=nid();
 await Q("insert into files(id,data,type,kind) values($1,$2,'application/pdf','preview')",[pid,buf]);
 await Q('update books set preview=$1 where id=$2',[pid,b.id]);await delFile(b.preview);
 r.set(head).send(buf)}));

app.get('/api/download/:bookId',auth,wrap(async(q,r)=>{const b=await Q1('select id,price,pdf from books where id=$1',[q.params.bookId]);if(!b)return r.sendStatus(404);
 if(b.price===0&&q.user.role!=='admin')return r.status(403).json({error:'ফ্রি বই শুধু অনলাইনে পড়া যাবে'});
 if(!await canGet(q,b))return r.status(403).json({error:'কেনা হয়নি'});const f=await Q1('select data from files where id=$1',[b.pdf]);if(!f)return r.sendStatus(404);r.set('Content-Type','application/pdf').send(f.data)}));
app.get('/api/read/:bookId',auth,wrap(async(q,r)=>{const b=await Q1('select id,price,pdf from books where id=$1',[q.params.bookId]);if(!b)return r.sendStatus(404);
 if(b.price!==0&&!await canGet(q,b))return r.status(403).json({error:'কেনা হয়নি'});const f=await Q1('select data from files where id=$1',[b.pdf]);if(!f)return r.sendStatus(404);
 r.set({'Content-Type':'application/pdf','Content-Disposition':'inline','Cache-Control':'no-store'}).send(f.data)}));

app.get('/api/admin/stats',auth,admin,wrap(async(q,r)=>r.json(await Q1(`select (select count(*)::int from books) books,(select count(*)::int from users) users,(select count(*)::int from orders where status='pending') pending,(select count(*)::int from orders where status='approved') orders,(select coalesce(sum(amount),0)::int from orders where status='approved') revenue,(select coalesce(sum(octet_length(data)),0)::bigint from files) storage`))));
app.get('/api/admin/orders',auth,admin,wrap(async(q,r)=>r.json(await Q(`select o.id as "_id",o.amount,o.method,o.trx_id as "trxId",o.status,o.created_at as "createdAt",case when u.id is null then null else json_build_object('name',u.name,'email',u.email) end as "user",case when b.id is null then null else json_build_object('title',b.title) end as book from orders o left join users u on u.id=o.user_id left join books b on b.id=o.book_id order by o.created_at desc`))));
app.patch('/api/admin/orders/:id',auth,admin,wrap(async(q,r)=>{if(!['pending','approved','rejected'].includes(q.body.status))return r.status(400).json({error:'Invalid status'});await Q('update orders set status=$1 where id=$2',[q.body.status,q.params.id]);r.json({ok:true})}));
app.post('/api/admin/books',auth,admin,up3,wrap(async(q,r)=>{const p=q.files?.pdf?.[0];
 if(!clean(q.body.title)||!p)return r.status(400).json({error:'Title ও PDF লাগবে'});
 if(!isPdf(p))return r.status(400).json({error:'PDF ফাইলই দিতে হবে'});
 if(q.files.cover?.[0]&&!isImg(q.files.cover[0]))return r.status(400).json({error:'Cover ছবির ফাইল হতে হবে'});
 if(q.files.authorPhoto?.[0]&&!isImg(q.files.authorPhoto[0]))return r.status(400).json({error:'লেখকের ছবি ছবির ফাইল হতে হবে'});
 const pid=nid();await Q("insert into files(id,data,type,kind) values($1,$2,'application/pdf','pdf')",[pid,p.buffer]);const cover=await saveImg(q.files.cover?.[0]);
 await Q('insert into books(id,title,author,description,category,price,cover,pdf) values($1,$2,$3,$4,$5,$6,$7,$8)',[nid(),clean(q.body.title),clean(q.body.author),clean(q.body.description),cleanCat(q.body.category),Math.max(0,+q.body.price||0),cover,pid]);
 await authorPhoto(clean(q.body.author),q.files.authorPhoto?.[0]);r.json({ok:true})}));
app.patch('/api/admin/books/:id',auth,admin,up3,wrap(async(q,r)=>{const b=await Q1('select * from books where id=$1',[q.params.id]);if(!b)return r.sendStatus(404);const x=q.body||{},f=q.files||{};
 if(f.pdf?.[0]&&!isPdf(f.pdf[0]))return r.status(400).json({error:'PDF ফাইলই দিতে হবে'});
 if(f.cover?.[0]&&!isImg(f.cover[0]))return r.status(400).json({error:'Cover ছবির ফাইল হতে হবে'});
 if(f.authorPhoto?.[0]&&!isImg(f.authorPhoto[0]))return r.status(400).json({error:'লেখকের ছবি ছবির ফাইল হতে হবে'});
 let cover=b.cover,pdf=b.pdf;if(f.cover?.[0]){await delImg(b.cover);cover=await saveImg(f.cover[0])}
 if(f.pdf?.[0]){await delFile(b.pdf);await delFile(b.preview);pdf=nid();await Q("insert into files(id,data,type,kind) values($1,$2,'application/pdf','pdf')",[pdf,f.pdf[0].buffer])}
 await Q('update books set title=$1,author=$2,description=$3,category=$4,price=$5,cover=$6,pdf=$7,preview=$8 where id=$9',[x.title!==undefined?clean(x.title):b.title,x.author!==undefined?clean(x.author):b.author,x.description!==undefined?clean(x.description):b.description,x.category!==undefined?cleanCat(x.category):b.category,x.price!==undefined?Math.max(0,+x.price||0):b.price,cover,pdf,f.pdf?.[0]?null:b.preview,b.id]);
 await authorPhoto(x.author!==undefined?clean(x.author):b.author,f.authorPhoto?.[0]);r.json({ok:true})}));
app.delete('/api/admin/books/:id',auth,admin,wrap(async(q,r)=>{const b=await Q1('delete from books where id=$1 returning cover,pdf,preview',[q.params.id]);if(b){await delFile(b.pdf);await delFile(b.preview);await delImg(b.cover)}r.json({ok:true})}));
app.post('/api/admin/authors',auth,admin,upload.single('photo'),wrap(async(q,r)=>{if(!clean(q.body.name)||!q.file)return r.status(400).json({error:'নাম ও ছবি লাগবে'});if(!isImg(q.file))return r.status(400).json({error:'ছবির ফাইল হতে হবে'});await authorPhoto(clean(q.body.name),q.file);r.json({ok:true})}));
app.delete('/api/admin/authors/:id',auth,admin,wrap(async(q,r)=>{const a=await Q1('delete from authors where id=$1 returning photo',[q.params.id]);if(a)await delImg(a.photo);r.json({ok:true})}));
app.get('/api/admin/users',auth,admin,wrap(async(q,r)=>r.json(await Q('select id as "_id",name,email,role,created_at as "createdAt" from users order by created_at desc'))));
app.post('/api/admin/users/:id/password',auth,admin,wrap(async(q,r)=>{const p=q.body.password||'';if(p.length<6)return r.status(400).json({error:'কমপক্ষে ৬ অক্ষর দিন'});await Q('update users set password=$1 where id=$2',[await bcrypt.hash(p,10),q.params.id]);r.json({ok:true})}));

(async()=>{await db.query(require('./schema'));
 // পুরোনো বইয়ের নাম/লেখক/ক্যাটাগরির বাড়তি স্পেস ও ভুল বানান একবারে ঠিক করা
 await Q('alter table books add column if not exists preview text');
 await Q("update books set title=btrim(title),author=btrim(author),category=btrim(category)");
 await Q("update books set category='ব্যক্তিত্ব' where category='ব্যাক্তিত্ব'");
 await Q("update books set category='সাধারণ' where category='সাধারন'");
 // বইয়ে থাকা সব লেখকের রেকর্ড তৈরি করা, যাতে অ্যাডমিন থেকে সবার ছবি যোগ করা যায়
 await Q("insert into authors(id,name) select md5(random()::text||clock_timestamp()::text),author from (select distinct author from books where author<>'') a on conflict(name) do nothing");const e=(process.env.ADMIN_EMAIL||'').toLowerCase();
 if(e&&!await Q1('select 1 from users where email=$1',[e]))await Q("insert into users(id,name,email,password,role) values($1,'Admin',$2,$3,'admin')",[nid(),e,await bcrypt.hash(process.env.ADMIN_PASSWORD,10)]);
 app.listen(process.env.PORT||3000,()=>console.log('Running'))})().catch(e=>{console.error(e);process.exit(1)});
