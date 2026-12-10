import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-navigation-menu class="nav">
  <hamur-navigation-menu-list class="nav-list">
    <hamur-navigation-menu-item value="guides">
      <hamur-navigation-menu-trigger>
        <button type="button" class="nav-trigger">
          Guides
          <hamur-navigation-menu-icon class="nav-icon"></hamur-navigation-menu-icon>
        </button>
      </hamur-navigation-menu-trigger>
      <hamur-navigation-menu-content class="nav-content">
        <hamur-navigation-menu-link>
          <a class="nav-link" href="#quick-start">
            <span class="nav-link-title">Quick start</span>
            <span class="muted">Install and build your first part.</span>
          </a>
        </hamur-navigation-menu-link>
        <hamur-navigation-menu-link>
          <a class="nav-link" href="#accessibility">
            <span class="nav-link-title">Accessibility</span>
            <span class="muted">How the parts stay accessible.</span>
          </a>
        </hamur-navigation-menu-link>
      </hamur-navigation-menu-content>
    </hamur-navigation-menu-item>
    <hamur-navigation-menu-item value="handbook">
      <hamur-navigation-menu-trigger>
        <button type="button" class="nav-trigger">
          Handbook
          <hamur-navigation-menu-icon class="nav-icon"></hamur-navigation-menu-icon>
        </button>
      </hamur-navigation-menu-trigger>
      <hamur-navigation-menu-content class="nav-content">
        <hamur-navigation-menu-link>
          <a class="nav-link" href="#styling">
            <span class="nav-link-title">Styling</span>
            <span class="muted">Plain CSS, Tailwind or CSS modules.</span>
          </a>
        </hamur-navigation-menu-link>
        <hamur-navigation-menu-link>
          <a class="nav-link" href="#animation">
            <span class="nav-link-title">Animation</span>
            <span class="muted">Transitions on the data attributes.</span>
          </a>
        </hamur-navigation-menu-link>
        <hamur-navigation-menu-link>
          <a class="nav-link" href="#composition">
            <span class="nav-link-title">Composition</span>
            <span class="muted">Swap in your own elements.</span>
          </a>
        </hamur-navigation-menu-link>
      </hamur-navigation-menu-content>
    </hamur-navigation-menu-item>
    <hamur-navigation-menu-item>
      <hamur-navigation-menu-link>
        <a class="nav-trigger" href="#changelog">Changelog</a>
      </hamur-navigation-menu-link>
    </hamur-navigation-menu-item>
  </hamur-navigation-menu-list>
  <hamur-navigation-menu-portal>
    <hamur-navigation-menu-positioner class="nav-positioner">
      <hamur-navigation-menu-popup class="nav-popup">
        <hamur-navigation-menu-arrow class="arrow"></hamur-navigation-menu-arrow>
        <hamur-navigation-menu-viewport class="nav-viewport"></hamur-navigation-menu-viewport>
      </hamur-navigation-menu-popup>
    </hamur-navigation-menu-positioner>
  </hamur-navigation-menu-portal>
</hamur-navigation-menu>

<style>
  hamur-navigation-menu,
  hamur-navigation-menu-list,
  hamur-navigation-menu-item,
  hamur-navigation-menu-content,
  hamur-navigation-menu-popup,
  hamur-navigation-menu-viewport {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/navigation-menu')
    })()
  },
})
