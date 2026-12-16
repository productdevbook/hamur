import { useHead } from "@hamur/adapter-preact"
import copy from "./copy.ts?script"

export default function CopyButton() {
  useHead({ script: [copy] })
  return (
    <button type="button" data-copy="">
      Copy
    </button>
  )
}
