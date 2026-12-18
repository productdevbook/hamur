create table cms_redirects (
  tenant_id varchar(64) not null,
  from_path varchar(512) not null,
  to_path text not null,
  status int not null default 301 check (status in (301, 302, 307, 308)),
  source varchar(32) not null default 'manual' check (source in ('slug', 'manual')),
  created_at datetime(3) not null,
  primary key (tenant_id, from_path)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create table cms_audit (
  tenant_id varchar(64) not null,
  id varchar(64) not null,
  at datetime(3) not null,
  user_id varchar(191),
  action varchar(64) not null,
  collection varchar(128),
  entry_id varchar(191),
  version bigint,
  detail json,
  primary key (tenant_id, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index cms_audit_at on cms_audit (tenant_id, at);

create table cms_usage (
  tenant_id varchar(64) not null,
  metric varchar(64) not null,
  value bigint not null default 0,
  primary key (tenant_id, metric)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create table cms_submissions (
  tenant_id varchar(64) not null,
  id varchar(64) not null,
  form varchar(128) not null,
  data json not null,
  created_at datetime(3) not null,
  status varchar(32) not null default 'new' check (status in ('new', 'spam', 'done')),
  primary key (tenant_id, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index cms_submissions_form on cms_submissions (tenant_id, form, created_at);

create table cms_comments (
  tenant_id varchar(64) not null,
  id varchar(64) not null,
  collection varchar(128) not null,
  entry_id varchar(191) not null,
  parent_id varchar(64),
  author_name text not null,
  user_id varchar(191),
  body json not null,
  status varchar(32) not null default 'pending' check (status in ('pending', 'approved', 'spam')),
  created_at datetime(3) not null,
  primary key (tenant_id, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index cms_comments_entry on cms_comments (tenant_id, collection, entry_id, status);
