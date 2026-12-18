create table cms_tenants (
  id text not null,
  slug text not null,
  name text not null,
  plan text not null default 'free',
  status text not null default 'provisioning' check (status in ('provisioning', 'active', 'suspended', 'deleting')),
  settings jsonb not null,
  created_at timestamptz not null,
  deleted_at timestamptz,
  primary key (id)
);

create unique index cms_tenants_slug on cms_tenants (slug);

create table cms_domains (
  host text not null,
  tenant_id text not null,
  verify_token text not null,
  verified_at timestamptz,
  is_primary smallint not null default 0,
  primary key (host)
);

create unique index cms_domains_primary on cms_domains (tenant_id, is_primary) where is_primary = 1;

create table cms_memberships (
  tenant_id text not null,
  user_id text not null,
  role text not null check (role in ('admin', 'editor', 'author', 'contributor')),
  created_at timestamptz not null,
  primary key (tenant_id, user_id)
);

create index cms_memberships_user on cms_memberships (user_id);

create table cms_invites (
  tenant_id text not null,
  token_hash text not null,
  email text not null,
  role text not null check (role in ('admin', 'editor', 'author', 'contributor')),
  invited_by text not null,
  expires_at timestamptz not null,
  primary key (tenant_id, token_hash)
);
