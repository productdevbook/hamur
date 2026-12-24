alter table polar_products add column interval_count integer;

-- The next run of polar:sync reads the products again, which fills the column.
delete from polar_sync where name = 'daily';
