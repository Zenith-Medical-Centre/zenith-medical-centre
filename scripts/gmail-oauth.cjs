
const { google } = require("googleapis");
const http = require("http");
const crypto = require("crypto");

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

const REDIRECT_URI = "http://localhost:3000/oauth2callback";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("Google OAuth credentials are missing.");
  process.exit(1);
}

const oauth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);

const state = crypto.randomBytes(16).toString("hex");

const authUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: ["https://www.googleapis.com/auth/gmail.send"],
  state,
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT_URI);

  if (url.pathname !== "/oauth2callback") {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  if (url.searchParams.get("state") !== state) {
    res.writeHead(400);
    res.end("Invalid authorisation state.");
    server.close();
    return;
  }

  const error = url.searchParams.get("error");

  if (error) {
    res.writeHead(400);
    res.end("Google authorisation was not completed.");
    console.error("Google authorisation error:", error);
    server.close();
    return;
  }

  const code = url.searchParams.get("code");

  if (!code) {
    res.writeHead(400);
    res.end("No authorisation code received.");
    server.close();
    return;
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);

    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(`
      <h2>Google authorisation successful!</h2>
      <p>You can return to your VS Code terminal.</p>
    `);

    console.log("\nGoogle authorisation successful!");

    if (tokens.refresh_token) {
      console.log("\nYOUR REFRESH TOKEN:\n");
      console.log(tokens.refresh_token);
      console.log("\nSave this securely. Do not share it.");
    } else {
      console.log(
        "\nNo refresh token returned. We may need to authorise again."
      );
    }
  } catch (err) {
    console.error("Token exchange failed:", err.message);
    res.writeHead(500);
    res.end("Unable to complete Google authorisation.");
  } finally {
    server.close();
  }
});

server.listen(3000, () => {
  console.log("OAuth callback server running on port 3000.");
  console.log("\nOpen this Google authorisation link:\n");
  console.log(authUrl);
});
