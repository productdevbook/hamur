create table polar_disputes (
  server text not null,
  dispute_id text not null,
  order_id text not null,
  status text not null,
  as_of text not null,
  primary key (server, dispute_id)
);

create index polar_disputes_order on polar_disputes (server, order_id);
create index polar_disputes_status on polar_disputes (server, status);
