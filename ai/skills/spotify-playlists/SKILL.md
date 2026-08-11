---
name: spotify-playlists
description: Query authenticated Spotify playlists, retrieve complete paginated track contents, search for exact Spotify track identities, and extend playlists with confirmed track URIs through the Spotify Web API. Use when the user asks Codex to inspect, analyze, compare, curate, query, search for additions to, or add tracks to Spotify playlists and prefers direct API access over the Spotify MCP or UI.
---

# Spotify Playlists

Use `scripts/spotify-playlists` for deterministic OAuth, pagination, search, and playlist additions. Require `curl`, `jq`, `openssl`, and zsh.

## Credentials

Never print, quote, commit, or return authorization codes, access tokens, refresh tokens, client secrets, callback URLs containing codes, or credential-file contents.

Use `SPOTIFY_ENV_FILE` when set. Otherwise use `.env` in the current directory when present, then `~/.env`. Require:

```text
SPOTIFY_CLIENT_ID
SPOTIFY_CLIENT_SECRET
SPOTIFY_REDIRECT_URI=http://127.0.0.1:8888/callback
SPOTIFY_ACCESS_TOKEN
SPOTIFY_REFRESH_TOKEN
```

If authorization is missing or insufficient, run:

```sh
scripts/spotify-playlists authorize
scripts/spotify-playlists exchange
```

The second command privately prompts for the complete callback URL and saves tokens without displaying them. Authorization requests playlist read and modification scopes.

## Query a playlist

Accept a Spotify playlist ID, URI, or URL. Retrieve metadata and every item page:

```sh
scripts/spotify-playlists playlist <playlist-id-or-url>
```

The result is one JSON object with `playlist`, `total`, and `items`. Preserve exact track IDs, artist names, album names, URIs, local-item status, and pagination completeness. Do not claim the playlist is complete unless returned item count equals `total`.

## Search tracks

Search with the title, artist, version, remix, or edit terms supplied by the user:

```sh
scripts/spotify-playlists search '<query>' [limit]
```

Use a limit from 1 to 10; Spotify reduced the search maximum to 10 in February 2026.

Resolve additions to exact Spotify track URIs. Treat remasters, edits, remixes, live recordings, and similarly named artists as distinct. Show the user the proposed title, artist, album, and URI before any write.

## Add tracks

Never mutate a playlist from a vague request or an unresolved search result. Before calling the write command:

1. Query the current playlist and exclude exact URI duplicates.
2. Present the exact ordered additions.
3. Obtain explicit user confirmation for that proposed list and playlist.
4. Run the guarded write with `--confirm`:

```sh
scripts/spotify-playlists add <playlist-id-or-url> <spotify:track:...>... --confirm
```

After writing, the helper queries the playlist again and verifies the added URIs, resulting total, and pagination completeness. Spotify accepts at most 100 URIs per add request; the helper refuses larger proposals so one confirmed operation cannot partially commit across multiple requests.

## Chat-updated proximity map

For requests to update the local playlist proximity map, run `just refresh` from
`~/sewer-run-map`. Refreshes happen on request, not on a background schedule.
The project keeps immutable playlist snapshots and added/removed diffs; use
`just serve` to inspect its interactive graph. Direct ListenBrainz rankings and
inferred shared-neighbor links are different evidence and must stay labeled.

After refreshing, inspect `web/public/map/index.json` and its latest snapshot.
Report added and removed songs, match coverage, and noteworthy new direct
links with directional ranks. Treat missing ListenBrainz neighbors as absent
evidence, not musical isolation. When asked to view the map, start `just serve`
and share its local URL; do not add songs merely because the map suggests them.

The project reads the existing Spotify MCP access token without copying it into
the project. If it has expired, use an authenticated Spotify MCP playlist read
to refresh authorization before retrying. Check the project's complete
paginated track count, not the MCP playlist summary's track count. A map
refresh is read-only and never authorizes playlist additions or removals.

## Boundaries

- Keep operations read-only until the user confirms exact additions.
- Do not remove, reorder, replace, follow, or change playlist details.
- Do not download Spotify content or expose credentials in tool output.
- On HTTP errors, report Spotify's safe `error`, `error_description`, status, and retry guidance without reporting request headers or secrets.
