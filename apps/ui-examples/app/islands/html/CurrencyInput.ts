import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field name="price" class="field">
  <hamur-field-label><label for="price">Price</label></hamur-field-label>
  <hamur-currency-input class="currency-input" currency="USD">
    <hamur-currency-input-control>
      <input id="price" class="input currency-input-input" autocomplete="transaction-amount" />
    </hamur-currency-input-control>
  </hamur-currency-input>
  <hamur-field-description class="muted">In US dollars.</hamur-field-description>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/currency-input')
      const document = webDocument(el)

      // The locale and the bounds are not attributes, so they are properties.
      Object.assign(document.querySelector('hamur-currency-input'), { locale: 'en-US', min: 0 })
    })()
  },
})
