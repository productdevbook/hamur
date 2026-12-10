import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-field name="expiry" class="field">
  <hamur-field-label><label>Expiry date</label></hamur-field-label>
  <hamur-month-field
    class="date-field"
    locale="en-US"
    today="2026-11-07"
    min="2026-11"
    auto-complete="cc-exp"
  >
    <hamur-month-field-input class="date-field-input"></hamur-month-field-input>
    <hamur-month-field-clear><button class="date-field-clear">×</button></hamur-month-field-clear>
  </hamur-month-field>
  <hamur-field-description class="muted"
    >The month and year printed on the card.</hamur-field-description
  >
</hamur-field>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/month-field')
    })()
  },
})
