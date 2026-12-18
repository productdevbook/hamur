create table cms_webhook_sends (
  tenant_id text not null,
  id text not null,
  webhook_id text not null,
  body text not null,
  attempts integer not null,
  next_at timestamptz not null,
  created_at timestamptz not null,
  primary key (tenant_id, id)
);

create index cms_webhook_sends_due on cms_webhook_sends (next_at);
