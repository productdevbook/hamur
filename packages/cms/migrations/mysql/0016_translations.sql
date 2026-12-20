alter table cms_entries add column content_at datetime(3);

create index cms_entries_translations on cms_entries (tenant_id, collection, translation_of);
