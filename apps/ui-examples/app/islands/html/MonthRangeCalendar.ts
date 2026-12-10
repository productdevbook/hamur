import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render:
    () => `<hamur-month-range-calendar class="calendar" locale="en-US" today="2026-11-07" aria-label="Lease">
  <div class="calendar-header">
    <hamur-month-range-calendar-prev-button
      ><button class="calendar-nav">‹</button></hamur-month-range-calendar-prev-button
    >
    <hamur-month-range-calendar-heading
      class="calendar-heading"
    ></hamur-month-range-calendar-heading>
    <hamur-month-range-calendar-next-button
      ><button class="calendar-nav">›</button></hamur-month-range-calendar-next-button
    >
  </div>
  <hamur-month-range-calendar-month-grid
    ><table class="calendar-grid"></table
  ></hamur-month-range-calendar-month-grid>
</hamur-month-range-calendar>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/month-range-calendar')
      const document = webDocument(el)

      // The grid renders its own rows; the example's classes go on the elements it renders.
      const CLASSES = {
        'month-range-calendar-cell': 'calendar-cell calendar-period-cell',
        'month-range-calendar-month': 'calendar-period',
      }
      const root = document.querySelector('hamur-month-range-calendar')
      const style = () => {
        for (const [slot, names] of Object.entries(CLASSES))
          for (const part of root.querySelectorAll(`[data-slot="${slot}"]`))
            part.classList.add(...names.split(' '))
      }
      new MutationObserver(style).observe(root, {
        subtree: true,
        childList: true,
        attributeFilter: ['data-slot'],
      })
      style()

      // A range is a property: an object has no attribute spelling.
      root.value = { start: '2026-03', end: '2026-06' }
    })()
  },
})
