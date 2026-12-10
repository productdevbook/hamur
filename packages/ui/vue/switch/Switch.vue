<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Switch as SwitchPrimitive } from '@hamur/ui-vue/switch'
import { switchClassName, switchThumbClassName } from '../../styles/switch.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; size?: 'sm' | 'default' }>(),
  { size: 'default' },
)
</script>

<template>
  <SwitchPrimitive.Root
    data-slot="switch"
    :data-size="size"
    :class="cn(switchClassName, props.class)"
  >
    <SwitchPrimitive.Thumb data-slot="switch-thumb" :class="switchThumbClassName" />
  </SwitchPrimitive.Root>
</template>
