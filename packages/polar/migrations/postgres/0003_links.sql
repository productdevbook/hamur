create table polar_links (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  id text not null,
  customer text not null,
  polar_id text not null,
  orders_from timestamptz,
  ended_at timestamptz,
  due_at timestamptz,
  primary key (server, id)
);

create unique index polar_links_customer on polar_links (server, customer);

-- Keep the account of an event through retries, until the payload is cleared.
alter table polar_events add column recipient text;

-- Keep the same customer until a linked usage event reaches Polar.
alter table polar_usage add column polar_id text;
