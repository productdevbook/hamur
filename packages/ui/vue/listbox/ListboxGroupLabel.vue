<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Listbox as ListboxPrimitive } from '@hamur/ui-vue/listbox'
import { listboxGroupLabelClassName } from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListboxPrimitive.GroupLabel
    data-slot="listbox-group-label"
    :class="cn(listboxGroupLabelClassName, props.class)"
  >
    <slot />
  </ListboxPrimitive.GroupLabel>
</template>
