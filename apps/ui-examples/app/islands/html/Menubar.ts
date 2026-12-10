import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-menubar style="display: flex; gap: 4px">
  <hamur-menu>
    <hamur-menu-trigger>
      <button type="button" class="button">File</button>
    </hamur-menu-trigger>
    <hamur-menu-portal>
      <hamur-menu-positioner>
        <hamur-menu-popup class="menu">
          <hamur-menu-item class="menu-item">New file</hamur-menu-item>
          <hamur-menu-item class="menu-item">Open...</hamur-menu-item>
          <hamur-menu-item class="menu-item">Save</hamur-menu-item>
        </hamur-menu-popup>
      </hamur-menu-positioner>
    </hamur-menu-portal>
  </hamur-menu>
  <hamur-menu>
    <hamur-menu-trigger>
      <button type="button" class="button">Edit</button>
    </hamur-menu-trigger>
    <hamur-menu-portal>
      <hamur-menu-positioner>
        <hamur-menu-popup class="menu">
          <hamur-menu-item class="menu-item">Undo</hamur-menu-item>
          <hamur-menu-item class="menu-item">Redo</hamur-menu-item>
          <hamur-menu-item class="menu-item">Cut</hamur-menu-item>
          <hamur-menu-item class="menu-item">Copy</hamur-menu-item>
          <hamur-menu-item class="menu-item">Paste</hamur-menu-item>
        </hamur-menu-popup>
      </hamur-menu-positioner>
    </hamur-menu-portal>
  </hamur-menu>
  <hamur-menu>
    <hamur-menu-trigger>
      <button type="button" class="button">View</button>
    </hamur-menu-trigger>
    <hamur-menu-portal>
      <hamur-menu-positioner>
        <hamur-menu-popup class="menu">
          <hamur-menu-item class="menu-item">Zoom in</hamur-menu-item>
          <hamur-menu-item class="menu-item">Zoom out</hamur-menu-item>
          <hamur-menu-item class="menu-item">Full screen</hamur-menu-item>
        </hamur-menu-popup>
      </hamur-menu-positioner>
    </hamur-menu-portal>
  </hamur-menu>
</hamur-menubar>

<style>
  hamur-menu-popup,
  hamur-menu-item {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/menubar')
      await import('@hamur/ui-web/menu')
    })()
  },
})
