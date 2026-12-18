import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E7101: {
    title: "A cms option does not exist",
    message: "cms.{key} is not an option",
    cause: "A `cms` option names a key the module does not have.",
    fix: "Remove it, or use a key of the options of `cms()`.",
  },
  HAMUR_E7102: {
    title: "cms.connection names a connection db does not set",
    message: 'cms.connection "{name}" is not a connection of db.connections',
    cause: "`cms.connection` is not a connection in `db.connections`.",
    fix: "Set `cms.connection` to a connection of `db.connections`, or add the connection.",
  },
  HAMUR_E7103: {
    title: "cms.admin.path is not a path",
    message: 'cms.admin.path must start with "/" and not end with "/" (got {shown})',
    cause: "`cms.admin.path` does not start with `/`, or ends with `/`.",
    fix: 'Write it as `"/admin"`.',
  },
  HAMUR_E7104: {
    title: "cms.admin.deployment is neither same nor separate",
    message: 'cms.admin.deployment must be "same" or "separate" (got {shown})',
    cause: '`cms.admin.deployment` is not `"same"` or `"separate"`.',
    fix: "Use one of the two.",
  },
  HAMUR_E7105: {
    title: "cms.rebuildHook is not an https URL",
    message: "cms.rebuildHook must be an https URL (got {shown})",
    cause: '`cms.rebuildHook` is not an `https:` URL or `env("NAME")`.',
    fix: 'Give an `https:` URL, or read it with `env("NAME")`.',
  },
  HAMUR_E7106: {
    title: "cms.rebuildHook is set on the same deployment",
    message:
      'cms.rebuildHook is set but cms.admin.deployment is "same"; the hook runs only from the admin deployment of a static site',
    cause: '`cms.rebuildHook` is set and `cms.admin.deployment` is `"same"`.',
    fix: 'Set `cms.admin.deployment` to `"separate"` on the admin deployment, or remove the hook.',
  },
  HAMUR_E7107: {
    title: "cms.tenancy.baseDomain is not a host name",
    message: "cms.tenancy.baseDomain must be a host name in lower case, without a port or wildcard (got {shown})",
    cause: "`cms.tenancy.baseDomain` is missing, or is not a lower-case host name.",
    fix: 'Write the domain a tenant\'s address is made under, such as `"sites.example.com"`.',
  },
  HAMUR_E7108: {
    title: "A cms isolation is neither rows nor database",
    message: '{subject} must be "rows" or "database" (got {shown})',
    cause: '`cms.tenancy.isolation` or the `isolation` of a plan is not `"rows"` or `"database"`.',
    fix: "Use one of the two.",
  },
  HAMUR_E7109: {
    title: "A cms limit is not a positive integer",
    message: "{subject} must be a positive integer (got {shown})",
    cause: "A numeric `cms` option, or a limit of a plan, is not a positive integer.",
    fix: "Give a whole number above 0.",
  },
  HAMUR_E7110: {
    title: "cms.search.collections names a collection without store db",
    message: 'cms.search.collections[{index}] {name} is not a collection with store: "db"',
    cause: 'An entry of `cms.search.collections` is not a collection defined with `store: "db"`.',
    fix: 'Name a collection with `store: "db"`, or remove the entry.',
  },
  HAMUR_E7111: {
    title: "cms.plans names no plan",
    message: "cms.plans must name at least one plan",
    cause: "`cms.plans` is an empty object.",
    fix: "Name a plan, such as `{ free: {} }`, or leave `plans` out.",
  },
  HAMUR_E7112: {
    title: "A cms option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `cms` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E7113: {
    title: "@hamur/cms needs a module that is not in use",
    message: "@hamur/cms needs @hamur/{name} in use; add {name}() to use",
    cause: "`cms()` is in `use`, and one of `content()`, `db()`, `auth()` or `blob()` is not.",
    fix: "Add the module to `use`.",
  },
  HAMUR_E7114: {
    title: "hamur cms runs in an app without cms() in use",
    message: "hamur cms needs @hamur/cms: bun add @hamur/cms, then add cms() to use",
    cause: "`hamur cms` is run, and `@hamur/cms` is not in the app's `use`.",
    fix: "Install `@hamur/cms` and add `cms()` to `use`.",
  },
  HAMUR_E7115: {
    title: "App SQL names a CMS table",
    message:
      "{file}: SQL names the CMS table {table}; read CMS content with queryCollection, which scopes it to the request's tenant",
    cause:
      "A tagged template of a `server` file, outside `@hamur/cms`, names a table that starts with `cms_`. The prefix is the CMS's: SQL written by hand has no tenant scope, so it could read or change another tenant's rows.",
    fix: "Read CMS content with `queryCollection`, which scopes it to the request's tenant. Rename a table of your own that starts with `cms_`.",
  },
} as const satisfies Record<string, DiagnosticRow>
