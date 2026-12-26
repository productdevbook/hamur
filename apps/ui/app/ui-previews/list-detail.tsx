import { useState } from 'react'
import {
  ListDetail,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
} from '@hamur/ui/react/list-detail'

export default function ListDetailDemo() {
  const [topic, setTopic] = useState<string | null>('Drawing')
  return (
    <ListDetail className="w-lg max-w-full" value={topic} onValueChange={setTopic}>
      <ListDetailList>
        <ListDetailItem value="Drawing">Drawing</ListDetailItem>
        <ListDetailItem value="Pottery">Pottery</ListDetailItem>
      </ListDetailList>
      <ListDetailDetail>
        <ListDetailBack>Back</ListDetailBack>
        <ListDetailTitle>{topic}</ListDetailTitle>
        <p>{topic === 'Drawing' ? 'Monday' : 'Friday'} at 10 am</p>
      </ListDetailDetail>
    </ListDetail>
  )
}
