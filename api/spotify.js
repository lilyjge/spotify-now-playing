const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";
const NOW_PLAYING_ENDPOINT = "https://api.spotify.com/v1/me/player/currently-playing?additional_types=track";
const RECENTLY_PLAYED_ENDPOINT = "https://api.spotify.com/v1/me/player/recently-played?limit=1";

function setCorsHeaders(req, res) {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || "https://lilyjge.github.io";
  const origin = req.headers.origin;
  const isLocalPreview =
    origin &&
    (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:"));

  if (!origin || origin === allowedOrigin || isLocalPreview) {
    res.setHeader("Access-Control-Allow-Origin", origin || allowedOrigin);
  }

  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function json(res, statusCode, body) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function env(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

async function getAccessToken() {
  const credentials = Buffer.from(`${env("SPOTIFY_CLIENT_ID")}:${env("SPOTIFY_CLIENT_SECRET")}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: env("SPOTIFY_REFRESH_TOKEN"),
  });

  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Spotify token request failed: ${response.status} ${details}`);
  }

  const data = await response.json();
  return data.access_token;
}

async function spotifyGet(url, accessToken) {
  return fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

function normalizeTrack(item, options = {}) {
  if (!item) return null;

  const artists = Array.isArray(item.artists)
    ? item.artists.map((artist) => artist.name).filter(Boolean).join(", ")
    : item.show && item.show.publisher;

  const image = item.album && item.album.images && item.album.images[0];
  const externalUrl = item.external_urls && item.external_urls.spotify;

  return {
    ok: true,
    isPlaying: Boolean(options.isPlaying),
    source: options.source,
    title: item.name || "Unknown track",
    artist: artists || "Unknown artist",
    album: item.album ? item.album.name : null,
    albumImageUrl: image ? image.url : null,
    songUrl: externalUrl || null,
    progressMs: Number.isFinite(options.progressMs) ? options.progressMs : null,
    durationMs: Number.isFinite(item.duration_ms) ? item.duration_ms : null,
    playedAt: options.playedAt || null,
  };
}

async function getNowPlaying(accessToken) {
  const response = await spotifyGet(NOW_PLAYING_ENDPOINT, accessToken);

  if (response.status === 204 || response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Spotify currently-playing request failed: ${response.status} ${details}`);
  }

  const data = await response.json();
  if (!data || !data.item) {
    return null;
  }

  return normalizeTrack(data.item, {
    isPlaying: data.is_playing,
    source: "currently-playing",
    progressMs: data.progress_ms,
  });
}

async function getRecentlyPlayed(accessToken) {
  const response = await spotifyGet(RECENTLY_PLAYED_ENDPOINT, accessToken);

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Spotify recently-played request failed: ${response.status} ${details}`);
  }

  const data = await response.json();
  const latest = data.items && data.items[0];
  if (!latest || !latest.track) {
    return { ok: true, isPlaying: false, source: "empty", title: null };
  }

  return normalizeTrack(latest.track, {
    isPlaying: false,
    source: "recently-played",
    playedAt: latest.played_at,
  });
}

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "GET") {
    json(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    const accessToken = await getAccessToken();
    const nowPlaying = await getNowPlaying(accessToken);
    json(res, 200, nowPlaying || (await getRecentlyPlayed(accessToken)));
  } catch (error) {
    console.error(error);
    json(res, 500, { ok: false, error: "Unable to load Spotify status" });
  }
};
