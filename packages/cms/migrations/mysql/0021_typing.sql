create table cms_typing (
  tenant_id varchar(64) not null,
  collection varchar(128) not null,
  entry_id varchar(191) not null,
  version bigint not null,
  doc varchar(64) not null,
  changes json not null,
  form int not null,
  primary key (tenant_id, collection, entry_id, version)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
