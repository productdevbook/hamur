@id("hr-is-for-admins")
forbid (principal is Cms::User, action, resource is Cms::Entry)
when { resource.collection == "hr" && principal.role != "admin" };

@id("hr-is-made-by-admins")
forbid (principal is Cms::User, action == Cms::Action::"create", resource)
when { context.collection == "hr" && principal.role != "admin" };
