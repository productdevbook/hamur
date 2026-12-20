alter table access_tokens add column tenant_id text;
-- the tokens made before: 'base' keeps them on the base site, a tenant's id on that tenant
update access_tokens set tenant_id = 'base' where tenant_id is null;
