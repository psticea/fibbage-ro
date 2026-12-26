# Requirements

Added 2026-12-26 · First playable iteration

## AC1: Join, switch or restart

- **R1.1**: Projected screen mode starts a game and shows a QR code and short join code.
- **R1.2**: All 12 players can join in Player mode without an account or install.
- **R1.3**: Reopening the same browser restores the current room, score and submitted answers unless the player left or switched rooms.
- **R1.4**: The host controls the projection from a laptop and joins first on a separate phone to play and moderate.
- **R1.5**: At any stage, the host can confirm **Joc nou** for an empty lobby with a new code and QR. Everyone rejoins. Cancelling keeps the current game.
- **R1.6**: On a phone, **Schimbă camera** returns to the join screen without ending anyone else's game. A new QR code bypasses the saved room.
- **R1.7**: After the final scores, **Încă un joc** keeps the room and remaining players, resets scores and starts the selected set.
- **R1.8**: Start with a random avatar. Preview any of 12 animals with a hat, glasses, both or neither. Each accessory has five styles and can be changed or removed independently.
- **R1.9**: Tap **Sunt gata!** to confirm. Show each player's avatar, name and readiness in the lobby. The host starts once at least two players have joined and everyone is ready.
- **R1.10**: Keep avatars on reconnect and replay. Show them beside names in the standings, never on anonymous answers.
- **R1.11**: Only the presenter selects a numbered set before starting or replaying. Show each set's length and play count, marking the test set clearly.
- **R1.12**: Count each start once when the first question opens. Share counts across rooms until the server restarts. Selecting, refreshing or failing to start never counts.
- **R1.13**: Include a funny, family-friendly choice in each category: animal, hat and glasses. The joke should be visible in the artwork, not just the name.

## AC2: Bluff

- **R2.1**: Show the same fill-in-the-blank fact on the projection and phones.
- **R2.2**: Each player submits one private bluff by phone before time runs out.
- **R2.3**: Reject a correct answer or accepted variant privately: „Ai ghicit! Acum inventează alt răspuns.” Keep the input open and the original timer running. Only a valid bluff counts as submitted.
- **R2.4**: Ignore case and Romanian diacritics when matching answers.
- **R2.5**: Show duplicate bluffs once and credit all authors.
- **R2.6**: Let the host privately remove inappropriate bluffs before voting without restarting the round.
- **R2.7**: Match variants offline per question. Reject „elicopter” and “helicopter” for the limousine, and „un bloc de locuințe” for Alba Iulia. Allow distinct bluffs such as „o casă” for Alba Iulia.

## AC3: Vote

- **R3.1**: Shuffle the truth and bluffs without showing authors.
- **R3.2**: Prevent voting for your own bluff.
- **R3.3**: Accept one private vote per player before voting time runs out.
- **R3.4**: If anyone has fewer than three eligible choices, add plausible Romanian decoys to the shared ballot. No player earns bluff points for them.
- **R3.5**: Number answers identically on phones and the wall. Keep the countdown visible while scrolling and the question easy to reopen.

## AC4: Reveal

- **R4.1**: Award two points for spotting the truth.
- **R4.2**: Award one point for each player fooled.
- **R4.3**: Show every believed bluff together on one screen, most votes first. Skip that screen if nobody picked a bluff.
- **R4.4**: Show scores after each truth. In the last round, announce all winners with the final scores, never on an earlier leaderboard.
- **R4.5**: Phones never show a reveal or updated score before the projection does.
- **R4.6**: Each row on the wall shows one bluff, its authors, everyone who chose it and the vote count. Label game-written bluffs „Jocul”. Keep the phone recap.
- **R4.7**: On each phone show only that player's rank, points gained and total, even outside the top six. No other players' standings.
- **R4.8**: Only the presenter advances through the bluff summary, truth and standings. No timed cutaways or separate wrong-answer screens.
- **R4.9**: Cue players to look up after voting. Keep each result accessible on phones without spoiling the wall's reveal.
- **R4.10**: Finish with a podium countdown from third place to first. Show the players' chosen avatars, reveal the winner with a trophy and celebrate tied winners equally.
- **R4.11**: Keep the final podium surprise. After the trophy, show the full standings beside the podium on the wall, with replay controls. Reduced motion skips animation.
- **R4.12**: Between rounds, show the previous order, add each player's points, then move the rows into the new order. Highlight a new leader or shared lead. Keep the result until the host continues.
- **R4.13**: Between rounds, show places 1–6 in one column on the wall, including everyone tied for sixth. Shared scores share a rank. Show players entering or leaving the top six without showing the full lower table.

## AC5: Family play

- **R5.1**: Use plain Romanian with diacritics in both modes.
- **R5.2**: Keep prompts suitable for age 9.
- **R5.3**: Ask questions that need no specialist knowledge.
- **R5.4**: Include familiar Romanian topics.
- **R5.5**: Never repeat a prompt within a game.
- **R5.6**: Each phone shows one next action or confirms that the player is done.
- **R5.7**: Let the host extend bluffing and voting. Advance when everyone responds or time runs out.
- **R5.8**: Treat a missed deadline as a pass for that step only. The player can still take part in the next step.

## Question quality

- **R5.9**: Use 65 distinct questions: five each in sets 01–05, seven each in 06–10, and five in test set 11. Play every question in the chosen set once.
- **R5.10**: Mix at least three Romanian facts (including Sebeș or Alba) with at least three from abroad.
- **R5.11**: Use one clear blank in at most 150 characters. A child should be able to invent a bluff without knowing the answer.
- **R5.12**: Choose a surprising fact with one verifiable answer. Record accepted variants, a reliable source and a one-sentence explanation for the reveal.
- **R5.13**: Supply three believable but false alternatives. All four answers must fit the grammar, stay within 40 characters and give no clue by length or wording.
- **R5.18**: Independently review each question for fun and fair challenge. Revise and recheck any scoring below 8/10 on either measure.

## Graphics and motion

- **R5.14**: Carry the cut-paper village and swallow into play. Show anonymous progress on the wall as answers arrive, without covering text or controls.
- **R5.15**: Use short transitions between phases and one clear, playful reveal. Never replay animations on a routine refresh or interrupt typing, scrolling or voting.
- **R5.16**: Pair a playful visual countdown with steady, readable minutes and seconds. Show extra time immediately and flag the last ten seconds without flashing or relying on colour alone.
- **R5.17**: Use game-like lettering for headings and clear text for instructions and answers. Both must work offline and display ĂÂÎȘȚ and ăâîșț correctly.

## Sound

- **R5.19**: Give each game phase a short, original sound on the laptop. Keep phones silent by default so the room hears one cue.
- **R5.20**: Match cues to what appears on screen. Never announce a reveal early, repeat on polling or play a ticking clock.
- **R5.21**: Provide an accessible mute control that remembers the choice. The game works offline and every cue has a visual equivalent.
- **R5.22**: After the host's first interaction, play original background music continuously from lobby through replay. Vary the arrangement by phase without restarting the tune, leaving room for conversation and cues.
- **R5.23**: Keep music local to the presenter. Mute, hiding the tab or leaving the room stops playback. Resume only one accompaniment when the active room is visible and sound is enabled.

## Non-functional

- **NFR1**: One server keeps 12 phones and the projection in sync. Run it on the laptop over Wi-Fi without internet after setup, or on one Azure App Service instance.
- **NFR3**: Scan or enter the code, choose a name and tap **Sunt gata!**. Customizing the avatar is optional.
- **NFR5**: On phones, keep all 13 answers readable at 200% text size without clipping or horizontal scrolling. Use tap targets at least 44 × 44 CSS pixels.
- **NFR6**: In both modes, use at least 4.5:1 text contrast and never rely on colour alone. Check projected results from the farthest seat.
- **NFR7**: A player using a screen reader can join, bluff, vote and follow the reveal and scores entirely by phone.
- **NFR8**: At 1366 × 768 and 1920 × 1080, keep the timer, progress and extra-time control visible with 13 answers of up to 40 characters each.
- **NFR9**: Keep routine transitions under 300 ms. No flashing or endless motion. Reduced motion preserves every result without movement.
- **NFR10**: Use at least 7:1 contrast for key text. Keep prompts, choices and scores at least 18 px on phones, 22 px at 1366 × 768 and 28 px at 1920 × 1080 on the wall.
