create table cms_removed_tenants (
  id varchar(64) not null,
  removed_at datetime(3) not null,
  primary key (id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
