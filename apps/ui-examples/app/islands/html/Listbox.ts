import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="field">
  <div id="listbox-fruit-label" class="listbox-label">Favorite fruit</div>
  <hamur-listbox class="listbox" id="fruit" aria-labelledby="listbox-fruit-label">
    <hamur-listbox-item class="listbox-item" value="apple">
      <hamur-listbox-item-indicator class="listbox-item-indicator">✓</hamur-listbox-item-indicator>
      <hamur-listbox-item-text class="listbox-item-text">Apple</hamur-listbox-item-text>
    </hamur-listbox-item>
    <hamur-listbox-item class="listbox-item" value="banana">
      <hamur-listbox-item-indicator class="listbox-item-indicator">✓</hamur-listbox-item-indicator>
      <hamur-listbox-item-text class="listbox-item-text">Banana</hamur-listbox-item-text>
    </hamur-listbox-item>
    <hamur-listbox-item class="listbox-item" value="blueberry">
      <hamur-listbox-item-indicator class="listbox-item-indicator">✓</hamur-listbox-item-indicator>
      <hamur-listbox-item-text class="listbox-item-text">Blueberry</hamur-listbox-item-text>
    </hamur-listbox-item>
    <hamur-listbox-item class="listbox-item" value="grape" disabled>
      <hamur-listbox-item-indicator class="listbox-item-indicator">✓</hamur-listbox-item-indicator>
      <hamur-listbox-item-text class="listbox-item-text">Grape</hamur-listbox-item-text>
    </hamur-listbox-item>
    <hamur-listbox-item class="listbox-item" value="mango">
      <hamur-listbox-item-indicator class="listbox-item-indicator">✓</hamur-listbox-item-indicator>
      <hamur-listbox-item-text class="listbox-item-text">Mango</hamur-listbox-item-text>
    </hamur-listbox-item>
    <hamur-listbox-item class="listbox-item" value="pineapple">
      <hamur-listbox-item-indicator class="listbox-item-indicator">✓</hamur-listbox-item-indicator>
      <hamur-listbox-item-text class="listbox-item-text">Pineapple</hamur-listbox-item-text>
    </hamur-listbox-item>
  </hamur-listbox>
</div>

<style>
  hamur-listbox,
  hamur-listbox-item,
  hamur-listbox-item-text {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/listbox')
      const document = webDocument(el)

      // A list's value can be any value, so it is a property.
      document.querySelector('#fruit').value = 'banana'
    })()
  },
})
