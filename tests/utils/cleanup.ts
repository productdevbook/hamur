import { afterAll } from "bun:test"
import { killTracked } from "./processes.ts"

// Bun runs no `process.on("exit")` listener under `bun test`, and a hook registered inside `beforeAll` runs before the tests.
afterAll(killTracked)
