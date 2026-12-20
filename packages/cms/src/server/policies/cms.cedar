// Who may do what in the CMS. A member may do nothing that no policy here permits, and only on the member's own site.

@id("cms-members")
permit (
  principal is Cms::User,
  action in [Cms::Action::"read", Cms::Action::"view", Cms::Action::"readDrafts", Cms::Action::"create"],
  resource
)
when { resource in principal.tenant && ["admin", "editor", "author", "contributor"].contains(principal.role) };

@id("cms-editors")
permit (
  principal is Cms::User,
  action in [
    Cms::Action::"update",
    Cms::Action::"publish",
    Cms::Action::"unpublish",
    Cms::Action::"schedule",
    Cms::Action::"trash",
    Cms::Action::"restore",
    Cms::Action::"delete",
    Cms::Action::"media",
    Cms::Action::"menus",
    Cms::Action::"redirects",
    Cms::Action::"collections"
  ],
  resource
)
when { resource in principal.tenant && ["admin", "editor"].contains(principal.role) };

@id("cms-admins")
permit (
  principal is Cms::User,
  action in [Cms::Action::"users", Cms::Action::"settings"],
  resource is Cms::Tenant
)
when { resource in principal.tenant && principal.role == "admin" };

@id("cms-authors-own-entries")
permit (
  principal is Cms::User,
  action in [
    Cms::Action::"update",
    Cms::Action::"publish",
    Cms::Action::"unpublish",
    Cms::Action::"schedule",
    Cms::Action::"trash",
    Cms::Action::"restore"
  ],
  resource is Cms::Entry
)
when {
  resource in principal.tenant &&
  principal.role == "author" &&
  resource has author &&
  resource.author == principal
};

@id("cms-contributors-own-drafts")
permit (
  principal is Cms::User,
  action in [Cms::Action::"update", Cms::Action::"trash", Cms::Action::"restore"],
  resource is Cms::Entry
)
when {
  resource in principal.tenant &&
  principal.role == "contributor" &&
  resource has author &&
  resource.author == principal &&
  resource.status == "draft"
};

@id("cms-authors-media")
permit (principal is Cms::User, action == Cms::Action::"media", resource)
when { resource in principal.tenant && principal.role == "author" };

@id("cms-contributors-upload")
permit (principal is Cms::User, action == Cms::Action::"media", resource is Cms::Tenant)
when { resource in principal.tenant && principal.role == "contributor" };
