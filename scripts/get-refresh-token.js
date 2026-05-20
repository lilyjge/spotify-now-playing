const http = require("http");
const readline = require("readline/promises");

const AUTH_ENDPOINT = "https://accounts.spotify.com/authorize";
const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";
const REDIRECT_URI = "http://127.0.0.1:5173/callback";
const SCOPES = [
  "user-read-currently-playing",
  "user-read-playback-state",
  "user-read-recently-played",
];

function makeAuthUrl(clientId) {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    scope: SCOPES.join(" "),
  });

  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

function waitForCode() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, REDIRECT_URI);
      const code = url.searchParams.get("code");
      const error = url.searchParams.get("error");

      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      if (error) {
        res.end(`Spotify authorization failed: ${error}`);
        reject(new Error(error));
      } else if (code) {
        res.end("Authorization received. You can return to the terminal.");
        resolve(code);
      } else {
        res.end("Missing Spotify authorization code.");
      }

      server.close();
    });

    server.listen(5173, "127.0.0.1", () => {
      console.log("Waiting for Spotify redirect on http://127.0.0.1:5173/callback");
    });
  });
}

async function exchangeCode(clientId, clientSecret, code) {
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: REDIRECT_URI,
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
    throw new Error(`Token exchange failed: ${response.status} ${await response.text()}`);
  }

  return response.json();
}

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const clientId = (await rl.question("Spotify client ID: ")).trim();
  const clientSecret = (await rl.question("Spotify client secret: ")).trim();

  console.log("\nOpen this URL and approve access:\n");
  console.log(makeAuthUrl(clientId));
  console.log("");

  const code = await waitForCode();
  const tokens = await exchangeCode(clientId, clientSecret, code);

  console.log("\nAdd these to Vercel:");
  console.log(`SPOTIFY_CLIENT_ID=${clientId}`);
  console.log(`SPOTIFY_CLIENT_SECRET=${clientSecret}`);
  console.log(`SPOTIFY_REFRESH_TOKEN=${tokens.refresh_token}`);

  rl.close();
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
