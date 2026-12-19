alter table cms_domains drop primary key, add primary key (tenant_id, host), add column lost_at datetime(3);

create index cms_domains_host on cms_domains (host);

create unique index cms_domains_verified on cms_domains ((case when verified_at is not null then host end));
