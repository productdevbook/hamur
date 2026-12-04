import { createError } from "hamur/app"

export default function SetupThrow(): string {
  throw createError({ status: 418, message: "setup teapot" })
}
