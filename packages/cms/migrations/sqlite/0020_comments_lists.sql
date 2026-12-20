create index cms_comments_listed on cms_comments (tenant_id, status, created_at);

create index cms_comments_parent on cms_comments (tenant_id, parent_id);

create index cms_comments_age on cms_comments (status, created_at);
