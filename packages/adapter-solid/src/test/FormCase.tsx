import { Form, type FormProps } from "../index.ts"

export default function FormCase(props: { form: Record<string, unknown> }) {
  return (
    <Form {...(props.form as FormProps)}>
      <input name="title" />
    </Form>
  )
}
