<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Listbox as ListboxPrimitive } from '@hamur/ui-vue/listbox'
import { listboxSeparatorClassName } from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListboxPrimitive.Separator
    data-slot="listbox-separator"
    :class="cn(listboxSeparatorClassName, props.class)"
  >
    <slot />
  </ListboxPrimitive.Separator>
</template>
