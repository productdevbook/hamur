alter table cms_comments add column account_name smallint not null default 0;

alter table cms_comments add column sender text;

create table cms_comment_authors (
  tenant_id text not null,
  user_id text not null,
  name text,
  primary key (tenant_id, user_id)
);

create index cms_comments_listed on cms_comments (tenant_id, status, created_at);

create index cms_comments_parent on cms_comments (tenant_id, parent_id);

create index cms_comments_user on cms_comments (tenant_id, user_id);

create index cms_comments_sender on cms_comments (tenant_id, sender);

create index cms_comments_age on cms_comments (status, created_at);
