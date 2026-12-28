# Changelog

All notable changes to **Passable Weather Card** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.5.2] - 2026-12-28

### Fixed
- **Radar Marker & Overlay Drift**: Removed the fixed `680×330` SVG `viewBox` (`preserveAspectRatio="xMidYMid slice"`) and measured the live `.radar-viewport` size with `ResizeObserver` (`clientWidth`/`clientHeight`) so the blue home marker, range rings, NWS polygons, lightning, quakes, and wildfires share the exact 1:1 CSS pixel coordinate space of the map tiles at every viewport size and during panning.
- **Stable Range Rings**: Computed range ring scale (`metersPerPx`) using `homeLat` instead of `centerLat` so rings centered on Home no longer expand or contract when panning north or south.
- **Radar Control Click Guard**: Prevented `.radar-viewport` pointer capture from starting a pan drag when clicking zoom or recenter buttons in `.radar-fab-col`, and added defensive `max-width: none; max-height: none; display: block;` rules to `.radar-tile`.

## [1.5.1] - 2026-12-28

### Changed
- **Popup Tab Parity**: Aligned the popup tab bar with the Material 3 Expressive connected button group used across sibling Passable cards (stacked icon-over-label layout, pill-capped outer ends, full-pill elevated active state, spring hover/press states, `<ha-ripple>`, light haptic feedback, and compact mobile sizing).

## [1.5.0] - 2026-12-25

### Added
- **Continuous Scrollable Hourly Slider**: Hourly mode (`1h`, `3h`, and `4h`) now renders a continuous multi-day horizontal timeline (up to 7 days / 168 hours) with comfortable `56px` slot spacing, midnight day-boundary dividers & headers, native touch swipe / mouse-drag / wheel scrolling, a synchronized bottom range slider, and a live `‹ Day ›` stepper bar.
- **Anchor-Preserving Navigation**: Clicking a day in Daily view smoothly jumps the continuous hourly slider directly to that day, and switching between `1h` / `3h` / `4h` or `Chart` / `List` stays anchored on the currently visible day.

### Fixed
- **Cramped 1h Hourly Forecast Labels**: Eliminated overlapping precipitation `%`, precipitation amount, and temperature curve text by moving hourly precipitation `%` cleanly into its own row below the hour labels and giving every hourly slot full icon/text breathing room.

## [1.4.0] - 2026-12-25

### Added
- **Click-a-Day Hourly Drill-Down**: Clicking or tapping any day in the Daily forecast (Chart or List view) now automatically switches to the hourly forecast for that specific day, showing a compact `← Daily` / `All hours` context bar and a graceful fallback if the selected day is beyond the provider's hourly horizon.

### Changed
- **Chart Icons Above Temperature Curves**: Repositioned weather condition icons to a dedicated row above the temperature curves and value labels in chart mode (both daily and hourly).
- **Inline Daily Minimum Temperatures**: Daily minimum temperatures now sit directly beneath their corresponding points on the min-temperature curve with matching point markers and a color-threshold dashed line, removing the duplicate low temp row at the bottom. Precipitation `%` moves cleanly below the date row on daily charts.
- **Unified Weather Icons Across Views**: Shared the native inline SVG weather condition glyphs between Chart, List, and optional Inspector Bar views so icons match consistently everywhere.

## [1.3.0] - 2026-12-25

### Changed
- **Larger Weather Icons**: Increased weather icon sizes across the hero well (`26px → 34px` in a `52×52` container), forecast chart SVGs (`20px → 30px` daily/8-slot, `16px → 22px` dense hourly), forecast list rows (`18px → 26px`), and the optional inspector bar (`16px → 20px`).
- **Forecast Day Dates**: Added compact `M/D` dates beneath each daily weekday label in the forecast chart (with tooltip support), stacked in the forecast list view, and shown in the inspector bar.

## [1.2.0] - 2026-12-22

### Added
- **Forecast Condition Icons**: Added crisp native inline SVG weather condition icons (all 15 Home Assistant conditions) for every day and hour slot in the forecast chart (with accessible `<title>` tooltips) and alongside the selected slot label in the optional inspector bar.
- **Total Expected Precipitation Amounts**: Daily forecasts and grouped hourly buckets (`1h / 3h / 4h`) now extract and aggregate total `precipitation` amounts (formatted in the weather entity's `precipitation_unit`, e.g., `in`, `mm`, or `cm`, suppressing zero/trace values) across the **Chart** (with automatic fallback bar scaling when a provider omits probability), **List**, and **Inspector Bar**.
- **Severity-Aware Condition Grouping**: Grouped hourly blocks and synthesized daily summaries now pick the highest-severity active precipitation/storm condition (e.g., `rainy`, `snowy`, `lightning-rainy`) so icons accurately match precipitation bars and totals.

## [1.1.1] - 2026-12-21

### Added
- **Swipe-Down-to-Close Popup Gesture**: Added Passable-standard swipe-down dismissal with backdrop fade, spring-back threshold (`> 80px`), haptic feedback, mobile `.drag-handle` pill, `overscroll-behavior: contain`, and smooth M3 entrance animations. Gestures safely yield to radar map panning, range sliders, horizontal drags, and scrolled `.popup-body` content.

## [1.1.0] - 2026-12-21

### Added
- **Single-Line Dropdown Forecast Toolbar (`attribute_selector_style: "dropdown"`, default)**: Consolidates **Daily/Hourly**, the plot metric selector dropdown (`Temp & Precip`, `Wind & Gusts`, `Humidity & Dew`, `UV & Clouds`, `Pressure`, `Solar`), and **Chart/List** onto a single compact line, using a theme-aware M3 chevron icon. Hourly grouping (`1h / 3h / 4h`) cycles via a compact inline pill.
- **Flex-Height Container Support**: Card root, body, and forecast area now flex cleanly inside fixed-height dashboard columns with `max-height: 100%` SVG scaling and overflow containment so the card never bleeds over sibling cards.
- **Optional Inspector Bar (`show_inspector_bar`, default `false`)**: Secondary metric values (low temp, humidity %, sustained wind, dew point, UV index, cloud %) are now shown directly in the chart's bottom sub-label row so removing the inspector bar loses zero information.
- Added `Metric Selector Style` and `Show Selected Slot Inspector Bar` options to the visual UI editor.

### Changed
- Tightened forecast SVG chart `viewBox` (`380×216 → 380×158`) and hero/footer padding while preserving full chart font sizes (`15.5px` highs, `14.5px` day/hour labels, `13.5px` sub-labels, `13px` precip %).
- Hid the duplicate hero Radar icon button when the footer strip is enabled.

## [1.0.2] - 2026-12-21

### Changed
- **Larger Chart & Astronomy Typography**: Re-calibrated the forecast chart SVG viewBox (`380×216`) for standard Home Assistant column widths and increased font sizes/weights for temperatures (`15.5px`), day/hour labels (`14.5px`), low/humidity sub-labels (`13.5px`), precipitation `%` & sunrise/sunset markers (`13px`), and Sun/Moon axis & Sky Compass labels (`14px`).
- **Cleaner Pill Strip**: Hid the native scrollbar track under the horizontal metric selector pills while keeping swipe/scroll active.

## [1.0.1] - 2026-12-21

### Fixed
- **Radar Basemap HTTP 403**: Replaced OpenStreetMap (`tile.openstreetmap.org`, blocked in Home Assistant Companion App / WebView) with keyless **Esri Dark/Light Gray Canvas** (`World_Dark_Gray_Base` / `World_Light_Gray_Base`) + reference labels composited above precipitation. Existing `basemap: osm` configs automatically upgrade to `esri_canvas`.
- **NOAA Radar WMS-T & Broken Tile Icons**: Switched US radar reflectivity and precipitation-type layers from timed-out IEM / 404 GeoServer paths to live-verified official **NOAA OpenGeo WMS-T** endpoints (`conus_bref_qcd` and `conus_pcpn_typ`), fetching real `GetCapabilities` time dimensions for smooth playback with local timestamps. Removed the 404 `goes:glm_fed` layer and added `@error` hiding so broken image icons never render.

## [1.0.0] - 2026-12-21

### Added
- **Material 3 Expressive Weather Card**: Local Lit extraction, `<ha-card>` root, M3 surface container hierarchy, expressive spring motion, `getGridOptions()`, `prefers-reduced-motion`, `:focus-visible` focus rings, light/dark theme safety, and collapsible visual UI editor (`PassableWeatherCardEditor`).
- **Hero Conditions & Alert Chip Parity**: Supports `show_header: false` (default), `show_footer: true` (default), `detail_mode: "popup" | "expand"`, and `alert_layout: "auto" | "strip" | "compact" | "badge"` with container-query corner badge fallback and ambient rain/snow condition effects.
- **Interactive Forecast Engine**: Native `weather/subscribe_forecast` subscriptions (with attribute sensor fallback), **Daily / Hourly** toggle, **1h / 3h / 4h** hourly grouping, **Chart / List** view toggle, temperature color-threshold gradient, sunrise/sunset markers, clickable slot inspector, and multi-metric pills (**Temp & Precip**, **Wind & Gusts**, **Humidity & Dew**, **UV & Clouds**, **Pressure**, and optional **Solar**).
- **4-Tab Command Center Popup**: Leading-left `.close-button` inside `.popup-header`, connected 4-tab bar, and keyboard/backdrop dismissal:
  - **Forecast & Details**: 6 atmospheric telemetry tiles plus optional **Home Impact** cards for Passable Smart Climate (`window_recommendation` + `hazard_veto`), **Solar Forecast** (Solcast/Helios), and **Storm Watch** (with live arm/disarm switch).
  - **Radar**: Native Web Mercator XYZ tile viewport supporting OSM (auto dark-filtered), optional CARTO (`dark_nolabels` / `voyager_nolabels` + labels on top), Esri Satellite, or custom tile URL; US **IEM NEXRAD 5-min** mosaic (11 frames, RainViewer fallback outside US); toggleable **NOAA MRMS** precipitation type (Rain/Mix/Snow), **NOAA GOES GLM** satellite lightning, **NWS Active Alert GeoJSON Polygons**, **Blitzortung** `geo_location.*` lightning strikes (age-faded + proximity alert chip), and optional **USGS Earthquakes** & **NIFC Wildfires**. Also supports `radar_mode: "embed"` to mount `custom:weather-radar-card`.
  - **Sun & Moon**: Pure-JS solar/lunar ephemeris with dual Sun + Moon 24h horizon arc, Civil/Nautical/Astronomical twilight & Golden Hour bands, daylight delta vs. yesterday, interactive **Sky Compass Rose**, true-terminator SVG moon phase card with illumination %, lunar age, rise/transit/set times, next Full/New Moon countdowns, and an 8-day lunar cycle strip.
  - **Alerts & Hazards**: Parses both single and indexed multi-alert attributes (`title_0`, `severity_0`, `expires_0`, `description_0`, etc.) with live NWS API fallback, plus Storm Watch and Climate Hazard Veto status cards.
