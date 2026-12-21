# Chrome Web Store listing

Copy each part into the matching box in the developer dashboard.

## Store listing tab

**Title and summary** come from the extension itself.

**Category:** News & Weather (or the closest one offered)
**Language:** English

**Description:**

> Catch up on the public Telegram channels you follow without opening them one by one.
>
> Paste in the channels you want to read, choose how far back to go, and click "Get new posts".
>
> • Trending: names and topics that more of your channels mention today than usual
> • Popular: the most-viewed posts, with copies shown once
> • Random and Spotlight: a mix of posts, and each channel's own best
> • Search: look through every post you have loaded, oldest first
> • Suggested: channels that yours often forward posts from
> • Archive a post on archive.ph with one click
> • Several lists, for different topics
> • Download results as a CSV file
>
> HOW IT WORKS
> TRAWL loads the public web pages of the channels you add, the same ones anyone can open in a browser, and only when you click the button. The posts are saved in your browser, on your computer. There is no tracking, no advertising and no server collecting your data. Private channels, groups and chats do not work.
>
> GOOD TO KNOW
> • Trending recognises Latin letters only. Everything else works in any script.
> • Trending needs at least a week of posts and several channels.
> • Only posts that are still publicly available can be loaded.
>
> TRAWL is an unofficial, independent project. It is not affiliated with, endorsed by or sponsored by Telegram.

**Images:** Upload `store-icon.png` (128 x 128), `screenshot-1.png` to `screenshot-5.png` (1280 x 800) and `promo-small.png` (440 x 280). The channels and posts in them are made up.

## Privacy tab

**Single purpose:**

> Lets people read the public Telegram channels they choose in one combined feed.

**Why it needs unlimitedStorage:**

> Posts are saved in IndexedDB on the user's computer so that the feeds and search work on earlier posts. A long list of channels over several weeks can be many thousands of posts, so this prevents the browser from running out of quota or clearing them.

**Why it needs host access to https://t.me/*:**

> t.me is where public Telegram channels publish their web pages. The extension requests the pages of the channels the user has added, when the user clicks "Get new posts" or a channel's name to see its info, and re-requests a single post if its picture link has expired. It is the only host requested. Cookies are not sent with these requests, and the extension does not run on or change any page the user visits.

**Remote code:** No. All code is in the package.

**Data usage:** Tick **Website content**, because the extension saves public posts in the user's browser. Nothing goes to the developer. Tick none of the others, and confirm the three statements below the list (no selling, no unrelated use, no credit decisions).

**Privacy policy URL:** https://gist.github.com/joshdaxelrod/a321878243bbe3a1faec443aff407c5b

(A copy of `privacy-policy.md`. If you change one, change the other, and keep the same address.)

## Test instructions tab

> No login is needed.
>
> 1. Click the extension's icon. The Channels page opens.
> 2. Paste these two public channels into the box and click "Add":
>    guardian
>    france24_en
> 3. Click "Get new posts" at the bottom left. With "How far back" at 1 week this usually takes under a minute.
> 4. Open "Popular", or click a channel on the left to read it.
> 5. "Search", on the far left, searches the posts that were loaded.
>
> "Trending" compares many channels, so with only two it will show nothing. That is expected.

## Distribution tab

**Visibility:** Unlisted
**Price:** Free
