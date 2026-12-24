export interface Group {
  title: string
  /** A long list: the menu shows its title, and its pages when the reader opens it or is on one of them. */
  collapsed?: true
  /** The label in the menu of each page, by path, in reading order. */
  pages: Record<string, string>
}

export interface Section {
  title: string
  groups: Group[]
}

/** The menu of the docs. A section's link goes to its first page; every page of `content/` except `/errors/<code>` is in one group. */
export const SECTIONS: Section[] = [
  {
    title: "Start",
    groups: [
      {
        title: "First steps",
        pages: {
          "/getting-started": "Getting started",
          "/playground": "Playground",
          "/directory-structure": "Directory structure",
          "/configuration": "Configuration",
          "/environment": "Environment variables",
          "/adapters": "UI libraries",
        },
      },
      {
        title: "Your tools",
        pages: {
          "/dev-server": "Dev server",
          "/typescript": "TypeScript",
          "/ai-and-editors": "AI and editors",
        },
      },
      {
        title: "Moving an app",
        pages: {
          "/migration": "Overview",
          "/migrating-from-nuxt": "Nuxt",
          "/nuxt-ui": "Nuxt UI",
          "/migrating-from-next": "Next.js",
          "/migrating-from-react-router": "Remix and React Router",
          "/migrating-from-sveltekit": "SvelteKit",
          "/migrating-from-astro": "Astro",
          "/migrating-from-qwik-city": "Qwik City",
          "/migrating-from-tanstack-start": "TanStack Start",
          "/migrating-from-solidstart": "SolidStart",
          "/migrating-from-vike": "Vike",
          "/migrating-from-fresh": "Fresh",
          "/migrating-from-laravel-and-casl": "Laravel and CASL",
        },
      },
    ],
  },
  {
    title: "Guide",
    groups: [
      {
        title: "Pages and routing",
        pages: {
          "/routing": "Routing",
          "/navigation": "Navigation",
          "/styling": "Styling",
          "/head": "Head",
          "/errors": "Errors",
          "/markdown": "Markdown",
          "/rendering-modes": "Rendering modes",
          "/islands-and-streaming": "Islands and streaming",
        },
      },
      {
        title: "Data and forms",
        pages: {
          "/data": "Data",
          "/state": "State",
          "/forms-and-login": "Forms and login",
          "/pagination": "Pagination",
        },
      },
      {
        title: "Server",
        pages: {
          "/server": "Server",
          "/handlers": "Handlers",
          "/std": "Schemas with std",
          "/tasks": "Tasks",
          "/events": "App events",
          "/realtime": "Realtime",
          "/broadcasting": "Broadcasting",
          "/graphql": "GraphQL",
          "/mcp": "MCP",
        },
      },
      {
        title: "Storage",
        pages: {
          "/database": "Database",
          "/factories-and-seeding": "Factories and seeding",
          "/storage-and-cache": "Storage and cache",
          "/blob": "File storage",
          "/locks": "Locks",
        },
      },
      {
        title: "Accounts and security",
        pages: {
          "/auth": "Auth",
          "/sessions-and-security": "Sessions and security",
          "/authorization": "Authorization",
          "/cedar-support": "Cedar support",
          "/data-security": "Data security",
          "/signed-urls": "Signed URLs",
        },
      },
      {
        title: "Caching and updates",
        pages: {
          "/route-rules": "Route rules and prerender",
          "/caching-and-isr": "Caching and ISR",
          "/version-skew": "Deploys and version skew",
          "/maintenance-mode": "Maintenance mode",
          "/recipes/multi-zones": "Multi-zones",
        },
      },
      {
        title: "Quality and operations",
        pages: {
          "/testing": "Testing",
          "/debugging": "Debugging",
          "/observability": "Observability",
          "/recipes/performance": "Performance",
          "/recipes/accessibility": "Accessibility",
          "/recipes/hydration": "Hydration",
          "/hmr-in-app-code": "HMR in app code",
        },
      },
    ],
  },
  {
    title: "Recipes",
    groups: [
      {
        title: "By task",
        pages: {
          "/recipes": "All recipes",
          "/recipes/auth-with-sessions": "Auth with sessions",
          "/recipes/oauth-login": "OAuth login",
          "/recipes/database-sqlite": "A SQLite database",
          "/recipes/file-uploads": "File uploads",
          "/recipes/custom-data-composable": "A custom data composable",
          "/recipes/mostly-static-sites": "A mostly static site",
          "/recipes/multi-tenant": "Multi-tenant",
          "/recipes/theme-toggle": "Theme toggle",
          "/recipes/monorepo": "Monorepo",
          "/recipes/debugging": "Find a bug",
          "/deploy/recipes/ai-stream": "An AI answer as a stream",
        },
      },
      {
        title: "With a library",
        pages: {
          "/recipes/tanstack-query": "TanStack Query",
          "/recipes/swr": "SWR",
          "/recipes/pinia": "Pinia",
          "/recipes/zustand": "Zustand",
          "/recipes/valibot": "Valibot",
          "/recipes/docs-with-fumadocs": "Docs with Fumadocs",
        },
      },
    ],
  },
  {
    title: "Modules",
    groups: [
      {
        title: "Get started",
        pages: {
          "/module-list": "Module list",
          "/modules": "Use or write a module",
        },
      },
      {
        title: "Content and media",
        pages: {
          "/content": "Content",
          "/image": "Images",
          "/fonts": "Fonts",
          "/icons": "Icons",
          "/seo": "SEO",
          "/og-image": "OG images",
          "/i18n": "Internationalization",
        },
      },
      {
        title: "CMS",
        pages: {
          "/cms": "Start",
          "/cms/collections": "Collections and stores",
          "/cms/admin": "The admin",
          "/cms/components": "Components in text",
          "/cms/live-editing": "Live editing",
          "/cms/publishing": "Publishing, review and caching",
          "/cms/rights": "Rights",
          "/cms/write-api": "The write API",
          "/cms/service": "A service with many sites",
          "/cms/forms": "Forms",
          "/cms/comments": "Comments",
          "/cms/importing": "Bring content in",
        },
      },
      {
        title: "Features",
        pages: {
          "/mail": "Mail",
          "/notifications": "Notifications",
          "/polar": "Payments",
          "/pwa": "PWA and service workers",
          "/alpine": "Alpine.js",
          "/devtools": "Devtools",
          "/modules/css": "CSS",
          "/modules/tailwind": "Tailwind",
          "/modules/test-utils": "Test utils",
        },
      },
      {
        title: "Third-party scripts",
        pages: {
          "/scripts": "Scripts",
          "/scripts/registry": "All built-in scripts",
        },
      },
      {
        title: "Web analytics",
        collapsed: true,
        pages: {
          "/scripts/google-analytics": "Google Analytics",
          "/scripts/plausible-analytics": "Plausible",
          "/scripts/umami-analytics": "Umami",
          "/scripts/fathom-analytics": "Fathom",
          "/scripts/matomo-analytics": "Matomo",
          "/scripts/cloudflare-web-analytics": "Cloudflare Web Analytics",
          "/scripts/vercel-analytics": "Vercel Analytics",
          "/scripts/ahrefs-analytics": "Ahrefs",
          "/scripts/databuddy": "Databuddy",
          "/scripts/rybbit": "Rybbit",
        },
      },
      {
        title: "Product analytics and tags",
        collapsed: true,
        pages: {
          "/scripts/google-tag-manager": "Google Tag Manager",
          "/scripts/posthog": "PostHog",
          "/scripts/segment": "Segment",
          "/scripts/mixpanel": "Mixpanel",
          "/scripts/clarity": "Clarity",
          "/scripts/hotjar": "Hotjar",
          "/scripts/speedcurve": "SpeedCurve",
        },
      },
      {
        title: "Ads",
        collapsed: true,
        pages: {
          "/scripts/google-adsense": "Google AdSense",
          "/scripts/meta-pixel": "Meta Pixel",
          "/scripts/linkedin-insight": "LinkedIn Insight",
          "/scripts/tiktok-pixel": "TikTok Pixel",
          "/scripts/x-pixel": "X Pixel",
          "/scripts/reddit-pixel": "Reddit Pixel",
          "/scripts/snapchat-pixel": "Snapchat Pixel",
          "/scripts/bing-uet": "Bing UET",
        },
      },
      {
        title: "Maps, video and embeds",
        collapsed: true,
        pages: {
          "/scripts/google-maps": "Google Maps",
          "/scripts/maplibre": "MapLibre",
          "/scripts/leaflet": "Leaflet",
          "/scripts/youtube-player": "YouTube",
          "/scripts/vimeo-player": "Vimeo",
          "/scripts/instagram-embed": "Instagram",
          "/scripts/x-embed": "X",
          "/scripts/bluesky-embed": "Bluesky",
          "/scripts/calendly": "Calendly",
        },
      },
      {
        title: "Chat, payments and login",
        collapsed: true,
        pages: {
          "/scripts/intercom": "Intercom",
          "/scripts/crisp": "Crisp",
          "/scripts/tawk": "Tawk",
          "/scripts/stripe": "Stripe",
          "/scripts/paypal": "PayPal",
          "/scripts/lemon-squeezy": "Lemon Squeezy",
          "/scripts/google-sign-in": "Google sign-in",
          "/scripts/google-recaptcha": "Google reCAPTCHA",
          "/scripts/usercentrics": "Usercentrics",
          "/scripts/npm": "A script from npm",
        },
      },
      {
        title: "Extend Hamur",
        pages: {
          "/plugins-and-hooks": "Plugins and hooks",
          "/layers": "Layers",
          "/bun-plugins": "Bun plugins",
          "/bun-macros": "Bun macros",
          "/vite-plugins": "Vite plugins",
          "/dev-channel": "Dev channel",
          "/writing-a-devtools-tab": "Write a devtools tab",
        },
      },
    ],
  },
  {
    title: "Deploy",
    groups: [
      {
        title: "Go live",
        pages: {
          "/deploy": "Overview",
          "/production-checklist": "Production checklist",
          "/self-hosting": "Self-hosting",
          "/deploy/platforms/hamur-deploy": "hamur deploy",
          "/deploy/platforms/preview-check": "hamur preview --check",
        },
      },
      {
        title: "Step by step",
        pages: {
          "/recipes/deploy-docker": "Deploy with Docker",
          "/recipes/deploy-fly": "Deploy to Fly.io",
          "/recipes/deploy-cloudflare": "Deploy to Cloudflare",
          "/recipes/deploy-vercel": "Deploy to Vercel",
        },
      },
      {
        title: "Your own server",
        collapsed: true,
        pages: {
          "/deploy/presets/bun": "Bun",
          "/deploy/presets/node": "Node",
          "/deploy/presets/bun-compile": "Bun executable",
          "/deploy/platforms/docker": "Docker",
          "/deploy/presets/node-middleware": "Node middleware",
          "/deploy/presets/standard": "Standard",
          "/deploy/presets/iis-node": "IIS",
          "/deploy/presets/iis-handler": "IIS with HttpPlatformHandler",
          "/deploy/presets/cleavr": "Cleavr",
        },
      },
      {
        title: "Static files",
        collapsed: true,
        pages: {
          "/deploy/presets/static": "Any static host",
          "/deploy/presets/github-pages": "GitHub Pages",
          "/deploy/presets/gitlab-pages": "GitLab Pages",
        },
      },
      {
        title: "Cloudflare",
        collapsed: true,
        pages: {
          "/deploy/presets/cloudflare": "Workers",
          "/deploy/presets/cloudflare-static": "Workers, static",
          "/deploy/presets/cloudflare-pages": "Pages",
          "/deploy/presets/cloudflare-pages-static": "Pages, static",
          "/deploy/platforms/dev-bindings": "Dev bindings and typed env",
          "/deploy/platforms/service-bindings": "Service bindings",
          "/deploy/platforms/workers-events": "Workers events",
          "/deploy/recipes/workers-ai": "Workers AI",
          "/deploy/recipes/vectorize": "Vectorize",
          "/deploy/recipes/browser-rendering": "Browser Rendering",
        },
      },
      {
        title: "Vercel, Netlify and similar",
        collapsed: true,
        pages: {
          "/deploy/presets/vercel": "Vercel",
          "/deploy/presets/vercel-static": "Vercel, static",
          "/deploy/presets/netlify": "Netlify",
          "/deploy/presets/netlify-static": "Netlify, static",
          "/deploy/presets/netlify-edge": "Netlify Edge Functions",
          "/deploy/presets/edgeone-pages": "EdgeOne Pages",
          "/deploy/presets/stormkit": "Stormkit",
          "/deploy/presets/zephyr": "Zephyr",
        },
      },
      {
        title: "AWS, Azure and Google",
        collapsed: true,
        pages: {
          "/deploy/presets/aws-lambda": "AWS Lambda",
          "/deploy/presets/lambda-edge": "Lambda@Edge",
          "/deploy/presets/aws-amplify": "AWS Amplify Hosting",
          "/deploy/presets/flightcontrol": "Flightcontrol",
          "/deploy/presets/azure-swa": "Azure Static Web Apps",
          "/deploy/presets/azure-functions": "Azure Functions",
          "/deploy/presets/cloud-run": "Google Cloud Run",
          "/deploy/presets/firebase-app-hosting": "Firebase App Hosting",
        },
      },
      {
        title: "Other hosts",
        collapsed: true,
        pages: {
          "/deploy/presets/render": "Render",
          "/deploy/presets/koyeb": "Koyeb",
          "/deploy/presets/heroku": "Heroku",
          "/deploy/presets/digitalocean": "DigitalOcean",
          "/deploy/presets/zeabur": "Zeabur",
          "/deploy/presets/zeabur-static": "Zeabur, static",
          "/deploy/presets/upsun": "Upsun",
          "/deploy/presets/zerops": "Zerops",
          "/deploy/presets/alwaysdata": "Alwaysdata",
        },
      },
      {
        title: "Custom setups",
        collapsed: true,
        pages: {
          "/deploy/platforms/define-preset": "Write your own preset",
          "/deploy/platforms/server-entry": "Server entry",
          "/deploy/platforms/render-page": "renderPage",
          "/deploy/platforms/mounting": "Mounting apps",
          "/deploy/platforms/traced-externals": "Traced externals",
          "/deploy/platforms/native-shells": "Capacitor and Tauri",
        },
      },
    ],
  },
  {
    title: "Reference",
    groups: [
      {
        title: "Commands and build",
        pages: {
          "/cli": "CLI",
          "/cli-output": "CLI output",
          "/build-pipeline": "Build options",
          "/build-output": "Build output",
          "/experimental": "Experimental keys",
        },
      },
      {
        title: "API",
        pages: {
          "/api-reference": "API reference",
          "/api-reference/hamur": "hamur",
          "/api-reference/app": "hamur/app",
          "/api-reference/server": "hamur/server",
          "/api-reference/adapters": "@hamur/adapter-*",
          "/api-reference/adapter-qwik": "@hamur/adapter-qwik",
          "/api-reference/markdown": "hamur/markdown",
          "/api-reference/test": "hamur/test",
          "/api-reference/kit": "hamur/kit",
          "/api-reference/adapter": "hamur/adapter",
        },
      },
      {
        title: "API of data modules",
        collapsed: true,
        pages: {
          "/api-reference/auth": "@hamur/auth",
          "/api-reference/db": "@hamur/db",
          "/api-reference/blob": "@hamur/blob",
          "/api-reference/content": "@hamur/content",
          "/api-reference/mail": "@hamur/mail",
          "/api-reference/notifications": "@hamur/notifications",
          "/api-reference/cms": "@hamur/cms",
          "/api-reference/polar": "@hamur/polar",
        },
      },
      {
        title: "API of page modules",
        collapsed: true,
        pages: {
          "/api-reference/image": "@hamur/image",
          "/api-reference/og-image": "@hamur/og-image",
          "/api-reference/fonts": "@hamur/fonts",
          "/api-reference/icon": "@hamur/icon",
          "/api-reference/css": "@hamur/css",
          "/api-reference/tailwind": "@hamur/tailwind",
          "/api-reference/seo": "@hamur/seo",
          "/api-reference/i18n": "@hamur/i18n",
          "/api-reference/scripts": "@hamur/scripts",
          "/api-reference/pwa": "@hamur/pwa",
        },
      },
      {
        title: "API of tools",
        collapsed: true,
        pages: {
          "/api-reference/devtools": "@hamur/devtools",
          "/api-reference/test-utils": "@hamur/test-utils",
          "/api-reference/vite-compat": "@hamur/vite-compat",
          "/api-reference/alpine": "@hamur/alpine",
          "/api-reference/fumadocs": "@hamur/fumadocs",
        },
      },
      {
        title: "Guide details",
        collapsed: true,
        pages: {
          "/api-reference/routing-details": "Routing",
          "/api-reference/navigation-details": "Navigation",
          "/api-reference/head-details": "Head",
          "/api-reference/data-details": "Data",
          "/api-reference/errors-details": "Errors",
          "/api-reference/forms-details": "Forms and login",
          "/api-reference/server-details": "Server",
          "/api-reference/storage-details": "Storage and cache",
          "/api-reference/configuration-details": "Configuration",
          "/api-reference/error-codes": "Error codes",
        },
      },
      {
        title: "Project",
        pages: {
          "/changelog": "Changelog",
          "/releases": "Releases",
          "/deprecations": "Deprecations",
          "/contributing": "Contributing",
          "/agents/hamur": "For coding agents",
        },
      },
    ],
  },
]

/** The pages of one function and of one error code are not in the menu. */
const REFERENCE = /^\/(?:errors|api-reference)\/./

export const pagesOf = (section: Section): string[] => section.groups.flatMap((group) => Object.keys(group.pages))

const byPath = new Map(SECTIONS.flatMap((section) => pagesOf(section).map((path) => [path, section] as const)))

/** The section a page is in: Reference for a page of one function or one error code, Start for any other page the menu does not list, such as the home page. */
export const sectionOf = (path: string): Section =>
  byPath.get(path) ?? SECTIONS.find((section) => section.title === (REFERENCE.test(path) ? "Reference" : "Start"))!

/** The sections of the menu as sections of `llms.txt`. */
export const llmsSections = () =>
  SECTIONS.map((section) => ({
    title: section.title,
    collection: "docs",
    where: { field: "path", operator: "IN" as const, value: pagesOf(section) },
  }))
