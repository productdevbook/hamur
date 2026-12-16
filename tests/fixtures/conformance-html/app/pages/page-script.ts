import { Link, useHead } from "@hamur/adapter-html"
import CopyButton from "../components/CopyButton.ts"
import copy from "../components/copy.ts?script"

export default function PageScript(): string {
  useHead({ script: [copy] })
  return `<main><h1>Page script</h1>${CopyButton()}${CopyButton()}<p>${Link({ to: "/about", children: "Leave page script" })}</p></main>`
}
