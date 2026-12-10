<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { commandClassName } from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'

// shadcn's names over Base UI's Autocomplete with its list inline (`inline` and `open`), in place
// of cmdk. Filtering and the keyboard are the Autocomplete's: pass the items (or groups of items,
// `{ value, items }`) to `Command` and render them with `CommandList`'s `item` slot.
// `auto-highlight="always"` keeps an item highlighted, as cmdk keeps one selected. `items`,
// `v-model:value` and every Base UI prop fall through to the root, which renders no element, so
// `class` styles the `<div>` inside it.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The Autocomplete root's prop type resolves to `never`, so its props go through `v-bind`.
const root = { inline: true, open: true, autoHighlight: 'always' } as unknown as Record<
  string,
  never
>
</script>

<template>
  <AutocompletePrimitive.Root v-bind="root">
    <div data-slot="command" :class="cn(commandClassName, props.class)">
      <slot />
    </div>
  </AutocompletePrimitive.Root>
</template>
