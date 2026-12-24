export interface ModulePart {
  /** What the app writes, or the name of what it gets. */
  name: string
  kind: string
  /** Where it is in the app. */
  place: string
  text: string
  /** A line that uses it. */
  code?: string
}

/** What a module does by itself on each host, or in each language. */
export interface ModuleChoice {
  id: string
  title: string
  /** Its `backticks` are code, here and in `gets`. */
  lead: string
  left: string
  right: string
  rows: { when: string; gets: string; text: string; code?: string }[]
}

export interface ModuleFacts {
  title: string
  /** Its page in the docs. */
  page: string
  lead: string
  parts: ModulePart[]
  hosts: string
  /** The modules it cannot do without, and what each is for. */
  needs?: Record<string, string>
  /** The modules it works with when they are there. */
  also?: Record<string, string>
  /** The command without the CLI, for a module that needs another package beside it. */
  install?: string
  choice?: ModuleChoice
}

/** What the page of each first-party module says at its top. `module-facts.test.ts` checks the names against the reference. */
export const MODULE_FACTS: Record<string, ModuleFacts> = {
  alpine: {
    title: "Alpine",
    page: "/alpine",
    lead: "Starts Alpine.js in an html app, after the page loads and after every client navigation.",
    parts: [
      {
        name: "alpine({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "One option: the file that registers your plugins and stores before Alpine starts.",
        code: 'use: [alpine({ entrypoint: "./app/alpine.ts" })],',
      },
      {
        name: "x-data, x-on:click, x-text",
        kind: "markup",
        place: "app/pages/",
        text: "You write Alpine in the markup a page returns. The server renders it, and Alpine makes it work.",
        code: '<button x-data="{ n: 0 }" x-on:click="n++" x-text="n">0</button>',
      },
      {
        name: "@hamur/alpine/client",
        kind: "plugin",
        place: "the browser",
        text: "A client app plugin starts Alpine. A script-free page loads no client code, so it gets no Alpine.",
      },
    ],
    hosts: "Every host: it runs in the browser",
    install: "bun add @hamur/alpine alpinejs",
  },
  auth: {
    title: "Auth",
    page: "/auth",
    lead: "A session, a login and a guard on every door.",
    parts: [
      {
        name: "auth({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "How long a session lasts, where a visitor logs in, and which providers you take.",
        code: 'use: [auth({ redirect: { login: "/login", home: "/" } })],',
      },
      {
        name: "requireUser",
        kind: "guard",
        place: "server/index.ts",
        text: "Before a route, a page request goes to the login page and any other gets 401. Before a handler it is always 401.",
        code: '{ route: "/admin/**", handler: requireUser },',
      },
      {
        name: "setUserSession, requireUserSession",
        kind: "server",
        place: "server/login.ts",
        text: "Write the session after a login, read it in any handler.",
        code: 'import { setUserSession } from "@hamur/auth/server"',
      },
      {
        name: "useUserSession, AuthState",
        kind: "page",
        place: "app/components/",
        text: "The user in a page, with loggedIn and clear. AuthState waits until the session was read.",
        code: "const { loggedIn, user, clear } = useUserSession()",
      },
      {
        name: "The session route",
        kind: "route",
        place: "/_hamur/auth/session",
        text: "The browser reads the session here, and logs out here. You write neither.",
      },
      {
        name: "HAMUR_KEY",
        kind: "env",
        place: ".env",
        text: "The app key seals the session. hamur dev writes one for you; a built server does not start without it.",
        code: "bunx hamur create-key --env",
      },
      {
        name: "User, UserSession",
        kind: "types",
        place: "your session types",
        text: "Add your own fields to the user, and every read of the session knows them.",
        code: 'import type { User } from "@hamur/auth"',
      },
    ],
    hosts: "Every host. Cloudflare needs the Workers Paid plan for passwords",
    also: { db: "for access tokens", mail: "to send a login link" },
  },
  blob: {
    title: "Blob",
    page: "/blob",
    lead: "Keeps files of any size with their type: on the disk, on S3 or on R2.",
    parts: [
      {
        name: "blob({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Name a driver, or none: a server keeps files in .data/blob, and Cloudflare takes the R2 binding BLOB.",
        code: 'use: [blob({ driver: "fs", base: ".data/blob" })],',
      },
      {
        name: "useBlob",
        kind: "server",
        place: "server/files.ts",
        text: "Put, read, list, delete and serve a file by its path.",
        code: 'await useBlob().put("reports/2026/summary.txt", "All good")',
      },
      {
        name: "ensureBlob",
        kind: "server",
        place: "server/upload.ts",
        text: "Refuses a file that is too big or of the wrong type, with a 400 that says so.",
        code: 'import { ensureBlob } from "@hamur/blob/server"',
      },
      {
        name: "useMultipartUpload",
        kind: "browser",
        place: "app/pages/",
        text: "Sends a big file in parts, with progress. It is plain fetch, the same in every library.",
        code: 'import { useMultipartUpload } from "@hamur/blob/client"',
      },
      {
        name: "S3_BUCKET, AWS_SECRET_ACCESS_KEY",
        kind: "env",
        place: ".env",
        text: "The s3 driver reads what you leave out from S3_ or AWS_ names.",
      },
    ],
    hosts: "Bun, Node, static files, Cloudflare Workers, Netlify and Vercel. The last two need the s3 driver",
  },
  cms: {
    title: "CMS",
    page: "/cms",
    lead: "Adds an admin to your app. People write pages, upload pictures and publish without a deploy.",
    parts: [
      {
        name: "cms({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Where the admin is, which database holds the text, and whether one app serves many sites.",
        code: 'use: [content(), db(), auth(), blob(), cms({ admin: { path: "/admin" } })],',
      },
      {
        name: "The admin",
        kind: "pages",
        place: "/admin",
        text: "Entries, media, menus and settings, on your own address. None of its script is in your site.",
      },
      {
        name: "useMedia, useMenu, useComments",
        kind: "server",
        place: "server/pages.ts",
        text: "Read a picture, a menu or the comments of an entry for a page.",
        code: 'import { useMenu } from "@hamur/cms/server"',
      },
      {
        name: "CmsForm, CmsComments",
        kind: "component",
        place: "app/components/",
        text: "A form an editor puts in a text, and the comments under a post.",
        code: 'import { CmsComments } from "@hamur/cms/html"',
      },
      {
        name: "The CMS tables",
        kind: "tables",
        place: "your database",
        text: "The module brings its own migrations. hamur db migrate makes the tables; on D1, wrangler does.",
        code: "bunx hamur db migrate --prod",
      },
      {
        name: "HAMUR_KEY",
        kind: "env",
        place: ".env",
        text: "The key of the app, one for every server.",
        code: "bunx hamur create-key --env",
      },
      {
        name: "cms.d.ts",
        kind: "types",
        place: ".hamur/types/",
        text: "The fields of a collection someone made in the admin, so queryCollection knows them.",
        code: "hamur cms pull",
      },
    ],
    hosts: "Bun, Node, Cloudflare Workers, Netlify and Vercel. A static site runs the admin as a second deployment",
    needs: {
      content: "holds the collections",
      db: "holds the text",
      auth: "says who is signed in",
      blob: "holds the pictures",
    },
    also: {
      image: "makes the sizes of a picture",
      notifications: "tells people of a review",
      seo: "puts entries in the sitemap",
    },
  },
  content: {
    title: "Content",
    page: "/content",
    lead: "Turns folders of Markdown, YAML, JSON, TOML and CSV into collections you can ask.",
    parts: [
      {
        name: "content({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Search, raw Markdown, REST and how the browser asks.",
        code: "use: [content()],",
      },
      {
        name: "defineCollection",
        kind: "config",
        place: "content.config.ts",
        text: "Name a folder and its fields. A file that does not fit stops the build.",
        code: 'notes: defineCollection({ type: "page", source: "notes/*.md" }),',
      },
      {
        name: "queryCollection",
        kind: "query",
        place: "server/, app/",
        text: "Ask a collection as you would a table: where, order, limit.",
        code: 'queryCollection("blog").order("date", "DESC").limit(10).all()',
      },
      {
        name: "useContentPage, ContentRenderer",
        kind: "page",
        place: "app/pages/",
        text: "Finds the entry for the address and draws it with your components. No entry is a 404.",
        code: 'const page = useContentPage("docs")',
      },
      {
        name: "The query route",
        kind: "route",
        place: "/_hamur/content/query",
        text: "The browser asks here. A static site has no server, so it downloads the collection instead.",
      },
      {
        name: "content.d.ts",
        kind: "types",
        place: ".hamur/types/",
        text: "Every collection and field, typed from your schema.",
      },
    ],
    hosts: "Every host",
  },
  css: {
    title: "CSS",
    page: "/modules/css",
    lead: "Puts Sass, Less, Stylus and PostCSS in front of Bun's CSS bundler.",
    parts: [
      {
        name: "css({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Lines to put before every file, folders to look in, and your PostCSS plugins.",
        code: 'use: [css({ sass: { loadPaths: ["styles"] } })],',
      },
      {
        name: ".scss, .sass, .less, .styl",
        kind: "styles",
        place: "app/",
        text: "Import one as you import a .css file. The compiler is the one your app installed.",
        code: 'import "./card.scss"',
      },
      {
        name: '<style lang="scss">',
        kind: "styles",
        place: ".vue, .svelte",
        text: "The style blocks of Svelte and Vue go through the same compiler.",
      },
      {
        name: "postcss.config.ts",
        kind: "file",
        place: "your app's root",
        text: "Found on its own. Your plugins run before Bun reads the CSS.",
      },
    ],
    hosts: "Every host: it runs in the build",
    install: "bun add @hamur/css\nbun add -d sass less stylus postcss",
  },
  db: {
    title: "Database",
    page: "/database",
    lead: "SQL through one small API: Postgres, MySQL, SQLite or Cloudflare D1.",
    parts: [
      {
        name: "db({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Your connections. With none you get the database of the host.",
        code: 'default: { connector: "bun-sql", url: env("DATABASE_URL") },',
      },
      {
        name: "useDatabase",
        kind: "server",
        place: "server/todos.ts",
        text: "Write SQL as a template. A value in it is a parameter, never text.",
        code: "useDatabase().sql`select * from todos where done = ${0}`",
      },
      {
        name: "Row, Insert",
        kind: "types",
        place: ".hamur/types/db.d.ts",
        text: "Read from your migrations, so a query knows its columns.",
        code: 'import type { Row } from "@hamur/db/server"',
      },
      {
        name: "0001_init.sql",
        kind: "files",
        place: "server/db/migrations/",
        text: "A change of the schema is a SQL file. Each runs once, in order.",
        code: "hamur db new add_tags",
      },
      {
        name: "hamur db",
        kind: "command",
        place: "your terminal",
        text: "Make a migration, see what is waiting, run it. On D1, wrangler runs it.",
        code: "hamur db migrate --prod",
      },
      { name: "DATABASE_URL", kind: "env", place: ".env", text: "bun-sql reads it when you name no url." },
      {
        name: "dbStorage",
        kind: "storage",
        place: "storage: { … }",
        text: "Keep a storage mount in a table of a connection.",
        code: 'import { dbStorage } from "@hamur/db/storage"',
      },
    ],
    hosts:
      "Bun, Node, static files, Cloudflare Workers, Netlify and Vercel. The last two need a connection of your own",
    choice: {
      id: "which",
      title: "Which database do I get?",
      lead: "Write `db()` with no connection, and the host decides.",
      left: "the app runs on",
      right: "you get",
      rows: [
        { when: "Bun", gets: "`bun-sqlite`", text: "A SQLite file at .data/db.sqlite, through Bun's own driver." },
        {
          when: "Cloudflare",
          gets: "`Cloudflare D1`",
          text: "D1 on the binding DB. Your wrangler config needs a d1_databases entry, or set HAMUR_CF_DB_ID.",
        },
        {
          when: "Netlify",
          gets: "your own connection",
          text: "The build stops: its file system does not keep files. Bring your driver in a file.",
        },
        { when: "Node", gets: "`node-sqlite`", text: "The same SQLite file, through Node's own driver." },
        { when: "Static files", gets: "`bun-sqlite`", text: "The same SQLite file, while the site builds." },
        {
          when: "Vercel",
          gets: "your own connection",
          text: "The build stops: its file system does not keep files. Bring your driver in a file.",
        },
        {
          when: "hamur dev",
          gets: "`bun-sqlite`",
          text: "The same SQLite file. A connection can have a dev of its own.",
        },
      ],
    },
  },
  devtools: {
    title: "Devtools",
    page: "/devtools",
    lead: "A toolbar on every page of hamur dev, and a panel that shows what your app is doing.",
    parts: [
      {
        name: "devtools({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "The key that opens it, and where the toolbar sits.",
        code: 'use: [devtools({ shortcut: "shift+alt+d" })],',
      },
      {
        name: "The toolbar",
        kind: "page",
        place: "every page, in dev",
        text: "Press Shift Alt D to open the panel. It is plain DOM, the same with every library.",
      },
      {
        name: "The panel",
        kind: "route",
        place: "/_hamur/devtools/",
        text: "Routes, page data, state, storage, assets, timing and logs. In a build this address is a 404.",
      },
      {
        name: "Tabs of other modules",
        kind: "tab",
        place: "a tab in the panel",
        text: "db shows its tables here, mail its messages. A module of yours can add one too.",
        code: "addDevtoolsTab({ name, title, icon, view })",
      },
    ],
    hosts: "Your machine only: nothing of it reaches a build",
    install: "bun add -d @hamur/devtools",
  },
  fonts: {
    title: "Fonts",
    page: "/fonts",
    lead: "Finds the fonts your CSS names, downloads them in the build and serves them from your own address.",
    parts: [
      {
        name: "fonts({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "The weights you want and where to look. Leave it out and the CSS decides.",
        code: "use: [fonts({ defaults: { weights: [400, 700] } })],",
      },
      {
        name: "font-family: Inter",
        kind: "styles",
        place: "your CSS",
        text: "You write the name. The module writes the @font-face rules, and a fallback so the text does not jump.",
        code: "font-family: Inter, sans-serif;",
      },
      {
        name: "getFontData",
        kind: "server",
        place: "server/",
        text: "The files of a family, for a picture or a mail you draw on the server.",
        code: 'import { getFontData } from "@hamur/fonts/server"',
      },
      { name: "fonts.d.ts", kind: "types", place: ".hamur/types/", text: "The families the build found, by name." },
    ],
    hosts: "Every host: it runs in the build",
    also: { "og-image": "draws with the same fonts" },
  },
  i18n: {
    title: "i18n",
    page: "/i18n",
    lead: "Gives each language its own addresses, and one t() for every library.",
    parts: [
      {
        name: "i18n({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Your languages, and which one has no prefix.",
        code: 'use: [i18n({ locales: ["en", "fr"], defaultLocale: "en" })],',
      },
      {
        name: "en.json, fr.json",
        kind: "files",
        place: "locales/",
        text: "Messages in ICU form, compiled in the build. A plural is one message.",
        code: '"items": "{count, plural, one {# item} other {# items}}"',
      },
      {
        name: "useI18n, useLocale",
        kind: "page",
        place: "app/pages/",
        text: "Text, numbers and dates in the language of the page.",
        code: "const { t, n, d } = useI18n()",
      },
      {
        name: "useTranslation",
        kind: "server",
        place: "server/",
        text: "The same messages in a handler or a mail.",
        code: "const { t } = await useTranslation(event)",
      },
      {
        name: "about___fr",
        kind: "pages",
        place: "/fr/about",
        text: "Each page is copied for each language. A Link stays in the language of its page.",
      },
      {
        name: "i18n.d.ts",
        kind: "types",
        place: ".hamur/types/",
        text: "Every key and its values, so a wrong one is an error in the editor.",
      },
    ],
    hosts: "Every host. A domain for each language needs a server",
    choice: {
      id: "where",
      title: "One page, an address for each language",
      lead: "This is `app/pages/about.tsx`. The address says the language, so a link you share stays in it.",
      left: "who reads it",
      right: "at",
      rows: [
        {
          when: "English, the default",
          gets: "`/about`",
          text: "The default language keeps the address of the file.",
          code: 'strategy: "prefix_except_default"',
        },
        {
          when: "French",
          gets: "`/fr/a-propos`",
          text: "The code goes in front. With pages the path is French too.",
          code: 'pages: { about: { fr: "/a-propos" } }',
        },
        {
          when: "Arabic",
          gets: "`/ar/hawl`",
          text: "The page is written right to left on its own.",
          code: 'pages: { about: { ar: "/hawl" } }',
        },
        {
          when: "English, with a prefix for all",
          gets: "`/en/about`",
          text: "Under prefix no language is without one, and / sends the visitor on.",
          code: 'strategy: "prefix"',
        },
        {
          when: "French, on a domain of its own",
          gets: "`https://example.fr/a-propos`",
          text: "Each host serves its language, with no prefix. It needs a server.",
          code: '{ code: "fr", domain: "https://example.fr" }',
        },
        {
          when: "Everyone, at one address",
          gets: "`/about`",
          text: "Under no_prefix the cookie and the browser decide. The page has no hreflang, since one address serves every language.",
          code: 'strategy: "no_prefix"',
        },
      ],
    },
  },
  icon: {
    title: "Icon",
    page: "/icons",
    lead: "One component that draws an icon by its name, from the collections you installed.",
    parts: [
      {
        name: "icon({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Your own folder of SVG files, short names and a size for all.",
        code: 'icon({ customCollections: [{ prefix: "brand", dir: "app/assets/icons" }] })',
      },
      {
        name: "Icon",
        kind: "component",
        place: "app/components/",
        text: "The server draws it, so it is there at the first paint.",
        code: '<Icon name="mdi:home" />',
      },
      {
        name: "i-mdi-home",
        kind: "class",
        place: "any markup",
        text: "With cssClasses on, a class name is enough.",
        code: '<span class="i-mdi-home"></span>',
      },
      {
        name: "The icon route",
        kind: "route",
        place: "/_hamur/icons/",
        text: "The browser asks your own server for an icon it lacks, not a third party.",
      },
      {
        name: "@iconify-json/mdi",
        kind: "package",
        place: "package.json",
        text: "Each collection is a package. The build reads those your app lists.",
        code: "bun add @iconify-json/mdi",
      },
    ],
    hosts: "Every host. A static site has no endpoint, so its icons come from the build",
    install: "bun add @hamur/icon @iconify-json/mdi",
  },
  image: {
    title: "Image",
    page: "/image",
    lead: "Turns one image file into the sizes and formats a page needs.",
    parts: [
      {
        name: "image({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "The formats, the widths and the hosts you take pictures from.",
        code: 'use: [image({ format: ["webp"], quality: 75 })],',
      },
      {
        name: "Img, Picture",
        kind: "component",
        place: "app/pages/",
        text: "Sets width, height, srcset and sizes, and loads late unless you say preload.",
        code: '<Img src={hero} alt="A lake at dawn" sizes="100vw md:50vw" preload />',
      },
      {
        name: "hero.jpg?meta",
        kind: "import",
        place: "next to the page",
        text: "The file with its size, so the page keeps the space free.",
        code: 'import hero from "./hero.jpg?meta"',
      },
      {
        name: "getImage, getSizes",
        kind: "server",
        place: "server/",
        text: "The same URLs in a handler, for a feed or an API.",
        code: 'getImage("/photos/a.jpg", { width: 600 }).url',
      },
      {
        name: "The image route",
        kind: "route",
        place: "/_hamur/image/**",
        text: "Makes a size when it is first asked for, then keeps it. Hosts without it get files from the build.",
      },
      { name: "image.d.ts", kind: "types", place: ".hamur/types/", text: "Your presets and providers, by name." },
    ],
    hosts: "Every host. The host decides who makes the sizes",
    also: { blob: "to show files your users sent" },
    choice: {
      id: "who",
      title: "Who makes the sizes?",
      lead: "You write the same `Img` everywhere. The host changes who does the work.",
      left: "the app runs on",
      right: "the sizes are made",
      rows: [
        {
          when: "Bun",
          gets: "when a page asks",
          text: "At the first request, by Bun.Image in your server. The result is kept in the cache mount.",
          code: 'provider: "hamur"',
        },
        {
          when: "Cloudflare",
          gets: "in the build",
          text: "In the build, as files. With this line Cloudflare makes them instead, once you turn on Image Transformations.",
          code: 'provider: "cloudflare"',
        },
        {
          when: "Netlify",
          gets: "by Netlify",
          text: "At the request, by the Netlify Image CDN. AVIF goes to a browser that takes it.",
          code: 'provider: "netlify"',
        },
        {
          when: "Node",
          gets: "in the build",
          text: "In the build. Each size is a file in .output/public/_hamur/image/.",
          code: 'prerender: ["/photos/**"]',
        },
        {
          when: "Static files",
          gets: "in the build",
          text: "In the build, as on Node.",
          code: 'prerender: ["/photos/**"]',
        },
        {
          when: "Vercel",
          gets: "by Vercel",
          text: "At the request, by Vercel's image optimisation. AVIF when you list it.",
          code: 'format: ["avif", "webp"]',
        },
        { when: "hamur dev", gets: "when a page asks", text: "At the request, on every preset, so you need no build." },
      ],
    },
  },
  mail: {
    title: "Mail",
    page: "/mail",
    lead: "Sends mail from your server. While you work it goes to a folder you can read.",
    parts: [
      {
        name: "mail({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Who it is from, and the service that carries it.",
        code: 'transport: { type: "resend", apiKey: env("RESEND_API_KEY") },',
      },
      {
        name: "sendMail",
        kind: "server",
        place: "server/sign-up.ts",
        text: "One call. It makes the text part and the HTML part.",
        code: 'await sendMail({ to: email, subject: "Welcome", template: "Welcome", props: { name } })',
      },
      { name: "Welcome.tsx", kind: "template", place: "app/mail/", text: "A mail is a component of your UI library." },
      {
        name: "RESEND_API_KEY",
        kind: "env",
        place: ".env",
        text: "A key must be env(), or the build stops: a secret in the config ends up in the repository.",
        code: 'apiKey: env("RESEND_API_KEY")',
      },
      {
        name: "sentMail",
        kind: "test",
        place: "test/",
        text: "What your code sent, in a test.",
        code: 'import { sentMail } from "@hamur/mail/test"',
      },
    ],
    hosts: "Every host through a web API. smtp needs Bun, Node, Cloudflare, Netlify or Vercel",
    also: { notifications: "sends through it" },
  },
  notifications: {
    title: "Notifications",
    page: "/notifications",
    lead: "Tells a person that something happened: by mail, in your app or to another system.",
    parts: [
      {
        name: "notifications({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "A webhook for everyone, and the table of the inbox.",
        code: "use: [mail({ from }), notifications()],",
      },
      {
        name: "invoice-paid.ts",
        kind: "file",
        place: "server/notifications/",
        text: "One file for each thing that can happen, with a channel for each way to say it.",
      },
      {
        name: "notify",
        kind: "server",
        place: "server/invoices.ts",
        text: "One call. Each channel is a task, so your handler does not wait.",
        code: 'await notify({ type: "Customer", id, email }, "invoice-paid", { invoiceId, amount })',
      },
      {
        name: "listNotifications",
        kind: "server",
        place: "an inbox page",
        text: "The rows of one person, newest first, from a table your app owns.",
        code: 'import { listNotifications } from "@hamur/notifications/server"',
      },
      {
        name: "notifications.d.ts",
        kind: "types",
        place: ".hamur/types/",
        text: "The names of your notifications and what each one needs.",
      },
    ],
    hosts: "Every host with a server. The open page is told on Bun, Cloudflare and Node",
    also: { mail: "for the mail channel", db: "for the inbox" },
  },
  "og-image": {
    title: "OG image",
    page: "/og-image",
    lead: "Draws the picture a shared link shows, from an HTML template.",
    parts: [
      {
        name: "ogImage({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "The template, the size and the fonts. It needs site.url.",
        code: 'ogImage({ template: "Post", fonts: ["Inter:700"] })',
      },
      {
        name: "Post.ts",
        kind: "template",
        place: "app/og/",
        text: "HTML with your own props, or a component of your library.",
      },
      {
        name: "defineOgImage",
        kind: "page",
        place: "app/pages/",
        text: "One call in a page writes the tags.",
        code: 'defineOgImage({ props: { title: "Hello" }, alt: "Hello" })',
      },
      {
        name: "The picture route",
        kind: "route",
        place: "/_hamur/og/**",
        text: "Draws at the request when you turn runtime on. Prerendered pages have a file.",
      },
      {
        name: "HAMUR_OG_SECRET",
        kind: "env",
        place: ".env",
        text: "Signs the address of a picture made at the request. 32 characters or more.",
      },
      { name: "og-image.d.ts", kind: "types", place: ".hamur/types/", text: "The props of each template." },
    ],
    hosts:
      "Every host for prerendered pages. With runtime on: PNG on Bun with Chrome or Cloudflare with a browser binding, SVG on other servers",
    also: { fonts: "to draw with your fonts" },
  },
  polar: {
    title: "Polar",
    page: "/polar",
    lead: "Sells subscriptions and one-time products with Polar, and lets in the people who paid.",
    parts: [
      {
        name: "polar({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Your products, and what each one opens.",
        code: 'polar({ products: { "pro-monthly": { interval: "month", benefits: ["pro"] } } })',
      },
      {
        name: "startCheckout, openPortal",
        kind: "server",
        place: "server/shop.ts",
        text: "One sends a buyer to the checkout, the other to the page where they cancel or change the card.",
        code: 'import { openPortal, startCheckout } from "@hamur/polar/server"',
      },
      {
        name: "requireAccess",
        kind: "server",
        place: "a handler",
        text: "Lets in who paid. It asks your own database, so no request waits for Polar.",
        code: 'import { requireAccess } from "@hamur/polar/middleware"',
      },
      {
        name: "The webhook",
        kind: "route",
        place: "/_hamur/polar/webhook",
        text: "Keeps the copy of what each customer has. A task puts right what a lost one left.",
      },
      {
        name: "A Polar on your machine",
        kind: "dev",
        place: "hamur dev",
        text: "Buy, renew and cancel without an account. No money moves.",
      },
      {
        name: "polar.d.ts",
        kind: "types",
        place: ".hamur/types/",
        text: "The names of your products and benefits. A misspelt one is a type error.",
      },
    ],
    hosts: "Every host with a server and a database",
    needs: { db: "for the copy of what each customer has" },
    also: { auth: "to know who is buying" },
  },
  pwa: {
    title: "PWA",
    page: "/pwa",
    lead: "Makes your app one people install: manifest, icons, an update prompt and push.",
    parts: [
      {
        name: "pwa({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "One picture for the icons, and whether an update asks first.",
        code: 'pwa({ registerType: "prompt", icons: { source: "app/pwa-icon.png" } })',
      },
      {
        name: "usePwa",
        kind: "page",
        place: "app/components/",
        text: "Whether a new version waits, whether it can be installed, and the calls for both.",
        code: "const { needRefresh, installable, update, install } = usePwa()",
      },
      {
        name: "The icons",
        kind: "files",
        place: "the build",
        text: "Every size, from one square picture, and the one for Apple.",
      },
      {
        name: "sendPush",
        kind: "server",
        place: "server/",
        text: "A message to a browser that said yes.",
        code: 'import { sendPush } from "@hamur/pwa/server"',
      },
      {
        name: "The manifest",
        kind: "route",
        place: "/manifest.webmanifest",
        text: "Your app.manifest, with the icons in it.",
      },
    ],
    hosts: "Every host. Push needs a server on Bun, Node or Cloudflare",
  },
  scripts: {
    title: "Scripts",
    page: "/scripts",
    lead: "Loads analytics, chat and maps without letting them hold up your page.",
    parts: [
      {
        name: "scripts({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "Name a script and it loads on every page.",
        code: 'registry: { plausibleAnalytics: { domain: "example.com" } },',
      },
      {
        name: "useScript, Script",
        kind: "page",
        place: "app/pages/",
        text: "Loads once, after the page works. Calls you made before are kept and played.",
        code: 'useScript({ src: "https://cdn.example.com/widget.js" })',
      },
      {
        name: "useScriptGoogleAnalytics",
        kind: "page",
        place: "app/pages/",
        text: "A typed hook for each known script.",
        code: 'const { proxy } = useScriptGoogleAnalytics({ id: "G-ABCDEF1234" })',
      },
      {
        name: "YouTubePlayer, GoogleMaps",
        kind: "component",
        place: "app/components/",
        text: "A picture first. The real player comes when someone presses it.",
      },
      {
        name: "The privacy proxy",
        kind: "route",
        place: "/_hamur/scripts/p/**",
        text: "A proxy for the scripts that allow it, so the vendor sees your server and not the visitor.",
      },
      { name: "scripts.d.ts", kind: "types", place: ".hamur/types/", text: "The scripts you named, by name." },
    ],
    hosts: "Every host. The proxy needs a server",
  },
  seo: {
    title: "SEO",
    page: "/seo",
    lead: "Writes robots.txt and the sitemap, describes your pages to search engines and checks your links.",
    parts: [
      {
        name: "seo({ … })",
        kind: "config",
        place: "hamur.config.ts",
        text: "What robots may read and what the sitemap leaves out.",
        code: 'seo({ sitemap: { exclude: ["/legal/**"] } })',
      },
      {
        name: "The robots file",
        kind: "route",
        place: "/robots.txt",
        text: "Made from your options. A file of yours in public/ wins.",
      },
      {
        name: "The sitemap",
        kind: "route",
        place: "/sitemap.xml",
        text: "Your pages, from the route table and the prerendered paths.",
      },
      {
        name: "useSchemaOrg",
        kind: "page",
        place: "app/pages/",
        text: "Adds an article, a product or an event to the graph of the page.",
        code: 'import { useSchemaOrg } from "@hamur/seo/react"',
      },
      {
        name: "defineSitemapSource",
        kind: "server",
        place: "server/",
        text: "Pages only your database knows.",
        code: 'import { defineSitemapSource } from "@hamur/seo/server"',
      },
      {
        name: "The link checker",
        kind: "check",
        place: "the build",
        text: "Reads every page the build writes and says which link is wrong, and where.",
      },
    ],
    hosts: "Every host. A static site gets both as files",
    also: { "og-image": "draws the share picture" },
  },
  tailwind: {
    title: "Tailwind",
    page: "/modules/tailwind",
    lead: "Compiles Tailwind CSS 4 with its own compiler, without PostCSS.",
    parts: [
      {
        name: "tailwind()",
        kind: "config",
        place: "hamur.config.ts",
        text: "It has no options, and you need no tailwind.config.",
        code: "use: [tailwind()],",
      },
      {
        name: "tailwind.css",
        kind: "styles",
        place: "app/styles/",
        text: "Your theme is in the CSS.",
        code: '@import "tailwindcss";',
      },
      {
        name: "text-brand, font-bold",
        kind: "classes",
        place: "app/pages/",
        text: "The build keeps the classes your files use. In dev a new class shows without a reload.",
        code: '<h1 className="text-brand font-bold">Hello</h1>',
      },
    ],
    hosts: "Every host: it runs in the build",
    install: "bun add -d tailwindcss @tailwindcss/node @tailwindcss/oxide @hamur/tailwind",
  },
  "test-utils": {
    title: "Test utils",
    page: "/modules/test-utils",
    lead: "Renders one component of your app in a test, on the server or in a real browser.",
    parts: [
      {
        name: "renderSuspended",
        kind: "test",
        place: "bun test",
        text: "The HTML of a component, as the server makes it.",
        code: 'await renderSuspended("app/components/Counter.tsx", { props: { start: 3 } })',
      },
      {
        name: "mountSuspended",
        kind: "test",
        place: "a real browser",
        text: "Mounts it, so you can press a button and read what it says.",
        code: 'await counter.click("button")',
      },
      {
        name: "mockComponent",
        kind: "test",
        place: "bun test",
        text: "Puts another component in the place of one.",
        code: 'import { mockComponent } from "@hamur/test-utils/react"',
      },
    ],
    hosts: "Tests only: nothing of it reaches a build",
    install: "bun add -d @hamur/test-utils",
  },
  "vite-compat": {
    title: "Vite plugins",
    page: "/vite-plugins",
    lead: "Runs a Vite plugin in a Hamur build. Experimental: a minor release may change it.",
    parts: [
      {
        name: "fromVite(plugin)",
        kind: "config",
        place: "hamur.config.ts",
        text: "Wrap one plugin or a list.",
        code: "use: [fromVite(svgr())],",
      },
      {
        name: "resolveId, load, transform",
        kind: "hooks",
        place: "the build",
        text: "The hooks Vite takes from Rollup run in Hamur's build and in hamur dev.",
      },
    ],
    hosts: "Every host: it runs in the build",
    install: "bun add @hamur/vite-compat",
  },
}
