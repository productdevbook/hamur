import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E5301: {
    title: "content.config.ts is missing",
    messages: ["@hamur/content needs content.config.ts in <rootDir>"],
    cause: "`@hamur/content` is in `modules` and the app has no `content.config.ts`.",
    fix: "Create `content.config.ts` in the root of the app.",
  },
  HAMUR_E5302: {
    title: "content.config.ts has no default export of defineContentConfig",
    messages: ["content.config.ts must default-export defineContentConfig({ collections: { … } })"],
    cause: "`content.config.ts` has no default export made by `defineContentConfig`.",
    fix: "Write `export default defineContentConfig({ collections: { … } })`.",
  },
  HAMUR_E5303: {
    title: "A collection name is not a valid name",
    messages: ['content.config.ts: collection name "<name>" must match [a-z][A-Za-z0-9]*'],
    cause: "A collection name does not start with a lowercase letter or has a character other than letters and digits.",
    fix: "Rename it to match `[a-z][A-Za-z0-9]*`.",
  },
  HAMUR_E5304: {
    title: "A collection sets both source and loader",
    messages: ['content.config.ts: collection "<name>" sets source and loader; set one'],
    cause:
      "`source` reads files through the built-in loaders and `loader` replaces them, so a collection takes one way of reading its entries.",
    fix: "Set one.",
  },
  HAMUR_E5305: {
    title: "A collection sets neither source nor loader",
    messages: ['content.config.ts: collection "<name>" sets neither source nor loader'],
    cause: "A collection needs `source` (files to read) or `loader` (a custom loader) to have any entries.",
    fix: "Set one.",
  },
  HAMUR_E5306: {
    title: "A collection loader has the wrong shape",
    messages: ['content.config.ts: collection "<name>": loader must be { name: string, load(ctx) }'],
    cause: "A collection's `loader` is not `{ name: string, load(ctx) }`.",
    fix: "Write the loader in that shape.",
  },
  HAMUR_E5307: {
    title: "A collection type is neither page nor data",
    messages: ['content.config.ts: collection "<name>": type must be "page" or "data" (got "<collection>")'],
    cause: 'A collection\'s `type` is neither `"page"` nor `"data"`.',
    fix: "Use one of the two.",
  },
  HAMUR_E5308: {
    title: "A live collection loader has the wrong shape",
    messages: [
      'content.config.ts: live collection "<name>": loader must be { name?: string, loadCollection(filter), loadEntry(filter) }',
    ],
    cause: "A live collection's loader is not `{ name?, loadCollection(filter), loadEntry(filter) }`.",
    fix: "Write the loader in that shape.",
  },
  HAMUR_E5309: {
    title: "A live collection uses fromComponent",
    messages: [
      'content.config.ts: live collection "<name>": fromComponent is build-time only; pass the component\'s propsSchema itself',
    ],
    cause: "A live collection's schema comes from `fromComponent`, which reads at build time only.",
    fix: "Pass the component's `propsSchema` itself.",
  },
  HAMUR_E5310: {
    title: "A live collection schema is not a Standard Schema",
    messages: ['content.config.ts: live collection "<name>": schema must be a Standard Schema'],
    cause: "A live collection's `schema` is not a Standard Schema.",
    fix: "Use a schema library that implements Standard Schema.",
  },
  HAMUR_E5311: {
    title: "content transformers is not an array",
    messages: ["content.config.ts: transformers must be an array of defineTransformer({ … })"],
    cause: "`transformers` in the content config is not an array.",
    fix: "Write an array of `defineTransformer({ … })`.",
  },
  HAMUR_E5312: {
    title: "A transformer name is not a non-empty string",
    messages: ["<at>: name must be a non-empty string"],
    cause: "A transformer's `name` is not a non-empty string.",
    fix: "Give the transformer a name.",
  },
  HAMUR_E5313: {
    title: "Two transformers have one name",
    messages: ['<at>: name "<item>" is listed twice'],
    cause: "Two transformers have the same `name`.",
    fix: "Rename one.",
  },
  HAMUR_E5314: {
    title: "A transformer extensions is not an array of dotted extensions",
    messages: ['<at> "<item>": extensions must be an array of extensions with a dot, like [".adoc"]'],
    cause: "A transformer's `extensions` is not an array of strings that start with a dot.",
    fix: 'Write `extensions: [".adoc"]`.',
  },
  HAMUR_E5315: {
    title: "A transformer hook is not a function",
    messages: ['<at> "<item>": <key> must be a function'],
    cause: "A hook of a transformer (such as `parse` or `transform`) is not a function.",
    fix: "Make it a function.",
  },
  HAMUR_E5316: {
    title: "A transformer claims a built-in content format",
    messages: ['<at> "<item>": <extension> is a built-in content format'],
    cause: "A transformer lists an extension of a built-in content format (`.md`, `.yml`, `.json`, …).",
    fix: "Remove the extension from the transformer.",
  },
  HAMUR_E5317: {
    title: "Two transformers parse one extension",
    messages: ['<at> "<item>": <extension> is already parsed by transformer "<other>"'],
    cause: "Two transformers list the same extension.",
    fix: "Keep it in one.",
  },
  HAMUR_E5318: {
    title: "fromComponent gets an empty path",
    messages: ["fromComponent: the component path must be a non-empty string"],
    cause: "`fromComponent` got an empty or non-string path.",
    fix: "Pass the path of a component file.",
  },
  HAMUR_E5319: {
    title: "fromComponent is read outside content.config.ts",
    messages: ["fromComponent: <path> is read only through content.config.ts"],
    cause: "`fromComponent` runs in a file other than `content.config.ts`.",
    fix: "Call it in `content.config.ts`.",
  },
  HAMUR_E5320: {
    title: "A fromComponent component cannot be imported at build",
    messages: [
      "fromComponent: <path> is not importable at build; export propsSchema from <path>.props.ts",
      "fromComponent: <path><sibling> is not importable at build; export propsSchema from <path>.props.ts",
    ],
    cause:
      "The component named in `fromComponent` cannot be imported at build time, as it is a component of a library that needs a compiler.",
    fix: "Export `propsSchema` from a `<component>.props.ts` file beside it.",
  },
  HAMUR_E5321: {
    title: "A fromComponent component is not found",
    messages: ["fromComponent: <path> not found"],
    cause: "The path given to `fromComponent` does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E5322: {
    title: "A fromComponent component exports no propsSchema",
    messages: ["fromComponent: <path> exports no propsSchema"],
    cause: "The component given to `fromComponent` does not export `propsSchema`.",
    fix: "Export `propsSchema`.",
  },
  HAMUR_E5323: {
    title: "content.search is not false or { collections }",
    messages: ["content.search must be false or { collections: string[] }"],
    cause: "`content.search` is not `false` or `{ collections: string[] }`.",
    fix: "Write one of the two.",
  },
  HAMUR_E5324: {
    title: "content.search names a collection that does not exist",
    messages: ["<at> is not a collection of content.config.ts"],
    cause: "`content.search.collections` names a collection that is not in `content.config.ts`.",
    fix: "Fix the name.",
  },
  HAMUR_E5325: {
    title: "content.search names a collection that is not exposed",
    messages: ["<at> is not exposed to the client (expose: false); the search index is served to the browser"],
    cause:
      "`content.search.collections` names a collection with `expose: false`. The search index is served to the browser.",
    fix: "Expose the collection, or remove it from the search.",
  },
  HAMUR_E5326: {
    title: "content.search names a data collection",
    messages: ["<at> is not a page collection; only pages have sections"],
    cause: "`content.search.collections` names a data collection. Only page collections have sections.",
    fix: "Remove it from the search.",
  },
  HAMUR_E5327: {
    title: 'content.raw is not a boolean or "body"',
    messages: ['content.raw must be a boolean or "body" (got <shown>)'],
    cause:
      '`content.raw` turns on serving each page entry\'s source at `<path>.md` and takes only `true`, `false` or `"body"`.',
    fix: 'Use `true`, `false` or `"body"`.',
  },
  HAMUR_E5328: {
    title: "content.llms has the wrong shape",
    messages: [
      "<at> must be { title: string, collection: string, where? }",
      "<at>.where must be a condition { field, operator, value? } or an array of them",
    ],
    cause:
      "`content.llms` is not `true`, `false` or an object of the shape the module reads. The message names the key.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5329: {
    title: "content.llms is set without site.url",
    messages: ["content.llms needs site.url for absolute page URLs"],
    cause: "`content.llms` is on and `site.url` is not set, so the page URLs cannot be absolute.",
    fix: "Set `site.url`.",
  },
  HAMUR_E5330: {
    title: "A content.llms section names a collection that does not exist",
    messages: ["<at>.collection <shown> is not a collection of content.config.ts"],
    cause: "A section of `content.llms` names a collection that is not in `content.config.ts`.",
    fix: "Fix the name.",
  },
  HAMUR_E5331: {
    title: "A content.llms section names a data collection",
    messages: ["<at>.collection <shown> is not a page collection"],
    cause: "A section of `content.llms` names a data collection.",
    fix: "Name a page collection.",
  },
  HAMUR_E5332: {
    title: "content.clientQuery is neither api nor local",
    messages: ['content.clientQuery must be "api" or "local" (got "<value>")'],
    cause:
      '`content.clientQuery` chooses how `queryCollection` runs in the browser: `"api"` posts to the server, `"local"` fetches the collection once; nothing else is read.',
    fix: "Use one of the two.",
  },
  HAMUR_E5333: {
    title: "content.clientQuery api is set with a static preset",
    messages: ['content.clientQuery "api" needs a server; the static preset uses "local"'],
    cause: '`content.clientQuery` is `"api"` and the preset is `static`, which has no server.',
    fix: 'Use `"local"`.',
  },
  HAMUR_E5334: {
    title: "content.prerender is not a boolean",
    messages: ['content.prerender must be a boolean (got "<value>")'],
    cause:
      "`content.prerender` adds the path of every page entry to the prerendered routes and takes only `true` or `false`.",
    fix: "Use `true` or `false`.",
  },
  HAMUR_E5335: {
    title: "A content.api option has an invalid value",
    messages: [
      "content.api must be { rest?: boolean, graphql?: boolean } (got <shown>)",
      "content.api has no key <shown>; it takes rest and graphql",
      "content.api.<key> must be a boolean (got <shown>)",
    ],
    cause: "`content.api` is not `{ rest?, graphql? }` of booleans.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5336: {
    title: "content.api.rest is on with a static preset",
    messages: ["content.api.rest needs a server; the static preset serves no route"],
    cause: "`content.api.rest` is on and the preset is `static`, which has no server route.",
    fix: "Turn it off, or use a server preset.",
  },
  HAMUR_E5337: {
    title: "content.api.graphql is on without server.graphql",
    messages: ["content.api.graphql needs server.graphql on"],
    cause: "`content.api.graphql` is on and `server.graphql` is off.",
    fix: "Turn `server.graphql` on.",
  },
  HAMUR_E5338: {
    title: "content.chunkSize is not a positive integer",
    messages: ['content.chunkSize must be a positive integer (got "<value>")'],
    cause:
      "`content.chunkSize` is the number of entries per chunk of a collection in the server bundle, so it must be a whole number of 1 or more.",
    fix: "Use a positive integer.",
  },
  HAMUR_E5339: {
    title: "Two generated GraphQL types have one name",
    messages: ['content.api.graphql: two generated types are named "<name>"; rename a collection or a field'],
    cause: "Two types generated for the GraphQL API of the content have one name.",
    fix: "Rename a collection or a field.",
  },
  HAMUR_E5340: {
    title: "Two collections have one GraphQL Query field",
    messages: [
      'content.api.graphql: Query.<field> of collection "<name>" is also Query.<field> of collection "<other>"; rename one',
    ],
    cause: "Two collections give the same `Query` field in the generated GraphQL schema.",
    fix: "Rename one of the collections.",
  },
  HAMUR_E5341: {
    title: "A generated GraphQL type has the name of a collection's type",
    messages: [
      'content.api.graphql: the generated type "<shared>" has the name of a collection\'s type; rename the collection',
    ],
    cause: "A type the content module generates has the name of a type of one of your collections.",
    fix: "Rename the collection.",
  },
  HAMUR_E5342: {
    title: "A content.csv option has an invalid value",
    messages: [
      "content.csv must be { delimiter?: string; header?: boolean }",
      'content.csv.delimiter must be one character other than a quote or a line break (got "<delimiter>")',
      'content.csv.header must be a boolean (got "<header>")',
    ],
    cause:
      "`content.csv` sets how the loaders read `.csv` files; its delimiter must be one character and its header a boolean.",
    fix: "Use `{ delimiter?: string, header?: boolean }` with a one-character delimiter that is not a quote or a line break.",
  },
  HAMUR_E5343: {
    title: "A schema output is not JSON",
    messages: ["<at>a schema output must be JSON (got <kind>)"],
    cause: "The output of a collection schema is not JSON.",
    fix: "Make the schema output plain JSON values.",
  },
  HAMUR_E5344: {
    title: "A content entry fails its collection schema",
    cause: "A content entry does not pass its collection's schema. The message gives the schema's issues.",
    fix: "Fix the entry, or the schema.",
  },
  HAMUR_E5345: {
    title: "A schema output is not an object",
    messages: ["<at>a schema output must be an object"],
    cause: "The output of a collection schema is not an object.",
    fix: "Make the schema output an object.",
  },
  HAMUR_E5346: {
    title: "A content field name is reserved",
    messages: ['<shown>: <kind> field "<field>" is reserved'],
    cause: "A content entry has a field with a name Hamur reserves for its own.",
    fix: "Rename the field.",
  },
  HAMUR_E5347: {
    title: "A content transformer fails",
    messages: ['<shown>: transformer "<transformer>" failed: <error>'],
    cause: "A content transformer threw. The message names the file and the transformer.",
    fix: "Fix the transformer, or the file it failed on.",
  },
  HAMUR_E5348: {
    title: "A content transformer returns no object",
    messages: [
      '<shown>: transformer "<transformer>" must return an object from transform',
      '<shown>: transformer "<transformer>" must return an object from parse',
    ],
    cause: "A transformer's `transform` or `parse` returned something that is not an object.",
    fix: "Return an object.",
  },
  HAMUR_E5349: {
    title: "A content:file:afterParse hook fails",
    messages: ["<shown>: content:file:afterParse failed: <error>"],
    cause: "A `content:file:afterParse` hook threw.",
    fix: "Fix the hook, or the file it failed on.",
  },
  HAMUR_E5350: {
    title: "A data entry is not an object",
    messages: [
      "<at>a data entry is an object",
      "<shown>: <label>a data entry is an object",
      "<shown>: <id>: a data entry is an object",
    ],
    cause: "A file in a data collection holds a value that is not an object.",
    fix: "Write each entry as an object.",
  },
  HAMUR_E5351: {
    title: "A content:file:beforeParse hook fails",
    messages: ["<file>: content:file:beforeParse failed: <error>"],
    cause: "A `content:file:beforeParse` hook threw.",
    fix: "Fix the hook, or the file it failed on.",
  },
  HAMUR_E5352: {
    title: "A content:file:beforeParse hook leaves a body that is not a string",
    messages: ["<file>: content:file:beforeParse must leave file.body a string"],
    cause: "A `content:file:beforeParse` hook left `file.body` as a value that is not a string.",
    fix: "Leave a string.",
  },
  HAMUR_E5353: {
    title: "A content loader fails",
    messages: ['content: loader "<loader>" failed: <as>'],
    cause: "A collection loader threw. The message names the loader and the error.",
    fix: "Fix the loader.",
  },
  HAMUR_E5354: {
    title: "Two content files have one path",
    messages: ["content: <other> and <shown> both have path <path>"],
    cause: "Two content files give one `path`.",
    fix: "Rename one, or give one another path.",
  },
  HAMUR_E5355: {
    title: "A content file has a format that is not supported",
    messages: [
      "<shown>: .<file> is not a content format (md, yml, yaml, json, json5, toml, csv)",
      "<shown>: .<extension> is not a data file (<DATA_FORMATS>)",
    ],
    cause: "A content file has an extension that the collection does not read.",
    fix: "Use `md`, `yml`, `yaml`, `json`, `json5`, `toml` or `csv`, or add a transformer.",
  },
  HAMUR_E5356: {
    title: "A page collection file holds several documents",
    messages: ["<shown>: a page collection entry is one document; move the file to a data collection"],
    cause: "A file in a page collection holds more than one document. A page entry is one document.",
    fix: "Move the file to a data collection.",
  },
  HAMUR_E5357: {
    title: "A content file holds the wrong kind of value",
    messages: [
      "<shown>: a <name> file holds an object",
      "<shown>: a page file holds an object",
      "<shown>: expected an array or an object of entries",
    ],
    cause: "A file holds a kind of value that its collection does not take, for example an array in a page file.",
    fix: "Write the value the message names.",
  },
  HAMUR_E5358: {
    title: "A data file is not found",
    messages: ["<shown>: file not found"],
    cause: "A data file named in a collection does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E5359: {
    title: "A content data file has a syntax error",
    cause: "A content data file (YAML, JSON, TOML, CSV) has a syntax error. The message is the parser's.",
    fix: "Fix the file.",
  },
  HAMUR_E5360: {
    title: "A csv row has another field count than its header",
    messages: ["row has <fields> <fields>, the header has <names>"],
    cause: "A row of a CSV file has a number of fields other than its header.",
    fix: "Give every row as many fields as the header.",
  },
  HAMUR_E5361: {
    title: "A content source repository is not a GitHub or GitLab URL",
    messages: ["content: <shownOf> is not a GitHub or GitLab repository URL"],
    cause: "A git source's repository is not a GitHub or GitLab URL.",
    fix: "Use the URL of a repository on one of them.",
  },
  HAMUR_E5362: {
    title: "A repository archive is larger than its limit",
    messages: [
      "content: cannot read the archive of <shown> (larger than <maxUnpacked> bytes unpacked)",
      "content: cannot fetch <shown> (the archive is larger than <maxBytes> bytes)",
    ],
    cause: "A repository archive is larger than the limit, downloaded or unpacked.",
    fix: "Use a smaller repository, or a subfolder of it.",
  },
  HAMUR_E5363: {
    title: "A repository archive cannot be read",
    messages: ["content: cannot read the archive of <shown> (<error>)"],
    cause: "The archive of a repository could not be read. The message ends with the reason.",
    fix: "Check the repository and the network, then build again.",
  },
  HAMUR_E5364: {
    title: "A repository archive entry leaves the repository",
    messages: ['content: <shown>: archive entry "<name>" leaves the repository'],
    cause: "An entry of the repository archive has a path that leaves the repository. The archive is refused.",
    fix: "Use another source.",
  },
  HAMUR_E5365: {
    title: "A git source sets both branch and tag",
    messages: ["content: <shown>: set branch or tag, not both"],
    cause: "A branch and a tag each name a commit to download, so a git source with both has two refs to choose from.",
    fix: "Set one.",
  },
  HAMUR_E5366: {
    title: "A repository cannot be fetched and has no cached copy",
    messages: ["content: cannot fetch <shown> and no cached copy exists (<redact>)"],
    cause: "A repository cannot be fetched, and there is no cached copy.",
    fix: "Check the network and the repository's access, then build again.",
  },
  HAMUR_E5367: {
    title: "A repository archive cannot be fetched",
    messages: ["content: cannot fetch <shown> (<response>)"],
    cause: "The repository archive could not be fetched. The message ends with the reason.",
    fix: "Check the URL, the branch or tag, and the token.",
  },
  HAMUR_E5368: {
    title: "The cached copy of a repository is missing",
    messages: ["content: the cached copy of <entry> at <cwd> is missing"],
    cause: "The cached copy of a repository is missing from its cache folder.",
    fix: "Build again so the repository is fetched.",
  },
  HAMUR_W5369: {
    title: "A collection schema has no JSON Schema for the editor",
    messages: [
      "<name>: schema has no JSON Schema; no editor schema written",
      "<name>: schema has no JSON Schema (<error>); no editor schema written",
    ],
    cause: "A collection's schema gives no JSON Schema, so no editor schema is written for the collection.",
    fix: "Use a schema library that supports `~standard.jsonSchema`, if you want editor support.",
  },
  HAMUR_E5370: {
    title: "A collection matches an .mdx file",
    messages: [
      'content.config.ts: collection "<name>" matched <file>; MDX is code, not data: make it a page or import it',
    ],
    cause:
      "A collection's `source` matches an `.mdx` file. Collections hold Markdown and data files; MDX is compiled to code.",
    fix: "Move the file under `app/pages/` or import it from a component, or narrow the collection's `include` so it no longer matches.",
  },
} as const satisfies Record<string, DiagnosticRow>
