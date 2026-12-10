<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Listbox as ListboxPrimitive } from '@hamur/ui-vue/listbox'
import { listboxItemClassName } from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <ListboxPrimitive.Item
    data-slot="listbox-item"
    :value="props.value"
    :class="cn(listboxItemClassName, props.class)"
  >
    <slot />
  </ListboxPrimitive.Item>
</template>
