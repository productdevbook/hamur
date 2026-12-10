import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-combobox id="fruit">
  <label class="field">
    <span class="select-label">Choose a fruit</span>
    <hamur-combobox-input-group class="combobox">
      <hamur-combobox-input>
        <input class="combobox-input" placeholder="e.g. Apple" />
      </hamur-combobox-input>
      <hamur-combobox-clear>
        <button type="button" class="combobox-button" aria-label="Clear selection">×</button>
      </hamur-combobox-clear>
      <hamur-combobox-trigger>
        <button type="button" class="combobox-button" aria-label="Open popup">
          <hamur-combobox-icon class="select-icon">▼</hamur-combobox-icon>
        </button>
      </hamur-combobox-trigger>
    </hamur-combobox-input-group>
  </label>
  <hamur-combobox-portal>
    <hamur-combobox-positioner class="select-positioner" side-offset="6">
      <hamur-combobox-popup class="select-popup combobox-popup">
        <hamur-combobox-empty class="combobox-empty">No fruits found.</hamur-combobox-empty>
        <hamur-combobox-list class="select-list">
          <hamur-combobox-item class="select-item" value="Apple">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Apple</span>
          </hamur-combobox-item>
          <hamur-combobox-item class="select-item" value="Banana">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Banana</span>
          </hamur-combobox-item>
          <hamur-combobox-item class="select-item" value="Cherry">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Cherry</span>
          </hamur-combobox-item>
          <hamur-combobox-item class="select-item" value="Grape">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Grape</span>
          </hamur-combobox-item>
          <hamur-combobox-item class="select-item" value="Lemon">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Lemon</span>
          </hamur-combobox-item>
          <hamur-combobox-item class="select-item" value="Mango">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Mango</span>
          </hamur-combobox-item>
          <hamur-combobox-item class="select-item" value="Orange">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Orange</span>
          </hamur-combobox-item>
          <hamur-combobox-item class="select-item" value="Peach">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Peach</span>
          </hamur-combobox-item>
          <hamur-combobox-item class="select-item" value="Pear">
            <hamur-combobox-item-indicator class="select-item-indicator">✓</hamur-combobox-item-indicator>
            <span class="select-item-text">Pear</span>
          </hamur-combobox-item>
        </hamur-combobox-list>
      </hamur-combobox-popup>
    </hamur-combobox-positioner>
  </hamur-combobox-portal>
</hamur-combobox>

<style>
  hamur-combobox-popup,
  hamur-combobox-list,
  hamur-combobox-item,
  hamur-combobox-empty {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/combobox')
      const document = webDocument(el)

      // The items the input filters the list by are a property; the list shows the ones that match.
      document.querySelector('#fruit').items = [
        'Apple',
        'Banana',
        'Cherry',
        'Grape',
        'Lemon',
        'Mango',
        'Orange',
        'Peach',
        'Pear',
      ]
    })()
  },
})
