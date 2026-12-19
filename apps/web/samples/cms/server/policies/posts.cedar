@id("posts-need-an-editor")
forbid (principal is Cms::User, action in [Cms::Action::"publish", Cms::Action::"schedule"], resource is Cms::Entry)
when { principal.role == "author" && resource.collection == "posts" };

@id("published-posts-need-an-editor")
forbid (principal is Cms::User, action == Cms::Action::"update", resource is Cms::Entry)
when { principal.role == "author" && resource.collection == "posts" && resource.status == "published" };
