# Changelog

Entries up to 0.0.6 were reconstructed from the commit history on 2026-11-13.

## 0.0.11 (2026-12-20)

### Changed

- **Needs Sharkord 0.0.35 or newer.** Sharkord 0.0.35 moved plugins to SDK version 3 and refuses
  any plugin built for another version, so 0.0.10 no longer loads there, and 0.0.11 doesn't load on
  0.0.34 or older. Built and tested against Sharkord 0.0.35's SDK (`scripts/setup.ts`).
- Who can control playback is now the plugin's own **Control playback** permission, open to
  everyone by default, on top of `JOIN_VOICE_CHANNELS` as before. SDK 3 dropped per-role overrides
  on a plugin's actions, so an owner who had narrowed playback to some roles needs to set that again
  on this permission. Sharkord 0.0.35 drops those old overrides and turns off any plugin that had
  one, so such a server has to enable the plugin again too.
- `/shiver-update-yt-dlp` needs `MANAGE_PLUGINS`, and an owner can no longer open it to other roles.

## 0.0.10 (2026-12-13)

### Changed

- Built and tested against Sharkord 0.0.33's plugin SDK (`scripts/setup.ts`). The SDK is still
  version 2 and only gained features, so 0.0.9 keeps working on 0.0.30 to 0.0.33.

### Fixed

- yt-dlp is now 2026.12.06. The pinned 2026.10.26 could no longer solve YouTube's challenge, so
  YouTube links played but couldn't seek or resume. Servers that ran `/shiver-update-yt-dlp` since
  already have a newer one.

### Security

- YouTube's challenge script, which yt-dlp runs so videos can seek, now runs in a pinned Deno with no
  access to the server's files, network or environment, instead of the Sharkord executable acting
  as Bun, which has no sandbox. The plugin downloads Deno 2.9.8 on first load, checked against its
  SHA-256 like yt-dlp and ffmpeg.
- yt-dlp no longer reads config files or Python plugins from the server's folders, keeps its cache
  in the plugin's `bin` folder, and starts with only the environment it needs, so secrets set for
  Sharkord don't reach it.

## 0.0.9 (2026-11-14)

### Fixed

- Seeking and resuming YouTube videos work: the picture comes back within a second or two. ffmpeg
  reached the new position by reading through everything before it, which YouTube serves at about
  playback speed, so a seek a minute in sat on "Loading" for minutes. It now fetches in 10 MB
  ranges and jumps straight there. Found on a test server; 0.0.8's fix alone wasn't enough.
- The picture no longer freezes for seconds at a time. Keyframes went out as one burst of a few
  hundred packets, which could overflow the server's receiving socket, and a lost packet froze
  viewers until the next keyframe. Keyframes are now capped at a fifth of a second of the bitrate.
- Playback works on a Windows server, which refused ffmpeg's packets addressed to `0.0.0.0`.

## 0.0.8 (2026-11-14)

### Fixed

- YouTube videos can be seeked, paused and resumed again. yt-dlp needs a JavaScript runtime for
  YouTube's challenge and was looking for `bun` on the server's PATH, which a Sharkord server
  rarely has, so it warned "No supported JavaScript runtime could be found" and got links that
  play from the start but refuse the requests a seek makes. It now runs the challenge with the
  Sharkord executable itself, as Bun.

## 0.0.7 (2026-11-13)

### Added

- A **Simultaneous streams** setting (default 3), and a limit of 6 videos a minute per member.

### Security

- Links can no longer make the server reach its own network. Every request yt-dlp and ffmpeg make,
  redirects, playlists and segments included, goes through a guard that refuses loopback, private,
  link-local and other non-public addresses, and connects only to the address it checked. A refused
  link stops with a message saying so. With a proxy set, the guard looks names up itself and hands
  the proxy the address, so `socks5h://` now behaves like `socks5://`.
- yt-dlp and ffmpeg are downloaded from fixed releases and checked against their SHA-256 before they
  run; a file that doesn't match is refused. yt-dlp now comes from its stable releases (2026.10.26)
  rather than nightly builds, and `/shiver-update-yt-dlp` takes the latest stable one only when it
  matches that release's own `SHA2-256SUMS`.
- Titles from the linked sites lose invisible and direction-changing marks before viewers see them.
- `scripts/setup.ts` builds against Sharkord's v0.0.30 release and a pinned builder, not whatever
  their main branches hold.

### Changed

- `bun audit` runs weekly as well as on every push, in its own workflow (`.github/workflows/audit.yml`), so a new advisory shows up even when nothing is pushed.
- The docs follow the Shiver standard ([docs/standards.md](docs/standards.md)): AGENTS.md,
  ARCHITECTURE.md, SECURITY.md, RELEASING.md and docs/decisions.md are new. CI checks the docs, the
  versions, the tests, the dependencies and the types.
- `bun run publish` publishes a release, as in the temp-share plugin.

## 0.0.6 (2026-11-10)

### Changed

- The way of fetching YouTube links that worked is remembered, so later plays skip the failed try.

## 0.0.5 (2026-11-10)

### Fixed

- A YouTube 403 is retried once with a fresh link, and then without the JS challenge, which picks a
  client whose links work. yt-dlp's warnings go to the plugin's log.

## 0.0.4 (2026-11-10)

### Added

- An optional HTTP or SOCKS5 proxy setting, for sites that block the server's address.

### Fixed

- The ffmpeg download on Windows.

## 0.0.3 (2026-11-10)

### Added

- The watch-together button in the top bar, while viewing the call.

## 0.0.2 (2026-11-10)

### Changed

- The plugin downloads its own yt-dlp and ffmpeg, instead of using outdated system ones.

## 0.0.1 (2026-11-10)

- The first release: watch videos together in a Sharkord voice channel.
