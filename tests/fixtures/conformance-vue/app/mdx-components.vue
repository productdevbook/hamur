<script lang="ts">
import { defineComponent, h } from "vue"

const Pre = defineComponent({
  setup:
    (_props, { slots }) =>
    () =>
      h("pre", { "data-mdx-pre": "" }, slots.default?.()),
})

export function useMDXComponents() {
  return { pre: Pre }
}
</script>
