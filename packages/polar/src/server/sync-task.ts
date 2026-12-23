import { defineTask } from "hamur/server"
import { sync } from "./runtime.ts"

/** Puts right what a webhook that never came left wrong. */
export default defineTask({
  description:
    "Read from Polar the customers that are due and the orders no webhook told of, warn of a paid order that opened nothing, send the usage not sent yet, delete at Polar the customers whose account is gone, tell the events not told yet and delete the rows of those told 100 days ago",
  run: (_payload: undefined, { signal, log }) => sync.run({ signal, log }),
})
