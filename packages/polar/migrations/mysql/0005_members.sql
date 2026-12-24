create table polar_members (
  server varchar(191) not null,
  member_id varchar(191) not null,
  customer_id varchar(191) not null,
  polar_id varchar(191) not null,
  owner integer not null,
  user_id varchar(191),
  email varchar(191),
  seat_of varchar(191),
  due_at datetime(3),
  ended_at datetime(3),
  primary key (server, member_id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index polar_members_user on polar_members (server, user_id);
create index polar_members_email on polar_members (server, email);
create index polar_members_customer on polar_members (server, customer_id);
create index polar_members_due on polar_members (server, due_at);

alter table polar_checkouts add column seat_user varchar(191);
alter table polar_checkouts add column seat_email text;
alter table polar_checkouts add column seat_due datetime(3);
create index polar_checkouts_seat on polar_checkouts (server, seat_due);
