import { Component, signal } from '@angular/core'
import { Splitter, type SplitterValueChangeEvent } from '@hamur/ui-angular/splitter'

const COOKIE = 'splitter-layout'

// An app reads the cookie on the server and passes it as defaultValue; the showcase has no server.
function readLayout(): Record<string, number> | undefined {
  if (typeof document === 'undefined') return undefined
  const entry = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE}=`))
  if (!entry) return undefined
  try {
    return JSON.parse(decodeURIComponent(entry.slice(COOKIE.length + 1)))
  } catch {
    return undefined
  }
}

function writeLayout(value: Record<string, number>) {
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(value))}; path=/; max-age=31536000; samesite=lax`
}

@Component({
  selector: 'splitter-persist-example',
  imports: [Splitter],
  template: `
    <div class="stack splitter-example">
      <div
        hamurSplitterRoot
        class="splitter"
        [defaultValue]="initial ?? { list: 40, reader: 60 }"
        (valueCommitted)="onValueCommitted($event)"
      >
        <div
          hamurSplitterPanel
          value="list"
          aria-label="List"
          [minSize]="25"
          class="splitter-panel"
        >
          <div class="splitter-pane">
            <p class="splitter-pane-title">List</p>
          </div>
        </div>
        <div hamurSplitterSeparator class="splitter-separator"></div>
        <div
          hamurSplitterPanel
          value="reader"
          aria-label="Reader"
          [minSize]="25"
          class="splitter-panel"
        >
          <div class="splitter-pane">
            <p class="splitter-pane-title">Reader</p>
            <p class="muted">Resize, then reload the page: the layout comes back.</p>
          </div>
        </div>
      </div>
      <p class="muted">{{ savedText() }}</p>
    </div>
  `,
})
export default class Example {
  initial = readLayout()
  saved = signal(this.initial)
  savedText() {
    const saved = this.saved()
    return saved
      ? `Saved ${Math.round(saved['list'])} / ${Math.round(saved['reader'])}`
      : 'Nothing saved yet'
  }
  onValueCommitted(event: SplitterValueChangeEvent) {
    writeLayout(event.value)
    this.saved.set(event.value)
  }
}
