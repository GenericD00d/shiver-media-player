# Security

## Reporting a problem

**Please do not open a public issue for a security problem.** Use GitHub's private reporting
instead: **Security → Advisories → Report a vulnerability** on
[this repository](https://github.com/GenericD00d/shiver-media-player/security/advisories/new).
That opens a thread only you and the maintainer can see.

If that is not available to you for any reason, open an ordinary issue saying only that you have
something to report and asking for a way to send it, with no details in the issue itself.

Expect a first reply within a week. This is one person's side project.

## What this project handles

The server half runs inside the Sharkord server process, as that server's own user. It:

- fetches the links members paste, and whatever media those links lead to;
- runs yt-dlp and ffmpeg, which it downloads on first load unless the admin provides them;
- holds an optional proxy address, which may carry a username and password, in its settings;
- reads an optional `cookies.txt`, which the admin puts in its `bin` folder.

**No independent security audit has been done.** Its internal reviews are listed under
[Review history](#review-history).

## Trust boundaries

What the plugin does not trust, where it comes in, and what stands in its way. The rules that
enforce each line, and their tests, are in [AGENTS.md](AGENTS.md#rules-that-must-not-break).

| Untrusted | Where it comes in | What guards it |
|---|---|---|
| Links members paste | The `play` action | Full http(s) URLs only, passed to yt-dlp after `--`; only members with `JOIN_VOICE_CHANNELS` and the plugin's **Control playback** permission can play |
| The pages and media those links lead to | yt-dlp and ffmpeg | ffmpeg reads http and https only; resolved media URLs must be http(s); timeouts on resolving and probing |
| Where those requests go | The server's network | Every request goes through the guard (`src/server/proxy.ts`), which resolves each name once, refuses it unless every address is public, and connects only to the address it checked; it wants a password made on each load |
| The binaries it downloads | First load, and `/shiver-update-yt-dlp` | Pinned to a release and a SHA-256 each, checked before anything is written or run; an update must match its release's `SHA2-256SUMS` |
| Members controlling playback | The actions | `JOIN_VOICE_CHANNELS`, and the plugin's **Control playback** permission, which the owner can narrow per role; the update command needs `MANAGE_PLUGINS`; a server-wide cap on simultaneous streams and a per-member rate on plays |
| YouTube's challenge script, which yt-dlp runs to unlock seeking | yt-dlp's JavaScript runtime | The pinned Deno, which yt-dlp starts with no file, network or environment permissions; no other runtime is enabled (`--no-js-runtimes` first) |
| Titles the linked sites report | The player, for every viewer | Invisible and direction-changing marks dropped, controls turned into spaces, capped |

## In scope

- **A link that makes the server read a local file**, or reach anything other than http(s).
- **A link that makes the server reach addresses on its own network**, by any route: redirects,
  playlists, manifests, segments or DNS.
- **Running a binary the plugin didn't mean to**, or one that was changed on the way.
- **Command or option injection** into yt-dlp or ffmpeg.
- **A member controlling another channel's playback**, or acting without the permission.

## Out of scope

- **What the linked sites serve.** The plugin shows the channel what a member chose to play.
- **The admin's own `cookies.txt` and proxy**, which are theirs to choose.
- **Sharkord's own vulnerabilities.** Report those to Sharkord.

## Design decisions worth knowing

- **Everything runs on the server**, so every viewer gets the same frames, and members' own
  connections never reach the linked site.
- **ffmpeg is limited to http and https** (`-protocol_whitelist`), so no link or page can make it
  read a file on the server.
- **Every request goes through one guard.** yt-dlp gets `--proxy` and ffmpeg `-http_proxy`, always,
  pointing at an HTTP proxy the plugin runs on `127.0.0.1` from load. It takes CONNECT and
  absolute-URL requests only, resolves each name once, refuses the request unless every address is
  global unicast (`isPrivateAddress`), and connects to the address it checked, so a second lookup
  can't answer differently. With the admin's proxy set, it goes on through that proxy to the
  checked address. It wants a password made on each load, so other programs on the server can't
  use it as a way in. If it can't start, playback fails rather than run without it.
- **YouTube's JavaScript runs in a sandbox.** To unlock seeking, yt-dlp runs YouTube's player
  code and its own solver. It runs them in a pinned Deno, started by yt-dlp with no `--allow-*`
  permissions, so the script can't read the server's files, reach the network or read the
  environment. Bun, which Sharkord is built on, has no such sandbox, so it isn't used.
- **yt-dlp starts clean.** It gets `--ignore-config` and `--no-plugin-dirs`, so no config file or
  Python plugin in the user's or the system's folders changes what it does, a cache folder inside
  the plugin's `bin`, and an environment of its own: `PATH`, the locale, what Windows needs to start
  a program, and `HOME` set to that cache folder (`ytDlpEnv`). Secrets set for Sharkord don't reach
  it.
- **The binaries are pinned.** yt-dlp is a fixed stable release, its hashes taken from that
  release's own `SHA2-256SUMS`. ffmpeg is a fixed release of `diogomartino/plugin-binaries`, the
  builds Sharkord's own plugins use, which publishes no checksums: its hashes were taken from a
  download when it was pinned, so that pin is trust on first use. A download that doesn't match is
  refused before it is unpacked, made executable or run. `/shiver-update-yt-dlp` takes the latest
  stable yt-dlp only with a matching line in that release's `SHA2-256SUMS`; its signature on that
  file isn't checked yet. Binaries the admin places in `bin`, or on `PATH`, are the admin's.

## Review history

| Date | Review | Fixed in | What it found |
|---|---|---|---|
| 2026-11-13 | Review of the four Shiver repos, internal and LLM-assisted | The standards work; the guard (requests to the server's network); pinned binaries | Requests could reach the server's own network (fixed: the guard); downloaded binaries weren't verified, and yt-dlp came from its nightly channel (fixed: pinned); no cap on streams (fixed); titles kept invisible marks (fixed) |
| 2026-12-04 | Review of the four Shiver repos, internal and LLM-assisted; read only, nothing was run | `cd9bcff`, `6d74c55`, `ce1a083`, `aade8cf`, `55237d5` | YouTube's challenge script ran in Bun with no sandbox; yt-dlp read the user's config and plugin folders and got the whole environment; releases were not signed; rules marked as checked by review had no tests |
