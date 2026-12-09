import { component$, Slot, useSignal, useVisibleTask$ } from "@qwik.dev/core"

export const Pre = component$(() => {
  const copied = useSignal(false)
  const visible = useSignal("waiting")
  useVisibleTask$(() => {
    visible.value = "seen"
  })
  return (
    <div class="code">
      <pre data-mdx-pre="" data-visible={visible.value}>
        <Slot />
      </pre>
      <button type="button" id="copy" onClick$={() => (copied.value = !copied.value)}>
        {copied.value ? "Copied" : "Copy"}
      </button>
    </div>
  )
})

export const useMDXComponents = () => ({ pre: Pre })
