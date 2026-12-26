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
  disabledInk: "#405575"
  waiting: "#ffebb1"
  paperHover: "#fff0ba"
  sunHover: "#ffda61"
  placeholder: "#626f84"
  ticketSeam: "#798495"
typography:
  body:
    fontFamily: "Trebuchet MS, Segoe UI, sans-serif"
    fontSize: "112.5%"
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

The village fête is a paper poster. A swallow carries a secret answer over the roofs. Each anonymous answer or vote lights a cottage window on the wall. A sunrise over the village marks the truth. Only at the finish do two swallows bring the winners a rosette.

## Colors

Print in midnight blue on pale sky or ivory paper. Sunflower marks the main action, the blank and first place. Use dark red for errors, keyboard focus and the last ten seconds. Always give the state a text label or number.

## Typography

Use the cut lettering in `public/logo.svg` for the title only. Local Grandstander Bold (Latin and Latin Extended) carries questions, headings and primary actions. Keep answers and instructions in a clear sans serif. Left-align choices and let long words wrap.

## Layout

The phone has one column. The projection has room for the QR code next to the roster, a grid of answers, or two columns of scores. Stamp the same numbers on both ballots. Keep the timed header in view, with a question disclosure on phones and the tally and extra time on the wall. Let long lists scroll with the page. The village sits below the content, never over it.

## Elevation & Depth

Hard ink shadows lift paper and buttons off the sky. Flat slips on the wall are not buttons. Phase changes settle in 220 ms. On the wall, the bluff lands, the voters appear, then the lower flap unfolds to name the authors at 740 ms. Play once per card, never on a poll. Reduced motion shows the entire result at once.

## Components

Use native labeled inputs and buttons. Never replace the focused input or ballot when another player responds. Keep the phone owner's row in reversed ink with “(tu)”, independent of rank. Name all tied winners in the finale. Only the first phone shows private review controls.

The countdown pairs steady tabular digits with a shrinking sunflower strip. A warning mark replaces the swallow in the final ten seconds. Extensions adjust both the time and the strip.
