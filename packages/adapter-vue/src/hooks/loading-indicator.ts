import type { Ref } from "vue"
import { computed, defineComponent, h, onMounted, shallowRef, watch } from "vue"
import type { LoadingIndicatorActions, LoadingIndicatorProps, LoadingIndicatorOptions } from "hamur/adapter"
import {
  LOADING_INDICATOR_PROPS,
  createLoadingIndicator,
  loadingIndicatorOptions,
  paintLoadingIndicator,
} from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"
import { useNavigation } from "./navigation.ts"
import { whileMounted } from "./shared.ts"

export function useLoadingIndicator(options?: LoadingIndicatorOptions): {
  progress: Readonly<Ref<number>>
  isLoading: Readonly<Ref<boolean>>
  error: Readonly<Ref<boolean>>
} & LoadingIndicatorActions {
  const store = createLoadingIndicator(useHeldApp(), options)
  const navigation = useNavigation()
  const state = shallowRef(store.get())
  whileMounted(() => {
    state.value = store.get()
    const stopState = store.subscribe(() => (state.value = store.get()))
    const stopFollow = store.follow({
      get: () => navigation.value,
      subscribe: (listener) => watch(navigation, listener, { flush: "sync" }),
    })
    return () => {
      stopState()
      stopFollow()
    }
  })
  return {
    progress: computed(() => state.value.progress),
    isLoading: computed(() => state.value.isLoading),
    error: computed(() => state.value.error),
    start: store.start,
    finish: store.finish,
    set: store.set,
    clear: store.clear,
  }
}

export const LoadingIndicator = defineComponent(
  (props: LoadingIndicatorProps) => {
    const { progress, isLoading, error } = useLoadingIndicator(loadingIndicatorOptions(props))
    const element = shallowRef<HTMLElement | null>(null)
    onMounted(() =>
      watch(
        () => [progress.value, isLoading.value, error.value, props.color, props.errorColor, props.height],
        () =>
          element.value &&
          paintLoadingIndicator(
            element.value,
            { progress: progress.value, isLoading: isLoading.value, error: error.value },
            { color: props.color, errorColor: props.errorColor, height: props.height },
          ),
        { immediate: true, flush: "post" },
      ),
    )
    return () => h("div", { ref: element, "data-hamur-loading-indicator": "", "aria-hidden": "true" })
  },
  {
    name: "LoadingIndicator",
    props: [...LOADING_INDICATOR_PROPS],
  },
)
