import { expect, test } from "bun:test"
import { removeServerHead } from "./server-head.ts"

test("the client build drops the arguments of each useServerHead and useServerSeoMeta call of the adapter", () => {
  const source = [
    `import { useServerHead, useServerSeoMeta as seo, useHead } from "@hamur/adapter-react";`,
    `import * as hamur from "@hamur/adapter-react";`,
    `useServerHead({ meta: [{ name: "verify", content: "secret-a)" }] });`,
    `seo({ ogTitle: \`secret-b \${fn("(")}\` });`,
    `hamur.useServerSeoMeta?.({ ogDescription: "secret-c" });`,
    `useHead({ title: "kept" });`,
    `// useServerHead({ title: "comment" })`,
  ].join("\n")
  const out = removeServerHead(source, "@hamur/adapter-react", false)!.split("\n")
  expect(out.slice(2)).toEqual([
    `useServerHead();`,
    `seo();`,
    `hamur.useServerSeoMeta?.();`,
    `useHead({ title: "kept" });`,
    `// useServerHead({ title: "comment" })`,
  ])
  expect(out.join("\n")).not.toContain("secret")
})

test("angular's injectServerHead and injectServerSeoMeta lose their arguments too", () => {
  const source = [
    `import { injectHead, injectServerHead, injectServerSeoMeta } from "@hamur/adapter-angular";`,
    `injectServerSeoMeta(() => ({ ogTitle: \`srv-og-\${this.data().title}\` }));`,
    `injectServerHead({ meta: [{ name: "verify", content: "secret-a" }] });`,
    `injectHead({ title: "kept" });`,
  ].join("\n")
  const out = removeServerHead(source, "@hamur/adapter-angular", false)!.split("\n")
  expect(out.slice(1)).toEqual([`injectServerSeoMeta();`, `injectServerHead();`, `injectHead({ title: "kept" });`])
  expect(out.join("\n")).not.toContain("srv-og-")
})

test("a call nested in another goes with the outer call's arguments, and the result is valid", () => {
  const source = `import { useServerHead, useServerSeoMeta } from "@hamur/adapter-vue";\nconst x = [useServerHead({ title: String(useServerSeoMeta({ ogTitle: "inner" })) }), 1];`
  const out = removeServerHead(source, "@hamur/adapter-vue", false)!
  expect(out).toBe(
    `import { useServerHead, useServerSeoMeta } from "@hamur/adapter-vue";\nconst x = [useServerHead(), 1];`,
  )
  expect(() => new Bun.Transpiler({ loader: "ts" }).transformSync(out)).not.toThrow()
})

test("a same-named function from elsewhere, a local one and a type import are left alone", () => {
  expect(
    removeServerHead(
      `import { useServerHead } from "unhead";\nuseServerHead({ title: "x" });`,
      "@hamur/adapter-react",
      false,
    ),
  ).toBeUndefined()
  expect(
    removeServerHead(`function useServerHead(x) {}\nuseServerHead({ title: "x" });`, "@hamur/adapter-react", false),
  ).toBeUndefined()
  expect(
    removeServerHead(
      `import type { useServerHead } from "@hamur/adapter-react";\nuseServerHead({ title: "x" });`,
      "@hamur/adapter-react",
      false,
    ),
  ).toBeUndefined()
  expect(
    removeServerHead(
      `import { useServerHead } from "@hamur/adapter-vue";\nuseServerHead({ title: "x" });`,
      "@hamur/adapter-react",
      false,
    ),
  ).toBeUndefined()
})
