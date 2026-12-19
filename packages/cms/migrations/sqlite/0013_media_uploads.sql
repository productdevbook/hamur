alter table cms_media add column as_is integer not null default 0;

alter table cms_media add column replaces text;

create table cms_media_uploads (
  tenant_id text not null,
  id text not null,
  "key" text not null,
  user_id text,
  expires_at text not null,
  swept integer not null default 0,
  primary key (tenant_id, id)
);

create index cms_media_uploads_due on cms_media_uploads (expires_at);

create table cms_media_writes (
  tenant_id text not null,
  write_id text not null,
  rebuild integer not null default 0,
  primary key (tenant_id)
);
