create table cms_redirects_next (
  tenant_id text not null,
  from_path text not null,
  to_path text,
  status integer not null default 301 check (status in (301, 302, 307, 308)),
  source text not null default 'manual' check (source in ('slug', 'manual')),
  collection text,
  entry_id text,
  created_at text not null,
  primary key (tenant_id, from_path),
  constraint cms_redirects_target check (
    (source = 'manual' and to_path is not null and collection is null and entry_id is null)
    or (source = 'slug' and to_path is null and collection is not null and entry_id is not null)
  )
);

insert into cms_redirects_next (tenant_id, from_path, to_path, status, source, created_at)
select tenant_id, from_path, to_path, status, 'manual', created_at from cms_redirects;

drop table cms_redirects;

alter table cms_redirects_next rename to cms_redirects;

create trigger cms_redirects_to_path_insert before insert on cms_redirects
when substr(new.to_path, 1, 1) <> '/' or substr(new.to_path, 2, 1) in ('/', char(92))
begin
  select raise(abort, 'cms_redirects.to_path must be a path on this site, one "/" first and never "//" or a scheme');
end;

create trigger cms_redirects_to_path_update before update of to_path on cms_redirects
when substr(new.to_path, 1, 1) <> '/' or substr(new.to_path, 2, 1) in ('/', char(92))
begin
  select raise(abort, 'cms_redirects.to_path must be a path on this site, one "/" first and never "//" or a scheme');
end;

create index cms_entries_by_path on cms_entries (tenant_id, path);

create table cms_redirect_sets (
  tenant_id text not null,
  version integer not null default 0,
  write_id text,
  primary key (tenant_id)
);
