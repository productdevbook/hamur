import { afterAll, afterEach, beforeAll, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  editorArgv,
  findEditor,
  openInEditorResponse,
  splitCommand,
  type EditorEnv,
  type OpenInEditorOptions,
} from "./editor.ts"

let base: string
let root: string
let layer: string
let file: string

beforeAll(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), "hamur-editor-")))
  root = join(base, "app")
  layer = join(base, "layer")
  await mkdir(join(root, "app/pages"), { recursive: true })
  await mkdir(join(layer, "app"), { recursive: true })
  await mkdir(join(base, "appx"), { recursive: true })
  file = join(root, "app/pages/index.tsx")
  await writeFile(file, "export default 1;\n")
  await writeFile(join(layer, "app/layer.ts"), "export {};\n")
  await writeFile(join(base, "secret.txt"), "secret\n")
  await writeFile(join(base, "appx/neighbour.ts"), "export {};\n")
  await symlink(join(base, "secret.txt"), join(root, "escape.txt"))
  await symlink(join(base, "appx"), join(root, "linked-dir"))
  await symlink(file, join(root, "inside-link.tsx"))
  await symlink(join(base, "gone.txt"), join(root, "dangling-out.txt"))
  await symlink(join(base, "gone-dir"), join(root, "dangling-dir"))
})

afterAll(async () => {
  await rm(base, { recursive: true, force: true })
})

let spawn: ReturnType<typeof spawnSpy> | undefined
afterEach(() => {
  spawn?.mockRestore()
  spawn = undefined
})

function spawnSpy() {
  return spyOn(Bun, "spawn").mockImplementation((() => ({ unref() {} })) as unknown as typeof Bun.spawn)
}

const post = (body: unknown, headers: Record<string, string> = { "content-type": "application/json" }): Request =>
  new Request("http://localhost:3000/_hamur/open-in-editor", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  })

async function open(
  request: Request,
  options: Partial<OpenInEditorOptions> = {},
): Promise<{ status: number; text: string; argv?: string[]; spawnOptions?: Record<string, unknown> }> {
  const spy = spawnSpy()
  try {
    const response = await openInEditorResponse(request, {
      rootDir: root,
      roots: [root, layer],
      env: { HAMUR_EDITOR: "code" },
      which: () => null,
      ...options,
    })
    const call = spy.mock.calls[0] as unknown as [string[], Record<string, unknown>] | undefined
    return {
      status: response.status,
      text: await response.text(),
      ...(call ? { argv: call[0], spawnOptions: call[1] } : {}),
    }
  } finally {
    spy.mockRestore()
  }
}

test("each editor found on PATH gets its own command line, spawned without a shell, detached, output ignored", async () => {
  const lines: Record<string, string[]> = {
    code: ["code", "-g", `${file}:12:5`],
    cursor: ["cursor", "-g", `${file}:12:5`],
    zed: ["zed", `${file}:12:5`],
    webstorm: ["webstorm", "--line", "12", "--column", "5", file],
    subl: ["subl", `${file}:12:5`],
  }
  for (const [name, argv] of Object.entries(lines)) {
    const answer = await open(post({ file: "app/pages/index.tsx", line: 12, column: 5 }), {
      env: {},
      which: (command) => (command === name ? `/usr/local/bin/${command}` : null),
    })
    expect({ name, ...answer }).toEqual({
      name,
      status: 204,
      text: "",
      argv,
      spawnOptions: { stdin: "ignore", stdout: "ignore", stderr: "ignore", detached: true },
    })
  }
})

test("the first of code, cursor, zed, webstorm, subl on PATH wins", () => {
  expect(findEditor({}, (command) => (command === "zed" || command === "subl" ? `/bin/${command}` : null))).toEqual([
    "zed",
  ])
  expect(findEditor({}, () => null)).toBeUndefined()
})

test("HAMUR_EDITOR is used as given, VISUAL and EDITOR are skipped when they name a terminal editor", () => {
  const which = (command: string) => (command === "cursor" ? "/bin/cursor" : null)
  expect(findEditor({ HAMUR_EDITOR: "vim", VISUAL: "code" }, which)).toEqual(["vim"])
  expect(findEditor({ VISUAL: "zed --new", EDITOR: "code" }, which)).toEqual(["zed", "--new"])
  for (const editor of ["vi", "vim", "nvim", "nano -w", "emacs", "micro", "hx", "kak", "pico", "ed", "/usr/bin/nvim"]) {
    const env: EditorEnv = { VISUAL: editor, EDITOR: editor }
    expect({ editor, found: findEditor(env, which) }).toEqual({ editor, found: ["cursor"] })
  }
  expect(findEditor({ VISUAL: "vim", EDITOR: "subl -n" }, which)).toEqual(["subl", "-n"])
  for (const editor of [
    "emacs -nw",
    "vim.basic",
    "/usr/bin/nvim",
    "/usr/bin/vim.tiny",
    "emacsclient -t",
    "emacsclient -nw",
    "emacsclient --tty",
  ]) {
    expect({ editor, found: findEditor({ VISUAL: editor, EDITOR: editor }, which) }).toEqual({
      editor,
      found: ["cursor"],
    })
  }
  expect(findEditor({ VISUAL: "emacsclient -c" }, which)).toEqual(["emacsclient", "-c"])
  expect(findEditor({ HAMUR_EDITOR: "emacsclient -t" }, which)).toEqual(["emacsclient", "-t"])
})

test("the editor command keeps quoted paths and its leading arguments, and other editors get the file alone", () => {
  expect(splitCommand(`"/Applications/My Editor/bin/code" --reuse-window`)).toEqual([
    "/Applications/My Editor/bin/code",
    "--reuse-window",
  ])
  expect(splitCommand(`  code   --wait '' x`)).toEqual(["code", "--wait", "", "x"])
  expect(splitCommand("code; rm -rf /")).toEqual(["code;", "rm", "-rf", "/"])
  expect(editorArgv(["/Applications/My Editor/bin/code", "--reuse-window"], "/a/b.ts", 3, 4)).toEqual([
    "/Applications/My Editor/bin/code",
    "--reuse-window",
    "-g",
    "/a/b.ts:3:4",
  ])
  expect(editorArgv(["idea"], "/a/b.ts", 3, 4)).toEqual(["idea", "--line", "3", "--column", "4", "/a/b.ts"])
  expect(editorArgv(["gedit"], "/a/b.ts", 3, 4)).toEqual(["gedit", "/a/b.ts"])
})

test("HAMUR_EDITOR with arguments opens the real path; line and column default to 1", async () => {
  const answer = await open(post({ file: "app/pages/index.tsx" }), { env: { HAMUR_EDITOR: "code --reuse-window" } })
  expect(answer).toMatchObject({ status: 204, text: "", argv: ["code", "--reuse-window", "-g", `${file}:1:1`] })
  expect((await open(post({ file: "inside-link.tsx", line: 2 }))).argv).toEqual(["code", "-g", `${file}:2:1`])
  expect((await open(post({ file: join(layer, "app/layer.ts"), line: 1, column: 1 }))).argv).toEqual([
    "code",
    "-g",
    `${join(layer, "app/layer.ts")}:1:1`,
  ])
})

test("a file outside rootDir and the layer roots answers 403, a symlink or `..` escape included, before any 404", async () => {
  for (const outside of [
    "/etc/passwd",
    "../secret.txt",
    "app/../../secret.txt",
    "escape.txt",
    "linked-dir/neighbour.ts",
    join(base, "appx/neighbour.ts"),
    "../missing.ts",
    "/nowhere/at/all.ts",
    "dangling-out.txt",
    "dangling-dir/x.ts",
  ]) {
    const answer = await open(post({ file: outside, line: 1 }))
    expect({ outside, ...answer }).toEqual({ outside, status: 403, text: `${outside} is outside the app` })
  }
})

test("a missing file inside the app answers 404", async () => {
  expect(await open(post({ file: "app/pages/missing.tsx" }))).toEqual({
    status: 404,
    text: "app/pages/missing.tsx does not exist",
  })
  expect(await open(post({ file: "app/pages" }))).toEqual({ status: 404, text: "app/pages does not exist" })
})

test("a body that is not { file, line?, column? } answers 400", async () => {
  const bad = [
    post("not json"),
    post([]),
    post({}),
    post({ file: "" }),
    post({ file: 1 }),
    post({ file: "app/pages/index.tsx\0.png" }),
    post({ file: "app/pages/index.tsx", line: 0 }),
    post({ file: "app/pages/index.tsx", line: -1 }),
    post({ file: "app/pages/index.tsx", line: 1.5 }),
    post({ file: "app/pages/index.tsx", line: "3" }),
    post({ file: "app/pages/index.tsx", column: 0 }),
    post({ file: "app/pages/index.tsx" }, { "content-type": "text/plain" }),
    post({ file: "app/pages/index.tsx", pad: "x".repeat(20_000) }),
  ]
  for (const request of bad)
    expect(await open(request)).toEqual({ status: 400, text: "open-in-editor needs { file, line?, column? }" })
})

test("only POST is answered", async () => {
  const answer = await open(new Request("http://localhost:3000/_hamur/open-in-editor"))
  expect(answer.status).toBe(405)
})

test("no editor answers 501, and a spawn that throws answers 500", async () => {
  expect(await open(post({ file: "app/pages/index.tsx" }), { env: { VISUAL: "vim" } })).toEqual({
    status: 501,
    text: "No editor found; set HAMUR_EDITOR",
  })
  spawn = spyOn(Bun, "spawn").mockImplementation((() => {
    throw new Error("Executable not found in $PATH")
  }) as unknown as typeof Bun.spawn)
  const response = await openInEditorResponse(post({ file: "app/pages/index.tsx" }), {
    rootDir: root,
    roots: [root],
    env: { HAMUR_EDITOR: "nope-editor" },
  })
  expect({ status: response.status, text: await response.text() }).toEqual({
    status: 500,
    text: "Could not start nope-editor: Executable not found in $PATH",
  })
})
