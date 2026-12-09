<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useTemplateRef } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxChipsClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The chips element as `$el`, for `<ComboboxChips ref="anchor">` (`useComboboxAnchor`): the Vue
// form of React forwarding its ref. The Base UI part renders a fragment, so this component's own
// `$el` would be its first node, not the chips; the part exposes the chips element as its `$el`.
const chips = useTemplateRef<{ $el: HTMLElement | null }>('chips')
defineExpose({
  get $el() {
    return chips.value?.$el ?? null
  },
})
</script>

<template>
  <ComboboxPrimitive.Chips
    ref="chips"
    data-slot="combobox-chips"
    :class="cn(comboboxChipsClassName, props.class)"
  >
    <slot />
  </ComboboxPrimitive.Chips>
</template>
