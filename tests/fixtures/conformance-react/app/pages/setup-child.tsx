import { createError } from "hamur/app"

function SetupThrower(): never {
  throw createError({ status: 404, message: "setup missing" })
}

export default function SetupChild() {
  return (
    <main>
      <h1>Setup child</h1>
      <SetupThrower />
    </main>
  )
}
