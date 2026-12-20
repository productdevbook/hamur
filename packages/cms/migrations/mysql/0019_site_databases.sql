alter table cms_tenants add column isolation varchar(32) not null default 'rows' check (isolation in ('rows', 'database'));
