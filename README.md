# Spotify now playing API

Small Vercel serverless API for Lily's portfolio. It keeps Spotify credentials off the static GitHub Pages site and returns either the currently playing track or the most recently played track.

## Why Vercel is a good fit

Yes: a free Vercel project is a simple way to do this. GitHub Pages cannot safely store a Spotify client secret or refresh token, so the static portfolio calls this API instead. Vercel stores the secrets as environment variables and runs `api/spotify.js` server-side.

## Spotify app setup

1. Create a Spotify app at <https://developer.spotify.com/dashboard>.
2. Add this redirect URI to the app:

   ```text
   http://127.0.0.1:5173/callback
   ```

3. Copy the app's client ID and client secret.
4. Run the helper:

   ```sh
   npm run token
   ```

5. Follow the printed URL and approve access. The helper catches the localhost redirect and prints the refresh token.

The requested scopes are:

- `user-read-currently-playing`
- `user-read-playback-state`
- `user-read-recently-played`

## Local development

Create `.env.local`:

```sh
SPOTIFY_CLIENT_ID=...
SPOTIFY_CLIENT_SECRET=...
SPOTIFY_REFRESH_TOKEN=...
ALLOWED_ORIGIN=http://localhost:8000
```

Then run:

```sh
npm install
npm run dev
```

The API will be available at:

```text
http://127.0.0.1:3000/api/spotify
```

## Deploy to Vercel

Set these Vercel environment variables:

```sh
SPOTIFY_CLIENT_ID=...
SPOTIFY_CLIENT_SECRET=...
SPOTIFY_REFRESH_TOKEN=...
ALLOWED_ORIGIN=https://lilyjge.github.io
```

After deployment, copy your endpoint into the portfolio's listening row:

```html
data-spotify-endpoint="https://your-vercel-project.vercel.app/api/spotify"
```

## Response shape

```json
{
  "ok": true,
  "isPlaying": true,
  "source": "currently-playing",
  "title": "Song title",
  "artist": "Artist",
  "album": "Album",
  "albumImageUrl": "https://...",
  "songUrl": "https://open.spotify.com/track/...",
  "progressMs": 12000,
  "durationMs": 180000
}
```
