@id("owner-notes")
permit (principal is User, action == Action::"viewNote", resource is Document)
when { resource.owner == principal };
