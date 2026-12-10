import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-field name="born" class="field">
  <hamur-field-label><label>Birth year</label></hamur-field-label>
  <hamur-year-field
    class="date-field"
    locale="en-US"
    today="2026-11-07"
    max="2026"
    auto-complete="bday"
  >
    <hamur-year-field-input class="date-field-input"></hamur-year-field-input>
    <hamur-year-field-clear><button class="date-field-clear">×</button></hamur-year-field-clear>
  </hamur-year-field>
</hamur-field>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/year-field')
    })()
  },
})
