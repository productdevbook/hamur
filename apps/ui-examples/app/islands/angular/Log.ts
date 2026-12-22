import { Component, signal } from '@angular/core'
import {
  LogContent,
  LogItem,
  LogJumpToEnd,
  LogRoot,
  LogStatus,
  LogViewport,
} from '@hamur/ui-angular/log'

@Component({
  selector: 'log-example',
  imports: [LogRoot, LogViewport, LogContent, LogItem, LogJumpToEnd, LogStatus],
  template: `
    <div class="stack">
      <div
        hamurLogRoot
        class="log-box"
        announce="count"
        [labels]="labels"
        [following]="following()"
        (followingChange)="following.set($event.following)"
      >
        <div
          hamurLogViewport
          class="log-viewport log-mono"
          aria-label="Build output"
          renderBeforeHydration
        >
          <div hamurLogContent>
            @for (index of indexes(); track index) {
              <div hamurLogItem class="log-line">
                <span class="log-time">{{ time(index) }}</span> {{ steps[index % steps.length] }}
              </div>
            }
          </div>
        </div>
        <button hamurLogJumpToEnd class="button log-jump"></button>
        <div hamurLogStatus></div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="add()">Add 5 lines</button>
        <button type="button" class="button" (click)="following.set(!following())">
          {{ following() ? 'Pause' : 'Follow' }}
        </button>
      </div>
      <p class="muted">
        {{ indexes().length }} lines, {{ following() ? 'following the end' : 'paused' }}
      </p>
    </div>
  `,
})
export default class Example {
  steps = [
    'Resolving packages',
    'Restored 214 files from the cache of the previous run',
    'Compiling src',
    'Running tests',
    'Bundling for the browser',
    'Uploading the preview',
  ]
  labels = { added: (count: number) => (count === 1 ? '1 new line' : `${count} new lines`) }
  indexes = signal(Array.from({ length: 24 }, (_, index) => index))
  following = signal(true)

  time(index: number) {
    const minutes = String(Math.floor(index / 60)).padStart(2, '0')
    return `12:${minutes}:${String(index % 60).padStart(2, '0')}`
  }

  add() {
    this.indexes.update((current) =>
      Array.from({ length: current.length + 5 }, (_, index) => index),
    )
  }
}
