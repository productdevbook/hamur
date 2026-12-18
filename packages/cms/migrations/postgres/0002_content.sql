create table cms_collections (
  tenant_id text not null,
  name text not null,
  "schema" jsonb not null,
  type text not null check (type in ('page', 'data')),
  singleton smallint not null default 0,
  version bigint not null default 1,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  primary key (tenant_id, name)
);

create table cms_entries (
  tenant_id text not null,
  id text not null,
  collection text not null,
  locale text not null default '',
  path text,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  data jsonb not null,
  body jsonb,
  author text,
  version bigint not null default 1,
  write_id text,
  published_at timestamptz,
  unpublish_at timestamptz,
  announced_version bigint not null default 0,
  hidden smallint not null default 0,
  trashed_at timestamptz,
  translation_of text,
  review text check (review in ('requested', 'changes')),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  primary key (tenant_id, collection, id)
);

create unique index cms_entries_path on cms_entries (tenant_id, collection, locale, path);

create index cms_entries_status on cms_entries (tenant_id, collection, status, published_at);

create table cms_revisions (
  tenant_id text not null,
  collection text not null,
  entry_id text not null,
  version bigint not null,
  entry jsonb not null,
  author text,
  created_at timestamptz not null,
  primary key (tenant_id, collection, entry_id, version)
);

create table cms_deletes (
  tenant_id text not null,
  collection text not null,
  entry_id text not null,
  version bigint not null,
  announced_version bigint not null default 0,
  primary key (tenant_id, collection, entry_id, version)
);
