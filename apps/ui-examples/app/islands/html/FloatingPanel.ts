import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-floating-panel id="layers">
  <hamur-floating-panel-trigger>
    <button type="button" class="button">Open layers</button>
  </hamur-floating-panel-trigger>
  <hamur-floating-panel-portal>
    <hamur-floating-panel-popup class="floating-panel">
      <hamur-floating-panel-drag-handle class="floating-panel-bar">
        <hamur-floating-panel-title class="floating-panel-title">Layers</hamur-floating-panel-title>
        <hamur-floating-panel-minimize>
          <button type="button" class="floating-panel-button">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
          </button>
        </hamur-floating-panel-minimize>
        <hamur-floating-panel-maximize>
          <button type="button" class="floating-panel-button">
            <svg class="floating-panel-icon-maximize" viewBox="0 0 24 24" aria-hidden="true">
              <rect width="16" height="16" x="4" y="4" />
            </svg>
            <svg class="floating-panel-icon-restore" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 8V4h12v12h-4M4 8h12v12H4z" />
            </svg>
          </button>
        </hamur-floating-panel-maximize>
        <hamur-floating-panel-close>
          <button type="button" class="floating-panel-button" aria-label="Close layers">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </hamur-floating-panel-close>
      </hamur-floating-panel-drag-handle>
      <hamur-floating-panel-body class="floating-panel-body">
        <hamur-floating-panel-description class="muted">
          Drag the title bar to move the panel. Focused, the arrow keys move it and Alt with the
          arrow keys resizes it.
        </hamur-floating-panel-description>
        <ul class="floating-panel-list">
          <li>Header</li>
          <li>Hero image</li>
          <li>Headline</li>
          <li>Body copy</li>
          <li>Sign-up form</li>
          <li>Footer</li>
        </ul>
      </hamur-floating-panel-body>
      <hamur-floating-panel-resize-handle class="floating-panel-resize" position="bottom-right">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 13 13 21M21 19l-2 2" /></svg>
      </hamur-floating-panel-resize-handle>
    </hamur-floating-panel-popup>
  </hamur-floating-panel-portal>
</hamur-floating-panel>

<style>
  hamur-floating-panel-popup,
  hamur-floating-panel-drag-handle,
  hamur-floating-panel-body,
  hamur-floating-panel-description,
  hamur-floating-panel-resize-handle {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/floating-panel')
      const document = webDocument(el)

      document.querySelector('#layers').defaultSize = { width: 320, height: 260 }
    })()
  },
})
