create table cms_typing (
  tenant_id text not null,
  collection text not null,
  entry_id text not null,
  version integer not null,
  doc text not null,
  changes text not null,
  form integer not null,
  primary key (tenant_id, collection, entry_id, version)
);
