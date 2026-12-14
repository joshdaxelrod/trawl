# TRAWL

**T**elegram **R**eader **A**nd **W**atch**L**ist, an unofficial Chrome extension

Turns a list of public Telegram channels into one feed: what is trending, what
is popular, and who posted what first. No Telegram account, Terminal or Python
needed. Works in Chrome and Edge (version 116 or newer).

## Install

1. Unzip `trawl.zip` and put the folder somewhere it can
   stay. If you move or delete it later, the extension stops working.
2. Open `chrome://extensions` (in Edge: `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped folder.
5. Click the extension's icon to open the feed. It may be behind the
   puzzle-piece button; pin it to keep it visible.

**To update:** replace the files in that same folder with the new ones, then
click the reload arrow on the extension's card in `chrome://extensions`. Your
lists and posts are kept. Do not click Remove, because that deletes them.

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
     Each topic shows exactly the posts that contain it. Terms that mostly come
     from the same posts share a card.
   - **Popular**: the most-viewed posts. Copies of a post are shown once, and
     posts with nothing but a channel's signature are left out.
   - **Random**: a random sample.
   - **Spotlight**: each channel's own best posts.
   **Short**, **Medium** and **Full** set how much of each post you see.
4. **Search** looks through every post you have saved, oldest first, to see
   where something started.

To drop a word from Trending, click **Ignore** under it. **Ignored words**, on the
Trending page, has the whole list, where you can add words or take them off again. This only affects Trending; your
posts all stay in the other feeds.

**Suggested**, a tab under Channels, lists the ones yours forward posts from.

## Good to know

- Photos and videos are shown from Telegram's servers, not saved. If a channel
  deletes a post, its text stays here but its pictures may be gone.
- Times are in your own time zone. Point at one to see UTC. Downloads use UTC.
- Only public channels work, and only posts Telegram still shows.
- View counts can be inflated. Treat Popular as a starting point.
- Search matches exact text, not other spellings.
- Trending was tested on German and English channels. It only recognises Latin
  letters, so it stays empty for Russian or Arabic posts, for example. The other
  pages work for every script.
- Trending needs a few days of earlier posts to compare with, so load at least the
  past week if you use it.
- Going back months is slow with many channels, and very busy channels may stop
  before the date you chose. TRAWL tells you which ones.
- Getting new posts every few hours is plenty. Too often, and Telegram may block you.

## Privacy

Your lists and the posts it loads are stored in your browser, on your computer.
The extension only contacts `t.me` and, for pictures and videos, Telegram's file
servers (`telesco.pe`), without your Telegram cookies. Telegram can still see
your IP address and which channels are requested, as it would if you opened the
pages yourself. Removing the extension deletes everything it saved.

TRAWL is unofficial and not affiliated with Telegram.

## For development

`extension/` is the extension itself. `score.js`, `search.js` and `channels.js`
are ports of the Python tool, though `score.js` merges more copies of the same
post than `score.py` does. `trends.js` is a different method
from `trends.py`. Run the tests with
`npm test`, and rebuild the ZIPs with `./build.sh`. `store/` has what the
Chrome Web Store listing needs.
