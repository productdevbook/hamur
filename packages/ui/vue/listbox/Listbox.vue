<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Listbox as ListboxPrimitive } from '@hamur/ui-vue/listbox'
import { listboxClassName } from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/listbox.md).
// `v-model:value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListboxPrimitive.Root data-slot="listbox" :class="cn(listboxClassName, props.class)">
    <slot />
  </ListboxPrimitive.Root>
</template>
