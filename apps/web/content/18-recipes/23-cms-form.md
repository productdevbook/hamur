# A contact form with the CMS

Goal: an editor makes a form in the [admin](/api-reference/cms#the-admin) and puts it on a page, visitors send messages without a script, and each message is kept in the admin and mailed to you. You need a site with [`@hamur/cms`](/api-reference/cms) on a server preset.

1. Add the block to the app, with the entry of your library (`@hamur/cms/react`, `vue`, `svelte` and so on; here html):

@include samples/cms/app/components/content/CmsForm.ts

2. Add `@hamur/mail` if the messages should reach your inbox, and tell Hamur about your proxy if there is one. The limit of five posts a minute is counted by the visitor's address:

@include samples/cms/forms-config.ts

3. Open `/admin/collections`, type `contact` and press "New form". It starts with an email address and a message; add, change and remove fields and press "Save".

4. Open the page that should show it, add the block `CmsForm`, write `contact` in its field "Form" and publish. In Markdown the block is `::cms-form{form="contact"}` with `::` on the next line.

5. On `/admin/settings`, write your address in "Send form messages to".

The messages are under `contact` in the admin, where you mark them done or spam and delete them. They are personal data: admins and editors read them, they go after a year by themselves, and spam after 30 days.

The form is a plain `<form class="cms-form">`, so style it with your own CSS. A browser shows a short page of thanks after the post. For an answer in your own page, send the fields yourself and read the JSON:

@include samples/cms/send-form.sh

See also: [Forms](/api-reference/cms#forms), [Mail](/mail), [Caching](/caching-and-isr).
