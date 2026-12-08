require('dotenv').config();
const express=require('express'),mongoose=require('mongoose'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),multer=require('multer'),path=require('path');
const app=express();app.use(express.json());app.use(express.static(path.join(__dirname,'public')));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:15*1024*1024}});
const S=mongoose.Schema,O=S.Types.ObjectId,M=(n,s)=>mongoose.model(n,new S(s,{timestamps:true}));
const User=M('User',{name:String,email:{type:String,unique:true,lowercase:true},password:String,role:{type:String,default:'user'}});
const File=M('File',{data:Buffer,type:String,kind:String});
const Book=M('Book',{title:String,author:String,description:String,category:String,price:Number,cover:String,pdf:O});
const Order=M('Order',{user:{type:O,ref:'User'},book:{type:O,ref:'Book'},amount:Number,method:String,trxId:String,status:{type:String,default:'pending'}});
const Author=M('Author',{name:{type:String,unique:true},photo:String});
const saveImg=async f=>f?'/api/files/'+(await File.create({data:f.buffer,type:f.mimetype,kind:'cover'}))._id:'';
const delImg=async u=>{if(u&&u.startsWith('/api/files/'))await File.deleteOne({_id:u.split('/').pop()})};
const up3=upload.fields([{name:'cover',maxCount:1},{name:'pdf',maxCount:1},{name:'authorPhoto',maxCount:1}]);
async function authorPhoto(name,f){if(!f||!name)return;const a=await Author.findOne({name}),u=await saveImg(f);if(a){await delImg(a.photo);a.photo=u;await a.save()}else await Author.create({name,photo:u})}
const sign=u=>jwt.sign({id:u._id,role:u.role,name:u.name},process.env.JWT_SECRET,{expiresIn:'7d'});
const auth=(q,r,n)=>{try{q.user=jwt.verify((q.headers.authorization||'').replace('Bearer ',''),process.env.JWT_SECRET);n()}catch{r.status(401).json({error:'আগে লগইন করো'})}};
const admin=(q,r,n)=>q.user.role==='admin'?n():r.status(403).json({error:'Admin only'});
const wrap=f=>(q,r)=>f(q,r).catch(e=>r.status(500).json({error:e.message}));

app.get('/api/config',(q,r)=>r.json({pay:process.env.PAY_INFO||''}));
app.post('/api/register',wrap(async(q,r)=>{const{name,email,password}=q.body;
 if(!name||!email||!password||password.length<6)return r.status(400).json({error:'নাম, ইমেইল ও ৬+ অক্ষরের পাসওয়ার্ড দাও'});
 if(await User.findOne({email}))return r.status(400).json({error:'এই ইমেইল আগে থেকেই আছে'});
 const u=await User.create({name,email,password:await bcrypt.hash(password,10)});r.json({token:sign(u)})}));
app.post('/api/login',wrap(async(q,r)=>{const u=await User.findOne({email:(q.body.email||'').toLowerCase()});
 if(!u||!await bcrypt.compare(q.body.password||'',u.password))return r.status(400).json({error:'ইমেইল বা পাসওয়ার্ড ভুল'});r.json({token:sign(u)})}));

app.get('/api/books',wrap(async(q,r)=>{const f={};
 if(q.query.category)f.category=q.query.category;
 if(q.query.q)f.title={$regex:q.query.q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$options:'i'};
 r.json(await Book.find(f).select('-pdf').sort('-createdAt'))}));
app.get('/api/files/:id',wrap(async(q,r)=>{const f=await File.findOne({_id:q.params.id,kind:'cover'});
 if(!f)return r.sendStatus(404);r.set('Content-Type',f.type).set('Cache-Control','public,max-age=86400').send(f.data)}));

app.post('/api/orders',auth,wrap(async(q,r)=>{const b=await Book.findById(q.body.bookId);
 if(!b)return r.status(404).json({error:'বই পাওয়া যায়নি'});
 if(!q.body.trxId)return r.status(400).json({error:'TrxID দাও'});
 if(await Order.findOne({user:q.user.id,book:b._id,status:{$ne:'rejected'}}))return r.status(400).json({error:'এই বইয়ের অর্ডার আগেই আছে'});
 await Order.create({user:q.user.id,book:b._id,amount:b.price,method:q.body.method,trxId:q.body.trxId,status:b.price===0?'approved':'pending'});r.json({ok:true})}));
app.get('/api/my-orders',auth,wrap(async(q,r)=>r.json(await Order.find({user:q.user.id}).populate('book','title cover').sort('-createdAt'))));
app.get('/api/download/:bookId',auth,wrap(async(q,r)=>{
 const b=await Book.findById(q.params.bookId);if(!b)return r.sendStatus(404);
 if(b.price===0&&q.user.role!=='admin')return r.status(403).json({error:'ফ্রি বই শুধু অনলাইনে পড়া যাবে'});
 if(q.user.role!=='admin'&&!await Order.findOne({user:q.user.id,book:b._id,status:'approved'}))return r.status(403).json({error:'কেনা হয়নি'});
 const f=await File.findById(b.pdf);if(!f)return r.sendStatus(404);
 r.set('Content-Type','application/pdf').send(f.data)}));
app.get('/api/read/:bookId',auth,wrap(async(q,r)=>{
 const b=await Book.findById(q.params.bookId);if(!b)return r.sendStatus(404);
 if(b.price!==0&&q.user.role!=='admin'&&!await Order.findOne({user:q.user.id,book:b._id,status:'approved'}))return r.status(403).json({error:'কেনা হয়নি'});
 const f=await File.findById(b.pdf);if(!f)return r.sendStatus(404);
 r.set({'Content-Type':'application/pdf','Content-Disposition':'inline','Cache-Control':'no-store'}).send(f.data)}));

app.get('/api/admin/stats',auth,admin,wrap(async(q,r)=>{const ok=await Order.find({status:'approved'});
 r.json({books:await Book.countDocuments(),users:await User.countDocuments(),pending:await Order.countDocuments({status:'pending'}),orders:ok.length,revenue:ok.reduce((s,o)=>s+o.amount,0)})}));
app.get('/api/admin/orders',auth,admin,wrap(async(q,r)=>r.json(await Order.find().populate('user','name email').populate('book','title').sort('-createdAt'))));
app.patch('/api/admin/orders/:id',auth,admin,wrap(async(q,r)=>{await Order.findByIdAndUpdate(q.params.id,{status:q.body.status});r.json({ok:true})}));
app.post('/api/admin/books',auth,admin,up3,wrap(async(q,r)=>{
 const p=q.files.pdf?.[0];if(!p||!q.body.title)return r.status(400).json({error:'Title ও PDF লাগবে'});
 const pf=await File.create({data:p.buffer,type:'application/pdf',kind:'pdf'}),cover=await saveImg(q.files.cover?.[0]);
 await Book.create({...q.body,price:+q.body.price||0,pdf:pf._id,cover});await authorPhoto(q.body.author,q.files.authorPhoto?.[0]);r.json({ok:true})}));
app.patch('/api/admin/books/:id',auth,admin,up3,wrap(async(q,r)=>{const b=await Book.findById(q.params.id);if(!b)return r.sendStatus(404);
 for(const k of['title','author','description','category'])if(q.body[k]!==undefined)b[k]=q.body[k];if(q.body.price!==undefined)b.price=+q.body.price||0;
 const c=q.files.cover?.[0],p=q.files.pdf?.[0];if(c){await delImg(b.cover);b.cover=await saveImg(c)}
 if(p){await File.deleteOne({_id:b.pdf});b.pdf=(await File.create({data:p.buffer,type:'application/pdf',kind:'pdf'}))._id}
 await b.save();await authorPhoto(b.author,q.files.authorPhoto?.[0]);r.json({ok:true})}));
app.delete('/api/admin/books/:id',auth,admin,wrap(async(q,r)=>{const b=await Book.findByIdAndDelete(q.params.id);
 if(b){await File.deleteOne({_id:b.pdf});if(b.cover)await File.deleteOne({_id:b.cover.split('/').pop()})}r.json({ok:true})}));

app.get('/api/authors',wrap(async(q,r)=>r.json(await Author.find().select('name photo'))));
app.post('/api/admin/authors',auth,admin,upload.single('photo'),wrap(async(q,r)=>{if(!q.body.name||!q.file)return r.status(400).json({error:'নাম ও ছবি লাগবে'});await authorPhoto(q.body.name,q.file);r.json({ok:true})}));
app.delete('/api/admin/authors/:id',auth,admin,wrap(async(q,r)=>{const a=await Author.findByIdAndDelete(q.params.id);if(a)await delImg(a.photo);r.json({ok:true})}));
app.get('/api/admin/users',auth,admin,wrap(async(q,r)=>r.json(await User.find().select('name email role createdAt').sort('-createdAt'))));
app.post('/api/admin/users/:id/password',auth,admin,wrap(async(q,r)=>{const p=q.body.password||'';if(p.length<6)return r.status(400).json({error:'কমপক্ষে ৬ অক্ষর দিন'});await User.findByIdAndUpdate(q.params.id,{password:await bcrypt.hash(p,10)});r.json({ok:true})}));
mongoose.connect(process.env.MONGO_URI).then(async()=>{
 const e=process.env.ADMIN_EMAIL;if(e&&!await User.findOne({email:e}))await User.create({name:'Admin',email:e,password:await bcrypt.hash(process.env.ADMIN_PASSWORD,10),role:'admin'});
 app.listen(process.env.PORT||3000,()=>console.log('Running'))}).catch(e=>{console.error(e);process.exit(1)});
