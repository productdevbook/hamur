import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-year-calendar
  class="calendar"
  locale="en-US"
  today="2026-11-07"
  aria-label="Graduation year"
  value="2026"
>
  <div class="calendar-header">
    <hamur-year-calendar-prev-button
      ><button class="calendar-nav">‹</button></hamur-year-calendar-prev-button
    >
    <hamur-year-calendar-heading class="calendar-heading"></hamur-year-calendar-heading>
    <hamur-year-calendar-next-button
      ><button class="calendar-nav">›</button></hamur-year-calendar-next-button
    >
  </div>
  <hamur-year-calendar-year-grid
    ><table class="calendar-grid"></table
  ></hamur-year-calendar-year-grid>
</hamur-year-calendar>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/year-calendar')
      const document = webDocument(el)

      // The grid renders its own rows; the example's classes go on the elements it renders.
      const CLASSES = {
        'year-calendar-cell': 'calendar-cell calendar-period-cell',
        'year-calendar-year': 'calendar-period',
      }
      const root = document.querySelector('hamur-year-calendar')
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
    })()
  },
})
