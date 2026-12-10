import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Display name</label></hamur-field-label>
  <hamur-editable class="editable" placeholder="Add a display name">
    <hamur-editable-preview class="editable-preview"></hamur-editable-preview>
    <hamur-editable-input><input class="editable-input" /></hamur-editable-input>
  </hamur-editable>
  <hamur-field-description class="muted"
    >Press the name to edit it; Enter saves and Escape cancels.</hamur-field-description
  >
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/editable')
      const document = webDocument(el)

      // The value is a property, set before the element upgrades.
      document.querySelector('hamur-editable').value = 'Ada Lovelace'
    })()
  },
})
