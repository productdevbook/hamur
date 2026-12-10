import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render:
    () => `<hamur-range-calendar class="calendar" locale="en-US" today="2026-11-07" aria-label="Stay">
  <div class="calendar-header">
    <hamur-range-calendar-prev-button
      ><button class="calendar-nav">‹</button></hamur-range-calendar-prev-button
    >
    <hamur-range-calendar-heading class="calendar-heading"></hamur-range-calendar-heading>
    <hamur-range-calendar-next-button
      ><button class="calendar-nav">›</button></hamur-range-calendar-next-button
    >
  </div>
  <hamur-range-calendar-grid><table class="calendar-grid"></table></hamur-range-calendar-grid>
</hamur-range-calendar>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/range-calendar')
      const document = webDocument(el)

      // The grid renders its own rows; the example's classes go on the elements it renders.
      const CLASSES = {
        'range-calendar-header-cell': 'calendar-weekday',
        'range-calendar-cell': 'calendar-cell',
        'range-calendar-day': 'calendar-day',
      }
      const root = document.querySelector('hamur-range-calendar')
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
      root.value = { start: '2026-11-10', end: '2026-11-13' }
    })()
  },
})
