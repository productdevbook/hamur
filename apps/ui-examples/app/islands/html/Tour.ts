import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="tour-page">
  <div class="tour-toolbar">
    <button id="tour-new-file" type="button" class="button">New file</button>
    <input
      id="tour-search"
      class="input tour-search"
      aria-label="Search files"
      placeholder="Search files"
    />
  </div>
  <section id="tour-settings" class="tour-settings" aria-label="Settings">
    <label class="row"><input type="checkbox" checked /> Autosave</label>
    <label class="row"><input type="checkbox" /> Share with my team</label>
  </section>
  <hamur-tour id="tour">
    <hamur-tour-trigger>
      <button type="button" class="button">Take the tour</button>
    </hamur-tour-trigger>
    <hamur-tour-portal>
      <hamur-tour-backdrop class="backdrop"></hamur-tour-backdrop>
      <hamur-tour-spotlight class="tour-spotlight"></hamur-tour-spotlight>
      <hamur-tour-positioner class="tour-positioner">
        <hamur-tour-popup class="popover tour-popup">
          <hamur-tour-arrow class="arrow"></hamur-tour-arrow>
          <div class="tour-head">
            <hamur-tour-progress class="tour-progress"></hamur-tour-progress>
            <hamur-tour-close>
              <button type="button" class="tour-close" aria-label="Close tour">
                <svg class="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </hamur-tour-close>
          </div>
          <hamur-tour-title id="tour-title" class="popover-title"></hamur-tour-title>
          <hamur-tour-description id="tour-description" class="muted"></hamur-tour-description>
          <div class="tour-footer">
            <hamur-tour-skip><button type="button" class="tour-skip"></button></hamur-tour-skip>
            <hamur-tour-previous><button type="button" class="button"></button></hamur-tour-previous>
            <hamur-tour-next><button type="button" class="button"></button></hamur-tour-next>
          </div>
        </hamur-tour-popup>
      </hamur-tour-positioner>
    </hamur-tour-portal>
  </hamur-tour>
</div>

<style>
  hamur-tour-popup,
  hamur-tour-title,
  hamur-tour-description {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/tour')
      const document = webDocument(el)

      const steps = [
        {
          id: 'new-file',
          target: '#tour-new-file',
          data: { title: 'Create a file', body: 'Start a blank document from the toolbar.' },
        },
        {
          id: 'search',
          target: '#tour-search',
          data: { title: 'Find anything', body: 'Search file names and their contents.' },
        },
        {
          id: 'settings',
          target: '#tour-settings',
          side: 'top',
          data: { title: 'Your settings', body: 'Turn autosave and sharing on or off here.' },
        },
      ]
      const tour = document.querySelector('#tour')
      tour.steps = steps
      // The title and the description are markup the page fills from the step it moves to; the portal
      // has moved them to the body.
      tour.addEventListener('stepchange', (event) => {
        const step = steps.find((candidate) => candidate.id === event.detail.value)
        document.querySelector('#tour-title').textContent = step?.data.title ?? ''
        document.querySelector('#tour-description').textContent = step?.data.body ?? ''
      })
    })()
  },
})
