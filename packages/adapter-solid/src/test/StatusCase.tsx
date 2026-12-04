import { Form, useFormStatus } from "../index.ts"

function Status() {
  const status = useFormStatus()
  return <i>{`${status.pending()} ${status.data()} ${status.action()}`}</i>
}

export default function StatusCase(props: { inside: boolean }) {
  return props.inside ? (
    <Form>
      <Status />
    </Form>
  ) : (
    <Status />
  )
}
