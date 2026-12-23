# JREA

A web app for iPhone that finds Joe Rogan Experience episodes by how much of the conversation is about a topic, and keeps track of the ones you've watched or hidden. Episodes open in Spotify.

## Install on iPhone

1. Open https://vrufuss.github.io/JREA/ in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open JREA from the new icon. After the first load it also works offline.

Install before ticking episodes: the home screen app and Safari keep separate watched and hidden lists. They are stored only on the phone, and the Watched tab can back them up and restore them.

## Run it locally

It is a plain static site with nothing to install:

```
python3 -m http.server 8000
```

## Update it

After changing any app file, run `node tools/build.mjs`. To load a new scored dataset, pass its path:

```
node tools/build.mjs path/to/data.json
```

New episodes also need an entry in `data/keywords.json` and `data/rundowns.json`, which are written by hand; the script lists any that are missing.

Commit everything the script changes. It updates the version stamps that tell installed phones there is something new.

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | The app |
| `search.js` | Finds the episodes for a search and estimates how much of each one covers it |
| `sw.js` | Keeps the app available offline |
| `data/core.json` | Episodes, topics and scores, loaded first |
| `data/search.json` | The words of every section summary, keyword and rundown, loaded in the background. Made by the build script, so don't edit it |
| `data/details.json` | The section summaries behind `data/search.json`. Only the build script reads it |
| `data/keywords.json` | Keywords for each episode, main ones first. The card shows six, the episode page all of them |
| `data/rundowns.json` | `episodes`: what each episode covers, in order. `lists`: hand-checked results for a few keywords |
| `data/definitions.json` | A one-line meaning for each keyword that needs one, by its lower-case singular form (`stem` in `search.js`) |
| `tools/build.mjs` | Splits the dataset, makes the search file and stamps versions |

This is an unofficial fan project and is not connected to the Joe Rogan Experience.
