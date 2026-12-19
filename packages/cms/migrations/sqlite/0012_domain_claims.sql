create table cms_domains_next (
  host text not null,
  tenant_id text not null,
  verify_token text not null,
  verified_at text,
  lost_at text,
  is_primary integer not null default 0,
  primary key (tenant_id, host)
);

insert into cms_domains_next (host, tenant_id, verify_token, verified_at, is_primary)
select host, tenant_id, verify_token, verified_at, is_primary from cms_domains;

drop table cms_domains;

alter table cms_domains_next rename to cms_domains;

create unique index cms_domains_primary on cms_domains (tenant_id, is_primary) where is_primary = 1;

create unique index cms_domains_verified on cms_domains (host) where verified_at is not null;
