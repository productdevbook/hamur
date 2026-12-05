import { defineComponent } from "vue"
import { useLink, useRouter } from "@hamur/adapter-vue"

export { useRoute, useRouter } from "@hamur/adapter-vue"

export const RouterLink = defineComponent({
  inheritAttrs: false,
  props: { to: { type: String, required: true } },
  setup(props, { slots }) {
    const router = useRouter()
    const link = useLink(() => props.to)
    return () =>
      slots.default?.({
        href: link.value.href,
        route: router.resolve(props.to),
        isActive: link.value.active,
        isExactActive: link.value.exact,
      })
  },
})
