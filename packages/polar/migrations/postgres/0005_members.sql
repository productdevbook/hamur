create table polar_members (
  server text not null,
  member_id text not null,
  customer_id text not null,
  polar_id text not null,
  owner integer not null,
  user_id text,
  email text,
  seat_of text,
  due_at timestamptz,
  ended_at timestamptz,
  primary key (server, member_id)
);

create index polar_members_user on polar_members (server, user_id);
create index polar_members_email on polar_members (server, email);
create index polar_members_customer on polar_members (server, customer_id);
create index polar_members_due on polar_members (server, due_at);

alter table polar_checkouts add column seat_user text;
alter table polar_checkouts add column seat_email text;
alter table polar_checkouts add column seat_due timestamptz;
create index polar_checkouts_seat on polar_checkouts (server, seat_due);
