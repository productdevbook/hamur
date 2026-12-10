import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-field name="message" class="field">
  <hamur-field-label><label for="message">Message</label></hamur-field-label>
  <hamur-textarea-autosize min-rows="2" max-rows="6">
    <textarea id="message" class="textarea-autosize" placeholder="Write a message"></textarea>
  </hamur-textarea-autosize>
  <hamur-field-description class="muted"
    >Grows from 2 to 6 lines, then scrolls.</hamur-field-description
  >
</hamur-field>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/textarea-autosize')
    })()
  },
})
