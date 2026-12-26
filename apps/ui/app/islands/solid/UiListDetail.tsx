import { createSignal } from 'solid-js'
import {
  ListDetail,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
} from '@hamur/ui/solid/list-detail'

export default function ListDetailDemo() {
  const [topic, setTopic] = createSignal<string | null>('Drawing')
  return (
    <ListDetail class="w-lg max-w-full" value={topic()} onValueChange={(value) => setTopic(value)}>
      <ListDetailList>
        <ListDetailItem value="Drawing">Drawing</ListDetailItem>
        <ListDetailItem value="Pottery">Pottery</ListDetailItem>
      </ListDetailList>
      <ListDetailDetail>
        <ListDetailBack>Back</ListDetailBack>
        <ListDetailTitle>{topic()}</ListDetailTitle>
        <p>{topic() === 'Drawing' ? 'Monday' : 'Friday'} at 10 am</p>
      </ListDetailDetail>
    </ListDetail>
  )
}
