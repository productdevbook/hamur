<script setup lang="ts">
import { computed, inject, watchEffect, provide, ref, type PropType } from "vue"
import { enhance, type FormSubmitArgs, type RouteLocation } from "hamur/app"
import {
  assertFormMethod,
  createFormStatus,
  formAttributes,
  functionFormAction,
  runFunctionForm,
  routerFrom,
} from "hamur/adapter"
import { AppKey, FormStatusKey, HrefKey, RouteKey, RouterKey, detachedHref } from "../keys.ts"

defineOptions({ inheritAttrs: false })

const props = defineProps({
  action: {
    type: [String, Object, Function] as PropType<
      string | RouteLocation | (((...args: never[]) => unknown) & { readonly url: string })
    >,
    default: undefined,
  },
  method: { type: String as PropType<"get" | "post">, default: undefined },
  encType: {
    type: String as PropType<"application/x-www-form-urlencoded" | "multipart/form-data">,
    default: undefined,
  },
  replace: Boolean,
  reset: Boolean,
  reloadDocument: Boolean,
  refresh: { type: Boolean, default: undefined },
  instance: { type: [String, Number] as PropType<string | number>, default: undefined },
  restore: { type: Boolean, default: true },
  scroll: { type: Boolean, default: undefined },
  keepFocus: Boolean,
  viewTransition: { type: [Boolean, Object] as PropType<boolean | { types: readonly string[] }>, default: undefined },
  onSubmit: { type: Function as PropType<(args: FormSubmitArgs) => void>, default: undefined },
})
const resolve = inject(HrefKey, detachedHref)
const route = inject(RouteKey, null)
const element = ref<HTMLFormElement>()
const target = computed(() => {
  assertFormMethod(props.action, props.method)
  const page = route ? route.fullPath.replace(/#.*$/, "") : undefined
  if (typeof props.action === "function")
    return functionFormAction(props.action as never, resolve(page ?? "/"), props.instance)
  return props.action !== undefined ? resolve(props.action) : page !== undefined ? resolve(page) : undefined
})
const status = createFormStatus()
provide(FormStatusKey, status)
const app = inject(AppKey, null)
const heldRouter = inject(RouterKey, null)
const router = heldRouter && routerFrom(heldRouter)
watchEffect((cleanup) => {
  if (!element.value) return
  const action = props.action
  cleanup(
    enhance(element.value, {
      onSubmit: (args) => props.onSubmit?.(args),
      ...(typeof action === "function" && app
        ? {
            call: (input: Record<string, unknown>, formData: FormData) => {
              status.submitted(formData)
              return runFunctionForm(
                app,
                action as never,
                input,
                formData,
                () => router?.refresh() ?? Promise.resolve(),
                status,
                { refresh: props.refresh, instance: props.instance },
              )
            },
          }
        : {}),
    }),
  )
})
</script>

<template>
  <form
    ref="element"
    v-bind="{ ...$attrs, ...formAttributes(props) }"
    :method="typeof action === 'function' ? 'post' : 'get'"
    :action="target"
    :enctype="encType"
    data-hamur-form=""
    :data-hamur-replace="replace ? '' : undefined"
    :data-hamur-reset="reset ? '' : undefined"
    :data-hamur-reload="reloadDocument ? '' : undefined"
    :data-hamur-refresh="refresh === false ? 'false' : undefined"
    :data-hamur-restore="restore === false ? 'false' : undefined"
  >
    <slot />
  </form>
</template>
