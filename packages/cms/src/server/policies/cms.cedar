// Who may do what in the CMS. A member may do nothing that no policy here permits, and only on the member's own site.

@id("cms-members")
permit (
  principal is User,
  action in [Action::"cms:read", Action::"cms:readDrafts", Action::"cms:create"],
  resource
)
when { resource in principal.tenant && ["admin", "editor", "author", "contributor"].contains(principal.role) };

@id("cms-editors")
permit (
  principal is User,
  action in [
    Action::"cms:update",
    Action::"cms:publish",
    Action::"cms:unpublish",
    Action::"cms:schedule",
    Action::"cms:trash",
    Action::"cms:restore",
    Action::"cms:delete",
    Action::"cms:media",
    Action::"cms:menus",
    Action::"cms:redirects",
    Action::"cms:collections"
  ],
  resource
)
when { resource in principal.tenant && ["admin", "editor"].contains(principal.role) };

@id("cms-admins")
permit (
  principal is User,
  action in [Action::"cms:users", Action::"cms:settings"],
  resource is Tenant
)
when { resource in principal.tenant && principal.role == "admin" };

@id("cms-authors-own-entries")
permit (
  principal is User,
  action in [
    Action::"cms:update",
    Action::"cms:publish",
    Action::"cms:unpublish",
    Action::"cms:schedule",
    Action::"cms:trash",
    Action::"cms:restore"
  ],
  resource is Entry
)
when {
  resource in principal.tenant &&
  principal.role == "author" &&
  resource has author &&
  resource.author == principal
};

@id("cms-contributors-own-drafts")
permit (
  principal is User,
  action in [Action::"cms:update", Action::"cms:trash", Action::"cms:restore"],
  resource is Entry
)
when {
  resource in principal.tenant &&
  principal.role == "contributor" &&
  resource has author &&
  resource.author == principal &&
  resource.status == "draft"
};

@id("cms-authors-media")
permit (principal is User, action == Action::"cms:media", resource)
when { resource in principal.tenant && principal.role == "author" };

@id("cms-contributors-upload")
permit (principal is User, action == Action::"cms:media", resource is Tenant)
when { resource in principal.tenant && principal.role == "contributor" };
