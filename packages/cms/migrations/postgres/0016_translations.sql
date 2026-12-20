alter table cms_entries add column content_at timestamptz;

create index cms_entries_translations on cms_entries (tenant_id, collection, translation_of);
