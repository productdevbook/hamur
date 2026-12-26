<script setup lang="ts">
import { ref } from 'vue'
import {
  ListDetail,
  ListDetailList,
  ListDetailItem,
  ListDetailDetail,
  ListDetailTitle,
  ListDetailBack,
} from '@hamur/ui/vue/list-detail'
const topic = ref<string | null>('Drawing')
</script>

<template>
  <ListDetail class="w-lg max-w-full" v-model:value="topic">
    <ListDetailList>
      <ListDetailItem value="Drawing">Drawing</ListDetailItem>
      <ListDetailItem value="Pottery">Pottery</ListDetailItem>
    </ListDetailList>
    <ListDetailDetail>
      <ListDetailBack>Back</ListDetailBack>
      <ListDetailTitle>{{ topic }}</ListDetailTitle>
      <p>{{ topic === 'Drawing' ? 'Monday' : 'Friday' }} at 10 am</p>
    </ListDetailDetail>
  </ListDetail>
</template>
