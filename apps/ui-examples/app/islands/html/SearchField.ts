import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-field class="field">
    <hamur-field-label><label for="docs-search">Search the docs</label></hamur-field-label>
    <hamur-search-field class="search-field" value="dialog">
      <hamur-search-field-icon class="search-field-icon">
        <svg class="search-field-svg" viewBox="0 0 16 16">
          <circle cx="7" cy="7" r="4.5" />
          <path d="m10.5 10.5 3 3" />
        </svg>
      </hamur-search-field-icon>
      <hamur-search-field-input>
        <input
          id="docs-search"
          class="input search-field-input"
          placeholder="Components, hooks, guides"
        />
      </hamur-search-field-input>
      <hamur-search-field-clear class="search-field-clear">
        <button type="button" aria-label="Clear">
          <svg class="search-field-svg" viewBox="0 0 16 16">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </hamur-search-field-clear>
    </hamur-search-field>
    <hamur-field-description class="muted">Escape clears.</hamur-field-description>
  </hamur-field>
  <p class="muted">Searching for <span id="query">dialog</span></p>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/search-field')
      const document = webDocument(el)

      document.querySelector('hamur-search-field').addEventListener('valuechange', (event) => {
        document.querySelector('#query').textContent = event.detail.value || '(nothing)'
      })
    })()
  },
})
