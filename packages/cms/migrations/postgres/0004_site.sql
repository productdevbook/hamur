create table cms_redirects (
  tenant_id text not null,
  from_path text not null,
  to_path text not null,
  status integer not null default 301 check (status in (301, 302, 307, 308)),
  source text not null default 'manual' check (source in ('slug', 'manual')),
  created_at timestamptz not null,
  primary key (tenant_id, from_path)
);

create table cms_audit (
  tenant_id text not null,
  id text not null,
  at timestamptz not null,
  user_id text,
  action text not null,
  collection text,
  entry_id text,
  version bigint,
  detail jsonb,
  primary key (tenant_id, id)
);

create index cms_audit_at on cms_audit (tenant_id, at);

create table cms_usage (
  tenant_id text not null,
  metric text not null,
  value bigint not null default 0,
  primary key (tenant_id, metric)
);

create table cms_submissions (
  tenant_id text not null,
  id text not null,
  form text not null,
  data jsonb not null,
  created_at timestamptz not null,
  status text not null default 'new' check (status in ('new', 'spam', 'done')),
  primary key (tenant_id, id)
);

create index cms_submissions_form on cms_submissions (tenant_id, form, created_at);

create table cms_comments (
  tenant_id text not null,
  id text not null,
  collection text not null,
  entry_id text not null,
  parent_id text,
  author_name text not null,
  user_id text,
  body jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'spam')),
  created_at timestamptz not null,
  primary key (tenant_id, id)
);

create index cms_comments_entry on cms_comments (tenant_id, collection, entry_id, status);
