import { Component, signal } from '@angular/core'
import {
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from '@hamur/ui-angular/collapsible'
import {
  LogContent,
  LogItem,
  LogJumpToEnd,
  LogRoot,
  LogStatus,
  LogViewport,
} from '@hamur/ui-angular/log'

@Component({
  selector: 'log-groups-example',
  imports: [
    CollapsibleRoot,
    CollapsibleTrigger,
    CollapsiblePanel,
    LogRoot,
    LogViewport,
    LogContent,
    LogItem,
    LogJumpToEnd,
    LogStatus,
  ],
  template: `
    <div class="stack">
      <div hamurLogRoot class="log-box" announce="count">
        <div hamurLogViewport class="log-viewport log-mono" aria-label="Job output">
          <div hamurLogContent>
            <div hamurCollapsibleRoot [defaultOpen]="true">
              <button hamurCollapsibleTrigger class="log-group">Install</button>
              <div hamurCollapsiblePanel [hiddenUntilFound]="true">
                @for (line of install; track line) {
                  <div hamurLogItem class="log-line">{{ line }}</div>
                }
              </div>
            </div>
            <div hamurCollapsibleRoot [defaultOpen]="true">
              <button hamurCollapsibleTrigger class="log-group">Test</button>
              <div hamurCollapsiblePanel [hiddenUntilFound]="true">
                @for (index of tests(); track index) {
                  <div hamurLogItem class="log-line">Test {{ index }} of 40 passed</div>
                }
              </div>
            </div>
          </div>
        </div>
        <button hamurLogJumpToEnd class="button log-jump"></button>
        <div hamurLogStatus></div>
      </div>
      <button type="button" class="button" (click)="add()">Add a test line</button>
    </div>
  `,
})
export default class Example {
  install = Array.from({ length: 16 }, (_, index) => `Downloaded package ${index + 1} of 16`)
  tests = signal(Array.from({ length: 12 }, (_, index) => index + 1))

  add() {
    this.tests.update((current) => [...current, current.length + 1])
  }
}
