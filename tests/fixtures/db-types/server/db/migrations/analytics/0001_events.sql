create table events (
  id bigserial primary key,
  kind varchar(20) not null,
  at timestamptz not null,
  payload jsonb,
  hits integer,
  total bigint
);
