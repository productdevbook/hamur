import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Due date</label></hamur-field-label>
  <hamur-date-field class="date-field" locale="en-US" today="2026-11-07">
    <hamur-date-field-input class="date-field-input"></hamur-date-field-input>
    <hamur-date-field-clear><button class="date-field-clear">×</button></hamur-date-field-clear>
  </hamur-date-field>
</hamur-field>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/date-field')
    })()
  },
})
