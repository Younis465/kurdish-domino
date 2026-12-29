# دۆمینۆی کوردی · Kurdish Domino

A real online domino game in Kurdish Sorani. 2–4 players, private rooms, invitations, chat, voice, friends, rankings.

## Put it online

**From GitHub (works from a phone).** In the Cloudflare dashboard open *Workers & Pages -> Create -> Import a repository*,
choose this repository and press **Deploy**. Leave the project name as `kurdish-domino`. Cloudflare then shows your address, like
`https://kurdish-domino.YOUR-ACCOUNT.workers.dev`. It is permanent.

**From a computer** (install Node.js 22 or newer from nodejs.org first):

    npm install
    npx wrangler login
    npm run deploy

## First thing after it is online

**Register your own account first.** The first account ever created is the site owner's: it alone sees
Settings → بەڕێوەبردنی سکاڵاکان, where reported messages arrive and accounts can be blocked.

## Let players sign in with Google

Players can always register with a name and password. The Google button appears once you add your own Google keys (free):

1. At console.cloud.google.com create a project, then set up the Google sign-in (OAuth) screen: choose *External*, and publish it.
2. Create an *OAuth client ID* of type *Web application*. As the authorised redirect address enter your game's address followed by `/api/google/done`,
   for example `https://kurdish-domino.YOUR-ACCOUNT.workers.dev/api/google/done`.
3. In Cloudflare open the game's *Settings -> Variables and Secrets* and add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, both as type *Secret*.

## Let new accounts be confirmed by Gmail

Once this is on, a new account needs a 6-digit code sent to the player's Gmail address. Older accounts are asked to add theirs, and must do so once the first code has really been delivered (so a wrong password here cannot lock everyone out).

1. Use a Gmail account made just for the game, because players see its address. Turn on 2-Step Verification for it.
2. Open myaccount.google.com/apppasswords and create an app password.
3. In Cloudflare open the game's *Settings -> Variables and Secrets* and add `GMAIL_USER` (the address) and `GMAIL_APP_PASSWORD`, both as type *Secret*.

To switch it off again, delete the two secrets.

## Update it

Change the files, then either commit to GitHub (Cloudflare republishes by itself) or run `npm run deploy`.
Accounts, scores and matches in progress are kept. Never delete the `migrations` lines in `wrangler.jsonc`, or rename the `Hub` class: the database hangs on them.

| To change | Edit |
| --- | --- |
| Any text, in any language | `public/js/i18n.js` |
| Colours and layout | `public/css/app.css` |
| Characters, carpets, tiles, tea house | `public/js/art.js` |
| Rules and scoring | `src/engine.js` |
| Dama: rules · board | `src/dama.js` · `public/js/damaboard.js` |
| Computer opponents | `src/bot.js` |
| Accounts, rooms, friends, rankings | `src/hub.js` |
| Coins: prices, stakes, rewards, daily gift | `public/js/prices.js` |
| Game music | replace `public/audio/music.mp3` with a file you have the rights to |
| YouTube track | `YT` in `public/js/sound.js` |

## Test it

`npm test` checks the rules, the table layout, and plays complete matches between separate accounts, including a server crash mid-match.
`npm run dev` runs it on your own computer.

## How it is built

`src/worker.js` serves the pages. `src/hub.js` is one Cloudflare Durable Object with a built-in SQLite database; it makes every game decision, and phones are only ever sent their own tiles. Passwords are stored as salted PBKDF2 hashes. Voice goes directly between phones (WebRTC, public STUN servers), and through the server where the network does not allow that. Coins exist only inside the game.

Fonts: Vazirmatn and Aref Ruqaa, SIL Open Font License. Music, sounds and artwork were made for this game.
