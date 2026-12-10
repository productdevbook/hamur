<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { inputGroupAddonVariants } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    align?: VariantProps<typeof inputGroupAddonVariants>['align']
  }>(),
  { align: 'inline-start' },
)
</script>

<!-- Unlike shadcn's, the addon does not focus the input when clicked: these files hold markup only,
no event handlers of their own. Wrap the group in a <label> to get the same click target. -->
<template>
  <div
    role="group"
    data-slot="input-group-addon"
    :data-align="align"
    :class="cn(inputGroupAddonVariants({ align }), props.class)"
  >
    <slot />
  </div>
</template>
