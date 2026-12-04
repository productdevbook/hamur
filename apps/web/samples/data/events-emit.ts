import { defineHandler, emitAppEvent } from "hamur/server"
import { useDatabase } from "@hamur/db/server"

export const register = defineHandler({
  route: "/api/register",
  method: "POST",
  async handler({ email }: { email: string }) {
    const userId = crypto.randomUUID()
    await useDatabase().transaction(async (tx) => {
      await tx.run`insert into users (id, email) values (${userId}, ${email})`
    })
    await emitAppEvent("user.registered", { userId })
    return { userId }
  },
})
