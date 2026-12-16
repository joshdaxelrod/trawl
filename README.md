# TRAWL

**T**elegram **R**eader **A**nd **W**atch**L**ist, an unofficial Chrome extension

Turn a list of Telegram channels into a browsable feed of what's posting,
what's popular, and what's spreading without opening the Telegram app.
No Telegram account, Terminal or Python needed.

**[Install TRAWL from the Chrome Web Store](https://chromewebstore.google.com/detail/trawl/ekllckalekieklhnmhijikdgbagbopgg)** · works in Chrome and Edge (version 116 or newer)

<img src="store/screenshot-1.png" width="700" alt="TRAWL feed">

## Why this exists

As a disinformation reporter, I'm constantly scanning social media for
viral claims. And yet, time and again, I default to X. I mean yes,
there's a lot of disinformation on X, but that's not why. It's because
(for all its faults) X presents a clean, readable, scrollable feed of
posts. For me, that makes it incredibly easy to monitor.

Enter Telegram. No main feed, just channels. To monitor, you have to know
what channels you're looking at, go into each one individually, read
that channel's feed, exit, and repeat. It's maddening and not a useful
way to monitor.

Instead, I wanted to be able to scroll a searchable, X-like feed of
Telegram posts and quickly see which posts are most popular and which
topics are trending.

This tool is especially nice because you don't even need a Telegram
account, let alone API access or developer credentials. If you give it
the channel names, the tool will scrape directly from that channel's
public webpage (`t.me/s/channelname`) and read what's posted there.
Everything is saved locally to your machine, which makes archival easier
and keeps your data secure.

But, crucially: this tool is only as effective as the channels you give
it to look at. So spend some time developing a good list of channels
you'd like to monitor — more tips on how to do that in
[Finding channels to monitor](#finding-channels-to-monitor).

Happy monitoring!

## Use

The **Guide** button walks you through all of this in the extension itself.

1. Under **Channels**, paste in your channels and click **Add**. You can keep
   several lists; they appear as tabs above your channels.
2. Click **Get new posts** and keep the tab open until it finishes. The first time
   can take a while with a long list. **How far back**, above the button, sets
   the time frame: 1 day up to 90 days, or since any date. After that, only
   newer posts are loaded.
3. Click a channel to read it like a chat, or browse the **Feeds**:
   - **Trending**: names, nouns and phrases that at least three times as many
     channels mention in the past 24 hours as on a usual day of the week before.
     This is the one most likely to catch something before it's an obviously
     "popular" post.
   - **Popular**: the most-viewed posts. If the same post got copy-pasted
     across five channels, it's shown once instead of cluttering the page
     five times.
   - **Random**: a random sample, so you're not only ever seeing whatever
     the popularity ranking surfaces.
   - **Spotlight**: each channel's own best posts, so a quiet channel's one
     interesting post of the day shows up next to a busy channel's best post,
     instead of getting buried underneath it.

   **Short**, **Medium** and **Full** set how much of each post you see.
4. **Search** looks through every post you have saved, oldest first, to see
   where something started.

To drop a word from Trending, click **Ignore** under it. **Ignored words**, on the
Trending page, has the whole list, where you can add words or take them off again.

If you're monitoring channels in a language you don't read yourself, Chrome's
built-in translate feature (right-click anywhere on the page → Translate to
English) works on TRAWL's pages the same as on any other website.

## Finding channels to monitor

This tool is only as good as the list you give it — it doesn't discover
anything on its own, it just watches the channels you already know about.
For this tool to be helpful, you'll need to spend a couple hours
developing a good dataset. A few ways I actually build that list:

- **Follow the forwards.** Telegram shows the original source on any
  forwarded message, so once you've loaded a channel, the **Suggested**
  tab under Channels lists the channels your list forwards from most —
  usually the fastest way to map out a wider network from channels you
  already monitor.
- **Search Telegram itself.** Telegram's in-app search can surface
  channels by keyword or topic. Personally, I dislike Telegram search and
  find it hard to find channel names this way.
- **Look for existing research.** Depending on your beat, researchers,
  NGOs, or academic projects sometimes maintain curated, categorized
  channel lists (for extremism, disinformation, election monitoring, and
  so on, in a given country or language). Search for one relevant to your
  beat before building a list from scratch. You can also reach out to
  researchers and ask if they'd consider sharing a dataset! Researchers
  are nice, especially if you're on a similar beat.
- **Watch who officials and outlets link to.** Politicians, movement
  figures, and partisan outlets often plug their own or allied channels
  in posts, bios, or on other platforms.
- **Revisit the list periodically.** Channels go private, get deleted, or
  get replaced by a "backup channel" after a ban.

## Good to know

Being upfront about what this can't do:

- **Public channels only.** There's no public preview page for a private
  group or chat, so there's nothing to load.
- **Search is literal.** It matches exact text, not variant spellings,
  typos, or paraphrases.
- **View counts aren't a verified fact.** They're the only reach signal
  public pages show, and they can be inflated. Treat "Popular" as a
  starting point for your own judgment, not a finding in itself.
- **Trending doesn't work on non-Latin scripts.** It was tested on German
  and English channels and only recognises Latin letters, so it stays
  empty for Russian or Arabic posts, for example. Popular, Random, and
  Spotlight work for every script.
- **Trending needs a few days of earlier posts** to compare with, so load
  at least the past week if you use it.
- **Photos and videos are shown from Telegram's servers, not saved.** If a
  channel deletes a post, its text stays in TRAWL but its pictures may be gone.
- **Going back months is slow** with many channels, and very busy channels
  may stop before the date you chose. TRAWL tells you which ones.
- **Go easy on Telegram.** Getting new posts every few hours is usually
  plenty; once a minute is not. Too often, and Telegram may start
  refusing your requests.
- Times are in your own time zone. Point at one to see UTC. Downloads use UTC.

## Privacy

Your lists and the posts it loads are stored in your browser, on your computer.
The extension only contacts `t.me` and, for pictures and videos, Telegram's file
servers (`telesco.pe`), without your Telegram cookies. Telegram can still see
your IP address and which channels are requested, as it would if you opened the
pages yourself. Removing the extension deletes everything it saved.
Full [privacy policy](store/privacy-policy.md).

TRAWL is unofficial and not affiliated with Telegram.

## Python version

TRAWL started as a set of Python scripts. That version, with its local
database and command-line tools, is still in the
[`python-version`](https://github.com/joshdaxelrod/trawl/tree/python-version) branch.

## For development

`extension/` is the extension itself. Run the tests with `npm test`, and
rebuild the ZIPs with `./build.sh`. `store/` has what the Chrome Web Store
listing needs.

## License

MIT — see [LICENSE](LICENSE).

Disclaimer: built with AI assistance (Claude Opus 5.5), reviewed and tested by me.

## About

Written by [Josh Axelrod](https://josh-axelrod.com), an investigative
reporter and 2023–24 Fulbright Journalism Fellow based in Berlin,
Germany. He covers extremism, disinformation, and technology; his work
has appeared in WIRED, Mother Jones, Deutsche Welle, Die Zeit, The Daily
Beast, NPR, and more.
