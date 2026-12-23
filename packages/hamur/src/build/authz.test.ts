import { afterEach, expect, test } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { diagnosticURL } from "../shared/diagnostic-link.ts"
import { addPolicies, defineModule } from "../kit/index.ts"
import type { DiagnosticCode } from "../shared/diagnostics/index.ts"
import { authzEntry, authzModule } from "./authz.ts"
import { build } from "./build.ts"
import { buildClient } from "./client.ts"
import { createContext, loadAuthz } from "./context.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const TIMEOUT = 60_000
const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const PAGE = `export default () => "page";`
/** The error classes of the parser, the validator and the evaluator: each sets its name as a string, which survives minification. */
const ENGINE_MARKER = /Cedar[A-Za-z]*Error/
const LAYERED = `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`

const SCHEMA = `entity Role;
entity User in [Role] { name: String, email: String };
entity Folder { owner: User };
entity Document in [Folder] { owner: User, title: String, public: Bool, locked: Bool, editors: Set<User> };

action all;
action manage in [all];
action view, update in [manage] appliesTo { principal: [User], resource: [Document] };
`

const DOCS = `// server/policies/docs.cedar
@id("doc-owner")
permit (principal is User, action in [Action::"view", Action::"update"], resource is Document)
when { resource.owner == principal };

@id("doc-public")
permit (principal, action == Action::"view", resource is Document)
when { resource.public };

@id("doc-locked")
forbid (principal, action == Action::"update", resource is Document)
when { resource.locked } unless { principal in Role::"admin" };

permit (principal == User::"root", action, resource)
when { 9007199254740993 > 0 };

@id("share")
permit (principal == ?principal, action == Action::"view", resource in ?resource);
`

const ENTITIES = `import { defineEntities } from "hamur/server";

export default defineEntities({
  principal: () => null,
  sources: {
    User: () => [],
    async Document(ids) { return ids.map((id) => ({ id, attrs: {} })); },
    // the folders
    "Folder": () => [],
  },
});
`
const entitiesWith = (sources: string) =>
  `import { defineEntities } from "hamur/server";\nexport default defineEntities({ principal: () => null, ${sources} });\n`

async function context(files: Record<string, string>, config?: string) {
  const app = await createApp({ "app/pages/index.ts": PAGE, ...files }, config)
  apps.push(app)
  return { app, run: () => createContext({ rootDir: app.root }) }
}

const coded = (code: DiagnosticCode, text: string, at?: string) =>
  `${at ? `${at}: ` : ""}${code} ${text}; see ${diagnosticURL(code)}`

const failure = (run: Promise<unknown>) =>
  run.then(
    () => "",
    (error: Error) => error.message,
  )

const LAYER = {
  "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
  "layers/base/server/policies/docs.cedar": `@id("layer-docs")\npermit (principal, action, resource);\n`,
  "layers/base/server/policies/folders.cedar": `permit (principal is User, action == Action::"list", resource is Folder)\nwhen { resource.owner == principal };\n`,
  "layers/base/server/policies/lists.cedarschema": `action list appliesTo { principal: [User], resource: [Folder] };\n`,
}

test("the scan reads the app's and a layer's server/policies, skips _, . and *.test.*, and an app file replaces the layer's at its path", async () => {
  const { run } = await context(
    {
      "server/policies/schema.cedarschema": SCHEMA,
      "server/policies/docs.cedar": DOCS,
      "server/policies/entities.ts": ENTITIES,
      "server/policies/_draft.cedar": "not cedar",
      "server/policies/.wip/next.cedar": "not cedar",
      "server/policies/docs.test.cedar": "not cedar",
      "server/policies/notes.txt": "not cedar",
      ...LAYER,
    },
    LAYERED,
  )
  const { authz } = await run()
  expect(authz!.files.map(({ path, shown }) => ({ path, shown }))).toEqual([
    { path: "docs.cedar", shown: "server/policies/docs.cedar" },
    { path: "folders.cedar", shown: "layers/base/server/policies/folders.cedar" },
    { path: "lists.cedarschema", shown: "layers/base/server/policies/lists.cedarschema" },
    { path: "schema.cedarschema", shown: "server/policies/schema.cedarschema" },
  ])
  expect(authz!.policies.map(({ id, source }) => [id, source])).toEqual([
    ["doc-owner", "docs.cedar:2"],
    ["doc-public", "docs.cedar:6"],
    ["doc-locked", "docs.cedar:10"],
    ["docs.cedar:14", "docs.cedar:14"],
    ["share", "docs.cedar:17"],
    ["folders.cedar:1", "folders.cedar:1"],
  ])
  expect(authz!.index).toEqual({
    "list|User|Folder": [3, 5],
    "view|User|Document": [0, 1, 3],
    "update|User|Document": [0, 2, 3],
  })
  expect(authz!.actions.view).toEqual({
    type: "Action",
    id: "view",
    groups: [
      { type: "Action", id: "manage" },
      { type: "Action", id: "all" },
    ],
  })
  expect(authz!.actions.all).toEqual({ type: "Action", id: "all", groups: [] })
})

const CMS = {
  "cms/cms.cedarschema": `namespace Cms {
  entity Tenant;
  entity User { role: String, tenant: Tenant };
  entity Entry in [Tenant] { tenant: Tenant, collection: String, status: String };
  entity Media in [Tenant] { tenant: Tenant };
  action publish, readDrafts appliesTo { principal: [User], resource: [Entry] };
  action upload appliesTo { principal: [User], resource: [Tenant, Media] };
}
`,
  "cms/cms.cedar": `@id("cms-members")
permit (principal is Cms::User, action in [Cms::Action::"publish", Cms::Action::"readDrafts"], resource)
when { resource in principal.tenant };
`,
  "cms/entities.ts": entitiesWith(`sources: { "Cms::User": () => [], "Cms::Entry": () => [], "Cms::Media": () => [] }`),
}
const BLOG = {
  "blog/blog.cedarschema": `namespace Blog { entity User { name: String }; entity Post; action publish appliesTo { principal: [User], resource: [Post] }; }\n`,
  "blog/blog/posts.cedar": `@id("blog") permit (principal, action == Blog::Action::"publish", resource);\n`,
  "blog/entities.ts": entitiesWith(`sources: { "Blog::User": () => [] }`),
}
const LISTS = [{ action: "Cms::readDrafts", type: "Cms::Entry" }]
/** An app's own `User`, `Tenant` and `publish`. */
const OWN = {
  "server/policies/app.cedarschema": `entity Tenant;
entity User { suspended: Bool };
entity Page { owner: User };
action publish appliesTo { principal: [User], resource: [Page] };
`,
  "server/policies/pages.cedar": `@id("own-pages")
permit (principal is User, action == Action::"publish", resource is Page) when { resource.owner == principal };
`,
  "server/policies/entities.ts": entitiesWith("sources: { User: () => [], Page: () => [] }"),
}

async function withModules(
  files: Record<string, string>,
  modules = [{ name: "@hamur/cms", dir: "cms", lists: LISTS }],
) {
  const { app } = await context(files)
  const use = modules.map(({ name, dir, lists }) =>
    defineModule({ meta: { name }, setup: () => addPolicies(join(app.root, dir), { lists }) })(),
  )
  const run = () => createContext({ rootDir: app.root, overrides: { use } })
  return { app, run }
}

const withoutFile = (files: Record<string, string>, name: string) =>
  Object.fromEntries(Object.entries(files).filter(([key]) => key !== name))

test("an app with a User, a Tenant and a publish of its own takes a module that declares the same names", async () => {
  const { app, run } = await withModules({ ...OWN, ...CMS, ...BLOG }, [
    { name: "@hamur/cms", dir: "cms", lists: LISTS },
    { name: "blog", dir: "blog", lists: [] },
  ])
  const hamur = await run()
  const { entities, modules, actions, index, policies } = hamur.authz!
  expect(entities).toBe(join(app.root, "server/policies/entities.ts"))
  expect(modules).toEqual([
    { namespace: "Blog", module: "blog", file: join(app.root, "blog/entities.ts") },
    { namespace: "Cms", module: "@hamur/cms", file: join(app.root, "cms/entities.ts") },
  ])
  const owners = Object.entries(actions).map(([name, { owner }]) => [name, owner])
  expect(Object.fromEntries(owners)).toEqual({
    publish: undefined,
    "Blog::publish": "Blog",
    "Cms::publish": "Cms",
    "Cms::readDrafts": "Cms",
    "Cms::upload": "Cms",
  })
  const ids = (key: string) => index[key]!.map((at) => policies[at]!.id)
  expect(ids("publish|User|Page")).toEqual(["own-pages"])
  expect(ids("Cms::publish|Cms::User|Cms::Entry")).toEqual(["cms-members"])
  expect(ids("Blog::publish|Blog::User|Blog::Post")).toEqual(["blog"])
  const [, line] = authzEntry(hamur)
  expect(line).toContain(
    `modules: { "Blog": () => import(${JSON.stringify(join(app.root, "blog/entities.ts"))}), "Cms": `,
  )
  const types = await Bun.file(join(app.root, ".hamur/types/authz.d.ts")).text()
  expect(types).toContain(`"Cms::publish": { principal: "Cms::User"; resource: "Cms::Entry"; context: {} };`)
  expect(types).toContain(`publish": { principal: "User"; resource: "Page"; context: {} };`)

  const alone = await context(OWN)
  const without = (await alone.run()).authz!
  expect(without.index["publish|User|Page"]!.map((at) => without.policies[at]!.id)).toEqual(["own-pages"])
})

test("an app whose policies name only a module's types needs no schema and no entities.ts", async () => {
  const { app, run } = await withModules({
    ...CMS,
    "server/policies/hr.cedar": `@id("hr") forbid (principal is Cms::User, action, resource is Cms::Entry) when { ["hr"].contains(resource.collection) };\n`,
  })
  const hamur = await run()
  expect(hamur.authz!.entities).toBeUndefined()
  expect(hamur.authz!.policies.map(({ id }) => id)).toEqual(["cms-members", "hr"])
  expect(authzEntry(hamur)[1]).toStartWith(
    `setAuthz({ modules: { "Cms": () => import(${JSON.stringify(join(app.root, "cms/entities.ts"))}) }, policies: `,
  )
})

test("a list is checked with the policies of its own action, not of one whose name starts with its name", async () => {
  const { run } = await withModules({
    ...CMS,
    "cms/more.cedarschema": `namespace Cms { action "readDrafts|audit" appliesTo { principal: [User], resource: [Entry] }; }\n`,
    "server/policies/audit.cedar": `@id("audit") forbid (principal, action == Cms::Action::"readDrafts|audit", resource) when { resource.status == resource.collection };\n`,
  })
  expect(await failure(run())).toBe("")
})

test("a module that adds its policies in modules:done is read by the tests' authorizer as by the build", async () => {
  const { app } = await context(
    CMS,
    `import { join } from "node:path"
import { defineConfig } from ${DEFINE_CONFIG}
import { addPolicies, defineModule } from ${JSON.stringify(join(import.meta.dir, "../kit/index.ts"))}
const late = defineModule({
  meta: { name: "late" },
  setup: (_options, hamur) => void hamur.hooks.hook("modules:done", () => addPolicies(join(import.meta.dirname, "cms"))),
})
export default defineConfig(() => ({ framework: "fake", use: [late()] }))`,
  )
  const ids = (state: { policies: ReadonlyArray<{ id: string }> } | undefined) => state?.policies.map(({ id }) => id)
  expect(ids((await createContext({ rootDir: app.root })).authz)).toEqual(["cms-members"])
  expect(ids(await loadAuthz(app.root))).toEqual(["cms-members"])
})

test("an app's cms.cedar replaces the module's and its cms.cedarschema does not", async () => {
  const files = {
    ...CMS,
    "server/policies/cms.cedar": '@id("own") permit (principal, action == Cms::Action::"publish", resource);\n',
  }
  const { authz } = await (await withModules(files)).run()
  expect(authz!.files.map(({ shown }) => shown)).toEqual(["server/policies/cms.cedar", "cms/cms.cedarschema"])
  expect(authz!.policies.map(({ id }) => id)).toEqual(["own"])
  const copied = await withModules({ ...files, "server/policies/cms.cedarschema": CMS["cms/cms.cedarschema"] })
  expect(await failure(copied.run())).toBe(
    coded(
      "HAMUR_E1256",
      'namespace "Cms" belongs to the module @hamur/cms; declare this outside it',
      "server/policies/cms.cedarschema:1:1",
    ),
  )
})

test("an action of the app may take a module's entity, and a module's principal, whose owner then answers", async () => {
  const { authz } = await (
    await withModules({
      ...CMS,
      ...OWN,
      "server/policies/approve.cedarschema": `action approve appliesTo { principal: [User], resource: [Cms::Entry] };
action star appliesTo { principal: [Cms::User], resource: [Page] };
`,
    })
  ).run()
  expect([authz!.actions.approve!.owner, authz!.actions.star!.owner]).toEqual([undefined, "Cms"])
})

test("a name in a module's schema is never the app's", async () => {
  const { run } = await withModules({
    ...CMS,
    "cms/more.cedarschema": `namespace Cms::Media { entity File { owner: Cms::User, page: Page }; }\n`,
    "server/policies/app.cedarschema": "entity Page;\nentity String;\n",
  })
  expect(await failure(run())).toBe(coded("HAMUR_E1256", 'unknown type "Page"', "cms/more.cedarschema:1:62"))
})

test("every error of a module's policies has its message", async () => {
  const module = { name: "@hamur/cms", dir: "cms", lists: LISTS }
  const schema = (text: string) => ({ ...CMS, "cms/more.cedarschema": text })
  const cases: Array<[Record<string, string>, string, Array<typeof module>?]> = [
    [
      schema("entity User;\naction publish;\ntype Name = String;\n"),
      [
        ["entity type", "User", 1],
        ["action", "publish", 2],
        ["common type", "Name", 3],
      ]
        .map(([what, name, line]) =>
          coded(
            "HAMUR_E1256",
            `${what} "${name}" is declared outside a namespace; a module declares its types and actions in one of its own, such as namespace Cms { … }`,
            `cms/more.cedarschema:${line}:1`,
          ),
        )
        .join("\n"),
    ],
    [
      schema("namespace Blog {}\n"),
      coded(
        "HAMUR_E1256",
        'namespace "Blog" is the second of @hamur/cms, after "Cms"; a module declares one, and others below it',
        "cms/more.cedarschema:1:1",
      ),
    ],
    [
      { ...CMS, "server/policies/more.cedarschema": "namespace cms::Extra { entity Note; }\n" },
      coded(
        "HAMUR_E1256",
        'namespace "Cms" belongs to the module @hamur/cms; declare this outside it',
        "server/policies/more.cedarschema:1:1",
      ),
    ],
    [
      { ...CMS, ...BLOG, "blog/cms.cedarschema": "namespace CMS {}\n", "blog/blog.cedarschema": "" },
      coded(
        "HAMUR_E1256",
        'namespace "Cms" belongs to the module @hamur/cms; declare this outside it',
        "blog/cms.cedarschema:1:1",
      ),
      [module, { name: "blog", dir: "blog", lists: [] }],
    ],
    [
      {
        ...CMS,
        ...OWN,
        "server/policies/approve.cedarschema":
          "\naction approve appliesTo { principal: [Cms::User, User], resource: [Cms::Entry] };\n",
      },
      coded(
        "HAMUR_E1256",
        'action "approve" takes principals of the app ("User") and of @hamur/cms ("Cms::User"); a check acts as one of them, so declare an action for each',
        "server/policies/approve.cedarschema:2:1",
      ),
    ],
    [
      {
        ...CMS,
        ...OWN,
        "server/policies/suspended.cedar": `@id("suspended")\nforbid (principal, action, resource) when { principal.suspended };\n`,
      },
      coded(
        "HAMUR_E1257",
        'policy "suspended": Cms::User has no attribute "suspended" (it has: role, tenant); its scope names no type, so it applies to the actions of @hamur/cms too: name the types it is for, such as principal is User',
        "server/policies/suspended.cedar:2:45",
      ),
    ],
    [
      { ...CMS, "cms/cms/all.cedar": `@id("all")\npermit (principal, action, resource);\n` },
      coded(
        "HAMUR_E1257",
        'policy "all": a policy of a module names actions of its own namespace in its scope, such as action == Cms::Action::"publish"',
        "cms/cms/all.cedar:2:20",
      ),
    ],
    [
      withoutFile(CMS, "cms/cms.cedarschema"),
      coded(
        "HAMUR_E1258",
        "cms of @hamur/cms has no .cedarschema file; a module declares the types and actions of its policies in one",
      ),
    ],
    [
      { ...CMS, "cms/entities.ts": entitiesWith('sources: { "Cms::User": () => [], "Cms::Entry": () => [] }') },
      coded(
        "HAMUR_E1262",
        'cms/entities.ts has no source for "Cms::Media", an entity type of the schema with attributes or parents; add sources["Cms::Media"]',
      ),
    ],
    [
      withoutFile(CMS, "cms/entities.ts"),
      coded(
        "HAMUR_E1263",
        "cms of @hamur/cms has no entities.ts; write it with defineEntities({ principal, sources })",
      ),
    ],
    [
      {
        ...CMS,
        "server/policies/hr.cedar": `@id("hr")\nforbid (principal is Cms::User, action, resource is Cms::Entry) when { resource.status == resource.collection };\n`,
      },
      coded(
        "HAMUR_E1264",
        'Cedar policy "hr" (hr.cedar:1) uses resource.status == resource.collection, which has no SQL form; @hamur/cms lists "Cms::Entry" for "Cms::readDrafts" in SQL, so compare one attribute at a time with ==, !=, in, has or like, or a list of values with contains',
        "server/policies/hr.cedar:1:1",
      ),
    ],
    [
      {
        ...CMS,
        ...OWN,
        "server/policies/entities.ts": entitiesWith(
          'sources: { User: () => [], Page: () => [], "Cms::User": () => [] }',
        ),
      },
      coded(
        "HAMUR_E1491",
        'sources["Cms::User"] is the source of @hamur/cms, which declares the type; remove it',
        "server/policies/entities.ts",
      ),
    ],
    [
      { ...CMS, "cms/entities.ts": entitiesWith("links: () => [], sources: { User: () => [] }") },
      [
        coded("HAMUR_E1491", "links belong to the app's server/policies/entities.ts", "cms/entities.ts"),
        coded("HAMUR_E1491", 'sources.User is not a type of its namespace "Cms"', "cms/entities.ts"),
      ].join("\n"),
    ],
    [
      { ...CMS, "cms/posts.cedar": `permit (principal, action == Cms::Action::"publish", resource);\n` },
      coded(
        "HAMUR_E1491",
        "a policy file of @hamur/cms is cms.cedar or a file below cms/, after its namespace",
        "cms/posts.cedar",
      ),
    ],
  ]
  for (const [files, message, modules] of cases) {
    const { run } = await withModules(files, modules)
    expect(await failure(run())).toBe(message)
  }
})

test("#hamur/authz/policies holds the frozen trees, the groups and the index for the server, null for the client and for an app without policies", async () => {
  const { app, run } = await context({
    "server/policies/schema.cedarschema": SCHEMA,
    "server/policies/docs.cedar": DOCS,
    "server/policies/entities.ts": ENTITIES,
  })
  const hamur = await run()
  await app.write("policies.mjs", authzModule(hamur, "server"))
  const { default: set } = await import(join(app.root, "policies.mjs"))
  expect(Object.isFrozen(set)).toBe(true)
  expect(Object.isFrozen(set.policies[0].policy.conditions[0].body)).toBe(true)
  expect(set.policies.map((entry: { id: string }) => entry.id)).toEqual([
    "doc-owner",
    "doc-public",
    "doc-locked",
    "docs.cedar:14",
    "share",
  ])
  expect(set.policies[3].policy.conditions[0].body.left).toMatchObject({ kind: "long", value: 9007199254740993n })
  expect(set.policies[4].policy.template).toBe(true)
  expect(set.index["view|User|Document"]).toEqual([0, 1, 3])
  expect(set.actions.update.groups).toEqual([
    { type: "Action", id: "manage" },
    { type: "Action", id: "all" },
  ])
  expect([...set.entityTypes.get("Document").ancestors]).toEqual(["Folder"])
  expect(set.entityTypes.get("Document").attributes.get("owner")).toEqual({
    type: { kind: "entity", name: "User" },
    required: true,
  })
  expect(authzModule(hamur, "client")).toBe("export default null;\n")

  const plain = await context({})
  const without = await plain.run()
  expect(without.authz).toBeUndefined()
  expect(authzModule(without, "server")).toBe("export default null;\n")
  expect(await Bun.file(join(plain.app.root, ".hamur/types/authz.d.ts")).exists()).toBe(false)
})

test("typegen writes the global HamurAuthz", async () => {
  const { app, run } = await context({
    "server/policies/schema.cedarschema": `namespace App {
  entity Role;
  entity Doc in [Role] { size: Long, sizes: Set<Long>, note?: String, at: datetime, price: decimal, ip: ipaddr, ttl: duration, owner: Role, readers: Set<Role>, meta: { a: Bool } } tags String;
  action group;
  action read in [group] appliesTo { principal: [Role], resource: [Doc, Role], context: { token?: String } };
}
`,
  })
  await run()
  const ref = (name: string) => `import("hamur/server").EntityRef<"${name}">`
  expect(await Bun.file(join(app.root, ".hamur/types/authz.d.ts")).text()).toBe(
    [
      "interface HamurAuthz {",
      "  entities: {",
      `    "App::Role": { attrs: {}; tags: never };`,
      `    "App::Doc": { attrs: { size: number | bigint; sizes: readonly (number | bigint)[]; note?: string; at: Date | { __extn: { fn: "datetime"; arg: string } }; price: { __extn: { fn: "decimal"; arg: string } }; ip: { __extn: { fn: "ip"; arg: string } }; ttl: { __extn: { fn: "duration"; arg: string } }; owner: ${ref("App::Role")}; readers: readonly ${ref("App::Role")}[]; meta: { a: boolean } }; tags: string };`,
      "  };",
      "  actions: {",
      `    "App::group": { principal: never; resource: never; context: {} };`,
      `    "App::read": { principal: "App::Role"; resource: "App::Doc" | "App::Role"; context: { token?: string } };`,
      "  };",
      "}",
      "",
    ].join("\n"),
  )
  expect(await Bun.file(join(app.root, ".hamur/types/hamur.d.ts")).text()).toContain(
    `/// <reference path="./authz.d.ts" />`,
  )
})

test("every authorization file error has its message", async () => {
  const cases: Array<[Record<string, string>, string]> = [
    [
      {
        "server/policies/schema.cedarschema": SCHEMA,
        "server/policies/docs.cedar": `// docs\n@id("doc")\npermit(principal action, resource);\n`,
      },
      coded("HAMUR_E1255", `expected "," after the principal scope, found "action"`, "server/policies/docs.cedar:3:18"),
    ],
    [
      {
        "server/policies/schema.cedarschema": SCHEMA,
        "server/policies/docs.cedar": `@id("doc-owner")
permit (principal is User, action in [Action::"view", Action::"update"], resource is Document)
when { resource.ownr == principal };
`,
      },
      coded(
        "HAMUR_E1257",
        `policy "doc-owner": Document has no attribute "ownr" (it has: owner, title, public, locked, editors)`,
        "server/policies/docs.cedar:3:8",
      ),
    ],
    [
      { "server/policies/docs.cedar": DOCS },
      coded("HAMUR_E1258", "server/policies has policies and no schema; write server/policies/schema.cedarschema"),
    ],
    [
      {
        "server/policies/schema.cedarschema": SCHEMA,
        "server/policies/two.cedarschema": `// more\nentity Document;\n`,
      },
      coded(
        "HAMUR_E1256",
        `entity type "Document" is declared twice (also server/policies/schema.cedarschema:4:1)`,
        "server/policies/two.cedarschema:2:1",
      ),
    ],
    [
      {
        "server/policies/schema.cedarschema": SCHEMA,
        "server/policies/docs.cedar": `// docs\n@id("doc-owner")\npermit (principal, action, resource);\n`,
        "server/policies/admin.cedar": `\n\n\n\n\n\n@id("doc-owner")\nforbid (principal, action, resource);\n`,
      },
      coded(
        "HAMUR_E1259",
        `Cedar policy id "doc-owner" is used twice: server/policies/admin.cedar:7 and server/policies/docs.cedar:2`,
      ),
    ],
  ]
  for (const [files, message] of cases) {
    const { run } = await context(files)
    expect(await failure(run())).toBe(message)
  }
})

test("every build error of server/policies/entities.ts has its message", async () => {
  const shown = "server/policies/entities.ts"
  const form = coded(
    "HAMUR_E1260",
    `${shown} must default-export defineEntities({ ... }), its sources written out and not spread`,
  )
  const spread = coded(
    "HAMUR_E1260",
    `${shown} must default-export defineEntities({ ... }), its sources written out and not spread`,
    shown,
  )
  const missing = (type: string) =>
    coded(
      "HAMUR_E1262",
      `${shown} has no source for "${type}", an entity type of the schema with attributes or parents; add sources.${type}`,
    )
  const cases: Array<[string | undefined, string]> = [
    [
      undefined,
      coded(
        "HAMUR_E1263",
        "server/policies has policies and no entities.ts; write server/policies/entities.ts with defineEntities({ principal, sources })",
      ),
    ],
    ["export default {};\n", form],
    ["const all = {};\nexport default defineEntities(all);\n", form],
    [entitiesWith("sources: { ...base }"), spread],
    [entitiesWith("sources"), spread],
    [entitiesWith("sources: { [type]: () => [] }"), spread],
    [
      entitiesWith("sources: { User: () => [], Document: () => [], Fodler: () => [] }"),
      coded("HAMUR_E1261", `sources.Fodler is not an entity type of the schema (did you mean "Folder"?)`, shown),
    ],
    [entitiesWith("sources: { User: () => [], Document: () => [] }"), missing("Folder")],
    [entitiesWith("sources: { Document: () => [] }"), `${missing("User")}\n${missing("Folder")}`],
  ]
  for (const [entities, message] of cases) {
    const { run } = await context({
      "server/policies/schema.cedarschema": SCHEMA,
      "server/policies/docs.cedar": DOCS,
      ...(entities === undefined ? {} : { [shown]: entities }),
    })
    expect(await failure(run())).toBe(message)
  }
})

test("every build error of the authorize key has its message", async () => {
  const policies = {
    "server/policies/schema.cedarschema": SCHEMA,
    "server/policies/docs.cedar": DOCS,
    "server/policies/entities.ts": ENTITIES,
  }
  const error = async (authorize: string, files: Record<string, string> = policies, more = "") => {
    const { run } = await context({
      ...files,
      "server/index.ts": `export { rename } from "./documents.ts";`,
      "server/documents.ts": `import { defineHandler } from "hamur/server";
export const rename = defineHandler({
  // who may rename
  ${authorize},
  ${more}
  handler: () => 1,
});`,
    })
    return failure(run())
  }
  const said = (text: string) => coded("HAMUR_E1170", `export "rename": ${text}`, "server/documents.ts")
  const resource = `resource: () => ({ type: "Document", id: "1" })`
  const literal = said("authorize must be an object literal; the build reads its action")
  expect(await error("authorize: rule")).toBe(literal)
  expect(await error("authorize")).toBe(literal)
  expect(await error(`authorize: { ...rule, ${resource} }`)).toBe(literal)
  expect(await error(`authorize: { action: name, ${resource} }`)).toBe(
    said("authorize.action must be a string literal"),
  )
  expect(await error(`authorize: { action: "updat", ${resource} }`)).toBe(
    said(`authorize.action "updat" is not an action of the authorization schema (did you mean "update"?)`),
  )
  expect(await error(`authorize: { action: "update", ${resource} }`, {})).toBe(
    said("authorize needs an authorization schema; write server/policies/schema.cedarschema"),
  )
  expect(await error(`authorize: { action: "update", ${resource}, denyStatus: 402 }`)).toBe(
    said("authorize.denyStatus must be 403 or 404"),
  )
  expect(await error(`authorize: { action: "update", resources: () => [] }`)).toBe(
    said(`authorize has no "resources" (it takes: action, resource, context, denyStatus)`),
  )
  expect(await error(`authorize: { action: "update", ${resource} }`, policies, `method: "GET", cache: {},`)).toBe(
    said("authorize cannot be used with cache or prerender: a stored answer is not checked"),
  )
})

test(
  "a route or a call with authorize is refused in a prerender",
  async () => {
    const files = {
      "server/policies/schema.cedarschema": SCHEMA,
      "server/policies/docs.cedar": DOCS,
      "server/policies/entities.ts": ENTITIES,
      "server/index.ts": `export { show } from "./documents.ts";`,
      "server/documents.ts": `import { defineHandler } from "hamur/server";
export const show = defineHandler({
  route: "/api/show",
  method: "GET",
  authorize: { action: "view", resource: () => ({ type: "Document", id: "1" }) },
  handler: () => 1,
});`,
    }
    const refused = async (more: Record<string, string>, config: string) =>
      failure(build(await (await context({ ...files, ...more }, config)).run()))
    expect(
      await refused(
        {},
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/api/show": { prerender: true } } }));`,
      ),
    ).toContain(
      "/api/show cannot be prerendered: server/documents.ts#show has authorize, and a stored answer is not checked",
    )
    const page = (reads: string) =>
      `import { read } from "hamur/app";\nimport { show } from "#server";\n${reads}\nexport default () => "home";\n`
    for (const config of [`preset: "static"`, `routeRules: { "/": { prerender: true } }`])
      for (const reads of [
        "export const reads = { doc: read(show) };",
        "const loadDoc = () => show().catch(() => null);\nexport const reads = { doc: read(loadDoc) };",
      ])
        expect(
          await refused(
            { "app/pages/index.ts": page(reads) },
            `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ${config} }));`,
          ),
        ).toContain(
          "/ cannot be prerendered: it calls server/documents.ts#show, which has authorize, and a stored answer is not checked",
        )
  },
  TIMEOUT,
)

test("the routes manifest names the action of a route that checks one", async () => {
  const { app, run } = await context({
    "server/policies/schema.cedarschema": SCHEMA,
    "server/policies/docs.cedar": DOCS,
    "server/policies/entities.ts": ENTITIES,
    "server/index.ts": `export { open, show } from "./documents.ts";`,
    "server/documents.ts": `import { defineHandler } from "hamur/server";
export const open = defineHandler({ route: "/api/open", method: "GET", handler: () => 1 });
export const show = defineHandler({
  route: "/api/documents/:id",
  method: "GET",
  authorize: { action: "view", async resource({ id }) { return { type: "Document", id }; }, denyStatus: 404 },
  handler: () => 1,
});`,
  })
  await run()
  const { server } = await Bun.file(join(app.root, ".hamur/routes.json")).json()
  expect(server).toEqual([
    { path: "/api/documents/:id", method: "GET", file: "server/documents.ts", authorize: { action: "view" } },
    { path: "/api/open", method: "GET", file: "server/documents.ts" },
  ])
})

test("a layer's entities.ts serves the app, and the app's own replaces it", async () => {
  const files = {
    "server/policies/schema.cedarschema": SCHEMA,
    "server/policies/docs.cedar": DOCS,
    ...LAYER,
    "layers/base/server/policies/entities.ts": ENTITIES,
  }
  const layered = await context(files, LAYERED)
  expect(posix((await layered.run()).authz!.entities)).toEndWith("/layers/base/server/policies/entities.ts")
  const own = await context({ ...files, "server/policies/entities.ts": ENTITIES }, LAYERED)
  expect((await own.run()).authz!.entities).toBe(join(own.app.root, "server/policies/entities.ts"))
})

test("the errors of one stage are reported together, a layer's file by its path from the app", async () => {
  const { run } = await context(
    {
      "server/policies/schema.cedarschema": SCHEMA,
      "server/policies/a.cedar": "permit (principal action, resource);",
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/server/policies/b.cedar": "forbid (principal, action resource);",
    },
    LAYERED,
  )
  expect(await failure(run())).toBe(
    [
      coded("HAMUR_E1255", `expected "," after the principal scope, found "action"`, "server/policies/a.cedar:1:19"),
      coded(
        "HAMUR_E1255",
        `expected "," after the action scope, found "resource"`,
        "layers/base/server/policies/b.cedar:1:27",
      ),
    ].join("\n"),
  )
})

test("a symlinked policy file and folder are read, and a folder that links back into its own path once", async () => {
  const { app, run } = await context({
    "server/policies/schema.cedarschema": SCHEMA,
    "server/policies/entities.ts": ENTITIES,
    "policies-elsewhere/linked.cedar": `@id("linked-forbid")\nforbid (principal, action, resource);\n`,
    "policies-elsewhere/more/inner.cedar": `@id("inner-permit")\npermit (principal, action, resource);\n`,
  })
  await symlink(join(app.root, "policies-elsewhere/linked.cedar"), join(app.root, "server/policies/linked.cedar"))
  await symlink(join(app.root, "policies-elsewhere/more"), join(app.root, "server/policies/more"))
  await mkdir(join(app.root, "server/policies/nested"), { recursive: true })
  await symlink(join(app.root, "server/policies"), join(app.root, "server/policies/nested/loop"))
  const { authz } = await run()
  expect(authz!.files.map(({ path }) => path)).toEqual(["linked.cedar", "more/inner.cedar", "schema.cedarschema"])
  expect(authz!.policies.map(({ id }) => id)).toEqual(["linked-forbid", "inner-permit"])
})

test(
  "an authorizedWhere call with literal arguments fails the build when a policy that can apply has no SQL form",
  async () => {
    const files = (action: string) => ({
      "server/policies/schema.cedarschema": SCHEMA,
      "server/policies/docs.cedar": `${DOCS}
@id("doc-shared")
permit (principal, action == Action::"view", resource is Document)
when { principal in Role::"admin" && resource.editors.containsAll([principal]) };
`,
      "server/policies/entities.ts": ENTITIES,
      "server/documents.ts": `import { authorizedWhere } from "hamur/server";
// authorizedWhere(event, "view", "Document")
export const where = (event) =>
  authorizedWhere(event, "${action}", "Document", { alias: "d" });
export const later = (event, action) => authorizedWhere(event, action, "Document");
`,
    })
    const { run } = await context(files("view"))
    expect(await failure(run())).toBe(
      coded(
        "HAMUR_E1264",
        'authorizedWhere("view", "Document"): Cedar policy "doc-shared" (docs.cedar:20) uses resource.editors.containsAll(…), which has no SQL form; list with canEach instead',
        "server/documents.ts:4",
      ),
    )
    const updates = await context(files("update"))
    expect(await failure(updates.run())).toBe("")

    const linked = files("update")
    linked["server/policies/docs.cedar"] += `@id("doc-link")
permit (principal == ?principal, action == Action::"update", resource == ?resource)
when { resource.editors.containsAll([principal]) };
`
    expect(await failure((await context(linked)).run())).toBe(
      coded(
        "HAMUR_E1264",
        'authorizedWhere("update", "Document"): Cedar policy "doc-link" (docs.cedar:23) uses resource.editors.containsAll(…), which has no SQL form; list with canEach instead',
        "server/documents.ts:4",
      ),
    )
  },
  TIMEOUT,
)

test("two actions with one name, a quoted id and a namespaced one, fail as a schema error naming both", async () => {
  const { run } = await context({
    "server/policies/schema.cedarschema": `entity User;
action "App::view" appliesTo { principal: [User], resource: [User] };
namespace App {
  action view appliesTo { principal: [User], resource: [User] };
}
`,
  })
  expect(await failure(run())).toBe(
    coded(
      "HAMUR_E1256",
      `action App::Action::"view" has the name "App::view" of action Action::"App::view" (server/policies/schema.cedarschema:2:1); rename one`,
      "server/policies/schema.cedarschema:4:3",
    ),
  )
})

test(
  "a client import of #hamur/authz/policies is refused as server-only",
  async () => {
    const { run } = await context({
      "server/policies/schema.cedarschema": SCHEMA,
      "server/policies/docs.cedar": DOCS,
      "server/policies/entities.ts": ENTITIES,
      "app/pages/index.ts": `import set from "#hamur/authz/policies";\nexport default () => String(set);`,
    })
    expect(await failure(buildClient(await run()))).toContain(
      "#hamur/authz/policies is server-only (server-only) and cannot be imported from client code: app/pages/index.ts → #hamur/authz/policies",
    )
  },
  TIMEOUT,
)

test(
  "an app without server/policies/ builds a server output with no engine code",
  async () => {
    const { app, run } = await context({})
    await build(await run())
    const parts: string[] = []
    for await (const file of new Bun.Glob("**/*.{js,mjs}").scan({ cwd: join(app.root, ".output/server") }))
      parts.push(await Bun.file(join(app.root, ".output/server", file)).text())
    expect(parts.length).toBeGreaterThan(0)
    expect(parts.join("\n")).not.toMatch(ENGINE_MARKER)
  },
  TIMEOUT,
)
