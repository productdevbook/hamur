create table cms_search_asks (
  tenant_id text not null,
  collection text not null,
  write_id text not null,
  primary key (tenant_id, collection)
);
