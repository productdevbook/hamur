create table todos (
  id integer primary key,
  title text not null,
  done integer not null default 0,
  created_at text not null default (datetime('now'))
);
