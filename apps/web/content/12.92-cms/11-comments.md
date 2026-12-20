# Comments

Visitors comment on your posts, and nothing they write is on the page before you approve it. It works without a script, and it needs a server, so not a static build.

1. Read the comments in a server route. Its answer is cached, and dropped when you approve or delete a comment:

@include samples/cms/comments.ts

2. Hand them to the page in its `load`, `app/pages/[...slug].load.ts`:

@include samples/cms/comments-load.ts

3. Show them with `CmsComments`, from the entry of your library (`@hamur/cms/react`, `vue`, `svelte` and so on; here html). It draws the comments, a form to answer each and the form for a new one:

@include samples/cms/comments-page.ts

4. On `/admin/settings`, under "Comments", choose the collections that take comments and who may write them: signed-in users, or everyone with a name.

5. Write your address in "Send form messages to" there if you want a mail for each comment that waits. It needs `@hamur/mail` in the app.

6. Open `/admin/comments`. The comments that wait are listed first: choose "Approved" or "Spam", or press "Delete".

Someone with an account whose comment you approved is trusted from then on, when the account has a `name` in the file of [`cms.users`](/api-reference/cms#cmsuser-cmsusers): the next ones are shown at once, until you mark one as spam or the account changes its name. After that they wait until you approve one again. Without an account each comment waits, because anyone can write any name.

To close one post, give it the field `comments: false`. Its comments stay on the page and the form is gone.

A comment is text with _emphasis_, **strong** words and links, which search engines are told not to follow. HTML and pictures stay the text they were written as.

When someone asks you to delete what they wrote, open `/admin/comments` and choose "All comments". If they have an account, press "Show all of this account" at one of their comments, which finds those under an earlier name too. If not, type their name in the filter, and check the list first: another guest may have typed the same name. Then press "Delete all shown". Hamur stores neither their email nor their address. If a proxy stands in front of the app, tell Hamur about it as for [forms](/cms/forms), since a sender may post five comments a minute and fifty a day.

The section has the class `cms-comments`, so style it with your own CSS. A sender has at most three comments waiting on one post. Every limit and refusal is in [the reference](/api-reference/cms#comments).
