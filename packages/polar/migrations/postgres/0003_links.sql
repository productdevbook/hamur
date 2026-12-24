create table polar_links (
  server text not null check (server in ('production', 'sandbox', 'fake')),
  id text not null,
  customer text not null,
  ended_at timestamptz,
  due_at timestamptz,
  primary key (server, id)
);

create unique index polar_links_customer on polar_links (server, customer);
