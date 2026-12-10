import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Graduation year</label></hamur-field-label>
  <hamur-year-picker locale="en-US" today="2026-11-07">
    <hamur-year-picker-control class="date-field date-picker-control">
      <hamur-year-picker-input class="date-field-input"></hamur-year-picker-input>
      <hamur-year-picker-clear><button class="date-field-clear">×</button></hamur-year-picker-clear>
      <hamur-year-picker-trigger><button class="date-picker-trigger"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" /></svg></button></hamur-year-picker-trigger>
    </hamur-year-picker-control>
    <hamur-year-picker-portal>
      <hamur-year-picker-positioner side-offset="8">
        <hamur-year-picker-popup class="popover date-picker-popup">
          <hamur-year-picker-calendar class="calendar">
          <div class="calendar-header">
            <hamur-calendar-prev-button><button class="calendar-nav">‹</button></hamur-calendar-prev-button>
            <hamur-calendar-heading class="calendar-heading"></hamur-calendar-heading>
            <hamur-calendar-next-button><button class="calendar-nav">›</button></hamur-calendar-next-button>
          </div>
          <hamur-calendar-year-grid><table class="calendar-grid"></table></hamur-calendar-year-grid>
          </hamur-year-picker-calendar>
          <hamur-year-picker-close><button class="button date-picker-close">Close</button></hamur-year-picker-close>
        </hamur-year-picker-popup>
      </hamur-year-picker-positioner>
    </hamur-year-picker-portal>
  </hamur-year-picker>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/year-picker')
      const document = webDocument(el)

      // The grids render their own rows inside the popup; the example's classes go on what they render.
      const CLASSES = {
        'year-calendar-cell': 'calendar-cell calendar-period-cell',
        'year-calendar-year': 'calendar-period',
      }
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of document.querySelectorAll(
            `hamur-year-picker-popup [data-slot="${slot}"]`,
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
