import { defineHandler, useSession } from "hamur/server"
import type { Session, SessionData, SessionOptions } from "hamur/server"

const options: SessionOptions = {
  password: process.env.SESSION_PASSWORD as string,
  name: "shop",
  maxAge: 3600,
  cookie: { sameSite: "strict" },
}

interface Cart extends SessionData {
  items?: string[]
}

type Notices = { notice: string }

export const addToCart = defineHandler({
  route: "/api/cart",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const session: Session<Cart, Notices> = await useSession<Cart, Notices>(event, options)
    await session.update({ items: [...(session.data.items ?? []), "book"] })
    await session.flash("notice", "Added to your cart")
    return session.data
  },
})
