import { useHead } from "@hamur/adapter-vue"
import { useNuxtApp as useSharedApp, useRuntimeHook as useSharedHook } from "@nuxt/ui/runtime/vue/stubs/base.js"

export * from "@nuxt/ui/runtime/vue/stubs/base.js"
export { clearError, useCookie, useHead, useRoute, useRouter, useState } from "@hamur/adapter-vue"
export { useColorMode } from "../composables/useColorMode.ts"

export const injectHead = () => ({ push: useHead })

export const defineNuxtPlugin = <T>(setup: T) => setup

export const useNuxtApp = () => ({ ...useSharedApp(), payload: { serverRendered: true } })

// The hooks are one object for the whole process, so a request must not add to them.
export const useRuntimeHook: typeof useSharedHook = (...args) => {
  if (import.meta.client) useSharedHook(...args)
}
