<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import {
  commandInputClassName,
  commandInputGroupClassName,
  commandInputIconClassName,
  commandInputWrapperClassName,
} from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'
import { InputGroup, InputGroupAddon } from '../input-group'

// `class` and every other attribute go to the Base UI input, as React's `className` and props do.
defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="command-input-wrapper" :class="commandInputWrapperClassName">
    <InputGroup :class="commandInputGroupClassName">
      <AutocompletePrimitive.Input
        v-bind="$attrs"
        data-slot="command-input"
        :class="cn(commandInputClassName, props.class)"
      />
      <InputGroupAddon>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          :class="commandInputIconClassName"
        >
          <path d="m21 21-4.34-4.34" />
          <circle cx="11" cy="11" r="8" />
        </svg>
      </InputGroupAddon>
    </InputGroup>
  </div>
</template>
