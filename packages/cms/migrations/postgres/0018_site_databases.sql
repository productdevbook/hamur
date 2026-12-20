alter table cms_tenants add column isolation text not null default 'rows' check (isolation in ('rows', 'database'));
