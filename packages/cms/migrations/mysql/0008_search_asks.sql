create table cms_search_asks (
  tenant_id varchar(64) not null,
  collection varchar(128) not null,
  write_id varchar(64) not null,
  primary key (tenant_id, collection)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
