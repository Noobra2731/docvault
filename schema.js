module.exports=`
create table if not exists users(id text primary key,name text,email text unique,password text,role text default 'user',created_at timestamptz default now());
create table if not exists files(id text primary key,data bytea,type text,kind text);
create table if not exists books(id text primary key,title text,author text default '',description text default '',category text default '',price integer default 0,cover text default '',pdf text,preview text,created_at timestamptz default now());
create table if not exists orders(id text primary key,user_id text,book_id text,amount integer,method text,trx_id text,status text default 'pending',created_at timestamptz default now());
create table if not exists authors(id text primary key,name text unique,photo text);
create index if not exists orders_user on orders(user_id);create index if not exists orders_book on orders(book_id);
`;
