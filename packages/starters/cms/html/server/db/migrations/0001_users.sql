create table users (
  id text not null primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  created_at text not null
);
