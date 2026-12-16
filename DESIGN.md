# FitTrack interface

The public site introduces the tracker with an outdoor photograph and a labeled example. Signed-in screens use only API data. A missing measurement stays unknown. An API error gets a retry action wherever a section can be reloaded independently.

## Visual system

| Role | CSS variable | Value |
| --- | --- | --- |
| Actions, selected links and chart series | `--brand` | #5B44DF |
| Selected surfaces | `--tint` | #EFEDFF |
| Text | `--ink` | #1C1B34 |
| Supporting text | `--muted` | #62647A |
| App background | `--canvas` | #F6F7FB |
| Panel and table dividers | `--line` | #E4E4EF |
| Errors and deletion | `--danger` | #B52542 |

White panels separate records from the background. The daily step ring uses an indigo panel (#28244F). Muted accent colors distinguish metric icons, with labels alongside every icon. The only illustration is a compressed WebP of two runners. Plus Jakarta Sans is served locally with system fallbacks.

## Components and layout

- `src/UI.jsx` contains the brand, page heading, metric card and empty state. Use the shared classes in `src/styles.css` for controls, error messages, panels and tables.
- Cards have an 18 px radius and standard gaps of 18 px. Primary controls are at least 44 px high. Keyboard focus has a visible outline.
- `src/Layout.jsx` holds the desktop sidebar. At 900 px and below, the menu opens in a native dialog with keyboard focus containment and Escape support.
- At 760 px and below, paired panels stack and history rows show field labels. Small screens keep the chart controls and weigh-in actions available.
- `src/TrendChart.jsx` renders the four chart locations. Recharts loads with the routes that use it. A single observation has a visible marker. Series and tooltip animations are off.
- Buttons use brief color feedback. Loading indicators respect reduced motion.

## Verification

Use a disposable account for browser checks. Test empty and populated screens, a single chart point, the 30-day distance view, date filters, and mobile navigation. See the [project guide](README.md) for test commands and screenshots.
