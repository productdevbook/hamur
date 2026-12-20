<script setup lang="ts" generic="T extends string = string">
import { onMounted, type PropType } from "vue"
import { navigateTo, redirect, type RouteLocation } from "hamur/app"
import type { CheckedTarget, NavigateOptions } from "hamur/adapter"
import { plainState } from "../plain-state.ts"

const props = defineProps({
  to: { type: [String, Object] as PropType<CheckedTarget<T, false> | RouteLocation>, required: true },
  replace: Boolean,
  state: { type: Object as PropType<NavigateOptions["state"]> },
})

const target = props.to as string | RouteLocation
if (typeof window === "undefined") throw redirect<string>(target)
onMounted(() => void navigateTo<string>(target, { replace: props.replace, state: plainState(props.state) }))
</script>

<template></template>
