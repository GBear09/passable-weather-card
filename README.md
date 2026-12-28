# Passable Weather Card

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/default)
[![version](https://img.shields.io/badge/version-v1.5.1-blue.svg)](https://github.com/GBear09/passable-weather-card/releases)
[![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

A Material 3 Expressive weather card for Home Assistant aligned with the Passable card design system (`passable-hvac-card`, `passable-vehicle-card`, and `passable-safety-card`). Combines an interactive Daily/Hourly forecast chart, a native NEXRAD/MRMS weather radar with NWS alert polygons & lightning overlays, a dual Sun + Moon astronomy view, and optional Passable ecosystem hooks—all in a single zero-CDN custom card.

---

## Features

- **Compact Overview Card (`show_header: false`, `show_footer: true` by default)**:
  - Tinted condition icon well, outdoor temperature override (`temperature_entity`), feels like, today's H/L, wind/gusts, humidity, and subtle CSS rain/snow condition effects.
  - `detail_mode`-aware alert chips (`popup` → compact inline single chip + `+N` overflow with corner-badge fallback at `<= 340px`; `expand` → full-width wrapping strip below the hero row).
  - Interactive **Daily / Hourly** forecast with click-a-day jump to a continuous scrollable hourly slider across days (`1h / 3h / 4h`, day dividers, `‹ Day ›` stepper), **Chart / List** toggle, unified native SVG **weather condition icons** above chart curves and across list/inspector views, inline daily min-temperature curve labels, **total expected precipitation amounts** (auto-formatted in `in`, `mm`, or `cm` when available), temperature color-threshold gradient, sunrise/sunset markers, and multi-metric pills (**Temp & Precip**, **Wind & Gusts**, **Humidity & Dew**, **UV & Clouds**, **Pressure**, and optional **Solar**).
  - Quick footer strip showing next sun event, dew point, pressure, optional remaining solar kWh, and quick-jump pills for **Radar** and **Sun & Moon**.
- **4-Tab Weather Command Center Popup**:
  1. **Forecast & Details**: 6 atmospheric metric tiles (Feels Like, Wind & Compass Bearing, Humidity & Dew Point, Pressure, UV Index bar, Visibility/Clouds/Ozone) plus optional **Home Impact** bindings for **Passable Smart Climate**, **Solar Forecast (Helios/Solcast)**, and **Storm Watch**.
  2. **Radar**:
     - **Native mode (default)**: Built-in Web Mercator XYZ tile viewport (drag-to-pan, zoom, recenter, range rings) using keyless **Esri Dark/Light Gray Canvas** tiles with reference labels composited above precipitation, optional **Esri Street Map**, **Esri Satellite**, **CARTO** (with API key), or **custom** tile URLs. Layers include **NOAA OpenGeo CONUS NEXRAD** (`conus_bref_qcd` WMS-T, RainViewer v2 fallback outside the US), **NOAA Precipitation Type** (`conus_pcpn_typ` Rain/Mix/Snow WMS-T), **NWS Active Alert GeoJSON polygons**, **Blitzortung `geo_location.*` lightning strikes** (age-faded + proximity alert chip), and optional **USGS Earthquakes** & **NIFC Wildfires**. Includes Play/Pause, speed (`0.5x / 1x / 2x`), real-timestamp scrubber, and next-hour precipitation arrival banner.
     - **Embed mode (`radar_mode: "embed"`)**: Mounts `custom:weather-radar-card` inside the popup if installed, falling back gracefully to native radar.
  3. **Sun & Moon**: Pure-JS ephemeris computed from `zone.home` coordinates—dual **Sun + Moon 24h horizon arc** with twilight & Golden Hour bands, daylight delta vs. yesterday, interactive **Sky Compass Rose**, true-terminator **SVG Moon** card (illumination %, lunar age, rise/transit/set, next Full/New Moon countdowns), and an 8-day lunar cycle strip.
  4. **Alerts & Hazards**: Parses single or indexed multi-alert attributes (`title_0`, `severity_0`, `expires_0`, `description_0`, etc.) with live NWS API fallback, plus Storm Watch toggle and Climate Weather Hazard Veto status.
- **Visual UI Editor**: Collapsible Passable accordion sections covering Core Entities, Layout & Display, Radar & Overlays, and Passable Ecosystem Hooks.

---

## Installation (HACS)

1. Open **HACS** → **Frontend** → menu (⋮) → **Custom repositories**.
2. Add `https://github.com/GBear09/passable-weather-card` with category **Dashboard**.
3. Search for **Passable Weather Card** and click **Download**.
4. Reload your browser and add `custom:passable-weather-card` to your dashboard.

---

## Configuration Examples

### Overview Compact Card (Recommended)

```yaml
type: custom:passable-weather-card
entity: weather.home
temperature_entity: sensor.weather_temperature
alerts_entity: sensor.home_weather_alerts
hourly_forecast_entity: sensor.hourly_weather_forecast_data
sun_entity: sun.sun
moon_entity: sensor.moon_phase
zone_entity: zone.home
show_header: false
show_footer: true
detail_mode: popup
alert_layout: auto
default_forecast: daily
hourly_group_size: 4
forecast_mode: chart
default_chart_attribute: temperature_and_precipitation
show_sun_times: true
use_color_thresholds: true
show_attribute_selector: true
attribute_selector_style: dropdown # dropdown | pills
show_inspector_bar: false
show_condition_effects:
  - rain
  - snow
radar_mode: native
basemap: esri_canvas
radar_show_mrms: true
radar_show_nws_polygons: true
radar_show_lightning: true
enable_ecosystem_hooks: true
```

### Embedded `weather-radar-card` Mode

```yaml
type: custom:passable-weather-card
entity: weather.home
temperature_entity: sensor.weather_temperature
radar_mode: embed
radar_embed_config:
  type: custom:weather-radar-card
  data_source: NOAA
  zoom_level: 9
  show_marker: true
  show_snow: true
  show_playback: true
```

---

## Configuration Parameters

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `type` | string | **Required** | `custom:passable-weather-card` |
| `entity` | string | Auto-detected `weather.*` | Primary Home Assistant weather entity |
| `temperature_entity` | string | — | Optional outdoor temperature sensor override |
| `alerts_entity` | string | Auto (`sensor.home_weather_alerts`) | Weather alerts sensor (single or indexed `title_0` attributes) |
| `hourly_forecast_entity` | string | Auto (`sensor.hourly_weather_forecast_data`) | Optional fallback hourly forecast sensor |
| `sun_entity` | string | `sun.sun` | Sun entity for elevation/azimuth/rise/set |
| `moon_entity` | string | `sensor.moon_phase` | Moon phase sensor |
| `zone_entity` | string | `zone.home` | Zone used for radar center and astronomy coordinates |
| `show_header` | boolean | `false` | Show outer card title header |
| `show_footer` | boolean | `true` | Show quick-footer strip with Sun/Dew/Pressure/Radar pills |
| `detail_mode` | string | `"popup"` | `"popup"` (wall panels) or `"expand"` (inline drawer for phones) |
| `alert_layout` | string | `"auto"` | `"auto"`, `"strip"`, `"compact"`, or `"badge"` |
| `default_forecast` | string | `"daily"` | `"daily"` or `"hourly"` |
| `hourly_group_size` | number | `4` | Hourly grouping size (`1`, `3`, or `4`) |
| `forecast_mode` | string | `"chart"` | `"chart"` or `"list"` |
| `default_chart_attribute` | string | `"temperature_and_precipitation"` | Initial chart metric pill |
| `use_color_thresholds` | boolean | `true` | Apply temperature color gradient to chart line |
| `show_sun_times` | boolean | `true` | Draw vertical sunrise/sunset lines on hourly chart |
| `show_attribute_selector` | boolean | `true` | Display plot metric selector |
| `attribute_selector_style` | string | `"dropdown"` | `"dropdown"` (single-line toolbar) or `"pills"` (scrollable row) |
| `show_inspector_bar` | boolean | `false` | Show optional selected-slot summary bar above the chart |
| `show_condition_effects` | list | `["rain", "snow"]` | Ambient CSS effects for active precipitation |
| `radar_mode` | string | `"native"` | `"native"` built-in radar or `"embed"` `custom:weather-radar-card` |
| `basemap` | string | `"esri_canvas"` | `"esri_canvas"` (auto dark/light + labels), `"esri_street"`, `"satellite"`, `"carto"`, or `"custom"` |
| `carto_api_key` | string | — | Optional free CARTO API key for labels-on-top Dark Matter/Voyager |
| `basemap_url` | string | — | Custom `{z}/{x}/{y}` tile URL when `basemap: custom` |
| `radar_zoom` | number | `9` | Initial radar zoom level (`5`–`12`) |
| `radar_show_mrms` | boolean | `true` | Enable NOAA MRMS Rain/Mix/Snow WMS overlay |
| `radar_show_nws_polygons` | boolean | `true` | Enable NWS active alert polygon overlay |
| `radar_show_lightning` | boolean | `true` | Enable Blitzortung & GOES GLM lightning overlays |
| `lightning_alert_radius` | number | `15` | Radius (miles) for main-card lightning proximity alert chip |
| `radar_show_earthquakes` | boolean | `false` | Optional USGS 24h earthquake GeoJSON overlay |
| `radar_show_wildfires` | boolean | `false` | Optional NIFC active wildfire GeoJSON overlay |
| `enable_ecosystem_hooks` | boolean | `true` | Enable optional Smart Climate, Solar, and Storm Watch panels |

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
