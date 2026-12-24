-- Only a checkout made with the ownership check can be a duplicate.
alter table polar_checkouts add column checked_from timestamptz;
