import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E1001: {
    title: "A page file has the name of a metadata file",
    message:
      '"{name}" is the name of a metadata file; {metadata} is a .png, .jpg, .jpeg or .gif file, and a generated one comes from @hamur/og-image or a handler route',
    cause:
      "A file in `app/pages/` is named like a metadata file (`icon`, `favicon`, `apple-icon` and the like), which Hamur serves as an image, not as a page.",
    fix: "Rename the page, or make the metadata file a `.png`, `.jpg`, `.jpeg` or `.gif`. A generated one comes from `@hamur/og-image` or a handler route.",
  },
  HAMUR_E1002: {
    title: "A param has an invalid name",
    message: 'Invalid param name "{name}" in {file}: names must match {pattern}',
    cause: "A `[param]` in a page file name is not a valid param name.",
    fix: "Rename the param so it matches the pattern the message names.",
  },
  HAMUR_E1003: {
    title: "A page file name holds a reserved character",
    message:
      'Reserved character "{reserved}" in segment "{segment}" of {file}: it is route syntax and cannot appear in a page file name; write [x+{hex}] for it',
    cause: "A segment of a page file name holds a character that is route syntax.",
    fix: "Write the character as `[x+HH]`, with its hex code.",
  },
  HAMUR_E1004: {
    title: "A page file name holds a malformed escape",
    message: 'Bad escape "{token}" in {file}: write [x+HH] with two hex digits or [u+HHHH] with four',
    cause: "A bracket escape in a page file name is not `[x+HH]` with two hex digits or `[u+HHHH]` with four.",
    fix: "Fix the escape.",
  },
  HAMUR_E1005: {
    title: "An escape in a page file name stands for /",
    message: '"{token}" in {file} stands for "/", which separates path segments',
    cause: "An escape in a page file name stands for `/`, which separates path segments.",
    fix: "Use a folder to make a segment, and do not escape `/`.",
  },
  HAMUR_E1006: {
    title: "An escape in a page file name stands for a control character",
    message: '"{token}" in {file} stands for a control character',
    cause:
      "A `[x+HH]` or `[u+HHHH]` escape in a page file name gives a code point below `0x20` or from `0x7f` to `0x9f`, which a URL path cannot hold.",
    fix: "Use a printable character.",
  },
  HAMUR_E1007: {
    title: "An escape in a page file name stands for a surrogate",
    message: '"{token}" in {file} is a surrogate, not a character',
    cause: "An escape in a page file name is a surrogate half, not a character.",
    fix: "Write the whole character with `[u+HHHH]` of a code point that is not a surrogate.",
  },
  HAMUR_E1008: {
    title: "A page file name has unbalanced brackets",
    message: 'Unbalanced brackets in segment "{segment}" of {file}',
    cause: "A segment of a page file name has an opening bracket without its closing bracket, or the other way round.",
    fix: "Balance the brackets.",
  },
  HAMUR_E1009: {
    title: "A catch-all param shares its segment",
    message: "A catch-all param takes its whole segment: {file}",
    cause: "A catch-all param (`[...slug]`) shares its segment with other text or params.",
    fix: "Give the catch-all param its own segment.",
  },
  HAMUR_E1010: {
    title: "An optional param shares its segment",
    message: "A segment holds one optional param and no other param: {file}",
    cause: "An optional param (`[[id]]`) shares its segment with other text or params.",
    fix: "Give the optional param its own segment.",
  },
  HAMUR_E1011: {
    title: "A catch-all param is not the last segment",
    message: "A catch-all param must be the last segment of the path: {file}",
    cause: "A segment follows a catch-all param (`[...name]`), so one URL could fill the param in several ways.",
    fix: "Move it to the last segment.",
  },
  HAMUR_E1012: {
    title: "A param is used twice in one path",
    message: 'Param "{param}" is used twice in {file}',
    cause: "A path uses one param name twice.",
    fix: "Rename one of the params.",
  },
  HAMUR_E1013: {
    title: "A slot holds a slot",
    message: "a slot holds no slot",
    cause: "A slot folder (`@name`) holds another slot folder.",
    fix: "Put the inner slot beside the outer slot, in the folder of the page.",
  },
  HAMUR_E1014: {
    title: "A slot at the root has no page",
    message:
      "a slot belongs to the page beside its folder, and {shown} has none; put the pages in a group with a layout, {group}.<ext> and {group}/",
    cause: "A slot at the root of the pages folder has no page it can belong to.",
    fix: "Put the pages in a group with a layout, as the message shows.",
  },
  HAMUR_E1015: {
    title: "A slot belongs to a page that does not exist",
    message: "a slot belongs to the page {owner}.<ext>, which does not exist",
    cause: "A slot folder sits beside a page file that does not exist. A slot renders next to its page.",
    fix: "Add the page, or move the slot.",
  },
  HAMUR_E1016: {
    title: "An intercepting folder is outside a slot",
    message: "an intercepting folder goes inside a slot folder (@<name>/)",
    cause: "An intercepting folder (`(.)`, `(..)`, `(...)`) is not inside a slot folder.",
    fix: "Move it into a slot folder (`@name/`).",
  },
  HAMUR_E1017: {
    title: "(..) goes above the root",
    message: "(..) goes above /",
    cause: "An intercepting folder written with `(..)` goes up a level above the URL root.",
    fix: "Remove a `(..)`, or use `(...)` to start from the root.",
  },
  HAMUR_E1018: {
    title: "A named view is not in a slot folder",
    message:
      "a named view is a slot; move it to {base}/index{extension} (its page) or {base}/default{extension} (every URL)",
    cause: "A named view is declared outside a slot folder.",
    fix: "Move it to the `index` file of its slot (for its page) or to `default` (for every URL), as the message says.",
  },
  HAMUR_E1019: {
    title: "A meta path or alias is an invalid pattern",
    message: 'meta.{key} "{pattern}" in {shown}: {reason}',
    cause: "A `meta.path` or `meta.alias` of a page is not a valid route pattern. The message ends with the reason.",
    fix: "Fix the pattern.",
  },
  HAMUR_E1020: {
    title: "A server-only page has child routes",
    message:
      "meta.serverOnly in {shown}: a page with child routes renders them in its markup, which never hydrates; set it on the child pages",
    cause:
      "A page with child routes sets `meta.serverOnly`. It renders the children in its markup, which never hydrates.",
    fix: "Set `meta.serverOnly` on the child pages.",
  },
  HAMUR_E1021: {
    title: "A server-only page is in a slot or an intercepting folder",
    message:
      "meta.serverOnly in {shown}: a page in a slot or an intercepting folder cannot be server-only, since a navigation takes only the main page's markup from its document",
    cause:
      "A page in a slot or an intercepting folder sets `meta.serverOnly`. A navigation takes only the main page's markup from the document.",
    fix: "Remove `meta.serverOnly` from that page.",
  },
  HAMUR_E1022: {
    title: "meta.path is set on a page with child routes",
    message: "meta.path in {shown}: a page with child routes keeps its file path",
    cause: "A page with child routes sets `meta.path`.",
    fix: "Remove `meta.path`; the page keeps its file path. Set it on the child pages if you need.",
  },
  HAMUR_E1023: {
    title: "meta.path lacks the param of a matcher",
    message: 'meta.path "{path}" in {shown} has no param "{param}" for the matcher "{matcher}"',
    cause: "A `meta.path` is missing a param the page's matcher needs.",
    fix: "Add the param to `meta.path`.",
  },
  HAMUR_E1024: {
    title: "meta.alias has other params than its page",
    message: 'meta.alias "{alias}" in {shown} must have the params of {path} ({own})',
    cause: "A `meta.alias` does not have the same params as its page.",
    fix: "Give the alias exactly the params the page has.",
  },
  HAMUR_E1025: {
    title: "searchKeys is not an array of string literals",
    message: "searchKeys must be an array of string literals",
    cause: "`searchKeys` of a page is not an array of string literals. The build reads it without running the file.",
    fix: 'Write `searchKeys` as `["q", "page"]`.',
    retired: true,
  },
  HAMUR_E1026: {
    title: "dynamicParams is not a literal boolean",
    message: "meta.dynamicParams in {shown} must be the literal true or false",
    cause:
      "`meta.dynamicParams` of a page is not the literal `true` or `false`. The build reads it without running the file.",
    fix: "Write the literal.",
  },
  HAMUR_E1027: {
    title: "blocking is not the literal false",
    message: "blocking in {shown} must be the literal false",
    cause: "`blocking` is not the literal `false`. The build reads it without running the file.",
    fix: "Write `blocking = false`, or remove it.",
    retired: true,
  },
  HAMUR_E1028: {
    title: "A page file exports a name that never runs in it",
    message: "{shown} exports {name}, which never runs and reaches the browser: {advice}",
    cause: "A page file exports a name that never runs there, and its code would reach the browser.",
    fix: "Remove the export and write what the message names: the page's data in `export const reads`, `useHead` and `useResponseHeader` in the component, a handler for a form.",
  },
  HAMUR_E1029: {
    title: "A load file has a .tsx or .jsx extension",
    message: "a load file ends in .ts, .mts, .js or .mjs",
    cause: "A load file ends in `.tsx` or `.jsx`.",
    fix: "Rename it to `.ts`, `.mts`, `.js` or `.mjs`.",
    retired: true,
  },
  HAMUR_E1030: {
    title: "A file name looks like a misspelled special file",
    message: "{subject} looks like a misspelled {correct}: rename it",
    cause:
      "A file name is close to the name of a special file, such as a layout or a boundary, and is probably misspelled.",
    fix: "Rename the file to the special name, or to a name that is not close to one.",
  },
  HAMUR_E1031: {
    title: "A file exports a load that nothing reads",
    message: "{file} exports load, which nothing reads: load goes in a <page>.load.ts file beside its page",
    cause: "A page file exports `load`, which nothing reads.",
    fix: "Move `load` to `<page>.load.ts` beside the page.",
    retired: true,
  },
  HAMUR_E1032: {
    title: "A file under app/pages exports a list of paths the build does not read there",
    message: "{file} exports {name}; {advice}",
    cause:
      "A page file exports `dynamicParams` or `generateStaticParams`, which the build does not read, or a file that is no page exports `entries`.",
    fix: "Write `dynamicParams` as a key of `meta`, in an `.mdx` page in its frontmatter, and name the list `entries`. Only a page lists its paths: move `entries` of another file to the page.",
  },
  HAMUR_E1033: {
    title: "A boundary file has no page",
    message: "{file} is the {kind} of {page}, which is not a page; add the page, or serve {path} from {other}",
    cause: "A boundary file (`.error`, `.pending`, `.not-found`) has no page beside it.",
    fix: "Add the page, or serve the path from the shown folder.",
  },
  HAMUR_E1034: {
    title: "One page or folder has two boundary files of one kind",
    message: "Two {kind} for {place}: {first} and {second}",
    cause: "A page or folder has two boundary files of the same kind.",
    fix: "Keep one.",
  },
  HAMUR_E1035: {
    title: "One folder has two route templates",
    message: "Two route templates for the folder {folder}: {first} and {second}",
    cause: "A folder has two route template files.",
    fix: "Keep one.",
  },
  HAMUR_E1036: {
    title: "A folder config has a wrong extension",
    message: "a folder config ends in {list} or {last}",
    cause: "A folder config file has an extension that no folder config takes.",
    fix: "Rename it to one of the extensions the message lists.",
  },
  HAMUR_E1037: {
    title: "One folder has two folder configs",
    message: "Two folder configs for the folder {folder}: {first} and {second}",
    cause: "A folder has two folder config files.",
    fix: "Keep one.",
  },
  HAMUR_E1038: {
    title: "A folder's pending component is named loading",
    message: "a folder's pending component is {pending}",
    cause: "A folder's pending component has the name `loading`, which Hamur does not read.",
    fix: "Rename it as the message shows.",
  },
  HAMUR_E1039: {
    title: "A folder layout file stands in for its parent page",
    message: "a folder's layout is its parent page {owner}{extension}{group}",
    cause: "A file in a folder, named like the folder's layout, is the page of the parent.",
    fix: "Rename the file as the message shows.",
  },
  HAMUR_E1040: {
    title: "A route's path is an invalid pattern",
    message: "{reason} (from {file})",
    cause: "The path of a route is not a valid pattern. The message names the reason and the route's file.",
    fix: "Fix the file name or `meta.path`.",
  },
  HAMUR_E1041: {
    title: "A page names an unknown param matcher",
    message: 'Unknown param matcher "{matcher}" in {file} (no {expected})',
    cause: "A page param names a matcher (`[id=integer]`) that is not in `app/params/`.",
    fix: "Add the matcher file `app/params/<name>.ts`, or fix the name.",
  },
  HAMUR_E1042: {
    title: "A layout file has no folder",
    message: "{file} is the layout of {folder}/, which does not exist",
    cause: "A layout file is named for a folder that does not exist.",
    fix: "Add the folder, or rename the layout.",
  },
  HAMUR_E1043: {
    title: "Two pages serve one route",
    message: "Duplicate route {path}: {first} and {second}",
    cause: "Two page files give the same route.",
    fix: "Keep one, or change the path of one of them.",
  },
  HAMUR_E1044: {
    title: "An intercepting page intercepts a URL no page serves",
    message: "{file} intercepts {path}, which no page serves",
    cause: "An intercepting page intercepts a URL that no page serves.",
    fix: "Add the page it intercepts, or fix the intercepting folder's path.",
  },
  HAMUR_E1045: {
    title: "A slot page serves a URL no page serves",
    message: "{file} serves {path}, which no page serves; a slot renders only beside a page of the same URL",
    cause: "A slot page serves a URL that no page serves. A slot renders only beside a page of the same URL.",
    fix: "Add the page, or move the slot page.",
  },
  HAMUR_E1046: {
    title: "Two routes have one name",
    message: 'Duplicate route name "{name}": {first} and {second}',
    cause: "Two routes have the same name.",
    fix: "Rename one of them.",
  },
  HAMUR_E1047: {
    title: "An index page leaves its parent page with meta.parents",
    message:
      "{file} sets meta.parents: {value}, but it is the index of {ancestor}, which would then answer {path} as well ({ancestor} and {file}); an index page cannot break out of the page it is the index of",
    cause:
      "`meta.parents` of an `index` page drops the page it is the index of, which would make that page answer the same URL.",
    fix: "Remove `meta.parents` from the index page.",
  },
  HAMUR_E1048: {
    title: "entries of a path that has nothing to list",
    message: "{file} exports entries, but {path} has no params and none of its reads takes a searchParam",
    cause:
      "A page exports `entries`, but its path has no params and none of its reads takes a `searchParam()`, so there is nothing to list.",
    fix: "Remove `entries`, add a param to the page's path, or give a read a `searchParam()` and list query values in `entries`.",
  },
  HAMUR_E1049: {
    title: "meta.parents is not a literal",
    message: "meta.parents in {shown} must be true, false or the name of a parent, as a literal",
    cause:
      "`meta.parents` is not the literal `true`, `false` or a string. The build reads it without running the file.",
    fix: "Write the literal.",
  },
  HAMUR_E1050: {
    title: "meta.rules is not a literal",
    message: "{key} in {file} must be a {form}",
    cause: "`meta.rules`, or a value under it, is not a literal. The build reads it without running the file.",
    fix: "Write the object as a literal.",
  },
  HAMUR_E1051: {
    title: "A route rule is set as a page meta key",
    message: "meta.{key} in {file} is not a page meta key; write meta.rules: {{ {key}: {value} }}",
    cause: "`prerender`, `speculation` or `ensureStatic` is written directly in `meta`. These are route rule keys.",
    fix: "Write them under `meta.rules`, as the message shows.",
  },
  HAMUR_E1052: {
    title: "meta.path is not a literal string",
    message: "meta.path in {shown} must be a literal string",
    cause:
      "The build reads `meta.path` without running the page, so it must be a string written in place, not a variable, call or template.",
    fix: "Write a string literal.",
  },
  HAMUR_E1053: {
    title: "meta.alias is not a literal string or string array",
    message: "meta.alias in {shown} must be a literal string or string array",
    cause: "`meta.alias` is not a literal string or array of strings.",
    fix: "Write a string literal, or an array of them.",
  },
  HAMUR_E1054: {
    title: "meta.redirect has a status that is not a redirect status",
    message: "meta.redirect in {shown} has status {status}; use 301, 302, 303, 307 or 308",
    cause: "`meta.redirect` has a `status` that is not 301, 302, 303, 307 or 308.",
    fix: "Use one of those.",
  },
  HAMUR_E1055: {
    title: "meta.redirect is not a literal",
    message: "meta.redirect in {shown} must be a literal string or a literal {{ to, status }} object",
    cause: "`meta.redirect` is neither a string literal nor `{ to, status? }` as a literal.",
    fix: 'Write `meta.redirect` as `"/target"` or `{ to: "/target", status: 301 }`.',
  },
  HAMUR_E1056: {
    title: "meta.rules sets layout or middleware",
    message: "meta.rules of {shown} sets {key}; set meta.layout or meta.middleware on the page",
    cause:
      "`meta.rules` takes the route rule keys of the page's path, and the layout and middleware of a page are set on `meta` itself.",
    fix: "Set `meta.layout` or `meta.middleware` on the page.",
  },
  HAMUR_E1057: {
    title: "meta.serverOnly is not the literal true",
    message: "meta.serverOnly in {shown} must be the literal true",
    cause:
      "The build reads `meta.serverOnly` without running the page, and `true` is the only value that changes anything.",
    fix: "Write `serverOnly: true`, or remove it.",
  },
  HAMUR_E1058: {
    title: "meta.hydrate is neither full nor islands",
    message: 'meta.hydrate in {shown} must be the literal "full" or "islands"',
    cause: '`meta.hydrate` is not the literal `"full"` or `"islands"`.',
    fix: "Write one of the two.",
  },
  HAMUR_E1059: {
    title: "An island page has ssr off",
    message: 'meta.hydrate: "islands" in {file} needs ssr, but {reason}',
    cause:
      'A page sets `meta.hydrate: "islands"`, and `ssr` is off in the config, in the page, a page above it or a folder config, or by a route rule. Islands need the server render.',
    fix: "Turn `ssr` on for the page, or remove `meta.hydrate`.",
  },
  HAMUR_E1060: {
    title: "A page sets both meta.serverOnly and island hydration",
    message:
      '{shown} sets meta.serverOnly and meta.hydrate: "islands"; an island page already renders on the server only',
    cause:
      'A page sets `meta.serverOnly` and `meta.hydrate: "islands"`. An island page already renders on the server only.',
    fix: "Remove one of them.",
  },
  HAMUR_E1061: {
    title: "A page sets meta.redirect and meta.rules.redirect",
    message: "{shown} sets meta.redirect and meta.rules.redirect; set one of them",
    cause: "Both keys set the page's redirect, so Hamur cannot tell which one the page means.",
    fix: "Set one of them.",
  },
  HAMUR_E1062: {
    title: "A page sets meta.scripts and meta.rules.scripts",
    message: "{shown} sets meta.scripts and meta.rules.scripts; set one of them",
    cause: "Both keys set the scripts of the page, so Hamur cannot tell which list the page means.",
    fix: "Set one of them.",
  },
  HAMUR_E1063: {
    title: "A server-only page exports more than its component, meta, reads and entries",
    message:
      "{shown} is a server-only page and exports {extra}; a server-only page exports only its component, meta, reads and entries",
    cause: "A server-only page exports names other than its component, `meta`, `reads` and `entries`.",
    fix: "Remove the extra exports, or move them to a file of `app/lib/`.",
  },
  HAMUR_E1064: {
    title: "A server-only page's meta is not a literal",
    message: "{key} of the server-only page {file} must be a {form}; the client build holds {held}",
    cause: "The `meta` of a server-only page is not a literal. The client build holds the meta as written.",
    fix: "Write `meta` as a literal object. Route middleware are imported functions, so a server-only page takes them from a `_meta.ts` in its folder.",
  },
  HAMUR_E1065: {
    title: "A server-only page has ssr off",
    message: "{file} sets meta.serverOnly{reason}; a server-only page is its server render",
    cause: "A server-only page's server render is the page. `ssr` is off for it, by the config or a route rule.",
    fix: "Turn `ssr` on for the page, or remove `meta.serverOnly`.",
  },
  HAMUR_E1066: {
    title: "A route rule path mixes text and a param in a segment",
    message:
      "{key} in {shown}: the path {pattern} has a segment mixing text and a param, which a route rule cannot match; use whole-segment params",
    cause:
      "A route rule path has a segment that mixes text and a param, such as `/a-[id]`. A route rule cannot match it.",
    fix: "Use whole-segment params in the page's path.",
  },
  HAMUR_E1067: {
    title: "A page has a .server file",
    message: "app/ holds no server code; put it in a handler in server/ and name it in the {owner}'s reads",
    cause: "A page has a `.server` file beside it, the name of an old layout. The `app/` folder holds no server code.",
    fix: "Put the server code in a handler in `server/` and name it in the page's `reads`.",
  },
  HAMUR_E1068: {
    title: "A page has a .client file",
    message: "a page has no client file; read browser-only data with useAsyncData(key, handler, {{ server: false }})",
    cause: "A page has a `.client` file beside it.",
    fix: "Read browser-only data with `useAsyncData(key, handler, { server: false })`.",
  },
  HAMUR_E1069: {
    title: "A page has a .shared file",
    message: "a page has no .shared file; put the code in a file of app/lib/ and import it",
    cause: "A page has a `.shared` file beside it, a name that means nothing now.",
    fix: "Move the code to a file of `app/lib/` and import it.",
  },
  HAMUR_E1070: {
    title: "A page has two load files",
    message: "Two load files for page {base}: {found}",
    cause: "A page has two load files, with different extensions.",
    fix: "Keep one.",
    retired: true,
  },
  HAMUR_E1071: {
    title: "A load file has no page",
    message: "Load file {shown} has no page with the same base name",
    cause: "A `.load.ts` file has no page with the same base name.",
    fix: "Rename it to match its page, or add the page.",
    retired: true,
  },
  HAMUR_E1072: {
    title: "A load file exports generateStaticParams",
    message: "{shown} exports generateStaticParams; Hamur reads entries",
    cause: "A load file exports `generateStaticParams`, a name from other frameworks.",
    fix: "Export `entries` instead.",
    retired: true,
  },
  HAMUR_E1073: {
    title: "dynamicParams is set without entries",
    message: "{shown} sets meta.dynamicParams: false, but has no entries to list its params",
    cause: "`meta.dynamicParams: false` says that only the listed params exist, and the page exports no `entries`.",
    fix: "Export `entries` from the same file, or remove `dynamicParams`. A `.md` page has no exports: rename it to `.mdx`, or show its text from a page file of your UI library, and export `entries` there.",
  },
  HAMUR_E1074: {
    title: "A non-blocking load file exports headers",
    message:
      "{shown} exports headers and blocking = false; the answer's headers are sent before such a load's data exists",
    cause:
      "A load file exports `headers` and sets `blocking = false`. The answer's headers are sent before such a load's data exists.",
    fix: "Remove one of them.",
    retired: true,
  },
  HAMUR_E1075: {
    title: "A load file exports no load, head or entries",
    message: "{shown} exports no load, head or entries",
    cause: "A load file exports none of `load`, `head` or `entries`.",
    fix: "Export one of them, or delete the file.",
    retired: true,
  },
  HAMUR_E1076: {
    title: "A load file exports a form action",
    message: "{file} exports {action}; a form calls a handler: Form action={{fn}}",
    cause: "A load file exports a form action. A form calls a handler.",
    fix: "Write a handler and pass it to `<Form action={fn}>`.",
    retired: true,
  },
  HAMUR_E1077: {
    title: "A tool's exposedTo entry is not an origin",
    message: 'exposedTo[{index}] {token} must be an origin such as "https://agent.example"',
    cause: "An `exposedTo` entry of a tool is not an origin.",
    fix: 'Write an origin such as `"https://agent.example"`.',
  },
  HAMUR_E1078: {
    title: "A tool's annotations hold an unknown key",
    message: "annotations has no key {key}; it takes {keys}",
    cause: "A tool's `annotations` has a key the tool format does not have.",
    fix: "Use one of the keys the message lists.",
  },
  HAMUR_E1079: {
    title: "A tool file does not parse",
    cause: "A tool file cannot be parsed. The message is the parser's.",
    fix: "Fix the syntax of the file.",
  },
  HAMUR_E1080: {
    title: "A tool file does not default-export defineTool",
    message: "{label} must export default defineTool({{ … }})",
    cause: "A tool file does not export `defineTool({ … })` as default.",
    fix: "Write `export default defineTool({ … })`.",
  },
  HAMUR_E1081: {
    title: "A tool's name is not a string literal",
    message: "name must be a string literal",
    cause: "The `name` of a tool is not a string literal. The build reads it without running the file.",
    fix: "Write the name as a string literal.",
  },
  HAMUR_E1082: {
    title: "A tool file has a wrong extension",
    message: "{label} must be a .ts, .js or .mjs file",
    cause: "A tool file does not end in `.ts`, `.js` or `.mjs`.",
    fix: "Rename the file.",
  },
  HAMUR_E1083: {
    title: "A tool file has a .server or .client suffix",
    message: "tools run in the browser only; drop the {suffix} suffix",
    cause: "A tool file has a `.server` or `.client` suffix. Tools run in the browser only.",
    fix: "Remove the suffix.",
  },
  HAMUR_E1084: {
    title: "A tool name is invalid",
    message: 'tool name "{name}" must be 1 to 128 characters of A-Z, a-z, 0-9, "_", "-", "."',
    cause: "A tool name, or a key of `mcp.tools`, is not 1 to 128 characters of `A-Z a-z 0-9 _ - .`.",
    fix: "Rename the tool.",
  },
  HAMUR_E1085: {
    title: "Two tools have one name",
    message: 'Two tools named "{name}": {first} and {second}',
    cause: "Two tool files give one tool name.",
    fix: "Rename one.",
  },
  HAMUR_E1086: {
    title: "Two layouts have one name",
    message: 'Two layouts named "{name}": {first} and {second}',
    cause: "Two layout files give one layout name.",
    fix: "Rename one.",
  },
  HAMUR_E1087: {
    title: "A layout load file has no layout",
    message: "Load file {file} has no layout with the same base name",
    cause: "A layout's load file has no layout with the same base name.",
    fix: "Rename the file or add the layout.",
    retired: true,
  },
  HAMUR_E1088: {
    title: "A layout has two load files",
    message: "Two loaders for layout {layout}: {first} and {second}",
    cause: "A layout has two load files, with different extensions.",
    fix: "Keep one.",
    retired: true,
  },
  HAMUR_E1089: {
    title: "A layout load file exports no load or head",
    message: "{file} exports no load or head",
    cause: "A layout's load file exports neither `load` nor `head`.",
    fix: "Export one, or delete the file.",
    retired: true,
  },
  HAMUR_E1090: {
    title: "A task file does not default-export defineTask",
    message: "{file} must default-export defineTask({{ ... }})",
    cause: "A task file does not export `defineTask({ … })` as default.",
    fix: "Write `export default defineTask({ … })`.",
  },
  HAMUR_E1091: {
    title: "defineTask has no object literal",
    message: "defineTask needs an object literal",
    cause: "The argument of `defineTask` is not an object literal.",
    fix: "Write an object literal.",
  },
  HAMUR_E1092: {
    title: "The options of defineTask are spread",
    message: "the options of defineTask are written out, not spread",
    cause: "The options of `defineTask` are spread (`...options`). The build reads them without running the file.",
    fix: "Write the options out.",
  },
  HAMUR_E1093: {
    title: "A task description is not a string literal",
    message: "description must be a string literal; the build reads it",
    cause: "A task's `description` is not a string literal. The build reads it.",
    fix: "Write a string literal.",
  },
  HAMUR_E1094: {
    title: "A task name segment holds invalid characters",
    message: "a task name segment holds A-Z, a-z, 0-9, _ and - (got {bad})",
    cause: "A segment of a task name has a character other than `A-Z a-z 0-9 _ -`.",
    fix: "Rename the task file or the name.",
  },
  HAMUR_E1095: {
    title: "Two tasks have one name",
    message: "Task {name} is defined twice: {first} and {second}",
    cause: "Two task files, or a task file and a module's task, give one task name.",
    fix: "Rename one.",
  },
  HAMUR_E1096: {
    title: "addTask names a file that does not exist",
    message: "addTask({name}) names a file that does not exist",
    cause: "`addTask` is called with a file that does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E1097: {
    title: "scheduledTasks is not an object",
    message: "scheduledTasks must be an object of cron expressions to task names (got {got})",
    cause: "`scheduledTasks` in the config is not an object.",
    fix: "Write an object of cron expressions to task names.",
  },
  HAMUR_E1098: {
    title: "scheduledTasks or tasks.runOnStart is invalid",
    message: "{setting}: no task named {name} (tasks: {names})",
    cause: "`scheduledTasks` or `tasks.runOnStart` names a task that does not exist. Each line is one problem.",
    fix: "Fix the names. The message lists the tasks.",
  },
  HAMUR_E1099: {
    title: "A route middleware has a .server suffix",
    message:
      "a route middleware runs in the browser on every client navigation, so a server-only one guards only the first load; check the request in server middleware (server/index.ts) or in the handler, or drop .server to run it on both sides",
    cause:
      "A route middleware file has a `.server` suffix. A route middleware runs in the browser on every client navigation, so a server-only one guards only the first load.",
    fix: "Check the request in server middleware or in the handler, or drop `.server` to run it on both sides.",
    retired: true,
  },
  HAMUR_E1100: {
    title: "Two route middleware have one name",
    message: 'Two middleware named "{name}": {first} and {second}',
    cause: "Two route middleware files give one name.",
    fix: "Rename one.",
    retired: true,
  },
  HAMUR_E1101: {
    title: "A middleware alias is the name of another middleware",
    message: 'Middleware "{alias}" is both the name of {clash} and an alias of {entry}',
    cause: "A middleware alias has the name of another middleware.",
    fix: "Rename the alias or the middleware.",
    retired: true,
  },
  HAMUR_E1102: {
    title: "Two server-only components have one name",
    message: "Server-only component {name} is defined twice: {first} and {second}",
    cause: "Two server-only component files give one component name.",
    fix: "Rename one.",
  },
  HAMUR_E1103: {
    title: "Two components have one name",
    message: "Component {name} is defined twice: {first} and {second}",
    cause: "Two component files give one component name.",
    fix: "Rename one.",
  },
  HAMUR_E1104: {
    title: "A server island is used without islands",
    message: "{file} needs islands",
    cause: "A server island component is used and `islands` is not set.",
    fix: "Set `islands`, or rename the file so it is not a server island.",
  },
  HAMUR_E1105: {
    title: "A server island name is too long",
    message: "the server island name {name} has {length} characters; the limit is {limit}",
    cause: "The name of a server island is longer than the limit.",
    fix: "Shorten the file name.",
  },
  HAMUR_E1106: {
    title: "Two server islands have one name",
    message: "Server island {name} is defined twice: {first} and {second}",
    cause: "Two files give one server island name.",
    fix: "Rename one.",
  },
  HAMUR_E1107: {
    title: "An island path holds invalid characters",
    message: 'an island\'s path may hold only letters, digits, "_" and "-"',
    cause: "An island's path has a character other than letters, digits, `_` and `-`.",
    fix: "Rename the file or folder.",
  },
  HAMUR_E1108: {
    title: "Two islands have one name",
    message: "Island {name} is defined twice: {first} and {second}",
    cause: "Two files give one island name.",
    fix: "Rename one.",
  },
  HAMUR_E1109: {
    title: "A param matcher name is invalid",
    message: "a matcher name must match {pattern}",
    cause: "The file name of a param matcher in `app/params/` is not a valid matcher name.",
    fix: "Rename the file.",
  },
  HAMUR_E1110: {
    title: "Two param matchers have one name",
    message: 'Two param matchers named "{name}": {first} and {second}',
    cause: "Two param matcher files give one matcher name.",
    fix: "Rename one.",
  },
  HAMUR_E1111: {
    title: "A param matcher file exports no match",
    message: "{file} exports no match",
    cause: "A param matcher file does not export `match`.",
    fix: "Export a function named `match`.",
  },
  HAMUR_E1112: {
    title: "A document name is invalid",
    message: "a document name must match {pattern}",
    cause: "The file name of a document in `app/documents/` is not a valid document name.",
    fix: "Rename the file.",
  },
  HAMUR_E1113: {
    title: "A document template lacks its head or body marker",
    message: "{file} needs <!--hamur-head--> and <!--hamur-body-->",
    cause: "A document template does not contain both `<!--hamur-head-->` and `<!--hamur-body-->`.",
    fix: "Add the two markers where the head and the body go.",
  },
  HAMUR_E1114: {
    title: "A Markdown page's frontmatter meta is not a mapping",
    message: "frontmatter meta must be a mapping (got {kind})",
    cause: "The `meta` of a Markdown page's frontmatter is not a mapping.",
    fix: "Write `meta` as a YAML mapping of keys and values.",
  },
  HAMUR_E1115: {
    title: "A Markdown page sets its title or description twice",
    message: "set the {field} in frontmatter {field} or in meta.head.{head}, not both",
    cause:
      "A Markdown page sets its title in frontmatter `title` and in `meta.head.title`, or its description in frontmatter `description` and in a `meta.head.meta` entry named `description`.",
    fix: "Set the title or the description in one place.",
  },
  HAMUR_E1116: {
    title: "Markdown pages need an adapter with markdownComponent",
    message: "Markdown pages need an adapter with markdownComponent; {label} has none",
    cause: "The app has Markdown pages and its adapter has no `markdownComponent`.",
    fix: "Use an adapter that renders Markdown pages, or remove the pages.",
  },
  HAMUR_E1117: {
    title: "A folder config has a default export",
    message:
      "{file} has a default export; a folder config exports meta: export const meta = {{ … }} satisfies PageMeta",
    cause: "A folder config file has a default export.",
    fix: "Write `export const meta = { … } satisfies PageMeta`.",
  },
  HAMUR_E1118: {
    title: "A folder config exports no meta",
    message: "{file} exports no meta",
    cause: "A folder config file does not export `meta`.",
    fix: "Export `meta`.",
  },
  HAMUR_E1119: {
    title: "A folder config sets a per-page meta key",
    message: "{file} sets meta.{key}, which is read per page; a folder config holds run-time keys only",
    cause:
      "A folder config sets a page meta key that Hamur reads per page. A folder config holds the keys that apply at run time only.",
    fix: "Move the key to the page, or to `routeRules`.",
  },
  HAMUR_E1120: {
    title: "A page tool has the name of an app tool",
    message: 'page tool "{name}" has the name of {file}',
    cause: "A page tool has the name of a tool in `app/tools/`.",
    fix: "Rename one of the two.",
  },
  HAMUR_E1121: {
    title: "Two page tools have one name",
    message: 'two page tools named "{name}"',
    cause: "Two page tools of one page have one name.",
    fix: "Rename one.",
  },
  HAMUR_E1122: {
    title: "Two forms on one route have one tool name",
    message: 'Two forms with toolname "{name}" on {route}: {first} and {second}',
    cause: "Two forms on one route have the same `toolname`.",
    fix: "Give each form its own `toolname`.",
  },
  HAMUR_E1123: {
    title: "A server route pattern is invalid",
    message: "Server route {route} ({file}): {reason}",
    cause: "A server route file name is not a valid route pattern. The message gives the reason.",
    fix: "Fix the file name.",
  },
  HAMUR_E1124: {
    title: "Two server routes differ only in param names",
    message: "{clash}: they match the same URLs with different param names",
    cause: "Two server route files match the same URLs and differ only in the names of their params.",
    fix: "Keep one, or give the params one name.",
  },
  HAMUR_E1125: {
    title: "Two server routes have one path and method",
    message: "{clash}: duplicate {method}{path}",
    cause: "Two server route files have the same path and method.",
    fix: "Keep one.",
  },
  HAMUR_E1126: {
    title: "A server-only page needs an adapter that renders server-only components",
    message: "meta.serverOnly in {file} needs server-only components, which the {adapter} adapter does not render yet",
    cause: "A page sets `meta.serverOnly`, and the adapter does not render server-only components.",
    fix: "Remove `meta.serverOnly`, or use an adapter that renders them.",
  },
  HAMUR_E1127: {
    title: "An island page is set without islands",
    message: "meta.hydrate in {shown} needs islands",
    cause: 'A page sets `meta.hydrate: "islands"` and `islands` is not set.',
    fix: "Set `islands`, or remove `meta.hydrate`.",
  },
  HAMUR_E1128: {
    title: "An island page needs an adapter that renders islands",
    message: 'meta.hydrate: "islands" in {shown} needs islands, which the {adapter} adapter does not render yet',
    cause: 'A page sets `meta.hydrate: "islands"` and the adapter does not render islands.',
    fix: "Remove `meta.hydrate`, or use an adapter that renders islands.",
  },
  HAMUR_E1129: {
    title: "app/routes.ts returns a malformed route record",
    message: "a route record needs a string name, path and file and a children array (got {got})",
    cause: "A record returned by `app/routes.ts` is missing a string `name`, `path` or `file`, or a `children` array.",
    fix: "Return records with those fields.",
  },
  HAMUR_E1130: {
    title: "app/routes.ts fails to load",
    message: "Cannot load {shown}: {reason}",
    cause: "`app/routes.ts` threw while it loaded. The message ends with the error.",
    fix: "Fix the error.",
  },
  HAMUR_E1131: {
    title: "app/routes.ts default-exports no function",
    message: "{shown} must default-export a function (scanned: RouteRecord[]) => RouteRecord[] (got {got})",
    cause: "`app/routes.ts` has no function as its default export.",
    fix: "Write `export default (scanned) => scanned`, a function from the scanned records to the records.",
  },
  HAMUR_E1132: {
    title: "app/routes.ts returns no array",
    message: "{shown} must return an array of route records (got {got})",
    cause: "The function in `app/routes.ts` returned something that is not an array.",
    fix: "Return an array of route records.",
  },
  HAMUR_E1133: {
    title: "A route record renders a file that does not exist",
    message: "the route {route} renders {file}, which does not exist",
    cause: "A route record's `file` points at a file that does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E1134: {
    title: "A Markdown element is not a component name",
    message:
      '"{tag}" is not a Markdown element; a Markdown component is named in kebab case in Markdown and in PascalCase here ({match}{extension})',
    cause:
      "A Markdown page uses an element name for a component that has the wrong form. A component is written in kebab case in Markdown, and in PascalCase in its file name.",
    fix: "Rename the component file to the PascalCase of the tag.",
  },
  HAMUR_E1135: {
    title: "An app/env.ts flag is not true or false",
    message: "{key} of {name} must be true or false",
    cause: "A flag of an `app/env.ts` entry (`public`, `static`) is not `true` or `false`.",
    fix: "Write `true` or `false`.",
  },
  HAMUR_E1136: {
    title: "app/env.ts does not default-export defineEnv with an object literal",
    message: "{file} must default-export defineEnv({{ ... }}) with an object literal",
    cause:
      "The build reads the declared names of `app/env.ts` without running it, so the default export must be a `defineEnv` call with the object written in place.",
    fix: "Write `export default defineEnv({ … })`.",
  },
  HAMUR_E1137: {
    title: "An app/env.ts entry is not an object literal",
    message: "{name} must be an object literal",
    cause: "An entry of `app/env.ts` is not an object literal.",
    fix: "Write the entry as an object literal.",
  },
  HAMUR_E1138: {
    title: "An app/env.ts variable name is invalid",
    message: "{name} is not a valid variable name",
    cause: "A variable name in `app/env.ts` is not a valid environment variable name.",
    fix: "Rename it.",
  },
  HAMUR_E1139: {
    title: "An app/env.ts variable name starts with HAMUR_",
    message: "{name} is reserved for Hamur's own settings",
    cause: "A variable name in `app/env.ts` starts with `HAMUR_`. These names belong to Hamur's own settings.",
    fix: "Rename it.",
  },
  HAMUR_E1140: {
    title: "app/env.ts declares NODE_ENV",
    message: "NODE_ENV is set by hamur dev and hamur build",
    cause: "`app/env.ts` declares `NODE_ENV`, which `hamur dev` and `hamur build` set.",
    fix: "Remove it.",
  },
  HAMUR_E1141: {
    title: "app/env.ts declares a variable twice",
    message: "{name} is declared twice",
    cause: "`app/env.ts` declares one variable twice.",
    fix: "Keep one.",
  },
  HAMUR_E1142: {
    title: "A static app/env.ts variable is not public",
    message:
      "{name} has static without public: a static value is written into the bundles, so only a public one may be",
    cause:
      "A variable in `app/env.ts` has `static` and not `public`. A static value is written into the client bundles.",
    fix: "Add `public: true`, or remove `static`.",
  },
  HAMUR_E1143: {
    title: "A static app/env.ts variable has a name the build sets",
    message: "{name} is set by the build as import.meta.env.{name}",
    cause: "A `static` variable has a name the build sets as `import.meta.env.<name>`.",
    fix: "Rename it.",
  },
  HAMUR_E1144: {
    title: "app/env.ts fails to load",
    message: "Cannot load {shown}: {error}",
    cause: "`app/env.ts` threw while it loaded.",
    fix: "Fix the error the message shows.",
  },
  HAMUR_E1145: {
    title: "Public runtime config expands a private variable",
    message: "{path} uses ${{{name}}}, which app/env.ts declares private; a public value is sent to the browser",
    cause:
      "`experimental.envExpansion` is on, and a value of `runtimeConfig.public` uses `${NAME}` of a variable that `app/env.ts` declares private. A public value is sent to the browser.",
    fix: "Declare the variable public, or do not use it in `runtimeConfig.public`.",
    retired: true,
  },
  HAMUR_E1146: {
    title: "A static app/env.ts value is not JSON-serializable",
    message: "{name}: a static value must be JSON-serializable (got {found})",
    cause: "The value of a `static` variable cannot be written as JSON.",
    fix: "Use a value of a type JSON has.",
  },
  HAMUR_E1147: {
    title: "A door export is not defined with its define call",
    message:
      'export "{name}" is not defined with {define}: the build reads `const {local} = {define}({{ … }})` at its definition and runs nothing',
    cause:
      "An export of a door file (`server/index.ts`, `#server`) is not defined as `const name = defineHandler({ … })` or another define call. The build reads the definition without running the file.",
    fix: "Write the definition with its define call at the place it is exported.",
  },
  HAMUR_E1148: {
    title: "A door re-exports from a package",
    message:
      "export from {specifier}: the door follows relative paths and #server/<name>; a package joins with addServer",
    cause: "A door re-exports from a package. A door follows relative paths and `#server/<name>`.",
    fix: "Re-export from a file of the app, or add the package with `addServer`.",
  },
  HAMUR_E1149: {
    title: "A door imports a file that does not exist",
    message: "{direction} from {specifier}: no such file",
    cause: "A door or a function file imports a path that does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E1150: {
    title: "A door re-exports from an unknown layer or module",
    message: "export from {specifier}: no such layer or module",
    cause: "A door re-exports from a layer or module name that is not loaded.",
    fix: "Fix the name, or add the layer or module.",
  },
  HAMUR_E1151: {
    title: "A door re-exports a name the other door lacks",
    message: "export {name} from {specifier}: that door does not export it",
    cause: "A door re-exports a name from another door, and the other door does not export it.",
    fix: "Fix the name.",
  },
  HAMUR_E1152: {
    title: "A door re-exports a default export",
    message: "export {name} is a default export; a definition is a named const",
    cause: "A door re-exports a default export. A definition is a named `const`.",
    fix: "Export a named `const`.",
  },
  HAMUR_E1153: {
    title: "A door re-exports a name the file lacks",
    message: "export {name} from {specifier}: that file does not export it",
    cause: "A door re-exports a name that its file does not export.",
    fix: "Fix the name.",
  },
  HAMUR_E1154: {
    title: "A door re-exports a namespace",
    message: "export * as {namespace}: the door holds names, not namespaces; list them",
    cause: "A door has `export * as name from …`. A door holds names, not namespaces.",
    fix: "List the names.",
  },
  HAMUR_E1155: {
    title: "A door re-exports one name from two places",
    message:
      "export {quoted} comes from both {other} and {specifier}; JavaScript would drop it. Name one: export {{ {name} }} from {via}",
    cause: "A door gets one name from two `export *` places.",
    fix: 'Name one, with `export { name } from "…"`.',
  },
  HAMUR_E1156: {
    title: "A server entry default-exports no defineServer",
    message: "export default must be defineServer({{ … }}); the named exports are the functions",
    cause: "The server entry has a default export that is not `defineServer({ … })`.",
    fix: "Write `export default defineServer({ … })`. The named exports are the functions.",
  },
  HAMUR_E1157: {
    title: "A server entry holds code besides imports and defineServer",
    message:
      "this file is split by the build; it holds imports, re-exports and export default defineServer(…); move other code to a file it imports",
    cause:
      "The server entry holds code other than imports, re-exports and `export default defineServer(…)`. The build splits the file.",
    fix: "Move the other code to a file the entry imports.",
  },
  HAMUR_E1158: {
    title: "defineServer exports is not an object literal of imported names",
    message: "exports must be an object literal of imported names; the build reads it",
    cause: "`exports` of `defineServer` is not an object literal of imported names.",
    fix: "Write it as an object literal of names you imported.",
  },
  HAMUR_E1159: {
    title: "A defineServer export collides with an entry export",
    message: "exports.{name} collides with an entry export of the built server; rename it",
    cause: "A name in `exports` of `defineServer` is also an export of the built server.",
    fix: "Rename it.",
  },
  HAMUR_E1160: {
    title: "A server function's route is not a string literal",
    message: "{name}.route must be a string literal",
    cause: "The `route` of a server function is not a string literal.",
    fix: "Write a string literal.",
  },
  HAMUR_E1161: {
    title: "A server function's route is invalid",
    cause: "The `route` of a server function is not a valid route pattern. The message is the reason.",
    fix: "Fix the route.",
  },
  HAMUR_E1162: {
    title: "defineServer has no object literal",
    message: "defineServer needs an object literal",
    cause: "`defineServer` is called without an object literal.",
    fix: "Pass an object literal.",
  },
  HAMUR_E1163: {
    title: "The options of defineServer are spread",
    message: "the options of defineServer are written out, not spread",
    cause: "The options of `defineServer` are spread. The build reads them without running the file.",
    fix: "Write the options out.",
  },
  HAMUR_E1164: {
    title: "defineServer has an unknown option",
    message: "defineServer has no {name}; it takes {fields}",
    cause: "`defineServer` has an option it does not know.",
    fix: "Use one of the options the message lists.",
  },
  HAMUR_E1165: {
    title: "A defineServer list is not an array literal",
    message: "{name} must be an array literal; the build reads it",
    cause: "A list option of `defineServer` is not an array literal.",
    fix: "Write an array literal.",
  },
  HAMUR_E1166: {
    title: "A handler middleware is not an imported name",
    message: "handlerMiddleware {entry} is not an imported name; the client build reads this list",
    cause: "An entry of `handlerMiddleware` is not a name imported into the file.",
    fix: "Import the middleware and list its name.",
  },
  HAMUR_E1167: {
    title: "A door defines a function in place",
    message: "export {name} is defined here; define it in a file and re-export it",
    cause:
      "The door is never bundled, so the build reads its exports without running it and can only follow a re-export to the file that defines it.",
    fix: "Define it in a file of its own, and re-export it from the door.",
  },
  HAMUR_E1168: {
    title: "Two layers have one name",
    message: "Two layers are named {name}: {first} and {second}; set name in one",
    cause: "Two layers have the same name.",
    fix: "Set `name` in one of them.",
  },
  HAMUR_E1169: {
    title: "A layer and a module have one name",
    message: "Layer {name} and module {name} have one door specifier; set name in the layer",
    cause: "A layer and a module have the same door specifier.",
    fix: "Set `name` in the layer.",
  },
  HAMUR_E1170: {
    title: "A server function file is not written as the build reads it",
    message: 'export "{name}": {problem}',
    cause:
      "A file in the server folder exports a handler or server function in a form the build cannot read. The message names what is wrong, for example an `export *`, or an export that is not `const name = defineHandler({ … })`.",
    fix: "Write each export as `export const name = defineHandler({ … })` with the options as literals.",
  },
  HAMUR_E1171: {
    title: "A server function's mcp key is used without experimental.mcp",
    message: "the mcp key needs experimental.mcp: true",
    cause: "A server function has an `mcp` key and `experimental.mcp` is not on.",
    fix: "Set `experimental.mcp: true`, or remove the key.",
  },
  HAMUR_E1172: {
    title: "A server function's mcp literal is not written as the build reads it",
    cause: "The `mcp` key of a server function is not written as the build reads it. The message names the problem.",
    fix: "Write `mcp` as a literal, as the message says.",
  },
  HAMUR_E1173: {
    title: "A middleware is declared in a handler file",
    message:
      'export "{owner}": middleware "{declared}" is declared in a handler file; declare it in a file that holds only imports and defineMiddleware',
    cause: "A handler file declares a middleware with `defineMiddleware`.",
    fix: "Declare the middleware in a file that holds only imports and `defineMiddleware`.",
  },
  HAMUR_E1174: {
    title: "Two server functions have one id",
    message: "Two server functions have the id {id}: {twin} and {file}#{export}",
    cause:
      "A server function's id is a hash of its file and export name, and the client calls it at `/_hamur/fn/<id>`; two functions with one id would share that URL.",
    fix: "Rename one.",
  },
  HAMUR_E1175: {
    title: "Two doors export one name in defineServer exports",
    message: "exports {name} is exported by {first} and by {second}",
    cause: "Two doors export the same name under `exports` of `defineServer`.",
    fix: "Rename one.",
  },
  HAMUR_E1176: {
    title: "A dev server handler default-exports no function",
    message: "devServer.handlers[{index}].handler {shown} has no default export function",
    cause: "A file named in `devServer.handlers` has no default export that is a function.",
    fix: "Export the handler function as default.",
  },
  HAMUR_E1177: {
    title: "A file imports a name its door does not export",
    cause:
      "A file imports a name from `#server` (or another door) that the door does not export, or exports as raw. The message names the file and the name.",
    fix: "Export the name from the door, or import something else.",
  },
  HAMUR_E1178: {
    title: "A bundle fails to build",
    cause:
      "A bundle of the build (the server, a worker or another entry) failed. The message holds the bundler's errors, each with a file and line.",
    fix: "Fix the errors the message lists.",
  },
  HAMUR_E1179: {
    title: "Client code reads process.env",
    message: "The client build failed:\n{reads}",
    cause:
      "A file in the client bundle reads `process.env`. The message lists each read with its file, line and column.",
    fix: "Use `useRuntimeConfig().public`, `import.meta.env` or `#hamur/env/public`.",
  },
  HAMUR_E1180: {
    title: "The app's wrangler config does not parse",
    message: "Cannot parse the wrangler config {name}: {reason}",
    cause: "The app's `wrangler.json`, `wrangler.jsonc` or `wrangler.toml` cannot be parsed.",
    fix: "Fix the file. The message ends with the parser's reason.",
  },
  HAMUR_E1181: {
    title: "The app's wrangler config is not an object or table",
    message: "{name} must contain a {kind}",
    cause: "The app's `wrangler` config is not an object (a table in TOML).",
    fix: "Make the file one object.",
  },
  HAMUR_E1182: {
    title: "cloudflare.env names no env of the app's wrangler config",
    message: "cloudflare.env {name} is not an env of the wrangler config (envs: {envs})",
    cause: "`cloudflare.env` names an environment that the app's wrangler config does not have.",
    fix: "Fix the name, or add the environment to the wrangler config. The message lists the ones it has.",
  },
  HAMUR_W1183: {
    title: "An installed package's peer range is not met",
    message: "{name} {version} needs {peer} {range}; found {found}",
    cause: "A package in `node_modules` lists a peer dependency, and the installed version is outside its range.",
    fix: "Install a version in the range.",
  },
  HAMUR_W1184: {
    title: "An @hamur package is out of step with hamur",
    message: "{name} {version} and hamur {core} are out of step (it accepts hamur {range}); run hamur upgrade",
    cause:
      "The `hamur` peer range of an installed `@hamur/*` package does not hold the installed `hamur`. A package that uses only public API accepts `hamur` from the version it was released with up to the next minor below 1.0 (`>=0.0.9 <0.1.0`); one that imports an internal entry accepts exactly the `hamur` it was released with. The UI libraries (`@hamur/ui-react`, `@hamur/ui-vue` and the rest) have their own versions and are not checked.",
    fix: "Run `hamur upgrade`, which moves each `@hamur/*` package to its newest version that accepts `hamur`.",
  },
  HAMUR_W1185: {
    title: "A dotfile in public/ is not published",
    message: "public/{path} is not published (dotfiles are skipped; only public/.well-known/ is)",
    cause: "A file in `public/` that starts with `.` is not published. Only `public/.well-known/` is.",
    fix: "Rename the file, or put it in `public/.well-known/`.",
  },
  HAMUR_W1186: {
    title: "A server function export has no endpoint",
    message:
      "{file} exports {names}, which no client code reaches and which {verb} no route: {pronoun} {verb} no endpoint",
    cause:
      "An export of the server door has no route, no client code calls it, and no island page or server-only component hands it to a form, so it has no endpoint.",
    fix: "Call it from client code, or give it a `route`, or remove it.",
  },
  HAMUR_W1187: {
    title: "Server assets come close to the Workers size limit",
    message: "server assets add {size} MiB to the worker; Workers allow 64 MiB uncompressed",
    cause:
      "The preset is `cloudflare` and the server assets add more than the warning limit to the worker. Workers allow 64 MiB uncompressed.",
    fix: "Serve large files from `public/` or a bucket, not from server assets.",
  },
  HAMUR_W1188: {
    title: "build.extractAsyncDataHandlers is set on a preset other than static",
    message: "build.extractAsyncDataHandlers applies to the static preset only",
    cause: "`build.extractAsyncDataHandlers` is set with a preset other than `static`.",
    fix: "Use the `static` preset, or remove the option.",
  },
  HAMUR_W1189: {
    title: "The app has no pages",
    message: "No pages in {label}; the build serves server routes only",
    cause: "The pages folder has no pages. The build serves server routes only.",
    fix: "Add a page, or ignore the warning for an API-only app.",
  },
  HAMUR_W1190: {
    title: "A page names a layout that is not in app/layouts",
    message: 'Page {file} uses layout "{name}", which is not in app/layouts',
    cause:
      'The page source writes `layout: "<name>"`, and no file in `app/layouts/` of the app or its layers has that name.',
    fix: "Add the layout or fix the name.",
  },
  HAMUR_W1191: {
    title: "A page names a document that is not in app/documents",
    message: 'Page {file} uses document "{name}", which is not in app/documents',
    cause:
      'The page source writes `document: "<name>"`, and no file in `app/documents/` of the app or its layers has that name.',
    fix: "Add the document or fix the name.",
  },
  HAMUR_W1192: {
    title: "server/graphql has .graphql files while server.graphql is off",
    message: "server/graphql has {count} .graphql {files} but server.graphql is off",
    cause: "`server/graphql` has `.graphql` files and `server.graphql` is off.",
    fix: "Turn `server.graphql` on, or remove the files.",
  },
  HAMUR_W1193: {
    title: "A client plugin never runs because the app ships no client",
    message: "Plugin {file} never runs: app.scripts is false and the app ships no client",
    cause: "A client plugin never runs, because `app.scripts` is `false` and the app ships no client.",
    fix: "Set `app.scripts` to `true`, or remove the plugin.",
  },
  HAMUR_W1194: {
    title: "A server route and a page share a path",
    message:
      "Server route {route} and page {page} share the path {path}: GET requests accepting text/html render the page",
    cause: "A server route and a page have the same path. A GET request that accepts `text/html` renders the page.",
    fix: "Change one path if you want the server route to answer browsers.",
  },
  HAMUR_W1195: {
    title: "A definition's route is not exported by its door",
    message: "{file}#{name} has route {route}, but {door} does not export it, so the route does not exist",
    cause: "A definition has a `route` and no door exports it, so the route does not exist.",
    fix: "Export the definition from the door.",
  },
  HAMUR_W1196: {
    title: "A server function has meta but no route",
    message:
      "{file}#{name} has meta but no route, so no OpenAPI operation lists it; give it a route, or list it in the tools of an mcp endpoint",
    cause: "A server function has `meta` and no `route`, so no OpenAPI operation lists it.",
    fix: "Give it a route, or list it in the `tools` of an `mcp` endpoint.",
  },
  HAMUR_W1197: {
    title: "A HAMUR_PUBLIC_ variable is both inlined and read at run time",
    message:
      "HAMUR_PUBLIC_{key} is inlined by import.meta.env and also overrides runtimeConfig.public.{path} at run time; the two values can differ per deploy",
    cause:
      "A `HAMUR_PUBLIC_<KEY>` variable is inlined by `import.meta.env`, and it also overrides `runtimeConfig.public.<key>` at run time. The two values can differ per deploy.",
    fix: "Use one of the two.",
    retired: true,
  },
  HAMUR_W1198: {
    title: "build.serverBundles names no page",
    message: "build.serverBundles.{id} names no page",
    cause: "A key of `build.serverBundles` names no page.",
    fix: "Fix the key.",
  },
  HAMUR_W1199: {
    title: "Prerendered paths render on demand for a tenant host",
    message:
      "site.tenants: {count} prerendered {paths} on demand for a tenant host; the prerendered files carry the base site",
    cause:
      "`site.tenants` is set and prerendered paths render on demand for a tenant host. The prerendered files carry the base site only.",
    fix: "Do not prerender paths that differ per tenant.",
  },
  HAMUR_W1200: {
    title: "The output of --routes is not for deployment",
    message: "--routes: this output serves {served} of {total} pages and is not for deployment",
    cause: "The build ran with `--routes`, so the output holds some of the pages only.",
    fix: "Build again without `--routes` before you deploy.",
  },
  HAMUR_W1201: {
    title: "The link checker finds broken links",
    cause:
      "The build's link checker found links to paths or ids that do not exist in the prerendered pages. Each finding names the page and the link.",
    fix: "Fix the links the message lists, or set the checker's options to ignore them.",
  },
  HAMUR_W1202: {
    title: "A client chunk is larger than build.chunkSizeWarningLimit",
    message:
      "{count} {noun} larger than {limit} KiB after minification: {parts}; split them with import() or raise build.chunkSizeWarningLimit",
    cause: "One or more client chunks are larger than `build.chunkSizeWarningLimit` after minification.",
    fix: "Split the code with `import()`, or raise `build.chunkSizeWarningLimit`.",
  },
  HAMUR_W1203: {
    title: "A form toolname has the name of a WebMCP tool",
    message:
      'Form toolname "{name}" ({where}) has the name of the WebMCP tool {tool}; the browser keeps whichever registers first',
    cause:
      "A form's `toolname` is the name of a WebMCP tool of the app. The browser keeps the one that registers first.",
    fix: "Rename the form's `toolname` or the tool.",
  },
  HAMUR_W1204: {
    title: "prerender.errorPages is set on a preset other than static",
    message: "prerender.errorPages is read by the static preset; on the {preset} preset the server renders error pages",
    cause: "`prerender.errorPages` is set on a preset other than `static`. Only the static preset reads it.",
    fix: "Remove it, or use the `static` preset.",
  },
  HAMUR_W1205: {
    title: "A route rule's ensureStatic has no effect",
    message: "routeRules[{key}].ensureStatic has no effect: the path is not prerendered",
    cause: "A route rule sets `ensureStatic`, and the path is not prerendered.",
    fix: "Prerender the path, or remove `ensureStatic`.",
  },
  HAMUR_W1206: {
    title: "A route marked for prerender gets no path",
    message:
      'Prerender wrote no path for routes marked for prerender: {paths}; give them entries, link to them, or set prerender.onUnseenRoutes: "ignore"',
    cause: "A page is marked for prerender, and the prerender wrote no path for it.",
    fix: 'Give the page `entries`, link to it from a prerendered page, or set `prerender.onUnseenRoutes: "ignore"`.',
  },
  HAMUR_W1207: {
    title: "Two routes produce one prerendered path",
    message: "Prerender: {path} is produced by {files}; kept {kept}",
    cause: 'Two routes write one prerendered file, and `prerender.conflict` is not `"ignore"`. The first is kept.',
    fix: "Change one of the routes.",
  },
  HAMUR_W1208: {
    title: "A server function that is not GET runs while prerendering",
    message:
      'Prerender: {fn} ran while prerendering {path}, but it is a {method} handler and a static site has no server: the page renders, and a refresh or a new input fails. Declare it method: "GET".',
    cause:
      "A server function that is not a `GET` ran while a page prerendered. A static site has no server, so a refresh or a new input fails.",
    fix: 'Declare it `method: "GET"`.',
  },
  HAMUR_W1209: {
    title: "The prerender skips a server function call that answers an error",
    message:
      "Prerender skipped {fn}({input}): the call answered {kind} ({status}), which is not written; the static page gets a 404 for it",
    cause:
      "A server function called while a page prerendered answered an error. The call is not written, and the static page gets a 404 for it.",
    fix: "Make the call answer without an error, or load the data another way.",
  },
  HAMUR_W1210: {
    title: "The prerender skips a path that route middleware redirects",
    message:
      "Prerender skipped {path} (route middleware redirects it to {target}; middleware depends on the request). Give the route ssr: false to ship it as a client-rendered page.",
    cause:
      "Route middleware redirects a path, and middleware depends on the request, so the prerender does not write the path.",
    fix: "Give the route `ssr: false` to ship it as a client-rendered page.",
  },
  HAMUR_W1211: {
    title: "A page sets a cookie while prerendering",
    message:
      "{path} set a cookie while prerendering; a static page cannot set it, so a token rendered into it is the same for every visitor",
    cause:
      "A page set a cookie while it prerendered. A static page cannot set it, so any token rendered into it is the same for every visitor.",
    fix: "Do not render per-visitor tokens in a prerendered page.",
  },
  HAMUR_W1212: {
    title: "server.csp.reportOnly does not reach prerendered pages",
    message: "server.csp.reportOnly: prerendered pages carry no policy, since a <meta> policy cannot be report-only",
    cause:
      "`server.csp.reportOnly` is set and the page is prerendered. A prerendered page carries its policy in a `<meta>` element, which cannot be report-only.",
    fix: "Serve the policy as a header, or do not prerender the page.",
  },
  HAMUR_W1213: {
    title: "The prerender fails for some routes",
    message: "Prerender failed for {count} {routes}:\n{failures}{hint}",
    cause:
      "The prerender failed for one or more routes and `prerender.failOnError` is `false`. The message lists them.",
    fix: "Fix the pages that failed, or leave them out with `prerender.ignore`.",
  },
  HAMUR_W1214: {
    title: "prerender.errorPages lists a status that is not an error",
    cause: "`prerender.errorPages` lists a status that is not an error status.",
    fix: "List statuses from 400 to 599.",
  },
  HAMUR_W1215: {
    title: "A prerendered link names an id the target page lacks",
    message: '{page} links to {target}#{id}, but {target} has no element with id "{id}"',
    cause: "A prerendered link has a `#id` fragment, and the target page has no element with the id.",
    fix: "Fix the id, or the link. Set `prerender.onMissingId` to change what happens.",
  },
  HAMUR_W1216: {
    title: "A useAsyncData handler is not extracted",
    message: "useAsyncData({key}) handler is not extracted: {reason}",
    cause:
      "A `useAsyncData` call's handler cannot be moved out of the page by `build.extractAsyncDataHandlers`, so it stays in the page's code. The message gives the reason.",
    fix: "Change the handler as the reason says, or leave it.",
  },
  HAMUR_W1217: {
    title: "A new URL(…, import.meta.url) is left as written",
    message: "new URL({first}, {base}): {message}",
    cause:
      "A `new URL(path, import.meta.url)` call that the build cannot follow is left as written. The message gives the reason.",
    fix: "Write the first argument as a string literal, or accept that the URL is read at run time.",
  },
  HAMUR_W1218: {
    title: "An import() with a computed specifier is not bundled",
    message: "import() with a computed specifier is not bundled; it loads at run time from the page's URL",
    cause:
      "An `import()` has a specifier that is computed, so the build cannot bundle it. It loads at run time from the page's URL.",
    fix: "Write the specifier as a string literal if you want it bundled.",
  },
  HAMUR_W1219: {
    title: "An OpenAPI document of typescript.openapi is not fetched yet",
    message: "typescript.openapi.{name}: {source} is not fetched yet; run hamur typegen",
    cause: "A document under `typescript.openapi` has not been fetched yet.",
    fix: "Run `hamur typegen`.",
  },
  HAMUR_W1220: {
    title: "An OpenAPI schema keyword is typed as unknown",
    message: "typescript.openapi.{name} {pointer}: {keyword} is typed as unknown",
    cause: "A keyword of an OpenAPI schema is not one Hamur types. It is typed `unknown` there.",
    fix: "Nothing needs to change unless you need the type; then write the type by hand.",
  },
  HAMUR_W1221: {
    title: "og:image needs site.url for an absolute URL",
    message: "og:image needs site.url for an absolute URL; the path is written",
    cause: "A metadata image sets `og:image` and `site.url` is not set, so the URL is written as a path.",
    fix: "Set `site.url`.",
  },
  HAMUR_W1222: {
    title: "A metadata image is over the size limit of its kind",
    message: "{file} is {size} MB, over the {limit} MB limit of {kind} images",
    cause: "A metadata image file is larger than the limit for its kind.",
    fix: "Make the file smaller.",
  },
  HAMUR_W1223: {
    title: "A Markdown page names a component that app/components/content does not have",
    message: 'no component for "{name}" ({file}.<ext>)',
    cause: "A Markdown page uses a component that `app/components/content` does not have.",
    fix: "Add the component file, or fix the name.",
  },
  HAMUR_W1224: {
    title: "A bundled package has no license file",
    message: "{name}@{version} has no license file",
    cause:
      "`build.license` is on, and a package the build bundles has no license file, so its text is missing from the license file.",
    fix: "Add the license text for the package to the file by hand, or use a package that ships its license.",
  },
  HAMUR_W1225: {
    title: "A traced external is not found in node_modules",
    message: 'traced external "{name}" was not found in node_modules from {from}; it is not copied',
    cause: "A package in the trace list of `build.traceExternals` is not found in `node_modules`, so it is not copied.",
    fix: "Install the package, or remove it from the list.",
  },
  HAMUR_W1226: {
    title: "A traced external exists in two versions",
    message: 'traced external "{name}" exists in two versions; the copy at {copy} is kept',
    cause: "A traced external exists in two versions in `node_modules`. The first copy is kept.",
    fix: "Deduplicate the install so only one version remains.",
  },
  HAMUR_W1227: {
    title: "A layout is never used",
    cause: "A layout in `app/layouts` is not used by any page or rule.",
    fix: "Use the layout, or delete the file.",
  },
  HAMUR_W1228: {
    title: "The dev server refuses a host that devServer.allowedHosts does not list",
    message: "Blocked request. This host ({host}) is not allowed. Add it to devServer.allowedHosts in hamur.config.ts",
    cause: "The dev server answered 403 for a request whose host is not in `devServer.allowedHosts`.",
    fix: "Add the host to `devServer.allowedHosts` in `hamur.config.ts`.",
  },
  HAMUR_W1229: {
    title: "Cloudflare bindings are not available in dev",
    message: "Cloudflare bindings are not available in dev; install wrangler in the app to use them",
    cause:
      "The app's wrangler config has bindings and `wrangler` is not installed, so the dev server cannot provide them.",
    fix: "Install `wrangler` in the app.",
  },
  HAMUR_W1230: {
    title: "A binding of the wrangler config is not in event.runtime.env in dev",
    message:
      "Cloudflare {noun} {names} of the wrangler config {verb} not in event.runtime.env in dev: remote bindings are off and dev never reaches your Cloudflare account",
    cause:
      "A binding of the wrangler config is not in `event.runtime.env` in dev. Remote bindings are off, and dev never reaches your Cloudflare account.",
    fix: "Use a local binding, or test the code against a build.",
  },
  HAMUR_W1231: {
    title: "The dev certificate leaves out a host that is not a valid host name",
    message: "The dev certificate leaves out {name}: it is not a valid host name",
    cause: "A host listed for the dev certificate is not a valid host name, so the certificate leaves it out.",
    fix: "Fix the host name.",
  },
  HAMUR_W1232: {
    title: "A module's WebMCP tool is shadowed by another tool of the same name",
    message: 'WebMCP tool "{name}" from module "{module}" is shadowed by {winner}',
    cause: "A module adds a WebMCP tool with a name that another tool already has. The other tool wins.",
    fix: "Rename the tool.",
  },
  HAMUR_W1233: {
    title: "A routeRules entry overrides a page's meta.rules",
    message: "routeRules[{pattern}] overrides meta.rules of {shown}",
    cause: "A `routeRules` entry in the config has the same pattern as a page's `meta.rules`, and overrides it.",
    fix: "Keep the rule in one place.",
  },
  HAMUR_W1234: {
    title: "A module needs a version of another module that is not installed",
    message: 'Module "{module}" needs "{key}" {range}; {state}',
    cause: "A module lists another module in its `requires`, and the other has no version, or one outside the range.",
    fix: "Install a version of the other module that is in the range.",
    retired: true,
  },
  HAMUR_W1235: {
    title: "A module needs a version of hamur that is not installed",
    message: 'Module "{loaded}" needs hamur {wants}; this is {version}',
    cause: "A module needs a version of `hamur` the app does not have.",
    fix: "Run `hamur upgrade`, or use an older version of the module.",
  },
  HAMUR_W1236: {
    title: "A module's setup is slow",
    message: 'Module "{loaded}" setup took {seconds} s',
    cause: "A module's `setup` took longer than the limit for a setup.",
    fix: "Make the setup faster.",
  },
  HAMUR_W1237: {
    title: "The wrangler config binds a kind Hamur does not type",
    message:
      'the wrangler config binds "{kind}", which Hamur does not type; its bindings are typed unknown on event.runtime.env',
    cause:
      "The wrangler config has a binding of a kind Hamur does not type. Its bindings are typed `unknown` on `event.runtime.env`.",
    fix: "Write the type by hand.",
  },
  HAMUR_W1238: {
    title: "A parent route renders no Outlet",
    message: 'Route "{parent}" rendered no Outlet; "{child}" is not shown',
    cause:
      "A parent route renders no `Outlet`, so its child page is not shown. A page beside a folder of pages is that folder's parent, and the build warns when the page and the files it imports never render an `Outlet`.",
    fix: "Render the `Outlet` in the parent page or layout, or move the page to `index` inside its folder.",
  },
  HAMUR_W1239: {
    title: "A read, middleware, plugin or async data call is still running",
    cause:
      "A read, middleware, plugin or `useAsyncData` call is still running after `devServer.slowWarning` milliseconds.",
    fix: "Make the call faster, or raise `devServer.slowWarning`, or set it to `false`.",
  },
  HAMUR_W1240: {
    title: "A navigation to an instant page blocks",
    message: "{path} blocked {ms} ms{where}",
    cause: "A client navigation to a page with `instant` waited for more than 200 ms.",
    fix: "Make the data the page waits for load faster.",
  },
  HAMUR_W1241: {
    title: "A page has a hydration mismatch",
    message: "hydration mismatch in {component} at {path}{reason}{route}",
    cause:
      "React, Vue or another library reported a hydration mismatch: the browser's first render differs from the server's HTML. The message names the component and its path.",
    fix: "Make the component render the same on the server and in the browser.",
  },
  HAMUR_W1242: {
    title: "A load file has an export Hamur does not read",
    message: 'Unknown export "{name}" in {file}{hint}',
    cause:
      "An `x.load.ts` exports a value that is not `load`, `head`, `headers`, `entries`, `dynamicParams`, `blocking`, `searchKeys` or `serialization`, so Hamur ignores it. Often a misspelling. A type-only export is not checked.",
    fix: "Rename the export to the name the message suggests, or remove it.",
    retired: true,
  },
  HAMUR_W1243: {
    title: "The mode makes every page noindex",
    message:
      'site.env is {env} (from --mode), so every page is noindex unless HAMUR_SITE_ENV changes it at run time; set site.env: "production" or HAMUR_SITE_ENV=production for a production deploy',
    cause:
      "`hamur build --mode <name>` with `site.url` set and neither `site.env` nor `site.indexable` in the config: `site.env` defaults to the mode, so `site.indexable` is false and every page carries `noindex, nofollow`. A mode that only picks a preset through `$env.<name>` does not make the build production.",
    fix: 'For a production deploy, set `site.env: "production"` in the config or `HAMUR_SITE_ENV=production` where the server runs. For a staging deploy that should stay out of search, set `site.env` to the mode name, which silences the warning.',
  },
  HAMUR_E1244: {
    title: "An env reference names an entry it may not read",
    message: "{path} reads env {name}, which {reason}",
    cause:
      'A config value is `env("NAME")` and `NAME` is not an `app/env.ts` entry, or the value is under `runtimeConfig.public` and the entry is private or static, or it is under `app`, which the client bundle holds as written; or `env("NAME")` is joined into a string other than a route rule\'s `redirect` or `proxy` target.',
    fix: 'Declare the variable in `app/env.ts`, mark it `public: true` for a key of `runtimeConfig.public`, read a static entry from `import.meta.env`, or pass `env("NAME")` as the whole value.',
  },
  HAMUR_E1245: {
    title: "An app/app.config file is in the app",
    message: "the app config was removed; move its keys under runtimeConfig.public in hamur.config.ts",
    cause:
      "The app or a layer has `app/app.config.ts`, `.js` or `.mjs`. The app config is `runtimeConfig.public` now, read with `useRuntimeConfig().public`.",
    fix: "Move the file's keys under `runtimeConfig.public` in `hamur.config.ts`, read them with `useRuntimeConfig().public`, and delete the file.",
  },
  HAMUR_E1246: {
    title: "A route middleware file name says global, a side or an order",
    message: "a {what} no longer {change}; {fix}",
    cause:
      "A file in `app/middleware/` of the app or a layer ends in `.global`, `.client` or `.server`, or starts with a number. Route middleware are functions a page imports, so nothing reads scope, side or order from a file name, and the file would not run.",
    fix: "Rename the file without the suffix or prefix and import it where it runs: `app/pages/_meta.ts` for every route, in the order it runs; return early with `if (import.meta.server) return` for the browser only.",
  },
  HAMUR_E1247: {
    title: "An app plugin file name starts with a number",
    message:
      "a plugin is ordered by order or dependsOn in definePlugin, not by a number in its file name; rename it {name}",
    cause:
      "A file in `app/plugins/` of the app or a layer starts with digits and a dot (`01.auth.ts`). Plugins are ordered by `order` and `dependsOn` only, and the prefix would become part of the plugin's name.",
    fix: 'Rename the file without the prefix (`auth.ts`) and write the order in the plugin: `dependsOn: ["auth"]` for one that needs another, or `order`.',
  },
  HAMUR_E1248: {
    title: "server/events.ts does not default-export defineAppEvents",
    message: "{file} must default-export defineAppEvents({{ ... }})",
    cause: "An `events.ts` of `server/` does not export `defineAppEvents({ … })` with an object literal as default.",
    fix: 'Write `export default defineAppEvents({ "user.registered": schema })`.',
  },
  HAMUR_E1249: {
    title: "App event names are not written out",
    message: "event names are written out (the build reads them)",
    cause:
      "The object of `defineAppEvents` has a spread or a computed key. The build reads the names without running the file.",
    fix: "Write each event name as a key of the object.",
  },
  HAMUR_E1250: {
    title: "An app event name is invalid",
    message: "{name} is not an app event name (lower case, dot-separated)",
    cause: "A key of `defineAppEvents` does not match `/^[a-z][a-z0-9-]*(\\.[a-z][a-z0-9-]*)*$/`.",
    fix: "Rename the event, for example `user.registered`.",
  },
  HAMUR_E1251: {
    title: "A listener names an event that does not exist",
    message: "on {name} is not an app event{hint}",
    cause: "The `on` of a listener is not a key of any `defineAppEvents` of `server/events.ts`.",
    fix: "Fix the name, or declare the event in `server/events.ts`.",
  },
  HAMUR_E1252: {
    title: "A listener's on or queue is not a literal",
    message: "the {name} of defineListener must be {form}",
    cause:
      "The `on` of a listener is not a string literal or its `queue` is not `true` or `false`. The build reads them.",
    fix: "Write the value out.",
  },
  HAMUR_E1253: {
    title: "A listener file does not default-export defineListener",
    message: "{file} must default-export defineListener({{ ... }}), its options written out and not spread",
    cause:
      "A file of `server/listeners/` does not export `defineListener({ … })` with an object literal as default, or spreads its options.",
    fix: 'Write `export default defineListener({ on: "user.registered", run })`.',
  },
  HAMUR_E1254: {
    title: "A task name starts with hamur:",
    message: 'task names starting "hamur:" are Hamur\'s own',
    cause:
      "A file of `server/tasks/hamur/` or a task a module adds has a name that starts with `hamur:`, which Hamur reserves.",
    fix: "Rename the task.",
  },
  HAMUR_E1255: {
    title: "A Cedar policy or schema file does not parse",
    cause:
      "A `.cedar` or `.cedarschema` file of `server/policies/` (of the app or a layer) breaks Cedar's grammar. The message gives the file, line and column and what was expected there.",
    fix: "Fix the text at that position. `cedar format` of Cedar's own CLI reads the same files and can point at the same error.",
  },
  HAMUR_E1256: {
    title: "The authorization schema is invalid",
    cause:
      "The `.cedarschema` files of `server/policies/` and of the modules that add policies, read together, declare a name twice, name a type or action that is not declared, make the action groups a cycle, or give an action a context that is not a record. Or a name is declared by the wrong owner: a module declares in one namespace of its own, nobody else declares there, and an action takes principals of one owner.",
    fix: "Fix the declaration the message points at; a declaration made twice names the other file and line. Declare your own types outside a module's namespace: they may still name the module's types.",
  },
  HAMUR_E1257: {
    title: "A Cedar policy does not validate against the authorization schema",
    cause:
      "A policy reads an attribute, compares values or uses an entity type or action in a way the schema does not allow. Hamur validates every policy in Cedar's strict mode at build time. A policy whose scope names no type and no action applies to the actions of every module too, so it must hold for their types.",
    fix: "Fix the policy, or declare the attribute, type or action in the schema. Where the message names a module, write the types the policy is for in its scope, such as `principal is User`.",
  },
  HAMUR_E1258: {
    title: "Cedar policies without an authorization schema",
    message: "server/policies has policies and no schema; write server/policies/schema.cedarschema",
    cause:
      "`server/policies/` of the app or a layer has `.cedar` policies, and no `.cedarschema` file declares the entity types and actions they use. Or the folder a module gives `addPolicies` has none.",
    fix: "Write `server/policies/schema.cedarschema` with the entity types and actions of the policies.",
  },
  HAMUR_E1259: {
    title: "A Cedar policy id is used twice",
    message: "Cedar policy id {id} is used twice: {first} and {second}",
    cause:
      'Two policies have the same id, from `@id("…")` or from their file and line. The id names a policy in logs, explanations and test results, so it is unique.',
    fix: 'Give one of them another `@id("…")`.',
  },
  HAMUR_E1260: {
    title: "server/policies/entities.ts does not default-export defineEntities",
    message: "{file} must default-export defineEntities({{ ... }}), its sources written out and not spread",
    cause:
      "`server/policies/entities.ts` does not export `defineEntities({ … })` with an object literal as default, or its `sources` are not an object literal with written-out keys. The build reads them.",
    fix: "Write `export default defineEntities({ principal, sources: { … } })` with one key per entity type.",
  },
  HAMUR_E1261: {
    title: "An entity source names an entity type that does not exist",
    message: "{source} is not an entity type of the schema{hint}",
    cause: "A key of `sources` in `server/policies/entities.ts` is not an entity type of the authorization schema.",
    fix: "Fix the name, or declare the entity type in the schema.",
  },
  HAMUR_E1262: {
    title: "An entity type has no source",
    message: "{shown} has no source for {type}, an entity type of the schema with attributes or parents; add {source}",
    cause:
      "The authorization schema declares an entity type with attributes, parents or tags, and `sources` in `server/policies/entities.ts` has no key for it, so its entities cannot be loaded.",
    fix: "Add the source: a function from ids to entities.",
  },
  HAMUR_E1263: {
    title: "Cedar policies without entities.ts",
    message:
      "server/policies has policies and no entities.ts; write server/policies/entities.ts with defineEntities({{ principal, sources }})",
    cause:
      "`server/policies/` of the app or a layer has `.cedar` policies on types of its own, and no `entities.ts` says who a request acts as and where the entities come from. Or the folder a module gives `addPolicies` has none.",
    fix: "Write `server/policies/entities.ts` with `defineEntities({ principal, sources })`.",
  },
  HAMUR_E1264: {
    title: "A policy of an authorizedWhere call has no SQL form",
    message:
      "authorizedWhere({action}, {type}): Cedar policy {id} ({source}) uses {use}, which has no SQL form; list with canEach instead",
    cause:
      "A server file calls `authorizedWhere` with a literal action and resource type, or a module lists such a pair, and a policy that can apply to them reads the resource in a way SQL cannot answer exactly.",
    fix: "Rewrite the policy without the expression the message names, or, in a call of your own, load the rows and filter them with `canEach`.",
  },
  HAMUR_E1265: {
    title: "An MDX page with an adapter that cannot render it",
    message: "MDX needs an adapter that renders JSX; {label} does not",
    cause:
      "The app has an `.mdx` page and its adapter has no `mdx`. React, Preact, Vue and Solid set it; Svelte, Angular and html have no JSX runtime for MDX's output.",
    fix: "Write the page as Markdown (`.md`), with MDC components for the JSX, or use an adapter that sets `mdx`.",
  },
  HAMUR_E1266: {
    title: "An MDX page exports meta",
    message: "an MDX page takes its meta from frontmatter, not export const meta",
    cause:
      "An `.mdx` page has a line `export const meta`. The build writes an MDX page's `meta` from its frontmatter, as for a Markdown page.",
    fix: "Move `layout` and the keys of `meta` into the frontmatter (`layout: wide`, `meta:` with the keys under it) and remove the export.",
  },
  HAMUR_E1267: {
    title: "A kit function is called outside a module",
    message: "hamur/kit used outside a module",
    cause:
      "A function of `hamur/kit` runs where no module or hook is running, for example at the top level of a file or in a callback after `setup` returned.",
    fix: "Call it in a module's `setup` or in a hook, or keep the context with `useHamur()` in `setup` and run the work through it.",
  },
  HAMUR_E1268: {
    title: "A kit function is called after the server routes were read",
    message:
      'hamur/kit: {function}() was called in the "{hook}" hook, after server routes were read; call it in setup or in modules:done',
    cause:
      "A kit function that adds server routes, rules or files runs in a hook that comes after the build read them, so its addition would be lost.",
    fix: "Call it in `setup` or in the `modules:done` hook.",
  },
  HAMUR_E1269: {
    title: "A kit function is called after the public files were written",
    message:
      'hamur/kit: {function}() was called in the "{hook}" hook, after the public files were written; call it by prerender:done',
    cause:
      "`emitPublicAsset` or `emitFile` runs in `build:done`, `dev:ready` or `close`, after the public files were written, so the file would be lost.",
    fix: "Call it by the `prerender:done` hook.",
  },
  HAMUR_E1270: {
    title: "A kit function is called after the config is frozen",
    message: "hamur/kit: {function}() needs the config unfrozen; call it in setup",
    cause:
      "`addAdapter`, `updateRuntimeConfig`, `setGlobalHead` or `installModule` runs in a hook after `setup`, when the config is frozen.",
    fix: "Call it in the module's `setup`.",
  },
  HAMUR_E1271: {
    title: "A dev-only kit function is called outside hamur dev",
    message: "hamur/kit: {function} works in hamur dev only",
    cause:
      "`setDevRuntimeConfig` or `resetDevRuntimeConfig` runs in a build, a preview or a test, where no dev server holds the runtime config.",
    fix: "Call it only when `hamur.options.dev` is true.",
  },
  HAMUR_E1272: {
    title: "A kit function is given a name of the wrong form",
    message: "hamur/kit: {fn} name {name} {rule}",
    cause:
      "A name a kit function registers (a tool, transform, server assets, island directive, task, devtools entry, dev process, adapter or highlight language) is empty or not in the form that function takes.",
    fix: "Write the name in the form the message gives.",
  },
  HAMUR_E1273: {
    title: "A kit function is given a name the core reserves",
    message: "hamur/kit: {fn} name {name} is reserved by {owner}",
    cause:
      "The name is one the core uses itself: the `hamur:` prefix of a transform, `server` for server assets, a built-in island directive, a reserved devtools function prefix or the module name `authz`.",
    fix: "Choose another name.",
  },
  HAMUR_E1274: {
    title: "A kit name is registered twice",
    message: "hamur/kit: {fn} {subject} is already registered by {by}",
    cause: "Two calls, or two modules, register the same name with the same kit function. A name stands for one entry.",
    fix: "Register the name once, or give each entry its own name.",
  },
  HAMUR_E1275: {
    title: "A kit function is given a path of the wrong kind",
    message: "hamur/kit: {fn} {argument} {value} must be {kind}",
    cause:
      "A file a kit function takes (a tool, task, door or GraphQL file) is not an absolute path, or has an extension the function does not read.",
    fix: "Pass an absolute path with the extension the message names, for example one made with `createResolver(import.meta.url).resolve(...)`.",
  },
  HAMUR_E1276: {
    title: "A kit function is given an entry that is neither an absolute path nor a package specifier",
    message: "hamur/kit: {fn} {argument} {value} must be an absolute path or a package specifier",
    cause: "A log sink, adapter or island directive entry is a relative path or an empty string.",
    fix: "Pass an absolute path, or a package specifier the app can resolve.",
  },
  HAMUR_E1277: {
    title: "A kit entry cannot be resolved",
    message: "hamur/kit: {fn} {subject} cannot be resolved from {dir}: {reason}",
    cause: "A path or specifier a kit function takes does not resolve from the app's root or the resolver's directory.",
    fix: "Fix the path, or install the package the specifier names.",
  },
  HAMUR_E1278: {
    title: "A directory a kit function names does not exist",
    message: "hamur/kit: {function} dir {dir} does not exist",
    cause:
      "The `dir` given to `addPublicAssets` or `addServerAssets` is not a directory, counting from the app's root.",
    fix: "Create the directory, or fix the path.",
  },
  HAMUR_E1279: {
    title: "A kit function is given an option of the wrong type or value",
    message: "hamur/kit: {fn} {subject} {problem}",
    cause:
      "An option of a kit function has a type or a value the function does not take. The message names the function, the option and what it takes.",
    fix: "Pass the value the message names.",
  },
  HAMUR_E1280: {
    title: "addAdapter names a first-party adapter",
    message: "hamur/kit: addAdapter name {quoted} is a first-party adapter; install @hamur/adapter-{name}",
    cause: "A module registers an adapter under the name of one Hamur ships.",
    fix: "Install the first-party adapter, or give the adapter another name.",
  },
  HAMUR_E1281: {
    title: "addRouteMiddleware is given an entry it does not take",
    message:
      "hamur/kit: addRouteMiddleware takes {{ path, global: true }}; export a middleware for some pages from the module's package and import it in the page",
    cause:
      "`addRouteMiddleware` is called without `global: true`. A module's middleware for some pages is not registered by the kit.",
    fix: "Pass `{ path, global: true }`, or export the middleware from the module's package and import it in the page.",
  },
  HAMUR_E1282: {
    title: "A setting that holds one value is set twice",
    message: "hamur/kit: {setting} is set twice, by {first} and {second}",
    cause:
      "Two modules, or the config and a module, set the style preprocessor or the log sink. The build uses one of each.",
    fix: "Set it from one place.",
  },
  HAMUR_E1283: {
    title: "A public file is emitted twice with different bytes",
    message: "hamur/kit: {function} {path} was emitted twice with different bytes",
    cause: "`emitPublicAsset` or `emitFile` writes the same path twice, and the data differs.",
    fix: "Emit the file once, or give the two files different names.",
  },
  HAMUR_E1284: {
    title: "A public file comes from two sources",
    message: "public file {path} comes from {first} and from {second}",
    cause:
      "Two prerendered URLs write the same file, or two sources among `public/`, an `addPublicAssets` directory and an emitted file share a path.",
    fix: "Remove one source or rename its file.",
  },
  HAMUR_E1285: {
    title: "setGlobalHead is given a titleTemplate function",
    message:
      "{prefix}app.head.titleTemplate must be a string in hamur.config.ts; use useHead({{ titleTemplate }}) for a function",
    cause: "`setGlobalHead` receives `titleTemplate` as a function. The config holds a string only.",
    fix: "Pass a string, or call `useHead({ titleTemplate })` in a component for a function.",
  },
  HAMUR_E1286: {
    title: "A route rule a module or a page sets is not valid",
    message: "{problem} (from {origin})",
    cause:
      "A rule given to `addRouteRules`, or the `meta.rules` of a page, is not one the build reads. The message names the pattern and the problem.",
    fix: "Fix the rule as the message says.",
  },
  HAMUR_E1287: {
    title: "A route key holds an entry list that replaces another rule",
    message:
      "routeRules[{pattern}] is an entry list in {kept}, which replaces the {access} that {other} sets on the same key; a list does not merge, so put the conditional entries under a method key such as {example}",
    cause:
      "One source writes the rules of a pattern as a list of entries and another sets an access key on the same pattern. A list does not merge with an object.",
    fix: "Put the conditional entries under a method key such as `GET /path`.",
  },
  HAMUR_E1288: {
    title: "A dev event has a bad name or data that is not JSON",
    message: "hamur/kit: {subject} {problem}",
    cause:
      "The name of an event of `useDevChannel()` does not have the form `<module>:<event>` or starts with `hamur:`, `bun:` or `vite:`, or the data of `send` or `setDevRuntimeConfig` cannot be written as JSON.",
    fix: "Name the event `<module>:<event>` and send data that `JSON.stringify` keeps whole.",
  },
  HAMUR_E1289: {
    title: "A dev runtime config edit holds an unsafe key",
    message: 'hamur/kit: {subject} may not hold the key "{key}"',
    cause: "The path or the value of `setDevRuntimeConfig` holds `__proto__`, `constructor` or `prototype`.",
    fix: "Rename the key.",
  },
  HAMUR_E1290: {
    title: "A use entry is not a module",
    message: "Module {label} {problem}",
    cause:
      "An entry of `use` is neither a call of a module made by `defineModule({ \u2026 })` nor a call of a config made by `defineConfig`, for example a plain `setup` function, an object or a `[module, options]` pair.",
    fix: "Wrap a setup function with `defineModule`, import the module, and list its call in `use`: `use: [sitemap()]`.",
  },

  HAMUR_E1291: {
    title: "A module is exported by no file",
    message:
      "{path}[{index}] is a module no file exports; export it from a file of its own for a build in another process",
    cause:
      "A module in `use` is defined inline in a file that does not export it, so a build in another process cannot import it again.",
    fix: "Export the module from a file of its own and import it in the config.",
  },

  HAMUR_E1292: {
    title: "A module needs a module that is not listed",
    message: 'Module "{name}" needs "{key}"; add it to modules in hamur.config.ts',
    cause:
      "A module lists a dependency in `moduleDependencies` that has no `module` to install and is not in `modules`.",
    fix: "Add the dependency to `modules` in `hamur.config.ts`, or have the dependency give its `module`.",
    retired: true,
  },
  HAMUR_E1293: {
    title: "Uses form a cycle",
    message:
      "Uses form a cycle: {cycle}; move what both need into a module both use, or have one read the other in a modules:done hook instead of listing it in use",
    cause: "A module or a layer is in its own `use`, directly or through the modules and layers it uses.",
    fix: "Move what both modules need into a module both use, or have one read the other in a `modules:done` hook with `hasModule(name)` instead of listing it in `use`.",
  },

  HAMUR_E1294: {
    title: "A module does not support the app's framework or preset",
    message: 'Module "{label}" supports {wants}; this {scope} uses {actual}',
    cause: "The `compatibility` of the module does not list the app's `framework`, or the build's `preset`.",
    fix: "Remove the module, or build with a framework and preset it supports.",
  },
  HAMUR_E1295: {
    title: "A module's onInstall or onUpgrade fails",
    message: 'Module "{label}" {kind} failed: {reason}',
    cause:
      "The `onInstall` or `onUpgrade` hook of a module threw while `hamur dev` ran it. The message ends with the error.",
    fix: "Fix the error the message ends with.",
  },
  HAMUR_E1296: {
    title: "A module's options do not pass its schema",
    message: 'Invalid options for module "{name}"{sources}: {path}: {issue}',
    cause:
      "The options of every use of the module in the tree, merged and over its `defaults`, do not pass its `schema`. The files in parentheses gave the merged value, the app first.",
    fix: "Fix the option at the path the message names, in the call of the module in one of the files the message names.",
  },

  HAMUR_E1297: {
    title: "A log sink file does not default-export defineLogSink",
    message: "{file} cannot be the log sink: {reason}",
    cause:
      "The file given to `setLogSink` cannot be imported, or its default export is not the function `defineLogSink(\u2026)` returns.",
    fix: "Make the file default-export `defineLogSink(\u2026)`.",
  },
  HAMUR_E1298: {
    title: "A highlight language's tokens do not join to the code",
    message:
      'addHighlightLanguage: the tokens of "{name}" must join, with a newline between lines, to the code of the block',
    cause:
      "The `tokenize` function of a language returned tokens whose text, with a newline between lines, differs from the code it was given.",
    fix: "Return every character of the code in a token.",
  },
  HAMUR_E1299: {
    title: "addServer is called by a module without a name",
    message: "addServer(file) needs meta.name in defineModule",
    cause: "A module calls `addServer` and its `defineModule` has no `meta.name`, which names the door.",
    fix: "Set `meta.name` in `defineModule`.",
  },
  HAMUR_E1300: {
    title: "Markdown nests too deep",
    message: "Markdown nests more than {depth} elements deep",
    cause:
      "A Markdown document nests lists, quotes or other elements more than 1000 deep, which `parseMarkdown` refuses so the tree it reads stays within the stack.",
    fix: "Nest the document less deep. Markdown from users can be cut or refused before it is parsed.",
  },
  HAMUR_E1301: {
    title: "A Markdown frontmatter is not valid YAML",
    message: "frontmatter: {message}",
    cause:
      "The block between the two `---` lines at the top of a Markdown document does not parse as YAML. The message names the line after the longest part of it that parses; a frontmatter too long to search that way names the file alone.",
    fix: "Fix the YAML on the line the message names, or the line just before it.",
  },
  HAMUR_E1302: {
    title: "An adapter cannot be found",
    message: 'Cannot find the adapter "{specifier}" from {directory}; {advice}',
    cause:
      "The adapter package of `framework`, or the one a module registered with `addAdapter`, does not resolve from the app.",
    fix: "Install the package the message names, or fix the specifier the module passes to `addAdapter`.",
  },
  HAMUR_E1303: {
    title: "An adapter has another contract than this Hamur",
    message: "{adapter} ({file}) {problem}; this hamur supports adapter contract {contract}",
    cause:
      "The adapter was written for another version of the adapter contract than the one this Hamur reads, or sets none.",
    fix: "Install the adapter version that matches this Hamur, or update Hamur to the version the adapter needs.",
  },
  HAMUR_E1304: {
    title: "An adapter does not export what defineAdapter returns",
    message: "{specifier} ({file}) {problem}",
    cause:
      "The module's default export is not the object `defineAdapter()` returns, or its `hooks` are not the shape the contract takes.",
    fix: "Export the result of `defineAdapter()` as the default export and give it hooks as the message says.",
  },
  HAMUR_E1305: {
    title: "An adapter is not the one the config selects",
    message: '{specifier} declares name "{name}" but the config selects framework "{framework}"',
    cause: "The adapter that loads under `framework` declares another `name`.",
    fix: "Set `framework` to the adapter's name, or point it at the adapter of that framework.",
  },
  HAMUR_E1306: {
    title: "The packages an adapter needs are not installed",
    message:
      "{adapter} needs packages that are not installed in {directory}: {packages}. Install them with: bun add {install}",
    cause: "The adapter lists peer packages (the UI library and its compiler) that do not resolve from the app.",
    fix: "Install the packages the message lists.",
  },
  HAMUR_E1307: {
    title: "experimental.islandLibraries lists a library that cannot render islands",
    message: "experimental.islandLibraries lists {library}, {problem}",
    cause:
      "A library of `experimental.islandLibraries` has no adapter installed, or has an adapter without `islandEntry`.",
    fix: "Remove the library from the list, or install an adapter that renders islands.",
  },
  HAMUR_E1308: {
    title: "Two island libraries compile the same file extension",
    message:
      "experimental.islands.libraries lists {first} and {second}, which both compile {extension}; an island file could be either",
    cause:
      "Two libraries of `experimental.islands.libraries` shared a file extension, so Hamur could not tell which one an island file belonged to. The folder `app/islands/<library>/` now names the library.",
    fix: "Move each library's islands to `app/islands/<library>/` and list the libraries in `experimental.islandLibraries`.",
    retired: true,
  },
  HAMUR_E1309: {
    title: "The wrangler binding proxy cannot start",
    message: "{wrangler} cannot give a platform proxy: {reason}",
    cause:
      "`hamur dev` reads the Cloudflare bindings through wrangler's `getPlatformProxy`, and the installed wrangler lacks it or the call failed.",
    fix: "Install a wrangler version that exports `getPlatformProxy`, and fix the reason the message gives.",
  },
  HAMUR_E1310: {
    title: "The dev certificate is being written by another process",
    message: "Another hamur dev is writing the dev certificate ({file}); remove the file if none runs",
    cause:
      "A lock file next to the dev certificate exists, left by a `hamur dev` that is writing it, or by one that stopped before it finished.",
    fix: "Wait for the other `hamur dev`, or remove the file the message names when none runs.",
  },
  HAMUR_E1311: {
    title: "A dev handler returned something that is not a response",
    message: "it returned neither a Response nor undefined",
    cause: "A handler a module added for `hamur dev` returned a value other than a `Response` or `undefined`.",
    fix: "Return a `Response`, or `undefined` to let the next handler answer.",
  },
  HAMUR_E1312: {
    title: "The --qr code cannot be made",
    message: "--qr {problem}",
    cause:
      "`--qr` encodes the address of the dev server on the local network, and the server listens on one host only, or the machine has no network address.",
    fix: 'Start `hamur dev` with `--host`, or set `devServer.host` to `"0.0.0.0"`, and connect the machine to a network.',
  },
  HAMUR_E1313: {
    title: "The inspector port is in use",
    message: "Inspector port {port} is in use; pass --inspect=<port>",
    cause: "Another process listens on the port `--inspect` asked for.",
    fix: "Pass `--inspect=<port>` with a free port.",
  },
  HAMUR_E1314: {
    title: "createDevMiddleware did not start under the generated config",
    message: "createDevMiddleware needs Bun to start with the generated config: run bun --config={file} <file>",
    cause:
      "`createDevMiddleware` needs the bundler plugins of the generated `bunfig`, and Bun was started without them.",
    fix: "Start the process with `bun --config=<file>`, as the message gives it.",
  },
  HAMUR_E1315: {
    title: "devServer.https is not a certificate setting",
    message: "devServer.https{field} must be {what}",
    cause:
      "`devServer.https` is neither a boolean nor an object with `key` and `cert`, or one of its fields is neither PEM text nor a file path.",
    fix: "Set `devServer.https` to `true`, or give `key` and `cert` as PEM text or file paths.",
  },
  HAMUR_E1316: {
    title: "A dev event cannot be sent to the page",
    message: "hamur/kit: client.send({name}): {problem}",
    cause:
      "The handler of a dev event called `client.send` with a name the dev channel does not accept, or with data that is not JSON.",
    fix: "Send a name of the allowed form, and data that `JSON.stringify` keeps whole.",
  },
  HAMUR_E1317: {
    title: "A page's frontmatter cannot be read",
    message: "frontmatter {problem}",
    cause:
      "The block between the two `---` lines of a Markdown page is not closed, is not valid YAML, is not a mapping, or holds an alias that points at itself, aliases that can stand for too much text, or more than 1000 levels.",
    fix: "Fix the frontmatter as the message says.",
  },
  HAMUR_E1318: {
    title: "The markdown:highlight hook returned a value Hamur cannot place",
    message: "markdown:highlight returned {type}; return a Markdown AST node, an HTML string or undefined",
    cause: "A `markdown:highlight` hook returned `null`, an array or another type for a code block.",
    fix: "Return a Markdown AST node, an HTML string or `undefined`.",
  },
  HAMUR_E1319: {
    title: "markdown.highlight.theme is not a theme",
    message: "markdown.highlight.theme: {name} is not a theme (have: {names})",
    cause: "`markdown.highlight.theme` names a light or dark theme the highlighter does not ship.",
    fix: "Use one of the theme names the message lists.",
  },
  HAMUR_E1320: {
    title: "parseMarkdown runs where Bun's Markdown parser is missing",
    message: "parseMarkdown needs {missing}, which this runtime does not have: {runtime}",
    cause:
      "`parseMarkdown` needs `Bun.markdown` and `Bun.YAML`. Bun has them from 1.4.4; Node, Workers and an in-browser Bun do not.",
    fix: "Parse the Markdown at build time on Bun 1.4.4 or later, or render it on the `bun` preset.",
  },
  HAMUR_E1321: {
    title: "A Markdown plugin left a node the Markdown AST has no form for",
    message: "{plugin} left a {type} node, which the Markdown AST has no form for",
    cause: "A remark or rehype plugin put a node of a type Hamur does not read into the tree.",
    fix: "Make the plugin produce only standard Markdown or HTML nodes.",
  },
  HAMUR_E1322: {
    title: "A component in a Markdown page is written wrongly",
    message: "Markdown: {subject} {problem}",
    cause:
      "A component, a slot or an attribute list in a Markdown page breaks the syntax Hamur reads, or a component takes the name of a Markdown element. The message names the line.",
    fix: "Fix the component as the message says.",
  },
  HAMUR_E1323: {
    title: "The props of a component in a Markdown page are not a mapping",
    message: "{component} props {problem}",
    cause:
      "The YAML props of a component in a Markdown page are not valid YAML, are an array or a scalar, or hold an alias that points at itself or aliases that can stand for too much text.",
    fix: "Write the props as a YAML mapping of names to values, and write out what such an alias stands for.",
  },
  HAMUR_E1324: {
    title: "A code fence's line list is not numbers and ranges",
    message: "fence {{{list}}}: a line list holds numbers and ranges (got {part})",
    cause:
      "The `{...}` of a code fence names a line that is not a number, a range of two numbers, or a range that runs backwards.",
    fix: "Write the list as numbers and ranges, such as `{1,3-5}`.",
  },
  HAMUR_E1325: {
    title: "A server file's method is not an HTTP method",
    message: "{field} cannot be used: {problem}",
    cause:
      "The `method` a server file exports is an empty list, names something that is not an HTTP method, or names `CONNECT`, `TRACE` or `TRACK`, which Hamur answers with 501 before any route.",
    fix: "Give one or more of the HTTP methods the message lists, or leave `method` out.",
  },
  HAMUR_E1326: {
    title: "A server file's route is not a route",
    message: "{scope}route{problem}",
    cause:
      "The `route` a server file exports does not start with `/`, has an unnamed wildcard segment or is not a valid pattern.",
    fix: 'Write the route from `/`, with named segments (`":id"`) and `"/**"` at the end for the rest of the path.',
  },
  HAMUR_E1327: {
    title: "A hamur/test function runs before the test app is ready",
    message: "hamur/test: {function} {problem}",
    cause:
      "A helper of `hamur/test` runs at the top level of the test file, before `setup()` finished, or in a file that never called `setup()`.",
    fix: "Call `setup()` at the top of the file and use the helper inside a test or a hook.",
  },
  HAMUR_E1328: {
    title: "setup is called twice in one test file",
    message: "hamur/test: setup was called twice in this file; use buildModuleFixture for a second app",
    cause: "A test file holds one test app, and `setup()` ran a second time in it.",
    fix: "Call `setup()` once per file, and use `buildModuleFixture` for a second app.",
  },
  HAMUR_E1329: {
    title: "A test app function does not fit the server mode",
    message: "hamur/test: {function} {problem}",
    cause:
      'With `server: "in-process"` the app has no port and no server process of its own, which `url()` and `getServerLogs()` need.',
    fix: 'Use `server: "bun"` or `"node"`, or `setup({ browser: true })`, or read the logs of this process.',
  },
  HAMUR_E1330: {
    title: "A hamur/test function needs bun test",
    message: "{subject} needs bun test{advice}",
    cause:
      "The function replaces modules or runs the app in this process, which only `bun test` can do, and the tests run under another runner.",
    fix: 'Run the tests with `bun test`, or use `server: "node"` or `"bun"` where the function allows it.',
  },
  HAMUR_E1331: {
    title: "vitest runs hamur/test without globals",
    message: "hamur/test: {function} under vitest needs globals: true in the vitest config",
    cause:
      "`hamur/test` registers its hooks on the global `beforeAll` and `afterAll`, which vitest only defines with `globals: true`.",
    fix: "Set `globals: true` in the vitest config.",
  },
  HAMUR_E1332: {
    title: "A browser backend cannot be used",
    message: "hamur/test: {subject} {problem}",
    cause:
      "The `backend` asked for is not one of the three, does not run on this platform or runtime, or lacks the feature that was called.",
    fix: 'Choose a `backend` of `"chrome"`, `"webkit"` or `"cdp"` that the platform runs, as the message says.',
  },
  HAMUR_E1333: {
    title: "No browser is installed for the browser tests",
    message: "hamur/test: no browser found; set BUN_CHROME_PATH or install Chrome",
    cause: "The browser tests found no Chrome or Chromium on the machine.",
    fix: "Install Chrome, or set `BUN_CHROME_PATH` to its binary.",
  },
  HAMUR_E1334: {
    title: "The browser did not start",
    message: "Chrome {problem}:\n{output}",
    cause:
      "The Chrome process the CDP client started exited, or printed no DevTools address in time. Its output follows in the message.",
    fix: "Read the output in the message; install a Chrome that starts on this machine, or set `BUN_CHROME_PATH`.",
  },
  HAMUR_E1335: {
    title: "A step in the browser failed or timed out",
    message: "hamur/test: {subject} {problem}",
    cause:
      "A page of the test app did not load, hydrate, leave its URL or show an element in time, an element vanished before a click, or a script run in the page threw.",
    fix: "Read the message: fix the page, the selector or the script, or wait for a state the page reaches.",
  },
  HAMUR_E1336: {
    title: "A page is used after it was closed",
    message: "hamur/test: the page is closed",
    cause: "A test calls a method of a page after the page or the test app closed.",
    fix: "Open a new page, or finish the calls before the test ends.",
  },
  HAMUR_E1337: {
    title: "A setup option of hamur/test is not valid",
    message: "hamur/test: {option} {problem}",
    cause:
      "An option of `setup()`, or the `HAMUR_TEST_TARGET` variable, holds a value `hamur/test` does not take, or two options contradict.",
    fix: "Change the option as the message says.",
  },
  HAMUR_E1338: {
    title: "The preset cannot serve the test app",
    message: "hamur/test: {subject} {problem}",
    cause: "The `preset` of the test app writes no server, or no Node server, for the `server` the test asked for.",
    fix: 'Use `server: "in-process"`, or build with the `node` preset for `server: "node"`.',
  },
  HAMUR_E1339: {
    title: "The test app's process failed",
    message: "hamur/test: {subject} {problem}",
    cause:
      "The process that builds or serves the test app exited, did not answer in time, was closed during start, or its build failed. The output follows in the message.",
    fix: "Read the output in the message and fix the build or the server it reports.",
  },
  HAMUR_E1340: {
    title: "An argument of registerEndpoint, mockEvent or callHandler is not valid",
    message: "hamur/test: {function} {problem}",
    cause:
      "The route, handler, path or body given to one of these helpers is not the form it takes, or the handler is a kind it cannot call.",
    fix: "Pass the argument the message names.",
  },
  HAMUR_E1341: {
    title: "A component or route path does not resolve",
    message: "{subject} {path} does not resolve from {directory}",
    cause: "The module path given to a mock, `mountSuspended` or `renderComponent` names no file under the app.",
    fix: "Give a path that resolves from the app's root directory.",
  },
  HAMUR_E1342: {
    title: "A test route does not start with a slash",
    message: "hamur/test: {subject} must {rule} (got {value})",
    cause: "The `route` given to `mountSuspended`, `renderComponent` or `createRouteStub` is not a path.",
    fix: 'Write the route as a path that starts with `"/"`.',
  },
  HAMUR_E1343: {
    title: "A route stub is not valid",
    message: "hamur/test: createRouteStub {problem}",
    cause:
      "The records of `createRouteStub` repeat a path, lack a component or hold a read that `read()` did not make, or the stub or its start URL matches none of them.",
    fix: "Give each route a different path and a component, make its reads with `read()`, and start at a URL one of them matches.",
  },
  HAMUR_E1344: {
    title: "A render helper is called with something it cannot render",
    message: "hamur/test: {subject} {problem}",
    cause:
      "A render helper got a `params` key the route does not have, `data` for a page with no reads or a name none of its reads has, a value that is no component, or runs under the client target.",
    fix: "Pass the arguments the message names.",
  },
  HAMUR_E1345: {
    title: "The test preload serves another app",
    message: "hamur/test: the test preload serves {served}; run the tests of {directory} in their own bun test run",
    cause: "One `bun test` process loads the preload for two apps, and the preload serves only the first.",
    fix: "Run the tests of each app in their own `bun test` run.",
  },
  HAMUR_E1346: {
    title: "A module fixture cannot be built",
    message: "hamur/test: {subject} {problem}",
    cause:
      "The `rootDir` of `buildModuleFixture` is missing, or `forEachAdapter` found no library folder under the fixture.",
    fix: "Create the directory, or give the fixture a folder for each library.",
  },
  HAMUR_E1347: {
    title: "The fake clock cannot be used here",
    message: "hamur/test: {subject} {problem}",
    cause:
      "`useFakeTime` was called while it is active or for an app in another process, or `advance` got a negative or non-numeric value.",
    fix: 'Call `restore()` before starting it again, use `server: "in-process"`, and advance by a number of 0 or more.',
  },
  HAMUR_E1348: {
    title: "A Markdown page holds a character Hamur reserves",
    message: "U+{codePoint} is reserved by Hamur's Markdown pre-pass",
    cause:
      "The page contains one of the noncharacters U+FDD0 to U+FDD2, which the Markdown pre-pass uses as its own markers.",
    fix: "Remove the character from the page.",
  },
  HAMUR_E1349: {
    title: "A CSS url() names no file of public/",
    message:
      "url({path}) names no file of public/; put the file at public{path}, or write a path relative to the stylesheet",
    cause:
      "A stylesheet's `url()` starts with one `/`, so it names a file served from `public/`, a layer's `public/` or a `publicAssets` entry, and no such file is at that path.",
    fix: "Put the file at that path in `public/`, or write the path relative to the stylesheet.",
  },
  HAMUR_E1350: {
    title: "An adapter's renderImports() returned the wrong shape",
    message: "{adapter} renderImports() must return an object of string arrays (got {kind})",
    cause:
      "The adapter's `renderImports` returned something other than a plain object, or one of its values is not an array of strings.",
    fix: "Return an object whose keys are modules of the client build and whose values are arrays of the modules each one's render imports. The adapter's author fixes this; update the adapter.",
  },
  HAMUR_E1351: {
    title: "An adapter's renderImports() names a module the client build does not have",
    message: "{adapter} renderImports(): {module} is not a module of the client build",
    cause:
      "A key or a value of what the adapter's `renderImports` returned is not an `inputs` key of the client build's metafile.",
    fix: "Name modules as the metafile's `inputs` keys, and only modules of the client build. The adapter's author fixes this; update the adapter.",
  },
  HAMUR_E1352: {
    title: "A folder of app/islands/ is named after a library the app does not list",
    message: "{directory}/ holds {library} islands, but experimental.islandLibraries does not list {library}",
    cause:
      "A top-level folder of `app/islands/` is named after a UI library that is neither the app's framework nor in `experimental.islandLibraries`, so no adapter compiles its files.",
    fix: "Add the library to `experimental.islandLibraries`, or rename the folder.",
  },
  HAMUR_E1353: {
    title: "A library folder holds a file its library does not compile",
    message: "{file} is a {extension} file in the {library} folder; {library} does not compile {extension}",
    cause:
      "A file of `app/islands/<library>/` has an extension the library's compiler does not take, such as a `.tsx` file in the vue folder.",
    fix: "Move the file to the folder of the library it is written for, or give it the library's extension.",
  },
  HAMUR_E1354: {
    title: "A file imports a module of a library folder that is not an island",
    message: "{file} imports {module}, which is not an island; from outside {folder} only its islands are imported",
    cause:
      "A file outside `app/islands/<library>/` imports a file of that folder that is not one of its islands, such as a `_` file, which only the folder's own islands may import.",
    fix: "Import the island instead, or move the shared code out of the library folder.",
  },
  HAMUR_E1355: {
    title: "An island of another library is imported by a relative path or with an extension",
    message: "{importer} imports {island} as {specifier}; {fix}",
    cause:
      "A file imports an island of a library folder by a relative path or a specifier with an extension, so TypeScript would read the island with the importer's JSX instead of its own library's.",
    fix: "Import the island by the `package.json` `imports` specifier of `app/`, without an extension, as the message shows.",
  },
  HAMUR_E1356: {
    title: "A file of a library folder imports an app file of another library",
    message:
      "{file} imports {module}, a {library} file; a {own} island imports its own folder, packages and files of no library",
    cause:
      "A file of `app/islands/<library>/` imports a component file of the app that another library compiles, such as a React component of `app/components/`.",
    fix: "Import the other library's island by its specifier, or move a component of this library into the folder.",
  },
  HAMUR_E1357: {
    title: "A package's JSX file could belong to two libraries",
    message:
      "{file}: {package} depends on {libraries}, so Hamur cannot tell which library compiles its {extension} files",
    cause:
      "A package's `.tsx` or `.jsx` file outside a folder named `react`, `preact` or `solid` is imported, and its `package.json` names two of react, preact and solid-js that the app uses, so Hamur cannot pick the compiler.",
    fix: "Put each library's files of the package in a folder named after it (`react/Button.tsx`, `solid/Button.tsx`), import the package's built JavaScript instead, or split the package by library.",
  },
  HAMUR_W1358: {
    title: "The root tsconfig.json does not reference an island library's project",
    message:
      'tsconfig.json does not reference {file}; add {{ "path": {path} }} to its references, so the editor checks {directory}/ as {title}',
    cause:
      "The app's solution `tsconfig.json` (`\"files\": []`) has `references` but lists no project of an island library, so the editor reads the library folder with the framework's types.",
    fix: "Add the project the message names to the references of `tsconfig.json`. A `tsconfig.json` that lists files of its own cannot reference it (the project is not composite); leave it out, `hamur typecheck` checks it anyway.",
  },
  HAMUR_W1359: {
    title: "A stream rule matches a page that holds a foreign island",
    message:
      "{route} renders islands of another library ({library}), so it is buffered; routeRules[{pattern}].stream: true does not apply to it",
    cause:
      "A route rule sets `stream: true` on a page that renders islands of another library; such a page is sent whole, since its islands' heads, stylesheets and chunks are known only when the render ends.",
    fix: "Remove `stream: true` from the rule, or narrow the rule's pattern so it does not match the page.",
  },
  HAMUR_W1360: {
    title: "A query returns a row other than the one it names",
    message: "the query {problem}",
    cause:
      "The type argument of `sql<T>` or `first<T>` names a row that the query's select list contradicts: a column the query does not select, one it selects that the type lacks, or one of another type. Typegen reads the text of the query and the migrations, and `hamur typecheck` holds the named type to what it read.",
    fix: 'Name the row the query returns, such as `Pick<Row<"todos">, "id" | "title">`, or change the query. A query typegen cannot read is skipped, and `.hamur/types/queries.check.ts` says why.',
  },
  HAMUR_E1361: {
    title: "A query key entries may list is also a param of the page",
    message:
      '{file}: reads take param("{name}") and searchParam("{name}"), and an entry cannot tell them apart; rename the query key',
    cause:
      "A page exports `entries`, and a `searchParam()` of its reads has the name of a param of its path, so an entry that names it could be either.",
    fix: "Rename the query key or the param.",
  },
  HAMUR_E1362: {
    title: "A module declares a route rule key Hamur owns",
    message: 'Module "{module}" declares route rule key "{key}", which Hamur owns',
    cause:
      "A key of a module's `routeRuleKeys` is one of Hamur's own route rule keys, `when` (the condition of a list entry) or a removed key such as `appMiddleware`.",
    fix: "Give the module's rule key a name of its own.",
  },
  HAMUR_E1363: {
    title: "Two modules declare the same route rule key",
    message: 'Route rule key "{key}" is declared by modules "{first}" and "{second}"',
    cause:
      "Two installed modules list the same key in their `routeRuleKeys`, so the build cannot tell whose check reads it.",
    fix: "Rename the key in one of the modules, or install only one of them.",
  },
  HAMUR_E1364: {
    title: "A module's route rule key is not a camelCase name",
    message: 'Module "{module}" declares route rule key "{key}"; a rule key is a camelCase name',
    cause:
      'A key of a module\'s `routeRuleKeys` does not start with a lower-case letter followed by letters and digits. Every message writes a rule key after a dot, as in `routeRules["/x"].audit`.',
    fix: "Rename the key to a camelCase name, such as `auditLog`.",
  },
  HAMUR_E1365: {
    title: "A row of a module's routeRuleKeys is not an object",
    message: 'Module "{module}" routeRuleKeys.{key} must be an object with an optional check function (got {value})',
    cause: "A value of a module's `routeRuleKeys` is not an object, or its `check` is not a function.",
    fix: "Write each row as `{}` or `{ check(value, path, problems) { … } }`.",
  },
  HAMUR_E1366: {
    title: "A service worker is built but no page registers it",
    message:
      "{worker} is built but never registered: app.scripts is false, so no page runs a script; set serviceWorker.register: false and register it yourself, or remove {worker}",
    cause:
      "The app has `app/sw.ts` or `serviceWorker.generate`, `serviceWorker.register` is not `false`, and `app.scripts` is `false`. Hamur registers the worker with a script on the page, and no page ships one.",
    fix: "Set `serviceWorker.register: false` and register the worker from your own script or markup, or remove `app/sw.ts` or `serviceWorker.generate`.",
  },
  HAMUR_E1367: {
    title: "addAppPlugin is given islands for a plugin that runs only on the server",
    message: 'hamur/kit: addAppPlugin islands is for a plugin that runs in the browser; {file} has mode: "server"',
    cause:
      '`islands` tells which island pages run a plugin in the browser, and the plugin is registered with `mode: "server"`, so it never runs there.',
    fix: 'Drop `islands`, or register the plugin with `mode: "client"` or `"all"`.',
  },
  HAMUR_E1368: {
    title: "An import names a file the build replaces without its full path",
    message:
      "{label} is {kind}, which the build replaces only where the import's last segment names its file, and {specifier} does not; import it by its path: {chain}",
    cause:
      "A file imports a server-only file the build swaps for a stub on the client, and the import's last segment is not the file's own name, so the build cannot tell which file it replaces.",
    fix: "Import the file by its path, with its own name as the last segment.",
  },
  HAMUR_E1369: {
    title: "Code outside Hamur imports an internal entry",
    message: "{label} is internal to Hamur and cannot be imported outside the hamur and @hamur/* packages: {chain}",
    cause: "An app file imports an entry that Hamur keeps for its own packages.",
    fix: "Import the public entry of `hamur` or of the module instead.",
  },
  HAMUR_E1370: {
    title: "An import is refused by an importProtection list",
    message: "{label} is refused by {rule} and cannot be imported from {target} code: {chain}",
    cause:
      "A module on the importProtection list of this side is imported by code that the build compiles for it. The message names the list and the chain of importers.",
    fix: "Import it only from the other side's code, or remove it from the list.",
  },
  HAMUR_E1371: {
    title: "Server code is imported from client code, or the reverse",
    message: "{label} is {only}-only ({reason}) and cannot be imported from {from}: {chain}{hint}",
    cause:
      "A file or module that only runs on one side (under `server/`, named `.server`, or listed by the import guard) is imported by code of the other side. The message names the chain of importers.",
    fix: 'Move the import to code of the right side, reach a server handler through "#server", or move shared code to a file both sides may import.',
  },
  HAMUR_E1372: {
    title: "Client code imports the private env module",
    message: "{module} is server-only; read a public variable from {public}",
    cause: "A file compiled for the browser imports the private env module, whatever `importProtection` lists.",
    fix: "Read the variable from the public env module, or move the code to the server.",
  },
  HAMUR_E1373: {
    title: "A client-only component exports more than its default",
    message: "{file} exports {names}; a client-only component exports only its default",
    cause:
      "A component file under `app/components/` marked client-only has a named export, which the server build cannot replace with a placeholder.",
    fix: "Export only the default component, and move the other exports to another file.",
  },
  HAMUR_E1374: {
    title: "The service worker module is imported outside the service worker",
    message: "{module} can be imported only by the service worker (app/sw.ts and app/sw/); {importer} imports it",
    cause: "A file other than `app/sw.ts` or a file under `app/sw/` imports the service worker module.",
    fix: "Import it from the service worker, or pass the value to the page another way.",
  },
  HAMUR_E1375: {
    title: "Client code imports a server template",
    message: "{path} is a server template; import it from server code only ({importer})",
    cause: "A file compiled for the browser imports a server template, whose output only the server renders.",
    fix: "Import the template from server code.",
  },
  HAMUR_E1376: {
    title: "#server is imported and the door file is missing",
    message: "#server needs {door}: create it and export the handlers the client may call",
    cause: "A file imports `#server` and the folder's door file does not exist.",
    fix: "Create the door file and export the handlers the client may call.",
  },
  HAMUR_E1377: {
    title: "A #server/ specifier names no door",
    message: "{path} is not a door; import it by a relative path",
    cause: "Server code imports a `#server/…` specifier that no door provides.",
    fix: "Import the file by a relative path.",
  },
  HAMUR_E1378: {
    title: "A middleware file client code imports holds server code",
    message:
      "a function middleware file that client code imports may hold only imports and `export const <name> = defineMiddleware({{ server, client }})`; move server code into server/utils",
    cause:
      "A function middleware file that client code imports has a statement other than imports and `defineMiddleware` exports, which would ship server code to the browser.",
    fix: "Move the server code into `server/utils` and import it from the middleware file.",
  },
  HAMUR_E1379: {
    title: "public and app both hold a favicon",
    message: "public/favicon.ico and app/favicon.ico both exist; keep one",
    cause: "Both `public/favicon.ico` and `app/favicon.ico` exist, so the build cannot tell which one the page links.",
    fix: "Keep one of the two files.",
  },
  HAMUR_E1380: {
    title: "public and app both define the web manifest",
    message: "public/manifest.webmanifest and app.manifest both define the manifest; keep one",
    cause:
      "The app has a `public/manifest.webmanifest` and also sets `app.manifest`, so two manifests would be served at one URL.",
    fix: "Remove the file or the `app.manifest` option.",
  },
  HAMUR_E1381: {
    title: "The app holds the version file Hamur writes",
    message: "public/_version.json is the version file Hamur writes; rename it",
    cause: "`public/_version.json` would be overwritten by the version file the build writes.",
    fix: "Rename or remove the file.",
  },
  HAMUR_E1382: {
    title: "serviceWorker.generate and app/sw.ts both define the service worker",
    message: "serviceWorker.generate and app/sw.ts both define the service worker; keep one",
    cause:
      "The app has an `app/sw.ts` and does not set `serviceWorker.generate: false`, so two workers would be written to `sw.js`.",
    fix: "Set `serviceWorker.generate: false` or remove `app/sw.ts`.",
  },
  HAMUR_E1383: {
    title: "public/sw.js and another service worker both define the service worker",
    message: "public/sw.js and {other} both define the service worker; keep one",
    cause:
      "`public/sw.js` exists next to an `app/sw.ts` or a generated worker, and the build writes its worker to the same URL.",
    fix: "Remove `public/sw.js`, or set `serviceWorker.generate: false` and remove `app/sw.ts`.",
  },
  HAMUR_E1384: {
    title: "The service worker imports a module it may not",
    message:
      'app/sw.ts may import only #hamur/service-worker, files in app/sw/ and shared/, and packages other than hamur and its adapters; {importer} imports "{specifier}"',
    cause:
      "A file of the service worker imports app code, `hamur` or an adapter, which would pull the page runtime into a worker.",
    fix: "Import only `#hamur/service-worker`, files in `app/sw/` and `shared/`, and packages other than `hamur` and its adapters.",
  },
  HAMUR_E1385: {
    title: "The service worker loads code with import()",
    message: 'a service worker cannot load code with import(); {file} imports "{specifier}" dynamically',
    cause: "A file of the service worker calls `import()`, which the service worker specification refuses.",
    fix: "Import the module statically.",
  },
  HAMUR_E1386: {
    title: "SOURCE_DATE_EPOCH is not a valid time",
    message: "SOURCE_DATE_EPOCH must be a whole number of seconds since 1970, at most {max} (got {value})",
    cause:
      "The environment variable `SOURCE_DATE_EPOCH` is not a whole number of seconds, or is beyond the largest time the build accepts.",
    fix: "Set it to a whole number of seconds since 1970, or unset it.",
  },
  HAMUR_E1387: {
    title: "feature() is called with something other than a string literal",
    message: "feature() takes one string literal, the name of a flag (got {got})",
    cause:
      "A call of `feature()` has no argument or one that is not a string literal, so the build cannot replace it with the flag.",
    fix: 'Call `feature("name")` with the name written out as a string literal.',
  },
  HAMUR_E1388: {
    title: "A CSS import starts with ~",
    message: 'remove the ~ from "{specifier}"',
    cause:
      "A stylesheet imports a specifier that starts with `~`, the prefix of other bundlers that Hamur does not take.",
    fix: "Remove the `~` so the specifier names the package.",
  },
  HAMUR_E1389: {
    title: "Two files define one transport",
    message: "{transport} is defined in {owner} and {shown}",
    cause: "Two files define a transport with the same key, so the build cannot tell which one the key names.",
    fix: "Rename the key in one of the files, or remove one definition.",
  },
  HAMUR_E1390: {
    title: "A storage driver cannot be found",
    message: "Cannot find storage driver {label} for mount {mount}",
    cause: "A mount of `storage` names a driver that is neither a built-in driver nor a package the app can resolve.",
    fix: "Install the package, or use the name of a built-in driver.",
  },
  HAMUR_E1391: {
    title: "A storage driver names both a built-in driver and a package",
    message: "Storage driver {label} names both the built-in driver and the package {label}",
    cause: "Two mounts use the same driver name, one as the built-in driver and one as a package of that name.",
    fix: "Give the mounts a driver that is one or the other.",
  },
  HAMUR_E1392: {
    title: "A chain check returned a result",
    message: "hamur: chain check {name} returned a result; a check never changes code",
    cause: "A transform registered as a check returned code or a result, but a check only reads.",
    fix: "Return nothing from the check, or register it as a transform.",
  },
  HAMUR_E1393: {
    title: "A transform returned no code",
    message: "transform {name} returned no code for {id}",
    cause: "A transform returned an object without a string `code`.",
    fix: "Return the new code as a string, or `undefined` to leave it as it is.",
  },
  HAMUR_E1394: {
    title: "A transform returned a loader Bun does not have",
    message: "transform {name} returned loader {loader}; use one of Bun's loaders ({loaders})",
    cause: "A transform returned a `loader` that is not one of Bun's loaders.",
    fix: "Return one of the loaders the message lists.",
  },
  HAMUR_E1395: {
    title: "A transform failed on a module",
    message: "transform {name} failed on {file}: {message}",
    cause: "A transform threw while it ran on a module of the app. The message ends with the error it threw.",
    fix: "Fix the error the message ends with.",
  },
  HAMUR_E1396: {
    title: "The version of a transform is not a function",
    message: "{label} transforms(): {name} version must be a function (got {got})",
    cause: "A transform of `transforms()` has a `version` that is not a function.",
    fix: "Make `version` a function that returns the version of the transform's inputs.",
  },
  HAMUR_E1397: {
    title: "A prerender entries function throws",
    message: "entries of {route} threw: {threw}",
    cause: "The `entries` export of a dynamic page threw while the build listed the pages to prerender.",
    fix: "Fix the error the message ends with.",
  },
  HAMUR_E1398: {
    title: "A prerender entries function does not return an array of params",
    message: "entries of {route} must return an array of params (got {got})",
    cause: "The `entries` export of a dynamic page returned something other than an array of param objects.",
    fix: 'Return an array of objects, one per page, such as `[{ id: "1" }]`.',
  },
  HAMUR_E1399: {
    title: "A prerender entry holds a key next to params",
    message: 'entries of {route} returned "{name}" next to params; an entry is {{ params, cacheKey }}',
    cause: "An entry that has a `params` key also has a key other than `cacheKey`.",
    fix: "Write the entry as `{ params, cacheKey }`, or as the params alone.",
  },
  HAMUR_E1400: {
    title: "A prerender entry has a cacheKey that is not a string",
    message: "entries of {route} returned cacheKey: {key}; a cacheKey is a string",
    cause: "An entry of `entries` has a `cacheKey` that is not a string.",
    fix: "Return a string as the cacheKey.",
  },
  HAMUR_E1401: {
    title: "A prerender entry lacks a param of the page",
    message: 'entries of {route} returned an entry without "{name}"',
    cause: "An entry of `entries` does not name a param the page's path has.",
    fix: "Add the param to the entry.",
  },
  HAMUR_E1402: {
    title: "A prerender entry names a param the page does not have",
    message: 'entries of {route} returned "{name}", which {path} does not have',
    cause: "An entry of `entries` holds a key that is not a param of the page's path.",
    fix: "Remove the key from the entry.",
    retired: true,
  },
  HAMUR_E1403: {
    title: "A prerender entry holds a param of the wrong type",
    message: 'entries of {route} returned "{name}": {value}; a param is a string{array}',
    cause: "A param of an entry is not a string (or an array of strings for a catch-all param).",
    fix: "Return the param as a string.",
  },
  HAMUR_E1404: {
    title: "A prerender entry holds a param its matcher refuses",
    message: 'entries of {route} returned "{name}": {value}, which the matcher "{matcher}" refuses',
    cause: "A param of an entry does not pass the matcher that the page's path names for it.",
    fix: "Return a value the matcher accepts, or change the matcher.",
  },
  HAMUR_E1405: {
    title: "A prerender entry holds a key that is neither a param nor a search key",
    message:
      'entries of {route} returned "{name}", which is neither a param of {path} nor a searchParam of its reads ({keys})',
    cause: "An entry lists a query key that no `searchParam()` of the page's reads or its layout's names.",
    fix: "Remove the key from the entry, or give a read `searchParam()` with that name.",
  },
  HAMUR_E1406: {
    title: "A prerender entry holds a query value of the wrong type",
    message: 'entries of {route} returned "{name}": {value}; a query value is a string or an array of strings',
    cause: "A query value of an entry is neither a string nor an array of strings.",
    fix: "Return a string or an array of strings.",
  },
  HAMUR_E1407: {
    title: "A prerender entry lists a query whose file the browser would not look for",
    message:
      'entries of {file} lists the query "{name}", but no read of the page or its layout takes searchParam("{name}"), so the browser would never look for that file',
    cause:
      "The browser finds the payload file of a query by the names in the `searchParam()` calls of the page's reads and its layout's, and no read takes one.",
    fix: "Give a read `searchParam()` with that name, or remove the key from the entry.",
  },
  HAMUR_E1408: {
    title: "A prerender path holds the segment _search",
    message: "Prerender path {path} holds the segment _search, which names the folder of a page's query files",
    cause:
      "A path to prerender has a `_search` segment, the name of the folder where a page's query payload files are written.",
    fix: "Rename the segment.",
  },
  HAMUR_E1409: {
    title: "A prerender query is too long for a file name",
    message:
      "entries of {route} returned a query of {length} characters for {path}; a payload file's name is at most {max}",
    cause: "The query of an entry is longer than a file name of the output may be.",
    fix: "Shorten the query.",
  },
  HAMUR_E1410: {
    title: "prerender.routes() throws",
    message: "prerender.routes() threw: {message}",
    cause: "The `prerender.routes` function threw while the build listed the paths to prerender.",
    fix: "Fix the error the message ends with.",
  },
  HAMUR_E1411: {
    title: "prerender.routes() does not return an array",
    message: 'prerender.routes() must return an array of paths starting with "/" (got {got})',
    cause: "The `prerender.routes` function returned something other than an array.",
    fix: "Return an array of paths that start with `/`.",
  },
  HAMUR_E1412: {
    title: "prerender.routes() returns a path that does not start with /",
    message: 'prerender.routes() returned {got}; each path starts with "/"',
    cause: "The array `prerender.routes` returned holds a value that is not a string starting with `/`.",
    fix: "Return only paths that start with `/`.",
  },
  HAMUR_E1413: {
    title: "A prerendered file would sit below a file",
    message: "cannot write {name} because {parent} is a file",
    cause: "Two prerendered paths clash: one is written as a file that the other needs as a folder.",
    fix: "Rename or remove one of the paths.",
  },
  HAMUR_E1414: {
    title: "A prerendered file would sit above other files",
    message: "cannot write {name} because {inner} is written below it",
    cause: "Two prerendered paths clash: one is written as a folder that the other needs as a file.",
    fix: "Rename or remove one of the paths.",
  },
  HAMUR_E1415: {
    title: "A prerendered page has no payload script",
    message: "the prerendered page has no {id} script",
    cause:
      "A page the build rendered holds no script with the payload of the app, so the browser could not hydrate it.",
    fix: "Do not drop the payload script from the document in a hook.",
  },
  HAMUR_E1416: {
    title: "prerender.cacheKey returns something other than a string",
    message: "prerender.cacheKey must return a string or undefined (got {got})",
    cause: "The `prerender.cacheKey` function returned a value that is neither a string nor `undefined`.",
    fix: "Return a string, or `undefined` for no key.",
  },
  HAMUR_E1417: {
    title: "defineMiddleware is used without being called in client code",
    message: "defineMiddleware in client code is used without being called; move server code into server/utils",
    cause:
      "A file the client build reads references `defineMiddleware` without calling it, so the build cannot drop the server half.",
    fix: "Call `defineMiddleware({ server, client })`.",
  },
  HAMUR_E1418: {
    title: "A module re-exports a helper of hamur/app",
    message:
      '{file} exports {names} of "hamur/app" again, so the build cannot rewrite the calls in the modules that import it; import {pronoun} from "hamur/app" where {verb} called',
    cause:
      "A module re-exports a helper of `hamur/app` that the build rewrites at its call sites, which it can only do where the helper is imported from `hamur/app`.",
    fix: "Import the helper from `hamur/app` in each module that calls it.",
  },
  HAMUR_E1419: {
    title: "defineMiddleware in client code holds server code",
    message: "defineMiddleware in client code: {part}; move server code into server/utils",
    cause: "A call of `defineMiddleware` in code the client build reads has a `server` part the build cannot drop.",
    fix: "Move the server code into `server/utils` and call it from the `server` part.",
  },
  HAMUR_E1420: {
    title: "A package module that defines function middleware holds other code",
    message:
      "a package module that client code imports and that defines function middleware may hold only imports and `export const <name> = defineMiddleware({{ server, client }})`; move server code into server/utils",
    cause:
      "A module of a package that client code imports defines function middleware and also holds other statements, which the client build would carry along.",
    fix: "Move the server code into `server/utils`, and keep only imports and `defineMiddleware` exports in the module.",
  },
  HAMUR_E1421: {
    title: "An import has a query and a type attribute",
    message: "use either ?{name} or with {{ type }}, not both",
    cause: "An import names a query such as `?raw` and also an import attribute `with { type }`.",
    fix: "Use one of the two.",
  },
  HAMUR_E1422: {
    title: "The adapter has no svgComponent",
    message: "{adapter} has no svgComponent; import {specifier} for its URL",
    cause: "An SVG is imported with `?component`, and the app's adapter cannot turn an SVG file into a component.",
    fix: "Import the file without `?component` for its URL.",
  },
  HAMUR_E1423: {
    title: "An import has a query Hamur does not know",
    message: "{path}: unknown query ?{query} ({list})",
    cause: "An import ends in a `?query` that no Hamur loader takes.",
    fix: "Use one of the queries the message lists, or remove it.",
  },
  HAMUR_E1424: {
    title: "A file is imported with two types in hamur dev",
    message:
      '{shown} is imported with type "{first}" and type "{second}"; hamur build takes both, hamur dev takes one type per file',
    cause:
      "Browser code imports one file with two `type` attributes. `hamur build` loads the file once per type; Bun's dev server loads it once, so one of the imports would get the other's value.",
    fix: "Import it with one type everywhere, or read the text with `?raw`.",
  },
  HAMUR_E1425: {
    title: "Bun.Image could not decode a file",
    message: "Bun.Image could not decode the file{code}",
    cause: "An image file could not be read to make its placeholder.",
    fix: "Check that the file is a valid image.",
  },
  HAMUR_E1426: {
    title: "A stylesheet needs the css module",
    message:
      "{language} needs the @hamur/css module: install @hamur/css and {library} and add css() to use in hamur.config.ts",
    cause: "A `.scss`, `.sass`, `.less` or `.styl` file is imported and the app does not use `@hamur/css`.",
    fix: "Install `@hamur/css` and the preprocessor and add `css()` to `use`.",
  },
  HAMUR_E1427: {
    title: "A file has no loader",
    message: "{path} has no loader; add {extension} to build.assetsInclude for its URL, or import it with ?raw or ?url",
    cause: "A file with an extension that no loader takes is imported without a query.",
    fix: "Add the extension to `build.assetsInclude`, or import it with `?raw` or `?url`.",
  },
  HAMUR_E1428: {
    title: "The client bundle imports a sqlite database",
    message:
      '{specifier} cannot be imported with {{ type: "sqlite" }} in code the client bundle reaches; the "sqlite" loader needs target "bun", so open the database in server code',
    cause: 'Code the client bundle reaches imports a file with `type: "sqlite"`, which only the Bun target loads.',
    fix: "Open the database in server code.",
  },
  HAMUR_E1429: {
    title: "composes is used outside a single-class rule",
    message: "composes is allowed only in a rule whose selector is one class, such as .a {{ composes: b }}",
    cause: "A CSS module uses `composes` in a rule whose selector is not a single class.",
    fix: "Move `composes` to a rule with one class selector.",
  },
  HAMUR_E1430: {
    title: "composes from names a package or absolute path",
    message: 'composes {local} from {from} needs a relative path such as "./other.module.css"',
    cause: "A `composes … from` of a CSS module names a path that does not start with `./` or `../`.",
    fix: "Write a relative path.",
  },
  HAMUR_E1431: {
    title: "MDX is imported and the compiler is missing",
    message: "{shown} is MDX; it needs {peer} in the app. Install it with: bun add -d {peer}@{range}",
    cause: "An `.mdx` file is imported and the app has no MDX compiler installed.",
    fix: "Install the package the message names.",
  },
  HAMUR_E1432: {
    title: "A highlight language is not a tokenizer language",
    message: "markdown.highlight.{key}[{index}] {entry} is not a tokenizer language (have: {have})",
    cause: "An entry of `markdown.highlight.langs` or `excludeLangs` names a language no tokenizer provides.",
    fix: "Use a language the message lists, or add a tokenizer.",
  },
  HAMUR_E1433: {
    title: "A Markdown page names an image that does not exist",
    message: "image {src} not found",
    cause: "A Markdown page references an image whose file does not exist.",
    fix: "Fix the path or add the file.",
  },
  HAMUR_E1434: {
    title: "The reroute file exports load",
    message: "{shown} exports load; it exports input and output only",
    cause: "The reroute file exports `load`, which it may not.",
    fix: "Export `input` and `output` only.",
  },
  HAMUR_E1435: {
    title: "The reroute file exports neither input nor output",
    message: "{shown} exports neither input nor output",
    cause: "The reroute file exports nothing the build can use.",
    fix: "Export `input`, `output` or both.",
  },
  HAMUR_E1436: {
    title: "The link checker found broken links",
    message: "link checker found {count} error{plural} (prerender.failOnError)",
    cause:
      "`prerender.failOnError` is set and the link checker found links in prerendered pages that lead nowhere. The warning above the error lists them.",
    fix: "Fix the links the warning lists, or set `prerender.failOnError` to false.",
  },
  HAMUR_E1437: {
    title: "An insights file is not JSON",
    message: "--insights {file} is not JSON",
    cause: "The file given with `--insights` could not be parsed as JSON.",
    fix: "Pass a file of client chunk reports as JSON.",
  },
  HAMUR_E1438: {
    title: "An insights file holds no list of reports",
    message: '--insights {file} must hold an array of client reports or {{ "reports": [...] }}',
    cause: "The JSON of the `--insights` file is neither an array nor an object with a `reports` array.",
    fix: 'Write the file as an array of reports, or as `{ "reports": [...] }`.',
  },
  HAMUR_E1439: {
    title: "build.clientBundle cannot bundle a worker URL",
    message:
      "build.clientBundle {mode} cannot bundle the worker {shown}: a worker URL loads a script file of its own; import it with ?worker&inline",
    cause: "The app builds one client bundle and a `new Worker(new URL(…))` loads a script of its own.",
    fix: "Import the worker with `?worker&inline`, or set `build.clientBundle` to `chunks`.",
  },
  HAMUR_E1440: {
    title: "build.clientBundle cannot build islands",
    message: "build.clientBundle {mode} cannot build islands: each island is a chunk its page loads by itself",
    cause:
      "The app has islands and builds the client as one bundle, but each island is a chunk that its page loads by itself.",
    fix: "Set `build.clientBundle` to `chunks`.",
  },
  HAMUR_E1441: {
    title: "The client entry imports CSS",
    message: "The client entry imports {dependency} through {importer}; import CSS from a plugin, layout or page.",
    cause: "A module the client entry imports pulls in a stylesheet, which the build cannot attach to a page.",
    fix: "Import the CSS from a plugin, a layout or a page.",
  },
  HAMUR_E1442: {
    title: "A build:client:config hook sets modulePreload",
    message: "build:client:config set modulePreload; Hamur preloads client chunks itself.",
    cause: "A `build:client:config` hook returned a config with `modulePreload` set, which would preload chunks twice.",
    fix: "Remove `modulePreload` from the config the hook returns.",
  },
  HAMUR_E1443: {
    title: "A virtual module id lacks the prefix",
    message: 'Virtual module ids start with "{prefix}": got "{id}"',
    cause: "A module registered a virtual module whose id does not start with the prefix of virtual ids.",
    fix: "Start the id with the prefix the message names.",
  },
  HAMUR_E1444: {
    title: "A virtual module id has an empty or dot segment",
    message: 'A virtual module id has no empty, "." or ".." segment: got "{id}"',
    cause: "A virtual module id holds an empty, `.` or `..` segment between its slashes.",
    fix: "Write the id without those segments.",
  },
  HAMUR_E1445: {
    title: "hamur package finds no valid package.json",
    message: "{file} is missing or is not valid JSON",
    cause: "The folder `hamur package` builds has no `package.json`, or it does not parse.",
    fix: "Run the command in a package folder, and fix the JSON.",
  },
  HAMUR_E1446: {
    title: "The typescript package has no tsc binary",
    message: "typescript in {path} has no tsc binary",
    cause: "The `typescript` package `hamur package` found has no `bin.tsc` entry in its manifest.",
    fix: "Reinstall `typescript`.",
  },
  HAMUR_E1447: {
    title: "hamur package finds no src/lib folder",
    message: "src/lib does not exist; hamur package builds src/lib/**",
    cause: "`hamur package` builds the files under `src/lib`, and the folder does not exist.",
    fix: "Create `src/lib` and put the package's source there.",
  },
  HAMUR_E1448: {
    title: "hamur package finds no files in src/lib",
    message: "src/lib has no files; hamur package builds src/lib/**",
    cause: "`src/lib` exists and holds no source files.",
    fix: "Add the package's source files to `src/lib`.",
  },
  HAMUR_E1449: {
    title: "A library the package ships is not a peer dependency",
    message: 'package.json needs "{library}" in peerDependencies; dist/ holds .{library} files',
    cause:
      "`src/lib` holds `.vue` or `.svelte` files and `package.json` does not list the library as a peer dependency.",
    fix: "Add the library to `peerDependencies`.",
  },
  HAMUR_E1450: {
    title: "A WebAssembly module imports something that does not resolve",
    message: "{file} imports {specifier}, which does not resolve from {dir}/",
    cause: "A `.wasm` file imports a module name that no file or package in the app answers to.",
    fix: "Install the package, or add the file the import names.",
  },
  HAMUR_E1451: {
    title: "A WebAssembly file is imported as a default",
    message: "{path} has no default export; import its exports by name, or use ?init or ?module",
    cause: "A file imports a `.wasm` file with a default import, which the module has none of.",
    fix: "Import the exports by name, or use `?init` or `?module`.",
  },
  HAMUR_E1452: {
    title: "A worker is created as a classic worker",
    message:
      "a classic worker is not supported; Hamur builds module workers, which every browser of the import-map baseline runs",
    cause: 'A `new Worker(…, { type: "classic" })` asks for a classic worker, which the build does not make.',
    fix: 'Remove `type: "classic"`; the worker is built as a module worker.',
  },
  HAMUR_E1453: {
    title: "A worker imports CSS",
    message: "{file} imports {sheet}; {kind} has no document to style",
    cause: "A worker or service worker imports a stylesheet, and no document in a worker could use it.",
    fix: "Remove the CSS import from the worker.",
  },
  HAMUR_E1454: {
    title: "Workers create each other in a cycle",
    message: "Worker cycle: {cycle}",
    cause: "A worker file creates a worker that creates the first one again.",
    fix: "Break the cycle so a worker does not create its creator.",
  },
  HAMUR_E1455: {
    title: "A file is not a PNG",
    message: "not a PNG file (no IHDR chunk)",
    cause: "A file with a `.png` name holds no PNG header chunk.",
    fix: "Replace it with a valid PNG.",
  },
  HAMUR_E1456: {
    title: "A file is not a JPEG",
    message: "not a JPEG file (no SOF marker)",
    cause: "A file with a `.jpg` or `.jpeg` name holds no JPEG frame marker.",
    fix: "Replace it with a valid JPEG.",
  },
  HAMUR_E1457: {
    title: "A file is not an ICO",
    message: "not an ICO file (no image directory)",
    cause: "A file with an `.ico` name holds no icon directory.",
    fix: "Replace it with a valid ICO.",
  },
  HAMUR_E1458: {
    title: "A file is not an SVG",
    message: "not an SVG file (no <svg> element)",
    cause: "A file with an `.svg` name holds no `<svg>` element.",
    fix: "Replace it with a valid SVG.",
  },
  HAMUR_E1459: {
    title: "A file is not a GIF",
    message: "not a GIF file (no header)",
    cause: "A file with a `.gif` name holds no GIF header.",
    fix: "Replace it with a valid GIF.",
  },
  HAMUR_E1460: {
    title: "A file is not a WebP",
    message: "not a WebP file (no VP8, VP8L or VP8X chunk)",
    cause: "A file with a `.webp` name holds no WebP image chunk.",
    fix: "Replace it with a valid WebP.",
  },
  HAMUR_E1461: {
    title: "A file is not an AVIF",
    message: "not an AVIF file (no ispe box)",
    cause: "A file with an `.avif` name holds no image spatial extents box.",
    fix: "Replace it with a valid AVIF.",
  },
  HAMUR_E1462: {
    title: "An SVG has no size",
    message: "SVG has no size in pixels and no viewBox",
    cause: "The SVG has neither a `width` and `height` in pixels nor a `viewBox`, so its size cannot be read.",
    fix: "Add a `viewBox` or a width and height to the SVG.",
  },
  HAMUR_E1463: {
    title: "No size reader exists for an image type",
    message: "no size reader for .{extension}",
    cause: "The build needs the size of an image whose file type it cannot read.",
    fix: "Use a PNG, JPEG, GIF, WebP, AVIF, ICO or SVG file.",
  },
  HAMUR_E1464: {
    title: "--openapi is not name=source@baseURL",
    message: "--openapi must be <name>=<source>@<baseURL> (got {text})",
    cause: "The value of `--openapi` does not have the form `name=source@baseURL`.",
    fix: "Write the value as `name=source@baseURL`.",
  },
  HAMUR_E1465: {
    title: "A typescript.openapi name is not a lower-case name",
    message: 'typescript.openapi name {name} must be lower-case letters, digits and "-"',
    cause: "The name of an OpenAPI document holds characters other than lower-case letters, digits and `-`.",
    fix: "Rename it.",
  },
  HAMUR_E1466: {
    title: "An OpenAPI document is not valid JSON or YAML",
    message: "typescript.openapi.{name}: {shown} is not valid {format}: {message}",
    cause:
      "The document of `typescript.openapi` does not parse, or its YAML aliases make a cycle or stand for too much text.",
    fix: "Fix what the message ends with.",
  },
  HAMUR_E1467: {
    title: "An OpenAPI document cannot be fetched",
    message: "typescript.openapi.{name}: GET {source} failed: {message}",
    cause: "The request for a document of `typescript.openapi` failed before an answer.",
    fix: "Check the URL and the network.",
  },
  HAMUR_E1468: {
    title: "An OpenAPI document answers with an error",
    message: "typescript.openapi.{name}: GET {source} answered {status}",
    cause: "The server of a document of `typescript.openapi` answered with a status other than 2xx.",
    fix: "Check the URL.",
  },
  HAMUR_E1469: {
    title: "An OpenAPI file does not exist",
    message: "typescript.openapi.{name}: {source} not found",
    cause: "The file a document of `typescript.openapi` names does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E1470: {
    title: "An OpenAPI document has an unsupported version",
    message: "typescript.openapi.{name}: openapi {version} is not supported; use an OpenAPI 3.0, 3.1 or 3.2 document",
    cause: "The document's `openapi` field is missing or names a version Hamur does not read.",
    fix: "Use an OpenAPI 3.0, 3.1 or 3.2 document.",
  },
  HAMUR_E1471: {
    title: "An OpenAPI document has a remote $ref",
    message: "typescript.openapi.{name}: remote $ref {ref} at {pointer} is not supported; bundle the document first",
    cause: "The document holds a `$ref` to another file or URL.",
    fix: "Bundle the document into one file first.",
  },
  HAMUR_E1472: {
    title: "An OpenAPI document is not an object",
    message: "typescript.openapi.{name}: the document is not an object",
    cause: "The document parsed as something other than an object.",
    fix: "Write the document as an OpenAPI object.",
  },
  HAMUR_E1473: {
    title: "The listing of a function's inputs fails during the prerender",
    message: "inputs() answered {status}",
    cause:
      "The prerender asked a function for the inputs it should prerender, and the answer was not the list: the `inputs` of the function failed, or answered with another kind of value.",
    fix: "Fix the function's `inputs` so it returns the list of inputs.",
  },
  HAMUR_E1474: {
    title: 'build.clientBundle "inline" leaves files no document inlines',
    message: 'build.clientBundle "inline" left files under {dir} that no document inlines: {files}',
    cause:
      'With `build.clientBundle: "inline"` the build found files in the assets folder that no page document inlines, such as an asset a module added, so they would not be served.',
    fix: 'Remove what adds the files, or use `build.clientBundle: "chunks"`.',
  },
  HAMUR_E1475: {
    title: "An SVG file has an unterminated construct",
    message: "{shown}: unterminated {what} on line {line}",
    cause:
      "An SVG file read as an icon or a `?component` import has a comment, a CDATA section, a tag or an attribute that is not closed.",
    fix: "Close the construct on the line the message names.",
  },
  HAMUR_E1476: {
    title: "An SVG file is nested too deep",
    message: "{shown}: nested too deep on line {line}",
    cause: "An SVG file has more nested elements than the reader accepts.",
    fix: "Flatten the elements of the file.",
  },
  HAMUR_E1477: {
    title: "An island page or a server-only page loads a stylesheet the client build cannot import",
    message:
      "{file} renders on the server only and loads the stylesheet {style} from a plugin, which the client build cannot import; import it in a layout, or by a name that does not depend on the importing file, such as virtual:theme.css",
    cause:
      "The client build holds a module of the page's stylesheets in place of the page, and imports each one by its file or by the specifier a plugin answers. This one has no file and a relative specifier, which names nothing from another module.",
    fix: "Import the stylesheet in a layout, or let the plugin answer a specifier without `./`, such as `virtual:theme.css`.",
  },
  HAMUR_W1478: {
    title: "A plugin answers an import of an island page or a server-only page with an empty module",
    message:
      "{file} imports {specifier}, which a plugin answers with an empty module on the server; if it is a stylesheet in the browser, the pages that render on the server only do not link it: give it a name ending in .css",
    cause:
      "The stylesheets of a page that renders on the server only are read from the server's module graph, where this import holds nothing and its name does not say that it is a stylesheet.",
    fix: "When the import is a stylesheet, let the plugin answer a name that ends in `.css`, such as `virtual:theme.css`. Otherwise nothing is lost.",
  },
  HAMUR_E1479: {
    title: "A ?script import names no JavaScript or TypeScript module",
    message: "{specifier}: ?script takes .js, .mjs, .ts or .mts files",
    cause: 'The file of an `import script from "./x.ts?script"` is a component, a stylesheet or another asset.',
    fix: "Move the browser code to a `.ts` or `.js` file, or use the query of that file type: `?url`, `?inline` or `?raw`.",
  },
  HAMUR_E1480: {
    title: "A page script imports a module it cannot hold",
    message: "{importer} imports {specifier}, which a page script cannot hold: {reason} (page script {script})",
    cause:
      "The file of a `?script` import is one browser module without Hamur's client. It, or a file it imports, imports Hamur, server code, a Node or Bun module, a component, a stylesheet or an asset.",
    fix: "Write plain browser code, read a value of the server from a `data-*` attribute, or use an island.",
  },
  HAMUR_E1481: {
    title: "app.hydrate needs an adapter that renders islands",
    message: 'app.hydrate: "islands" needs islands, which the {adapter} adapter does not render yet',
    cause: '`app.hydrate` is `"islands"` and the adapter does not render islands.',
    fix: "Remove `app.hydrate`, or use an adapter that renders islands.",
  },
  HAMUR_E1482: {
    title: "A page that inherits island hydration has ssr off",
    message: '{file} is an island page by {from} and needs ssr, but {reason}; set meta.hydrate: "full" on it',
    cause:
      "The page sets no `meta.hydrate`, so it takes the mode of the page above it or of `app.hydrate`, and its `ssr` is off. Islands need the server render.",
    fix: 'Set `meta.hydrate: "full"` on the page, or turn its `ssr` on.',
  },
  HAMUR_E1483: {
    title: "A slot page sets meta.hydrate",
    message:
      "meta.hydrate in {file}: a page in a slot or an intercepting folder takes the hydration mode of the page it renders in",
    cause:
      "A page in an `@slot` or an intercepting folder sets `meta.hydrate`, but one document has one hydration mode.",
    fix: "Remove `meta.hydrate`, or set it on the page that the slot renders in.",
  },
  HAMUR_W1484: {
    title: "An island page exports tools",
    message:
      '{file} exports tools, but it is an island page, which registers no page tools; set meta.hydrate: "full" on it or remove them',
    cause:
      "A page registers its tools when the app starts in the browser, and the app does not start on an island page.",
    fix: 'Set `meta.hydrate: "full"` on the page, or remove its `tools` export.',
  },
  HAMUR_E1485: {
    title: "installModule is given a module, not a use of one",
    message: "installModule({name}): {name} is a module, not a use of one; call it: installModule({name}())",
    cause:
      "`installModule` takes what calling a module gives, the module and its options; it was given the module itself.",
    fix: "Call the module, with its options if it takes any: `installModule(sitemap({ hostname }))`.",
  },
  HAMUR_E1486: {
    title: "Two optional params stand before other segments",
    message: "Only one optional param may stand before other segments: {file}",
    cause:
      "Two optional params (`[[name]]`) of one path stand before other segments, so one URL could fill either of them.",
    fix: "Make one of them a required param, or write a page for each form of the URL.",
  },
  HAMUR_E1487: {
    title: "meta.parents names no parent of the page",
    message: "meta.parents: {value} in {shown} names none of its parents: {parents}",
    cause:
      "`meta.parents` is the name of the last parent page or pathless layout the page keeps, and no parent of the page has that name.",
    fix: "Write one of the names the message lists, or `false` to keep no parent.",
  },
  HAMUR_E1488: {
    title: "A second tenant source is added",
    message: "site.tenants: a tenant source is already added by {by}; an app has one",
    cause:
      "Two modules, or the config and a module, call `addTenantSource`. An app answers the hosts `site.tenants` does not list from one source.",
    fix: "Add the tenant source from one module.",
  },
  HAMUR_E1489: {
    title: "addAppEvents names a file that does not exist",
    message: "addAppEvents() names a file that does not exist",
    cause: "A module calls `addAppEvents` with a file that does not exist when `createContext` reads the app events.",
    fix: "Fix the path, for example one made with `createResolver(import.meta.url).resolve(...)`.",
  },
  HAMUR_E1490: {
    title: "A module's app event is declared again",
    message:
      "app event {name} is declared by the module {module} ({file}) already; the events of a module are declared once",
    cause:
      "A name a module declares with `addAppEvents` is a key of another `defineAppEvents`: the app's or a layer's `server/events.ts`, or another module's file. A module's event is its contract, so no other file declares it.",
    fix: "Listen to the module's event under its name and remove it from the other file, or give your own event another name.",
  },
  HAMUR_E1491: {
    title: "A policy file holds what belongs to another owner",
    cause:
      "A module that adds policies owns the entity types and actions of its namespace, and the app owns every other. The app's `entities.ts` gives a source for a type of a module, or a module's gives one for a type outside its namespace or has `links`, or a policy file of a module is not named after its namespace.",
    fix: "In the app, remove the source: a policy reads what the module's schema declares. In a module, keep `sources` to the types of its namespace, leave `links` out, and name its policy files after the namespace in lower case.",
  },
  HAMUR_W1492: {
    title: "A directory of addWatchDir does not exist",
    message: "addWatchDir: {dir} is not a directory; its files are seen once it is there",
    cause:
      "A module watches a directory outside the app with `addWatchDir`, as `@hamur/content` does for the `cwd` of a source, and there was no directory at that path when `hamur dev` or `hamur build --watch` started.",
    fix: "Create the directory, which needs no restart, or fix the path.",
  },
  HAMUR_W1493: {
    title: "A folder cannot be watched",
    message: "{dir} cannot be watched ({code}), so its changes are not seen",
    cause:
      "`hamur dev` or `hamur build --watch` met a folder below the app, a layer or a directory of `addWatchDir` that it may not read (`EACCES`, `EPERM`), or the system refused one more watch (`ENOSPC` on Linux, where `fs.inotify.max_user_watches` is the limit). The folder is left out and the rest is watched.",
    fix: "Make the folder readable, or leave it out: `ignore` or `.hamurignore` for one in the app, the `files` globs of `addWatchDir` or the `include` of a content source for one outside. For `ENOSPC`, raise the limit or set `devServer.watch.poll`.",
  },
  HAMUR_W1494: {
    title: "A shell goes out without a meta key that is not a literal",
    message:
      "{file}: {what}, so the shell of this page (ssr: false) goes out without {it}{browser}; write {it} as {literal}{place}",
    cause:
      "The server answers a page it does not render (`ssr: false`) without loading the page file, so it knows only the `head`, `layout`, `document` and `scripts` of `meta` that the build read as literals. A variable, a call or a spread is none.",
    fix: "Write the value as a literal in `export const meta = { … }`. A head that every page shares can go in `app.head`.",
  },
  HAMUR_W1495: {
    title: "meta.ssr does not turn server rendering on",
    message: "{file}: meta.ssr is {value}, but ssr is false in {from}, so {pages} in the browser; {fix} on the server",
    cause:
      'The strictest of the config or the route rule and `meta.ssr` decides, so `meta.ssr: true` or `"data-only"` changes nothing where `ssr` is `false` already.',
    fix: "Set `meta.rules: { ssr: true }` on the page, or `ssr: true` in the route rule the message names, or list the path in `prerender.routes`; or remove `meta.ssr`.",
  },
  HAMUR_E1496: {
    title: "The markdown:highlight hook returned a pre without one code child",
    message: 'markdown:highlight returned a pre without one code child; return ["pre", props, ["code", props, …]]',
    cause:
      "A `markdown:highlight` hook returned a `pre` element, a `root` that holds one, or an HTML string that is one `<pre>`, and that `pre` holds anything but a single `code` element. A `pre` the hook returns replaces the block's own, so it must hold the block's code.",
    fix: 'Return `["pre", props, ["code", props, …]]`, or an HTML `<pre><code>…</code></pre>`.',
  },
  HAMUR_W1497: {
    title: "A serviceWorker.exclude glob leaves nothing out",
    message: "serviceWorker.exclude[{index}] {glob} {reason}",
    cause:
      "No source file the client build read and no public file matches the glob, or every file of the build made from a match is also needed by code or a prerendered page that stays. Globs are relative to the root, so a path below `app/` starts with `app/`.",
    fix: "Write the path of the source files from the root, for example `app/locales/**`; load the module only with `import()`, match the code that uses the asset too, or move a large asset to `public/` and match it there; or remove the glob.",
  },
  HAMUR_E1498: {
    title: "The build cannot read a page's reads",
    message: "{file}: the build cannot read reads: {found}; {fix}",
    cause:
      "The build reads `export const reads = { … }` of a page or layout from its text, without running it. A constant, a spread, a function written in place, a member of a namespace, a function the file neither imports nor declares, an option `lazy` that is no literal and a re-export (`export { reads } from` or `export * from`) are nothing it can read, and a Markdown or MDX page has no reads.",
    fix: 'Write the object in the page file, each entry a call of `read` with a function imported or declared by name: `export const reads = { post: read(getPost, { id: param("id") }) }`.',
  },
  HAMUR_E1499: {
    title: "The input of a read is not a literal",
    message:
      '{file}: the input of reads.{name} holds {value}{at}; the build reads literals, param("…") and searchParam("…"). Write the value here, or set it in {fn}',
    cause:
      "The input of a `read` holds a variable, a call, an expression, or a key the build cannot write into the route table (`~p`, `~s`, `__proto__`). The build reads the page as text, so it cannot know the value.",
    fix: "Write the value itself in the input, or leave it out and set it in the function that is read.",
  },
  HAMUR_E1500: {
    title: "A read takes a param the page's path does not have",
    message: '{file}: reads.{name} takes param("{param}"), but {path} has {params}',
    cause:
      'The input of a read names a param that is not in the path of the page, or spells it in another way than the file name: `param("id")` for `[id]`, `param("id?")` for `[[id]]`, `param("...slug")` for `[...slug]` and `param("...slug?")` for `[[...slug]]`. A module may give the reads of a page a param its path does not name, as `@hamur/i18n` gives `locale` where the URL holds the locale.',
    fix: "Write the param as the file name does, or rename the file.",
  },
  HAMUR_E1501: {
    title: "A read of a layout takes a param a page does not have",
    message:
      '{file}: reads.{name} takes param("{param}"), but {path}, which uses this layout, {found}; give {path} another layout',
    cause:
      'Every page that uses a layout runs the reads of the layout, so each of their paths needs the params they take, spelled the same: `[[id]]` is `param("id?")`, not `param("id")`.',
    fix: "Set another `meta.layout` on the page the message names, or move the read to the pages that have the param.",
  },
  HAMUR_E1502: {
    title: "A read calls a handler that is not a GET",
    message:
      '{file}: reads.{name} calls {fn}, {method} handler; a read runs on a hover, so it needs method: "GET" in {handler}',
    cause:
      "A page's reads run when a link is hovered, again when their data is stale and on every visit, so they may only call a handler that changes nothing.",
    fix: 'Give the handler `method: "GET"` when it only reads. Call one that writes from an event handler or an action.',
  },
  HAMUR_E1503: {
    title: "A read calls a live handler",
    message: "{file}: reads.{name} calls {fn}, a live handler; read it in the component: useAsyncData({fn})",
    cause: "A live handler keeps sending values, and a page's read waits for one.",
    fix: "Remove the read and call `useAsyncData` with the handler in the component that shows it.",
  },
  HAMUR_E1504: {
    title: "A read calls a handler on a site without a server",
    message:
      "{file}: reads.{name} calls {fn}, but the {preset} preset has no server and {path} is not prerendered; list it in entries, or read a function of app/ that calls your API",
    cause:
      "A static site has only the files of the build. The data of a page that was not prerendered would have to come from the handler, which no server answers.",
    fix: "Return the page's params from `entries`, link to the page from one that is prerendered, set `prerender: true` on the handler, or read a function of `app/` that calls an API of its own.",
  },
  HAMUR_E1505: {
    title: "readsWait of a route middleware is not a literal",
    message: "readsWait in {file} must be the literal true or false",
    cause:
      "The build decides from the text of the file whether the reads of a page wait for its route middleware. The second argument of `defineRouteMiddleware` is no object literal, holds a spread or a computed key, or its `readsWait` is another value than `true` or `false`.",
    fix: "Write `defineRouteMiddleware(fn, { readsWait: false })`, or leave the options out.",
  },
  HAMUR_E1506: {
    title: "The build cannot use the entries of a page",
    message: "{file}: entries {found}. {fix}",
    cause:
      "The `entries` of a page are a literal array, or the name of one handler imported from `#server`: `app/` holds no server code, and the build reads the page without running it. The handler has no address, so it can have no `route`, no `reads` can name it, no MCP endpoint, JSON-RPC route or GraphQL resolver can hand it on, and it is not a live handler. The list stays out of the browser, so no other code of the page can read `entries`, and the build takes the statement out of the page. A page of a slot and a group layout list no paths.",
    fix: "Write the list as a literal, or make it a handler of its own in `server/`, export that from the door and write `export const entries = listPostParams`.",
  },
  HAMUR_E1507: {
    title: "A page or a layout has a load file",
    message: "load files are gone; the {owner} names its data in export const reads. {next}",
    cause:
      "A `.load` file sits beside a page or a layout. A page and a layout name their data in `export const reads`, and the build reads no load file.",
    fix: "Run `hamur upgrade --fix`, which writes the reads, or write them by hand and delete the file. A `.load.tsx` or `.load.jsx` file, which the command does not read, is always written by hand.",
  },
  HAMUR_W1508: {
    title: "A stylesheet holds a Tailwind directive nothing compiled",
    message:
      '{file} keeps @{directive} in the built CSS{more}, which only Tailwind CSS compiles: add tailwind() of "@hamur/tailwind" to use in hamur.config.ts',
    cause:
      "A stylesheet of the client build imports `tailwindcss` or uses `@tailwind`, `@apply` or `@theme`, and no module or plugin compiled it. A browser skips such a rule, so the page has none of its styles.",
    fix: "Install `@hamur/tailwind` with its peers and write `use: [tailwind()]`. The module compiles `.css` files: with it in `use`, move a rule of a style block into one.",
  },
  HAMUR_W1509: {
    title: "A file of public/ hides a page",
    message: "{file} answers {path} before the page {page}: delete the file, or the page",
    cause:
      "A file of `public/` answers before the pages, and `index.html` or `<path>.html` stands for the path of a page.",
    fix: "Delete the file when it is left from an earlier build tool. Its tags belong in the page's `head` or in `app.head`.",
  },
  HAMUR_E1510: {
    title: "Two package sources share an output",
    message: "{first} and {second} both produce {output}",
    cause:
      "Two files in `src/lib` or `src/runtime` map to one output file, or two library entries have the same export key.",
    fix: "Rename one of the files so the output paths and export keys are distinct.",
  },
} as const satisfies Record<string, DiagnosticRow>
