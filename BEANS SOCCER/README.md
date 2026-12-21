# Beans Soccer R1

Extract the ZIP first. The two Windows launchers use Node.js 24, already installed on the development PC. No npm install is needed to play.

* **Start Beans Soccer.cmd** opens a website on this computer at http://127.0.0.1:8787/. Keep that terminal open. If another copy is already running there, it opens the existing site.
* **Play on WiFi.cmd** starts a separate website on the host's private network address at port 8788. Only the host runs the launcher. Allow Node on your private network if Windows prompts. Friends on the same network open the address printed in the terminal. Use Play online, create a room, share its link or six-character code, and have everyone select Ready. The host starts the match. If a guest network blocks communication between devices, switch to the same home network. Use guests on unencrypted Wi-Fi.
* **Beans Soccer R1.html** opens offline with no server or setup. It includes the four arenas, CPU matches, training, career and locker. Accounts and multiplayer need the server.

Move with WASD or arrows. Hold Space and release in the striped window around 430 ms. Aim with left or right. Tap Space to fake, use J to tackle, E to pass, Shift to sprint, Q for placed shots and V for the camera. Escape opens the menu. In Street Check-In, cross back over midfield after a steal. Score to keep possession.

## Hosting

For internet multiplayer host the whole project on a Node.js 24 server with persistent storage for data/. Run node beans-server.mjs with HOST=0.0.0.0 and PORT set to the service port. Use HTTPS with a reverse proxy that forwards /ws WebSocket upgrades and X-Forwarded-Proto. Use a single process for rooms. Provide everyone the same website URL. Static hosting serves only offline features. No public server is included or provisioned. Accounts and XP live in data/beans.sqlite. Active rooms are in memory and close on restart.

## Source

Run npm ci, then npm start for the TypeScript backend and npm run dev in another window for the development client. Run npm run check and npm test. Rebuild with npm run build followed by node package-r1.mjs. The browser test uses installed Chrome. See ISO-COMPARISON.md and R1-REVIEW.md for the reference study.

## Tested scope

Chrome on Windows completed a CPU match and rematch. Two independent Chrome sessions played a private match. Local WebSocket tests cover 1v1, 2v2, 3v3, match state, reconnects, spectators, room isolation, sign-in and XP. All four arenas passed offline practice shooting. Mobile viewport checks are emulated. Physical phones, outside networks and high-latency conditions remain unverified. Ranked ladders, global matchmaking infrastructure, live events, social chat, tournaments and a public deployment are outside R1.
