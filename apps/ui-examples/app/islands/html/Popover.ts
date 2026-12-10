import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-popover>
  <hamur-popover-trigger>
    <button type="button" class="button">Notifications</button>
  </hamur-popover-trigger>
  <hamur-popover-portal>
    <hamur-popover-positioner>
      <hamur-popover-popup class="popover">
        <hamur-popover-arrow class="arrow"></hamur-popover-arrow>
        <hamur-popover-title class="popover-title">Notifications</hamur-popover-title>
        <hamur-popover-description class="muted">You are all caught up.</hamur-popover-description>
      </hamur-popover-popup>
    </hamur-popover-positioner>
  </hamur-popover-portal>
</hamur-popover>

<style>
  hamur-popover-popup,
  hamur-popover-title,
  hamur-popover-description {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/popover')
    })()
  },
})
