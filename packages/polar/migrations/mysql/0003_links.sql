create table polar_links (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  id varchar(191) not null,
  customer varchar(191) not null,
  polar_id varchar(191) not null,
  orders_from datetime(3),
  ended_at datetime(3),
  due_at datetime(3),
  primary key (server, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create unique index polar_links_customer on polar_links (server, customer);

-- Keep the account of an event through retries, until the payload is cleared.
alter table polar_events add column recipient varchar(191);

-- Keep the same customer until a linked usage event reaches Polar.
alter table polar_usage add column polar_id varchar(191);
