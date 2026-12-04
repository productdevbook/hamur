import { Form, useForm, useRoute } from "@hamur/adapter-react"
import { sendContact } from "#server"

export default function Contact() {
  const { fields, pending } = useForm(sendContact)
  const route = useRoute()
  if ("sent" in route.query) return <p>Thanks, we will write back.</p>
  return (
    <Form action={sendContact}>
      <label>
        Email <input {...fields.email.as("email")} />
      </label>
      {fields.email.issues().map((issue) => (
        <p role="alert" key={issue.message}>
          {issue.message}
        </p>
      ))}
      <label>
        Message <textarea {...fields.message.as("textarea")} />
      </label>
      {fields.message.issues().map((issue) => (
        <p role="alert" key={issue.message}>
          {issue.message}
        </p>
      ))}
      <button disabled={pending}>Send</button>
    </Form>
  )
}
