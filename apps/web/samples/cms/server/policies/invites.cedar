@id("editors-invite-authors")
permit (principal is Cms::User, action == Cms::Action::"users", resource)
when {
  resource in principal.tenant && principal.role == "editor" &&
  (if context has role then ["author", "contributor"].contains(context.role) else true)
};
