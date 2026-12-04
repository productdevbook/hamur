import { afterAll } from "bun:test"
import { enableRunner, stopAll } from "./runner.ts"

enableRunner()
afterAll(stopAll, 30_000)
