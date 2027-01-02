# nomi

[日本語](README.md)

Full-text search for Nostr kind 1 (regular notes) that runs on a single Umbrel Home. It uses [Quickwit](https://github.com/quickwit-oss/quickwit) 0.9.3 and is served as a [NIP-50](https://github.com/nostr-protocol/nips/blob/master/50.md) search relay.

**Public relay:** try it at [search.ocknamo.com](https://search.ocknamo.com/?lang=en) before installing. In a Nostr client, register `wss://search.ocknamo.com` as a search relay.

The linked files under `eval/` are in Japanese.

```
Nostr relays ─→ nomi (ingest) ─┬→ raw data: zstd-compressed JSONL ─(reindex)─┐
                               ├→ Quickwit (BM25) ←──────────────────────────┘
                               └→ Pebble: seen IDs, deletions, checkpoints
Browser, Nostr clients ←NIP-50→ nomi (Adapter) ←── Quickwit, Pebble
```

The raw data is the notes stored exactly as they were received. The index can be rebuilt from it.

When an update changes the fields of the index, nomi builds a new index from the raw data while it keeps searching the current one, and then swaps them. Nothing is collected from the relays again. This needs free disk space of about 1.2 times the current index plus 15 GB. If there is not enough, it does not start, and says so on the page.

Ingestion and the Adapter run in one process, because only one process at a time can open Pebble.

## Using it on Umbrel

This repository doubles as an Umbrel community app store. Add `https://github.com/ocknamo/nomi` under "Community App Stores" in the App Store, then install nomi. It needs umbrelOS 2.1.0 or later, because the app proxy in earlier versions lets differently encoded paths slip past the login that protects the settings.

- Opening the app shows the search page. The pages are in English or Japanese, following your browser, and a link at the bottom switches between them. In a Nostr client, register `ws://umbrel.local:7777` as a search relay. You can copy the URL for the address you are currently using from the page.
- There is no login, because Nostr clients cannot log in to umbrelOS. **Anyone on the same LAN can search.** Writes are not accepted.
- At first it collects up to one million past notes (about 1 GB). You can change the number and the relays under “Collection status” on the page. Only changing the settings requires the umbrelOS login.
- To use it outside your LAN by yourself, connect through Tailscale. To open it to everyone, follow the next section.

For backups, choose an external drive under Settings > Backups in umbrelOS. Only the received notes (the raw data) are backed up. The index and Pebble are left out, and are rebuilt from the raw data automatically the first time the app starts after a restore. The page works meanwhile, but some notes will be missing from the results.

### Publishing it

Use your own domain and a Cloudflare account, and publish through a Cloudflare Tunnel. You do not need to touch your router, and your home IP address stays hidden.

1. Fill in “Contact” on the settings page and save. It appears at the bottom of the search page and in the relay information (NIP-11).
2. Install "Cloudflare Tunnel" from the Umbrel App Store and register your tunnel token as described in [this guide](https://github.com/Radiokot/umbrel-cloudflared/wiki/How-to-set-up-Cloudflare-Tunnel-on-your-Umbrel).
3. In the Cloudflare dashboard, add the hostname to publish (for example `search.example.com`) and point it to `http://umbrel.local:7777`.
4. Check that `https://search.example.com` shows the search page, and that `https://search.example.com/settings/` does not open the settings.

In Nostr clients, register `wss://search.example.com`. Because it is `wss://`, web clients can use it too.

- **Preview in English:** share `https://search.example.com/?lang=en` to get the title and the image in English.
- **If you use a WAF:** when it only lets certain paths through, also allow `/og.png`, the image shown when someone shares a link, and paths starting with `/zap/` if you use the Zap button. When it only lets certain methods through, allow `OPTIONS` as well as `GET`: clients running on other websites use it before they read the relay information.
- **The settings cannot be changed from outside.** On top of the Umbrel login, nomi itself refuses requests that came through Cloudflare. The names of the relays, the target number of notes, and the free disk space are not shown to outside visitors either.
- **Under load:** at most four searches run at once, and a search that has waited three seconds for its turn is refused. One connection may have ten searches pending. One visitor (one /64 for IPv6) may hold ten connections, run two searches at a time, and make five queries to Quickwit per second.
- **Images:** off by default, so image URLs are shown as links. If you set `NOMI_IMAGE_OPTIMIZER`, results show images shrunk by [nostr-image-optimizer](https://github.com/ocknamo/nostr-image-optimizer), and only those. Originals are never loaded directly. Images that the optimizer cannot fetch, and GIFs, stay links. The optimizer does see the IP address of the person viewing the images. Unticking “Show images” stops them from loading.
- **Zaps:** if the contact is an npub, the top page of the published site shows a “Support with a Zap” button. Zaps go to the Lightning address in that npub's profile. The screen is [anyzap](https://github.com/Lokuyow/anyzap). Nothing is loaded until the button is pressed; then the visitor's browser connects to relays and to the server of the recipient's wallet.
- **If someone asks you to remove a note:** put a link to the note, or the author's npub, under “Notes and authors to hide” in the settings. This does not delete anything from your stored data.
- Search terms are not logged, except when a search fails. Cloudflare is in a position to see the traffic.

## Running it with Docker

```sh
docker compose up -d --build
```

The search page opens at `http://<host>:7777`. Unlike on Umbrel, changing the settings does not require a login, so use it on a LAN you trust. The settings open only for hosts that are reached locally: IP addresses, `localhost`, names without a dot, and names ending in `.local`, `.lan`, `.home.arpa`, `.ts.net` and so on. If you put a public domain in front and want to change the settings through it, list that host in `NOMI_ALLOWED_HOSTS`. You can also search from the command line.

```sh
nak req -k 1 --search bitcoin ws://localhost:7777 </dev/null
```

Write the configuration in `.env`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `NOMI_RELAYS` | `wss://yabu.me,wss://x.kojira.io` | Relays to collect from. A choice made on the page takes precedence |
| `NOMI_BACKFILL` | `0` | Go back in time until the index holds this many notes, while serving searches. A choice made on the page takes precedence |
| `NOMI_IMAGE_OPTIMIZER` | (empty) | Server that shrinks and relays images. A URL that starts with `https://` and ends with `/`. Empty means no images |
| `NOMI_BIND` | `0.0.0.0` | Address to listen on. Use `127.0.0.1` for this machine only |
| `NOMI_ALLOWED_HOSTS` | (empty) | More hosts that may open the settings, separated by commas. Needed to change the settings through a public domain |
| `NOMI_TOKENIZER` | `bigram` | `unicode_segmenter` is the alternative. Run `reindex` after changing it |

With a value such as `NOMI_BACKFILL=10000000`, past notes are collected without interrupting searches. Below 20 GB of free disk space it stops going back, but keeps collecting new notes. Below 2 GB it stops collecting new notes too, and only serves searches. Once 3 GB is free again, it resumes by itself, starting with what it missed. Candidate relays are listed in [eval/sources.md](eval/sources.md).

To go easy on the relays, it connects as follows.

- One connection per relay. Subscribing to new notes, filling gaps after downtime, and going back in time all share it.
- When going back, it rests at least one second after each page of up to 1,000 notes. If a relay took longer to answer, it rests for as long as the answer took. Three relays give about 700 to 1,000 notes per second.
- When a request is refused, it stays connected and waits at least one minute. While refusals continue, the wait doubles, up to 30 minutes.
- When disconnected, it reconnects after a wait that doubles from 5 seconds up to 15 minutes, and continues where it stopped.
- When it finds an unnatural gap while going back, it fetches that period again to make sure. Relays occasionally return an odd page, and this keeps nomi from skipping a period because of one ([background](eval/sources.md)).

`docker compose exec nomi /nomi bench` measures the search speed. It can run while `serve` is running.

Stop `serve` before running these commands.

```sh
docker compose stop nomi
docker compose run --rm nomi backfill -count 1000000   # Go back and add this many kind 1 notes. Resumes if interrupted
docker compose run --rm -T nomi import < events.jsonl  # JSONL from nosdump and similar tools
docker compose run --rm nomi reindex                   # Rebuild the index from the raw data (-kv also restores Pebble)
docker compose run --rm nomi status                    # Number of notes, and the period covered for each relay
docker compose run --rm nomi purge                     # Remove deleted notes from Quickwit (done weekly while serving)
docker compose start nomi
```

Deletions (kind 5) are not collected when going back. They are heavy on the relays and hardly affected the notes collected ([details](eval/sources.md)). Deletions that arrive live, or during downtime, are collected.

## Writing a search

The same syntax works on the search page and from Nostr clients. It is also under “Search tips” on the search page.

| Example | Meaning |
| --- | --- |
| `coffee morning` | Contains both words |
| `zap` | Matches from the start of a word (`zaps` is found too) |
| `#nostr` | Write hashtags as they are |
| `voce` | Accents are optional (`você` is found too) |
| `cat protocol:nostr` | Leaves out notes bridged from other networks (`bridged:false` does the same) |
| `cat protocol:activitypub` | Only notes bridged from Mastodon and the like. Also `atproto` (Bluesky), `rss` and `web` |

- OR, excluding words (`-`) and exact phrases in quotes are not supported. Quotes are ignored.
- Other `key:value` pairs, such as `language:ja`, are ignored.
- A search can be up to 256 bytes long.
- Choose the time, author and number of notes on the search page, or with `since`, `until`, `authors` and `limit` (up to 100) in the filter.

## How search works

- URLs and `nostr:` references are removed from the text, which is then normalized with NFKC and lowercased. Search terms get the same treatment.
- Accents on Latin and Greek letters are ignored. If you type them, notes with the same accents come first, because they can make a different word (Spanish `año` and Portuguese `ano`). Japanese voiced sound marks still count.
- Terms in Chinese characters are first searched as typed. If there are not enough notes, those written in the other form, simplified or traditional, are added at the end (`比特币` and `比特幣`).
- Terms separated by spaces are combined with AND. Japanese matches anywhere in the text. Terms in Latin letters or digits match from the start of a word, so `ai` does not match `said`.
- Two or more characters are ranked by relevance. A single character returns the newest notes first.
- Deleted (NIP-09) and expired (NIP-40) notes are left out.
- Of notes with the same text, only the oldest is returned. Notes that differ only in a link count as different notes.
- One search returns at most ten notes per author. There is no such limit when you filter by `authors`.
- The search page leaves out notes bridged from other networks (NIP-48) unless you untick “Hide bridged notes”. From a Nostr client, add `protocol:nostr` to the search terms to leave them out. `protocol:` is the same syntax as on the Ditto relay. A setting leaves them out for everyone.
- Repeated notes appear only when there are not enough other notes. These are the third and later notes by the same author that differ only in digits, such as time signals, and the third and later copies of the same text of 15 characters or more. Filtering by `authors` turns this off.
- A REQ without `search`, a filter that combines search with tags, and writes are refused.

## Choosing the tokenizer (Phase 1)

We compared the options on 970,000 real notes and 50 search terms, and chose character bigrams (`bigram`). See [eval/phase1.md](eval/phase1.md) for details.

| Method | Recall | Precision (index only) | Index size | p95 |
| --- | --- | --- | --- | --- |
| `unicode_segmenter` | 89.0% | 99.5% | 384 B/note | 63 ms |
| `bigram` | 100.0% | 94.2% | 399 B/note | 73 ms |

- `unicode_segmenter` misses katakana compounds. Recall is 6% for コイン (coin) and 36% for ライトニング (lightning).
- The Adapter checks the text itself and drops the false hits of `bigram`.
- `bigram` can search for a single character too. A space is added to the end of each text when indexing, and the search uses a prefix match.

## Measurements with ten million notes (Phase 2)

With about ten million kind 1 notes, it met the criteria both on an actual Umbrel Home and on a cloud VM with four cores and up to 8 GB of memory for Quickwit. The Umbrel Home also meets them with 100 million notes. See [eval/phase2.md](eval/phase2.md) for details.

| Item | Criterion | Umbrel Home, 100M | Umbrel Home, 10M | Cloud VM, 10M |
| --- | --- | --- | --- | --- |
| p95 (first pass) | 1 s or less | 393 ms | 96 ms | 76 ms |
| p95 (later passes) | 1 s or less | 25 ms | 26 ms | 23 ms |
| Index size | - | 629 B/note | 515 B/note | 498 B/note |
| Total size per note | 7 KB or less | about 0.9 KB (estimate) | - | about 0.8 KB |

## Not there yet

The full list of what comes next is in [TODO.md](TODO.md) (in Japanese).

- Filling gaps with NIP-77. For now it goes back using `REQ`
- Alerts when something goes wrong. Delays in collection and the free disk space are shown under “Collection status” on the search page
- A test with the target of 200 million notes. The largest measured so far is 100 million

## Development

```sh
go test ./...
quickwit run &   # Start 0.9.3 separately
NOMI_RELAYS=wss://yabu.me go run . serve
```

Every push makes GitHub Actions run the tests and build the image ([image.yml](.github/workflows/image.yml)).

To release a new version, raise the version in `ocknamo-nomi/umbrel-app.yml` and `ocknamo-nomi/docker-compose.yml`, write the `releaseNotes`, and merge the pull request into `main`. The tag and the release notes are then created automatically.

Umbrel offers the update as soon as the change reaches `main`. If the image does not exist by then, apps that update stop and stay down. The image is therefore published when a branch with a new version is pushed. `main` accepts only pull requests whose `build` check has succeeded, merged by squash or rebase.

Texts on the pages carry both languages, written as `[[日本語||English]]` ([lang.go](lang.go)). In the scripts, write `tr("日本語", "English")`.

Umbrel can hold its texts in one language only, so `description` and `releaseNotes` carry English below the Japanese. When you change README.md, update this file too.

## License

[MIT](LICENSE). The table of simplified and traditional characters (`third_party/opencc`) is rearranged from [OpenCC](https://github.com/BYVoid/OpenCC) (Apache License 2.0). The Zap screen (`web/zap`) is [anyzap](https://github.com/Lokuyow/anyzap) (MIT).
