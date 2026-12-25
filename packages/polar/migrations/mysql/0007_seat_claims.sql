-- One member can be invited to several purchases.
create table polar_seat_claims (
  server varchar(191) not null,
  member_id varchar(191) not null,
  purchase varchar(191) not null,
  subscription integer not null,
  replacing integer not null default 0,
  seat_id varchar(191) not null,
  due_at datetime(3),
  primary key (server, member_id, purchase)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index polar_seat_claims_due on polar_seat_claims (server, due_at);
alter table polar_members add column unused_since datetime(3);
