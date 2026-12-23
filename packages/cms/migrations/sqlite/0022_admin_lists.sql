create index cms_entries_updated on cms_entries (tenant_id, collection, hidden, trashed_at, updated_at, id);
create index cms_media_created on cms_media (tenant_id, status, trashed_at, created_at, id);
