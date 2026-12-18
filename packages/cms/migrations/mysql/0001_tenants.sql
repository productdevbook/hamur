create table cms_tenants (
  id varchar(64) not null,
  slug varchar(64) not null,
  name text not null,
  plan varchar(64) not null default 'free',
  status varchar(32) not null default 'provisioning' check (status in ('provisioning', 'active', 'suspended', 'deleting')),
  settings json not null,
  created_at datetime(3) not null,
  deleted_at datetime(3),
  primary key (id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create unique index cms_tenants_slug on cms_tenants (slug);

create table cms_domains (
  host varchar(253) not null,
  tenant_id varchar(64) not null,
  verify_token varchar(191) not null,
  verified_at datetime(3),
  is_primary tinyint not null default 0,
  primary key (host)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create unique index cms_domains_primary on cms_domains ((case when is_primary = 1 then tenant_id end));

create table cms_memberships (
  tenant_id varchar(64) not null,
  user_id varchar(191) not null,
  role varchar(32) not null check (role in ('admin', 'editor', 'author', 'contributor')),
  created_at datetime(3) not null,
  primary key (tenant_id, user_id)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;

create index cms_memberships_user on cms_memberships (user_id);

create table cms_invites (
  tenant_id varchar(64) not null,
  token_hash varchar(128) not null,
  email varchar(320) not null,
  role varchar(32) not null check (role in ('admin', 'editor', 'author', 'contributor')),
  invited_by varchar(191) not null,
  expires_at datetime(3) not null,
  primary key (tenant_id, token_hash)
) engine = InnoDB default charset = utf8mb4 collate = utf8mb4_bin;
