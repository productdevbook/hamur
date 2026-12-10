import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-context-menu>
  <hamur-context-menu-trigger class="context-area">Right click here</hamur-context-menu-trigger>
  <hamur-context-menu-portal>
    <hamur-context-menu-positioner>
      <hamur-context-menu-popup class="menu">
        <hamur-context-menu-item class="menu-item">Back</hamur-context-menu-item>
        <hamur-context-menu-item class="menu-item">Forward</hamur-context-menu-item>
        <hamur-context-menu-item class="menu-item">Reload</hamur-context-menu-item>
        <hamur-context-menu-item class="menu-item">Save as...</hamur-context-menu-item>
      </hamur-context-menu-popup>
    </hamur-context-menu-positioner>
  </hamur-context-menu-portal>
</hamur-context-menu>

<style>
  hamur-context-menu-trigger {
    display: block;
    padding: 32px 48px;
    border: 1px dashed var(--demo-border);
    border-radius: 12px;
    color: var(--demo-muted);
    font-size: 14px;
    user-select: none;
    -webkit-user-select: none;
  }
  hamur-context-menu-popup,
  hamur-context-menu-item {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/context-menu')
    })()
  },
})
