# EKDK workspace
Operate mode. Built on shadcn/ui (Radix base, nova style) and Tailwind CSS v4. Components live in `src/components/ui`; the shared workspace pieces (`Panel`, `Kpi`, `Stat`, `Row`, `Unavailable`, the layout constants) live in `src/components/workspace/parts.tsx` and the page header in `src/components/workspace/page-header.tsx`. Change the look through the tokens and those shared components, never with per-screen CSS; the only custom CSS is the SVG styling for the runway and ground schematics. Light and dark themes follow the account appearance setting.

## Look: Control Center
A warm gray canvas, white hairline cards, one ink pill for the active page and for the primary action, and colour only where it carries meaning.

Tokens are defined once in `src/app/globals.css`, for light and dark, and the shadcn variables point at them, so the dark theme needs no second mapping and components never use hex.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--bg` | #F3F2EF | #151514 | Canvas, sidebar, page header, KPI row |
| `--surface` | #FFFFFF | #1D1D1B | Cards, menus, dialogs, inputs |
| `--sunken` | #F7F6F3 | #191918 | Panels inside a card: schematics, PDFs, raw METAR, notes; hovered table rows |
| `--track` | #EFEDE8 | #242422 | Segmented control track, hover on a card |
| `--chip` | #E8E6E1 | #2E2E2B | Neutral chips, avatar |
| `--hover` | #EAE8E3 | #1F1F1D | Hover on the canvas (sidebar items) |
| `--segment` | #FFFFFF | #2E2E2B | The selected segment, lighter than its track in both themes |
| `--paper` | #FFFFFF | #FFFFFF | PDF pages, which keep their source colours |
| `--line` / `--line-strong` | #E7E5E0 / #D8D6D0 | #2C2C29 / #3B3B37 | Hairlines; inputs, menus, dialogs, tags, dashed empty states |
| `--ink` | #19191B | #F1F0EC | Titles, values, the ink pill |
| `--ink-2` / `--ink-3` | #47474C / #6B6B70 | #C5C4BE / #9B9A94 | Body text; labels and captions |
| `--ink-4` / `--ink-off` | #8F8D87 / #B5B3AD | #76756F / #5A5955 | Icons; disabled |
| `--blue` / `-soft` / `-ink` | #3A6BC5 / #E9F0FB / #2B56A6 | #6C96E2 / #1D2A41 / #A8C3F4 | In use, preferred, selected, links, focus ring |
| `--orange` / `-soft` / `-ink` | #CF7F2E / #FBEFE1 / #8F5214 | #CF8D48 / #382A1A / #EBBC85 | Cached, stale, awaiting content |
| `--red` / `-soft` | #B23A2E / #FBE9E6 | #EE8B7F / #3A1E1A | Errors only |
| `--green` / `-soft` | #1F7A4D / #E4F3EA | #6BC495 / #173023 | Reserved for confirmed states |

Rules:
- Colour has a job or it is not there. Blue marks what is in use, preferred or selected. Orange marks data that is cached, stale or not yet reviewed, always as a chip with words, never colour alone. Red is for real errors.
- Depth comes from hairlines and surface steps. No shadows, except the 1px lift under the selected segment.
- One ink pill per view: the active page in the sidebar, and the primary action where a page has one.
- Type is Geist, bundled through `@fontsource-variable/geist` so nothing is fetched at runtime. Body is 13.5px on a 1.45 line; navigation is weight 450, values 500, card titles 550. ICAO codes, runways, frequencies, pressures and times use tabular Geist figures; there is no monospace face. Sentence case everywhere, no uppercase tracked labels, nothing under 11.5px.
- Radii: tags 6, icon buttons and menu items 8, icon boxes 9, inputs 10, sunken panels and menus 12, cards and dialogs 16. Buttons, chips, navigation items and segments are pills.
- Keyboard focus is the same 2px blue ring with a 2px offset on every control.

## Shell
There is no top bar. The sidebar sits on the canvas behind a single hairline: 36px pill items, the active page as an ink pill, airport rows with ICAO, name and runway in use, and the account block with a round neutral avatar at the bottom. It collapses to an icon rail showing ICAO codes (the trigger beside the logo, or Ctrl/Cmd+B) and becomes a drawer on phones, where the trigger moves into the page header.

Every page opens with the page header: a 28px title, one factual subtitle, and on the right the page's own actions, the search pill (opens the palette and shows the Ctrl K hint; a round icon button on phones) and the UTC clock as a tabular figure.

## Components
- Card (`Panel`): 16px radius, hairline border, a 58px header with a 32px icon box, a 15px title and an optional action, then 18px padding. Schematics, PDFs and raw text sit on a sunken panel inside the card.
- KPI row (`Kpi`): on the canvas without boxes. 13px label, 28px value, small unit, and a chip beside the value for its source or its cached or stale state.
- Segmented control (`Tabs`): the airport tabs. A pill track with 30px segments; it scrolls sideways on narrow screens.
- Table: 40px header, 43px rows, 22px insets, hairline rows. The row in use is filled blue-soft.
- Chip and tag (`Badge`): chips are 22px pills (neutral, blue, orange, red); the `outline` variant is the 6px tag used for ICAO codes.
- Buttons: 40px pills. Ink for the primary action, outline on a card for secondary actions, ghost in toolbars, 28px rounded icon buttons. A pressed toggle (Pin) is blue-soft.
- Inputs and selects: 38px, 10px radius, label above.
- `Unavailable`: a quiet sunken note when something is missing inside a card, a dashed empty state with a 56px circle when it replaces the content, and the red alert only for real errors.
- Dialogs (16px) and menus (12px) are surfaces with a `--line-strong` border and no shadow. The search palette is a dialog with a pill input.

## Navigation and content
Navigation is airport-first. The sidebar lists the FIR pages (Overview, References, Pinned) and every airport with its runway in use; there is no global airport selector. Everything about an airport sits on its page under tabs (Summary, Charts, Approaches, Weather, Ground, Procedures), with a KPI row (runway in use, wind, QNH, METAR age) that stays in view with the tabs while the page scrolls; on phones only the tabs stay, so the content keeps its room. Switching airport keeps the current tab. The Approaches tab is a matrix: one row per runway and one column per approach type published for the airport, ILS first and marked Preferred because it is preferred in Denmark, with every chart reachable from its cell and unpublished combinations shown as empty. Search (Ctrl/Cmd+K) jumps to any airport, tab, approach or reference. Quick access at the bottom holds pins and open charts; only charts are open documents, and they keep zoom, rotation and scroll position.

The overview is a three-column card grid (two, then one, at smaller widths); each card opens the airport and links straight to Charts, Approaches and Weather.

Runway diagrams must derive from official chart coordinates, not supplied illustrative drawings. Their geometry is not a styling concern: the `--diagram-*` tokens map the schematics onto the neutral inks. The ground schematic on the Ground tab is the one exception: it is a simplification in the style of the vACC quick reference (taxiway centrelines from OpenStreetMap under the names of the Naviair ADC, rotated at most, never stretched), and there blue and orange mark taxiways with a restriction and dashes mark grass or uncontrolled taxiways. Every style in use is named in the legend under the schematic, never left to colour alone, and the caption says it is simplified and carries the OpenStreetMap attribution. Show Naviair source attribution without a visible AIRAC date on diagrams. No concept footer. Source availability remains explicit. No fabricated weather, chart validity, approval claims or navigation values.
