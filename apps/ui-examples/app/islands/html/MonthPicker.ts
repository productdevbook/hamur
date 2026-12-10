import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Statement month</label></hamur-field-label>
  <hamur-month-picker locale="en-US" today="2026-11-07">
    <hamur-month-picker-control class="date-field date-picker-control">
      <hamur-month-picker-input class="date-field-input"></hamur-month-picker-input>
      <hamur-month-picker-clear><button class="date-field-clear">×</button></hamur-month-picker-clear>
      <hamur-month-picker-trigger><button class="date-picker-trigger"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" /></svg></button></hamur-month-picker-trigger>
    </hamur-month-picker-control>
    <hamur-month-picker-portal>
      <hamur-month-picker-positioner side-offset="8">
        <hamur-month-picker-popup class="popover date-picker-popup">
          <hamur-month-picker-calendar class="calendar">
          <div class="calendar-header">
            <hamur-calendar-prev-button><button class="calendar-nav">‹</button></hamur-calendar-prev-button>
            <hamur-calendar-heading class="calendar-heading"></hamur-calendar-heading>
            <hamur-calendar-next-button><button class="calendar-nav">›</button></hamur-calendar-next-button>
          </div>
          <hamur-calendar-month-grid><table class="calendar-grid"></table></hamur-calendar-month-grid>
          <hamur-calendar-year-grid><table class="calendar-grid"></table></hamur-calendar-year-grid>
          </hamur-month-picker-calendar>
          <hamur-month-picker-close><button class="button date-picker-close">Close</button></hamur-month-picker-close>
        </hamur-month-picker-popup>
      </hamur-month-picker-positioner>
    </hamur-month-picker-portal>
  </hamur-month-picker>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/month-picker')
      const document = webDocument(el)

      // The grids render their own rows inside the popup; the example's classes go on what they render.
      const CLASSES = {
        'month-calendar-cell': 'calendar-cell calendar-period-cell',
        'month-calendar-month': 'calendar-period',
        'month-calendar-year': 'calendar-period',
      }
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of document.querySelectorAll(
            `hamur-month-picker-popup [data-slot="${slot}"]`,
          ))
            part.classList.add(...names.split(' '))
      }
      new MutationObserver(style).observe(document.body, {
        subtree: true,
        childList: true,
        attributeFilter: ['data-slot'],
      })
      style()
    })()
  },
})
