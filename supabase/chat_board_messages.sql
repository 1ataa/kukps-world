-- Persistent Chat Board for kukps-world (keeps latest 100 messages)
-- Run this file in Supabase Dashboard -> SQL Editor

create table if not exists public.chat_board_messages (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(trim(author_name)) between 1 and 40),
  message text not null check (char_length(trim(message)) between 1 and 200),
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists chat_board_messages_created_at_idx
  on public.chat_board_messages (created_at desc);

-- Auto-prune rows older than the latest 100 messages after every insert
create or replace function public.prune_chat_board_messages()
returns trigger
language plpgsql
security definer
as $$
begin
  delete from public.chat_board_messages
  where id in (
    select id
    from public.chat_board_messages
    order by created_at desc, id desc
    offset 100
  );
  return null;
end;
$$;

drop trigger if exists trg_prune_chat_board_messages on public.chat_board_messages;
create trigger trg_prune_chat_board_messages
  after insert on public.chat_board_messages
  for each statement
  execute function public.prune_chat_board_messages();

-- Row Level Security (public read/post with basic length validation)
alter table public.chat_board_messages enable row level security;

drop policy if exists "chat_board_select_public" on public.chat_board_messages;
create policy "chat_board_select_public"
  on public.chat_board_messages
  for select
  to anon, authenticated
  using (true);

drop policy if exists "chat_board_insert_public" on public.chat_board_messages;
create policy "chat_board_insert_public"
  on public.chat_board_messages
  for insert
  to anon, authenticated
  with check (
    char_length(trim(author_name)) between 1 and 40
    and char_length(trim(message)) between 1 and 200
  );

-- Enable Realtime postgres_changes (ignore error if already added)
do $$
begin
  alter publication supabase_realtime add table public.chat_board_messages;
exception
  when duplicate_object then null;
end $$;
