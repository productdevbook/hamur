<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SearchField as SearchFieldPrimitive } from '@hamur/ui-vue/search-field'
import { searchFieldInputClassName } from '../../styles/search-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SearchFieldPrimitive.Input
    data-slot="search-field-input"
    :class="cn(searchFieldInputClassName, props.class)"
  />
</template>
