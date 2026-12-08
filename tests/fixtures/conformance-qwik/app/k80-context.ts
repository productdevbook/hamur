import { createRouteContext } from "hamur/app"

export interface K80User {
  name: string
  token: string
  side: "server" | "client"
  greet(): string
}

export const k80User = createRouteContext<K80User>("k80-user")
