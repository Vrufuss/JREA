# JREA

A web app for iPhone that finds Joe Rogan Experience episodes by how much of the conversation is about a topic, and keeps track of the ones you've watched.

## Install on iPhone

1. Open https://vrufuss.github.io/JREA/ in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open JREA from the new icon. After the first load it also works offline.

Install before ticking episodes: the home screen app and Safari keep separate watched lists. The list is stored only on the phone, and the Watched tab can back it up and restore it.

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

Commit everything the script changes. It updates the version stamps that tell installed phones there is something new.

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | The app |
| `sw.js` | Keeps the app available offline |
| `data/core.json` | Episodes, topics and scores, loaded first |
| `data/details.json` | Keywords and section summaries for search, loaded in the background |
| `tools/build.mjs` | Splits the dataset and stamps versions |

This is an unofficial fan project and is not connected to the Joe Rogan Experience.
