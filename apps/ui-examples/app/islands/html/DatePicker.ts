import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label>Due date</label></hamur-field-label>
  <hamur-date-picker locale="en-US" today="2026-11-07">
    <hamur-date-picker-control class="date-field date-picker-control">
      <hamur-date-picker-input class="date-field-input"></hamur-date-picker-input>
      <hamur-date-picker-clear><button class="date-field-clear">×</button></hamur-date-picker-clear>
      <hamur-date-picker-trigger><button class="date-picker-trigger"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" /></svg></button></hamur-date-picker-trigger>
    </hamur-date-picker-control>
    <hamur-date-picker-portal>
      <hamur-date-picker-positioner side-offset="8">
        <hamur-date-picker-popup class="popover date-picker-popup">
          <hamur-date-picker-calendar class="calendar">
          <div class="calendar-header">
            <hamur-calendar-prev-button><button class="calendar-nav">‹</button></hamur-calendar-prev-button>
            <hamur-calendar-heading class="calendar-heading"></hamur-calendar-heading>
            <hamur-calendar-next-button><button class="calendar-nav">›</button></hamur-calendar-next-button>
          </div>
          <hamur-calendar-grid><table class="calendar-grid"></table></hamur-calendar-grid>
          </hamur-date-picker-calendar>
          <hamur-date-picker-close><button class="button date-picker-close">Close</button></hamur-date-picker-close>
        </hamur-date-picker-popup>
      </hamur-date-picker-positioner>
    </hamur-date-picker-portal>
  </hamur-date-picker>
</hamur-field>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/date-picker')
      const document = webDocument(el)

      // The grids render their own rows inside the popup; the example's classes go on what they render.
      const CLASSES = {
        'calendar-header-cell': 'calendar-weekday',
        'calendar-cell': 'calendar-cell',
        'calendar-day': 'calendar-day',
      }
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of document.querySelectorAll(
            `hamur-date-picker-popup [data-slot="${slot}"]`,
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
