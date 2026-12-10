<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { contextMenuSubContentClassName } from '../../styles/context-menu.ts'
import ContextMenuContent from './ContextMenuContent.vue'

// As base-vega's: `class` replaces the sub-menu's `shadow-lg` rather than joining it, and the
// positioning props fall through to ContextMenuContent, with `side` right.
// `class` defaults to `undefined`: its type allows `false`, so Vue would cast an absent one to it.
const props = withDefaults(defineProps<{ class?: HTMLAttributes['class'] }>(), {
  class: undefined,
})
</script>

<template>
  <ContextMenuContent
    data-slot="context-menu-sub-content"
    :class="props.class ?? contextMenuSubContentClassName"
    side="right"
  >
    <slot />
  </ContextMenuContent>
</template>
