create table polar_links (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  id varchar(191) not null,
  customer varchar(191) not null,
  ended_at datetime(3),
  due_at datetime(3),
  primary key (server, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create unique index polar_links_customer on polar_links (server, customer);
