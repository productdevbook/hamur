create table cms_retries (
  tenant_id varchar(64) not null,
  id varchar(64) not null,
  what varchar(64) not null,
  body mediumtext not null,
  attempts int not null,
  next_at datetime(3) not null,
  created_at datetime(3) not null,
  primary key (tenant_id, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index cms_retries_due on cms_retries (next_at);
