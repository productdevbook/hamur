# Changelog

## 0.3.3 (2026-12-18)

The router release. A reload and Back paint at the saved scroll position from the first frame, also for an app with an `appId`, and a container's position comes back too. Links, forms and `navigateTo` take a path with a query object and typed queries, `navigate` returns its result, and data is fresh after a handler's redirect. An optional param may stand before other segments, `[[lang]]/about.tsx`, with `@hamur/i18n` as well. Slots fail alone, island swaps are announced and prefetched, and a new app can start with a theme of /ui/create.

### 🚀 Features

- Build a theme for the styled components at /ui/create - in [#575](https://github.com/productdevbook/hamur/pull/575) ([a703ef6](https://github.com/productdevbook/hamur/commit/a703ef6af2acc2c84f7350d25001292e886f9d38))
- Finish the styled UI layer on our own components - in [#568](https://github.com/productdevbook/hamur/pull/568) ([11521c3](https://github.com/productdevbook/hamur/commit/11521c3db17c6b07951fa43e2a65464b689b5ec5))
- **hamur**:
  - Start a new app with a theme of /ui/create - in [#576](https://github.com/productdevbook/hamur/pull/576) ([a4e64a2](https://github.com/productdevbook/hamur/commit/a4e64a20e359578416c1b8c662856c358fa96cdd))
  - Announce and prefetch island swaps, and swap on GET forms and navigateTo - in [#574](https://github.com/productdevbook/hamur/pull/574) ([bfdff5f](https://github.com/productdevbook/hamur/commit/bfdff5f67a115ecca47a1ad05fa3d7a754056740))
  - Path and query locations, typed queries, and navigation options on forms and every link - in [#572](https://github.com/productdevbook/hamur/pull/572) ([b3981b6](https://github.com/productdevbook/hamur/commit/b3981b6bada56cb37cb0520196802504db55e10e))
  - Slots fail alone, boundaries hold no paint, and optional params before other segments - in [#570](https://github.com/productdevbook/hamur/pull/570) ([7e8989c](https://github.com/productdevbook/hamur/commit/7e8989c6ba5c66ee2588596b30716897dbcea078))
- **@hamur/i18n**: @hamur/i18n copies a page with an optional param before other segments - in [#579](https://github.com/productdevbook/hamur/pull/579) ([7cc29b8](https://github.com/productdevbook/hamur/commit/7cc29b887b5eb911a22552381ac718f2d176af8b))

### 🐞 Bug Fixes

- **hamur**:
  - A reload of an app with an appId is at its scroll position from the first frame - in [#578](https://github.com/productdevbook/hamur/pull/578) ([3ff6573](https://github.com/productdevbook/hamur/commit/3ff65737b155cda664c4a8e4101ed189c749af88))
  - Keep every entry's scroll position, restore it earlier, and leave browser-animated pops alone - in [#571](https://github.com/productdevbook/hamur/pull/571) ([29eebb3](https://github.com/productdevbook/hamur/commit/29eebb381a1b12243a9d1f8bed2ab1256cce7160))
  - Fresh data after a handler's redirect, and a result for navigate - in [#569](https://github.com/productdevbook/hamur/pull/569) ([9b02058](https://github.com/productdevbook/hamur/commit/9b02058ffc3ab29cb4f7dd0d57ec5bffc465c93b))
  - Paint a reload at its scroll position - in [#567](https://github.com/productdevbook/hamur/pull/567) ([0017fe0](https://github.com/productdevbook/hamur/commit/0017fe08380cc048551c7d9fd95389ee742e9d5c))
  - Write the shown URL in an island's links and forms - in [#566](https://github.com/productdevbook/hamur/pull/566) ([b08dd09](https://github.com/productdevbook/hamur/commit/b08dd09690d89d0d61d631d7c8c0fec3967c516e))
- **@hamur/content**: Hold each content collection once in the server bundle - in [#565](https://github.com/productdevbook/hamur/pull/565) ([2cab9f3](https://github.com/productdevbook/hamur/commit/2cab9f3c69fa378ee50ec0b85e4b5645e7bd7190))

### 📖 Documentation

- **hamur**: The migration pages name the router's counterparts - in [#573](https://github.com/productdevbook/hamur/pull/573) ([3067d38](https://github.com/productdevbook/hamur/commit/3067d38d9954cdba045152a73df187ad3ca53b86))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.3.2...v0.3.3)

## 0.3.2 (2026-12-17)

A patch release with no breaking changes. `hamur generate` writes a script-free page that has module scripts of its own, an island page follows a handler's redirect, and `output` in `app/reroute.ts` sees the visitor's origin on the server, so links and form actions are right on a mapped host. The modules treat every static preset, `cloudflare-pages-static` included, as they treat `static`, and fonts are preloaded on Vercel with skew protection on.

### 🚀 Features

- Add changelog pages to both sites and the handbook to hamur.dev - in [#560](https://github.com/productdevbook/hamur/pull/560) ([58d32ce](https://github.com/productdevbook/hamur/commit/58d32cecadbac1a7aaf03599bc40456c321260b4))

### 🐞 Bug Fixes

- Write GitHub release notes from the changelog - in [#557](https://github.com/productdevbook/hamur/pull/557) ([bb17ee5](https://github.com/productdevbook/hamur/commit/bb17ee5c19afcce65ce8b45dc20930f8e26c0527))
- **hamur**:
  - Follow a handler's redirect on an island page - in [#561](https://github.com/productdevbook/hamur/pull/561) ([b1d7241](https://github.com/productdevbook/hamur/commit/b1d72417be660a6235a6c207bda9ba6852c77616))
  - Give the reroute file's output the request's origin on the server - in [#559](https://github.com/productdevbook/hamur/pull/559) ([198a1e1](https://github.com/productdevbook/hamur/commit/198a1e1aa8dcaa9088f543c2ac04259df90e544c))
  - Write a script-free page that has module scripts of its own - in [#558](https://github.com/productdevbook/hamur/pull/558) ([2fd4ffb](https://github.com/productdevbook/hamur/commit/2fd4ffb33198fc515f4dc95a6a8a385b5e0dccd0))
- **@hamur/content**: Detect a static build by the preset's runtime, not its name - in [#562](https://github.com/productdevbook/hamur/pull/562) ([c05b184](https://github.com/productdevbook/hamur/commit/c05b1841a311c64ee6ef231e6e50e9c84ff7e42d))
- **@hamur/fonts**: Preload fonts when Vercel pins the stylesheet URL - in [#563](https://github.com/productdevbook/hamur/pull/563) ([587ed59](https://github.com/productdevbook/hamur/commit/587ed5960a1821d8e870cc1be5eb00ebe730f594))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.3.1...v0.3.2)

## 0.3.1 (2026-12-17)

A patch release with no new features. `@hamur/fonts` now writes fallback faces for a font family your app declares itself, so text no longer shifts when the font arrives, and `hamur.config` files load synchronously in the config-file plugin.

### 🐞 Bug Fixes

- Load both sites' fonts through @hamur/fonts - in [#548](https://github.com/productdevbook/hamur/pull/548) ([aa45f0b](https://github.com/productdevbook/hamur/commit/aa45f0b4952f29b2bc09a8f59c5ed9489c88f4d6))
- **hamur**: Load hamur.config files synchronously in the config-file plugin - in [#547](https://github.com/productdevbook/hamur/pull/547) ([da1e2a0](https://github.com/productdevbook/hamur/commit/da1e2a0a6e53f9b03fe56cb98fa42b7f65e5470e))
- **@hamur/fonts**: Write fallback faces for a family the app declares itself - in [#552](https://github.com/productdevbook/hamur/pull/552) ([1b7c2fc](https://github.com/productdevbook/hamur/commit/1b7c2fc3a74c0771310332622d2858c6b58cee6a))

The UI libraries have their own release notes: [UI v0.6.0](https://github.com/productdevbook/hamur/releases/tag/ui-v0.6.0).

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.3.0...v0.3.1)

## 0.3.0 (2026-12-16)

Upgrade with `bunx hamur migrate config --write`.

### 🚨 Breaking Changes

- **hamur**:
  - The config is a module tree: one `use` list replaces `modules`, `extends` and `moduleDependencies`, and `configKey` and the module options augmentation are gone. A module's options are its call: `use: [db({ ... }), sitemap({ hostname })]`. - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))
  - A layer is an imported config, listed in `use` like a module. - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))
  - The config is a function of `{ mode, command, dev, test }`: `defineConfig` takes only `(context) => config`, and a config file that exports an object fails with `HAMUR_E0015`. - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))
  - The `$development`, `$production`, `$test` and `$env` blocks are gone; read `mode`, `dev` and `test` in the config function instead. - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))

### 🚀 Features

- **hamur**: Build the app, its layers and its modules as one tree listed in use - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))

### 🐞 Bug Fixes

- **hamur**:
  - Say how to break a cycle of uses - in [#544](https://github.com/productdevbook/hamur/pull/544) ([085672a](https://github.com/productdevbook/hamur/commit/085672af4a5f34e95bdb07f554e124379f31f00e))
  - Say in the agent format how many migrate rows need a hand edit - in [#543](https://github.com/productdevbook/hamur/pull/543) ([0b70783](https://github.com/productdevbook/hamur/commit/0b7078391f518b0027c3402a293d6b9a339decb6))
  - Fail the load of a first-party options key, a module pair and moduleDependencies on a module - in [#542](https://github.com/productdevbook/hamur/pull/542) ([353a0d6](https://github.com/productdevbook/hamur/commit/353a0d6b42fc773df846a7a6c5cc13f703192edc))
  - Keep the config's indentation in migrate config, and no row for a block that sets every key - in [#541](https://github.com/productdevbook/hamur/pull/541) ([82b2a94](https://github.com/productdevbook/hamur/commit/82b2a94fe6acb5316c759248fcb97954a7b54cbd))
  - Root a layer at the hamur.config file that default-exports it - in [#540](https://github.com/productdevbook/hamur/pull/540) ([2c8dcfe](https://github.com/productdevbook/hamur/commit/2c8dcfe413d9ab86c2edf67f7c992ff462323443))
  - Name moduleDependencies' replacement and test unknown keys in every branch - in [#539](https://github.com/productdevbook/hamur/pull/539) ([6e31ddb](https://github.com/productdevbook/hamur/commit/6e31ddb3352a1d72c8a09a2f424c2701f92ee895))
  - Replace queried and SVG module files through replaceFile - in [#533](https://github.com/productdevbook/hamur/pull/533) ([ce6d1fa](https://github.com/productdevbook/hamur/commit/ce6d1fad22085c6faab3ab8f7c5e7952431975f0))
  - Name project files with / on Windows in the link check and the door error - in [#527](https://github.com/productdevbook/hamur/pull/527) ([13599ca](https://github.com/productdevbook/hamur/commit/13599ca657ac28085d30a4fdf3c1cbf9cddb4bd9))
- **@hamur/adapter-html**: Write vue and html module ids with / on Windows - in [#525](https://github.com/productdevbook/hamur/pull/525) ([33364ce](https://github.com/productdevbook/hamur/commit/33364ce1824a457c659449f0261ce95e73b80d5a))
- **@hamur/fonts**: Replace font cache files Windows holds open, and retry the removal of test folders - in [#526](https://github.com/productdevbook/hamur/pull/526) ([4a7f9f7](https://github.com/productdevbook/hamur/commit/4a7f9f7376968655e9f3f5fb9bfa884fedb7276f))
- **@hamur/vite-compat**: Give Vite plugins ids written with / on Windows - in [#531](https://github.com/productdevbook/hamur/pull/531) ([c9903f5](https://github.com/productdevbook/hamur/commit/c9903f5bc0e8bfcf64ed60134e074c4edfd1a260))

### 📖 Documentation

- Add a monorepo example with a shared layer package and a local layer - in [#545](https://github.com/productdevbook/hamur/pull/545) ([dc9ddba](https://github.com/productdevbook/hamur/commit/dc9ddba5281df2dc2b6306a1aa9253398633292f))
- Map Nuxt's config forms to use and the config function - in [#538](https://github.com/productdevbook/hamur/pull/538) ([0b69c12](https://github.com/productdevbook/hamur/commit/0b69c12448bed4c774529d5db3c724ce89d35764))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.2.0...v0.3.0)

## 0.2.0 (2026-12-16)

### 🚀 Features

- **hamur**:
  - Count page scripts in the route report - in [#520](https://github.com/productdevbook/hamur/pull/520) ([bda3d2f](https://github.com/productdevbook/hamur/commit/bda3d2f2bc668349e2449a83c25f19e62e9a1cd6))
  - `app.hydrate` makes every page an island page - in [#517](https://github.com/productdevbook/hamur/pull/517) ([76c4cb9](https://github.com/productdevbook/hamur/commit/76c4cb9da9a2ee45afca76e8f8ecd91cb7b4063f))
  - Page scripts, a small script of a component without an island - in [#515](https://github.com/productdevbook/hamur/pull/515) ([38c609e](https://github.com/productdevbook/hamur/commit/38c609ef1037a448bbe2651c881534a135f6ee06))

### 🐞 Bug Fixes

- **hamur**:
  - Link the stylesheets of server-only components and server islands - in [#524](https://github.com/productdevbook/hamur/pull/524) ([611bb8e](https://github.com/productdevbook/hamur/commit/611bb8ecbeddc648e5322b4bf97071c444630476))
  - Keep the stylesheets of components on island and server-only pages - in [#512](https://github.com/productdevbook/hamur/pull/512) ([07107c3](https://github.com/productdevbook/hamur/commit/07107c34717217c0f06e1e33986f5d3ba46753df))
- **@hamur/adapter-vue**: Keep the edit of a component saved together with a module it imports - in [#516](https://github.com/productdevbook/hamur/pull/516) ([dee9e24](https://github.com/productdevbook/hamur/commit/dee9e2408566922163898acd5a07860b9b3e56e4))

### 🏎 Performance

- Serve sponsor avatars as WebP at the size they are shown - in [#522](https://github.com/productdevbook/hamur/pull/522) ([4e85c25](https://github.com/productdevbook/hamur/commit/4e85c2541089c0fd05757770a8d972b5bea4bb90))
- The docs site hydrates islands, not whole pages - in [#509](https://github.com/productdevbook/hamur/pull/509) ([862ab87](https://github.com/productdevbook/hamur/commit/862ab87e78cdae3841cdf9e3a4af1060e0f8fb42))
- Less repeated build work in the tests - in [#505](https://github.com/productdevbook/hamur/pull/505) ([470af04](https://github.com/productdevbook/hamur/commit/470af0495656907076c08c4e3145ba08ea389b47))
- **hamur**: Build declarations once per tsconfig and drop repeated CI work - in [#498](https://github.com/productdevbook/hamur/pull/498) ([0dfe915](https://github.com/productdevbook/hamur/commit/0dfe915e1797ee93d9441fe9e3a9c0cb7b1a9e6d))
- **@hamur/adapter-angular**: Less repeated work in the browser tests and the published packages - in [#506](https://github.com/productdevbook/hamur/pull/506) ([701c0bf](https://github.com/productdevbook/hamur/commit/701c0bf708f634c860f99b4a83f163edb0b10e45))
- **@hamur/content**: Content search needs no client plugin - in [#510](https://github.com/productdevbook/hamur/pull/510) ([e6469db](https://github.com/productdevbook/hamur/commit/e6469db7b5a6e1a777cf8f249472fef8a8531739))

### 📖 Documentation

- Say which stylesheets an island page and a server-only page link - in [#511](https://github.com/productdevbook/hamur/pull/511) ([1495530](https://github.com/productdevbook/hamur/commit/149553047f5420b17f099c440c62086f58517e13))
- Say how a static site ships little or no JavaScript - in [#507](https://github.com/productdevbook/hamur/pull/507) ([4ab7439](https://github.com/productdevbook/hamur/commit/4ab743946f0c56dd50b2edc973af1d9825826f3d))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.1.0...v0.2.0)

## 0.1.0 (2026-12-15)

### 🚨 Breaking Changes

- **hamur**: `hamur/diagnostics/<block>` and `hamur/diagnostics/<block>/HAMUR_<code>` are gone, for every block. The table of a package is `@hamur/<package>/diagnostics` (`hamur/diagnostics/auth` is `@hamur/auth/diagnostics`). A package writes its code from its own constant `{ code, message }`, passed to `diagnostic` or `DiagnosticError` of `hamur/kit` or `hamur/server/internal`. The text of hamur's own codes is at https://server.hamur.dev/errors/HAMUR_<code> and has no import path. `DiagnosticCode` no longer holds the codes of the packages. - by [@productdevbook](https://github.com/productdevbook) in [#497](https://github.com/productdevbook/hamur/pull/497) ([9ccf9f0](https://github.com/productdevbook/hamur/commit/9ccf9f08fd814a891e131f9a9ce8fea8183b2c2e))
- **@hamur/starters**: Hamur refuses to start on Bun 1.4.4. Run `bun upgrade`. - by [@productdevbook](https://github.com/productdevbook) in [#501](https://github.com/productdevbook/hamur/pull/501) ([d2d2ff2](https://github.com/productdevbook/hamur/commit/d2d2ff29a1fdf17a2b8d3baa190c5533e79c1d7f))

### 🚀 Features

- Release hamur ui 0.5.0 - by [@productdevbook](https://github.com/productdevbook) in [#489](https://github.com/productdevbook/hamur/pull/489) ([d353ef1](https://github.com/productdevbook/hamur/commit/d353ef11779215f60ac079cad23cbfb5a56b0b30))
- **hamur**:
  - Hamur upgrade moves every first-party package to one exact version - by [@productdevbook](https://github.com/productdevbook) in [#482](https://github.com/productdevbook/hamur/pull/482) ([0d12cd2](https://github.com/productdevbook/hamur/commit/0d12cd2e7b862beb04c6efc076d1c349e94c58c8))
  - Read a package's diagnostics from its own table - by [@productdevbook](https://github.com/productdevbook) in [#479](https://github.com/productdevbook/hamur/pull/479) ([55728f6](https://github.com/productdevbook/hamur/commit/55728f6b2d217af4de92a2b5e70debae52579dbe))

### 🐞 Bug Fixes

- Keep every line of a breaking change in the release notes ([ad5b8b6](https://github.com/productdevbook/hamur/commit/ad5b8b67828dc697da4083b51acec2548fdd87de))
- **hamur**:
  - Find a request read another prerendered page's call made first - by [@productdevbook](https://github.com/productdevbook) in [#499](https://github.com/productdevbook/hamur/pull/499) ([b2d7a4a](https://github.com/productdevbook/hamur/commit/b2d7a4af61a51b3cde3edf232d7cee771a97da33))
  - Read Windows paths and stack frames in packages - by [@productdevbook](https://github.com/productdevbook) in [#493](https://github.com/productdevbook/hamur/pull/493) ([e708d6f](https://github.com/productdevbook/hamur/commit/e708d6f3bd03fa013855970e5cdb97bd2fce7e27))
  - Match a Windows stack frame to its load file - by [@productdevbook](https://github.com/productdevbook) in [#483](https://github.com/productdevbook/hamur/pull/483) ([82dadb1](https://github.com/productdevbook/hamur/commit/82dadb1a3cc318f7250f19c19b2470711d9be0e5))
  - Write project paths with / on Windows - by [@productdevbook](https://github.com/productdevbook) in [#481](https://github.com/productdevbook/hamur/pull/481) ([1dd16fa](https://github.com/productdevbook/hamur/commit/1dd16fa2ca2dc81bbffd4cbf6d218863e39768f1))
  - Replace a storage file Windows holds open - by [@productdevbook](https://github.com/productdevbook) in [#480](https://github.com/productdevbook/hamur/pull/480) ([a4069d2](https://github.com/productdevbook/hamur/commit/a4069d2118e4f5d5b6b72ea2a65579e512af8710))
- **@hamur/adapter-preact**: A layout shows no error once the page after an error page is on screen - by [@productdevbook](https://github.com/productdevbook) in [#500](https://github.com/productdevbook/hamur/pull/500) ([456c72b](https://github.com/productdevbook/hamur/commit/456c72bc56b9aaa34771bfd8d77f972f36399f03))
- **@hamur/adapter-qwik**: Keep a useState or useCookie write made while the client starts - by [@productdevbook](https://github.com/productdevbook) in [#502](https://github.com/productdevbook/hamur/pull/502) ([cc90a85](https://github.com/productdevbook/hamur/commit/cc90a85b188e06cf19ff6e7f6d75f1799fb2caa5))
- **@hamur/adapter-svelte**: Keep svelte's flags when a hot update evaluates them again - by [@productdevbook](https://github.com/productdevbook) in [#486](https://github.com/productdevbook/hamur/pull/486) ([0cb392a](https://github.com/productdevbook/hamur/commit/0cb392a3c00af0307c6acd7fcd95fb1243f5a1d6))
- **@hamur/adapter-vue**: UseError in a layout follows the page on screen - by [@productdevbook](https://github.com/productdevbook) in [#503](https://github.com/productdevbook/hamur/pull/503) ([0ee2f4f](https://github.com/productdevbook/hamur/commit/0ee2f4f361cdc8284caaa5c0f4fdafb35236faf4))

### 💅 Refactors

- **hamur**: Remove the diagnostics paths of hamur - by [@productdevbook](https://github.com/productdevbook) in [#497](https://github.com/productdevbook/hamur/pull/497) ([9ccf9f0](https://github.com/productdevbook/hamur/commit/9ccf9f08fd814a891e131f9a9ce8fea8183b2c2e))
- **@hamur/db**: Let the adapters and modules own their diagnostics, one message per code - by [@productdevbook](https://github.com/productdevbook) in [#487](https://github.com/productdevbook/hamur/pull/487) ([5ee5a72](https://github.com/productdevbook/hamur/commit/5ee5a72817c279f4a6d27f63b95e359587e2b4ff))

### 📖 Documentation

- Every package is released at hamur's version - by [@productdevbook](https://github.com/productdevbook) in [#494](https://github.com/productdevbook/hamur/pull/494) ([4a81f4c](https://github.com/productdevbook/hamur/commit/4a81f4cf328889f81d681738f6824139b545c2d3))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.0.9...v0.1.0)

## Earlier releases

The notes of the versions before 0.1.0 are on GitHub: [0.0.9](https://github.com/productdevbook/hamur/releases/tag/v0.0.9), [0.0.8](https://github.com/productdevbook/hamur/releases/tag/v0.0.8), [0.0.7](https://github.com/productdevbook/hamur/releases/tag/v0.0.7), [0.0.6](https://github.com/productdevbook/hamur/releases/tag/v0.0.6), [0.0.5](https://github.com/productdevbook/hamur/releases/tag/v0.0.5), [0.0.4](https://github.com/productdevbook/hamur/releases/tag/v0.0.4), [0.0.3](https://github.com/productdevbook/hamur/releases/tag/v0.0.3), [0.0.2](https://github.com/productdevbook/hamur/releases/tag/v0.0.2), [0.0.1](https://github.com/productdevbook/hamur/releases/tag/v0.0.1).
