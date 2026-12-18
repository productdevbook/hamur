create table cms_collections (
  tenant_id text not null,
  name text not null,
  "schema" text not null,
  type text not null check (type in ('page', 'data')),
  singleton integer not null default 0,
  version integer not null default 1,
  created_at text not null,
  updated_at text not null,
  primary key (tenant_id, name)
);

create table cms_entries (
  tenant_id text not null,
  id text not null,
  collection text not null,
  locale text not null default '',
  path text,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  data text not null,
  body text,
  author text,
  version integer not null default 1,
  write_id text,
  published_at text,
  unpublish_at text,
  announced_version integer not null default 0,
  hidden integer not null default 0,
  trashed_at text,
  translation_of text,
  review text check (review in ('requested', 'changes')),
  created_at text not null,
  updated_at text not null,
  primary key (tenant_id, collection, id)
);

create unique index cms_entries_path on cms_entries (tenant_id, collection, locale, path);

create index cms_entries_status on cms_entries (tenant_id, collection, status, published_at);

create table cms_revisions (
  tenant_id text not null,
  collection text not null,
  entry_id text not null,
  version integer not null,
  entry text not null,
  author text,
  created_at text not null,
  primary key (tenant_id, collection, entry_id, version)
);

create table cms_deletes (
  tenant_id text not null,
  collection text not null,
  entry_id text not null,
  version integer not null,
  announced_version integer not null default 0,
  primary key (tenant_id, collection, entry_id, version)
);
