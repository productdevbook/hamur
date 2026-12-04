import { Form, useAction } from "@hamur/adapter-react"
import { upload } from "#server"

export default function Upload() {
  const { state } = useAction(upload)
  return (
    <Form action={upload} encType="multipart/form-data">
      <input type="file" name="photos" multiple />
      <button>Upload</button>
      {state ? <p>{`${state.names.length} files, ${state.bytes} bytes`}</p> : null}
    </Form>
  )
}
