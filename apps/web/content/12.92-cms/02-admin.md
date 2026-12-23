# The admin

The admin is at `/admin` on your site. Set `cms.admin.path` to move it. It shows each person what their [role](/cms/rights) allows, so an author sees fewer links in its navigation than an admin.

## Write an entry

Open a collection and press "New entry". The fields come from the [schema of the collection](/cms/collections#fields-and-their-forms). A page also has a path, the address visitors open, and a body.

The body is made of blocks: paragraphs, headings, lists, quotes, code, tables, images and [your own components](/cms/components). "Markdown" shows the same text as source. You can edit the source where the server runs on Bun; on other presets it is there to read.

"Save" stores a draft that only members see, and "Publish" makes it public. Once an entry is public, "Save" changes the public page at once ([Publishing](/cms/publishing)). If someone else saved the entry after you opened it, your save is refused, so you never overwrite their work without knowing.

## Write together

The editor says who else has the entry open. The field your caret is in is yours, and so is each one with something you did not save yet: the others read "Ada is editing this" beside it and cannot change it. A field is free again once it is saved and you move on or type nothing for 5 minutes, when you leave the entry, 45 seconds after your connection is lost, and for the next one who wants it after 15 minutes without a save of yours.

Work in different fields at the same time: each of you saves, and the editor takes the fields the other one saved into your form. When somebody changed a field you edited too, the save is refused and your text stays in the form: copy it before "Reload". Where your server cannot keep the list of who is there, the editor shows nobody, and what several typed in a body is joined when each saves ([Who else has an entry open](/api-reference/cms#who-else-has-an-entry-open)).

The body is for everybody at once. You see what the others type and where their carets are, and whoever presses "Save" saves the text of all. "Undo" takes back only what you did yourself. While you edit the Markdown source, the text of the others waits until you close it. The form of a component is for one at a time. If your connection is lost, go on typing: your text is joined with the others' when it is back.

## Media

"Media" holds the pictures, videos, audio and PDF files of the site, in folders. Give a picture its alternative text there once, and every text that shows it without one of its own uses it.

- **Replace** puts a new file in the place of an old one. Every entry that uses it shows the new one.
- **Trash** takes a file off the site at once. The admin says how many entries use it first.
- The place a photo was taken and the camera's serial number are [removed on upload](/api-reference/cms#what-is-removed-from-a-file).

SVG files are refused, since an SVG can hold a script. The admin has no switch for it: a site takes them once `mediaTypes` in `settings` of its `cms_tenants` row lists `image/svg+xml`, which you write with SQL ([The media library](/api-reference/cms#the-media-library)).

In code, `useMedia` gives the URL, size and alternative text of a file that an entry names:

@include samples/cms/covers.ts

## Menus

"Menus" edits the navigation of the site. An item that names an entry follows it when its path changes, and is left out while the entry is not public. Read a menu by its name with [`useMenu`](/api-reference/cms#usemenu):

@include samples/cms/site.ts

## Redirects

When a published entry gets a new path, the old address redirects to it without any work of yours. "Redirects" is for the rest: an address of an old site, or a short link. A redirect never hides a live entry ([Redirects and slug changes](/api-reference/cms#redirects-and-slug-changes)).

## History, trash and the audit log

- "Revisions" in the editor lists every version of an entry, compares two of them, and restores one.
- "Trash" brings an entry back, or deletes it for good.
- "Audit log" says who changed what and when. Admins see it.

## Settings

"Settings" has the theme of the site when the app has several, the time zone that dates and times are picked and shown in, the RSS, Atom and JSON feeds, the [webhooks](/cms/publishing#tell-other-services) and the [export](/cms/service#export-a-site) of the site.

## Themes

List the themes of your app in `cms.themes`, and each site chooses one in its settings. Your layout reads the choice with [`useTenant`](/api-reference/cms#usetenant) as `settings.theme`, as the sample under [Menus](#menus) does. A change shows on cached pages too ([Themes](/api-reference/cms#themes)).

## Add to the admin

An extension gives the admin a field type, a page or a panel of the settings. Name its file in the config:

@include samples/cms/extensions-config.ts

The file says what it adds. Each element is a custom element in a file of its own:

@include samples/cms/extensions/shop.ts

A field of a collection uses the field type by its name, `"x-hamur-cms": "acme-color"` in its JSON Schema. The name has a hyphen, as the path of a page does, so it never meets one of the CMS. The element gets the stored value and gives the new one:

@include samples/cms/extensions/color-field.ts

The page registered by `shop.ts` also needs `extensions/stock-page.ts`:

@include samples/cms/extensions/stock-page.ts

The server still checks every save by the schema. When an element fails, the admin says which extension it belongs to, keeps the value and goes on.

An extension is code of your app, and it can do all that the person who is signed in can. Add only code you trust. A package adds an extension through its module, with the hook [`cms:extensions`](/api-reference/cms#the-hook-cmsextensions). The whole of it is in [Extensions of the admin](/api-reference/cms#extensions-of-the-admin).
