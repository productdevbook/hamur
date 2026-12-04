create table notes (
  id integer primary key,
  body text not null,
  created_at text not null default (datetime('now'))
);
