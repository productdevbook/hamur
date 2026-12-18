create table cms_redirects_next (
  tenant_id varchar(64) not null,
  from_path varchar(512) not null,
  to_path text,
  status int not null default 301 check (status in (301, 302, 307, 308)),
  source varchar(32) not null default 'manual' check (source in ('slug', 'manual')),
  collection varchar(128),
  entry_id varchar(191),
  created_at datetime(3) not null,
  primary key (tenant_id, from_path),
  constraint cms_redirects_target check (
    (source = 'manual' and to_path is not null and collection is null and entry_id is null)
    or (source = 'slug' and to_path is null and collection is not null and entry_id is not null)
  )
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

insert into cms_redirects_next (tenant_id, from_path, to_path, status, source, created_at)
select tenant_id, from_path, to_path, status, 'manual', created_at from cms_redirects;

drop table cms_redirects;

alter table cms_redirects_next rename to cms_redirects;

alter table cms_redirects add constraint cms_redirects_to_path
  check (substr(to_path, 1, 1) = '/' and substr(to_path, 2, 1) not in ('/', char(92 using utf8mb4)));

create index cms_entries_by_path on cms_entries (tenant_id, path);

create table cms_redirect_sets (
  tenant_id varchar(64) not null,
  version bigint not null default 0,
  write_id varchar(64),
  primary key (tenant_id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
