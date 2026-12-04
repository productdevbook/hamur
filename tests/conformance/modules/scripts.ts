import { pagePath, type ConformanceCheck, type ConformanceLibrary } from "../module-runner.ts"

export const module = "@hamur/scripts"

/** The file every page loads; each run counts, so a second load of it shows. */
export const SCRIPT = "window.__scriptRuns = (window.__scriptRuns || 0) + 1;\n"

const BUMP = `const bump = (name: string): void => {
  (window as any)[name] = ((window as any)[name] ?? 0) + 1;
};`

/** The first caller records each status it shows in `window.__scriptStatuses`; the second puts its handle on `window.__second`. */
function twoCallers(library: ConformanceLibrary): Record<string, string> {
  const adapter = `@hamur/adapter-${library}`
  const entry = `@hamur/scripts/${library}`
  const record = `((window as any).__scriptStatuses ??= []).push`
  const markup = (first: string, second: string) =>
    `<main><h1>Scripts module</h1>${first}${second}<Link to="/scripts-nav">Scripts nav</Link></main>`
  if (library === "html") {
    return {
      [pagePath(library, "scripts-two")]: `import { Link } from "${adapter}";
import { useScript } from "${entry}";

export default function Page(): string {
  const first = useScript("/s.js");
  const second = useScript("/s.js");
  if (typeof window !== "undefined" && (window as any).__scriptStatuses === undefined) {
    ${record}(first.status.get());
    first.status.subscribe((status) => ${record}(status));
    (window as any).__second = second;
  }
  return \`<main><h1>Scripts module</h1><p>first: \${first.status.get()}</p><p>second: \${second.status.get()}</p>\${Link({ to: "/scripts-nav", children: "Scripts nav" })}</main>\`;
}
`,
    }
  }
  if (library === "svelte") {
    return {
      "app/components/ScriptsCaller.svelte": `<script lang="ts">
  import { onMount } from "svelte";
  import { useScript } from "${entry}";

  let { label }: { label: string } = $props();
  const script = useScript("/s.js");
  $effect(() => {
    if (label === "first") ${record}(script.status.current);
  });
  onMount(() => {
    if (label === "second") (window as any).__second = script;
  });
</script>

<p>{\`\${label}: \${script.status.current}\`}</p>
`,
      [pagePath(library, "scripts-two")]: `<script lang="ts">
  import { Link } from "${adapter}";
  import ScriptsCaller from "../components/ScriptsCaller.svelte";
</script>

${markup('<ScriptsCaller label="first" />', '<ScriptsCaller label="second" />')}
`,
    }
  }
  if (library === "vue") {
    return {
      [pagePath(library, "scripts-two")]: `<script setup lang="ts">
import { defineComponent, h, onMounted, watch } from "vue";
import { Link } from "${adapter}";
import { useScript } from "${entry}";

const First = defineComponent({
  setup() {
    const { status } = useScript("/s.js");
    if (typeof window !== "undefined") watch(status, (value) => ${record}(value), { immediate: true });
    return () => h("p", \`first: \${status.value}\`);
  },
});
const Second = defineComponent({
  setup() {
    const script = useScript("/s.js");
    onMounted(() => {
      (window as any).__second = script;
    });
    return () => h("p", \`second: \${script.status.value}\`);
  },
});
</script>

<template>
  ${markup("<First />", "<Second />")}
</template>
`,
    }
  }
  if (library === "solid") {
    return {
      [pagePath(library, "scripts-two")]: `import { createEffect, onSettled } from "solid-js";
import { Link } from "${adapter}";
import { useScript } from "${entry}";

function First() {
  const script = useScript("/s.js");
  createEffect(script.status, (status) => {
    ${record}(status);
  });
  return <p>{\`first: \${script.status()}\`}</p>;
}

function Second() {
  const script = useScript("/s.js");
  onSettled(() => {
    (window as any).__second = script;
  });
  return <p>{\`second: \${script.status()}\`}</p>;
}

export default function Page() {
  return ${markup("<First />", "<Second />")};
}
`,
    }
  }
  const hooks = library === "react" ? "react" : "preact/hooks"
  return {
    [pagePath(library, "scripts-two")]: `import { useEffect } from "${hooks}";
import { Link } from "${adapter}";
import { useScript } from "${entry}";

function First() {
  const script = useScript("/s.js");
  useEffect(() => {
    ${record}(script.status);
  }, [script.status]);
  return <p>{\`first: \${script.status}\`}</p>;
}

function Second() {
  const script = useScript("/s.js");
  useEffect(() => {
    (window as any).__second = script;
  });
  return <p>{\`second: \${script.status}\`}</p>;
}

export default function Page() {
  return ${markup("<First />", "<Second />")};
}
`,
  }
}

/** `Script` counts its `onLoad` in `window.__scriptLoads` and its `onReady` in `window.__scriptReady`. */
function componentPage(library: ConformanceLibrary): string {
  const adapter = `@hamur/adapter-${library}`
  const entry = `@hamur/scripts/${library}`
  if (library === "html") {
    return `import { Link } from "${adapter}";
import { Script } from "${entry}";

${BUMP}

export default function Page(): string {
  return \`<main><h1>Script component</h1>\${Script({ src: "/s.js", onLoad: () => bump("__scriptLoads"), onReady: () => bump("__scriptReady") })}\${Link({ to: "/scripts-nav", children: "Scripts nav" })}</main>\`;
}
`
  }
  if (library === "vue") {
    return `<script setup lang="ts">
import { Link } from "${adapter}";
import { Script } from "${entry}";

${BUMP}
</script>

<template>
  <main><h1>Script component</h1><Script src="/s.js" @load="bump('__scriptLoads')" @ready="bump('__scriptReady')" /><Link to="/scripts-nav">Scripts nav</Link></main>
</template>
`
  }
  const markup = `<main><h1>Script component</h1><Script src="/s.js" onLoad={() => bump("__scriptLoads")} onReady={() => bump("__scriptReady")} /><Link to="/scripts-nav">Scripts nav</Link></main>`
  if (library === "svelte")
    return `<script lang="ts">\n  import { Link } from "${adapter}";\n  import { Script } from "${entry}";\n\n  ${BUMP}\n</script>\n\n${markup}\n`
  return `import { Link } from "${adapter}";\nimport { Script } from "${entry}";\n\n${BUMP}\n\nexport default function Page() {\n  return ${markup};\n}\n`
}

/** The page itself calls `useScript` with the `"server"` trigger. */
function serverPage(library: ConformanceLibrary): string {
  const adapter = `@hamur/adapter-${library}`
  const entry = `@hamur/scripts/${library}`
  const call = `useScript("/s.js", { trigger: "server" })`
  if (library === "html") {
    return `import { Link } from "${adapter}";
import { useScript } from "${entry}";

export default function Page(): string {
  const script = ${call};
  return \`<main><h1>Server script</h1><p>server: \${script.status.get()}</p>\${Link({ to: "/scripts-nav", children: "Scripts nav" })}</main>\`;
}
`
  }
  const status = {
    vue: "status",
    svelte: "script.status.current",
    solid: "script.status()",
    react: "script.status",
    preact: "script.status",
  }[library]
  const markup = (text: string) =>
    `<main><h1>Server script</h1><p>${text}</p><Link to="/scripts-nav">Scripts nav</Link></main>`
  if (library === "vue")
    return `<script setup lang="ts">\nimport { Link } from "${adapter}";\nimport { useScript } from "${entry}";\n\nconst { status } = ${call};\n</script>\n\n<template>\n  ${markup("{{ `server: ${status}` }}")}\n</template>\n`
  if (library === "svelte")
    return `<script lang="ts">\n  import { Link } from "${adapter}";\n  import { useScript } from "${entry}";\n\n  const script = ${call};\n</script>\n\n${markup(`{\`server: \${${status}}\`}`)}\n`
  return `import { Link } from "${adapter}";\nimport { useScript } from "${entry}";\n\nexport default function Page() {\n  const script = ${call};\n  return ${markup(`{\`server: \${${status}}\`}`)};\n}\n`
}

function navPage(library: ConformanceLibrary): string {
  const adapter = `@hamur/adapter-${library}`
  const links: Array<[string, string]> = [
    ["/scripts-two", "Two callers"],
    ["/scripts-component", "Script component"],
    ["/scripts-server", "Server script"],
  ]
  if (library === "html")
    return `import { Link } from "${adapter}";\nexport default function Page(): string {\n  return \`<main><h1>Scripts nav</h1>${links.map(([to, label]) => `\${Link({ to: "${to}", children: "${label}" })}`).join("")}</main>\`;\n}\n`
  const markup = `<main><h1>Scripts nav</h1>${links.map(([to, label]) => `<Link to="${to}">${label}</Link>`).join("")}</main>`
  if (library === "vue")
    return `<script setup lang="ts">\nimport { Link } from "${adapter}";\n</script>\n\n<template>\n  ${markup}\n</template>\n`
  if (library === "svelte") return `<script lang="ts">\n  import { Link } from "${adapter}";\n</script>\n\n${markup}\n`
  return `import { Link } from "${adapter}";\nexport default function Page() {\n  return ${markup};\n}\n`
}

export const files = (library: ConformanceLibrary): Record<string, string | Uint8Array> => ({
  "public/s.js": SCRIPT,
  [pagePath(library, "scripts-nav")]: navPage(library),
  ...twoCallers(library),
  [pagePath(library, "scripts-component")]: componentPage(library),
  [pagePath(library, "scripts-server")]: serverPage(library),
})

const TAG = /<script\b[^>]*\bsrc="\/s\.js"/
const SERVER_TAG = /<script\b(?=[^>]* src="\/s\.js")(?=[^>]* async)(?=[^>]* data-hamur-script="\/s\.js")[^>]*>/
const text = (label: string, status: string) => new RegExp(`${label}:(?:\\s|<!--.*?-->)*${status}`)

export const checks: ConformanceCheck[] = [
  {
    name: 'two components calling useScript("/s.js") render awaitingLoad, and the SSR HTML has no <script src="/s.js">',
    path: "/scripts-two",
    contains: ["Scripts module", text("first", "awaitingLoad"), text("second", "awaitingLoad")],
    excludes: [TAG],
  },
  {
    name: 'a Script with the default trigger writes no <script src="/s.js"> on the server',
    path: "/scripts-component",
    contains: ["Script component"],
    excludes: [TAG],
  },
  {
    name: 'trigger "server" writes the tag in the SSR head with data-hamur-script, and the status is loading',
    path: "/scripts-server",
    contains: ["Server script", text("server", "loading"), SERVER_TAG],
  },
]
