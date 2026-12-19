create table cms_removed_tenants (
  id text not null,
  removed_at timestamptz not null,
  primary key (id)
);
