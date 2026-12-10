import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<div class="stack">
  <div class="row">
    <hamur-avatar class="profile">
      <hamur-avatar-image
        src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%232457d6'/%3E%3Ccircle cx='20' cy='16' r='7' fill='white'/%3E%3Cpath d='M6 40a14 14 0 0 1 28 0' fill='white'/%3E%3C/svg%3E"
      >
        <img class="profile-image" alt="Ada Lovelace" />
      </hamur-avatar-image>
      <hamur-avatar-fallback class="profile-fallback">AL</hamur-avatar-fallback>
    </hamur-avatar>
    <hamur-avatar class="profile">
      <hamur-avatar-image src="data:text/plain,not-an-image">
        <img class="profile-image" alt="Grace Hopper" />
      </hamur-avatar-image>
      <hamur-avatar-fallback class="profile-fallback">GH</hamur-avatar-fallback>
    </hamur-avatar>
    <hamur-avatar class="profile">
      <hamur-avatar-fallback class="profile-fallback" delay="600">KJ</hamur-avatar-fallback>
    </hamur-avatar>
  </div>
  <p class="muted">
    The first image loads, the second fails and shows initials, the third has no image and shows
    its initials after 600 ms.
  </p>
</div>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/avatar')
    })()
  },
})
