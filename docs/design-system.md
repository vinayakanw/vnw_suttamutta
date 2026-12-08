# Design system

**Idea:** a clean, professional news app: white and black base, serif
headlines for readability, rounded cards, and the Karnataka red and yellow
used with purpose. Nothing decorative; colour carries meaning.

- **Palette** (`apps/mobile/src/theme/tokens.ts`): ink `#111`, paper `#FFF`,
  warm greys; **Kumkuma red** `#D62839` for primary actions, alerts, and
  unseen counts; **Arishina yellow** `#F4B400` for the inner story ring; green
  for LIVE. Full dark palette.
- **Shape:** small, purposeful radii (3-8 px) only where an edge needs
  softening. Chips and pills are used for filters and new-story controls.
  Circles are reserved for story rings and status dots.
- **Story rings:** your place plus one per topic. Each ring shows the **real
  photo** of that section's newest story, or the publisher's monogram if no
  outlet supplied one (never a generic icon). A double ring (yellow inside,
  red outside) with a count means unseen stories.
- **Story viewer** (Instagram-style): segmented progress bars, auto-advance
  (6 s), tap right/left, arrow buttons, hold to pause, swipe down to close,
  swipe sideways between rings; when a ring ends it continues into the next,
  and closes after the last. Navigation rules are pure functions
  (`lib/storyViewer.ts`) with unit tests.
- **Signature cards:** the solid **red heads-up card** (weather/safety
  warnings) and a flat **Must-know today** card: one lead story with its photo
  and two compact rows, showing headline, source, and time.
- **Typography:** system serif for headlines and article text, system sans
  for everything else; user-adjustable text size (Normal / Large / Extra
  large).
- **Photos only when the publisher supplied one.** Text-only stories stay
  text-only; reels use a flat typographic panel. No stock images.
- **Scopes, named clearly:** **Local** (API `scope=district`) = stories that
  mention your district or its towns; **Region** (`scope=nearby`) = your
  district plus the other districts in its revenue division; **Karnataka**;
  **India**. The displayed district/division comes from the region data.
- **Responsive:** content sits in a centred readable column (680 px; 520 px
  for Reels; 480 px for forms).
- **Brand:** the Karnataka flag (yellow over red) is the backdrop of the "S"
  emblem and a small two-band mark beside the wordmark. The launch animation
  honours reduce-motion.
- **Finite by design:** Reels end with "You're all caught up".
- **Motion:** meaningful animation includes the double-tap heart, pulsing
  LIVE dot, and banner/pill transitions. Haptics are used on key actions.
- **Accessibility:** labels on controls, live regions for status, OS dark mode,
  and font scaling.
