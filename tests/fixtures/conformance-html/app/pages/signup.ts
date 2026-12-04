import { Form, useForm } from "@hamur/adapter-html"
import { actionSignup } from "#server"

const escape = (value: unknown) =>
  String(value).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!)
const attributes = (fields: object) =>
  Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== false)
    .map(([name, value]) => (value === true ? name : `${name}="${escape(value)}"`))
    .join(" ")

export default function SignupPage(): string {
  const form = useForm(actionSignup)
  const issues = form.fields
    .email!.issues()
    .map((issue) => `<p>Email: ${escape(issue.message)}</p>`)
    .join("")
  const joined = (form.result as { ok?: boolean } | undefined)?.ok ? "yes" : "no"
  return `<main><h1>Signup</h1>${Form({ action: actionSignup }, `<input ${attributes(form.fields.email!.as("email"))}><input name="note">${issues}<button>Join</button>`)}<p>Pending: ${form.pending}</p><p>Joined: ${joined}</p></main>`
}
