<script lang="ts">
  import {
    ListDetail,
    ListDetailList,
    ListDetailItem,
    ListDetailDetail,
    ListDetailTitle,
    ListDetailBack,
  } from '@hamur/ui/svelte/list-detail/index.js'
  let topic = $state<string | null>('Drawing')
</script>

<ListDetail class="w-lg max-w-full" value={topic} onValueChange={value => topic = value}>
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
