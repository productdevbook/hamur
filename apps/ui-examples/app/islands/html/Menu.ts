import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-menu>
  <hamur-menu-trigger>
    <button type="button" class="button">Open menu</button>
  </hamur-menu-trigger>
  <hamur-menu-portal>
    <hamur-menu-positioner>
      <hamur-menu-popup class="menu">
        <hamur-menu-item class="menu-item">Rename</hamur-menu-item>
        <hamur-menu-item class="menu-item">Duplicate</hamur-menu-item>
        <hamur-menu-checkbox-item class="menu-item" default-checked>Show grid</hamur-menu-checkbox-item>
        <hamur-menu-submenu-root>
          <hamur-menu-submenu-trigger class="menu-item">Share</hamur-menu-submenu-trigger>
          <hamur-menu-portal>
            <hamur-menu-positioner>
              <hamur-menu-popup class="menu">
                <hamur-menu-item class="menu-item">Copy link</hamur-menu-item>
                <hamur-menu-item class="menu-item">Email</hamur-menu-item>
              </hamur-menu-popup>
            </hamur-menu-positioner>
          </hamur-menu-portal>
        </hamur-menu-submenu-root>
      </hamur-menu-popup>
    </hamur-menu-positioner>
  </hamur-menu-portal>
</hamur-menu>

<style>
  hamur-menu-popup,
  hamur-menu-item,
  hamur-menu-checkbox-item,
  hamur-menu-submenu-trigger {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/menu')
    })()
  },
})
