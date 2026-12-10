import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-virtualizer
    class="virtualizer-list"
    id="build-log"
    style="height: 280px"
    role="list"
    aria-label="Build log"
    tabindex="0"
  >
    <template>
      <div role="listitem" class="virtualizer-row">
        <span class="virtualizer-row-meta"></span>
        <span class="virtualizer-row-message"></span>
        <span class="virtualizer-row-meta virtualizer-row-took"></span>
      </div>
    </template>
  </hamur-virtualizer>
  <p class="muted" id="build-log-range">Rendered rows 1 to 15 of 10,000</p>
</div>

<style>
  hamur-virtualizer {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/virtualizer')
      const document = webDocument(el)

      const levels = ['info', 'warn', 'info', 'error']
      const messages = [
        'Build started',
        'Restored 214 files from the cache of the previous run',
        'Tests passed',
        'The bundle grew by 1.2 kB; the largest chunk is still the date picker, which pulls in its calendar grid and the locale tables',
        'Deployed the preview',
        'Retrying the upload after a timeout from the storage service, attempt 2 of 3',
        'Lint found no problems',
      ]
      const log = document.querySelector('#build-log')
      const range = document.querySelector('#build-log-range')

      // The items, the size estimate and the callbacks are properties; each rendered row is a copy of
      // the template that `renderItem` fills.
      log.estimatedItemHeight = 52
      log.renderItem = (row: HTMLElement, item: number) => {
        const [meta, message, took] = [...row.children] as HTMLElement[]
        meta.textContent = `#${item} · ${levels[item % levels.length]}`
        message.textContent = messages[item % messages.length]
        took.textContent = item % 3 === 0 ? `Took ${(item % 90) + 10} ms` : ''
        took.hidden = item % 3 !== 0
      }
      log.onRangeChange = ({ start, end }: { start: number; end: number }) => {
        range.textContent = `Rendered rows ${start + 1} to ${end} of 10,000`
      }
      log.items = Array.from({ length: 10000 }, (_, index) => index + 1)
    })()
  },
})
