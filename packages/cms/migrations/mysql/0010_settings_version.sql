alter table cms_tenants add column settings_version bigint not null default 0;

alter table cms_tenants add column settings_write_id varchar(64);
