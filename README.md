<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/penknife-logo-on-dark.svg">
    <img src="assets/brand/penknife-logo.svg" alt="Penknife" width="280">
  </picture>
</p>

<p align="center"><b>Same customer, same problem, three tickets. Merge them in two clicks.</b><br>A free Zendesk sidebar app that spots duplicate tickets while you work and merges the one you pick, after you've seen exactly what will happen.</p>

<p align="center">
  <a href="#install-it"><b>Install it</b></a> ·
  <a href="https://amancollective.github.io/penknife/demo/">Try the demo</a> ·
  <a href="#what-it-can-see-and-do">What it can see and do</a> ·
  <a href="https://amancollective.github.io/penknife/">Website</a>
</p>

![The Penknife sidebar next to a ticket called "Still can't log in". It lists two likely duplicates from the same customer and one possible duplicate from another customer, each with the reasons it matched and a Review merge button.](docs/example.png)

## What it does

A customer writes in, waits an hour, writes again, then replies to an old thread. Now three agents are answering the same problem in three places.

Penknife sits in the ticket sidebar and catches that while you work.

- **Spots duplicates.** When you open a ticket, it looks at other tickets that aren't closed yet from the same customer, and tickets from anyone that share its key words, from the last 14 days.
- **Says why each one matched.** "Same customer · Both mention signing in and password · 2 hours apart." It knows that log in, login and sign in mean the same thing, and so do a few other common pairs, like invoice and receipt.
- **Merges only when you say so.** Review merge shows which ticket will close, which stays open and the note added to each. You can edit the notes, keep the other ticket open instead, and choose whether the customer sees the notes. Nothing changes until you press Merge.
- **No keys, no server, nothing to pay.** It runs inside Zendesk as you, with your permissions, and talks only to your own Zendesk.

You can [try it with pretend tickets](https://amancollective.github.io/penknife/demo/) before installing anything.

## Install it

You need to be a Zendesk admin. It takes about two minutes.

1. Download **[penknife-zendesk.zip](https://amancollective.github.io/penknife/penknife-zendesk.zip)**. Keep it zipped.
2. In Zendesk, open **Admin Center**, click **Apps and integrations** in the sidebar, then **Apps > Zendesk Support apps**.
3. Click **Upload App**. Name it Penknife, choose the zip and click **Save**. Confirm that you want to upload it.
4. Click **Install** when Zendesk asks. You can limit it to some roles or groups here, and change the [settings](#settings).
5. Open any ticket. Penknife is in the apps panel on the right. If you don't see it, click the apps icon at the top right of the ticket.

Zendesk only lets some plans upload their own apps. If you don't see **Upload App**, your plan may not include private apps.

To update Penknife later, download the new zip and upload it from Penknife's page in Admin Center.

## How to use it

Open a ticket. Penknife lists what it found, most likely first:

- **Likely:** almost certainly the same problem, often from the same customer.
- **Possible:** worth a look. Turn these off in the settings if you only want the strong matches.

Click a ticket's subject to open it. Click **Review merge** to see the merge before it happens. By default, the ticket you're looking at stays open and the other one closes. Pick **The other one** to keep the older ticket instead, for example when it already has the whole story. Then press **Merge**.

Zendesk closes the merged ticket, moves its conversation into the one that stays open, and adds the two notes. **A merge can't be undone**, which is why Penknife always shows the preview first.

## Settings

Change these on Penknife's page in Admin Center, under **Apps > Zendesk Support apps**.

| Setting | What it does | Default |
| --- | --- | --- |
| How many days back to look | Only tickets created in this many days before today are checked. Between 1 and 90. | 14 |
| Only show likely duplicates | Hides the "possible" matches. | Off |

## What it can see and do

Penknife runs inside Zendesk's own app frame, signed in as whoever is using it.

- **It reads** the open ticket, and searches your Zendesk for other tickets that aren't closed. It sees only tickets that person can already see.
- **It changes** tickets only when that person presses **Merge**, and only the two tickets shown in the preview. It uses Zendesk's own merge, so the result is the same as merging by hand.
- **It sends** nothing anywhere except your own Zendesk. There are no keys to enter, no Penknife server and no tracking. The only thing it loads from outside the zip is Zendesk's own app framework script.

## Limits

- **Brand-new tickets can take a minute to show up** in Zendesk's search, so a duplicate created seconds ago may not be listed yet. Click **Check again**.
- **Zendesk doesn't merge every ticket.** Closed tickets can't be merged, and some shared or social media tickets can't either. Penknife shows Zendesk's reason when a merge is refused.
- **Matching is about words, not meaning.** Two tickets about the same problem in completely different words, from different customers, won't be found. Tickets from the same customer within two days are always shown as possible matches, unless you turn those off.
- **Zendesk only for now.** A Freshdesk version is planned.

## Making changes

The zip is built from the files in `src/`. To change it, edit `src/`, then run:

```bash
npm test         # tests run the sidebar against a pretend Zendesk, in Node
npm run build    # makes dist/penknife-zendesk.zip and the website in dist/site
npm run dev      # builds, then serves the demo at http://localhost:4321/demo/
```

Nothing needs installing apart from Node 22. The matching rules are in [`src/lib/similar.js`](src/lib/similar.js) if you want to tune them for your tickets.

## Want help?

Penknife is made by **Aman Dudeja**. If you'd like it set up in your help desk, or a Zendesk or Freshdesk app built for your team, get in touch at **[amandudeja.com](https://amandudeja.com)**.

## Licence

Penknife is released under the [MIT licence](LICENSE). You can use it, change it and share it, including in work for clients, as long as the licence notice stays with the code. We chose MIT so any support team can install it, or adapt it, without a second thought.

The fonts are under the SIL Open Font Licence (see [the fonts folder](src/zendesk/assets/fonts/README.md)). The example tickets and people are made up. Zendesk is a trademark of Zendesk, Inc.; Penknife isn't made or endorsed by Zendesk. The Penknife name and logo identify this project; see [docs/brand.md](docs/brand.md) for how to use them.

## Contributing

Bug reports, ideas and fixes are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).
