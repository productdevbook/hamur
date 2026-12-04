<script setup lang="ts" generic="T extends string = string">
import { onMounted, type PropType } from "vue"
import { navigateTo, redirect, type RouteLocation } from "hamur/app"
import type { CheckedTarget } from "hamur/adapter"

const props = defineProps({
  to: { type: [String, Object] as PropType<CheckedTarget<T, false> | RouteLocation>, required: true },
  replace: Boolean,
})

const target = props.to as string | RouteLocation
if (typeof window === "undefined") throw redirect<string>(target)
onMounted(() => void navigateTo<string>(target, { replace: props.replace }))
</script>

<template></template>
