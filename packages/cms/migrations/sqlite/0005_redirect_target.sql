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
