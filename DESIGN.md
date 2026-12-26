---
name: "Vorba vine!"
description: "A village fête shared between the wall and each player's phone."
colors:
  ink: "#102954"
  paper: "#fffaf0"
  sky: "#bde8f4"
  sun: "#ffca35"
  red: "#9c2921"
  fold: "#ffe4a0"
  tape: "#f06043"
  perforation: "#447895"
  ruling: "#8494a2"
  disabledPaper: "#deebed"
  disabledInk: "#344b69"
  waiting: "#ffebb1"
  paperHover: "#fff0ba"
  sunHover: "#ffda61"
  placeholder: "#344b69"
  ticketSeam: "#798495"
typography:
  body:
    fontFamily: "Trebuchet MS, Segoe UI, sans-serif"
    fontSize: "125%"
    lineHeight: 1.4
  headline:
    fontFamily: "Grandstander, Trebuchet MS, Segoe UI, sans-serif"
    fontSize: "clamp(1.65rem, 4.5vw, 3.5rem)"
    fontWeight: 700
    lineHeight: 1.12
rounded:
  control: "0.45rem"
  slip: "0.24em"
  paper: "0.4rem 0.6rem 0.36rem 0.5rem"
  paperTopRight: "0.6rem"
  paperBottomRight: "0.36rem"
  dialog: "0.5rem"
  clockStrip: "0.08em"
components:
  button-primary:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.55em 0.8em"
---

# Design system: Vorba vine!

## Overview

The village fête is a paper poster. A swallow carries a secret answer over the roofs. Each anonymous answer or vote lights a cottage window on the wall. A sunrise over the village marks the truth. Only at the finish do two swallows bring the winners a golden cup.

## Colors

Print in midnight blue on pale sky or ivory paper. Sunflower marks the main action, the blank and first place. Use dark red for errors, keyboard focus and the last ten seconds. Always give the state a text label or number.

## Typography

Use the cut lettering in `public/logo.svg` for the title only. Local Grandstander Bold (Latin and Latin Extended) carries questions, headings and primary actions. Keep answers and instructions in a clear sans serif. Left-align choices and let long words wrap.

Start at 125% of the reader's text setting on phones. Scale wall text with `--room-type`, including the full ballot and final standings. At default settings, keep prompts, answers and scores at least 18 CSS px on phones, 22 at 1366 × 768 and 28 at 1920 × 1080. Use at least 7:1 contrast for these, even for the player's own disabled answer, and 4.5:1 for other text. Check the projection from the farthest seat.

## Layout

The phone has one column. The projection has room for the QR code next to the roster, a grid of answers, or a single vertical list of scores. Stamp the same numbers on both ballots. Keep the timed header in view, with a question disclosure on phones and the tally and extra time on the wall. At larger phone text settings, give the question and each player's name their own lines. Let long lists scroll with the page. The village sits below the content, never over it.

## Elevation & Depth

Hard ink shadows lift paper and buttons off the sky. Flat slips on the wall are not buttons. Phase changes settle in 220 ms. Up to three picked bluffs land together, the voters appear, then the lower flaps unfold. Play once per group, never on a poll. Reduced motion removes movement, not the guessing pause.

Save the most-voted player invention for the swallow. Break ties by taking the last tied slip in shuffled ballot order. Ask “Cine a inventat asta?” and let the host open the slip to name all its authors. The sunrise follows automatically. Game-written decoys never get the guessing pause. Phones cue everyone to look up and keep a readable recap through scores, adding results only after the wall has shown them.

Between questions, pin up the previous top six places, including everyone tied for sixth. Show the round's gains, then slide the same paper rows into their new order. Bring newcomers in as outgoing rows leave, without showing lower places. Mark every leader in sunflower and announce a change or tie. Hold until the host chooses “Următoarea întrebare”.

For the finale, skip the intermediate standings. Bring the players' dressed-up portraits onto an embroidered paper podium, third place through first. Share a step for a tie and skip unoccupied ranks. The swallow asks “Cine ia cupa?” until first place lands with the cup and a single burst of paper confetti. Move the podium aside for the full standings and replay controls. Keep each beat hidden from sight and screen readers until its turn. Returning hosts and reduced-motion projections go straight to the settled result.

## Components

Use native labeled inputs and buttons. Never replace the focused input or ballot when another player responds. After the projection settles, each phone shows only its owner's portrait, actual place, round gain and total, even at the finish. Keep the answer recap in its own disclosure. Name all tied winners on the final projection. Only the first phone shows private review controls.

The countdown pairs steady tabular digits with a shrinking sunflower strip. A warning mark replaces the swallow in the final ten seconds. Extensions adjust both the time and the strip.
