create table cms_retries (
  tenant_id text not null,
  id text not null,
  what text not null,
  body text not null,
  attempts integer not null,
  next_at timestamptz not null,
  created_at timestamptz not null,
  primary key (tenant_id, id)
);

create index cms_retries_due on cms_retries (next_at);
