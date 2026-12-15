import { useHead } from "@hamur/adapter-html"
import copy from "./copy.ts?script"

export default function CopyButton(): string {
  useHead({ script: [copy] })
  return '<button type="button" data-copy="">Copy</button>'
}
