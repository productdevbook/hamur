import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field name="phone" class="field">
  <hamur-field-label><label for="phone">Phone number</label></hamur-field-label>
  <hamur-masked-input class="masked-input" mask="(999) 999-9999">
    <hamur-masked-input-control>
      <input id="phone" class="input masked-input-input" autocomplete="tel-national" />
    </hamur-masked-input-control>
    <hamur-masked-input-guide class="masked-input-guide"></hamur-masked-input-guide>
  </hamur-masked-input>
  <hamur-field-description class="muted">10 digits, area code first.</hamur-field-description>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/masked-input')
      const document = webDocument(el)

      // A function is not an attribute, so it is a property.
      document.querySelector('hamur-masked-input').normalizeValue = (text: string) =>
        text.replace(/^\+1\s*/, '')
    })()
  },
})
