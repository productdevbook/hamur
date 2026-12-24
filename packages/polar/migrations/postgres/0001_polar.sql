create table polar_customers (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  id text not null,
  polar_id text,
  state jsonb,
  as_of timestamptz,
  check_at timestamptz,
  delete_at timestamptz,
  deleted_at timestamptz,
  version text,
  waiting integer not null default 0,
  telling_until timestamptz,
  primary key (server, id)
);

create index polar_customers_polar on polar_customers (server, polar_id);

create index polar_customers_check on polar_customers (server, check_at);

create index polar_customers_delete on polar_customers (server, delete_at);

create table polar_products (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  polar_id text not null,
  external_id text,
  title text not null,
  description text,
  billing_interval text,
  trial_days integer,
  amount bigint,
  currency text,
  on_sale integer not null,
  as_of timestamptz not null,
  primary key (server, polar_id)
);

create index polar_products_external on polar_products (server, external_id);

create table polar_checkouts (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  customer_id text not null,
  product text not null,
  guest integer not null default 0,
  checkout_id text,
  url text,
  to_path text not null,
  back_path text not null,
  expires_at timestamptz not null,
  paid_at timestamptz,
  order_id text,
  check_at timestamptz,
  primary key (server, customer_id, product)
);

create index polar_checkouts_checkout on polar_checkouts (server, checkout_id);

create index polar_checkouts_check on polar_checkouts (server, check_at);

create table polar_guests (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  address text not null,
  minute timestamptz not null,
  used integer not null,
  primary key (server, address, minute)
);

create table polar_events (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  id text not null,
  name text not null,
  payload jsonb,
  due_at timestamptz not null,
  emitted_at timestamptz,
  primary key (server, id)
);

create index polar_events_due on polar_events (server, emitted_at, due_at);

create table polar_usage (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  id text not null,
  call_id text,
  customer_id text not null,
  meter text not null,
  amount double precision not null,
  used_at timestamptz not null,
  due_at timestamptz,
  claim text,
  error text,
  primary key (server, id)
);

create index polar_usage_due on polar_usage (server, due_at);

create table polar_sync (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  name text not null,
  due_at timestamptz not null,
  since timestamptz not null,
  seen_to timestamptz,
  primary key (server, name)
);
