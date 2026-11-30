-- Member Community Circles & Per-Lesson Q&A Discussions
-- Idempotent / safe to re-run in Supabase SQL Editor.

create table if not exists public.lesson_discussions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid,
  lesson_id uuid,
  parent_id uuid references public.lesson_discussions(id) on delete cascade,
  author_email text not null,
  author_name text not null default '',
  author_badge text not null default '',
  is_admin boolean not null default false,
  body text not null,
  is_resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_lesson_discussions_lesson
  on public.lesson_discussions (lesson_id, created_at asc);
create index if not exists idx_lesson_discussions_class
  on public.lesson_discussions (class_id, created_at desc);
create index if not exists idx_lesson_discussions_parent
  on public.lesson_discussions (parent_id);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  circle text not null default 'connect-circle',
  category text not null default 'diskusi',
  title text not null,
  body text not null,
  author_email text not null,
  author_name text not null default '',
  author_badge text not null default 'Connect Circle',
  is_admin boolean not null default false,
  is_pinned boolean not null default false,
  likes_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_community_posts_circle
  on public.community_posts (circle, is_pinned desc, created_at desc);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_email text not null,
  author_name text not null default '',
  author_badge text not null default 'Connect Circle',
  is_admin boolean not null default false,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_community_comments_post
  on public.community_comments (post_id, created_at asc);

alter table public.lesson_discussions enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;

-- Service role (Next.js server API) handles auth & circle gating cleanly;
-- deny direct anonymous access by default.
