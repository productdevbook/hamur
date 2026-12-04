import { createError } from "hamur/app"

export default function SetupThrow() {
  throw createError({ status: 418, message: "setup teapot" })
  return (
    <main>
      <h1>Setup throw</h1>
    </main>
  )
}
