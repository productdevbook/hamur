<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ListDetail as ListDetailPrimitive } from '@hamur/ui-vue/list-detail'
import { listDetailBackClassName } from '../../styles/list-detail.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListDetailPrimitive.Back
    data-slot="list-detail-back"
    :class="cn(listDetailBackClassName, props.class)"
  >
    <slot />
  </ListDetailPrimitive.Back>
</template>
