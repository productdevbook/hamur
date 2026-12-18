create table cms_media (
  tenant_id text not null,
  id text not null,
  "key" text not null,
  name text not null,
  folder text not null default '',
  type text not null,
  bytes bigint not null default 0,
  reserved_bytes bigint not null default 0,
  width integer,
  height integer,
  alt text,
  focal_x double precision,
  focal_y double precision,
  version bigint not null default 1,
  status text not null default 'uploading' check (status in ('uploading', 'ready')),
  trashed_at timestamptz,
  created_at timestamptz not null,
  primary key (tenant_id, id)
);

create unique index cms_media_name on cms_media (tenant_id, folder, name);

create table cms_media_usage (
  tenant_id text not null,
  media_id text not null,
  collection text not null,
  entry_id text not null,
  primary key (tenant_id, media_id, collection, entry_id)
);

create index cms_media_usage_entry on cms_media_usage (tenant_id, collection, entry_id);

create table cms_menus (
  tenant_id text not null,
  id text not null,
  name text not null,
  items jsonb not null,
  version bigint not null default 1,
  updated_at timestamptz not null,
  primary key (tenant_id, id)
);
