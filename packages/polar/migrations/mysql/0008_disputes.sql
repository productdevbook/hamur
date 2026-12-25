create table polar_disputes (
  server varchar(191) not null,
  dispute_id varchar(191) not null,
  order_id varchar(191) not null,
  status varchar(191) not null,
  as_of varchar(191) not null,
  primary key (server, dispute_id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index polar_disputes_order on polar_disputes (server, order_id);
create index polar_disputes_status on polar_disputes (server, status);
