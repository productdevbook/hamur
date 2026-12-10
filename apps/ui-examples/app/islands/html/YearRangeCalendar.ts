import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-year-range-calendar
  class="calendar"
  locale="en-US"
  today="2026-11-07"
  aria-label="Model years"
>
  <div class="calendar-header">
    <hamur-year-range-calendar-prev-button
      ><button class="calendar-nav">‹</button></hamur-year-range-calendar-prev-button
    >
    <hamur-year-range-calendar-heading class="calendar-heading"></hamur-year-range-calendar-heading>
    <hamur-year-range-calendar-next-button
      ><button class="calendar-nav">›</button></hamur-year-range-calendar-next-button
    >
  </div>
  <hamur-year-range-calendar-year-grid
    ><table class="calendar-grid"></table
  ></hamur-year-range-calendar-year-grid>
</hamur-year-range-calendar>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/year-range-calendar')
      const document = webDocument(el)

      // The grid renders its own rows; the example's classes go on the elements it renders.
      const CLASSES = {
        'year-range-calendar-cell': 'calendar-cell calendar-period-cell',
        'year-range-calendar-year': 'calendar-period',
      }
      const root = document.querySelector('hamur-year-range-calendar')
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
      root.value = { start: '2021', end: '2024' }
    })()
  },
})
