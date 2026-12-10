import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-select id="apple">
  <div class="field">
    <hamur-select-label class="select-label">Apple</hamur-select-label>
    <hamur-select-trigger>
      <button type="button" class="select">
        <hamur-select-value class="select-value" placeholder="Select apple"></hamur-select-value>
        <hamur-select-icon class="select-icon">▼</hamur-select-icon>
      </button>
    </hamur-select-trigger>
  </div>
  <hamur-select-portal>
    <hamur-select-positioner class="select-positioner" side-offset="6">
      <hamur-select-popup class="select-popup">
        <hamur-select-scroll-up-arrow class="select-scroll-arrow">▲</hamur-select-scroll-up-arrow>
        <hamur-select-list class="select-list">
          <hamur-select-item class="select-item" value="gala">
            <hamur-select-item-indicator class="select-item-indicator">✓</hamur-select-item-indicator>
            <hamur-select-item-text class="select-item-text">Gala</hamur-select-item-text>
          </hamur-select-item>
          <hamur-select-item class="select-item" value="fuji">
            <hamur-select-item-indicator class="select-item-indicator">✓</hamur-select-item-indicator>
            <hamur-select-item-text class="select-item-text">Fuji</hamur-select-item-text>
          </hamur-select-item>
          <hamur-select-item class="select-item" value="honeycrisp">
            <hamur-select-item-indicator class="select-item-indicator">✓</hamur-select-item-indicator>
            <hamur-select-item-text class="select-item-text">Honeycrisp</hamur-select-item-text>
          </hamur-select-item>
          <hamur-select-item class="select-item" value="granny-smith">
            <hamur-select-item-indicator class="select-item-indicator">✓</hamur-select-item-indicator>
            <hamur-select-item-text class="select-item-text">Granny Smith</hamur-select-item-text>
          </hamur-select-item>
          <hamur-select-item class="select-item" value="pink-lady">
            <hamur-select-item-indicator class="select-item-indicator">✓</hamur-select-item-indicator>
            <hamur-select-item-text class="select-item-text">Pink Lady</hamur-select-item-text>
          </hamur-select-item>
        </hamur-select-list>
        <hamur-select-scroll-down-arrow class="select-scroll-arrow">▼</hamur-select-scroll-down-arrow>
      </hamur-select-popup>
    </hamur-select-positioner>
  </hamur-select-portal>
</hamur-select>

<style>
  hamur-select-popup,
  hamur-select-list,
  hamur-select-item,
  hamur-select-item-text {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/select')
      const document = webDocument(el)

      // The root's items give the value its labels; they are a property.
      document.querySelector('#apple').items = [
        { label: 'Gala', value: 'gala' },
        { label: 'Fuji', value: 'fuji' },
        { label: 'Honeycrisp', value: 'honeycrisp' },
        { label: 'Granny Smith', value: 'granny-smith' },
        { label: 'Pink Lady', value: 'pink-lady' },
      ]
    })()
  },
})
