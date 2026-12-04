@id("owner-may-share")
permit (principal is User, action == Action::"share", resource is Document)
when { resource.owner == principal };

@id("shared")
permit (principal == ?principal, action == Action::"view", resource == ?resource);
