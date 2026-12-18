@id("posts-need-an-editor")
forbid (principal is User, action in [Action::"cms:publish", Action::"cms:schedule"], resource is Entry)
when { principal.role == "author" && resource.collection == "posts" };
