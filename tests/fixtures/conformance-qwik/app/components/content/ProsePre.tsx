import { Slot, component$ } from "@qwik.dev/core"

export default component$(
  (props: { language?: string; filename?: string; highlights?: number[]; "data-hamur-edit"?: string }) => (
    <pre
      data-language={props.language}
      data-filename={props.filename}
      data-highlights={props.highlights?.join(",")}
      data-hamur-edit={props["data-hamur-edit"]}
    >
      <Slot />
    </pre>
  ),
)
