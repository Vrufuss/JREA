// Run after changing the app:            node tools/build.mjs
// Run to load a new scored dataset too:  node tools/build.mjs path/to/data.json
//
// Splits the dataset into a small file that is enough to show the app and a larger one with the
// text of each episode, makes the search file from that text, then stamps version hashes so
// installed phones pick up the change.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pack } from '../search.js';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const write = (path, text) => writeFileSync(new URL(path, root), text);
const hash = paths => {
  const h = createHash('sha256');
  for (const path of paths) h.update(read(path));
  return h.digest('hex').slice(0, 12);
};
const stamp = (path, pattern, value) => {
  const text = read(path).toString();
  if (!pattern.test(text)) throw new Error(`No version to update in ${path}`);
  write(path, text.replace(pattern, (_, before, after) => before + value + after));
};

const source = process.argv[2];
if (source) {
  const { generated, topics, episodes } = JSON.parse(readFileSync(source, 'utf8'));
  const details = {};
  const core = episodes.map(({ sections, keywords, youtube, spotify, ...episode }) => {
    details[episode.n] = { k: keywords, s: sections };
    // The app builds Spotify search links itself, so keep only direct ones.
    if (spotify && !spotify.includes('/search/')) episode.spotify = spotify;
    return episode;
  });
  write('data/core.json', JSON.stringify({ generated, topics, episodes: core }));
  write('data/details.json', JSON.stringify(details));
  console.log(`${core.length} episodes, ${topics.length} topics`);
}

// The app never loads the full text, only this smaller copy, which is ready to search.
const rundowns = JSON.parse(read('data/rundowns.json')).episodes;
const details = Object.entries(JSON.parse(read('data/details.json'))).filter(([, { s }]) => s);
write('data/search.json', JSON.stringify(Object.fromEntries(details.map(([n, text]) => [n, pack(text, rundowns[n])]))));

// An episode without keywords or a rundown still works: its card shows the description instead.
const scored = JSON.parse(read('data/core.json')).episodes.filter(({ status }) => !status);
const keywords = JSON.parse(read('data/keywords.json'));
const bare = scored.filter(({ n }) => !keywords[n] || !rundowns[n]).map(({ n }) => n);
if (bare.length) console.warn(`No keywords or rundown for: ${bare.join(', ')}`);

stamp('index.html', /(<meta name="data-version" content=")[^"]*(")/, hash(['data/core.json', 'data/search.json', 'data/keywords.json', 'data/rundowns.json', 'data/definitions.json']));
const shell = [...read('sw.js').toString().match(/const SHELL = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)]
  .map(match => (match[1] === './' ? 'index.html' : match[1]));
stamp('sw.js', /(const VERSION = ')[^']*(')/, hash(shell));
