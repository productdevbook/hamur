alter table cms_redirects add constraint cms_redirects_to_path
  check (substr(to_path, 1, 1) = '/' and substr(to_path, 2, 1) not in ('/', char(92 using utf8mb4)));
