import { Component, DestroyRef, inject, signal } from '@angular/core'
import {
  LogContent,
  LogItem,
  LogJumpToEnd,
  LogRoot,
  LogStatus,
  LogViewport,
} from '@hamur/ui-angular/log'

const requests = ['GET /', 'GET /assets/app.js', 'POST /api/session', 'GET /api/projects']
const lines = Array.from({ length: 60 }, (_, index) => {
  const status = index % 11 === 10 ? 500 : index % 7 === 6 ? 404 : 200
  return `${requests[index % requests.length]} ${status} in ${8 + ((index * 13) % 90)} ms`
})

function highlight(root: Element | null, query: string) {
  const ranges: Range[] = []
  const needle = query.trim().toLowerCase()
  if (root && needle) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent!.toLowerCase()
      for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) {
        const found = new Range()
        found.setStart(node, at)
        found.setEnd(node, at + needle.length)
        ranges.push(found)
      }
    }
  }
  CSS.highlights?.set('log-search', new Highlight(...ranges))
  return ranges.length
}

@Component({
  selector: 'log-search-example',
  imports: [LogRoot, LogViewport, LogContent, LogItem, LogJumpToEnd, LogStatus],
  template: `
    <div class="stack">
      <input
        #input
        type="search"
        class="log-input"
        aria-label="Highlight"
        placeholder="Highlight, for example 500"
        (input)="search(box, input.value)"
      />
      <div #box>
        <div hamurLogRoot class="log-box" announce="count">
          <div
            hamurLogViewport
            class="log-viewport log-mono log-numbered"
            aria-label="Server requests"
          >
            <div hamurLogContent>
              @for (line of lines; track $index) {
                <div hamurLogItem class="log-line">{{ line }}</div>
              }
            </div>
          </div>
          <button hamurLogJumpToEnd class="button log-jump"></button>
          <div hamurLogStatus></div>
        </div>
      </div>
      <p class="muted">{{ matches() }} matches</p>
    </div>
  `,
})
export default class Example {
  lines = lines
  matches = signal(0)

  constructor() {
    inject(DestroyRef).onDestroy(() => globalThis.CSS?.highlights?.delete('log-search'))
  }

  search(box: HTMLElement, query: string) {
    this.matches.set(highlight(box, query))
  }
}
