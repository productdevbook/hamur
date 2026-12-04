import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

const REPO = join(import.meta.dir, "../../../..")
const SRC = join(REPO, "packages/hamur/src")
let dir: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-event-types-"))
  const base = await Bun.file(join(REPO, "tsconfig/base.json")).json()
  await Bun.write(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        ...base.compilerOptions,
        typeRoots: [join(REPO, "node_modules/@types")],
        paths: { hamur: [join(SRC, "index.ts")], "hamur/*": [join(SRC, "*/index.ts")] },
      },
      include: ["check.ts"],
    }),
  )
})

afterAll(() => rm(dir, { recursive: true, force: true }))

async function typecheck(source: string): Promise<{ output: string; code: number }> {
  await Bun.write(join(dir, "check.ts"), source)
  const proc = Bun.spawn([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "--noEmit", "-p", dir], {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { output: stdout + stderr, code }
}

const augmented = `
import type { Load } from "hamur/app";
import { defineHandler, type HamurEvent } from "hamur/server";
import type { ResolverContext } from ${JSON.stringify(join(SRC, "server/graphql/resolvers.ts"))};

declare module "hamur/server" {
  interface HamurEventContext {
    user?: { id: string };
  }
  interface HamurRuntimeEnv {
    DB: { prepare(q: string): unknown };
  }
}

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
const same = <A, B>(_ok: Equal<A, B>) => {};

defineHandler({
  handler: (_, { event }) => {
    same<typeof event.context.user, { id: string } | undefined>(true);
    same<typeof event.context.nonce, string | undefined>(true);
    same<typeof event.context.other, unknown>(true);
    same<typeof event.runtime.env, { DB: { prepare(q: string): unknown } }>(true);
    same<ReturnType<NonNullable<typeof event.runtime.env>["DB"]["prepare"]>, unknown>(true);
    same<typeof event.runtime.env extends undefined ? never : "DB", "DB">(true);
    return null;
  },
});
(((ctx) => {
  const event = ctx.event!;
  same<typeof event.context.user, { id: string } | undefined>(true);
}) satisfies Load);
defineHandler({
  route: "/cached",
  method: "GET",
  cache: {
    maxAge: 1,
    getKey: (_input, fork) => {
      same<typeof fork.context.user, { id: string } | undefined>(true);
      return fork.context.user?.id ?? "anonymous";
    },
  },
  handler: () => "x",
});
defineHandler({
  route: "/socket",
  websocket: {
    open(peer) {
      same<typeof peer.context.user, { id: string } | undefined>(true);
      same<typeof peer.context.other, unknown>(true);
    },
  },
});
const graphql = (context: ResolverContext) => context.event.context.user?.id;
same<ReturnType<typeof graphql>, string | undefined>(true);
export const read = (event: HamurEvent) => event.context["anything"];
`

test("augmented HamurEventContext and HamurRuntimeEnv type a handler, a loader's ctx.event, a cache fork, a WebSocket peer and the GraphQL context", async () => {
  const ok = await typecheck(augmented)
  expect(ok.output).toBe("")
  expect(ok.code).toBe(0)
}, 60_000)

test("a wrong type on an augmented key is an error; without augmentation the keys stay unknown except nonce", async () => {
  const wrong = await typecheck(
    `${augmented}\nexport const bad = (event: HamurEvent) => { event.context.user = 1; };\n`,
  )
  expect(wrong.code).not.toBe(0)
  expect(wrong.output).toContain("check.ts")
  const plain = await typecheck(`
import type { HamurEvent } from "hamur/server";
export const user = (event: HamurEvent): unknown => event.context.user;
export const nonce = (event: HamurEvent): string | undefined => event.context.nonce;
export const env = (event: HamurEvent): Record<string, unknown> | undefined => event.runtime.env;
`)
  expect(plain.output).toBe("")
  const absent = await typecheck(`
import type { HamurEvent } from "hamur/server";
export const x = (event: HamurEvent): unknown => event.runtime.env?.X;
export const y = (event: HamurEvent): Record<string, unknown> | undefined => event.runtime.env;
`)
  expect(absent.output).toBe("")
}, 60_000)
