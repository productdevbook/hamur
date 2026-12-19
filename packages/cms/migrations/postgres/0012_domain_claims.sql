alter table cms_domains drop constraint cms_domains_pkey, add primary key (tenant_id, host), add column lost_at timestamptz;

create unique index cms_domains_verified on cms_domains (host) where verified_at is not null;
