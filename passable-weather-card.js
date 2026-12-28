/**
 * Passable Weather Card
 * Version: 1.5.2
 * GitHub: https://github.com/GBear09/passable-weather-card
 *
 * Material 3 Expressive Home Assistant weather card aligned with the Passable card
 * design system. Features Daily/Hourly multi-metric forecast charts, native NOAA OpenGeo
 * NEXRAD/Precip-Type radar with NWS alert polygons & Blitzortung lightning, dual Sun+Moon
 * astronomy, and optional Passable ecosystem hooks (Smart Climate, Storm Watch, Solar Forecast).
 */

const CARD_VERSION = "1.5.2";

const LitElement = Object.getPrototypeOf(
  customElements.get("ha-panel-lovelace") ||
    customElements.get("hui-entities-card") ||
    customElements.get("hui-masonry-view") ||
    customElements.get("hc-main")
);
const html = LitElement.prototype.html;
const css = LitElement.prototype.css;
const svg =
  LitElement.prototype.svg ||
  ((strings, ...values) => {
    const result = html(strings, ...values);
    if (result && typeof result === "object") {
      return Object.assign({}, result, { _$litType$: 2, type: "svg" });
    }
    return result;
  });

console.info(
  `%c PASSABLE-WEATHER-CARD %c v${CARD_VERSION} IS LOADED `,
  "color: white; background: #0284c7; font-weight: bold; padding: 2px 6px; border-radius: 4px 0 0 4px;",
  "color: #0284c7; background: #e0f2fe; font-weight: bold; padding: 2px 6px; border-radius: 0 4px 4px 0;"
);

const WEATHER_TABS = [
  { id: "details", label: "Forecast & Details", short: "Details", icon: "mdi:weather-partly-cloudy" },
  { id: "radar", label: "Radar", short: "Radar", icon: "mdi:radar" },
  { id: "horizon", label: "Sun & Moon", short: "Sun/Moon", icon: "mdi:weather-sunset" },
  { id: "alerts", label: "Alerts", short: "Alerts", icon: "mdi:alert-circle-outline" },
];

const CONDITION_META = {
  "clear-night": { label: "Clear", icon: "mdi:weather-night", color: "#c084fc" },
  cloudy: { label: "Cloudy", icon: "mdi:weather-cloudy", color: "#94a3b8" },
  fog: { label: "Fog", icon: "mdi:weather-fog", color: "#94a3b8" },
  hail: { label: "Hail", icon: "mdi:weather-hail", color: "#38bdf8" },
  lightning: { label: "Lightning", icon: "mdi:weather-lightning", color: "#fbbf24" },
  "lightning-rainy": { label: "Storms", icon: "mdi:weather-lightning-rainy", color: "#f87171" },
  partlycloudy: { label: "Partly Cloudy", icon: "mdi:weather-partly-cloudy", color: "#94a3b8" },
  pouring: { label: "Heavy Rain", icon: "mdi:weather-pouring", color: "#0ea5e9" },
  rainy: { label: "Rainy", icon: "mdi:weather-rainy", color: "#38bdf8" },
  snowy: { label: "Snowy", icon: "mdi:weather-snowy", color: "#7dd3fc" },
  "snowy-rainy": { label: "Wintry Mix", icon: "mdi:weather-snowy-rainy", color: "#e879f9" },
  sunny: { label: "Sunny", icon: "mdi:weather-sunny", color: "#fbbf24" },
  windy: { label: "Windy", icon: "mdi:weather-windy", color: "#38bdf8" },
  "windy-variant": { label: "Windy", icon: "mdi:weather-windy-variant", color: "#38bdf8" },
  exceptional: { label: "Severe", icon: "mdi:alert-decagram", color: "#f87171" },
};

const CONDITION_SEVERITY = {
  exceptional: 10,
  "lightning-rainy": 9,
  hail: 8,
  lightning: 7,
  pouring: 6,
  "snowy-rainy": 5,
  snowy: 4,
  rainy: 3,
  windy: 2,
  "windy-variant": 2,
  fog: 2,
};

function pickRepresentativeCondition(list) {
  if (!Array.isArray(list) || !list.length) return "partlycloudy";
  if (list.length === 1) return list[0]?.condition || "partlycloudy";

  let bestCond = null;
  let bestRank = 0;
  const counts = new Map();

  for (const item of list) {
    const cond = item?.condition;
    if (!cond) continue;
    const rank = CONDITION_SEVERITY[cond] || 0;
    if (rank > bestRank) {
      bestRank = rank;
      bestCond = cond;
    }
    counts.set(cond, (counts.get(cond) || 0) + 1);
  }

  if (bestRank >= 3 && bestCond) return bestCond;

  const mid = list[Math.floor(list.length / 2)]?.condition || list[0]?.condition || "partlycloudy";
  let modeCond = mid;
  let modeCount = counts.get(mid) || 0;
  for (const [cond, count] of counts) {
    if (count > modeCount) {
      modeCount = count;
      modeCond = cond;
    }
  }
  return modeCond || "partlycloudy";
}

function formatPrecipAmount(amount, precipUnit = "in", compact = true) {
  if (amount == null || amount === "" || isNaN(Number(amount))) return "";
  const val = Number(amount);
  const u = String(precipUnit || "in").trim().toLowerCase();
  if (u === "in") {
    if (val < 0.005) return "";
    const num = val >= 10 ? val.toFixed(1) : val.toFixed(2);
    return compact ? `${num}"` : `${num} in`;
  }
  if (u === "mm") {
    if (val < 0.05) return "";
    const num = val >= 10 ? String(Math.round(val)) : val.toFixed(1);
    return compact ? `${num}mm` : `${num} mm`;
  }
  if (u === "cm") {
    if (val < 0.05) return "";
    const num = val >= 10 ? String(Math.round(val)) : val.toFixed(1);
    return compact ? `${num}cm` : `${num} cm`;
  }
  if (val < 0.05) return "";
  const num = val >= 10 ? String(Math.round(val)) : val.toFixed(1);
  return compact ? `${num}${precipUnit}` : `${num} ${precipUnit}`;
}

function sampleRecentTimes(rawCsv, maxFrames = 10) {
  if (!rawCsv) return [];
  const all = rawCsv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (all.length <= maxFrames) return all;
  const recent = all.slice(-Math.min(all.length, 30));
  const out = [];
  for (let i = 0; i < maxFrames; i++) {
    const idx = Math.round((i / (maxFrames - 1)) * (recent.length - 1));
    if (!out.includes(recent[idx])) out.push(recent[idx]);
  }
  return out;
}

const MOON_PHASE_NAMES = [
  "New Moon",
  "Waxing Crescent",
  "First Quarter",
  "Waxing Gibbous",
  "Full Moon",
  "Waning Gibbous",
  "Last Quarter",
  "Waning Crescent",
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function toDeg(rad) {
  return (rad * 180) / Math.PI;
}

function bearingToCompass(deg) {
  if (deg == null || isNaN(Number(deg))) return "";
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round((((Number(deg) % 360) + 360) % 360) / 22.5) % 16];
}

function haversineMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isUsCoords(lat, lon) {
  return lat >= 17 && lat <= 72 && lon >= -170 && lon <= -64;
}

function latLonToTileFloat(lat, lon, zoom) {
  const n = Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * n;
  const latRad = toRad(clamp(lat, -85.0511, 85.0511));
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

function tileToBbox3857(x, y, z) {
  const n = Math.pow(2, z);
  const lonMin = (x / n) * 360 - 180;
  const lonMax = ((x + 1) / n) * 360 - 180;
  const latMax = toDeg(Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))));
  const latMin = toDeg(Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n))));
  const toMercX = (lon) => (lon * 20037508.34) / 180;
  const toMercY = (lat) => {
    const rad = toRad(clamp(lat, -85.0511, 85.0511));
    return (Math.log(Math.tan(Math.PI / 4 + rad / 2)) * 20037508.34) / Math.PI;
  };
  return `${toMercX(lonMin).toFixed(2)},${toMercY(latMin).toFixed(2)},${toMercX(lonMax).toFixed(2)},${toMercY(latMax).toFixed(2)}`;
}

function tempColor(tempVal, unit = "°F") {
  const f = String(unit).includes("C") ? tempVal * 1.8 + 32 : tempVal;
  if (f <= 32) return "#38bdf8";
  if (f <= 45) return "#60a5fa";
  if (f <= 58) return "#34d399";
  if (f <= 72) return "#fbbf24";
  return "#f87171";
}

function parseForecastDate(dateOrIso) {
  if (!dateOrIso) return new Date(NaN);
  if (dateOrIso instanceof Date) return dateOrIso;
  if (typeof dateOrIso === "string") {
    const trimmed = dateOrIso.trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  return new Date(dateOrIso);
}

function localDayKey(dateOrIso) {
  const d = parseForecastDate(dateOrIso);
  if (isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatTimeShort(dateOrIso) {
  if (!dateOrIso) return "--";
  const d = dateOrIso instanceof Date ? dateOrIso : new Date(dateOrIso);
  if (isNaN(d.getTime())) return "--";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatHourShort(dateOrIso) {
  if (!dateOrIso) return "--";
  const d = dateOrIso instanceof Date ? dateOrIso : new Date(dateOrIso);
  if (isNaN(d.getTime())) return "--";
  return d.toLocaleTimeString([], { hour: "numeric" }).replace(" ", "");
}

function formatExpiry(dateOrIso) {
  if (!dateOrIso) return "Until further notice";
  const d = new Date(dateOrIso);
  if (isNaN(d.getTime())) return String(dateOrIso);
  return d.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

// Pure-JS lightweight solar position (NOAA approx.)
function computeSunPosition(date, lat, lon) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  const doy = Math.floor(diff / 86400000);
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const gamma = (2 * Math.PI / 365) * (doy - 1 + (hour - 12) / 24);
  const eqtime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const timeOffset = eqtime + 4 * lon;
  const tst = hour * 60 + timeOffset;
  let ha = tst / 4 - 180;
  if (ha < -180) ha += 360;
  const haRad = toRad(ha);
  const latRad = toRad(lat);
  const cosZen = clamp(
    Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(haRad),
    -1,
    1
  );
  const zen = Math.acos(cosZen);
  const elev = 90 - toDeg(zen);
  const cosAz = clamp(
    (Math.sin(decl) - Math.sin(latRad) * cosZen) / (Math.cos(latRad) * Math.sin(zen) || 1e-6),
    -1,
    1
  );
  let az = toDeg(Math.acos(cosAz));
  if (ha > 0) az = 360 - az;
  return { elev, az, decl };
}

function computeDaylightMinutes(date, lat, lon) {
  let mins = 0;
  const d0 = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
  for (let m = 0; m < 1440; m += 10) {
    const pos = computeSunPosition(new Date(d0.getTime() + m * 60000), lat, lon);
    if (pos.elev > -0.833) mins += 10;
  }
  return mins;
}

// Pure-JS lunar phase & approximate position (synodic cycle)
function computeMoonInfo(date, lat = 42.85, lon = -70.93) {
  const synodic = 29.53058867;
  // Reference known New Moon: 2000-01-06T18:14:00Z
  const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - ref) / 86400000;
  const frac = ((days / synodic) % 1 + 1) % 1;
  const age = frac * synodic;
  const illum = Math.round((1 - Math.cos(frac * 2 * Math.PI)) * 50);
  const phaseIndex = Math.floor(((frac + 0.0625) % 1) * 8) % 8;
  const name = MOON_PHASE_NAMES[phaseIndex];

  const daysToFull = ((0.5 - frac + 1) % 1) * synodic;
  const daysToNew = ((1.0 - frac + 1) % 1) * synodic;
  const nextFull = new Date(date.getTime() + daysToFull * 86400000);
  const nextNew = new Date(date.getTime() + daysToNew * 86400000);

  // Approximate lunar declination & hour angle relative to sun
  const sun = computeSunPosition(date, lat, lon);
  const elongationDeg = frac * 360;
  const moonAz = (sun.az - elongationDeg + 720) % 360;
  const approxLunarDecl = toRad(21) * Math.sin(toRad(((days / 27.32166) % 1) * 360));
  const localHourOffset = ((moonAz - 180) * Math.PI) / 180;
  const latRad = toRad(lat);
  const moonSinEl =
    Math.sin(latRad) * Math.sin(approxLunarDecl) +
    Math.cos(latRad) * Math.cos(approxLunarDecl) * Math.cos(localHourOffset);
  const moonElev = toDeg(Math.asin(clamp(moonSinEl, -1, 1)));

  return {
    frac,
    age,
    illum,
    name,
    nextFull,
    daysToFull: Math.max(0, Math.round(daysToFull)),
    nextNew,
    daysToNew: Math.max(0, Math.round(daysToNew)),
    az: moonAz,
    elev: moonElev,
  };
}

class PassableWeatherCard extends LitElement {
  static getConfigElement() {
    return document.createElement("passable-weather-card-editor");
  }

  static getStubConfig() {
    return {
      entity: "weather.home",
      show_header: false,
      show_footer: true,
      detail_mode: "popup",
      alert_layout: "auto",
      default_forecast: "daily",
      hourly_group_size: 4,
      forecast_mode: "chart",
      default_chart_attribute: "temperature_and_precipitation",
      show_sun_times: true,
      use_color_thresholds: true,
      show_attribute_selector: true,
      attribute_selector_style: "dropdown",
      show_inspector_bar: false,
      show_condition_effects: ["rain", "snow"],
      radar_mode: "native",
      basemap: "osm",
      radar_zoom: 9,
      radar_show_mrms: true,
      radar_show_nws_polygons: true,
      radar_show_lightning: true,
      lightning_alert_radius: 15,
      radar_show_earthquakes: false,
      radar_show_wildfires: false,
      enable_ecosystem_hooks: true,
    };
  }

  static get properties() {
    return {
      hass: { type: Object },
      config: { type: Object },
      _timeframe: { state: true },
      _hourlyGroup: { state: true },
      _viewMode: { state: true },
      _chartAttr: { state: true },
      _selectedSlot: { state: true },
      _visibleDayKey: { state: true },
      _unavailableDay: { state: true },
      _expandOpen: { state: true },
      _modalOpen: { state: true },
      _activeTab: { state: true },
      _dailyForecast: { state: true },
      _hourlyForecast: { state: true },
      _sunHour: { state: true },
      _radarZoom: { state: true },
      _radarCenterLat: { state: true },
      _radarCenterLon: { state: true },
      _radarViewportW: { state: true },
      _radarViewportH: { state: true },
      _radarFrame: { state: true },
      _radarPlaying: { state: true },
      _radarSpeed: { state: true },
      _radarLayerMrms: { state: true },
      _radarLayerPolygons: { state: true },
      _radarLayerLightning: { state: true },
      _radarLayerQuakes: { state: true },
      _radarLayerFires: { state: true },
      _radarLabelsOnTop: { state: true },
      _radarShowRings: { state: true },
      _noaaBrefTimes: { state: true },
      _noaaPcpnTimes: { state: true },
      _rainViewerFrames: { state: true },
      _rainViewerHost: { state: true },
      _nwsAlerts: { state: true },
      _quakesData: { state: true },
      _firesData: { state: true },
      _expandedAlertIdx: { state: true },
      _refreshing: { state: true },
    };
  }

  constructor() {
    super();
    this._timeframe = "daily";
    this._hourlyGroup = 4;
    this._viewMode = "chart";
    this._chartAttr = "temperature_and_precipitation";
    this._selectedSlot = 0;
    this._visibleDayKey = null;
    this._unavailableDay = null;
    this._lastDailySlot = 0;
    this._hourlyScrollRatio = 0;
    this._pendingScrollDayKey = null;
    this._pendingScrollSmooth = false;
    this._chartDragging = false;
    this._chartDragMoved = false;
    this._chartDragStartX = 0;
    this._chartDragStartScrollLeft = 0;
    this._sliderDragging = false;
    this._expandOpen = false;
    this._modalOpen = false;
    this._activeTab = "details";
    this._dailyForecast = null;
    this._hourlyForecast = null;
    this._sunHour = null;
    this._radarZoom = 9;
    this._radarCenterLat = null;
    this._radarCenterLon = null;
    this._radarViewportW = 0;
    this._radarViewportH = 0;
    this._radarFrame = 0;
    this._radarPlaying = false;
    this._radarSpeed = 1;
    this._radarLayerMrms = true;
    this._radarLayerPolygons = true;
    this._radarLayerLightning = true;
    this._radarLayerQuakes = false;
    this._radarLayerFires = false;
    this._radarLabelsOnTop = true;
    this._radarShowRings = true;
    this._noaaBrefTimes = [];
    this._noaaPcpnTimes = [];
    this._rainViewerFrames = [];
    this._rainViewerHost = "https://tilecache.rainviewer.com";
    this._nwsAlerts = [];
    this._quakesData = [];
    this._firesData = [];
    this._expandedAlertIdx = 0;
    this._refreshing = false;

    this._unsubDaily = null;
    this._unsubHourly = null;
    this._subscribedEntity = null;
    this._radarTimer = null;
    this._lastExternalFetch = 0;
    this._draggingRadar = false;
    this._dragStartX = 0;
    this._dragStartY = 0;
    this._dragStartLat = 0;
    this._dragStartLon = 0;
    this._embedCardEl = null;
    this._radarResizeObserver = null;
    this._observedRadarViewport = null;
    this._popupTouchStartY = undefined;
    this._popupTouchStartX = undefined;
    this._popupTouchCurrentY = undefined;
    this._popupTouchTarget = null;
    this._popupTouchDragging = false;
    this._popupTouchLockedHorizontal = false;
    this._closeModalTimer = null;
    this._swipeResetTimer = null;

    this._onKeyDown = (ev) => {
      if (ev.key === "Escape" && this._modalOpen) {
        this._closeModal();
      }
    };
  }

  setConfig(config) {
    if (!config) {
      throw new Error("Invalid configuration");
    }
    this.config = {
      show_header: false,
      show_footer: true,
      detail_mode: "popup",
      alert_layout: "auto",
      default_forecast: "daily",
      hourly_group_size: 4,
      forecast_mode: "chart",
      default_chart_attribute: "temperature_and_precipitation",
      show_sun_times: true,
      use_color_thresholds: true,
      show_attribute_selector: true,
      attribute_selector_style: "dropdown",
      show_inspector_bar: false,
      show_condition_effects: ["rain", "snow"],
      radar_mode: "native",
      basemap: "esri_canvas",
      radar_zoom: 9,
      radar_show_mrms: true,
      radar_show_nws_polygons: true,
      radar_show_lightning: true,
      lightning_alert_radius: 15,
      radar_show_earthquakes: false,
      radar_show_wildfires: false,
      enable_ecosystem_hooks: true,
      sun_entity: "sun.sun",
      moon_entity: "sensor.moon_phase",
      zone_entity: "zone.home",
      ...config,
    };

    if (this.config.basemap === "osm") {
      this.config.basemap = "esri_canvas";
    }

    this._timeframe = this.config.default_forecast || "daily";
    this._hourlyGroup = Number(this.config.hourly_group_size) || 4;
    this._viewMode = this.config.forecast_mode || "chart";
    this._chartAttr = this.config.default_chart_attribute || "temperature_and_precipitation";
    this._radarZoom = clamp(Number(this.config.radar_zoom) || 9, 5, 12);
    this._radarLayerMrms = this.config.radar_show_mrms !== false;
    this._radarLayerPolygons = this.config.radar_show_nws_polygons !== false;
    this._radarLayerLightning = this.config.radar_show_lightning !== false;
    this._radarLayerQuakes = this.config.radar_show_earthquakes === true;
    this._radarLayerFires = this.config.radar_show_wildfires === true;

    if (this._subscribedEntity && this._subscribedEntity !== this._resolveWeatherEntity()) {
      this._unsubscribeForecasts();
      this._subscribeForecasts();
    }
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return {
      columns: 12,
      min_columns: 6,
      rows: "auto",
      min_rows: 3,
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("keydown", this._onKeyDown);
    if (this.hass) {
      this._subscribeForecasts();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this._onKeyDown);
    clearTimeout(this._closeModalTimer);
    clearTimeout(this._swipeResetTimer);
    this._unsubscribeForecasts();
    this._stopRadarLoop();
    this._disconnectRadarViewportObserver();
  }

  _disconnectRadarViewportObserver() {
    if (this._radarResizeObserver) {
      this._radarResizeObserver.disconnect();
      this._radarResizeObserver = null;
    }
    this._observedRadarViewport = null;
  }

  _syncRadarViewportObserver() {
    const vp =
      this._modalOpen && this._activeTab === "radar" && this.config?.radar_mode !== "embed"
        ? this.shadowRoot?.querySelector(".radar-viewport")
        : null;
    if (!vp) {
      this._disconnectRadarViewportObserver();
      return;
    }
    const measure = () => {
      const w = vp.clientWidth;
      const h = vp.clientHeight;
      if (w > 0 && h > 0 && (w !== this._radarViewportW || h !== this._radarViewportH)) {
        this._radarViewportW = w;
        this._radarViewportH = h;
      }
    };
    if (vp !== this._observedRadarViewport) {
      this._disconnectRadarViewportObserver();
      this._observedRadarViewport = vp;
      measure();
      if (typeof ResizeObserver !== "undefined") {
        this._radarResizeObserver = new ResizeObserver(measure);
        this._radarResizeObserver.observe(vp);
      }
    }
  }

  updated(changedProps) {
    if (changedProps.has("hass") && this.hass) {
      const entityId = this._resolveWeatherEntity();
      if (entityId && entityId !== this._subscribedEntity) {
        this._subscribeForecasts();
      }
      if (this._embedCardEl) {
        this._embedCardEl.hass = this.hass;
      }
    }
    if (this._modalOpen && this._activeTab === "radar" && this.config?.radar_mode === "embed") {
      this._mountEmbedRadar();
    }
    this._syncRadarViewportObserver();
    if (this._pendingScrollDayKey && this._timeframe === "hourly" && !this._unavailableDay) {
      const targetKey = this._pendingScrollDayKey;
      const smooth = this._pendingScrollSmooth;
      this._pendingScrollDayKey = null;
      this._pendingScrollSmooth = false;
      requestAnimationFrame(() => this._scrollHourlyToDay(targetKey, smooth));
    }
  }

  _resolveWeatherEntity() {
    if (this.config?.entity) return this.config.entity;
    const states = this.hass?.states || {};
    if (states["weather.home"]) return "weather.home";
    return Object.keys(states).find((k) => k.startsWith("weather.")) || null;
  }

  _resolveAlertsEntity() {
    if (this.config?.alerts_entity) return this.config.alerts_entity;
    const states = this.hass?.states || {};
    if (states["sensor.home_weather_alerts"]) return "sensor.home_weather_alerts";
    return Object.keys(states).find((k) => k.startsWith("sensor.") && k.includes("weather_alert")) || null;
  }

  _resolveHourlySensor() {
    if (this.config?.hourly_forecast_entity) return this.config.hourly_forecast_entity;
    const states = this.hass?.states || {};
    if (states["sensor.hourly_weather_forecast_data"]) return "sensor.hourly_weather_forecast_data";
    return null;
  }

  _getHomeCoords() {
    const states = this.hass?.states || {};
    const zoneId = this.config?.zone_entity || "zone.home";
    const zone = states[zoneId];
    if (zone?.attributes?.latitude != null && zone?.attributes?.longitude != null) {
      return { lat: Number(zone.attributes.latitude), lon: Number(zone.attributes.longitude) };
    }
    if (this.hass?.config?.latitude != null && this.hass?.config?.longitude != null) {
      return { lat: Number(this.hass.config.latitude), lon: Number(this.hass.config.longitude) };
    }
    return { lat: 42.8517, lon: -70.9352 };
  }

  _isDarkMode() {
    if (this.hass?.themes?.darkMode === true) return true;
    if (this.hass?.themes?.darkMode === false) return false;
    return !document.documentElement.classList.contains("light");
  }

  _getWatchedEntityIds() {
    const c = this.config || {};
    const ids = new Set([
      this._resolveWeatherEntity(),
      c.temperature_entity,
      this._resolveAlertsEntity(),
      this._resolveHourlySensor(),
      c.sun_entity || "sun.sun",
      c.moon_entity || "sensor.moon_phase",
      c.zone_entity || "zone.home",
      c.window_recommendation_entity || "sensor.passable_climate_window_recommendation",
      c.hazard_veto_entity || "binary_sensor.passable_climate_weather_hazard_veto",
      c.storm_watch_active_entity || "binary_sensor.my_home_storm_watch_active",
      c.storm_watch_switch_entity || "switch.my_home_storm_watch",
      c.solar_today_entity || "sensor.energy_production_today",
      c.solar_remaining_entity || "sensor.energy_production_today_remaining",
      c.solar_tomorrow_entity || "sensor.energy_production_tomorrow",
      c.solar_reliability_entity || "sensor.helios_forecast_forecast_reliability",
    ]);
    for (let i = 1; i <= 7; i++) {
      ids.add(`sensor.helios_forecast_energy_day_${i}`);
    }
    return Array.from(ids).filter(Boolean);
  }

  shouldUpdate(changedProps) {
    if (!changedProps.has("hass")) return true;
    for (const key of changedProps.keys()) {
      if (key !== "hass") return true;
    }
    const oldHass = changedProps.get("hass");
    if (!oldHass || !this.hass) return true;
    if (oldHass.themes?.darkMode !== this.hass.themes?.darkMode) return true;

    const watched = this._getWatchedEntityIds();
    for (const id of watched) {
      if (oldHass.states[id] !== this.hass.states[id]) return true;
    }
    // Check Blitzortung geo_location updates
    const oldGeoKeys = Object.keys(oldHass.states).filter((k) => k.startsWith("geo_location."));
    const newGeoKeys = Object.keys(this.hass.states).filter((k) => k.startsWith("geo_location."));
    if (oldGeoKeys.length !== newGeoKeys.length) return true;
    for (const k of newGeoKeys) {
      if (oldHass.states[k] !== this.hass.states[k]) return true;
    }
    return false;
  }

  async _subscribeForecasts() {
    const entityId = this._resolveWeatherEntity();
    if (!entityId || !this.hass?.connection) return;
    this._unsubscribeForecasts();
    this._subscribedEntity = entityId;

    const trySub = async (type, assign) => {
      try {
        const unsub = await this.hass.connection.subscribeMessage(
          (msg) => {
            if (Array.isArray(msg?.forecast)) {
              assign(msg.forecast);
            }
          },
          { type: "weather/subscribe_forecast", entity_id: entityId, forecast_type: type }
        );
        return unsub;
      } catch (_err) {
        return null;
      }
    };

    this._unsubDaily = await trySub("daily", (f) => {
      this._dailyForecast = f;
    });
    this._unsubHourly = await trySub("hourly", (f) => {
      this._hourlyForecast = f;
    });
  }

  _unsubscribeForecasts() {
    if (typeof this._unsubDaily === "function") {
      try {
        this._unsubDaily();
      } catch (_e) { /* noop */ }
    }
    if (typeof this._unsubHourly === "function") {
      try {
        this._unsubHourly();
      } catch (_e) { /* noop */ }
    }
    this._unsubDaily = null;
    this._unsubHourly = null;
    this._subscribedEntity = null;
  }

  async _fetchExternalRadarData(force = false) {
    const now = Date.now();
    if (!force && now - this._lastExternalFetch < 5 * 60 * 1000) return;
    this._lastExternalFetch = now;
    const { lat, lon } = this._getHomeCoords();
    const isUS = isUsCoords(lat, lon);

    const tasks = [];
    if (isUS) {
      tasks.push(
        fetch("https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&version=1.3.0&request=GetCapabilities")
          .then((r) => (r.ok ? r.text() : null))
          .then((xml) => {
            if (!xml) return;
            const m = xml.match(/<Dimension name="time"[^>]*>([^<]+)<\/Dimension>/i);
            const sampled = sampleRecentTimes(m ? m[1] : "", 10);
            if (sampled.length > 0) {
              this._noaaBrefTimes = sampled;
              this._radarFrame = sampled.length - 1;
            }
          })
          .catch(() => {})
      );
      if (this._radarLayerMrms) {
        tasks.push(
          fetch("https://opengeo.ncep.noaa.gov/geoserver/conus/conus_pcpn_typ/ows?service=WMS&version=1.3.0&request=GetCapabilities")
            .then((r) => (r.ok ? r.text() : null))
            .then((xml) => {
              if (!xml) return;
              const m = xml.match(/<Dimension name="time"[^>]*>([^<]+)<\/Dimension>/i);
              const sampled = sampleRecentTimes(m ? m[1] : "", 10);
              if (sampled.length > 0) {
                this._noaaPcpnTimes = sampled;
              }
            })
            .catch(() => {})
        );
      }
    } else {
      tasks.push(
        fetch("https://api.rainviewer.com/public/weather-maps.json")
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.radar?.past?.length) {
              this._rainViewerHost = data.host || "https://tilecache.rainviewer.com";
              this._rainViewerFrames = data.radar.past.slice(-11);
              this._radarFrame = this._rainViewerFrames.length - 1;
            }
          })
          .catch(() => {})
      );
    }

    if (isUS && (this._radarLayerPolygons || !this._resolveAlertsEntity())) {
      tasks.push(
        fetch(`https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`, {
          headers: { Accept: "application/geo+json" },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (Array.isArray(data?.features)) {
              this._nwsAlerts = data.features;
            }
          })
          .catch(() => {})
      );
    }

    if (this._radarLayerQuakes) {
      tasks.push(
        fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson")
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (Array.isArray(data?.features)) {
              this._quakesData = data.features;
            }
          })
          .catch(() => {})
      );
    }

    if (this._radarLayerFires) {
      tasks.push(
        fetch("https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=1%3D1&outFields=IncidentName,DailyAcres&f=geojson&resultRecordCount=150")
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (Array.isArray(data?.features)) {
              this._firesData = data.features;
            }
          })
          .catch(() => {})
      );
    }

    await Promise.all(tasks);
  }

  async _mountEmbedRadar() {
    const host = this.shadowRoot?.querySelector(".embed-radar-host");
    if (!host) return;
    if (this._embedCardEl && host.contains(this._embedCardEl)) {
      this._embedCardEl.hass = this.hass;
      return;
    }
    try {
      const helpers = await window.loadCardHelpers?.();
      if (!helpers) return;
      const cfg = this.config.radar_embed_config || {
        type: "custom:weather-radar-card",
        data_source: "NOAA",
        zoom_level: this.config.radar_zoom || 9,
        show_marker: true,
        show_scale: true,
        show_range: true,
        show_playback: true,
        show_zoom: true,
        show_recenter: true,
        show_snow: true,
        markers: [{ entity: this.config.zone_entity || "zone.home" }],
      };
      const el = await helpers.createCardElement(cfg);
      el.hass = this.hass;
      host.innerHTML = "";
      host.appendChild(el);
      this._embedCardEl = el;
    } catch (_err) {
      // Fallback handled in template
    }
  }

  _getHourlySeriesRaw() {
    if (Array.isArray(this._hourlyForecast) && this._hourlyForecast.length > 0) {
      return this._hourlyForecast;
    }
    const sensorId = this._resolveHourlySensor();
    const sensorForecast = sensorId ? this.hass?.states?.[sensorId]?.attributes?.forecast : null;
    if (Array.isArray(sensorForecast) && sensorForecast.length > 0) {
      return sensorForecast;
    }
    const wObj = this.hass?.states?.[this._resolveWeatherEntity()];
    return Array.isArray(wObj?.attributes?.forecast) ? wObj.attributes.forecast : [];
  }

  _getDailySeriesRaw() {
    if (Array.isArray(this._dailyForecast) && this._dailyForecast.length > 0) {
      return this._dailyForecast;
    }
    // Synthesize 7-day daily summary from hourly forecast if daily subscription unavailable
    const hourly = this._getHourlySeriesRaw();
    if (!hourly.length) return [];
    const byDay = new Map();
    hourly.forEach((pt) => {
      const d = parseForecastDate(pt.datetime);
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(pt);
    });
    const days = [];
    for (const [, list] of byDay) {
      if (days.length >= 7) break;
      const temps = list.map((x) => Number(x.temperature)).filter((x) => !isNaN(x));
      const pops = list.map((x) => Number(x.precipitation_probability || 0));
      const precips = list
        .map((x) => (x.precipitation != null && x.precipitation !== "" && !isNaN(Number(x.precipitation)) ? Number(x.precipitation) : null))
        .filter((x) => x !== null);
      const winds = list.map((x) => Number(x.wind_speed || 0));
      const gusts = list.map((x) => Number(x.wind_gust_speed || x.wind_speed || 0));
      const hums = list.map((x) => Number(x.humidity || 0));
      const dews = list.map((x) => Number(x.dew_point || 0));
      const uvs = list.map((x) => Number(x.uv_index || 0));
      const clouds = list.map((x) => Number(x.cloud_coverage || 0));
      const presses = list.map((x) => Number(x.pressure || 0)).filter((x) => x > 0);
      days.push({
        datetime: list[0].datetime,
        condition: pickRepresentativeCondition(list),
        temperature: temps.length ? Math.round(Math.max(...temps)) : null,
        templow: temps.length ? Math.round(Math.min(...temps)) : null,
        precipitation_probability: Math.round(Math.max(...pops, 0)),
        precipitation: precips.length ? Number(precips.reduce((a, b) => a + b, 0).toFixed(2)) : null,
        wind_speed: Math.round(winds.reduce((a, b) => a + b, 0) / Math.max(1, winds.length)),
        wind_gust_speed: Math.round(Math.max(...gusts, 0)),
        humidity: Math.round(hums.reduce((a, b) => a + b, 0) / Math.max(1, hums.length)),
        dew_point: Math.round(dews.reduce((a, b) => a + b, 0) / Math.max(1, dews.length)),
        uv_index: Number(Math.max(...uvs, 0).toFixed(1)),
        cloud_coverage: Math.round(clouds.reduce((a, b) => a + b, 0) / Math.max(1, clouds.length)),
        pressure: presses.length ? Number((presses.reduce((a, b) => a + b, 0) / presses.length).toFixed(2)) : null,
      });
    }
    return days;
  }

  _getSolarDailyMap() {
    const states = this.hass?.states || {};
    const vals = [];
    for (let i = 1; i <= 7; i++) {
      const s = states[`sensor.helios_forecast_energy_day_${i}`];
      const v = s ? parseFloat(s.state) : NaN;
      vals.push(!isNaN(v) ? Number(v.toFixed(1)) : null);
    }
    return vals.some((v) => v != null) ? vals : null;
  }

  _getForecastSeries() {
    const sun = this.hass?.states?.[this.config.sun_entity || "sun.sun"];
    const nextRise = sun?.attributes?.next_rising ? new Date(sun.attributes.next_rising) : null;
    const nextSet = sun?.attributes?.next_setting ? new Date(sun.attributes.next_setting) : null;
    const solarDays = this._getSolarDailyMap();

    if (this._timeframe === "daily") {
      return this._getDailySeriesRaw()
        .slice(0, 7)
        .map((d, idx) => {
          const dt = parseForecastDate(d.datetime);
          const lbl = isNaN(dt.getTime()) ? `D${idx + 1}` : dt.toLocaleDateString([], { weekday: "short" });
          const dateLabel = isNaN(dt.getTime()) ? "" : `${dt.getMonth() + 1}/${dt.getDate()}`;
          const rawPrecip = d.precipitation != null && d.precipitation !== "" && !isNaN(Number(d.precipitation))
            ? Number(d.precipitation)
            : null;
          return {
            label: lbl,
            dateLabel,
            dayKey: localDayKey(d.datetime),
            datetime: d.datetime,
            condition: d.condition || "partlycloudy",
            high: d.temperature != null ? Math.round(d.temperature) : null,
            low: d.templow != null ? Math.round(d.templow) : (d.temperature != null ? Math.round(d.temperature - 10) : null),
            val: d.temperature != null ? Math.round(d.temperature) : 0,
            val2: d.templow != null ? Math.round(d.templow) : 0,
            pop: Math.round(Number(d.precipitation_probability || 0)),
            precip: rawPrecip,
            wind: Math.round(Number(d.wind_speed || 0)),
            gust: Math.round(Number(d.wind_gust_speed || d.wind_speed || 0)),
            hum: Math.round(Number(d.humidity || 0)),
            dew: Math.round(Number(d.dew_point || 0)),
            uv: Number(Number(d.uv_index || 0).toFixed(1)),
            cloud: Math.round(Number(d.cloud_coverage || 0)),
            press: d.pressure != null ? Number(Number(d.pressure).toFixed(2)) : null,
            solar: solarDays ? solarDays[idx] : null,
            solarUnit: "kWh",
            marker: null,
          };
        });
    }

    const allHourly = this._getHourlySeriesRaw().slice(0, 168);
    if (!allHourly.length) return [];
    const g = clamp(Number(this._hourlyGroup) || 4, 1, 6);
    const out = [];
    let i = 0;
    let prevDayKey = null;
    while (i < allHourly.length) {
      const chunkDayKey = localDayKey(allHourly[i].datetime);
      const chunk = [];
      while (
        i < allHourly.length &&
        chunk.length < g &&
        localDayKey(allHourly[i].datetime) === chunkDayKey
      ) {
        chunk.push(allHourly[i]);
        i++;
      }
      if (!chunk.length) break;
      const avg = (fn) => chunk.reduce((s, x) => s + Number(fn(x) || 0), 0) / chunk.length;
      const dt0 = parseForecastDate(chunk[0].datetime);
      const dayLabel = isNaN(dt0.getTime()) ? "" : dt0.toLocaleDateString([], { weekday: "short" });
      const dateLabel = isNaN(dt0.getTime()) ? "" : `${dt0.getMonth() + 1}/${dt0.getDate()}`;
      const isDayBoundary = chunkDayKey !== prevDayKey;
      prevDayKey = chunkDayKey;
      let marker = null;
      if (this.config.show_sun_times !== false) {
        for (const p of chunk) {
          const pd = new Date(p.datetime);
          if (nextRise && Math.abs(pd.getTime() - nextRise.getTime()) < 3600000 * 0.6) marker = "sunrise";
          if (nextSet && Math.abs(pd.getTime() - nextSet.getTime()) < 3600000 * 0.6) marker = "sunset";
        }
      }
      const precipVals = chunk
        .map((x) => (x.precipitation != null && x.precipitation !== "" && !isNaN(Number(x.precipitation)) ? Number(x.precipitation) : null))
        .filter((x) => x !== null);
      const precipTotal = precipVals.length ? Number(precipVals.reduce((a, b) => a + b, 0).toFixed(2)) : null;
      out.push({
        label: formatHourShort(dt0),
        dayKey: chunkDayKey,
        dayLabel,
        dateLabel,
        isDayBoundary,
        datetime: chunk[0].datetime,
        condition: pickRepresentativeCondition(chunk),
        high: Math.round(avg((x) => x.temperature)),
        low: Math.round(avg((x) => x.apparent_temperature ?? x.temperature)),
        val: Math.round(avg((x) => x.temperature)),
        val2: Math.round(avg((x) => x.apparent_temperature ?? x.temperature)),
        pop: Math.round(Math.max(...chunk.map((x) => Number(x.precipitation_probability || 0)))),
        precip: precipTotal,
        wind: Math.round(avg((x) => x.wind_speed)),
        gust: Math.round(Math.max(...chunk.map((x) => Number(x.wind_gust_speed || x.wind_speed || 0)))),
        hum: Math.round(avg((x) => x.humidity)),
        dew: Math.round(avg((x) => x.dew_point)),
        uv: Number(avg((x) => x.uv_index).toFixed(1)),
        cloud: Math.round(avg((x) => x.cloud_coverage)),
        press: Number(avg((x) => x.pressure).toFixed(2)),
        solar: null,
        solarUnit: "kW",
        marker,
      });
    }
    return out;
  }

  _getBlitzortungStrikes() {
    const states = this.hass?.states || {};
    const { lat, lon } = this._getHomeCoords();
    const strikes = [];
    const now = Date.now();
    Object.keys(states).forEach((k) => {
      if (!k.startsWith("geo_location.")) return;
      const st = states[k];
      const src = String(st?.attributes?.source || "").toLowerCase();
      if (!src.includes("blitzortung") && !k.toLowerCase().includes("lightning")) return;
      const slat = Number(st.attributes.latitude);
      const slon = Number(st.attributes.longitude);
      if (isNaN(slat) || isNaN(slon)) return;
      const pub = st.attributes.publication_date || st.last_updated;
      const ageMin = pub ? Math.max(0, (now - new Date(pub).getTime()) / 60000) : 0;
      if (ageMin > 35) return;
      const dist = haversineMiles(lat, lon, slat, slon);
      strikes.push({ entityId: k, lat: slat, lon: slon, ageMin, dist });
    });
    return strikes.sort((a, b) => a.dist - b.dist);
  }

  _getParsedAlerts() {
    const alerts = [];
    const alertId = this._resolveAlertsEntity();
    const alertObj = alertId ? this.hass?.states?.[alertId] : null;
    if (alertObj) {
      const count = parseInt(alertObj.state, 10) || 0;
      const attrs = alertObj.attributes || {};
      for (let i = 0; i < count; i++) {
        const title = attrs[`title_${i}`] ?? (i === 0 ? attrs.title : null);
        if (!title) continue;
        const severity = attrs[`severity_${i}`] ?? attrs.severity ?? "Advisory";
        const expires = attrs[`expires_${i}`] ?? attrs.expires ?? null;
        const description = attrs[`description_${i}`] ?? attrs.description ?? "";
        const sevLower = String(severity).toLowerCase();
        const tone = sevLower.includes("extreme") || sevLower.includes("severe") || sevLower.includes("warning") || sevLower.includes("moderate")
          ? "danger"
          : "warn";
        alerts.push({ title, short: title.split(" ").slice(0, 2).join(" "), severity, expires, description, tone, rank: tone === "danger" ? 3 : 2 });
      }
    } else if (Array.isArray(this._nwsAlerts) && this._nwsAlerts.length > 0) {
      this._nwsAlerts.forEach((f) => {
        const p = f.properties || {};
        const sev = p.severity || "Advisory";
        const tone = String(sev).toLowerCase().includes("severe") || String(sev).toLowerCase().includes("extreme") || String(sev).toLowerCase().includes("moderate")
          ? "danger"
          : "warn";
        alerts.push({
          title: p.event || p.headline || "Weather Alert",
          short: (p.event || "Alert").split(" ").slice(0, 2).join(" "),
          severity: sev,
          expires: p.expires || null,
          description: p.description || "",
          tone,
          rank: tone === "danger" ? 3 : 2,
        });
      });
    }
    return alerts.sort((a, b) => b.rank - a.rank);
  }

  _getPriorityChips(alerts, strikes, eco) {
    const chips = [];
    alerts.forEach((a) => chips.push({ label: a.short, tone: a.tone, rank: a.rank, tab: "alerts" }));
    const radius = Number(this.config?.lightning_alert_radius) || 15;
    if (this.config?.radar_show_lightning !== false && strikes.length > 0 && strikes[0].dist <= radius) {
      chips.push({
        label: `Lightning ${strikes[0].dist.toFixed(1)} mi`,
        tone: "danger",
        rank: 4,
        tab: "radar",
      });
    }
    if (eco.enabled && eco.stormWatchActive) {
      chips.push({ label: "Storm Watch", tone: "warn", rank: 2, tab: "alerts" });
    }
    if (eco.enabled && eco.hazardVeto && this._getResolvedAlertLayout() === "strip") {
      chips.push({ label: "Hazard Veto", tone: "info", rank: 1, tab: "details" });
    }
    return chips.sort((a, b) => b.rank - a.rank);
  }

  _getResolvedAlertLayout() {
    const cfg = this.config?.alert_layout || "auto";
    if (cfg !== "auto") return cfg;
    return this.config?.detail_mode === "expand" ? "strip" : "compact";
  }

  _getEcosystemData() {
    if (this.config?.enable_ecosystem_hooks === false) return { enabled: false };
    const s = this.hass?.states || {};
    const c = this.config || {};
    const winObj = s[c.window_recommendation_entity || "sensor.passable_climate_window_recommendation"];
    const vetoObj = s[c.hazard_veto_entity || "binary_sensor.passable_climate_weather_hazard_veto"];
    const swActiveObj = s[c.storm_watch_active_entity || "binary_sensor.my_home_storm_watch_active"];
    const swSwitchObj = s[c.storm_watch_switch_entity || "switch.my_home_storm_watch"];
    const solTodayObj = s[c.solar_today_entity || "sensor.energy_production_today"];
    const solRemObj = s[c.solar_remaining_entity || "sensor.energy_production_today_remaining"];
    const solTmrwObj = s[c.solar_tomorrow_entity || "sensor.energy_production_tomorrow"];
    const solRelObj = s[c.solar_reliability_entity || "sensor.helios_forecast_forecast_reliability"];

    const hasAny = !!(winObj || vetoObj || swActiveObj || swSwitchObj || solTodayObj || solRemObj);
    const solarToday = solTodayObj ? parseFloat(solTodayObj.state) : NaN;
    const solarRem = solRemObj ? parseFloat(solRemObj.state) : NaN;
    const solarTmrw = solTmrwObj ? parseFloat(solTmrwObj.state) : NaN;
    const solarRel = solRelObj ? parseFloat(solRelObj.state) : NaN;
    const producedPct = !isNaN(solarToday) && solarToday > 0 && !isNaN(solarRem)
      ? clamp(((solarToday - solarRem) / solarToday) * 100, 0, 100)
      : 0;

    return {
      enabled: hasAny,
      hasClimate: !!(winObj || vetoObj),
      windowAdvice: winObj?.state || null,
      dailyOutlook: winObj?.attributes?.daily_outlook_summary || null,
      hazardVeto: vetoObj?.state === "on",
      hazardReason: vetoObj?.attributes?.hazard_reason || winObj?.attributes?.hazard_veto_reason || null,
      hasStormWatch: !!(swActiveObj || swSwitchObj),
      stormWatchActive: swActiveObj?.state === "on",
      stormWatchSwitchId: swSwitchObj?.entity_id || null,
      stormWatchArmed: swSwitchObj?.state === "on",
      hasSolar: !isNaN(solarToday) || !isNaN(solarRem),
      solarToday: !isNaN(solarToday) ? solarToday : null,
      solarRem: !isNaN(solarRem) ? solarRem : null,
      solarTmrw: !isNaN(solarTmrw) ? solarTmrw : null,
      solarRel: !isNaN(solarRel) ? Math.round(solarRel) : null,
      solarPct: producedPct,
    };
  }

  _getPrecipBannerText() {
    const hourly = this._getHourlySeriesRaw().slice(0, 12);
    if (!hourly.length) return "Live radar mosaic ready";
    const firstWet = hourly.findIndex(
      (h) => Number(h.precipitation_probability || 0) >= 35 || /rain|snow|pour|hail|lightning/.test(String(h.condition || ""))
    );
    if (firstWet === 0) {
      const nextDry = hourly.findIndex(
        (h, i) => i > 0 && Number(h.precipitation_probability || 0) < 25 && !/rain|snow|pour/.test(String(h.condition || ""))
      );
      return nextDry > 0
        ? `Precipitation nearby · Clearing around ${formatTimeShort(hourly[nextDry].datetime)}`
        : "Active precipitation in area for the next several hours";
    }
    if (firstWet > 0) {
      return `Dry now · Next precipitation chance around ${formatTimeShort(hourly[firstWet].datetime)} (${Math.round(hourly[firstWet].precipitation_probability || 0)}%)`;
    }
    return "Clear & dry expected for the next 12 hours";
  }

  _openModal(tab = "details") {
    this._fireHaptic("light");
    this._activeTab = tab;
    this._modalOpen = true;
    if (this._radarCenterLat == null || this._radarCenterLon == null) {
      const { lat, lon } = this._getHomeCoords();
      this._radarCenterLat = lat;
      this._radarCenterLon = lon;
    }
    if (tab === "radar" || tab === "alerts") {
      this._fetchExternalRadarData(false);
    }
    if (tab === "radar") {
      this._radarPlaying = true;
      this._startRadarLoop();
    }
  }

  _closeModal() {
    clearTimeout(this._closeModalTimer);
    clearTimeout(this._swipeResetTimer);
    this._finalizeCloseModal();
  }

  _finalizeCloseModal() {
    this._modalOpen = false;
    this._stopRadarLoop();
    this._disconnectRadarViewportObserver();
    this._embedCardEl = null;
  }

  _handlePopupTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) return;
    const path = typeof e.composedPath === "function" ? e.composedPath() : [];
    const blocked = path.some((el) => {
      if (!el) return false;
      if (el.tagName === "INPUT" || el.tagName === "SELECT") return true;
      if (el.classList && (el.classList.contains("radar-viewport") || el.classList.contains("embed-radar-host"))) return true;
      return false;
    });
    if (blocked) return;

    const sheet = e.currentTarget;
    const scrollArea = sheet.querySelector(".popup-body");
    if (scrollArea && e.target && scrollArea.contains(e.target) && scrollArea.scrollTop > 0) return;

    clearTimeout(this._swipeResetTimer);
    this._popupTouchStartY = e.touches[0].clientY;
    this._popupTouchStartX = e.touches[0].clientX;
    this._popupTouchCurrentY = this._popupTouchStartY;
    this._popupTouchTarget = sheet;
    this._popupTouchDragging = false;
    this._popupTouchLockedHorizontal = false;
  }

  _handlePopupTouchMove(e) {
    if (this._popupTouchStartY === undefined || !this._popupTouchTarget || this._popupTouchLockedHorizontal) return;
    if (!e.touches || e.touches.length !== 1) return;
    const sheet = this._popupTouchTarget;
    const curY = e.touches[0].clientY;
    const curX = e.touches[0].clientX;
    const dy = curY - this._popupTouchStartY;
    const dx = curX - (this._popupTouchStartX ?? curX);

    if (!this._popupTouchDragging) {
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
        this._popupTouchLockedHorizontal = true;
        return;
      }
      if (dy > 6) {
        this._popupTouchDragging = true;
        sheet.style.animation = "none";
        sheet.style.transition = "none";
      } else {
        return;
      }
    }

    if (dy > 0) {
      if (e.cancelable) e.preventDefault();
      this._popupTouchCurrentY = curY;
      sheet.style.transform = `translateY(${dy}px)`;
      const backdrop = this.shadowRoot?.querySelector(".popup-backdrop");
      if (backdrop) {
        backdrop.style.animation = "none";
        backdrop.style.opacity = String(Math.max(0.2, 1 - dy / 360));
      }
    }
  }

  _handlePopupTouchEnd() {
    if (this._popupTouchStartY === undefined || !this._popupTouchTarget) return;
    const sheet = this._popupTouchTarget;
    const backdrop = this.shadowRoot?.querySelector(".popup-backdrop");
    const deltaY =
      this._popupTouchDragging && this._popupTouchCurrentY !== undefined
        ? this._popupTouchCurrentY - this._popupTouchStartY
        : 0;
    const wasDragging = this._popupTouchDragging;

    this._popupTouchStartY = undefined;
    this._popupTouchStartX = undefined;
    this._popupTouchCurrentY = undefined;
    this._popupTouchTarget = null;
    this._popupTouchDragging = false;
    this._popupTouchLockedHorizontal = false;

    if (deltaY > 80) {
      this._fireHaptic("light");
      sheet.style.transition = "transform 180ms ease-in, opacity 180ms ease-in";
      sheet.style.transform = "translateY(100%)";
      sheet.style.opacity = "0";
      if (backdrop) {
        backdrop.style.transition = "opacity 180ms ease-in";
        backdrop.style.opacity = "0";
      }
      clearTimeout(this._closeModalTimer);
      this._closeModalTimer = setTimeout(() => {
        this._finalizeCloseModal();
      }, 180);
    } else if (wasDragging) {
      sheet.style.transition = "transform 250ms cubic-bezier(0.2, 0, 0, 1)";
      sheet.style.transform = "translateY(0px)";
      if (backdrop) {
        backdrop.style.transition = "opacity 250ms cubic-bezier(0.2, 0, 0, 1)";
        backdrop.style.opacity = "1";
      }
      this._swipeResetTimer = setTimeout(() => {
        sheet.style.transition = "";
        sheet.style.transform = "";
        sheet.style.animation = "";
        if (backdrop) {
          backdrop.style.transition = "";
          backdrop.style.opacity = "";
          backdrop.style.animation = "";
        }
      }, 250);
    }
  }

  _startRadarLoop() {
    this._stopRadarLoop();
    if (!this._modalOpen || this._activeTab !== "radar" || !this._radarPlaying) return;
    const { lat, lon } = this._getHomeCoords();
    const total = isUsCoords(lat, lon)
      ? Math.max(1, this._noaaBrefTimes.length)
      : Math.max(1, this._rainViewerFrames.length);
    if (total <= 1) return;
    const interval = this._radarSpeed === 2 ? 380 : this._radarSpeed === 0.5 ? 1250 : 720;
    this._radarTimer = setInterval(() => {
      this._radarFrame = (this._radarFrame + 1) % total;
    }, interval);
  }

  _stopRadarLoop() {
    if (this._radarTimer) {
      clearInterval(this._radarTimer);
      this._radarTimer = null;
    }
  }

  _toggleStormWatch(entityId) {
    if (!entityId || !this.hass) return;
    this._fireHaptic("medium");
    this.hass.callService("switch", "toggle", { entity_id: entityId });
  }

  _fireHaptic(style = "light") {
    const ev = new Event("haptic", { bubbles: true, composed: true });
    ev.detail = style;
    this.dispatchEvent(ev);
  }

  _getHourlyDays(series) {
    const days = [];
    const seen = new Set();
    series.forEach((s, idx) => {
      if (!s.dayKey || seen.has(s.dayKey)) return;
      seen.add(s.dayKey);
      days.push({
        key: s.dayKey,
        label: s.dayLabel || "",
        dateLabel: s.dateLabel || "",
        firstIdx: idx,
      });
    });
    return days;
  }

  _scrollHourlyToDay(dayKey, smooth = false) {
    const series = this._getForecastSeries();
    if (!series.length) return;
    const targetIdx = Math.max(0, series.findIndex((s) => s.dayKey === dayKey));
    this._visibleDayKey = series[targetIdx]?.dayKey || dayKey;

    if (this._viewMode === "chart") {
      const scrollEl = this.shadowRoot?.querySelector(".forecast-chart-scroll");
      if (!scrollEl) return;
      const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
      const n = series.length;
      const padL = 28;
      const padR = 28;
      const slotStep = 56;
      const W = n > 7 ? padL + padR + (n - 1) * slotStep : 380;
      const targetX = ((padL + targetIdx * slotStep - 24) / W) * scrollEl.scrollWidth;
      const nextLeft = clamp(targetX, 0, maxScroll);
      scrollEl.scrollTo({ left: nextLeft, behavior: smooth ? "smooth" : "auto" });
      this._hourlyScrollRatio = maxScroll > 0 ? nextLeft / maxScroll : 0;
      const slider = this.shadowRoot?.querySelector(".hourly-slider");
      if (slider) slider.value = String(Math.round(this._hourlyScrollRatio * 1000));
      return;
    }

    if (this._viewMode === "list") {
      const listEl = this.shadowRoot?.querySelector(".forecast-list");
      const targetEl = listEl?.querySelector(`[data-day-key="${dayKey}"]`);
      if (listEl && targetEl) {
        listEl.scrollTo({
          top: Math.max(0, targetEl.offsetTop - listEl.offsetTop),
          behavior: smooth ? "smooth" : "auto",
        });
      }
    }
  }

  _syncVisibleDayFromScroll(scrollEl, series) {
    if (!scrollEl || !series.length) return;
    const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    const ratio = maxScroll > 0 ? clamp(scrollEl.scrollLeft / maxScroll, 0, 1) : 0;
    this._hourlyScrollRatio = ratio;
    if (!this._sliderDragging) {
      const slider = this.shadowRoot?.querySelector(".hourly-slider");
      if (slider) slider.value = String(Math.round(ratio * 1000));
    }
    const padL = 28;
    const slotStep = 56;
    const n = series.length;
    const W = n > 7 ? padL * 2 + (n - 1) * slotStep : 380;
    const svgX = ((scrollEl.scrollLeft + scrollEl.clientWidth * 0.25) / Math.max(1, scrollEl.scrollWidth)) * W;
    const idx = clamp(Math.round((svgX - padL) / slotStep), 0, n - 1);
    const nextKey = series[idx]?.dayKey;
    if (nextKey && nextKey !== this._visibleDayKey) {
      this._visibleDayKey = nextKey;
    }
  }

  _onHourlySliderInput(e, series) {
    const ratio = clamp(Number(e.target.value) / 1000, 0, 1);
    this._hourlyScrollRatio = ratio;
    const scrollEl = this.shadowRoot?.querySelector(".forecast-chart-scroll");
    if (!scrollEl || !series.length) return;
    const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    scrollEl.scrollLeft = ratio * maxScroll;
    const padL = 28;
    const slotStep = 56;
    const n = series.length;
    const W = n > 7 ? padL * 2 + (n - 1) * slotStep : 380;
    const svgX = ((scrollEl.scrollLeft + scrollEl.clientWidth * 0.25) / Math.max(1, scrollEl.scrollWidth)) * W;
    const idx = clamp(Math.round((svgX - padL) / slotStep), 0, n - 1);
    const nextKey = series[idx]?.dayKey;
    if (nextKey && nextKey !== this._visibleDayKey) {
      this._visibleDayKey = nextKey;
    }
  }

  _onHourlyChartPointerDown(e) {
    if (e.pointerType !== "mouse") return;
    this._chartDragging = true;
    this._chartDragMoved = false;
    this._chartDragStartX = e.clientX;
    this._chartDragStartScrollLeft = e.currentTarget.scrollLeft;
  }

  _onHourlyChartPointerMove(e) {
    if (!this._chartDragging) return;
    const dx = e.clientX - this._chartDragStartX;
    if (Math.abs(dx) > 5) {
      this._chartDragMoved = true;
      e.currentTarget.scrollLeft = this._chartDragStartScrollLeft - dx;
    }
  }

  _onHourlyChartPointerUp() {
    this._chartDragging = false;
  }

  _onHourlyChartWheel(e) {
    const el = e.currentTarget;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    if (
      Math.abs(e.deltaY) > Math.abs(e.deltaX) &&
      ((e.deltaY > 0 && el.scrollLeft < maxScroll) || (e.deltaY < 0 && el.scrollLeft > 0))
    ) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  }

  _onHourlyListScroll(e) {
    const listEl = e.currentTarget;
    const dividers = Array.from(listEl.querySelectorAll(".list-day-divider"));
    if (!dividers.length) return;
    let active = dividers[0].getAttribute("data-day-key");
    const threshold = listEl.scrollTop + 24;
    for (const div of dividers) {
      if (div.offsetTop - listEl.offsetTop <= threshold) {
        active = div.getAttribute("data-day-key");
      } else {
        break;
      }
    }
    if (active && active !== this._visibleDayKey) {
      this._visibleDayKey = active;
    }
  }

  _handleSlotClick(slot, idx) {
    if (this._chartDragMoved) {
      this._chartDragMoved = false;
      return;
    }
    if (this._timeframe === "daily" && slot?.datetime) {
      const dayKey = slot.dayKey || localDayKey(slot.datetime);
      if (dayKey) {
        this._fireHaptic("light");
        this._lastDailySlot = idx;
        const allHourly = this._getHourlySeriesRaw().slice(0, 168);
        const hasDay = allHourly.some((pt) => localDayKey(pt.datetime) === dayKey);
        this._timeframe = "hourly";
        if (this._chartAttr === "solar") {
          this._chartAttr = "temperature_and_precipitation";
        }
        if (hasDay) {
          this._unavailableDay = null;
          this._visibleDayKey = dayKey;
          this._pendingScrollDayKey = dayKey;
          this._pendingScrollSmooth = false;
          const nextSeries = this._getForecastSeries();
          const targetIdx = nextSeries.findIndex((s) => s.dayKey === dayKey);
          this._selectedSlot = targetIdx >= 0 ? targetIdx : 0;
        } else {
          this._unavailableDay = {
            key: dayKey,
            label: slot.label || "",
            dateLabel: slot.dateLabel || "",
          };
          this._visibleDayKey = null;
          this._pendingScrollDayKey = null;
          this._selectedSlot = 0;
        }
        return;
      }
    }
    this._selectedSlot = idx;
    if (this._timeframe === "hourly" && slot?.dayKey) {
      this._visibleDayKey = slot.dayKey;
    }
  }

  _renderConditionEffects(condition) {
    const allowed = Array.isArray(this.config?.show_condition_effects)
      ? this.config.show_condition_effects
      : [];
    const showRain = allowed.includes("rain") && /rain|pour|lightning/.test(condition || "");
    const showSnow = allowed.includes("snow") && /snow/.test(condition || "");
    if (!showRain && !showSnow) return html``;

    const count = 16;
    const items = Array.from({ length: count }, (_, i) => i);
    return html`
      <div class="effects-layer" aria-hidden="true">
        ${items.map((i) =>
          showSnow
            ? html`<span
                class="snow-flake"
                style="left:${(i * 6.3 + 2) % 98}%;width:${3.5 + (i % 3) * 1.6}px;height:${3.5 + (i % 3) * 1.6}px;animation-duration:${2.8 + (i % 4) * 0.65}s;animation-delay:-${(i * 0.37) % 3}s;"
              ></span>`
            : html`<span
                class="rain-drop"
                style="left:${(i * 6.1 + 1.5) % 99}%;animation-duration:${0.65 + (i % 5) * 0.12}s;animation-delay:-${(i * 0.21) % 1.2}s;"
              ></span>`
        )}
      </div>
    `;
  }

  _renderMoonSvg(frac, size = 40) {
    const r = size / 2 - 2;
    const cx = size / 2;
    const cy = size / 2;
    const f = ((frac % 1) + 1) % 1;
    const waxing = f <= 0.5;
    const k = Math.cos(f * Math.PI * 2);
    const rx = Math.abs(k) * r;
    const path = waxing
      ? `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${k < 0 ? 0 : 1} ${cx} ${cy - r} Z`
      : `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${k < 0 ? 1 : 0} ${cx} ${cy - r} Z`;
    return svg`
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--m3-surface-highest)" stroke="var(--m3-outline-variant)" stroke-width="1"></circle>
        <path d="${path}" fill="var(--m3-moon-lit)"></path>
      </svg>
    `;
  }

  _renderConditionSvgGlyph(condition) {
    const cloudPath = "M7 14h10a3.2 3.2 0 0 0 .4-6.37 4.7 4.7 0 0 0-8.9-1.15A3.6 3.6 0 0 0 7 14Z";
    const midCloudPath = "M6.5 18h11a3.5 3.5 0 0 0 .5-6.96 5 5 0 0 0-9.5-1.18A4 4 0 0 0 6.5 18Z";

    let glyph;
    switch (condition) {
      case "sunny":
        glyph = svg`
          <circle cx="12" cy="12" r="4.5" fill="#fbbf24"></circle>
          <g stroke="#fbbf24" stroke-width="2" stroke-linecap="round">
            <line x1="12" y1="2.5" x2="12" y2="5"></line>
            <line x1="12" y1="19" x2="12" y2="21.5"></line>
            <line x1="2.5" y1="12" x2="5" y2="12"></line>
            <line x1="19" y1="12" x2="21.5" y2="12"></line>
            <line x1="5.3" y1="5.3" x2="7.1" y2="7.1"></line>
            <line x1="16.9" y1="16.9" x2="18.7" y2="18.7"></line>
            <line x1="5.3" y1="18.7" x2="7.1" y2="16.9"></line>
            <line x1="16.9" y1="7.1" x2="18.7" y2="5.3"></line>
          </g>
        `;
        break;
      case "clear-night":
        glyph = svg`
          <path d="M16.5 14.8A6.5 6.5 0 0 1 9.2 5.5a6.8 6.8 0 1 0 9.8 8.3 6.2 6.2 0 0 1-2.5 1Z" fill="#c084fc"></path>
          <circle cx="17.2" cy="6.6" r="1.2" fill="#c084fc" opacity="0.9"></circle>
          <circle cx="19.8" cy="9.4" r="0.85" fill="#c084fc" opacity="0.7"></circle>
        `;
        break;
      case "cloudy":
        glyph = svg`
          <path d="M9.5 13h9a2.8 2.8 0 0 0 .3-5.58 4.2 4.2 0 0 0-7.9-1.05A3.2 3.2 0 0 0 9.5 13Z" fill="#64748b" opacity="0.58"></path>
          <path d="${midCloudPath}" fill="#94a3b8"></path>
        `;
        break;
      case "rainy":
        glyph = svg`
          <path d="${cloudPath}" fill="#94a3b8"></path>
          <g stroke="#38bdf8" stroke-width="2" stroke-linecap="round">
            <line x1="8.5" y1="16.6" x2="7.3" y2="20.4"></line>
            <line x1="12.7" y1="16.6" x2="11.5" y2="20.4"></line>
            <line x1="16.9" y1="16.6" x2="15.7" y2="20.4"></line>
          </g>
        `;
        break;
      case "pouring":
        glyph = svg`
          <path d="${cloudPath}" fill="#64748b"></path>
          <g stroke="#0ea5e9" stroke-width="2" stroke-linecap="round">
            <line x1="7.2" y1="16" x2="5.7" y2="21"></line>
            <line x1="11" y1="16" x2="9.5" y2="21"></line>
            <line x1="14.8" y1="16" x2="13.3" y2="21"></line>
            <line x1="18.6" y1="16" x2="17.1" y2="21"></line>
          </g>
        `;
        break;
      case "snowy":
        glyph = svg`
          <path d="${cloudPath}" fill="#94a3b8"></path>
          <g fill="#7dd3fc">
            <circle cx="8" cy="17.8" r="1.45"></circle>
            <circle cx="12.2" cy="19.6" r="1.45"></circle>
            <circle cx="16.4" cy="17.8" r="1.45"></circle>
            <circle cx="10" cy="21.4" r="1"></circle>
          </g>
        `;
        break;
      case "snowy-rainy":
        glyph = svg`
          <path d="${cloudPath}" fill="#94a3b8"></path>
          <g stroke="#38bdf8" stroke-width="2" stroke-linecap="round">
            <line x1="8.2" y1="16.6" x2="7" y2="20.5"></line>
            <line x1="15.4" y1="16.6" x2="14.2" y2="20.5"></line>
          </g>
          <g fill="#e879f9">
            <circle cx="11.4" cy="18.5" r="1.4"></circle>
            <circle cx="18" cy="18.5" r="1.3"></circle>
          </g>
        `;
        break;
      case "hail":
        glyph = svg`
          <path d="${cloudPath}" fill="#94a3b8"></path>
          <g fill="#38bdf8">
            <polygon points="8,16.4 9.5,18.2 8,20 6.5,18.2"></polygon>
            <polygon points="12.4,18.1 13.9,19.9 12.4,21.7 10.9,19.9"></polygon>
            <polygon points="16.6,16.4 18.1,18.2 16.6,20 15.1,18.2"></polygon>
          </g>
        `;
        break;
      case "lightning":
        glyph = svg`
          <path d="${cloudPath}" fill="#64748b"></path>
          <polygon points="13.2,12.5 8.8,18.2 11.8,18.2 10.8,22.5 15.8,16.5 12.7,16.5" fill="#fbbf24"></polygon>
        `;
        break;
      case "lightning-rainy":
        glyph = svg`
          <path d="${cloudPath}" fill="#64748b"></path>
          <g stroke="#38bdf8" stroke-width="1.9" stroke-linecap="round">
            <line x1="7.6" y1="16.8" x2="6.5" y2="20.5"></line>
            <line x1="17.8" y1="16.8" x2="16.7" y2="20.5"></line>
          </g>
          <polygon points="13.1,13 9.4,17.9 12,17.9 11.1,22 15.4,16.7 12.8,16.7" fill="#fbbf24"></polygon>
        `;
        break;
      case "fog":
        glyph = svg`
          <path d="M6.8 11.5h10.4a2.8 2.8 0 0 0 .3-5.58 4.2 4.2 0 0 0-7.9-1.05 3.1 3.1 0 0 0-2.8 6.63Z" fill="#94a3b8"></path>
          <g stroke="#94a3b8" stroke-width="2" stroke-linecap="round">
            <line x1="4.5" y1="14.5" x2="19.5" y2="14.5"></line>
            <line x1="6.5" y1="17.8" x2="17.5" y2="17.8"></line>
            <line x1="8.5" y1="21" x2="15.5" y2="21"></line>
          </g>
        `;
        break;
      case "windy":
      case "windy-variant":
        glyph = svg`
          <g fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round">
            <path d="M3 9.5h11.5a2.5 2.5 0 1 0-2.2-3.6"></path>
            <path d="M3 13.5h15a2.8 2.8 0 1 1-2.5 4.1"></path>
            <path d="M4.5 17.5h6.8a2 2 0 1 1-1.8 2.9"></path>
          </g>
        `;
        break;
      case "exceptional":
        glyph = svg`
          <path d="M12 3.8 21 19.6H3L12 3.8Z" fill="none" stroke="#f87171" stroke-width="2" stroke-linejoin="round"></path>
          <line x1="12" y1="9.5" x2="12" y2="14.3" stroke="#f87171" stroke-width="2" stroke-linecap="round"></line>
          <circle cx="12" cy="17" r="1.15" fill="#f87171"></circle>
        `;
        break;
      case "partlycloudy":
      default:
        glyph = svg`
          <circle cx="9.2" cy="9.2" r="3.6" fill="#fbbf24"></circle>
          <g stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round">
            <line x1="9.2" y1="2.8" x2="9.2" y2="4.2"></line>
            <line x1="2.8" y1="9.2" x2="4.2" y2="9.2"></line>
            <line x1="4.7" y1="4.7" x2="5.7" y2="5.7"></line>
            <line x1="13.7" y1="4.7" x2="12.7" y2="5.7"></line>
          </g>
          <path d="M8.5 18.8h9.2a3 3 0 0 0 .4-5.97 4.4 4.4 0 0 0-8.2-1.1A3.4 3.4 0 0 0 8.5 18.8Z" fill="#94a3b8"></path>
        `;
        break;
    }

    return glyph;
  }

  _renderConditionSvgIcon(condition, cx, cy, size = 20) {
    const tx = (cx - size / 2).toFixed(1);
    const ty = (cy - size / 2).toFixed(1);
    const sc = (size / 24).toFixed(3);
    return svg`
      <g transform="translate(${tx}, ${ty}) scale(${sc})" aria-hidden="true">${this._renderConditionSvgGlyph(condition)}</g>
    `;
  }

  _renderConditionHtmlIcon(condition, size = 28, label = "") {
    return html`
      <svg
        class="condition-svg-icon"
        width="${size}"
        height="${size}"
        viewBox="0 0 24 24"
        role="img"
        aria-label="${label || condition}"
        style="width:${size}px;height:${size}px;flex-shrink:0;display:block;"
      >
        ${this._renderConditionSvgGlyph(condition)}
      </svg>
    `;
  }

  _renderForecastEmptyState() {
    if (this._timeframe === "hourly" && this._unavailableDay) {
      return html`
        <div class="empty-msg">
          <div>
            Hourly forecast unavailable for ${this._unavailableDay.label}${this._unavailableDay.dateLabel ? ` (${this._unavailableDay.dateLabel})` : ""}.
          </div>
          <div class="empty-actions">
            <button
              class="pill-chip info"
              @click=${() => {
                this._timeframe = "daily";
                this._unavailableDay = null;
                this._selectedSlot = this._lastDailySlot || 0;
              }}
            >Back to Daily</button>
            <button
              class="pill-chip neutral"
              @click=${() => {
                this._unavailableDay = null;
                this._visibleDayKey = null;
                this._selectedSlot = 0;
              }}
            >Available Hours</button>
          </div>
        </div>
      `;
    }
    return html`<div class="empty-msg">Forecast data loading…</div>`;
  }

  _renderForecastChart(series, tempUnit, precipUnit = "in") {
    if (this._timeframe === "hourly" && this._unavailableDay) {
      return this._renderForecastEmptyState();
    }
    if (!series.length) {
      return this._renderForecastEmptyState();
    }
    const attr = this._chartAttr;
    const n = series.length;
    const isHourly = this._timeframe === "hourly";
    const isScrollable = isHourly && n > 7;
    const slotStep = 56;
    const padL = isHourly ? 28 : 26;
    const padR = isHourly ? 28 : 26;
    const W = isScrollable ? padL + padR + (n - 1) * slotStep : 380;
    const precipLabels = series.map((s) => formatPrecipAmount(s.precip, precipUnit, true));
    const hasPrecipRow = attr === "temperature_and_precipitation" && precipLabels.some(Boolean);

    let primary = series.map((s) => s.val);
    let secondary = series.map((s) => s.val2);
    let bars = series.map((s) => s.pop);
    let unit = "°";
    let barColor = "var(--m3-cool)";
    let barLabel = (v) => (v > 0 ? `${v}%` : "");
    if (attr === "temperature_and_precipitation") {
      barLabel = () => "";
      if (series.every((s) => s.pop === 0) && hasPrecipRow) {
        const maxPrecip = Math.max(...series.map((s) => Number(s.precip || 0)), 0.01);
        bars = series.map((s) => (Number(s.precip || 0) / maxPrecip) * 100);
      }
    }
    let stops = series
      .map((s, i) => svg`<stop offset="${(i / Math.max(1, n - 1)) * 100}%" stop-color="${this.config.use_color_thresholds !== false ? tempColor(s.val, tempUnit) : "var(--m3-primary)"}"></stop>`);
    let areaColor = "var(--m3-primary)";

    if (attr === "wind") {
      primary = series.map((s) => s.gust);
      secondary = series.map((s) => s.wind);
      bars = series.map((s) => Math.min(100, s.wind * 3));
      unit = "";
      barLabel = () => "";
      stops = svg`<stop offset="0%" stop-color="#38bdf8"></stop><stop offset="100%" stop-color="#fbbf24"></stop>`;
    } else if (attr === "humidity") {
      primary = series.map((s) => s.hum);
      secondary = series.map((s) => s.dew);
      bars = series.map((s) => s.hum);
      unit = "%";
      barLabel = () => "";
      stops = svg`<stop offset="0%" stop-color="#38bdf8"></stop><stop offset="100%" stop-color="#818cf8"></stop>`;
    } else if (attr === "uv_clouds") {
      primary = series.map((s) => s.cloud);
      secondary = null;
      bars = series.map((s) => Math.min(100, s.uv * 16));
      unit = "%";
      barColor = "var(--m3-warn)";
      barLabel = () => "";
      stops = svg`<stop offset="0%" stop-color="#94a3b8"></stop><stop offset="100%" stop-color="#60a5fa"></stop>`;
    } else if (attr === "solar") {
      primary = series.map((s) => s.solar ?? 0);
      secondary = null;
      bars = series.map((s) => s.cloud);
      unit = "";
      barColor = "#94a3b8";
      areaColor = "#fbbf24";
      barLabel = (_v, idx) => (series[idx].cloud >= 65 ? `${series[idx].cloud}%` : "");
      stops = svg`<stop offset="0%" stop-color="#fbbf24"></stop><stop offset="100%" stop-color="#f97316"></stop>`;
    } else if (attr === "pressure") {
      primary = series.map((s) => s.press ?? 29.92);
      secondary = null;
      bars = series.map(() => 0);
      unit = "";
      barLabel = () => "";
      stops = svg`<stop offset="0%" stop-color="#a78bfa"></stop><stop offset="100%" stop-color="#38bdf8"></stop>`;
    }

    const showInlineLow =
      attr === "temperature_and_precipitation" &&
      !isHourly &&
      Array.isArray(secondary) &&
      secondary.length === n;
    const hasPopRow = attr === "temperature_and_precipitation" && series.some((s) => s.pop > 0);
    const hasSubRow =
      attr !== "pressure" &&
      !showInlineLow &&
      !(attr === "temperature_and_precipitation" && (hasPopRow || hasPrecipRow));

    const hasDayHeader = isHourly && series.some((s) => s.isDayBoundary);
    const dayHeaderH = hasDayHeader ? 18 : 0;
    const iconSize = 30;
    const iconY = dayHeaderH + 17;
    const iconBottom = iconY + iconSize / 2;
    const hasSunMarker = series.some((s) => s.marker);
    const sunLabelY = iconBottom + 12;
    const sunLineTopY = sunLabelY + 4;
    const plotTopY = iconBottom + 26 + (hasSunMarker ? 11 : 0);
    const plotBotY = plotTopY + (showInlineLow ? 64 : 68);
    const botY = showInlineLow ? plotBotY + 24 : plotBotY;
    const hasDateRow = !isHourly && series.some((s) => s.dateLabel);
    const labelY = botY + 17;
    const dateY = labelY + 14;
    let cursorY = hasDateRow ? dateY : labelY;
    const subY = hasSubRow ? (cursorY += 15) : cursorY;
    const popY = hasPopRow ? (cursorY += 15) : cursorY;
    const precipY = hasPrecipRow ? (cursorY += 14) : cursorY;
    const H = cursorY + 7;

    const stepX = n > 1 ? (W - padL - padR) / (n - 1) : 0;
    const xOf = (i) => (n === 1 ? W / 2 : padL + i * stepX);
    const boundaryIndices = hasDayHeader
      ? series.reduce((acc, s, idx) => {
          if (s.isDayBoundary) acc.push(idx);
          return acc;
        }, [])
      : [];
    const lowStops = showInlineLow
      ? series.map(
          (s, i) =>
            svg`<stop offset="${(i / Math.max(1, n - 1)) * 100}%" stop-color="${this.config.use_color_thresholds !== false ? tempColor(s.val2, tempUnit) : "var(--m3-on-surface-variant)"}"></stop>`
        )
      : "";

    const allVals = secondary ? primary.concat(secondary) : primary;
    let minV = Math.min(...allVals);
    let maxV = Math.max(...allVals);
    if (attr === "pressure") {
      minV -= 0.1;
      maxV += 0.1;
    } else if (attr === "solar") {
      minV = 0;
      maxV = Math.max(maxV * 1.18, 2.5);
    } else {
      minV -= 4;
      maxV += 4;
    }
    const span = Math.max(0.1, maxV - minV);
    const yOf = (v) => plotBotY - ((v - minV) / span) * (plotBotY - plotTopY);
    const linePath = (arr) => arr.map((v, i) => `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`).join(" ");
    const pPath = linePath(primary);
    const sPath = secondary ? linePath(secondary) : "";
    const areaPath = `${pPath} L ${xOf(n - 1).toFixed(1)} ${botY} L ${xOf(0).toFixed(1)} ${botY} Z`;
    const barW = Math.max(14, Math.min(30, stepX * 0.56));
    const maxBarH = showInlineLow ? 34 : 40;

    const chartSvg = html`
      <svg
        viewBox="0 0 ${W} ${H}"
        class="forecast-svg ${isScrollable ? "scrollable" : ""}"
        style="${isScrollable ? `width:${((W / 380) * 100).toFixed(2)}%;height:auto;` : ""}"
        role="img"
        aria-label="${isHourly ? "Hourly weather forecast chart" : "Weather forecast chart"}"
      >
        <defs>
          <linearGradient id="pwcLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">${stops}</linearGradient>
          ${showInlineLow
            ? svg`<linearGradient id="pwcLowLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">${lowStops}</linearGradient>`
            : ""}
          <linearGradient id="pwcAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${areaColor}" stop-opacity="0.22"></stop>
            <stop offset="100%" stop-color="${areaColor}" stop-opacity="0"></stop>
          </linearGradient>
        </defs>

        ${boundaryIndices.map((bIdx, pos) => {
          const bx = bIdx === 0 ? Math.max(8, xOf(0) - 20) : xOf(bIdx) - stepX / 2;
          const nextB = boundaryIndices[pos + 1];
          const hasRoom = bIdx > 0 || nextB == null || nextB - bIdx >= 2;
          return svg`
            <g>
              ${bIdx > 0
                ? svg`<line x1="${bx.toFixed(1)}" y1="2" x2="${bx.toFixed(1)}" y2="${botY + 18}" stroke="var(--m3-outline-variant)" stroke-width="1" stroke-dasharray="3 3" opacity="0.85"></line>`
                : ""}
              ${hasRoom
                ? svg`<text x="${(bIdx === 0 ? bx : bx + 6).toFixed(1)}" y="13" text-anchor="start" font-size="11.5" font-weight="800" fill="var(--m3-primary)">${series[bIdx].dayLabel} ${series[bIdx].dateLabel}</text>`
                : ""}
            </g>
          `;
        })}

        <line x1="${padL - 8}" y1="${botY}" x2="${W - padR + 8}" y2="${botY}" stroke="var(--m3-outline-variant)" stroke-width="1"></line>

        ${series.map((s, i) =>
          s.marker
            ? svg`
              <g>
                <line x1="${xOf(i)}" y1="${sunLineTopY}" x2="${xOf(i)}" y2="${botY}" stroke="var(--m3-warn)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8"></line>
                <text x="${xOf(i)}" y="${sunLabelY}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--m3-warn)">${s.marker === "sunrise" ? "Rise" : "Set"}</text>
              </g>
            `
            : ""
        )}

        ${bars.map((v, i) => {
          const bh = (clamp(v, 0, 100) / 100) * maxBarH;
          const lbl = barLabel(v, i);
          return svg`
            <g @click=${() => this._handleSlotClick(series[i], i)} style="cursor:pointer;">
              ${bh > 0 ? svg`<rect x="${(xOf(i) - barW / 2).toFixed(1)}" y="${(botY - bh).toFixed(1)}" width="${barW}" height="${bh.toFixed(1)}" rx="4" fill="${barColor}" opacity="${i === this._selectedSlot ? "0.42" : "0.22"}"></rect>` : ""}
              ${lbl ? svg`<text x="${xOf(i)}" y="${(botY - Math.max(bh, 4) - 5).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${barColor}">${lbl}</text>` : ""}
            </g>
          `;
        })}

        <path d="${areaPath}" fill="url(#pwcAreaGrad)"></path>
        ${sPath ? svg`<path d="${sPath}" fill="none" stroke="${showInlineLow ? "url(#pwcLowLineGrad)" : "var(--m3-on-surface-variant)"}" stroke-width="${showInlineLow ? "2" : "1.6"}" stroke-dasharray="4 4" opacity="${showInlineLow ? "0.78" : "0.65"}"></path>` : ""}
        <path d="${pPath}" fill="none" stroke="url(#pwcLineGrad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>

        ${series.map((s, i) => {
          const cx = xOf(i);
          const cy = yOf(primary[i]);
          const cyLow = showInlineLow ? yOf(secondary[i]) : null;
          const isSel = i === this._selectedSlot;
          const meta = CONDITION_META[s.condition] || CONDITION_META.partlycloudy;
          const precipTitle = precipLabels[i] ? ` · ${formatPrecipAmount(s.precip, precipUnit, false)}` : "";
          const clickHint = !isHourly ? " · Tap for hourly" : "";
          const titlePrefix = isHourly && s.dayLabel ? `${s.dayLabel} ${s.dateLabel} ` : "";
          const titleDate = !isHourly && s.dateLabel ? ` (${s.dateLabel})` : "";
          const ptText = attr === "pressure" ? primary[i].toFixed(1) : `${primary[i]}${unit}`;
          const dotColor = attr === "temperature_and_precipitation" && this.config.use_color_thresholds !== false
            ? tempColor(s.val, tempUnit)
            : attr === "solar"
            ? "#fbbf24"
            : "var(--m3-primary)";
          const lowDotColor = this.config.use_color_thresholds !== false
            ? tempColor(s.val2, tempUnit)
            : "var(--m3-on-surface-variant)";
          return svg`
            <g @click=${() => this._handleSlotClick(s, i)} style="cursor:pointer;">
              <title>${titlePrefix}${s.label}${titleDate}: ${meta.label}${precipTitle}${clickHint}</title>
              <rect x="${cx - Math.max(18, stepX / 2)}" y="0" width="${Math.max(36, stepX)}" height="${H}" fill="transparent"></rect>
              ${isSel ? svg`<line x1="${cx}" y1="${plotTopY - 4}" x2="${cx}" y2="${botY}" stroke="${dotColor}" stroke-width="1.5" opacity="0.45"></line>` : ""}
              ${this._renderConditionSvgIcon(s.condition, cx, iconY, iconSize)}
              <circle cx="${cx}" cy="${cy}" r="${isSel ? 6 : 4.2}" fill="var(--m3-surface-low)" stroke="${dotColor}" stroke-width="2.6"></circle>
              <text x="${cx}" y="${(cy - 10).toFixed(1)}" text-anchor="middle" font-size="15.5" font-weight="800" fill="var(--m3-on-surface)">${ptText}</text>
              ${showInlineLow ? svg`<circle cx="${cx}" cy="${cyLow}" r="${isSel ? 5 : 3.6}" fill="var(--m3-surface-low)" stroke="${lowDotColor}" stroke-width="2.2"></circle>` : ""}
              ${showInlineLow ? svg`<text x="${cx}" y="${(cyLow + 19).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--m3-on-surface-variant)">${secondary[i]}${unit}</text>` : ""}
              <text x="${cx}" y="${labelY}" text-anchor="middle" font-size="${isHourly ? "13.5" : "14"}" font-weight="${isSel ? "800" : "700"}" fill="${isSel ? "var(--m3-on-surface)" : "var(--m3-on-surface-variant)"}">${s.label}</text>
              ${hasDateRow && s.dateLabel ? svg`<text x="${cx}" y="${dateY}" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--m3-on-surface-variant)" opacity="0.85">${s.dateLabel}</text>` : ""}
              ${hasSubRow ? svg`<text x="${cx}" y="${subY}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--m3-on-surface-variant)">${attr === "temperature_and_precipitation" ? `${s.hum}%` : attr === "wind" ? `${s.wind}` : attr === "humidity" ? `${s.dew}°` : attr === "uv_clouds" ? (s.uv > 0 ? `UV ${s.uv}` : "") : attr === "solar" ? (s.cloud != null ? `${s.cloud}%` : "kWh") : ""}</text>` : ""}
              ${hasPopRow && s.pop > 0 ? svg`<text x="${cx}" y="${popY}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--m3-cool)">${s.pop}%</text>` : ""}
              ${hasPrecipRow && precipLabels[i] ? svg`<text x="${cx}" y="${precipY}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--m3-cool)">${precipLabels[i]}</text>` : ""}
            </g>
          `;
        })}
      </svg>
    `;

    if (isScrollable) {
      return html`
        <div class="hourly-chart-wrap">
          <div
            class="forecast-chart-scroll"
            @scroll=${(e) => this._syncVisibleDayFromScroll(e.currentTarget, series)}
            @pointerdown=${this._onHourlyChartPointerDown}
            @pointermove=${this._onHourlyChartPointerMove}
            @pointerup=${this._onHourlyChartPointerUp}
            @pointercancel=${this._onHourlyChartPointerUp}
            @pointerleave=${this._onHourlyChartPointerUp}
            @wheel=${this._onHourlyChartWheel}
          >
            ${chartSvg}
          </div>
          <div class="hourly-slider-row">
            <input
              type="range"
              class="hourly-slider"
              aria-label="Scroll hourly forecast timeline"
              min="0"
              max="1000"
              .value=${String(Math.round(this._hourlyScrollRatio * 1000))}
              @pointerdown=${() => (this._sliderDragging = true)}
              @pointerup=${() => (this._sliderDragging = false)}
              @pointercancel=${() => (this._sliderDragging = false)}
              @change=${() => (this._sliderDragging = false)}
              @input=${(e) => this._onHourlySliderInput(e, series)}
            />
          </div>
        </div>
      `;
    }

    return chartSvg;
  }

  _renderForecastList(series, tempUnit, precipUnit = "in") {
    if (this._timeframe === "hourly" && this._unavailableDay) {
      return this._renderForecastEmptyState();
    }
    if (!series.length) return this._renderForecastEmptyState();
    const isHourly = this._timeframe === "hourly";
    const minT = Math.min(...series.map((s) => s.low ?? s.val));
    const maxT = Math.max(...series.map((s) => s.high ?? s.val));
    const span = Math.max(1, maxT - minT);
    return html`
      <div
        class="forecast-list ${isHourly ? "hourly-list" : ""}"
        @scroll=${isHourly ? this._onHourlyListScroll : null}
      >
        ${series.map((s, idx) => {
          const left = (((s.low ?? s.val) - minT) / span) * 100;
          const width = Math.max(12, (((s.high ?? s.val) - (s.low ?? s.val)) / span) * 100);
          const meta = CONDITION_META[s.condition] || CONDITION_META.partlycloudy;
          const precipStr = formatPrecipAmount(s.precip, precipUnit, true);
          return html`
            ${isHourly && s.isDayBoundary
              ? html`<div class="list-day-divider" data-day-key="${s.dayKey || ""}">${s.dayLabel} ${s.dateLabel}</div>`
              : ""}
            <button
              class="list-row ${idx === this._selectedSlot ? "selected" : ""}"
              data-day-key="${s.dayKey || ""}"
              title="${!isHourly ? `${s.label}${s.dateLabel ? ` (${s.dateLabel})` : ""}: ${meta.label} · Tap for hourly` : `${s.dayLabel} ${s.dateLabel} ${s.label}: ${meta.label}`}"
              @click=${() => this._handleSlotClick(s, idx)}
            >
              <span class="list-day">
                <span>${s.label}</span>
                ${!isHourly && s.dateLabel ? html`<span class="list-date">${s.dateLabel}</span>` : ""}
              </span>
              ${this._renderConditionHtmlIcon(s.condition, 28, meta.label)}
              <span class="list-pop" style="color:${this._chartAttr === "solar" ? "var(--m3-warn)" : "var(--m3-cool)"};">
                ${this._chartAttr === "solar"
                  ? s.solar != null ? `${s.solar}` : "—"
                  : s.pop > 0 && precipStr
                  ? html`<span>${s.pop}%</span><span class="list-precip-amt">${precipStr}</span>`
                  : s.pop > 0
                  ? html`<span>${s.pop}%</span>`
                  : precipStr
                  ? html`<span class="list-precip-amt">${precipStr}</span>`
                  : "—"}
              </span>
              <div class="list-bar-wrap">
                <span class="list-temp-lo">${s.low}°</span>
                <div class="list-bar-track">
                  <div
                    class="list-bar-fill"
                    style="left:${left}%;width:${width}%;background:linear-gradient(90deg, ${tempColor(s.low ?? s.val, tempUnit)}, ${tempColor(s.high ?? s.val, tempUnit)});"
                  ></div>
                </div>
                <span class="list-temp-hi">${s.high}°</span>
              </div>
            </button>
          `;
        })}
      </div>
    `;
  }

  _renderRadarTab() {
    if (this.config.radar_mode === "embed") {
      return html`
        <div class="embed-radar-wrap">
          <div class="embed-radar-host">
            <div class="empty-msg">Loading embedded <code>custom:weather-radar-card</code>…</div>
          </div>
        </div>
      `;
    }

    const { lat: homeLat, lon: homeLon } = this._getHomeCoords();
    const centerLat = this._radarCenterLat ?? homeLat;
    const centerLon = this._radarCenterLon ?? homeLon;
    const isUS = isUsCoords(homeLat, homeLon);
    const zoom = isUS ? this._radarZoom : Math.min(7, this._radarZoom);
    const isDark = this._isDarkMode();
    const tileSize = 256;
    const viewW = this._radarViewportW || 680;
    const viewH = this._radarViewportH || 330;
    const centerTile = latLonToTileFloat(centerLat, centerLon, zoom);
    const originX = centerTile.x * tileSize - viewW / 2;
    const originY = centerTile.y * tileSize - viewH / 2;

    const minTX = Math.floor(originX / tileSize);
    const maxTX = Math.floor((originX + viewW) / tileSize);
    const minTY = Math.floor(originY / tileSize);
    const maxTY = Math.floor((originY + viewH) / tileSize);
    const maxIdx = Math.pow(2, zoom) - 1;

    const tiles = [];
    for (let tx = minTX; tx <= maxTX; tx++) {
      for (let ty = minTY; ty <= maxTY; ty++) {
        if (ty < 0 || ty > maxIdx) continue;
        const wrappedX = ((tx % (maxIdx + 1)) + (maxIdx + 1)) % (maxIdx + 1);
        const left = tx * tileSize - originX;
        const top = ty * tileSize - originY;
        tiles.push({ tx: wrappedX, ty, left, top, key: `${zoom}-${wrappedX}-${ty}` });
      }
    }

    const basemapUrl = (tx, ty) => {
      const bm = this.config.basemap || "esri_canvas";
      if (bm === "satellite") {
        return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${tx}`;
      }
      if (bm === "esri_street") {
        return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${zoom}/${ty}/${tx}`;
      }
      if (bm === "carto" && this.config.carto_api_key) {
        const style = isDark ? "dark_nolabels" : "voyager_nolabels";
        return `https://basemaps.cartocdn.com/rastertiles/${style}/${zoom}/${tx}/${ty}.png?key=${encodeURIComponent(this.config.carto_api_key)}`;
      }
      if (bm === "custom" && this.config.basemap_url) {
        return this.config.basemap_url.replace("{z}", zoom).replace("{x}", tx).replace("{y}", ty);
      }
      // Default: Esri Gray Canvas (auto dark/light, keyless, CORS-safe, HA WebView safe)
      return isDark
        ? `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${zoom}/${ty}/${tx}`
        : `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${zoom}/${ty}/${tx}`;
    };

    const labelsOverlayUrl = (tx, ty) => {
      if (!this._radarLabelsOnTop) return null;
      const bm = this.config.basemap || "esri_canvas";
      if (bm === "carto" && this.config.carto_api_key) {
        const style = isDark ? "dark_only_labels" : "voyager_only_labels";
        return `https://basemaps.cartocdn.com/rastertiles/${style}/${zoom}/${tx}/${ty}.png?key=${encodeURIComponent(this.config.carto_api_key)}`;
      }
      if (bm === "esri_canvas" || bm === "osm" || bm === "satellite") {
        return isDark
          ? `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/${zoom}/${ty}/${tx}`
          : `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/${zoom}/${ty}/${tx}`;
      }
      return null;
    };

    const radarTileUrl = (tx, ty) => {
      if (isUS) {
        const bbox = tileToBbox3857(tx, ty, zoom);
        const frameTime = this._noaaBrefTimes.length
          ? this._noaaBrefTimes[clamp(this._radarFrame, 0, this._noaaBrefTimes.length - 1)]
          : null;
        return `https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&version=1.1.1&request=GetMap&layers=conus_bref_qcd&styles=&bbox=${bbox}&width=256&height=256&srs=EPSG:3857&format=image/png&transparent=true${frameTime ? `&time=${encodeURIComponent(frameTime)}` : ""}`;
      }
      const frame = this._rainViewerFrames[clamp(this._radarFrame, 0, Math.max(0, this._rainViewerFrames.length - 1))];
      if (!frame) return null;
      return `${this._rainViewerHost}${frame.path}/256/${zoom}/${tx}/${ty}/2/1_1.png`;
    };

    const mrmsUrl = (tx, ty) => {
      const bbox = tileToBbox3857(tx, ty, zoom);
      const pcpnIdx = this._noaaPcpnTimes.length
        ? clamp(this._radarFrame, 0, this._noaaPcpnTimes.length - 1)
        : -1;
      const frameTime = pcpnIdx >= 0 ? this._noaaPcpnTimes[pcpnIdx] : null;
      return `https://opengeo.ncep.noaa.gov/geoserver/conus/conus_pcpn_typ/ows?service=WMS&version=1.1.1&request=GetMap&layers=conus_pcpn_typ&styles=&bbox=${bbox}&width=256&height=256&srs=EPSG:3857&format=image/png&transparent=true${frameTime ? `&time=${encodeURIComponent(frameTime)}` : ""}`;
    };

    const project = (lat, lon) => {
      const pt = latLonToTileFloat(lat, lon, zoom);
      return { x: pt.x * tileSize - originX, y: pt.y * tileSize - originY };
    };

    const homePt = project(homeLat, homeLon);
    const metersPerPx = (156543.03392 * Math.cos(toRad(homeLat))) / Math.pow(2, zoom);
    const pxPerMile = 1609.344 / metersPerPx;
    const strikes = this._getBlitzortungStrikes();
    const totalFrames = isUS
      ? Math.max(1, this._noaaBrefTimes.length)
      : Math.max(1, this._rainViewerFrames.length);
    const currentIdx = clamp(this._radarFrame, 0, totalFrames - 1);
    const timeLabel = isUS
      ? this._noaaBrefTimes.length
        ? currentIdx === totalFrames - 1
          ? "Now"
          : formatTimeShort(this._noaaBrefTimes[currentIdx])
        : "Now"
      : currentIdx === totalFrames - 1
      ? "Now"
      : `${(currentIdx - totalFrames + 1) * 10}m`;
    const onTileError = (e) => { e.target.style.display = "none"; };
    const onTileLoad = (e) => { e.target.style.display = ""; };

    const onPtrDown = (e) => {
      if (e.target?.closest?.(".radar-fab-col, button")) return;
      this._draggingRadar = true;
      this._dragStartX = e.clientX;
      this._dragStartY = e.clientY;
      this._dragStartLat = centerLat;
      this._dragStartLon = centerLon;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    };
    const onPtrMove = (e) => {
      if (!this._draggingRadar) return;
      const dx = e.clientX - this._dragStartX;
      const dy = e.clientY - this._dragStartY;
      const basePt = latLonToTileFloat(this._dragStartLat, this._dragStartLon, zoom);
      const n = Math.pow(2, zoom);
      const nx = basePt.x - dx / tileSize;
      const ny = basePt.y - dy / tileSize;
      this._radarCenterLon = (nx / n) * 360 - 180;
      this._radarCenterLat = clamp(toDeg(Math.atan(Math.sinh(Math.PI * (1 - (2 * ny) / n)))), -80, 80);
    };
    const onPtrUp = () => {
      this._draggingRadar = false;
    };

    const ringMiles = zoom >= 9 ? [15, 30] : zoom >= 7 ? [30, 60] : [60, 120];
    const polygonPaths = [];
    if (this._radarLayerPolygons && this._nwsAlerts.length) {
      this._nwsAlerts.forEach((f) => {
        const g = f.geometry;
        if (!g) return;
        const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
        polys.forEach((poly) => {
          const ring = poly[0];
          if (!Array.isArray(ring)) return;
          const d = ring
            .map(([lon, lat], idx) => {
              const p = project(lat, lon);
              return `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(" ");
          polygonPaths.push({ d: `${d} Z`, event: f.properties?.event || "Alert" });
        });
      });
    }

    return html`
      <div class="radar-tab-wrap">
        <div class="radar-banner">
          <span>${this._getPrecipBannerText()}</span>
          <span class="pill-chip info">${isUS ? "NOAA NEXRAD" : "RainViewer"}</span>
        </div>

        <div class="layer-pills">
          ${isUS
            ? html`
                <button class="attr-pill ${this._radarLayerMrms ? "active" : ""}" @click=${() => (this._radarLayerMrms = !this._radarLayerMrms)}>Rain/Mix/Snow</button>
                <button class="attr-pill ${this._radarLayerPolygons ? "active" : ""}" @click=${() => { this._radarLayerPolygons = !this._radarLayerPolygons; if (this._radarLayerPolygons) this._fetchExternalRadarData(true); }}>NWS Polygons</button>
              `
            : ""}
          <button class="attr-pill ${this._radarLabelsOnTop ? "active" : ""}" @click=${() => (this._radarLabelsOnTop = !this._radarLabelsOnTop)}>Labels</button>
          <button class="attr-pill ${this._radarLayerLightning ? "active" : ""}" @click=${() => (this._radarLayerLightning = !this._radarLayerLightning)}>Lightning (${strikes.length})</button>
          <button class="attr-pill ${this._radarShowRings ? "active" : ""}" @click=${() => (this._radarShowRings = !this._radarShowRings)}>Rings</button>
          <button class="attr-pill ${this._radarLayerQuakes ? "active" : ""}" @click=${() => { this._radarLayerQuakes = !this._radarLayerQuakes; if (this._radarLayerQuakes) this._fetchExternalRadarData(true); }}>Quakes</button>
          <button class="attr-pill ${this._radarLayerFires ? "active" : ""}" @click=${() => { this._radarLayerFires = !this._radarLayerFires; if (this._radarLayerFires) this._fetchExternalRadarData(true); }}>Wildfires</button>
        </div>

        <div
          class="radar-viewport"
          @pointerdown=${onPtrDown}
          @pointermove=${onPtrMove}
          @pointerup=${onPtrUp}
          @pointercancel=${onPtrUp}
        >
          <div class="radar-tile-layer">
            ${tiles.map((t) => html`<img class="radar-tile" src="${basemapUrl(t.tx, t.ty)}" style="left:${t.left}px;top:${t.top}px;" alt="" @error=${onTileError} @load=${onTileLoad} />`)}
          </div>

          <div class="radar-tile-layer radar-precip-layer">
            ${tiles.map((t) => {
              const u = radarTileUrl(t.tx, t.ty);
              return u ? html`<img class="radar-tile" src="${u}" style="left:${t.left}px;top:${t.top}px;" alt="" @error=${onTileError} @load=${onTileLoad} />` : "";
            })}
            ${isUS && this._radarLayerMrms
              ? tiles.map((t) => html`<img class="radar-tile" src="${mrmsUrl(t.tx, t.ty)}" style="left:${t.left}px;top:${t.top}px;opacity:0.45;" alt="" @error=${onTileError} @load=${onTileLoad} />`)
              : ""}
          </div>

          ${this._radarLabelsOnTop
            ? html`<div class="radar-tile-layer">${tiles.map((t) => {
                const u = labelsOverlayUrl(t.tx, t.ty);
                return u ? html`<img class="radar-tile" src="${u}" style="left:${t.left}px;top:${t.top}px;" alt="" @error=${onTileError} @load=${onTileLoad} />` : "";
              })}</div>`
            : ""}

          <svg class="radar-overlay-svg">
            ${this._radarShowRings
              ? ringMiles.map(
                  (mi) => svg`
                    <g>
                      <circle cx="${homePt.x}" cy="${homePt.y}" r="${(mi * pxPerMile).toFixed(1)}" fill="none" stroke="var(--m3-primary)" stroke-width="1" stroke-dasharray="4 4" opacity="0.45"></circle>
                      <text x="${homePt.x + 6}" y="${homePt.y - mi * pxPerMile + 14}" font-size="12" font-weight="600" fill="var(--m3-primary)">${mi} mi</text>
                    </g>
                  `
                )
              : ""}

            ${polygonPaths.map(
              (p) => svg`<path d="${p.d}" fill="rgba(248,113,113,0.16)" stroke="#f87171" stroke-width="2" stroke-dasharray="6 4" @click=${() => (this._activeTab = "alerts")} style="cursor:pointer;"></path>`
            )}

            ${this._radarLayerLightning
              ? strikes.map((st) => {
                  const pt = project(st.lat, st.lon);
                  const fill = st.ageMin < 5 ? "#fef08a" : st.ageMin < 15 ? "#fbbf24" : "#f97316";
                  return svg`<circle cx="${pt.x}" cy="${pt.y}" r="${st.ageMin < 5 ? 5 : 3.5}" fill="${fill}" stroke="#000" stroke-width="0.6" opacity="${st.ageMin < 15 ? 0.95 : 0.6}"></circle>`;
                })
              : ""}

            ${this._radarLayerQuakes
              ? this._quakesData.slice(0, 80).map((q) => {
                  const coords = q.geometry?.coordinates;
                  if (!coords) return "";
                  const pt = project(coords[1], coords[0]);
                  const mag = Number(q.properties?.mag || 1);
                  return svg`<circle cx="${pt.x}" cy="${pt.y}" r="${clamp(mag * 2, 3, 12)}" fill="rgba(168,85,247,0.55)" stroke="#fff" stroke-width="1"></circle>`;
                })
              : ""}

            ${this._radarLayerFires
              ? this._firesData.slice(0, 80).map((f) => {
                  const coords = f.geometry?.coordinates;
                  if (!coords) return "";
                  const pt = project(coords[1], coords[0]);
                  return svg`<circle cx="${pt.x}" cy="${pt.y}" r="5" fill="rgba(249,115,22,0.8)" stroke="#fff" stroke-width="1"></circle>`;
                })
              : ""}

            <circle cx="${homePt.x}" cy="${homePt.y}" r="7" fill="#0284c7" stroke="#ffffff" stroke-width="2.5"></circle>
          </svg>

          <div class="radar-fab-col">
            <button class="icon-circle-btn" title="Zoom in" @click=${() => (this._radarZoom = clamp(this._radarZoom + 1, 5, 12))}>+</button>
            <button class="icon-circle-btn" title="Zoom out" @click=${() => (this._radarZoom = clamp(this._radarZoom - 1, 5, 12))}>−</button>
            <button class="icon-circle-btn" title="Recenter" @click=${() => { this._radarCenterLat = homeLat; this._radarCenterLon = homeLon; this._radarZoom = Number(this.config.radar_zoom) || 9; }}>
              <ha-icon icon="mdi:crosshairs-gps" style="--mdc-icon-size:16px;"></ha-icon>
            </button>
          </div>
        </div>

        <div class="radar-controls">
          <button
            class="pill-chip info"
            @click=${() => {
              this._radarPlaying = !this._radarPlaying;
              if (this._radarPlaying) this._startRadarLoop();
              else this._stopRadarLoop();
            }}
          >
            ${this._radarPlaying ? "Pause" : "Play"}
          </button>
          <button
            class="pill-chip neutral"
            @click=${() => {
              this._radarSpeed = this._radarSpeed === 1 ? 2 : this._radarSpeed === 2 ? 0.5 : 1;
              if (this._radarPlaying) this._startRadarLoop();
            }}
          >
            ${this._radarSpeed}x
          </button>
          <input
            class="radar-scrubber"
            type="range"
            min="0"
            max="${Math.max(1, totalFrames - 1)}"
            .value=${String(this._radarFrame)}
            @input=${(e) => {
              this._radarPlaying = false;
              this._stopRadarLoop();
              this._radarFrame = Number(e.target.value);
            }}
          />
          <span class="mono-sm">${timeLabel}</span>
        </div>

        <div class="radar-legend">
          <span><i class="lg-dot" style="background:#22c55e;"></i>Light</span>
          <span><i class="lg-dot" style="background:#facc15;"></i>Mod</span>
          <span><i class="lg-dot" style="background:#ef4444;"></i>Heavy</span>
          <span><i class="lg-dot" style="background:#e879f9;"></i>Mix</span>
          <span><i class="lg-dot" style="background:#7dd3fc;"></i>Snow</span>
          <span class="mono-sm" style="margin-left:auto;">z${zoom}</span>
        </div>
      </div>
    `;
  }

  _renderHorizonTab(eco) {
    const { lat, lon } = this._getHomeCoords();
    const now = new Date();
    const activeHour = this._sunHour ?? now.getHours() + now.getMinutes() / 60;
    const inspectDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(activeHour), Math.round((activeHour % 1) * 60));

    const sunPos = computeSunPosition(inspectDate, lat, lon);
    const moon = computeMoonInfo(inspectDate, lat, lon);
    const sunObj = this.hass?.states?.[this.config.sun_entity || "sun.sun"];
    const todayMins = computeDaylightMinutes(now, lat, lon);
    const yestMins = computeDaylightMinutes(new Date(now.getTime() - 86400000), lat, lon);
    const deltaMins = todayMins - yestMins;
    const dlHours = Math.floor(todayMins / 60);
    const dlRem = todayMins % 60;

    // Build 24h Sun & Moon curves
    const ptsSun = [];
    const ptsMoon = [];
    for (let h = 0; h <= 24; h += 0.5) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(h), (h % 1) * 60);
      const sp = computeSunPosition(d, lat, lon);
      const mp = computeMoonInfo(d, lat, lon);
      const x = 24 + (h / 24) * 452;
      const yS = 112 - (clamp(sp.elev, -60, 75) / 75) * 86;
      const yM = 112 - (clamp(mp.elev, -60, 75) / 75) * 86;
      ptsSun.push(`${h === 0 ? "M" : "L"}${x.toFixed(1)},${yS.toFixed(1)}`);
      ptsMoon.push(`${h === 0 ? "M" : "L"}${x.toFixed(1)},${yM.toFixed(1)}`);
    }
    const mx = 24 + (activeHour / 24) * 452;
    const myS = 112 - (clamp(sunPos.elev, -60, 75) / 75) * 86;
    const myM = 112 - (clamp(moon.elev, -60, 75) / 75) * 86;

    // Sky Compass polar points
    const sunR = Math.max(6, ((90 - Math.max(0, sunPos.elev)) / 90) * 52);
    const sunAng = toRad(sunPos.az - 90);
    const scx = 75 + Math.cos(sunAng) * sunR;
    const scy = 75 + Math.sin(sunAng) * sunR;
    const moonR = Math.max(6, ((90 - Math.max(0, moon.elev)) / 90) * 52);
    const moonAng = toRad(moon.az - 90);
    const mcx = 75 + Math.cos(moonAng) * moonR;
    const mcy = 75 + Math.sin(moonAng) * moonR;

    const cycle = Array.from({ length: 8 }, (_, i) => {
      const d = new Date(now.getTime() + i * 86400000);
      const mi = computeMoonInfo(d, lat, lon);
      return { day: d.toLocaleDateString([], { weekday: "short" }), ...mi };
    });

    return html`
      <div class="tab-stack">
        <div class="inner-tile">
          <div class="tile-head-row">
            <span class="tile-head-title">Dual Sun &amp; Moon Horizon</span>
            <div class="row-actions">
              <span class="pill-chip warn">${dlHours}h ${String(dlRem).padStart(2, "0")}m (${deltaMins >= 0 ? "+" : ""}${deltaMins}m vs yest)</span>
              <button class="pill-chip neutral" @click=${() => (this._sunHour = null)}>Now</button>
            </div>
          </div>

          <svg viewBox="0 0 500 176" class="forecast-svg">
            <rect x="20" y="112" width="460" height="14" fill="#38bdf8" opacity="0.10"></rect>
            <rect x="20" y="126" width="460" height="16" fill="#6366f1" opacity="0.12"></rect>
            <rect x="20" y="142" width="460" height="20" fill="#1e293b" opacity="0.18"></rect>
            <line x1="20" y1="112" x2="480" y2="112" stroke="var(--m3-outline-variant)" stroke-width="1.5" stroke-dasharray="4 4"></line>
            <path d="${ptsMoon.join(" ")}" fill="none" stroke="var(--m3-on-surface-variant)" stroke-width="1.8" stroke-dasharray="4 4" opacity="0.7"></path>
            <path d="${ptsSun.join(" ")}" fill="none" stroke="#fbbf24" stroke-width="2.6"></path>
            <circle cx="${mx}" cy="${myS}" r="9" fill="#fbbf24" opacity="0.24"></circle>
            <circle cx="${mx}" cy="${myS}" r="5.5" fill="${sunPos.elev >= 0 ? "#fbbf24" : "#818cf8"}" stroke="#fff" stroke-width="1.6"></circle>
            <circle cx="${mx}" cy="${myM}" r="4.5" fill="var(--m3-moon-lit)" stroke="var(--m3-on-surface-variant)" stroke-width="1.2"></circle>
            <text x="24" y="169" font-size="14" fill="var(--m3-on-surface-variant)">12 AM</text>
            <text x="137" y="169" text-anchor="middle" font-size="14" fill="var(--m3-on-surface-variant)">6 AM</text>
            <text x="250" y="169" text-anchor="middle" font-size="14" fill="var(--m3-on-surface-variant)">12 PM</text>
            <text x="363" y="169" text-anchor="middle" font-size="14" fill="var(--m3-on-surface-variant)">6 PM</text>
            <text x="476" y="169" text-anchor="end" font-size="14" fill="var(--m3-on-surface-variant)">12 AM</text>
          </svg>

          <div class="slider-row">
            <input
              type="range"
              min="0"
              max="23.9"
              step="0.1"
              class="radar-scrubber"
              .value=${String(activeHour)}
              @input=${(e) => (this._sunHour = Number(e.target.value))}
            />
            <span class="mono-sm">${formatTimeShort(inspectDate)} · El ${sunPos.elev.toFixed(1)}°</span>
          </div>

          ${eco.enabled && eco.hasSolar
            ? html`
                <div class="solar-inline-bar">
                  <span>Solar Today: <strong style="color:var(--m3-warn);">${eco.solarToday?.toFixed(1) ?? "--"} kWh</strong></span>
                  <span>Remaining: <strong>${eco.solarRem?.toFixed(1) ?? "--"} kWh</strong></span>
                </div>
              `
            : ""}
        </div>

        <div class="astro-grid">
          <div class="inner-tile compass-box">
            <div class="tile-head-title">Sky Compass</div>
            <svg viewBox="0 0 150 150" class="compass-svg">
              <circle cx="75" cy="75" r="54" fill="none" stroke="var(--m3-outline-variant)" stroke-width="1.2"></circle>
              <circle cx="75" cy="75" r="36" fill="none" stroke="var(--m3-outline-variant)" stroke-width="1" stroke-dasharray="3 3"></circle>
              <circle cx="75" cy="75" r="18" fill="none" stroke="var(--m3-outline-variant)" stroke-width="1" stroke-dasharray="3 3"></circle>
              <text x="75" y="14" text-anchor="middle" font-size="14" font-weight="700" fill="var(--m3-on-surface-variant)">N</text>
              <text x="140" y="79" text-anchor="middle" font-size="14" font-weight="700" fill="var(--m3-on-surface-variant)">E</text>
              <text x="75" y="146" text-anchor="middle" font-size="14" font-weight="700" fill="var(--m3-on-surface-variant)">S</text>
              <text x="10" y="79" text-anchor="middle" font-size="14" font-weight="700" fill="var(--m3-on-surface-variant)">W</text>
              ${sunPos.elev >= 0 ? svg`<circle cx="${scx.toFixed(1)}" cy="${scy.toFixed(1)}" r="7" fill="#fbbf24" stroke="#fff" stroke-width="1.5"></circle>` : ""}
              ${moon.elev >= 0 ? svg`<circle cx="${mcx.toFixed(1)}" cy="${mcy.toFixed(1)}" r="5.5" fill="var(--m3-moon-lit)" stroke="var(--m3-on-surface-variant)" stroke-width="1.2"></circle>` : ""}
            </svg>
            <div class="metric-sub">Sun ${Math.round(sunPos.az)}° · Moon ${Math.round(moon.az)}°</div>
          </div>

          <div class="sun-times-grid">
            <div class="inner-tile mini-metric"><span class="metric-lbl">Dawn</span><span class="metric-val-sm">${formatTimeShort(sunObj?.attributes?.next_dawn)}</span></div>
            <div class="inner-tile mini-metric"><span class="metric-lbl">Sunrise</span><span class="metric-val-sm">${formatTimeShort(sunObj?.attributes?.next_rising)}</span></div>
            <div class="inner-tile mini-metric"><span class="metric-lbl">Solar Noon</span><span class="metric-val-sm">${formatTimeShort(sunObj?.attributes?.next_noon)}</span></div>
            <div class="inner-tile mini-metric"><span class="metric-lbl">Sunset</span><span class="metric-val-sm">${formatTimeShort(sunObj?.attributes?.next_setting)}</span></div>
            <div class="inner-tile mini-metric"><span class="metric-lbl">Dusk</span><span class="metric-val-sm">${formatTimeShort(sunObj?.attributes?.next_dusk)}</span></div>
            <div class="inner-tile mini-metric"><span class="metric-lbl">Daylight</span><span class="metric-val-sm">${dlHours}h ${String(dlRem).padStart(2, "0")}m</span></div>
          </div>
        </div>

        <div class="inner-tile">
          <div class="moon-header">
            <div class="moon-id">
              ${this._renderMoonSvg(moon.frac, 46)}
              <div>
                <div class="tile-head-title">${moon.name}</div>
                <div class="metric-sub">${moon.illum}% illuminated · Age ${moon.age.toFixed(1)} / 29.5d</div>
              </div>
            </div>
            <div class="moon-next">
              <div>Next Full: <strong>${moon.nextFull.toLocaleDateString([], { month: "short", day: "numeric" })}</strong> (${moon.daysToFull}d)</div>
              <div>Next New: <strong>${moon.nextNew.toLocaleDateString([], { month: "short", day: "numeric" })}</strong> (${moon.daysToNew}d)</div>
            </div>
          </div>
          <div class="moon-strip">
            ${cycle.map(
              (m, idx) => html`
                <div class="moon-day ${idx === 0 ? "today" : ""}">
                  <span>${m.day}</span>
                  ${this._renderMoonSvg(m.frac, 26)}
                  <span class="metric-sub">${m.illum}%</span>
                </div>
              `
            )}
          </div>
        </div>
      </div>
    `;
  }

  _renderDetailsTab(wObj, eco, tempUnit) {
    const a = wObj?.attributes || {};
    const feels = a.apparent_temperature != null ? `${Math.round(a.apparent_temperature)}°` : "--";
    const wind = a.wind_speed != null ? Math.round(a.wind_speed) : "--";
    const gust = a.wind_gust_speed != null ? Math.round(a.wind_gust_speed) : null;
    const bear = a.wind_bearing != null ? Number(a.wind_bearing) : 0;
    const hum = a.humidity != null ? `${Math.round(a.humidity)}%` : "--";
    const dew = a.dew_point != null ? `${Math.round(a.dew_point)}${tempUnit}` : "--";
    const press = a.pressure != null ? Number(a.pressure).toFixed(2) : "--";
    const pressUnit = a.pressure_unit || "inHg";
    const uv = a.uv_index != null ? Number(a.uv_index) : (this._getHourlySeriesRaw()[0]?.uv_index != null ? Number(this._getHourlySeriesRaw()[0].uv_index) : null);
    const vis = a.visibility != null ? Number(a.visibility).toFixed(1) : "--";
    const visUnit = a.visibility_unit || "mi";
    const cloud = a.cloud_coverage != null ? Math.round(Number(a.cloud_coverage)) : "--";

    return html`
      <div class="tab-stack">
        <div class="metrics-grid">
          <div class="inner-tile metric-card">
            <span class="metric-lbl">Feels Like</span>
            <span class="metric-val">${feels}</span>
            <span class="metric-sub">Apparent temperature</span>
          </div>
          <div class="inner-tile metric-card">
            <span class="metric-lbl">Wind &amp; Gusts</span>
            <div class="wind-val-row">
              <ha-icon icon="mdi:navigation" style="transform:rotate(${bear}deg);color:var(--m3-cool);--mdc-icon-size:20px;"></ha-icon>
              <span class="metric-val">${wind} <small>${a.wind_speed_unit || "mph"}</small></span>
            </div>
            <span class="metric-sub">${bearingToCompass(bear)} (${Math.round(bear)}°)${gust != null ? ` · G ${gust}` : ""}</span>
          </div>
          <div class="inner-tile metric-card">
            <span class="metric-lbl">Humidity &amp; Dew</span>
            <span class="metric-val">${hum}</span>
            <span class="metric-sub">Dew Point ${dew}</span>
          </div>
          <div class="inner-tile metric-card">
            <span class="metric-lbl">Pressure</span>
            <span class="metric-val">${press} <small>${pressUnit}</small></span>
            <span class="metric-sub">Barometric</span>
          </div>
          <div class="inner-tile metric-card">
            <span class="metric-lbl">UV Index</span>
            <span class="metric-val">${uv != null ? uv.toFixed(1) : "--"} <small>${uv == null ? "" : uv >= 6 ? "High" : uv >= 3 ? "Mod" : "Low"}</small></span>
            <div class="uv-bar-track">
              <div class="uv-bar-fill" style="width:${uv != null ? clamp(uv * 9, 4, 100) : 0}%;"></div>
            </div>
          </div>
          <div class="inner-tile metric-card">
            <span class="metric-lbl">Visibility &amp; Sky</span>
            <span class="metric-val">${vis} <small>${visUnit}</small></span>
            <span class="metric-sub">Cloud ${cloud}%${a.ozone != null ? ` · ${Math.round(a.ozone)} DU` : ""}</span>
          </div>
        </div>

        ${eco.enabled
          ? html`
              <div class="section-label">Home Impact</div>
              <div class="eco-grid">
                ${eco.hasClimate
                  ? html`
                      <div class="inner-tile eco-full">
                        <div class="tile-head-row">
                          <div>
                            <div class="tile-head-title">Passable Smart Climate</div>
                            <div class="metric-sub">${eco.hazardReason || "Normal comfort conditions"}</div>
                          </div>
                          <span class="pill-chip ${eco.hazardVeto ? "warn" : "good"}">${eco.windowAdvice || (eco.hazardVeto ? "Hazard Veto" : "OK")}</span>
                        </div>
                        ${eco.dailyOutlook ? html`<div class="eco-outlook">${eco.dailyOutlook}</div>` : ""}
                      </div>
                    `
                  : ""}
                ${eco.hasSolar
                  ? html`
                      <div class="inner-tile metric-card">
                        <div class="tile-head-row">
                          <span class="tile-head-title">Solar Forecast</span>
                          ${eco.solarRel != null ? html`<span class="metric-sub" style="color:var(--m3-warn);font-weight:700;">${eco.solarRel}% rel.</span>` : ""}
                        </div>
                        <div class="uv-bar-track"><div class="solar-bar-fill" style="width:${eco.solarPct}%;"></div></div>
                        <div class="tile-head-row metric-sub">
                          <span>Today: <strong>${eco.solarToday?.toFixed(1) ?? "--"} kWh</strong>${eco.solarRem != null ? ` (${eco.solarRem.toFixed(1)} left)` : ""}</span>
                          ${eco.solarTmrw != null ? html`<span>Tmrw: <strong>${eco.solarTmrw.toFixed(1)}</strong></span>` : ""}
                        </div>
                      </div>
                    `
                  : ""}
                ${eco.hasStormWatch
                  ? html`
                      <div class="inner-tile sw-card">
                        <div>
                          <div class="tile-head-title">Storm Watch</div>
                          <div class="metric-sub">${eco.stormWatchActive ? "Active · Pre-charging" : eco.stormWatchArmed ? "Armed · Standby" : "Disarmed"}</div>
                        </div>
                        ${eco.stormWatchSwitchId
                          ? html`<ha-switch .checked=${eco.stormWatchArmed} @change=${() => this._toggleStormWatch(eco.stormWatchSwitchId)}></ha-switch>`
                          : ""}
                      </div>
                    `
                  : ""}
              </div>
            `
          : ""}
      </div>
    `;
  }

  _renderAlertsTab(alerts, eco) {
    return html`
      <div class="tab-stack">
        ${alerts.length === 0
          ? html`
              <div class="inner-tile all-clear-box">
                <ha-icon icon="mdi:check-circle-outline" style="color:var(--m3-good);--mdc-icon-size:32px;"></ha-icon>
                <div class="tile-head-title" style="color:var(--m3-good);">All Clear</div>
                <div class="metric-sub">No active weather alerts right now.</div>
              </div>
            `
          : alerts.map(
              (a, i) => html`
                <div class="inner-tile alert-card ${a.tone}">
                  <div class="tile-head-row" @click=${() => (this._expandedAlertIdx = this._expandedAlertIdx === i ? -1 : i)} style="cursor:pointer;">
                    <span class="tile-head-title">${a.title}</span>
                    <span class="pill-chip ${a.tone}">${a.severity}</span>
                  </div>
                  <div class="metric-sub">Expires: ${formatExpiry(a.expires)}</div>
                  ${this._expandedAlertIdx === i && a.description
                    ? html`<div class="alert-desc">${a.description}</div>`
                    : ""}
                </div>
              `
            )}

        ${eco.enabled && (eco.hasStormWatch || eco.hasClimate)
          ? html`
              <div class="eco-grid">
                ${eco.hasStormWatch
                  ? html`
                      <div class="inner-tile sw-card">
                        <div>
                          <div class="tile-head-title">Storm Watch</div>
                          <div class="metric-sub">${eco.stormWatchActive ? "Active · Pre-charging" : eco.stormWatchArmed ? "Armed · Standby" : "Disarmed"}</div>
                        </div>
                        ${eco.stormWatchSwitchId
                          ? html`<ha-switch .checked=${eco.stormWatchArmed} @change=${() => this._toggleStormWatch(eco.stormWatchSwitchId)}></ha-switch>`
                          : ""}
                      </div>
                    `
                  : ""}
                ${eco.hasClimate
                  ? html`
                      <div class="inner-tile sw-card">
                        <div class="min-w0">
                          <div class="tile-head-title">Climate Hazard Veto</div>
                          <div class="metric-sub truncate">${eco.hazardReason || "Clear"}</div>
                        </div>
                        <span class="pill-chip ${eco.hazardVeto ? "warn" : "good"}">${eco.hazardVeto ? "On" : "Clear"}</span>
                      </div>
                    `
                  : ""}
              </div>
            `
          : ""}
      </div>
    `;
  }

  _renderModal(wObj, tempLabel, meta, alerts, eco, tempUnit) {
    if (!this._modalOpen) return html``;
    const attribution = wObj?.attributes?.attribution || "";
    const sub = `${tempLabel} · ${meta.label}${attribution ? ` · ${attribution.replace("Powered by ", "")}` : ""}`;

    return html`
      <div
        class="popup-backdrop"
        @click=${(e) => { if (e.target.classList.contains("popup-backdrop")) this._closeModal(); }}
        @touchmove=${(e) => { if (e.target.classList.contains("popup-backdrop") && e.cancelable) e.preventDefault(); }}
      >
        <div
          class="popup-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Weather Command Center"
          @touchstart=${this._handlePopupTouchStart}
          @touchmove=${this._handlePopupTouchMove}
          @touchend=${this._handlePopupTouchEnd}
          @touchcancel=${this._handlePopupTouchEnd}
        >
          <div class="drag-handle" aria-hidden="true"></div>
          <div class="popup-header">
            <div class="popup-header-left">
              <button class="icon-circle-btn close-button" aria-label="Close" @click=${() => this._closeModal()}>
                <ha-icon icon="mdi:close" style="--mdc-icon-size:20px;"></ha-icon>
              </button>
              <div class="popup-header-text">
                <div class="popup-title">${this.config.title || "Home Weather"}</div>
                <div class="popup-header-sub">${sub}</div>
              </div>
            </div>
            <button
              class="icon-circle-btn ${this._refreshing ? "spinning" : ""}"
              aria-label="Refresh"
              @click=${async () => {
                this._refreshing = true;
                await this._fetchExternalRadarData(true);
                setTimeout(() => (this._refreshing = false), 450);
              }}
            >
              <ha-icon icon="mdi:refresh" style="--mdc-icon-size:18px;"></ha-icon>
            </button>
          </div>

          <div class="popup-tabs" role="tablist">
            ${WEATHER_TABS.map((t) => {
              const label = t.id === "alerts" && alerts.length > 0 ? `${t.label} (${alerts.length})` : t.label;
              const short = t.id === "alerts" && alerts.length > 0 ? `${t.short} (${alerts.length})` : t.short;
              return html`
                <button
                  type="button"
                  class="popup-tab ${this._activeTab === t.id ? "active-tab" : ""}"
                  role="tab"
                  aria-selected=${this._activeTab === t.id ? "true" : "false"}
                  @click=${() => {
                    if (this._activeTab !== t.id) this._fireHaptic("light");
                    this._activeTab = t.id;
                    if (t.id === "radar") {
                      this._fetchExternalRadarData(false);
                      this._radarPlaying = true;
                      this._startRadarLoop();
                    } else {
                      this._stopRadarLoop();
                    }
                  }}
                >
                  <ha-ripple></ha-ripple>
                  <ha-icon .icon=${t.icon}></ha-icon>
                  <span class="tab-full">${label}</span>
                  <span class="tab-short">${short}</span>
                </button>
              `;
            })}
          </div>

          <div class="popup-body">
            ${this._activeTab === "details"
              ? this._renderDetailsTab(wObj, eco, tempUnit)
              : this._activeTab === "radar"
              ? this._renderRadarTab()
              : this._activeTab === "horizon"
              ? this._renderHorizonTab(eco)
              : this._renderAlertsTab(alerts, eco)}
          </div>
        </div>
      </div>
    `;
  }

  render() {
    if (!this.hass || !this.config) return html``;

    const weatherId = this._resolveWeatherEntity();
    const wObj = weatherId ? this.hass.states[weatherId] : null;
    if (!wObj) {
      return html`
        <ha-card>
          <div class="empty-msg">Weather entity not found (${weatherId || "none configured"}).</div>
        </ha-card>
      `;
    }

    const attrs = wObj.attributes || {};
    const tempUnit = attrs.temperature_unit || "°F";
    const precipUnit = attrs.precipitation_unit || (String(tempUnit).includes("C") ? "mm" : "in");
    const overrideObj = this.config.temperature_entity ? this.hass.states[this.config.temperature_entity] : null;
    const rawTemp = overrideObj && !isNaN(parseFloat(overrideObj.state))
      ? parseFloat(overrideObj.state)
      : attrs.temperature != null
      ? Number(attrs.temperature)
      : null;
    const tempLabel = rawTemp != null ? `${Math.round(rawTemp)}°` : "--";
    const condition = wObj.state || "partlycloudy";
    const meta = CONDITION_META[condition] || CONDITION_META.partlycloudy;

    const series = this._getForecastSeries();
    if (this._selectedSlot >= series.length) this._selectedSlot = 0;
    const sel = series[this._selectedSlot] || null;
    const todayHiLo = this._getDailySeriesRaw()[0];

    const alerts = this._getParsedAlerts();
    const strikes = this._getBlitzortungStrikes();
    const eco = this._getEcosystemData();
    const alertLayout = this._getResolvedAlertLayout();
    const priorityChips = this._getPriorityChips(alerts, strikes, eco);

    const sunObj = this.hass.states[this.config.sun_entity || "sun.sun"];
    const nextSunLabel = sunObj?.state === "above_horizon"
      ? `Sunset ${formatTimeShort(sunObj.attributes?.next_setting)}`
      : `Sunrise ${formatTimeShort(sunObj?.attributes?.next_rising)}`;

    const hasSolarSeries = eco.enabled && !!this._getSolarDailyMap();
    const windText = attrs.wind_speed != null
      ? `Wind ${Math.round(attrs.wind_speed)} ${attrs.wind_speed_unit || "mph"} ${bearingToCompass(attrs.wind_bearing)}${attrs.wind_gust_speed != null ? ` (G ${Math.round(attrs.wind_gust_speed)})` : ""}`
      : "";
    const humText = attrs.humidity != null ? `${Math.round(attrs.humidity)}%` : "";

    const handleHeroClick = () => {
      if (this.config.detail_mode === "expand") {
        this._expandOpen = !this._expandOpen;
      } else {
        this._openModal("details");
      }
    };

    return html`
      <ha-card>
        ${this.config.show_header
          ? html`
              <div class="header">
                <h2 class="title">
                  <ha-icon icon="mdi:weather-partly-cloudy" style="margin-right:8px;--mdc-icon-size:22px;"></ha-icon>
                  ${this.config.title || "Weather"}
                </h2>
              </div>
            `
          : ""}

        <div class="card-body">
          ${this._renderConditionEffects(condition)}

          <!-- Hero Row -->
          <div class="hero-row" role="button" tabindex="0" @click=${handleHeroClick} @keydown=${(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleHeroClick(); } }}>
            <div class="hero-left">
              <div class="icon-well" style="background:color-mix(in srgb, ${meta.color} 18%, transparent);color:${meta.color};">
                <ha-icon .icon=${meta.icon} style="--mdc-icon-size:34px;"></ha-icon>
                ${priorityChips.length > 0
                  ? html`<span class="icon-corner-badge ${alertLayout === "badge" ? "always" : "narrow-fallback"} ${priorityChips[0].tone}">${priorityChips.length}</span>`
                  : ""}
              </div>
              <div class="hero-text">
                <div class="unit-title-row">
                  <span class="unit-title">${meta.label}</span>
                  ${alertLayout === "compact" && priorityChips.length > 0
                    ? html`
                        <button
                          class="zone-inline-chip compact-inline ${priorityChips[0].tone}"
                          @click=${(e) => { e.stopPropagation(); this._openModal(priorityChips[0].tab); }}
                        >${priorityChips[0].label}</button>
                        ${priorityChips.length > 1
                          ? html`<button
                              class="zone-inline-chip compact-inline neutral"
                              @click=${(e) => { e.stopPropagation(); this._openModal("alerts"); }}
                            >+${priorityChips.length - 1}</button>`
                          : ""}
                      `
                    : ""}
                </div>
                <div class="hero-sub">
                  ${attrs.apparent_temperature != null ? `Feels ${Math.round(attrs.apparent_temperature)}°` : ""}
                  ${todayHiLo ? ` · H ${todayHiLo.temperature ?? "--"}° / L ${todayHiLo.templow ?? "--"}°` : ""}
                </div>
                <div class="hero-sub">${[windText, humText].filter(Boolean).join(" · ")}</div>
              </div>
            </div>

            <div class="hero-right">
              <div class="hero-temp-col">
                <span class="hero-temp">${tempLabel}</span>
                <span class="hero-temp-lbl">${overrideObj ? "Outdoor" : tempUnit}</span>
              </div>
              ${this.config.show_footer === false
                ? html`
                    <button
                      class="icon-circle-btn"
                      title="Open Radar & Details"
                      aria-label="Open Radar & Details"
                      @click=${(e) => { e.stopPropagation(); this._openModal("radar"); }}
                    >
                      <ha-icon icon="mdi:radar" style="--mdc-icon-size:18px;"></ha-icon>
                    </button>
                  `
                : ""}
            </div>
          </div>

          <!-- Strip Alerts (expand mode) -->
          ${alertLayout === "strip" && priorityChips.length > 0
            ? html`
                <div class="unit-alert-strip">
                  ${priorityChips.map(
                    (c) => html`
                      <button class="pill-chip ${c.tone}" @click=${(e) => { e.stopPropagation(); this._openModal(c.tab); }}>${c.label}</button>
                    `
                  )}
                </div>
              `
            : ""}

          <!-- Inline Expandable Drawer (expand mode) -->
          ${this.config.detail_mode === "expand" && this._expandOpen
            ? html`
                <div class="expand-drawer">
                  <div class="expand-grid">
                    <div class="expand-cell"><span>Visibility</span><strong>${attrs.visibility ?? "--"} ${attrs.visibility_unit || "mi"}</strong></div>
                    <div class="expand-cell"><span>Pressure</span><strong>${attrs.pressure != null ? Number(attrs.pressure).toFixed(2) : "--"}</strong></div>
                    <div class="expand-cell"><span>Dew Pt</span><strong>${attrs.dew_point != null ? `${Math.round(attrs.dew_point)}°` : "--"}</strong></div>
                    <div class="expand-cell"><span>Cloud</span><strong>${attrs.cloud_coverage != null ? `${Math.round(attrs.cloud_coverage)}%` : "--"}</strong></div>
                  </div>
                  <div class="expand-actions">
                    <button class="pill-chip info" @click=${() => this._openModal("details")}>Open Full Command Center</button>
                  </div>
                </div>
              `
            : ""}

          <!-- Forecast Section -->
          <div class="forecast-section">
            ${this.config.show_attribute_selector !== false && (this.config.attribute_selector_style || "dropdown") === "dropdown"
              ? html`
                  <div class="forecast-toolbar single-line">
                    <div class="toolbar-left">
                      <div class="seg-group">
                        <button class="${this._timeframe === "daily" ? "active" : ""}" @click=${() => { this._timeframe = "daily"; this._unavailableDay = null; this._pendingScrollDayKey = null; this._selectedSlot = this._lastDailySlot || 0; }}>Daily</button>
                        <button class="${this._timeframe === "hourly" ? "active" : ""}" @click=${() => { this._timeframe = "hourly"; this._unavailableDay = null; this._selectedSlot = 0; this._visibleDayKey = null; this._hourlyScrollRatio = 0; if (this._chartAttr === "solar") this._chartAttr = "temperature_and_precipitation"; }}>Hourly</button>
                      </div>
                      ${this._timeframe === "hourly"
                        ? html`
                            <button
                              class="step-pill"
                              title="Hourly interval (tap to cycle 1h / 3h / 4h)"
                              @click=${() => { this._hourlyGroup = this._hourlyGroup === 1 ? 3 : this._hourlyGroup === 3 ? 4 : 1; this._pendingScrollDayKey = this._visibleDayKey; this._pendingScrollSmooth = false; }}
                            >${this._hourlyGroup}h</button>
                          `
                        : ""}
                    </div>
                    <div class="attr-select-wrap">
                      <select
                        class="attr-select"
                        aria-label="Forecast plot metric"
                        .value=${this._chartAttr}
                        @change=${(e) => (this._chartAttr = e.target.value)}
                      >
                        <option value="temperature_and_precipitation">Temp &amp; Precip</option>
                        <option value="wind">Wind &amp; Gusts</option>
                        <option value="humidity">Humidity &amp; Dew</option>
                        <option value="uv_clouds">UV &amp; Clouds</option>
                        <option value="pressure">Pressure</option>
                        ${hasSolarSeries && this._timeframe === "daily"
                          ? html`<option value="solar">Solar</option>`
                          : ""}
                      </select>
                      <ha-icon class="attr-select-chevron" icon="mdi:chevron-down"></ha-icon>
                    </div>
                    <div class="seg-group">
                      <button class="${this._viewMode === "chart" ? "active" : ""}" @click=${() => { this._viewMode = "chart"; if (this._timeframe === "hourly" && this._visibleDayKey) { this._pendingScrollDayKey = this._visibleDayKey; this._pendingScrollSmooth = false; } }}>Chart</button>
                      <button class="${this._viewMode === "list" ? "active" : ""}" @click=${() => { this._viewMode = "list"; if (this._timeframe === "hourly" && this._visibleDayKey) { this._pendingScrollDayKey = this._visibleDayKey; this._pendingScrollSmooth = false; } }}>List</button>
                    </div>
                  </div>
                `
              : html`
                  <div class="forecast-toolbar">
                    <div class="toolbar-left">
                      <div class="seg-group">
                        <button class="${this._timeframe === "daily" ? "active" : ""}" @click=${() => { this._timeframe = "daily"; this._unavailableDay = null; this._pendingScrollDayKey = null; this._selectedSlot = this._lastDailySlot || 0; }}>Daily</button>
                        <button class="${this._timeframe === "hourly" ? "active" : ""}" @click=${() => { this._timeframe = "hourly"; this._unavailableDay = null; this._selectedSlot = 0; this._visibleDayKey = null; this._hourlyScrollRatio = 0; if (this._chartAttr === "solar") this._chartAttr = "temperature_and_precipitation"; }}>Hourly</button>
                      </div>
                      ${this._timeframe === "hourly"
                        ? html`
                            <div class="seg-group">
                              ${[1, 3, 4].map(
                                (g) => html`<button class="${this._hourlyGroup === g ? "active" : ""}" @click=${() => { this._hourlyGroup = g; this._pendingScrollDayKey = this._visibleDayKey; this._pendingScrollSmooth = false; }}>${g}h</button>`
                              )}
                            </div>
                          `
                        : ""}
                    </div>
                    <div class="seg-group">
                      <button class="${this._viewMode === "chart" ? "active" : ""}" @click=${() => { this._viewMode = "chart"; if (this._timeframe === "hourly" && this._visibleDayKey) { this._pendingScrollDayKey = this._visibleDayKey; this._pendingScrollSmooth = false; } }}>Chart</button>
                      <button class="${this._viewMode === "list" ? "active" : ""}" @click=${() => { this._viewMode = "list"; if (this._timeframe === "hourly" && this._visibleDayKey) { this._pendingScrollDayKey = this._visibleDayKey; this._pendingScrollSmooth = false; } }}>List</button>
                    </div>
                  </div>

                  ${this.config.show_attribute_selector !== false
                    ? html`
                        <div class="attr-scroll">
                          <button class="attr-pill ${this._chartAttr === "temperature_and_precipitation" ? "active" : ""}" @click=${() => (this._chartAttr = "temperature_and_precipitation")}>Temp &amp; Precip</button>
                          <button class="attr-pill ${this._chartAttr === "wind" ? "active" : ""}" @click=${() => (this._chartAttr = "wind")}>Wind &amp; Gusts</button>
                          <button class="attr-pill ${this._chartAttr === "humidity" ? "active" : ""}" @click=${() => (this._chartAttr = "humidity")}>Humidity &amp; Dew</button>
                          <button class="attr-pill ${this._chartAttr === "uv_clouds" ? "active" : ""}" @click=${() => (this._chartAttr = "uv_clouds")}>UV &amp; Clouds</button>
                          <button class="attr-pill ${this._chartAttr === "pressure" ? "active" : ""}" @click=${() => (this._chartAttr = "pressure")}>Pressure</button>
                          ${hasSolarSeries && this._timeframe === "daily"
                            ? html`<button class="attr-pill ${this._chartAttr === "solar" ? "active" : ""}" @click=${() => (this._chartAttr = "solar")}>Solar</button>`
                            : ""}
                        </div>
                      `
                    : ""}
                `}

            ${this._timeframe === "hourly"
              ? (() => {
                  const hourlyDays = this._getHourlyDays(series);
                  const activeDayKey = this._visibleDayKey || hourlyDays[0]?.key || null;
                  const curDayPos = hourlyDays.findIndex((d) => d.key === activeDayKey);
                  const curDay = hourlyDays[curDayPos] || hourlyDays[0] || null;
                  return html`
                    <div class="selected-day-bar">
                      <button
                        class="day-nav-btn"
                        @click=${() => {
                          this._timeframe = "daily";
                          this._unavailableDay = null;
                          this._pendingScrollDayKey = null;
                          this._selectedSlot = this._lastDailySlot || 0;
                        }}
                      >
                        <ha-icon icon="mdi:arrow-left" style="--mdc-icon-size:15px;"></ha-icon>
                        <span>Daily</span>
                      </button>
                      ${this._unavailableDay
                        ? html`
                            <span class="selected-day-title">
                              Hourly · <strong>${this._unavailableDay.label} ${this._unavailableDay.dateLabel}</strong>
                            </span>
                            <button
                              class="day-nav-btn subtle"
                              @click=${() => {
                                this._unavailableDay = null;
                                this._visibleDayKey = null;
                                this._selectedSlot = 0;
                              }}
                            >Available hours</button>
                          `
                        : curDay
                        ? html`
                            <div class="day-stepper">
                              <button
                                class="day-step-btn"
                                title="Previous day"
                                aria-label="Previous day"
                                ?disabled=${curDayPos <= 0}
                                @click=${() => {
                                  if (curDayPos > 0) this._scrollHourlyToDay(hourlyDays[curDayPos - 1].key, true);
                                }}
                              >
                                <ha-icon icon="mdi:chevron-left" style="--mdc-icon-size:16px;"></ha-icon>
                              </button>
                              <span class="selected-day-title">
                                Hourly · <strong>${curDay.label} ${curDay.dateLabel}</strong>
                              </span>
                              <button
                                class="day-step-btn"
                                title="Next day"
                                aria-label="Next day"
                                ?disabled=${curDayPos < 0 || curDayPos >= hourlyDays.length - 1}
                                @click=${() => {
                                  if (curDayPos >= 0 && curDayPos < hourlyDays.length - 1) {
                                    this._scrollHourlyToDay(hourlyDays[curDayPos + 1].key, true);
                                  }
                                }}
                              >
                                <ha-icon icon="mdi:chevron-right" style="--mdc-icon-size:16px;"></ha-icon>
                              </button>
                            </div>
                          `
                        : ""}
                    </div>
                  `;
                })()
              : ""}

            ${this.config.show_inspector_bar === true && sel
              ? (() => {
                  const selMeta = CONDITION_META[sel.condition] || CONDITION_META.partlycloudy;
                  const selPrecip = formatPrecipAmount(sel.precip, precipUnit, false);
                  return html`
                    <div class="inspector-bar">
                      <span class="inspector-lead">
                        ${this._renderConditionHtmlIcon(sel.condition, 20, selMeta.label)}
                        <strong>${sel.label}${sel.dateLabel ? ` ${sel.dateLabel}` : ""}</strong>
                      </span>
                      ${this._chartAttr === "temperature_and_precipitation"
                        ? html`<span>${this._timeframe === "daily" ? `H ${sel.high}° / L ${sel.low}°` : `${sel.val}° (Feels ${sel.val2}°)`}</span><span style="color:var(--m3-cool);">${sel.pop === 0 && selPrecip ? `Precip ${selPrecip}` : `Precip ${sel.pop}%${selPrecip ? ` · ${selPrecip}` : ""}`}</span>`
                        : this._chartAttr === "wind"
                        ? html`<span>Wind ${sel.wind}</span><span style="color:var(--m3-warn);">Gusts ${sel.gust}</span>`
                        : this._chartAttr === "humidity"
                        ? html`<span style="color:var(--m3-cool);">Hum ${sel.hum}%</span><span>Dew ${sel.dew}°</span>`
                        : this._chartAttr === "uv_clouds"
                        ? html`<span style="color:var(--m3-warn);">UV ${sel.uv}</span><span>Clouds ${sel.cloud}%</span>`
                        : this._chartAttr === "solar"
                        ? html`<span style="color:var(--m3-warn);">Solar ${sel.solar ?? "--"} kWh</span><span>Clouds ${sel.cloud}%</span>`
                        : html`<span>${sel.press ?? "--"} ${attrs.pressure_unit || "inHg"}</span><span>${selMeta.label}</span>`}
                    </div>
                  `;
                })()
              : ""}

            <div class="forecast-visual">
              ${this._viewMode === "list"
                ? this._renderForecastList(series, tempUnit, precipUnit)
                : this._renderForecastChart(series, tempUnit, precipUnit)}
            </div>
          </div>

          ${this.config.show_footer !== false
            ? html`
                <div class="footer-strip">
                  <div class="footer-meta">
                    <span>${nextSunLabel}</span>
                    ${attrs.dew_point != null ? html`<span>Dew ${Math.round(attrs.dew_point)}°</span>` : ""}
                    ${attrs.pressure != null ? html`<span>${Number(attrs.pressure).toFixed(2)} ${attrs.pressure_unit || "inHg"}</span>` : ""}
                    ${eco.enabled && eco.solarRem != null
                      ? html`<span style="color:var(--m3-warn);font-weight:700;">Solar ${eco.solarRem.toFixed(1)} kWh</span>`
                      : ""}
                  </div>
                  <div class="footer-actions">
                    <button class="pill-chip info" @click=${() => this._openModal("radar")}>Radar</button>
                    <button class="pill-chip neutral" @click=${() => this._openModal("horizon")}>Sun &amp; Moon</button>
                  </div>
                </div>
              `
            : ""}
        </div>
      </ha-card>

      ${this._renderModal(wObj, tempLabel, meta, alerts, eco, tempUnit)}
    `;
  }

  static get styles() {
    return css`
      :host {
        display: flex;
        flex-direction: column;
        font-family: var(--ha-font-family-body, var(--font-family, inherit));

        --m3-surface-low: var(--md-sys-color-surface-container-low, var(--card-background-color, #fff));
        --m3-surface: var(--md-sys-color-surface-container, rgba(128, 128, 128, 0.08));
        --m3-surface-high: var(--md-sys-color-surface-container-high, rgba(128, 128, 128, 0.12));
        --m3-surface-highest: var(--md-sys-color-surface-container-highest, rgba(128, 128, 128, 0.16));
        --m3-on-surface: var(--md-sys-color-on-surface, var(--primary-text-color));
        --m3-on-surface-variant: var(--md-sys-color-on-surface-variant, var(--secondary-text-color));
        --m3-outline-variant: var(--md-sys-color-outline-variant, var(--divider-color, rgba(128, 128, 128, 0.22)));

        --m3-primary: var(--md-sys-color-primary, var(--primary-color, #03a9f4));
        --m3-on-primary: var(--md-sys-color-on-primary, var(--text-primary-color, #fff));
        --m3-primary-container: var(--md-sys-color-primary-container, color-mix(in srgb, var(--m3-primary) 18%, transparent));
        --m3-on-primary-container: var(--md-sys-color-on-primary-container, var(--m3-primary));
        --m3-secondary-container: var(--md-sys-color-secondary-container, color-mix(in srgb, var(--m3-primary) 14%, var(--m3-surface-high)));
        --m3-on-secondary-container: var(--md-sys-color-on-secondary-container, var(--m3-on-surface));
        --m3-error: var(--md-sys-color-error, var(--error-color, #dc2626));
        --m3-error-container: var(--md-sys-color-error-container, color-mix(in srgb, var(--m3-error) 18%, transparent));
        --m3-on-error-container: var(--md-sys-color-on-error-container, var(--m3-error));

        --m3-cool: var(--info-color, #0284c7);
        --m3-good: var(--success-color, #16a34a);
        --m3-warn: var(--warning-color, #d97706);
        --m3-danger: var(--error-color, #dc2626);
        --m3-moon-lit: color-mix(in srgb, var(--m3-on-surface) 88%, #fef3c7);

        --m3-radius-card: var(--ha-card-border-radius, var(--md-sys-shape-corner-extra-large, 28px));
        --m3-radius-inner: clamp(16px, calc(var(--ha-card-border-radius, 28px) - 8px), 20px);
        --m3-radius-lg: var(--md-sys-shape-corner-large, 16px);
        --m3-radius-sm: var(--md-sys-shape-corner-small, 8px);
        --m3-radius-full: var(--md-sys-shape-corner-full, 9999px);

        --m3-spatial-fast: var(--md-sys-motion-expressive-spatial-fast, 350ms cubic-bezier(0.42, 1.67, 0.21, 0.90));
        --m3-spatial-default: var(--md-sys-motion-expressive-spatial-default, 500ms cubic-bezier(0.38, 1.21, 0.22, 1.00));
        --m3-effects-fast: var(--md-sys-motion-expressive-effects-fast, 150ms cubic-bezier(0.31, 0.94, 0.34, 1.00));
        --m3-state-hover: color-mix(in srgb, var(--m3-on-surface) 8%, transparent);
        --m3-state-press: color-mix(in srgb, var(--m3-on-surface) 12%, transparent);
        --m3-focus-ring: var(--wa-focus-ring, 3px solid var(--md-sys-color-secondary, var(--m3-primary)));
      }

      button:focus-visible, .hero-row:focus-visible, input:focus-visible, select:focus-visible {
        outline: var(--m3-focus-ring);
        outline-offset: 2px;
      }

      ha-card {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        height: 100%;
        border-radius: var(--m3-radius-card);
        background: var(--ha-card-background, var(--m3-surface-low));
        box-shadow: var(--ha-card-box-shadow, var(--md-sys-elevation-level1, 0 2px 6px rgba(0, 0, 0, 0.1)));
        overflow: hidden;
        color: var(--m3-on-surface);
      }

      .card-body {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        position: relative;
        container-type: inline-size;
      }

      .header {
        padding: 14px 16px 12px;
        border-bottom: 1px solid var(--m3-outline-variant);
      }
      .title {
        margin: 0;
        font-size: 20px;
        font-weight: 700;
        display: flex;
        align-items: center;
      }

      .effects-layer {
        position: absolute;
        inset: 0;
        pointer-events: none;
        overflow: hidden;
        z-index: 1;
        opacity: 0.65;
      }
      .rain-drop {
        position: absolute;
        top: -20px;
        width: 1.5px;
        height: 16px;
        border-radius: var(--m3-radius-full);
        background: linear-gradient(to bottom, transparent, var(--m3-cool));
        animation: pwc-rain linear infinite;
      }
      .snow-flake {
        position: absolute;
        top: -10px;
        border-radius: var(--m3-radius-full);
        background: color-mix(in srgb, var(--m3-on-surface) 75%, #bae6fd);
        animation: pwc-snow linear infinite;
      }
      @keyframes pwc-rain {
        from { transform: translate(0, -10px) rotate(12deg); opacity: 0; }
        20% { opacity: 0.85; }
        to { transform: translate(-24px, 220px) rotate(12deg); opacity: 0; }
      }
      @keyframes pwc-snow {
        0% { transform: translate(0, -10px); opacity: 0; }
        20% { opacity: 0.9; }
        50% { transform: translate(12px, 110px); }
        100% { transform: translate(-8px, 220px); opacity: 0; }
      }

      .hero-row {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 14px;
        flex-shrink: 0;
        cursor: pointer;
        transition: background var(--m3-effects-fast);
      }
      .hero-row:hover {
        background: var(--m3-surface);
      }
      .hero-left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        flex: 1;
      }
      .icon-well {
        position: relative;
        width: 52px;
        height: 52px;
        border-radius: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: border-radius var(--m3-spatial-fast);
      }
      .hero-row:hover .icon-well {
        border-radius: 13px;
      }
      .icon-corner-badge {
        position: absolute;
        top: -4px;
        right: -4px;
        min-width: 17px;
        height: 17px;
        padding: 0 4px;
        border-radius: var(--m3-radius-full);
        font-size: 11px;
        font-weight: 800;
        display: none;
        align-items: center;
        justify-content: center;
        box-shadow: 0 0 0 2px var(--m3-surface-low);
      }
      .icon-corner-badge.always { display: inline-flex; }
      .icon-corner-badge.danger { background: var(--m3-danger); color: #fff; }
      .icon-corner-badge.warn { background: var(--m3-warn); color: #111; }
      .icon-corner-badge.info { background: var(--m3-cool); color: #fff; }

      .hero-text { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
      .unit-title-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: nowrap;
        min-width: 0;
        overflow: hidden;
      }
      .unit-title {
        font-size: 17px;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
      }
      .hero-sub {
        font-size: 12px;
        color: var(--m3-on-surface-variant);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-variant-numeric: tabular-nums;
      }
      .hero-right {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
      }
      .hero-temp-col { text-align: right; line-height: 1; }
      .hero-temp {
        display: block;
        font-size: 30px;
        font-weight: 800;
        letter-spacing: -0.03em;
        font-variant-numeric: tabular-nums;
      }
      .hero-temp-lbl {
        display: block;
        margin-top: 3px;
        font-size: 12px;
        color: var(--m3-on-surface-variant);
      }

      @container (max-width: 340px) {
        .zone-inline-chip.compact-inline { display: none; }
        .icon-corner-badge.narrow-fallback { display: inline-flex; }
      }

      .icon-circle-btn {
        width: 36px;
        height: 36px;
        border-radius: var(--m3-radius-full);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: var(--m3-surface-highest);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 70%, transparent);
        color: var(--m3-on-surface);
        cursor: pointer;
        flex-shrink: 0;
        padding: 0;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast);
      }
      .icon-circle-btn:hover { background: var(--m3-secondary-container); color: var(--m3-on-secondary-container); }
      .icon-circle-btn:active { border-radius: var(--m3-radius-sm); transform: scale(0.92); }
      .icon-circle-btn.spinning ha-icon { animation: pwc-spin 0.7s linear infinite; }
      @keyframes pwc-spin { from { transform: rotate(0); } to { transform: rotate(360deg); } }

      .zone-inline-chip, .pill-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: var(--m3-radius-full);
        font-size: 12px;
        font-weight: 700;
        line-height: 1.2;
        white-space: nowrap;
        flex-shrink: 0;
        border: 1px solid transparent;
        cursor: pointer;
        font-family: inherit;
        transition: transform var(--m3-effects-fast), border-radius var(--m3-spatial-fast);
      }
      .pill-chip:active, .zone-inline-chip:active { transform: scale(0.95); }
      .danger { background: var(--m3-error-container); color: var(--m3-on-error-container); border-color: color-mix(in srgb, var(--m3-danger) 40%, transparent); }
      .warn { background: color-mix(in srgb, var(--m3-warn) 18%, transparent); color: var(--m3-warn); border-color: color-mix(in srgb, var(--m3-warn) 42%, transparent); }
      .info { background: var(--m3-primary-container); color: var(--m3-on-primary-container); border-color: color-mix(in srgb, var(--m3-cool) 35%, transparent); }
      .good { background: color-mix(in srgb, var(--m3-good) 16%, transparent); color: var(--m3-good); border-color: color-mix(in srgb, var(--m3-good) 36%, transparent); }
      .neutral { background: var(--m3-surface-highest); color: var(--m3-on-surface-variant); border-color: var(--m3-outline-variant); }

      .unit-alert-strip {
        position: relative;
        z-index: 2;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 0 16px 10px;
      }

      .expand-drawer {
        position: relative;
        z-index: 2;
        padding: 10px 16px 12px;
        border-top: 1px solid var(--m3-outline-variant);
        background: var(--m3-surface);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .expand-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;
      }
      .expand-cell {
        padding: 8px;
        border-radius: 12px;
        background: var(--m3-surface-high);
        display: flex;
        flex-direction: column;
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .expand-cell span { color: var(--m3-on-surface-variant); }
      .expand-actions { display: flex; justify-content: flex-end; }

      .forecast-section {
        position: relative;
        z-index: 2;
        padding: 8px 14px;
        border-top: 1px solid var(--m3-outline-variant);
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        justify-content: space-between;
        gap: 6px;
      }
      .forecast-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-shrink: 0;
      }
      .forecast-toolbar.single-line {
        flex-wrap: nowrap;
        gap: 6px;
      }
      .toolbar-left { display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; flex-shrink: 0; }
      .step-pill {
        height: 28px;
        padding: 0 8px;
        border-radius: var(--m3-radius-full);
        border: 1px solid var(--m3-outline-variant);
        background: var(--m3-surface-high);
        color: var(--m3-on-surface);
        font-family: inherit;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
      }
      .attr-select-wrap {
        position: relative;
        flex: 1 1 auto;
        min-width: 0;
        max-width: 170px;
        display: flex;
        align-items: center;
      }
      .attr-select {
        width: 100%;
        height: 30px;
        padding: 0 24px 0 10px;
        border-radius: var(--m3-radius-full);
        border: 1px solid var(--m3-outline-variant);
        background: var(--m3-surface-high);
        color: var(--m3-on-surface);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        appearance: none;
        -webkit-appearance: none;
        text-overflow: ellipsis;
      }
      .attr-select option {
        background: var(--m3-surface-low);
        color: var(--m3-on-surface);
      }
      .attr-select-chevron {
        pointer-events: none;
        position: absolute;
        right: 7px;
        --mdc-icon-size: 16px;
        color: var(--m3-on-surface-variant);
      }
      .seg-group {
        display: inline-flex;
        padding: 3px;
        border-radius: var(--m3-radius-full);
        background: var(--m3-surface-high);
        border: 1px solid var(--m3-outline-variant);
        gap: 2px;
      }
      .seg-group button {
        border: none;
        background: transparent;
        color: var(--m3-on-surface-variant);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: var(--m3-radius-full);
        cursor: pointer;
      }
      .seg-group button.active {
        background: var(--m3-secondary-container);
        color: var(--m3-on-surface);
      }

      .attr-scroll, .layer-pills {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        padding-bottom: 2px;
        scrollbar-width: none;
      }
      .attr-scroll::-webkit-scrollbar {
        display: none;
      }
      .layer-pills { flex-wrap: wrap; overflow-x: visible; }
      .attr-pill {
        padding: 4px 10px;
        border-radius: var(--m3-radius-full);
        border: 1px solid var(--m3-outline-variant);
        background: transparent;
        color: var(--m3-on-surface-variant);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
        cursor: pointer;
      }
      .attr-pill.active {
        background: var(--m3-primary-container);
        color: var(--m3-on-primary-container);
        border-color: var(--m3-primary);
      }

      .inspector-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 12px;
        border-radius: 12px;
        background: var(--m3-surface);
        border: 1px solid var(--m3-outline-variant);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .inspector-lead {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .selected-day-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 4px 8px;
        border-radius: 12px;
        background: var(--m3-surface);
        border: 1px solid var(--m3-outline-variant);
        font-size: 12px;
        flex-shrink: 0;
      }
      .day-nav-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: var(--m3-radius-full);
        border: 1px solid var(--m3-outline-variant);
        background: var(--m3-secondary-container);
        color: var(--m3-on-secondary-container);
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
      }
      .day-nav-btn.subtle {
        background: transparent;
        color: var(--m3-on-surface-variant);
      }
      .selected-day-title {
        color: var(--m3-on-surface-variant);
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .selected-day-title strong {
        color: var(--m3-on-surface);
      }
      .condition-svg-icon {
        display: block;
        flex-shrink: 0;
      }
      .empty-actions {
        display: flex;
        justify-content: center;
        gap: 8px;
        margin-top: 10px;
      }
      .day-stepper {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-width: 0;
      }
      .day-step-btn {
        width: 24px;
        height: 24px;
        border-radius: var(--m3-radius-full);
        border: 1px solid var(--m3-outline-variant);
        background: var(--m3-surface-high);
        color: var(--m3-on-surface);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        cursor: pointer;
        flex-shrink: 0;
      }
      .day-step-btn:disabled {
        opacity: 0.35;
        cursor: default;
      }
      .forecast-visual {
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .hourly-chart-wrap {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-height: 0;
      }
      .forecast-chart-scroll {
        width: 100%;
        overflow-x: auto;
        overflow-y: hidden;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        cursor: grab;
        user-select: none;
        touch-action: pan-x pan-y;
      }
      .forecast-chart-scroll::-webkit-scrollbar {
        display: none;
      }
      .forecast-chart-scroll:active {
        cursor: grabbing;
      }
      .forecast-svg { width: 100%; height: auto; max-height: 100%; display: block; }
      .forecast-svg.scrollable { max-height: none; display: block; }
      .hourly-slider-row {
        display: flex;
        align-items: center;
        padding: 2px 4px 0;
      }
      .hourly-slider {
        width: 100%;
        height: 18px;
        margin: 0;
        accent-color: var(--m3-primary);
        cursor: pointer;
      }

      .forecast-list { width: 100%; max-height: 100%; overflow-y: auto; display: flex; flex-direction: column; gap: 5px; }
      .forecast-list.hourly-list { max-height: 250px; }
      .list-day-divider {
        font-size: 11px;
        font-weight: 800;
        color: var(--m3-primary);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        padding: 6px 4px 2px;
        flex-shrink: 0;
      }
      .list-row {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 7px 10px;
        border-radius: 12px;
        background: var(--m3-surface);
        border: 1px solid var(--m3-outline-variant);
        color: var(--m3-on-surface);
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
        font-variant-numeric: tabular-nums;
      }
      .list-row.selected {
        background: var(--m3-secondary-container);
        border-color: var(--m3-primary);
      }
      .list-day {
        width: 48px;
        text-align: left;
        font-weight: 700;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.15;
      }
      .list-date {
        font-size: 10.5px;
        font-weight: 600;
        color: var(--m3-on-surface-variant);
      }
      .list-pop {
        width: 48px;
        text-align: left;
        font-weight: 600;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.15;
      }
      .list-precip-amt {
        font-size: 10.5px;
        font-weight: 700;
        opacity: 0.88;
      }
      .list-bar-wrap { flex: 1; display: flex; align-items: center; gap: 8px; min-width: 0; }
      .list-temp-lo { width: 28px; text-align: right; color: var(--m3-on-surface-variant); }
      .list-temp-hi { width: 28px; text-align: left; font-weight: 700; }
      .list-bar-track {
        position: relative;
        flex: 1;
        height: 7px;
        border-radius: var(--m3-radius-full);
        background: var(--m3-surface-highest);
        overflow: hidden;
      }
      .list-bar-fill { position: absolute; top: 0; bottom: 0; border-radius: var(--m3-radius-full); }

      .footer-strip {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        padding: 7px 14px;
        flex-shrink: 0;
        border-top: 1px solid var(--m3-outline-variant);
        background: var(--m3-surface);
        font-size: 12px;
      }
      .footer-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
        color: var(--m3-on-surface-variant);
        font-variant-numeric: tabular-nums;
      }
      .footer-actions { display: flex; align-items: center; gap: 6px; }

      /* Popup Modal */
      @keyframes ha-popup-backdrop-fade-in {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes ha-popup-dialog-in {
        from { opacity: 0; transform: scale(0.96) translateY(12px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      @keyframes ha-popup-sheet-in {
        from { opacity: 0; transform: translateY(100%); }
        to { opacity: 1; transform: translateY(0); }
      }
      .popup-backdrop {
        position: fixed;
        inset: 0;
        z-index: 1000;
        background: color-mix(in srgb, var(--primary-text-color) 15%, rgba(0, 0, 0, 0.52));
        backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        overscroll-behavior: contain;
        animation: ha-popup-backdrop-fade-in var(--m3-effects-fast) forwards;
        will-change: opacity;
      }
      .popup-sheet {
        width: 100%;
        max-width: 760px;
        max-height: calc(100vh - 32px);
        display: flex;
        flex-direction: column;
        border-radius: 28px;
        background: var(--m3-surface-high);
        box-shadow: var(--md-sys-elevation-level3, 0 20px 56px rgba(0, 0, 0, 0.42));
        overflow: hidden;
        color: var(--m3-on-surface);
        overscroll-behavior: contain;
        touch-action: pan-y;
        animation: ha-popup-dialog-in var(--m3-spatial-default) forwards;
        will-change: transform, opacity;
      }
      .drag-handle { display: none; }
      .popup-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 16px;
        border-bottom: 1px solid var(--m3-outline-variant);
      }
      .popup-header .close-button {
        width: 40px;
        height: 40px;
      }
      .popup-header-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
      .popup-header-text { min-width: 0; }
      .popup-title { font-size: 17px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .popup-header-sub { font-size: 12px; color: var(--m3-on-surface-variant); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

      .popup-tabs {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        background: transparent;
        padding: 12px 16px 0;
        gap: 2px;
        width: 100%;
        flex-shrink: 0;
        box-sizing: border-box;
      }
      .popup-tab {
        position: relative;
        overflow: hidden;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        padding: 8px 6px;
        min-height: 40px;
        border-radius: 8px;
        background: var(--m3-surface-highest);
        border: 1px solid color-mix(in srgb, var(--m3-outline-variant) 45%, transparent);
        color: var(--m3-on-surface-variant);
        font-family: inherit;
        font-size: 0.72rem;
        line-height: 1.15;
        font-weight: 600;
        text-align: center;
        white-space: normal;
        cursor: pointer;
        user-select: none;
        box-sizing: border-box;
        transition: border-radius var(--m3-spatial-fast), transform var(--m3-spatial-fast), background var(--m3-effects-fast), color var(--m3-effects-fast), border-color var(--m3-effects-fast);
      }
      .popup-tab:first-child {
        border-start-start-radius: var(--m3-radius-full);
        border-end-start-radius: var(--m3-radius-full);
      }
      .popup-tab:last-child {
        border-start-end-radius: var(--m3-radius-full);
        border-end-end-radius: var(--m3-radius-full);
      }
      .popup-tab ha-icon {
        --mdc-icon-size: 16px;
        flex-shrink: 0;
      }
      .popup-tab:hover {
        color: var(--m3-on-surface);
        background: var(--m3-state-hover);
      }
      .popup-tab:active {
        border-radius: 10px;
        transform: scale(0.96);
      }
      .popup-tab.active-tab {
        border-radius: var(--m3-radius-full);
        background: var(--m3-secondary-container);
        color: var(--m3-on-secondary-container);
        border-color: color-mix(in srgb, var(--m3-primary) 40%, transparent);
        font-weight: 700;
        box-shadow: var(--md-sys-elevation-level1, 0 2px 6px rgba(0, 0, 0, 0.14));
      }
      .popup-tab.active-tab ha-icon {
        color: var(--m3-on-secondary-container);
      }
      .tab-short { display: none; }

      .popup-body {
        padding: 12px 16px 16px;
        overflow-y: auto;
        overscroll-behavior: contain;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .tab-stack { display: flex; flex-direction: column; gap: 12px; }

      .inner-tile {
        padding: 12px 14px;
        border-radius: var(--m3-radius-inner);
        background: var(--m3-surface-low);
        border: 1px solid var(--m3-outline-variant);
      }
      .tile-head-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
      .tile-head-title { font-size: 13px; font-weight: 700; }
      .row-actions { display: flex; align-items: center; gap: 6px; }
      .section-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--m3-on-surface-variant); padding-left: 2px; }

      .metrics-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
      .metric-card { display: flex; flex-direction: column; gap: 4px; font-variant-numeric: tabular-nums; }
      .metric-lbl { font-size: 12px; color: var(--m3-on-surface-variant); }
      .metric-val { font-size: 22px; font-weight: 800; line-height: 1.15; }
      .metric-val small { font-size: 12px; font-weight: 600; color: var(--m3-on-surface-variant); }
      .metric-val-sm { font-size: 14px; font-weight: 700; }
      .metric-sub { font-size: 12px; color: var(--m3-on-surface-variant); }
      .wind-val-row { display: flex; align-items: center; gap: 6px; }
      .uv-bar-track { height: 7px; border-radius: var(--m3-radius-full); background: var(--m3-surface-highest); overflow: hidden; margin-top: 2px; }
      .uv-bar-fill { height: 100%; border-radius: var(--m3-radius-full); background: linear-gradient(90deg, #4ade80, #fbbf24, #f87171); }
      .solar-bar-fill { height: 100%; border-radius: var(--m3-radius-full); background: linear-gradient(90deg, #fbbf24, #f97316); }

      .eco-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .eco-full { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px; }
      .eco-outlook { font-size: 12px; color: var(--m3-on-surface-variant); border-top: 1px solid var(--m3-outline-variant); padding-top: 6px; }
      .sw-card { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .min-w0 { min-width: 0; }
      .truncate { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

      /* Radar */
      .radar-tab-wrap { display: flex; flex-direction: column; gap: 10px; }
      .radar-banner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        padding: 8px 12px;
        border-radius: 14px;
        background: var(--m3-surface-low);
        border: 1px solid var(--m3-outline-variant);
        font-size: 12px;
        font-weight: 600;
      }
      .radar-viewport {
        position: relative;
        width: 100%;
        max-width: 680px;
        aspect-ratio: 680 / 330;
        box-sizing: border-box;
        overflow: hidden;
        border-radius: 18px;
        border: 1px solid var(--m3-outline-variant);
        background: var(--m3-surface-highest);
        touch-action: none;
        cursor: grab;
      }
      .radar-viewport:active { cursor: grabbing; }
      .radar-tile-layer { position: absolute; inset: 0; pointer-events: none; }
      .osm-dark-filter { filter: invert(100%) hue-rotate(180deg) brightness(0.92) contrast(0.9) saturate(0.65); }
      .radar-tile { position: absolute; width: 256px; height: 256px; max-width: none; max-height: none; display: block; user-select: none; -webkit-user-drag: none; }
      .radar-precip-layer { opacity: 0.72; }
      .radar-overlay-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: auto; }
      .radar-fab-col { position: absolute; top: 10px; right: 10px; display: flex; flex-direction: column; gap: 6px; z-index: 4; }
      .radar-controls {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
        border-radius: 14px;
        background: var(--m3-surface-low);
        border: 1px solid var(--m3-outline-variant);
      }
      .radar-scrubber { flex: 1; accent-color: var(--m3-primary); min-width: 90px; }
      .mono-sm { font-size: 12px; font-variant-numeric: tabular-nums; color: var(--m3-on-surface-variant); }
      .radar-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-size: 12px; color: var(--m3-on-surface-variant); padding: 0 4px; }
      .lg-dot { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 4px; vertical-align: middle; }

      /* Astronomy */
      .slider-row { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
      .solar-inline-bar { display: flex; justify-content: space-between; font-size: 12px; color: var(--m3-on-surface-variant); border-top: 1px solid var(--m3-outline-variant); padding-top: 8px; margin-top: 8px; font-variant-numeric: tabular-nums; }
      .astro-grid { display: grid; grid-template-columns: 165px 1fr; gap: 10px; }
      .compass-box { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; }
      .compass-svg { width: 132px; height: 132px; display: block; }
      .sun-times-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .mini-metric { display: flex; flex-direction: column; justify-content: center; gap: 2px; font-variant-numeric: tabular-nums; }
      .moon-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
      .moon-id { display: flex; align-items: center; gap: 12px; }
      .moon-next { font-size: 12px; color: var(--m3-on-surface-variant); text-align: right; font-variant-numeric: tabular-nums; }
      .moon-strip { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px; border-top: 1px solid var(--m3-outline-variant); padding-top: 10px; margin-top: 10px; }
      .moon-day { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 2px; border-radius: 12px; font-size: 12px; }
      .moon-day.today { background: var(--m3-secondary-container); border: 1px solid var(--m3-primary); font-weight: 700; }

      /* Alerts */
      .all-clear-box { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 24px 16px; text-align: center; }
      .alert-card { display: flex; flex-direction: column; gap: 6px; }
      .alert-card.danger { border-color: var(--m3-danger); }
      .alert-card.warn { border-color: var(--m3-warn); }
      .alert-desc { font-size: 12px; line-height: 1.5; white-space: pre-wrap; border-top: 1px solid var(--m3-outline-variant); padding-top: 8px; }

      .empty-msg { padding: 18px; text-align: center; font-size: 13px; color: var(--m3-on-surface-variant); }

      @media (max-width: 600px) {
        .metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .eco-grid { grid-template-columns: 1fr; }
        .astro-grid { grid-template-columns: 1fr; }
        .sun-times-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .moon-strip { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        .expand-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .tab-full { display: none; }
        .tab-short { display: inline; }
        .popup-backdrop { align-items: flex-end; padding: 0; }
        .popup-sheet {
          border-radius: 28px 28px 0 0;
          max-height: 92vh;
          animation: ha-popup-sheet-in var(--m3-spatial-default) forwards;
        }
        .drag-handle {
          display: block;
          width: 32px;
          height: 4px;
          border-radius: var(--m3-radius-full);
          background: var(--m3-on-surface-variant);
          opacity: 0.4;
          margin: 10px auto 0;
          flex-shrink: 0;
        }
      }

      @media (max-width: 460px) {
        .popup-tabs {
          grid-template-columns: repeat(4, minmax(0, 1fr));
        }
        .popup-tab {
          padding: 7px 3px;
          font-size: 0.68rem;
        }
        .popup-tab ha-icon {
          --mdc-icon-size: 15px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .rain-drop, .snow-flake, .icon-circle-btn.spinning ha-icon { animation: none !important; }
        *, *::before, *::after { transition-duration: 0.01ms !important; }
      }
    `;
  }
}

class PassableWeatherCardEditor extends LitElement {
  static get properties() {
    return {
      hass: { type: Object },
      config: { type: Object },
    };
  }

  setConfig(config) {
    this.config = { ...config };
  }

  _updateConfig(key, value) {
    if (!this.config) return;
    const next = { ...this.config, [key]: value };
    this.config = next;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  }

  _valueChanged(ev) {
    const t = ev.target;
    const key = t.configValue;
    if (!key) return;
    let val;
    if (ev.detail && Object.prototype.hasOwnProperty.call(ev.detail, "value")) {
      val = ev.detail.value;
    } else if (t.tagName === "HA-SWITCH") {
      val = t.checked;
    } else if (t.type === "number") {
      val = Number(t.value);
    } else {
      val = t.value;
    }
    this._updateConfig(key, val);
  }

  render() {
    if (!this.hass || !this.config) return html``;
    const c = this.config;
    return html`
      <div class="editor-container">
        <details class="section-card" open>
          <summary class="section-header">Core Entities</summary>
          <div class="section-content">
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "weather" } }} .value=${c.entity || "weather.home"} .label=${"Weather Entity"} .configValue=${"entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "sensor" } }} .value=${c.temperature_entity || ""} .label=${"Outdoor Temperature Override (Optional)"} .configValue=${"temperature_entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "sensor" } }} .value=${c.alerts_entity || ""} .label=${"Weather Alerts Sensor (Optional)"} .configValue=${"alerts_entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "sensor" } }} .value=${c.hourly_forecast_entity || ""} .label=${"Fallback Hourly Forecast Sensor (Optional)"} .configValue=${"hourly_forecast_entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "zone" } }} .value=${c.zone_entity || "zone.home"} .label=${"Home Zone"} .configValue=${"zone_entity"} @value-changed=${this._valueChanged}></ha-selector>
          </div>
        </details>

        <details class="section-card">
          <summary class="section-header">Layout &amp; Display</summary>
          <div class="section-content">
            <div class="toggle-row"><span>Show Outer Header</span><ha-switch .checked=${c.show_header === true} .configValue=${"show_header"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>Show Quick Footer Strip</span><ha-switch .checked=${c.show_footer !== false} .configValue=${"show_footer"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>Show Sun Times on Hourly Chart</span><ha-switch .checked=${c.show_sun_times !== false} .configValue=${"show_sun_times"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>Temperature Color Thresholds</span><ha-switch .checked=${c.use_color_thresholds !== false} .configValue=${"use_color_thresholds"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>Show Plot Metric Selector</span><ha-switch .checked=${c.show_attribute_selector !== false} .configValue=${"show_attribute_selector"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>Show Selected Slot Inspector Bar</span><ha-switch .checked=${c.show_inspector_bar === true} .configValue=${"show_inspector_bar"} @change=${this._valueChanged}></ha-switch></div>
            <div class="grid-2">
              <label class="field-col">
                <span class="field-label">Metric Selector Style</span>
                <select class="input-select" .value=${c.attribute_selector_style || "dropdown"} .configValue=${"attribute_selector_style"} @change=${this._valueChanged}>
                  <option value="dropdown">Dropdown (Single-Line Toolbar)</option>
                  <option value="pills">Scrollable Pills</option>
                </select>
              </label>
              <label class="field-col">
                <span class="field-label">Detail Mode</span>
                <select class="input-select" .value=${c.detail_mode || "popup"} .configValue=${"detail_mode"} @change=${this._valueChanged}>
                  <option value="popup">Popup (Wall Panel)</option>
                  <option value="expand">Expand (Mobile)</option>
                </select>
              </label>
              <label class="field-col">
                <span class="field-label">Alert Layout</span>
                <select class="input-select" .value=${c.alert_layout || "auto"} .configValue=${"alert_layout"} @change=${this._valueChanged}>
                  <option value="auto">Auto</option>
                  <option value="strip">Strip</option>
                  <option value="compact">Compact</option>
                  <option value="badge">Badge Only</option>
                </select>
              </label>
              <label class="field-col">
                <span class="field-label">Default Forecast</span>
                <select class="input-select" .value=${c.default_forecast || "daily"} .configValue=${"default_forecast"} @change=${this._valueChanged}>
                  <option value="daily">Daily</option>
                  <option value="hourly">Hourly</option>
                </select>
              </label>
              <label class="field-col">
                <span class="field-label">Hourly Group Size</span>
                <select class="input-select" .value=${String(c.hourly_group_size || 4)} .configValue=${"hourly_group_size"} @change=${(e) => this._updateConfig("hourly_group_size", Number(e.target.value))}>
                  <option value="1">1h</option>
                  <option value="3">3h</option>
                  <option value="4">4h</option>
                </select>
              </label>
            </div>
          </div>
        </details>

        <details class="section-card">
          <summary class="section-header">Radar &amp; Overlays</summary>
          <div class="section-content">
            <div class="grid-2">
              <label class="field-col">
                <span class="field-label">Radar Mode</span>
                <select class="input-select" .value=${c.radar_mode || "native"} .configValue=${"radar_mode"} @change=${this._valueChanged}>
                  <option value="native">Native (IEM NEXRAD / MRMS)</option>
                  <option value="embed">Embed weather-radar-card</option>
                </select>
              </label>
              <label class="field-col">
                <span class="field-label">Basemap</span>
                <select class="input-select" .value=${c.basemap === "osm" ? "esri_canvas" : c.basemap || "esri_canvas"} .configValue=${"basemap"} @change=${this._valueChanged}>
                  <option value="esri_canvas">Esri Gray Canvas (Auto Dark/Light + Labels)</option>
                  <option value="esri_street">Esri Street Map</option>
                  <option value="satellite">Esri Satellite</option>
                  <option value="carto">CARTO (API Key)</option>
                  <option value="custom">Custom URL</option>
                </select>
              </label>
            </div>
            ${c.basemap === "carto"
              ? html`<ha-selector .hass=${this.hass} .selector=${{ text: {} }} .value=${c.carto_api_key || ""} .label=${"CARTO API Key"} .configValue=${"carto_api_key"} @value-changed=${this._valueChanged}></ha-selector>`
              : ""}
            ${c.basemap === "custom"
              ? html`<ha-selector .hass=${this.hass} .selector=${{ text: {} }} .value=${c.basemap_url || ""} .label=${"Custom Tile URL ({z}/{x}/{y})"} .configValue=${"basemap_url"} @value-changed=${this._valueChanged}></ha-selector>`
              : ""}
            <div class="toggle-row"><span>NOAA MRMS Rain/Mix/Snow</span><ha-switch .checked=${c.radar_show_mrms !== false} .configValue=${"radar_show_mrms"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>NWS Alert Polygons</span><ha-switch .checked=${c.radar_show_nws_polygons !== false} .configValue=${"radar_show_nws_polygons"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>Lightning Overlays</span><ha-switch .checked=${c.radar_show_lightning !== false} .configValue=${"radar_show_lightning"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>USGS Earthquakes (Optional)</span><ha-switch .checked=${c.radar_show_earthquakes === true} .configValue=${"radar_show_earthquakes"} @change=${this._valueChanged}></ha-switch></div>
            <div class="toggle-row"><span>NIFC Wildfires (Optional)</span><ha-switch .checked=${c.radar_show_wildfires === true} .configValue=${"radar_show_wildfires"} @change=${this._valueChanged}></ha-switch></div>
          </div>
        </details>

        <details class="section-card">
          <summary class="section-header">Passable Ecosystem Hooks</summary>
          <div class="section-content">
            <div class="toggle-row"><span>Enable Home Impact, Solar &amp; Storm Watch</span><ha-switch .checked=${c.enable_ecosystem_hooks !== false} .configValue=${"enable_ecosystem_hooks"} @change=${this._valueChanged}></ha-switch></div>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "sensor" } }} .value=${c.window_recommendation_entity || ""} .label=${"Window Recommendation Sensor"} .configValue=${"window_recommendation_entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "binary_sensor" } }} .value=${c.hazard_veto_entity || ""} .label=${"Climate Weather Hazard Veto"} .configValue=${"hazard_veto_entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "binary_sensor" } }} .value=${c.storm_watch_active_entity || ""} .label=${"Storm Watch Active Sensor"} .configValue=${"storm_watch_active_entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "switch" } }} .value=${c.storm_watch_switch_entity || ""} .label=${"Storm Watch Switch"} .configValue=${"storm_watch_switch_entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "sensor" } }} .value=${c.solar_today_entity || ""} .label=${"Solar Forecast Today (kWh)"} .configValue=${"solar_today_entity"} @value-changed=${this._valueChanged}></ha-selector>
            <ha-selector .hass=${this.hass} .selector=${{ entity: { domain: "sensor" } }} .value=${c.solar_remaining_entity || ""} .label=${"Solar Forecast Remaining (kWh)"} .configValue=${"solar_remaining_entity"} @value-changed=${this._valueChanged}></ha-selector>
          </div>
        </details>
      </div>
    `;
  }

  static get styles() {
    return css`
      :host {
        font-family: var(--ha-font-family-body, var(--font-family, inherit));
        --m3-surface: var(--md-sys-color-surface-container, rgba(128, 128, 128, 0.08));
        --m3-on-surface: var(--md-sys-color-on-surface, var(--primary-text-color));
        --m3-on-surface-variant: var(--md-sys-color-on-surface-variant, var(--secondary-text-color));
        --m3-outline-variant: var(--md-sys-color-outline-variant, var(--divider-color, rgba(128, 128, 128, 0.22)));
        --m3-primary: var(--md-sys-color-primary, var(--primary-color, #03a9f4));
        --m3-radius-lg: var(--md-sys-shape-corner-large, 16px);
      }
      .editor-container { display: flex; flex-direction: column; gap: 10px; padding: 8px 0; color: var(--m3-on-surface); }
      .section-card { border: 1px solid var(--m3-outline-variant); border-radius: var(--m3-radius-lg); background: var(--m3-surface); overflow: hidden; }
      .section-header { padding: 12px 14px; font-weight: 700; font-size: 13px; cursor: pointer; }
      .section-content { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--m3-outline-variant); }
      .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .field-col { display: flex; flex-direction: column; gap: 4px; }
      .field-label { font-size: 12px; font-weight: 600; color: var(--m3-on-surface-variant); }
      .input-select { min-height: 40px; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--m3-outline-variant); background: transparent; color: var(--m3-on-surface); font-family: inherit; }
      .toggle-row { display: flex; align-items: center; justify-content: space-between; font-size: 13px; gap: 8px; }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { transition-duration: 0.01ms !important; }
      }
    `;
  }
}

if (!customElements.get("passable-weather-card-editor")) {
  customElements.define("passable-weather-card-editor", PassableWeatherCardEditor);
}
if (!customElements.get("passable-weather-card")) {
  customElements.define("passable-weather-card", PassableWeatherCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "passable-weather-card",
  name: "Passable Weather Card",
  preview: true,
  description:
    "Passable design-system weather card with Daily/Hourly forecast charts, native NEXRAD/MRMS radar with NWS polygons & lightning, dual Sun+Moon astronomy, and optional ecosystem hooks.",
  documentationURL: "https://github.com/GBear09/passable-weather-card",
});
