create table todos (id integer primary key, title text not null, done integer not null default 0, note text);
create table tags (id integer primary key, todo_id integer not null, label text not null);
