<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxInputClassName, comboboxInputTriggerClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '../input-group'
import ComboboxClear from './ComboboxClear.vue'
import ComboboxTrigger from './ComboboxTrigger.vue'

// `class` styles the input group; every other attribute goes to the Base UI input.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    disabled?: boolean
    triggerLabel?: string
    showTrigger?: boolean
    showClear?: boolean
  }>(),
  { disabled: false, showTrigger: true, triggerLabel: 'Show options', showClear: false },
)

const input = () => h(InputGroupInput, { disabled: props.disabled })
const trigger = h(ComboboxTrigger)
</script>

<template>
  <InputGroup :class="cn(comboboxInputClassName, props.class)">
    <ComboboxPrimitive.Input data-slot="input-group-control" :render="input()" v-bind="$attrs" />
    <InputGroupAddon align="inline-end">
      <InputGroupButton
        v-if="showTrigger"
        size="icon-xs"
        variant="ghost"
        :render="trigger"
        :aria-label="triggerLabel"
        data-slot="input-group-button"
        :class="comboboxInputTriggerClassName"
        :disabled="disabled"
      />
      <ComboboxClear v-if="showClear" :disabled="disabled" />
    </InputGroupAddon>
    <slot />
  </InputGroup>
</template>
