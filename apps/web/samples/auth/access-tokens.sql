create table access_tokens (
  id text primary key,
  user_id text not null,
  name text not null,
  token_hash text not null,
  scopes text not null,
  expires_at text,
  last_used_at text,
  created_at text not null
);
