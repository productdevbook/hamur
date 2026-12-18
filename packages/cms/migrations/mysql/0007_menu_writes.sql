create table cms_menu_writes (
  tenant_id varchar(64) not null,
  write_id varchar(64) not null,
  primary key (tenant_id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
