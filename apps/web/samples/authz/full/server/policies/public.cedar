@id("public")
permit (principal is User, action == Action::"view", resource is Document)
when { resource.public };
