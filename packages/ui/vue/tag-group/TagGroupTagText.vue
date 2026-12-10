<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { TagGroup as TagGroupPrimitive } from '@hamur/ui-vue/tag-group'
import { tagGroupTagTextClassName } from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: without a default slot it writes the tag's value.
const element = () =>
  h(
    TagGroupPrimitive.TagText,
    {
      'data-slot': 'tag-group-tag-text',
      ...attrs,
      class: cn(tagGroupTagTextClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
