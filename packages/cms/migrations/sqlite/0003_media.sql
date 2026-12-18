create table cms_media (
  tenant_id text not null,
  id text not null,
  "key" text not null,
  name text not null,
  folder text not null default '',
  type text not null,
  bytes integer not null default 0,
  reserved_bytes integer not null default 0,
  width integer,
  height integer,
  alt text,
  focal_x real,
  focal_y real,
  version integer not null default 1,
  status text not null default 'uploading' check (status in ('uploading', 'ready')),
  trashed_at text,
  created_at text not null,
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
  items text not null,
  version integer not null default 1,
  updated_at text not null,
  primary key (tenant_id, id)
);
