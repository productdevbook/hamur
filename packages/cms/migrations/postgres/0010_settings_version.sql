alter table cms_tenants add column settings_version integer not null default 0;

alter table cms_tenants add column settings_write_id text;
