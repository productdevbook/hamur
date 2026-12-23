# Forms

An editor makes a form in the admin and puts it on a page. A visitor needs no script to send it, and each message is kept in the admin and mailed to you. It needs a server, so not a static build.

1. Add the block to the app, with the entry of your library (`@hamur/cms/react`, `vue`, `svelte` and so on; here html):

@include samples/cms/app/components/content/CmsForm.ts

2. Add `@hamur/mail` if the messages should reach your inbox, and tell Hamur about your proxy if there is one. The limits of five posts a minute and fifty a day are counted by the visitor's address. Leave `server.requestIP` out when no proxy stands in front, or a visitor could claim any address:

This configuration writes to the dev outbox. Before building, configure a [production transport](/mail#send-your-first-mail) and declare its variables in `app/env.ts`.

@include samples/cms/forms-config.ts

3. Open `/admin/collections`, type `contact` and press "New form". It starts with an email address and a message; add, change and remove fields and press "Save".

4. Open the page that should show it, add the block `CmsForm`, write `contact` in its field "Form" and publish. In Markdown the block is `::cms-form{form="contact"}` with `::` on the next line.

5. On `/admin/settings`, write your address in "Send form messages to". In an app with tenants it must be the verified email of a member who may read the messages.

The messages are under `contact` in the admin, where you mark them done or spam and delete them. They are personal data: admins and editors read them, they go after a year by themselves, and spam after 30 days. A form holds 10,000: you get a mail at 80 % and one when it is full, and then it takes no more until you delete some.

Translations of a page that name the same form share it, its labels and its messages. For another language make another form and name it in the translation.

The form is a plain `<form class="cms-form">`, so style it with your own CSS. A browser shows a short page of thanks after the post. For an answer in your own page, send the fields yourself and read the JSON:

@include samples/cms/send-form.sh

Every limit and refusal is in [the reference](/api-reference/cms#forms). [Mail](/mail) shows how to send from your domain.
