import { defineHandler } from "hamur/server"

interface Signup {
  name: string
  age: number
  info: { height: number }
  agree: boolean
}

export const signup = defineHandler({ handler: (input: Signup) => input })
