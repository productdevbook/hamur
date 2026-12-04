import { createError } from "hamur/app"

function setupThrower(): string {
  throw createError({ status: 404, message: "setup missing" })
}

export default function SetupChild(): string {
  return `<main><h1>Setup child</h1>${setupThrower()}</main>`
}
