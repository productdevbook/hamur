import { createError } from "hamur/app"

export const meta = { layout: "keep" }

export default function LayThrow(): string {
  throw createError({ message: "lay kaboom" })
}
