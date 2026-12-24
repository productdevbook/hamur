create table polar_customers (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  id varchar(191) not null,
  polar_id varchar(191),
  state json,
  as_of datetime(3),
  check_at datetime(3),
  delete_at datetime(3),
  deleted_at datetime(3),
  version varchar(36),
  waiting int not null default 0,
  telling_until datetime(3),
  primary key (server, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index polar_customers_polar on polar_customers (server, polar_id);

create index polar_customers_check on polar_customers (server, check_at);

create index polar_customers_delete on polar_customers (server, delete_at);

create table polar_products (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  polar_id varchar(191) not null,
  external_id varchar(191),
  title text not null,
  description text,
  billing_interval varchar(16),
  trial_days int,
  amount bigint,
  currency varchar(8),
  on_sale int not null,
  as_of datetime(3) not null,
  primary key (server, polar_id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index polar_products_external on polar_products (server, external_id);

create table polar_checkouts (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  customer_id varchar(191) not null,
  product varchar(191) not null,
  guest int not null default 0,
  checkout_id varchar(191),
  url text,
  to_path text not null,
  back_path text not null,
  expires_at datetime(3) not null,
  paid_at datetime(3),
  order_id varchar(191),
  check_at datetime(3),
  primary key (server, customer_id, product)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index polar_checkouts_checkout on polar_checkouts (server, checkout_id);

create index polar_checkouts_check on polar_checkouts (server, check_at);

create table polar_guests (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  address varchar(64) not null,
  minute datetime(3) not null,
  used int not null,
  primary key (server, address, minute)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create table polar_events (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  id varchar(191) not null,
  name varchar(64) not null,
  payload json,
  due_at datetime(3) not null,
  emitted_at datetime(3),
  primary key (server, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index polar_events_due on polar_events (server, emitted_at, due_at);

create table polar_usage (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  id varchar(191) not null,
  call_id text,
  customer_id varchar(191) not null,
  meter varchar(191) not null,
  amount double not null,
  used_at datetime(3) not null,
  due_at datetime(3),
  claim varchar(64),
  error text,
  primary key (server, id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index polar_usage_due on polar_usage (server, due_at);

create table polar_sync (
  server varchar(16) not null check (server in ('production', 'sandbox', 'fake')),
  name varchar(64) not null,
  due_at datetime(3) not null,
  since datetime(3) not null,
  seen_to datetime(3),
  primary key (server, name)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
