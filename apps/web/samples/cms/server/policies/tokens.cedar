@id("tokens-write-with-a-scope")
forbid (
  principal is Cms::User,
  action in [
    Cms::Action::"create",
    Cms::Action::"update",
    Cms::Action::"publish",
    Cms::Action::"schedule",
    Cms::Action::"unpublish",
    Cms::Action::"trash",
    Cms::Action::"restore",
    Cms::Action::"delete"
  ],
  resource
)
when { context has scopes && !context.scopes.contains("cms:write") };
