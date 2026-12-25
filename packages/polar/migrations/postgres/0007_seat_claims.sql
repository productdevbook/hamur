-- One member can be invited to several purchases.
create table polar_seat_claims (
  server text not null,
  member_id text not null,
  purchase text not null,
  subscription integer not null,
  replacing integer not null default 0,
  seat_id text not null,
  due_at timestamptz,
  primary key (server, member_id, purchase)
);

create index polar_seat_claims_due on polar_seat_claims (server, due_at);
alter table polar_members add column unused_since timestamptz;
