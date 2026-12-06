import { defineHandler } from "hamur/server"

export const greet = defineHandler({ handler: (input: { name: string }) => `Hello ${input.name}` })
