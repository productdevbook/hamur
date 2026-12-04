import { defineState } from "hamur/app"

export interface Session {
  name: string
}

export const sessionState = defineState<Session | null>("session", () => null)
