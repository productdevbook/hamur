import { createRouteContext } from "hamur/app"

export interface User {
  name: string
  can(permission: string): boolean
}

export const userContext = createRouteContext<User | null>("user", null)
