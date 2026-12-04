import { defineFactory } from "@hamur/db/server"

export default defineFactory<"todos">((_n, fake) => ({
  title: fake.sentence(),
  done: fake.bool(0.3) ? 1 : 0,
}))
