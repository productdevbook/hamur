create index cms_entries_counted on cms_entries (tenant_id, hidden, trashed_at);

insert into cms_usage (tenant_id, metric, value)
select tenant_id, 'entries', count(*) from cms_entries where trashed_at is null and hidden = 0 group by tenant_id
on duplicate key update value = values(value);

insert into cms_usage (tenant_id, metric, value)
select tenant_id, 'users', count(*) from cms_memberships group by tenant_id
on duplicate key update value = values(value);
