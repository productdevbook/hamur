import { GoneError } from "../../lib/gone.ts"

export default function Gone(): string {
  throw new GoneError("gone for good")
}
