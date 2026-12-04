import { Form, useAction } from "@hamur/adapter-react"
import { createPost } from "../../../server/index.ts"

export default function NewPost() {
  const { failure } = useAction(createPost)
  return (
    <Form action={createPost}>
      <input name="id" />
      <input name="title" />
      <button>Create</button>
      {failure ? <p role="alert">Check the fields</p> : null}
    </Form>
  )
}
