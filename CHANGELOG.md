# Changelog

## 0.5.0 (2026-12-21)

The speed release. A page visited before shows its kept data at once and loads it again in the background: `staleReload` is `"background"` by default, and `app: { data: { staleReload: "blocking" } }` keeps the page before until the load answers, as in 0.4. The server does less work per request, on Bun and on Node, and an app with a `load` sends less JavaScript on its first page.

### 🚀 Features

- **hamur**: Show the kept data of a visited page at once and load it again in the background - in [#734](https://github.com/productdevbook/hamur/pull/734) ([a9db820](https://github.com/productdevbook/hamur/commit/a9db820beb3a72c11c2c1171a1c1f6a81cb5b2a7))

### 🐞 Bug Fixes

- **hamur**: Keep no query and a bounded number of answers in the precache, and precache the web app manifest ([#729](https://github.com/productdevbook/hamur/issues/729), [#730](https://github.com/productdevbook/hamur/issues/730)) - in [#744](https://github.com/productdevbook/hamur/pull/744) ([9f89c6e](https://github.com/productdevbook/hamur/commit/9f89c6e2719f8120d4aee60661abfa7a53d62ae9))
- **@hamur/starters**: Publish the starter folders of @hamur/starters - in [#741](https://github.com/productdevbook/hamur/pull/741) ([c3de27e](https://github.com/productdevbook/hamur/commit/c3de27ee53b1f9b4533af40542189c802104d6ad))

### 🏎 Performance

- **hamur**:
  - Less of the server's own work per request - in [#745](https://github.com/productdevbook/hamur/pull/745) ([84ae471](https://github.com/productdevbook/hamur/commit/84ae47195f62e2850f759bb6dcacbe3770ab6ded))
  - Less work per request on the server - in [#739](https://github.com/productdevbook/hamur/pull/739) ([5b44bc9](https://github.com/productdevbook/hamur/commit/5b44bc9225620510db1e3e7f43df6773b596a546))
  - Leave what runs the loads and their background refresh out of the first load - in [#737](https://github.com/productdevbook/hamur/pull/737) ([673641b](https://github.com/productdevbook/hamur/commit/673641b5cee96b578be5edb8b42f88673b10d32a))
  - Send a page that is ready without reading it back through a Blob - in [#735](https://github.com/productdevbook/hamur/pull/735) ([cf9ea25](https://github.com/productdevbook/hamur/commit/cf9ea251a4c4ab2790ac0dd4d2b58b623618b692))

### 💅 Refactors

- Show page data with useAsyncData in the example apps and the docs site pages - in [#742](https://github.com/productdevbook/hamur/pull/742) ([35576df](https://github.com/productdevbook/hamur/commit/35576dfe7bbc52bd0277c68e3340de5d038beaf3))
- **hamur**: Show page data with useAsyncData in the starters and the basic template - in [#743](https://github.com/productdevbook/hamur/pull/743) ([874ea05](https://github.com/productdevbook/hamur/commit/874ea0535a33bb2acea876512cdd1ce389fc2288))

### 📖 Documentation

- Add today's benchmark run ([fec3815](https://github.com/productdevbook/hamur/commit/fec3815450efe74371d2ccc5a8ff8e4a1a0dd340))
- Add today's benchmark run ([dc41986](https://github.com/productdevbook/hamur/commit/dc41986a5c93dd800a5c10ae701ec31a790e41c7))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.4.0...v0.5.0)

## 0.4.0 (2026-12-20)

The CMS release. `@hamur/cms` is new: an admin with a block editor, live preview, a media library, members and roles, reviews and dates, forms, comments, menus, translations and redirects, for one site or many sites of one app. It reads Markdown files and database rows as one collection, several people can write in one body, and a WordPress export, a Markdown folder or an exported site can be brought in. Start one with `bunx hamur init --template cms`.

Documents can also come from a database at run time now: `@hamur/content` has database collections, and a document's components are found by name in every adapter. An app without `ssr` is smaller and runs no page module on the server, and every public report up to this release is answered.

**Upgrading:** run `bun upgrade` first, then `hamur upgrade --major`. In an app with an `@hamur/ui-*`, `@hamur/emoji-data` or `@hamur/phone-data` package run `bunx hamur@0.4.0 upgrade --major` instead, because the command of 0.3 writes an older version for those. The addresses of prerendered social images change once, by themselves. [Upgrading from 0.3 to 0.4](https://server.hamur.dev/migration#upgrading-from-03-to-04) says what to do for each change.

### 🚨 Breaking Changes

- **hamur**:
  - Hamur needs Bun 1.5.0 or newer and refuses to start on an older one. Run `bun upgrade`, and raise the Bun version of your CI, your Docker image and your host. - in [#661](https://github.com/productdevbook/hamur/pull/661) ([17f69ff](https://github.com/productdevbook/hamur/commit/17f69ff59aeed072ae20e919ef326427178da997))
  - `MarkdownRenderer` and `MarkdownRendererProps` are no longer exported from `@hamur/adapter-<library>`, for every library. Import them from `@hamur/adapter-<library>/markdown`. - in [#672](https://github.com/productdevbook/hamur/pull/672) ([dd48324](https://github.com/productdevbook/hamur/commit/dd4832487dca76e30ffb4ed9492655350b4b4bca))
  - `#hamur/` modules are in a namespace of their own, `hamur-virtual`. This touches only a Bun plugin of your own, whose `onResolve` sees `#hamur/…` as the `importer`: resolve from `resolveDir`. - in [#666](https://github.com/productdevbook/hamur/pull/666) ([5a22e64](https://github.com/productdevbook/hamur/commit/5a22e64536004337ec27739c4784dfa7642a7aae))
  - `site.tenants[].id`: two entries whose first hosts differ only in `.` and `-`, or a first host of more than 63 characters, fail the config. Give such an entry an `id`. - in [#716](https://github.com/productdevbook/hamur/pull/716) ([0bfe7d7](https://github.com/productdevbook/hamur/commit/0bfe7d7d9ca2e39b1d7e9df5b6c6a9b0dc81f1fa))
- **@hamur/auth**: With `site.tenants` a session and an access token count only on the tenant they were made on. Visitors sign in once on each tenant's host. Add `tenant_id` to `access_tokens` with `update access_tokens set tenant_id = 'base'` (or a tenant's id) to keep the tokens you have. - in [#716](https://github.com/productdevbook/hamur/pull/716) ([0bfe7d7](https://github.com/productdevbook/hamur/commit/0bfe7d7d9ca2e39b1d7e9df5b6c6a9b0dc81f1fa))
- **@hamur/seo**: `linkChecker` with `failOnError` also fails on `broken-asset`, a file a page loads that is not there. Add the file, or set `rules: { "broken-asset": "warning" }`. - in [#716](https://github.com/productdevbook/hamur/pull/716) ([0bfe7d7](https://github.com/productdevbook/hamur/commit/0bfe7d7d9ca2e39b1d7e9df5b6c6a9b0dc81f1fa))

### 🚀 Features

- Turn the site's front pages into a bakery, in ten languages - in [#721](https://github.com/productdevbook/hamur/pull/721) ([1de9ac6](https://github.com/productdevbook/hamur/commit/1de9ac6e62d648e8b6f085bb2e3bc8e8a36fe05e))
- **hamur**:
  - Tell of every later build, and leave files out of the precache ([#632](https://github.com/productdevbook/hamur/issues/632), [#637](https://github.com/productdevbook/hamur/issues/637)) - in [#714](https://github.com/productdevbook/hamur/pull/714) ([6fa0939](https://github.com/productdevbook/hamur/commit/6fa0939450ce8e81e6f6bf9d6baa3429bae4f36f))
  - State on Navigate, and a pre of your own from markdown:highlight ([#638](https://github.com/productdevbook/hamur/issues/638), [#639](https://github.com/productdevbook/hamur/issues/639)) - in [#713](https://github.com/productdevbook/hamur/pull/713) ([bb1d59e](https://github.com/productdevbook/hamur/commit/bb1d59e1f62d897452395d90d76f2ee814da2d34))
  - Let a module name a directory to watch ([#634](https://github.com/productdevbook/hamur/issues/634)) - in [#710](https://github.com/productdevbook/hamur/pull/710) ([f531787](https://github.com/productdevbook/hamur/commit/f5317872e7ea63b3715a9654953242503e067978))
  - Compile the bun-compile executable ahead of time with build.bytecode "aot" - in [#673](https://github.com/productdevbook/hamur/pull/673) ([60b3803](https://github.com/productdevbook/hamur/commit/60b3803611f4924be3b10ad26fa46bb75e98577e))
  - Load the components a run-time document names by themselves - in [#662](https://github.com/productdevbook/hamur/pull/662) ([d641e22](https://github.com/productdevbook/hamur/commit/d641e22fa19d62ae30828ba657056e32c3de8d33))
  - Pass devServer.allowedHosts to Bun's dev server - in [#664](https://github.com/productdevbook/hamur/pull/664) ([b2ee713](https://github.com/productdevbook/hamur/commit/b2ee713a7b18d81cee9d4c60e0a20169b2d16b0f))
  - One definition of a Markdown node for the check and the renderers - in [#652](https://github.com/productdevbook/hamur/pull/652) ([e99db44](https://github.com/productdevbook/hamur/commit/e99db449a1b5b635385d0903aab54765d8253d82))
  - bypassCache and CMS preview links signed per tenant and entry - in [#610](https://github.com/productdevbook/hamur/pull/610) ([cdf3c16](https://github.com/productdevbook/hamur/commit/cdf3c16ff5ab68f8b2099bc5cf48475679c40994))
  - Every cache key the core builds carries the tenant - in [#594](https://github.com/productdevbook/hamur/pull/594) ([10e6f11](https://github.com/productdevbook/hamur/commit/10e6f11a8e55cd707b80026b033b4d832caaa284))
  - Tenant ids and a run-time tenant source for site.tenants - in [#589](https://github.com/productdevbook/hamur/pull/589) ([c50dfb4](https://github.com/productdevbook/hamur/commit/c50dfb420b23bc7155570f7b44338885906b95a5))
  - cacheTag returns a promise and reads tag versions when called - in [#587](https://github.com/productdevbook/hamur/pull/587) ([c77a7fa](https://github.com/productdevbook/hamur/commit/c77a7fa762790f2deb31f49457661d37a22992ff))
  - Write a Markdown AST back to Markdown with stringifyMarkdown - in [#585](https://github.com/productdevbook/hamur/pull/585) ([b96bc96](https://github.com/productdevbook/hamur/commit/b96bc96ecc1e71be6c734bb281a924ad48b71f2e))
  - Point coding agents and migration reports at the first-party modules - in [#583](https://github.com/productdevbook/hamur/pull/583) ([14d2523](https://github.com/productdevbook/hamur/commit/14d25237c9a970d25441f6d917d0d1b3219da783))
- **@hamur/adapter-angular**: Find a run-time document's components by name in every adapter - in [#672](https://github.com/productdevbook/hamur/pull/672) ([dd48324](https://github.com/productdevbook/hamur/commit/dd4832487dca76e30ffb4ed9492655350b4b4bca))
- **@hamur/auth**: Access tokens carry their tenant - in [#592](https://github.com/productdevbook/hamur/pull/592) ([14c5ad0](https://github.com/productdevbook/hamur/commit/14c5ad04b844a067d4010e244f8967f64300cea5))
- **@hamur/cms**:
  - Write in one body together - in [#704](https://github.com/productdevbook/hamur/pull/704) ([220a5f1](https://github.com/productdevbook/hamur/commit/220a5f1eabc3b5de8f0764f196df59f5f1f95ac5))
  - One document for a body that several people write - in [#701](https://github.com/productdevbook/hamur/pull/701) ([a443fea](https://github.com/productdevbook/hamur/commit/a443fea67fbf215f9ff32784d406c29f99c5e331))
  - Say who may read a collection - in [#703](https://github.com/productdevbook/hamur/pull/703) ([1b51532](https://github.com/productdevbook/hamur/commit/1b51532bad7b8daf5c790a08e35bdb2f01a4dd8e))
  - A database per site - in [#699](https://github.com/productdevbook/hamur/pull/699) ([99c1bc9](https://github.com/productdevbook/hamur/commit/99c1bc937e1cb5cbf4ac305f537b30bba416fd2c))
  - Extend the admin, and let a site choose a theme - in [#698](https://github.com/productdevbook/hamur/pull/698) ([0feba00](https://github.com/productdevbook/hamur/commit/0feba005ac4a2a2cdd928771dd1cd1fd9158b317))
  - Comments with moderation - in [#700](https://github.com/productdevbook/hamur/pull/700) ([87493b9](https://github.com/productdevbook/hamur/commit/87493b95b932d4b27eba2cd3b20690719ea8ec8d))
  - Show who edits a field, and keep it theirs - in [#697](https://github.com/productdevbook/hamur/pull/697) ([7050e9a](https://github.com/productdevbook/hamur/commit/7050e9a30c4713a66c800b25675203eb0dfefc98))
  - Forms that store what visitors send - in [#693](https://github.com/productdevbook/hamur/pull/693) ([bf0b07b](https://github.com/productdevbook/hamur/commit/bf0b07b00c38e10eac37e139504457275f412f1c))
  - Import a Markdown folder or an exported site - in [#694](https://github.com/productdevbook/hamur/pull/694) ([b158200](https://github.com/productdevbook/hamur/commit/b15820013627c9b57c127f9f4a8a57b8b7faafda))
  - Linked translations - in [#692](https://github.com/productdevbook/hamur/pull/692) ([88d8a39](https://github.com/productdevbook/hamur/commit/88d8a39d7ac66b512a6a9b781c01084076065411))
  - Import a WordPress export - in [#688](https://github.com/productdevbook/hamur/pull/688) ([1d7e35e](https://github.com/productdevbook/hamur/commit/1d7e35e8018dc82c445ad9a083ebbee458fef202))
  - Remove the revisions of deleted entries after cms.retentionDays - in [#689](https://github.com/productdevbook/hamur/pull/689) ([5fc48bb](https://github.com/productdevbook/hamur/commit/5fc48bb76c2c4bc40dbc69f0e91f8b44fb18a603))
  - A cms starter and a setup page for the first admin - in [#686](https://github.com/productdevbook/hamur/pull/686) ([de5749f](https://github.com/productdevbook/hamur/commit/de5749fd14d99e5f7cbd6edc8c401d69738e1fb4))
  - Reviews, date pickers and moving the dates of an entry - in [#687](https://github.com/productdevbook/hamur/pull/687) ([b12d787](https://github.com/productdevbook/hamur/commit/b12d7877eb528d4759954c6382d920e139ae7462))
  - The trash, the revisions of an entry and the audit log in the admin - in [#684](https://github.com/productdevbook/hamur/pull/684) ([ce5fa25](https://github.com/productdevbook/hamur/commit/ce5fa25c0a2e48bb6bba5add7b975a6ccbad965f))
  - Plans with limits and usage for the sites of the CMS - in [#680](https://github.com/productdevbook/hamur/pull/680) ([c759054](https://github.com/productdevbook/hamur/commit/c759054e4477fdfea51d3ebdbf1d6ed86afd9634))
  - Edit a text as Markdown in the admin - in [#682](https://github.com/productdevbook/hamur/pull/682) ([fdf0f33](https://github.com/productdevbook/hamur/commit/fdf0f33759c1b9fb58644f66639b48acf390c387))
  - Suspend, export and delete a site of the CMS - in [#678](https://github.com/productdevbook/hamur/pull/678) ([ebabeb6](https://github.com/productdevbook/hamur/commit/ebabeb6a06cf08625af71cb81e867c51bc1cb0a5))
  - Live preview and edit in place in the CMS admin - in [#676](https://github.com/productdevbook/hamur/pull/676) ([f056746](https://github.com/productdevbook/hamur/commit/f056746596268cc9988a6a5d55f29a36fa18b840))
  - Remove the location and other metadata from files uploaded to the CMS - in [#677](https://github.com/productdevbook/hamur/pull/677) ([3cc2e61](https://github.com/productdevbook/hamur/commit/3cc2e6192bf123956a57eb0f92bbce28dd452647))
  - A media library in the CMS admin - in [#648](https://github.com/productdevbook/hamur/pull/648) ([178bec5](https://github.com/productdevbook/hamur/commit/178bec5c19f385f87e76351b8a66c7fd87d884ce))
  - A block editor in the CMS admin - in [#649](https://github.com/productdevbook/hamur/pull/649) ([e8c0309](https://github.com/productdevbook/hamur/commit/e8c030972bbe2f113798a8f4897b5c923c18c8e8))
  - Members of a CMS site, moving between sites and the platform role - in [#654](https://github.com/productdevbook/hamur/pull/654) ([6addae7](https://github.com/productdevbook/hamur/commit/6addae7a69be199e798f2193fa1317a9acc7448c))
  - Signup and own domains for the sites of a CMS - in [#650](https://github.com/productdevbook/hamur/pull/650) ([8cea517](https://github.com/productdevbook/hamur/commit/8cea51740777c6281b74372b5a40775139034331))
  - A write API for the CMS, with tokens - in [#644](https://github.com/productdevbook/hamur/pull/644) ([72448c9](https://github.com/productdevbook/hamur/commit/72448c98dc642f81717b3c940298ca52e9583a99))
  - A stable id for CMS webhooks and the addresses an event leaves behind - in [#651](https://github.com/productdevbook/hamur/pull/651) ([6fda3e7](https://github.com/productdevbook/hamur/commit/6fda3e7dc2247f1617e779dea98cb656524cd3ee))
  - CMS webhooks, a rebuild hook and a separate admin deployment - in [#642](https://github.com/productdevbook/hamur/pull/642) ([d8ad005](https://github.com/productdevbook/hamur/commit/d8ad0052f20ff2e349b345907f5496c2b3514284))
  - CMS roles as Cedar policies, invites, and policies a module declares - in [#615](https://github.com/productdevbook/hamur/pull/615) ([2a71373](https://github.com/productdevbook/hamur/commit/2a713737121ec8a8e050517fda09c295e9a32473))
  - Collections made in the CMS admin, a read API for them, and hamur cms pull - in [#616](https://github.com/productdevbook/hamur/pull/616) ([dd4599f](https://github.com/productdevbook/hamur/commit/dd4599f426eb1ab3c2b7d6298368806d89361625))
  - The CMS builds its search index at run time, per tenant and collection - in [#614](https://github.com/productdevbook/hamur/pull/614) ([b46d21c](https://github.com/productdevbook/hamur/commit/b46d21ccaa41c9ea9373eea0b69463835393e799))
  - CMS menus, singletons, redirect rules and redirects on a slug change - in [#612](https://github.com/productdevbook/hamur/pull/612) ([ac4b794](https://github.com/productdevbook/hamur/commit/ac4b794eb4ede077136588b6fa65f94a40973bf4))
  - The CMS serves llms.txt, raw Markdown, its sitemap source and feeds at run time - in [#611](https://github.com/productdevbook/hamur/pull/611) ([d349a38](https://github.com/productdevbook/hamur/commit/d349a387519b8b05e367b0a56a31b53a0eb45dff))
  - The CMS admin shell, lists and forms from schemas - in [#608](https://github.com/productdevbook/hamur/pull/608) ([8a77306](https://github.com/productdevbook/hamur/commit/8a77306ef8892134fd0a284feb4665d5b0f36b02))
  - A module declares the app events it emits with addAppEvents - in [#606](https://github.com/productdevbook/hamur/pull/606) ([eb2a983](https://github.com/productdevbook/hamur/commit/eb2a9831dd9797606177df65031d1d5c37f6d068))
  - Tenancy by rows, the CMS's tenant source, sessions per tenant and the handoff - in [#607](https://github.com/productdevbook/hamur/pull/607) ([39ef5d9](https://github.com/productdevbook/hamur/commit/39ef5d95c303dfface1be8c0ccbcf4a3954a408f))
  - CMS publishing, the guarded write batch, revisions, cms:announce and cms:due - in [#604](https://github.com/productdevbook/hamur/pull/604) ([345d9a4](https://github.com/productdevbook/hamur/commit/345d9a4556ce0698a90594bc51cf31b47491c80e))
  - Mixed collections, files and rows in one collection - in [#603](https://github.com/productdevbook/hamur/pull/603) ([a9c9011](https://github.com/productdevbook/hamur/commit/a9c90110b0ab94fe7a88e7724c8632fd74d31ff0))
  - The CMS needs a shared tag index and refuses isr where it cannot purge - in [#596](https://github.com/productdevbook/hamur/pull/596) ([61befbe](https://github.com/productdevbook/hamur/commit/61befbe790840ea46a7d930673eea5caf1ae744a))
  - The @hamur/cms package, its config, its tables and hamur cms migrate - in [#590](https://github.com/productdevbook/hamur/pull/590) ([3e2b432](https://github.com/productdevbook/hamur/commit/3e2b4324cbba0c9314c9cee3209dd5bcbc372fa6))
- **@hamur/content**:
  - Say who may read a collection - in [#696](https://github.com/productdevbook/hamur/pull/696) ([f14003f](https://github.com/productdevbook/hamur/commit/f14003fc5d960000962697237d2fbc137fc87480))
  - Edit markup in ContentRenderer under preview mode, and an Angular entry for @hamur/content - in [#605](https://github.com/productdevbook/hamur/pull/605) ([55da823](https://github.com/productdevbook/hamur/commit/55da82367257fc2a5ece307c1a25f38775c8c6e6))
  - Database collections in @hamur/content with the request's gates - in [#598](https://github.com/productdevbook/hamur/pull/598) ([63cf5bb](https://github.com/productdevbook/hamur/commit/63cf5bbc1a83dc1c0546d21d68fe984d18edd3a3))
  - A SQL form of the content query engine - in [#588](https://github.com/productdevbook/hamur/pull/588) ([edf910f](https://github.com/productdevbook/hamur/commit/edf910f44b1b059dc66e99cab93b995e95340f05))
- **@hamur/db**:
  - Cap, migrate and check the databases openDatabase opens - in [#702](https://github.com/productdevbook/hamur/pull/702) ([5f61154](https://github.com/productdevbook/hamur/commit/5f61154138801601f9e8285baac8212041c3fe14))
  - openDatabase opens a connection at run time - in [#595](https://github.com/productdevbook/hamur/pull/595) ([988cda1](https://github.com/productdevbook/hamur/commit/988cda1d5673d5f0ca29984f6498f67dbdc0dda5))
  - Refuse app SQL that names a cms_ table - in [#591](https://github.com/productdevbook/hamur/pull/591) ([536fc74](https://github.com/productdevbook/hamur/commit/536fc7481926db1145b809928113b028efa3c351))
- **@hamur/image**:
  - Image sources of a module, signed upload lengths and binary prerendered files - in [#653](https://github.com/productdevbook/hamur/pull/653) ([9841529](https://github.com/productdevbook/hamur/commit/98415295cdff4d6cd5301d569208e066d05212eb))
  - Let an image blob store refuse a key before it is read - in [#586](https://github.com/productdevbook/hamur/pull/586) ([3b48ac2](https://github.com/productdevbook/hamur/commit/3b48ac28e5376db9d578d6318b0ce7fc3cd400af))
- **@hamur/seo**:
  - Check the files a page names, and draw equal social images once ([#640](https://github.com/productdevbook/hamur/issues/640), [#641](https://github.com/productdevbook/hamur/issues/641)) - in [#711](https://github.com/productdevbook/hamur/pull/711) ([c686401](https://github.com/productdevbook/hamur/commit/c6864016b299e9312f826ca948eb6cfa9de97806))
  - Call sitemap sources in process with the request's event - in [#593](https://github.com/productdevbook/hamur/pull/593) ([e944d7a](https://github.com/productdevbook/hamur/commit/e944d7ac33098522aef9722b4f7b64a530e3e2fa))

### 🐞 Bug Fixes

- Rehearse the next minor release after a breaking commit - in [#658](https://github.com/productdevbook/hamur/pull/658) ([89ba0da](https://github.com/productdevbook/hamur/commit/89ba0daa99dbdf628909ca080964929c0f628631))
- **hamur**:
  - Leave another tenant's session as it is on a read, and five smaller bugs - in [#720](https://github.com/productdevbook/hamur/pull/720) ([47301e2](https://github.com/productdevbook/hamur/commit/47301e226f4c5750791d618ff21f2f33f30f0542))
  - Bound what a YAML alias expands to, and keep an export to what its reader may see - in [#718](https://github.com/productdevbook/hamur/pull/718) ([8c88b8b](https://github.com/productdevbook/hamur/commit/8c88b8ba8d8ce918991b0bf6f387357c66760173))
  - Lose no text at a bold URL, and keep Markdown the same on its way out and back - in [#719](https://github.com/productdevbook/hamur/pull/719) ([4e813f9](https://github.com/productdevbook/hamur/commit/4e813f9eb48d6df579d72057fe9dc2b865a12b78))
  - Render an optional child at the address of its layout, and honour entries in dev and prerender ([#631](https://github.com/productdevbook/hamur/issues/631), [#623](https://github.com/productdevbook/hamur/issues/623), [#624](https://github.com/productdevbook/hamur/issues/624)) - in [#709](https://github.com/productdevbook/hamur/pull/709) ([edb4eb2](https://github.com/productdevbook/hamur/commit/edb4eb2c50db8013e0f115757672011775831782))
  - `ssr: false` runs no page module on the server ([#619](https://github.com/productdevbook/hamur/issues/619)) - in [#712](https://github.com/productdevbook/hamur/pull/712) ([9b8ed81](https://github.com/productdevbook/hamur/commit/9b8ed818adf972808d54cc041d8cb008106eb7e0))
  - Keep a static app without ssr in one document, online and offline ([#617](https://github.com/productdevbook/hamur/issues/617), [#618](https://github.com/productdevbook/hamur/issues/618), [#626](https://github.com/productdevbook/hamur/issues/626)) - in [#708](https://github.com/productdevbook/hamur/pull/708) ([bdccc08](https://github.com/productdevbook/hamur/commit/bdccc08bf45b7367b59b06cac24f8188ba7a611a))
  - Keep system-ui as written, and import the file whose name matches in case ([#627](https://github.com/productdevbook/hamur/issues/627), [#628](https://github.com/productdevbook/hamur/issues/628), [#629](https://github.com/productdevbook/hamur/issues/629)) - in [#707](https://github.com/productdevbook/hamur/pull/707) ([056c9df](https://github.com/productdevbook/hamur/commit/056c9df6a6e9571c6fb507df5d84d2c0b5a53aab))
  - Render components without ssr, know module hooks in typegen, keep alternate links ([#636](https://github.com/productdevbook/hamur/issues/636), [#635](https://github.com/productdevbook/hamur/issues/635), [#620](https://github.com/productdevbook/hamur/issues/620)) - in [#705](https://github.com/productdevbook/hamur/pull/705) ([f0e1d91](https://github.com/productdevbook/hamur/commit/f0e1d915880e55374329bb4a1f03ab5d17cdf7d6))
  - Count the addresses of one IPv6 network as one client in rate limits - in [#695](https://github.com/productdevbook/hamur/pull/695) ([35f13f0](https://github.com/productdevbook/hamur/commit/35f13f0d99a2063a1459e8c5679341a987410425))
  - Wait for the unit store before hamur dev removes its server folder - in [#669](https://github.com/productdevbook/hamur/pull/669) ([83b7ff3](https://github.com/productdevbook/hamur/commit/83b7ff33231b44b54881e69679e3d5b1c87fa36f))
  - Keep unmapped code unmapped in composed source maps and rewrite nested helper calls - in [#670](https://github.com/productdevbook/hamur/pull/670) ([cecdbf5](https://github.com/productdevbook/hamur/commit/cecdbf585cbde9505f458db003c5130d318553b0))
  - Keep server code out of client source maps, and name the source of a compiled file - in [#667](https://github.com/productdevbook/hamur/pull/667) ([7f553e8](https://github.com/productdevbook/hamur/commit/7f553e84d155a2e7fc30f304f882e8e1d810168b))
  - Keep a save made while a new top-level directory gets its watch - in [#659](https://github.com/productdevbook/hamur/pull/659) ([720f509](https://github.com/productdevbook/hamur/commit/720f50917eaeb988a525cd15faa1e7529a1c7540))
  - Escape the slug in the html starter's blog page - in [#646](https://github.com/productdevbook/hamur/pull/646) ([f39db0b](https://github.com/productdevbook/hamur/commit/f39db0b2bb221645bb225d3e202d3f83a11b8022))
  - Module replaces rejects a package.json that is not an object, and the pwa note and migrate skill say only what they do - in [#600](https://github.com/productdevbook/hamur/pull/600) ([41644c4](https://github.com/productdevbook/hamur/commit/41644c4c31617d0991238eef35676645d6fdfeda))
  - Key tenant cache entries by host name, bound tenant lookups to 5 seconds - in [#601](https://github.com/productdevbook/hamur/pull/601) ([4ed35b1](https://github.com/productdevbook/hamur/commit/4ed35b1bf9cea806a3e9fca6a522bf049c01792c))
  - Keep stringifyMarkdown output reading back to the same AST - in [#599](https://github.com/productdevbook/hamur/pull/599) ([6906593](https://github.com/productdevbook/hamur/commit/69065938b95f62a5f3ea103f0ae336725606d2cf))
  - Match site tenants on the request's own host under app.origin - in [#584](https://github.com/productdevbook/hamur/pull/584) ([e0bcee9](https://github.com/productdevbook/hamur/commit/e0bcee952d915c1edef3bf83e0e12f2ac049ceb7))
- **@hamur/auth**: Make the way from 0.3 to 0.4 whole - in [#716](https://github.com/productdevbook/hamur/pull/716) ([0bfe7d7](https://github.com/productdevbook/hamur/commit/0bfe7d7d9ca2e39b1d7e9df5b6c6a9b0dc81f1fa))
- **@hamur/cms**:
  - Keep what is typed, and check a preview as a save - in [#717](https://github.com/productdevbook/hamur/pull/717) ([fd6b235](https://github.com/productdevbook/hamur/commit/fd6b235087079d119cd7f41269b1a5fd28a00828))
  - Keep draft mode on when the preview is reopened at once - in [#681](https://github.com/productdevbook/hamur/pull/681) ([b4f7f6f](https://github.com/productdevbook/hamur/commit/b4f7f6feb34144c8468eea209d340824f0b7ef0b))
  - Keep the member and platform lists of the admin in step, and link the sites list at app.origin - in [#671](https://github.com/productdevbook/hamur/pull/671) ([fcbeb08](https://github.com/productdevbook/hamur/commit/fcbeb0866dd9129de107e3d24a7ed24530f31501))
  - Hide the menu items a CMS member may not read, and two stale states - in [#643](https://github.com/productdevbook/hamur/pull/643) ([4e1737a](https://github.com/productdevbook/hamur/commit/4e1737abe8ad1276b974a3e1a5c006605eae99b1))
- **@hamur/content**: Let a Prose file extend its library's default component - in [#609](https://github.com/productdevbook/hamur/pull/609) ([a6e403f](https://github.com/productdevbook/hamur/commit/a6e403f67a6ed53ecb46ed5e85d14840cc7ec9a7))
- **@hamur/db**: The cms_ table guard reads SQL without false refusals and misses - in [#602](https://github.com/productdevbook/hamur/pull/602) ([75bd602](https://github.com/productdevbook/hamur/commit/75bd602ee79a2f2e2b075804fd294fdb5d2253c1))
- **@hamur/image**: Find images below a renamed assets directory, renew a push subscription of an old key ([#625](https://github.com/productdevbook/hamur/issues/625), [#633](https://github.com/productdevbook/hamur/issues/633)) - in [#706](https://github.com/productdevbook/hamur/pull/706) ([a38db18](https://github.com/productdevbook/hamur/commit/a38db1829876e00e2ac4488ccb336249216b43d1))
- **@hamur/starters**: Limit login attempts in the saas starter - in [#690](https://github.com/productdevbook/hamur/pull/690) ([81e12a9](https://github.com/productdevbook/hamur/commit/81e12a9e323efd07982cd417aff7c1530ba8a6de))

### 🏎 Performance

- **hamur**: Leave out of the client what the app does not use ([#621](https://github.com/productdevbook/hamur/issues/621), [#622](https://github.com/productdevbook/hamur/issues/622)) - in [#715](https://github.com/productdevbook/hamur/pull/715) ([baafcde](https://github.com/productdevbook/hamur/commit/baafcde5f2e60fb8b6ac30f1fc5304fecd8b6802))

### 💅 Refactors

- **hamur**:
  - Load virtual modules from a namespace of their own - in [#666](https://github.com/productdevbook/hamur/pull/666) ([5a22e64](https://github.com/productdevbook/hamur/commit/5a22e64536004337ec27739c4784dfa7642a7aae))
  - Remove the workarounds that Bun 1.5 makes unnecessary - in [#663](https://github.com/productdevbook/hamur/pull/663) ([1f568eb](https://github.com/productdevbook/hamur/commit/1f568eb84289406462df4c89b8ec8e364be5db0f))

### 📖 Documentation

- Explain how a run-time document finds its components - in [#675](https://github.com/productdevbook/hamur/pull/675) ([5a4643f](https://github.com/productdevbook/hamur/commit/5a4643f8467ecf0e03f76cc8446ba3f5ee174b89))
- Drop the early preview notes now that every package is released - in [#582](https://github.com/productdevbook/hamur/pull/582) ([60c9255](https://github.com/productdevbook/hamur/commit/60c9255386967dbc96e88aa3737e98b7f23230bd))
- **@hamur/starters**: A guide to the CMS - in [#691](https://github.com/productdevbook/hamur/pull/691) ([1cba3ff](https://github.com/productdevbook/hamur/commit/1cba3ffc721d7c71818b1825c6dde7cd926c41ce))

The UI libraries have their own release notes: [UI v0.7.0](https://github.com/productdevbook/hamur/releases/tag/ui-v0.7.0).

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.3.3...v0.4.0)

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
