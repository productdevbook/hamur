@id("guides-are-for-editors")
forbid (principal is Cms::User, action == Cms::Action::"view", resource)
when { context.collection == "guides" && !["admin", "editor"].contains(principal.role) };
