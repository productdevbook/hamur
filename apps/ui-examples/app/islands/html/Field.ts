import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-field name="email" class="field" validation-mode="onBlur">
  <hamur-field-label><label>Email</label></hamur-field-label>
  <hamur-input>
    <input class="input" type="email" required placeholder="name@example.com" />
  </hamur-input>
  <hamur-field-description class="muted">We never share your address.</hamur-field-description>
  <hamur-field-error class="error"></hamur-field-error>
</hamur-field>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/input')
    })()
  },
})
