create table cms_media (
  tenant_id varchar(64) not null,
  id varchar(191) not null,
  `key` varchar(320) not null,
  name varchar(255) not null,
  folder varchar(255) not null default '',
  type varchar(127) not null,
  bytes bigint not null default 0,
  reserved_bytes bigint not null default 0,
  width int,
  height int,
  alt text,
  focal_x double,
  focal_y double,
  version bigint not null default 1,
  status varchar(32) not null default 'uploading' check (status in ('uploading', 'ready')),
  trashed_at datetime(3),
  created_at datetime(3) not null,
  primary key (tenant_id, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create unique index cms_media_name on cms_media (tenant_id, folder, name);

create table cms_media_usage (
  tenant_id varchar(64) not null,
  media_id varchar(191) not null,
  collection varchar(128) not null,
  entry_id varchar(191) not null,
  primary key (tenant_id, media_id, collection, entry_id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index cms_media_usage_entry on cms_media_usage (tenant_id, collection, entry_id);

create table cms_menus (
  tenant_id varchar(64) not null,
  id varchar(191) not null,
  name varchar(191) not null,
  items json not null,
  version bigint not null default 1,
  updated_at datetime(3) not null,
  primary key (tenant_id, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
