import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E5801: {
    title: "hamur i18n runs in an app without @hamur/i18n",
    messages: ["hamur i18n needs @hamur/i18n (bun add @hamur/i18n, then add it to modules)"],
    cause: "`hamur i18n` is run and `@hamur/i18n` is not in `modules`.",
    fix: "Install `@hamur/i18n` and add it to `modules`.",
  },
  HAMUR_E5802: {
    title: "A locale domain is set with a static preset",
    messages: ["i18n: locales[].domain needs a server preset (static serves one host)"],
    cause: "A locale has a `domain` and the preset is `static`, which serves one host.",
    fix: "Use a server preset, or remove the domains.",
  },
  HAMUR_E5803: {
    title: "A locale domain is set with app.origin",
    messages: ["i18n: locales[].domain cannot be used with app.origin, which gives every request one host"],
    cause: "A locale has a `domain` and `app.origin` is set. `app.origin` gives every request one host.",
    fix: "Remove one of them.",
  },
  HAMUR_E5804: {
    title: "A locale domain is set with an isr route rule",
    messages: [
      'i18n: locales[].domain cannot be used with an isr route rule on the <preset> preset ("<pattern>"); its ISR cache keys on the path, not the host',
    ],
    cause:
      "A locale has a `domain` and an `isr` route rule is set on a preset whose ISR cache keys on the path, not the host.",
    fix: "Remove the `isr` rule, or the domains.",
  },
  HAMUR_E5805: {
    title: "i18n.catalog is set with a static preset",
    messages: ["i18n.catalog needs a server preset (static has no server to load the catalog)"],
    cause: "`i18n.catalog` is set and the preset is `static`, which has no server to load it.",
    fix: "Use a server preset, or remove `i18n.catalog`.",
  },
  HAMUR_E5806: {
    title: "An i18n option has an invalid value",
    cause: "An `i18n` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5807: {
    title: "A locale message has a syntax error",
    cause: "A locale message has a syntax error. The message is the parser's.",
    fix: "Fix the message.",
  },
  HAMUR_E5808: {
    title: "A message argument is used as two types",
    messages: ["argument <q> is used as both <known> and <kind>"],
    cause: "A message uses an argument as two types, for example as a number and as a date.",
    fix: "Use one type for the argument.",
  },
  HAMUR_E5809: {
    title: "A locale file key is empty or contains a dot",
    messages: [
      'key "<key>" must not be empty or contain "."',
      'key "<key>" contains "."; "." nests keys ({ "a": { "b": … } } is "a.b"), so use a key without it and put the text in the value: "Type to search": "Type to search..."',
    ],
    cause:
      "A key of a locale file is empty or has a `.` in it. A dot separates the levels of the keys, so a sentence that ends in `...` cannot be a key.",
    fix: 'Use a short key without a dot and put the text in the value: `"Type to search": "Type to search..."`.',
  },
  HAMUR_E5810: {
    title: "A locale file value is neither a string nor an object",
    messages: ['"<key>" must be a string or an object'],
    cause: "A value of a locale file is neither a string nor an object.",
    fix: "Make it a message string or a group of messages.",
  },
  HAMUR_E5811: {
    title: "A locale file is not a JSON object",
    messages: ["must be a JSON object"],
    cause:
      "A locale file holds the messages of one locale as keys and values, and its top level is an array, a string or another value.",
    fix: "Make the file an object.",
  },
  HAMUR_E5812: {
    title: "A locale file is not valid JSON",
    messages: ["invalid JSON (<as>)"],
    cause: "`@hamur/i18n` parses each locale file as JSON at build, and the file has a syntax error.",
    fix: "Fix the file.",
  },
  HAMUR_E5813: {
    title: "A locale file defines a key twice",
    messages: ['"<twice>" is defined twice'],
    cause: "A locale file defines one key twice.",
    fix: "Keep one.",
  },
  HAMUR_E5814: {
    title: "The i18n.catalog file does not exist",
    cause: "The file named by `i18n.catalog` does not exist.",
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E5815: {
    title: "The i18n.catalog file does not export defineCatalog",
    messages: ["<relative> must export default defineCatalog({ … })"],
    cause: "The `i18n.catalog` file has no `export default defineCatalog({ … })`.",
    fix: "Export the catalog as default.",
  },
  HAMUR_E5816: {
    title: "A route name contains the route-copy separator",
    messages: ['i18n: route name "<record>" (<shown>) contains "___", which route copies use'],
    cause: "A route name has `___`, which the localized copies of routes use.",
    fix: "Rename the route.",
  },
  HAMUR_E5817: {
    title: "i18n.pages names a route that does not exist",
    messages: ['i18n.pages: no route named "<name>"'],
    cause: "Each key of `i18n.pages` is the name of a page route, and no route of the app has that name.",
    fix: "Fix the route name.",
  },
  HAMUR_E5818: {
    title: "i18n.pages names a locale that is not in i18n.locales",
    messages: ['i18n.pages.<name>: "<code>" is not in i18n.locales'],
    cause: "`i18n.pages.<route>` has a locale code that is not in `i18n.locales`.",
    fix: "Fix the code, or add the locale.",
  },
  HAMUR_E5819: {
    title: "An i18n.pages path is not a route path",
    messages: ['i18n.pages.<name>.<code> "<path>" must be a route path starting with "/"'],
    cause: "An `i18n.pages` path does not start with `/`.",
    fix: "Write a route path with a leading `/`.",
  },
  HAMUR_E5820: {
    title: "An i18n.pages path does not keep the params of its route",
    messages: ['i18n.pages.<name>.<code> "<path>" must keep the params of "<record>" (<names>)'],
    cause: "A localized path answers for the same page, so it must have the same dynamic params as the route's path.",
    fix: "Keep every param of the route in the path.",
  },
  HAMUR_E5821: {
    title: "Two localized route copies have one path",
    messages: ['i18n: route copy "<entry>" (<entry>) clashes with "<other>" (<other>, <shown>)'],
    cause: "Two localized copies of routes have the same path.",
    fix: "Give one another path.",
  },
  HAMUR_E5822: {
    title: "A message key has an empty segment",
    messages: ['key "<key>" must not have an empty segment'],
    cause: "A message key has an empty segment, for example `a..b`.",
    fix: "Fix the key.",
  },
  HAMUR_E5823: {
    title: "A message key is added under a message",
    messages: ['"<parts>" is a message, so "<key>" cannot be added'],
    cause: "`hamur i18n extract` would add a key below a key that is a message.",
    fix: "Rename one of the keys.",
  },
  HAMUR_E5824: {
    title: "A message key is added over a group of messages",
    messages: ['"<key>" is a group of messages, not a message'],
    cause: "`hamur i18n extract` would add a message at a key that is a group of messages.",
    fix: "Rename one of the keys.",
  },
  HAMUR_E5825: {
    title: "hamur i18n extract gets --check and --prune together",
    messages: ["--check and --prune cannot be used together"],
    cause: "`hamur i18n extract` is run with `--check` and `--prune` both.",
    fix: "Use one of them.",
  },
  HAMUR_E5826: {
    title: "hamur i18n extract --prune finds dynamic keys",
    messages: ["--prune needs every key to be static; fix the dynamic keys above"],
    cause:
      "`hamur i18n extract --prune` found a key that is not a string literal, so it cannot tell which keys are used.",
    fix: "Make the keys static, as the lines above the message show.",
  },
  HAMUR_E5827: {
    title: "A locale message has a tag the default locale's message lacks",
    messages: ['<where> "<key>": tag <<tag>> is not in the default locale\'s message'],
    cause: "A message of a locale has a tag that the message of the default locale does not have.",
    fix: "Make the messages use the same tags.",
  },
  HAMUR_E5828: {
    title: "A locale message has an argument the default locale's message lacks",
    messages: ['<where> "<key>": argument "<name>" is not in the default locale\'s message'],
    cause: "A message of a locale has an argument that the message of the default locale does not have.",
    fix: "Make the messages use the same arguments.",
  },
  HAMUR_E5829: {
    title: "A locale message argument has another type than the default locale's",
    messages: ['<where> "<key>": argument "<name>" is <kind>, the default locale\'s message has <expected>'],
    cause: "An argument of a message has another type than in the default locale's message.",
    fix: "Use the same type.",
  },
  HAMUR_W5830: {
    title: "A locale file's keys differ from the default locale's",
    messages: ["i18n: <text>"],
    cause: "A locale file has keys that the default locale's file lacks, or lacks keys it has. The message names them.",
    fix: "Add or remove the keys so the files match.",
  },
  HAMUR_W5831: {
    title: "The i18n build finds a locale file or message key it cannot use fully",
    messages: ["i18n: <text>"],
    cause: "The i18n build found a locale file or key it cannot use fully. The message names it.",
    fix: "Fix the file or key.",
  },
  HAMUR_W5832: {
    title: 'The root path is prerendered, so detect.redirect "root" never runs',
    messages: ['i18n: "/" is prerendered, so detect.redirect "root" never runs for it'],
    cause: '`/` is prerendered, so `detect.redirect: "root"` never runs for it.',
    fix: "Do not prerender `/`, or remove the option.",
  },
  HAMUR_W5833: {
    title: "site.url is not set, so i18n writes no hreflang or canonical links",
    messages: ["[hamur] site.url is not set; hreflang and canonical links are not written"],
    cause: "`site.url` is not set, so no `hreflang` or canonical links are written.",
    fix: "Set `site.url`.",
  },
  HAMUR_W5834: {
    title: "no_prefix prerenders only the default locale",
    cause: "The strategy is `no_prefix` and prerender is on, so only the default locale is prerendered.",
    fix: "Use a prefix strategy if you want every locale prerendered.",
  },
} as const satisfies Record<string, DiagnosticRow>
