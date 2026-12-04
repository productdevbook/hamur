import type { Load } from "hamur/app"

let runs = 0

export const load: Load = () => ({ user: "ada", runs: ++runs, side: import.meta.server ? "server" : "client" })
