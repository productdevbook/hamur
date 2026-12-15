import { afterAll } from "bun:test"
import { enableRunner, stopLeftovers } from "./runner.ts"

enableRunner()
afterAll(stopLeftovers, 30_000)
