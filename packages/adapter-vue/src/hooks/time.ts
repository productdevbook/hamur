import { computed, defineComponent, h, onMounted, shallowRef, watch, onUnmounted } from "vue"
import type { TimeInput } from "hamur/adapter"
import { TIME_PROPS, timeView, watchTime } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"
import { useRoute } from "./route.ts"

export const Time = defineComponent(
  (props: TimeInput) => {
    const app = useHeldApp()
    const route = useRoute()
    const now = shallowRef<number | undefined>()
    const view = computed(() => timeView(app, route.path, props, now.value))
    let stop: (() => void) | undefined
    onMounted(() =>
      watch(
        () => view.value.interval,
        (interval) => {
          stop?.()
          stop = interval === undefined ? undefined : watchTime(interval, (next) => (now.value = next))
        },
        { immediate: true },
      ),
    )
    onUnmounted(() => stop?.())
    return () =>
      h(
        "time",
        { datetime: view.value.iso, "data-locale": view.value.locale, "data-time-zone": view.value.timeZone },
        view.value.text,
      )
  },
  {
    name: "Time",
    props: [...TIME_PROPS],
  },
)
