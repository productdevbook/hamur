import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-autocomplete id="tags">
  <label class="field">
    <span class="select-label">Search tags</span>
    <hamur-autocomplete-input>
      <input class="input" placeholder="e.g. feature" />
    </hamur-autocomplete-input>
  </label>
  <hamur-autocomplete-portal>
    <hamur-autocomplete-positioner class="select-positioner" side-offset="6">
      <hamur-autocomplete-popup class="select-popup combobox-popup">
        <hamur-autocomplete-empty class="combobox-empty">No tags found.</hamur-autocomplete-empty>
        <hamur-autocomplete-list class="select-list">
          <hamur-autocomplete-item class="select-item plain" value="feature">feature</hamur-autocomplete-item>
          <hamur-autocomplete-item class="select-item plain" value="fix">fix</hamur-autocomplete-item>
          <hamur-autocomplete-item class="select-item plain" value="bug">bug</hamur-autocomplete-item>
          <hamur-autocomplete-item class="select-item plain" value="docs">docs</hamur-autocomplete-item>
          <hamur-autocomplete-item class="select-item plain" value="internal">internal</hamur-autocomplete-item>
          <hamur-autocomplete-item class="select-item plain" value="mobile">mobile</hamur-autocomplete-item>
          <hamur-autocomplete-item class="select-item plain" value="performance">performance</hamur-autocomplete-item>
          <hamur-autocomplete-item class="select-item plain" value="release">release</hamur-autocomplete-item>
        </hamur-autocomplete-list>
      </hamur-autocomplete-popup>
    </hamur-autocomplete-positioner>
  </hamur-autocomplete-portal>
</hamur-autocomplete>

<style>
  hamur-autocomplete-popup,
  hamur-autocomplete-list,
  hamur-autocomplete-item,
  hamur-autocomplete-empty {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/autocomplete')
      const document = webDocument(el)

      // The items the input filters the list by are a property; the list shows the ones that match.
      document.querySelector('#tags').items = [
        'feature',
        'fix',
        'bug',
        'docs',
        'internal',
        'mobile',
        'performance',
        'release',
      ]
    })()
  },
})
