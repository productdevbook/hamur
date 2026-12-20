import { Slot, component$ } from "@qwik.dev/core"

export default component$(
  ({
    language,
    filename,
    highlights,
    code,
    "data-hamur-edit": edit,
    ...rest
  }: {
    language?: string
    filename?: string
    highlights?: number[]
    code?: string
    "data-hamur-edit"?: string
  }) => (
    <pre
      {...rest}
      data-language={language}
      data-filename={filename}
      data-highlights={highlights?.join(",")}
      data-code={code}
      data-hamur-edit={edit}
    >
      <Slot />
    </pre>
  ),
)
