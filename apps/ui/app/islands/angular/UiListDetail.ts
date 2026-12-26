import { Component } from '@angular/core'
import {
  ListDetail,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
} from '@hamur/ui/angular/list-detail/list-detail'

@Component({
  selector: 'ui-list-detail-demo',
  imports: [
    ListDetail,
    ListDetailList,
    ListDetailItem,
    ListDetailDetail,
    ListDetailTitle,
    ListDetailBack,
  ],
  template: `
    <div uiListDetail class="w-lg max-w-full" [value]="topic" (valueChange)="topic = $event.value">
      <div uiListDetailList>
        <button uiListDetailItem value="Drawing">Drawing</button>
        <button uiListDetailItem value="Pottery">Pottery</button>
      </div>
      <div uiListDetailDetail>
        <button uiListDetailBack>Back</button>
        <h2 uiListDetailTitle>{{ topic }}</h2>
        <p>{{ topic === 'Drawing' ? 'Monday' : 'Friday' }} at 10 am</p>
      </div>
    </div>
  `,
})
export default class Example {
  topic: string | null = 'Drawing'
}
