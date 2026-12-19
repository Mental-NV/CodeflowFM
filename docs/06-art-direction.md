# Codeflow FM · Night Signal

**Phase 3 visual proposal** · Static mockups for review. The application and audio behavior are unchanged.

I recommend **Night Signal**. A listener should be able to choose by looking at the covers, then check the bottom bar hours later and know exactly what is playing. Give the covers the strongest color, the player the clearest type, and the space between them a quiet illustration of a radio tower.

![Desktop with Future Garage playing and mobile with Lo-Fi Beats playing](./images/night-signal/night-signal.png)

*Desktop at 1440 × 900 and phone at 390 × 844. Each frame shows a different listening session. The frames around the screens belong to the presentation.*

## What the draft gets right

The [experience brief](./01-experience-brief.md) calls for a quick choice and long, uninterrupted sessions. The [listening flows](./02-user-flows-information-architecture.md) give the entire card one action. The existing header, introduction, scrolling chooser and fixed player already support that. Keep the spare desktop grid space available for more stations.

Use [the current CSS](../src/styles.css) for geometry and [the catalog](../assets/stations.json) for content. Both launch stations have playlists now. The single-station example in the [implementation notes](./03-implementation-notes.md) and the extra station labels in the older README image are historical.

| What makes the draft harder to read | Design decision |
| --- | --- |
| The two thin-line covers look similar at 36 px. The player even substitutes Future Garage when another cover fails. | Use a distinct silhouette and temperature for each station. Repeat the same square image in the player. Use the brand mark on charcoal for a missing cover. |
| A saved selection and a station producing sound share the same card treatment. | Give audible playback an amber outline, a small stationary waveform and **On air**. A saved selection gets a neutral outline and **Selected**. |
| At 700 px and below, the player visually hides the station name and status. The active card can also scroll out of view. | Keep the existing art, text and controls in their columns. Show station and state first in the center column. Drop metadata and elapsed time first when space runs out. |
| Idle playback displays an empty timeline and zero times. | Keep **Nothing playing** and **Choose a station to begin.** Leave the player in place and reveal the timeline only when it has a track to describe. |

## Three treatments of the same screen

![Three mobile designs with the same station, player and layout](./images/night-signal/directions.webp)

| Direction | What works | Tradeoff |
| --- | --- | --- |
| **Night Signal** | The road suggests movement. The rooftops suggest an unhurried evening. Both covers read at thumbnail size. | Each new station needs a distinctive illustration. |
| Studio Monitor | A dark instrument panel, mint indicators and precise geometric covers make state easy to scan. | Abstract covers give fewer clues about the music. The equalizer pattern can look like a live meter. |
| Paper Sleeves | Printed shapes, ivory and red give the catalog a record-shop character. | The bright canvas is a weaker fit for the nocturnal brief. |

## Visual system

**Artwork.** Give each station one horizon, one light source and a recognizable silhouette. [Future Garage](./images/night-signal/future-garage.webp) uses a cool moon and bending headlights. [Lo-Fi Beats](./images/night-signal/lofi-beats.webp) uses a low sun and crossing wires. Keep lettering out of the images. Both exports are 360 px square.

**Background.** Anchor the [wide landscape](./images/night-signal/horizon-wide.webp) to the lower right of the main area and the [phone landscape](./images/night-signal/horizon-phone.webp) below the cards. Keep the aspect ratio. If the mast would sit behind a card or the chooser overflows, use the plain canvas. The beacon is decorative and stays still in every state. Load the covers first. Listening should never wait for the scenery.

**Type and identity.** Pair the [signal mark](./images/night-signal/signal.svg) with lowercase **codeflow** and raised **FM**. Use Helvetica Neue or the system sans for the interface, Georgia Italic for “Get into your work.” and Menlo or the system monospace for the caption and times. Use local fonts. The tuning ticks are decorative.

| Element | Desktop | Phone |
| --- | --- | --- |
| Introduction | Two lines, 30–48 px. Supporting copy at 15 px. | One line, about 18 px at 390 px. Hide supporting copy. Allow wrapping at enlarged text sizes. |
| Station card | 108 px square art, 18 px padding, 20 px gap | 88 px square art, 14 px padding, 15 px gap. Reduce the inner gap to 10 px on cards narrower than 285 px. |
| Name / description / status | 20 / 13.5 / 13 px | 18 / 12.5 / 12 px. Use 16 / 12 / 12 px on the narrowest cards. |
| Player | 56 px artwork, labeled Play or Pause, Mute and inline volume | 44 or 36 px artwork. Use 44 px touch targets for compact controls. Keep Mute when device volume replaces the slider. |

Use 14 px card corners and 8 px cover corners. Keep the 22 px gap and the auto-fill grid with a 345 px minimum. Preserve three columns from 1500 px, one column through 700 px, compact controls through 1000 px and the short header through 650 px of height. The player stays 112 px tall plus the bottom safe area. Only the chooser scrolls. Its right-edge thumb appears on overflow.

| Role | Color | Checked contrast |
| --- | --- | --- |
| Main text / canvas | `#F5F4EF` / `#101216` | 17.0∶1 |
| Secondary text / lightest card stop | `#B4B6BF` / `#20232A` | 7.8∶1 |
| On air / lightest active stop | `#FFA16B` / `#302521` | 7.5∶1 |
| Transport icon / button | `#1D1512` / `#FFA16B` | 9.0∶1 |
| Error text / player | `#FF9B91` / `#191B20` | 8.5∶1 |
| Focus ring / lightest active stop | `#ADE4FF` / `#302521` | 10.8∶1 |

These ratios compare the specified solid colors. Verify rendered contrast again wherever a gradient or overlay sits behind text.

## Playback and interaction

![Compact desktop and mobile with overflow, keyboard focus, loading, mute, first visit and playback failure](./images/night-signal/states.webp)

*The 12-station views use fictional entries to show overflow. Night Tide and Deep Ambient are layout examples. The two player details show devices with and without app volume control.*

| State | Card | Persistent player |
| --- | --- | --- |
| First visit | A play glyph on each cover hints that the whole card is clickable. | No cover. Disable Play until a station is selected. |
| Restored | Selected | Ready to play. Wait for an explicit action. |
| Switching | Move selection immediately and show Loading… | Stop the old station. Show the new cover, name and Loading… until audio advances. |
| Audible | On air. Remove the play glyph and hover response. | Playing and Pause. Repeat activation of the card does nothing. |
| Muted or volume zero | Muted with a crossed speaker | Playing · Muted and Unmute. The schedule continues. |
| Paused | Paused with a neutral outline | Retain the cover. Play rejoins the current scheduled position. |
| Error | Unavailable with a warning mark | Keep the reason and recovery text visible. Retry through Play or the same card. |

The cover glyph is decorative inside the single station button. Keep keyboard focus distinct from selection with a 2 px blue ring and 3 px offset. Scale actionable cards up to 1.02 over 200 ms on hover, capped by available clearance. Suppress scaling for reduced motion. Use a thumb only on volume. Track progress is read-only. Truncate long track titles before station or state text. Preserve the existing plain catalog and unsupported-browser messages.

## What to validate

1. Can a new listener start either station without instruction and hear music in about ten seconds on a typical connection?
2. With the selected card scrolled away, can a returning listener identify the station and distinguish loading, muted, paused and failed playback from the player alone?
3. At 320 px wide, with enlarged text and an hour-long mix, do the station, status and controls stay usable? Can a keyboard user reach the last of 12 cards without clipping the focus ring?
4. During a longer work session, does the illustration remain unobtrusive? Compare the same view with the background hidden.

The mockups establish visual intent. Browser behavior, startup time and listener comprehension still need validation in a playable build.
