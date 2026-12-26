import { Component } from '@angular/core'
import {
  Log,
  LogContent,
  LogItem,
  LogJumpToEnd,
  LogStatus,
  LogViewport,
} from '@hamur/ui/angular/log/log'

@Component({
  selector: 'ui-log-demo',
  imports: [Log, LogContent, LogItem, LogJumpToEnd, LogStatus, LogViewport],
  template: `
    <div uiLog class="w-96 max-w-full">
      <div uiLogViewport aria-label="Build output">
        <div uiLogContent>
          <div uiLogItem>09:10:01 Reading configuration</div>
          <div uiLogItem>09:10:02 Restoring cache</div>
          <div uiLogItem>09:10:03 Found 84 entries</div>
          <div uiLogItem>09:10:04 Compiling routes</div>
          <div uiLogItem>09:10:08 Checking links</div>
          <div uiLogItem>09:10:09 Rendering 12 pages</div>
          <div uiLogItem>09:10:11 Copying images</div>
          <div uiLogItem>09:10:12 Writing sitemap</div>
          <div uiLogItem>09:10:14 Uploading preview</div>
          <div uiLogItem class="font-semibold">09:10:15 Preview ready</div>
        </div>
      </div>
      <button uiLogJumpToEnd></button>
      <div uiLogStatus></div>
    </div>
  `,
})
export default class Example {}
