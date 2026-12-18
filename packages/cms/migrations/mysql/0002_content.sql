create table cms_collections (
  tenant_id varchar(64) not null,
  name varchar(128) not null,
  `schema` json not null,
  type varchar(32) not null check (type in ('page', 'data')),
  singleton tinyint not null default 0,
  version bigint not null default 1,
  created_at datetime(3) not null,
  updated_at datetime(3) not null,
  primary key (tenant_id, name)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create table cms_entries (
  tenant_id varchar(64) not null,
  id varchar(191) not null,
  collection varchar(128) not null,
  locale varchar(35) not null default '',
  path varchar(512),
  status varchar(32) not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  data json not null,
  body json,
  author varchar(191),
  version bigint not null default 1,
  write_id varchar(64),
  published_at datetime(3),
  unpublish_at datetime(3),
  announced_version bigint not null default 0,
  hidden tinyint not null default 0,
  trashed_at datetime(3),
  translation_of varchar(191),
  review varchar(32) check (review in ('requested', 'changes')),
  created_at datetime(3) not null,
  updated_at datetime(3) not null,
  primary key (tenant_id, collection, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create unique index cms_entries_path on cms_entries (tenant_id, collection, locale, path);

create index cms_entries_status on cms_entries (tenant_id, collection, status, published_at);

create table cms_revisions (
  tenant_id varchar(64) not null,
  collection varchar(128) not null,
  entry_id varchar(191) not null,
  version bigint not null,
  entry json not null,
  author varchar(191),
  created_at datetime(3) not null,
  primary key (tenant_id, collection, entry_id, version)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create table cms_deletes (
  tenant_id varchar(64) not null,
  collection varchar(128) not null,
  entry_id varchar(191) not null,
  version bigint not null,
  announced_version bigint not null default 0,
  primary key (tenant_id, collection, entry_id, version)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
