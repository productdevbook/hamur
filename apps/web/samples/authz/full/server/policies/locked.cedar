@id("locked")
forbid (principal, action == Action::"update", resource is Document)
when { resource.locked }
unless { principal in Role::"admin" };
