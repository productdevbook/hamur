import { Form, useForm } from "@hamur/adapter-html"
import type { FieldAttributes } from "hamur/app"
import { signup } from "#server"

const input = (attributes: FieldAttributes): string =>
  `<input ${Object.entries(attributes)
    .filter(([, value]) => value !== false)
    .map(([name, value]) => `${name}="${value}"`)
    .join(" ")}>`

export default function Signup(): string {
  const { fields } = useForm(signup)
  const inputs = [
    fields.name.as("text"),
    fields.age.as("number"),
    fields.info.height.as("number"),
    fields.agree.as("checkbox"),
  ]
  return `<main>${Form({ action: signup }, `${inputs.map(input).join("")}<button>Sign up</button>`)}</main>`
}
