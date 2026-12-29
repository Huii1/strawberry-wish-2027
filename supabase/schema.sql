-- =========================================================================
-- 草莓星愿 · 2027高考冲刺小屋 — Supabase 免费版一键建表脚本
-- 使用方式：打开 Supabase 控制台 -> SQL Editor -> 粘贴本脚本并点击 Run
-- =========================================================================

-- 1. 房间全局快照表（轻量高可靠同步：专注状态、配置、草莓币、宝箱、商城、核销与打卡）
create table if not exists public.strawberry_rooms (
  room_id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. 实时飘屏弹幕与快捷互动事件流表（毫秒级 Realtime 推送）
create table if not exists public.strawberry_events (
  id uuid primary key default gen_random_uuid(),
  room_id text not null,
  sender_role text not null check (sender_role in ('girl', 'boy')),
  event_type text not null, -- 'danmaku' | 'pat' | 'stamp' | 'focus_ping'
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 开启 Realtime 实时订阅
alter publication supabase_realtime add table public.strawberry_rooms;
alter publication supabase_realtime add table public.strawberry_events;

-- 放行双人匿名读写策略（由前端双人甜蜜口令保护，专为零成本情侣个人空间设计）
alter table public.strawberry_rooms enable row level security;
alter table public.strawberry_events enable row level security;

drop policy if exists "allow_all_rooms" on public.strawberry_rooms;
create policy "allow_all_rooms" on public.strawberry_rooms
  for all using (true) with check (true);

drop policy if exists "allow_all_events" on public.strawberry_events;
create policy "allow_all_events" on public.strawberry_events
  for all using (true) with check (true);

-- 3. 创建打卡拍立得照片存储桶（免费 1GB，单张压缩 <200KB 可存 5000+ 张）
insert into storage.buckets (id, name, public)
values ('checkin-photos', 'checkin-photos', true)
on conflict (id) do nothing;

drop policy if exists "public_read_checkin_photos" on storage.objects;
create policy "public_read_checkin_photos" on storage.objects
  for select using (bucket_id = 'checkin-photos');

drop policy if exists "public_insert_checkin_photos" on storage.objects;
create policy "public_insert_checkin_photos" on storage.objects
  for insert with check (bucket_id = 'checkin-photos');
