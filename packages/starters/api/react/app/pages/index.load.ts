import type { Load } from "hamur/app"
import { listNotes } from "#server"

export const load = (() => listNotes()) satisfies Load
