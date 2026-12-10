<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SearchField as SearchFieldPrimitive } from '@hamur/ui-vue/search-field'
import { searchFieldClassName } from '../../styles/search-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SearchFieldPrimitive.Root
    data-slot="search-field"
    :class="cn(searchFieldClassName, props.class)"
  >
    <slot />
  </SearchFieldPrimitive.Root>
</template>
