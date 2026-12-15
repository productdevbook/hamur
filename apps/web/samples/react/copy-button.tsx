import { useHead } from "@hamur/adapter-react"
import copy from "./copy.ts?script"

export default function CopyButton({ text }: { text: string }) {
  useHead({ script: [copy] })
  return (
    <button type="button" data-copy={text}>
      Copy
    </button>
  )
}
