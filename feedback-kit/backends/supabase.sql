-- feedback-kit：Supabase 建表與權限。到 Supabase → SQL Editor 整段貼上執行（可以重跑）。
--
-- 誰能做什麼（跟 Firebase 版同一套）：
--   使用者（anon）        只能新增回饋，產品要先存在；讀不回任何一列。
--   擁有者                第一個在檢視頁建產品的人（feedback_owner 只有一列），之後只有他能建新產品。
--   產品擁有者            改那個產品的管理員名單。
--   產品管理員（admins）  讀回饋、改處理狀態與備註。
--
-- 檢視頁用 email 登入連結：Authentication → URL Configuration 要把檢視頁的網址加進 Redirect URLs。
-- 部署完就去檢視頁建第一個產品，把擁有者位置佔下來。

create table if not exists feedback_owner (
  id int primary key default 1 check (id = 1),
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists feedback_projects (
  project_id text primary key check (project_id ~ '^[A-Za-z0-9_-]{1,60}$'),
  owner_email text not null,
  admins text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists feedback_items (
  id uuid primary key default gen_random_uuid(),
  project_id text not null references feedback_projects(project_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  status text not null default 'new' check (status in ('new', 'doing', 'done', 'wontfix')),
  note text,
  kind text not null check (kind in ('bug', 'idea', 'other')),
  body text not null check (char_length(body) between 1 and 4000),
  reporter text check (char_length(reporter) <= 40),
  page text check (char_length(page) <= 300),
  url text check (char_length(url) <= 300),
  target jsonb,
  env jsonb,
  trail jsonb check (trail is null or jsonb_array_length(trail) <= 30),
  network jsonb check (network is null or jsonb_array_length(network) <= 50),
  errors jsonb check (errors is null or jsonb_array_length(errors) <= 20),
  app jsonb,
  sent_at bigint,
  opened_at bigint,
  has_shot boolean not null default false,
  shot text check (shot is null or char_length(shot) <= 1000000)
);
create index if not exists feedback_items_project_created on feedback_items (project_id, created_at desc);

-- 判斷用的函式。security definer：anon 看不到 feedback_projects，但新增回饋時要能問「這個產品存在嗎」。
create or replace function feedback_jwt_email() returns text
  language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;
create or replace function feedback_project_exists(pid text) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from feedback_projects where project_id = pid) $$;
create or replace function feedback_is_admin(pid text) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from feedback_projects where project_id = pid and feedback_jwt_email() = any (admins)) $$;
create or replace function feedback_is_owner() returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from feedback_owner where email = feedback_jwt_email()) $$;

-- 檢視頁建產品前問「擁有者是誰」：只回 none／you／other，不回 email。
create or replace function feedback_owner_status() returns text
  language sql stable security definer set search_path = public
  as $$ select case
    when not exists (select 1 from feedback_owner) then 'none'
    when exists (select 1 from feedback_owner where email = feedback_jwt_email()) then 'you'
    else 'other' end $$;
revoke execute on function feedback_owner_status() from public, anon;
grant execute on function feedback_owner_status() to authenticated;

create or replace function feedback_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists feedback_items_touch on feedback_items;
create trigger feedback_items_touch before update on feedback_items for each row execute function feedback_touch();

alter table feedback_owner enable row level security;
alter table feedback_projects enable row level security;
alter table feedback_items enable row level security;

drop policy if exists "read owner" on feedback_owner;
-- 只有擁有者本人讀得到自己那一列：任何人都能用 email 連結登入，不能讓所有登入者都看到擁有者的 email
create policy "read owner" on feedback_owner for select to authenticated using (email = feedback_jwt_email());
drop policy if exists "claim owner" on feedback_owner;
create policy "claim owner" on feedback_owner for insert to authenticated
  with check (id = 1 and email = feedback_jwt_email());

drop policy if exists "admins read project" on feedback_projects;
create policy "admins read project" on feedback_projects for select to authenticated
  using (feedback_is_admin(project_id));
drop policy if exists "owner creates project" on feedback_projects;
create policy "owner creates project" on feedback_projects for insert to authenticated
  with check (feedback_is_owner() and owner_email = feedback_jwt_email() and admins = array[feedback_jwt_email()]);
drop policy if exists "project owner edits admins" on feedback_projects;
create policy "project owner edits admins" on feedback_projects for update to authenticated
  using (owner_email = feedback_jwt_email())
  with check (owner_email = feedback_jwt_email() and cardinality(admins) between 1 and 50);

drop policy if exists "anyone sends feedback" on feedback_items;
create policy "anyone sends feedback" on feedback_items for insert to anon, authenticated
  with check (status = 'new' and note is null and feedback_project_exists(project_id));
drop policy if exists "admins read feedback" on feedback_items;
create policy "admins read feedback" on feedback_items for select to authenticated
  using (feedback_is_admin(project_id));
drop policy if exists "admins update feedback" on feedback_items;
create policy "admins update feedback" on feedback_items for update to authenticated
  using (feedback_is_admin(project_id)) with check (feedback_is_admin(project_id));

-- 欄位權限：管理員只改得動處理狀態與備註；產品擁有者只改得動管理員名單
revoke update on feedback_items from anon, authenticated;
grant update (status, note) on feedback_items to authenticated;
revoke update on feedback_projects from anon, authenticated;
grant update (admins) on feedback_projects to authenticated;
revoke all on feedback_owner from anon;
