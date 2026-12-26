# Vorba vine!

A Romanian bluffing game for 2–12 players. Each phone sends a made-up answer,
then votes for the truth. Earn two points for finding it and one per person
you fool. The presenter chooses the set on the laptop before each game.
If you accidentally type the truth, only your phone tells you. Try a different
bluff before time runs out.

## Play locally

Use Node.js 24 LTS or newer. Run `npm ci`, then `npm start`.
Open the printed **Wi-Fi** address on the projected laptop, not `localhost`,
so phones on the same network can scan the QR code.

Create a room and join first from your phone. The laptop controls the game;
the first phone can privately review answers if moderation is enabled.
Background music and short cues play on the laptop only. The music changes
with the game and works offline. **Sunet** mutes both and remembers your
choice. After a reload, click on the game to enable audio again.

Keep the random avatar or choose an animal, a hat and glasses. Both accessories
are optional. Tap **Sunt gata!** on each phone, then **Începe jocul** on the laptop.

Refresh on the same browser to reconnect. Rooms expire after four hours idle.
Choose **Joc nou** on the laptop for a fresh code at any time. On a phone,
choose **Schimbă camera** or scan the new QR code. After the final scores,
**Încă un joc** keeps the same players and starts the selected set.

After voting, the presenter advances through one summary of believed bluffs,
the truth, then standings. If no bluff got a vote, the truth comes first.
Between questions, the wall shows points earned and changes in the top six,
including ties. Each phone shows only its player's rank, gain and total.
After the trophy reveal, the wall shows everyone beside the podium.

Sets **01–05** have five questions each, **06–10** have seven, and **11** is
a separate five-question test game. Counts include every room on this server.
Opening the first question counts once, even if you stop early. Restarting the
server clears the counts.

## Azure App Service

For `firo` (proposed name), use **Linux, Node 24 LTS, one instance, HTTPS only**.
Deploy the project root with build automation enabled (`SCM_DO_BUILD_DURING_DEPLOYMENT=true`
for ZIP deploy). Start with `npm start`; App Service supplies `PORT`.
Check `/health` for `{"status":"ok"}` and scan the lobby QR from a phone.
Rooms live in one process: restarts and redeploys end active games.

## Checks

`npm test` covers question quality, rules and a 12-player room.
`npm run test:browser` plays through the interface with Playwright.
See the [question requirements](docs/project/04-requirements.md#question-quality)
before editing a numbered file in `questions/`.
