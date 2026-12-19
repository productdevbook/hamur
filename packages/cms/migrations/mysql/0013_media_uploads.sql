alter table cms_media add column as_is tinyint not null default 0;

alter table cms_media add column replaces varchar(191);

create table cms_media_uploads (
  tenant_id varchar(64) not null,
  id varchar(191) not null,
  `key` varchar(320) not null,
  user_id varchar(191),
  expires_at datetime(3) not null,
  swept tinyint not null default 0,
  primary key (tenant_id, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index cms_media_uploads_due on cms_media_uploads (expires_at);

create table cms_media_writes (
  tenant_id varchar(64) not null,
  write_id varchar(64) not null,
  rebuild tinyint not null default 0,
  primary key (tenant_id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
