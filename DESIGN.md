---
name: "Vorba vine!"
description: "A village fête shared between the wall and each player's phone."
colors:
  ink: "#102954"
  paper: "#fffaf0"
  sky: "#bde8f4"
  sun: "#ffca35"
  red: "#9c2921"
typography:
  body:
    fontFamily: "Trebuchet MS, Segoe UI, sans-serif"
    fontSize: "112.5%"
    lineHeight: 1.4
  headline:
    fontSize: "clamp(1.65rem, 4.5vw, 3.5rem)"
    fontWeight: 700
    lineHeight: 1.12
rounded:
  control: "0.45rem"
  slip: "0.24em"
components:
  button-primary:
    backgroundColor: "{colors.sun}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.55em 0.8em"
---

# Design system: Vorba vine!

## Overview

The village fête is a paper poster. A swallow carries a secret answer over the roofs. Once the room fills, the poster gives way to a single question, then an answer slip. The illustration stays clear of the text.

## Colors

Print in midnight blue on pale sky or ivory paper. Sunflower marks the main action, the blank and first place. Use dark red for errors, keyboard focus and the last ten seconds. Always give the state a text label or number.

## Typography

Use the original cut lettering in `public/logo.svg` for the title only. Keep all other words in live text. Use bold, balanced questions and left-align answers for scanning. Let names, long words and answers wrap.

## Layout

The phone has one column. The projection has room for the QR code next to the roster, a grid of answers, or two columns of scores. Use document scrolling rather than cropped or nested lists. The village sits below the content, never over it.

## Elevation & Depth

Hard ink shadows lift paper and buttons off the sky. Flat slips on the wall are not buttons. The swallow and the reveal move once, only when motion is welcome.

## Components

Use native labeled inputs and buttons. Never replace the focused input or ballot when another player responds. Awards and reveals name the players, including everyone tied for first. Only the first phone shows private review controls.
