create table todos (id integer primary key, title text not null, done integer);
create table notes (id integer primary key, body text, raw blob, score real);
