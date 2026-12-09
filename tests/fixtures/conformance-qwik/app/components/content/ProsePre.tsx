import { Slot, component$ } from "@qwik.dev/core"

export default component$((props: { language?: string; filename?: string; highlights?: number[] }) => (
  <pre data-language={props.language} data-filename={props.filename} data-highlights={props.highlights?.join(",")}>
    <Slot />
  </pre>
))
