/*
 * nedis-convector-card  v1.2.0
 * Lovelace card for a Nedis SmartLife convection heater (HTCO50WTW and other Tuya convectors)
 * controlled locally through LocalTuya.
 *
 *   type: custom:nedis-convector-card
 *   heater: climate.kachel
 *
 * - Animated front panel of the heater: louvres, LCD (set point, mode, power level, fan),
 *   status LED and rising heat waves while it heats.
 * - Power button for the smart plug the heater is connected to: green icon = on,
 *   red icon = off, grey = unreachable (not clickable), hidden when no plug is configured.
 * - Power and energy measured by that plug (sensors are found on the plug's device).
 * - Control: an external thermostat (e.g. a Generic thermostat with a room sensor),
 *   the heater's own thermostat, or off.
 * - Mode, power level and fan through optional select/switch entities; the fan can be
 *   switched on automatically when a power level is chosen.
 * - Visual editor: pick the source entity for every element.
 */
(() => {
  const VERSION = "1.2.0";
  const TAG = "nedis-convector-card";

  const T = {
    nl: {
      connected: "Verbonden", ago: "geleden", now: "zojuist", unreachable: "Kachel niet bereikbaar",
      plug_off: "Stekker uit · kachel zonder stroom", plug_na: "Stekker niet bereikbaar",
      heating: "verwarmt", idle: "staat aan", off: "uit", no_power: "geen stroom",
      room: "Kamer", heater_temp: "Sensor kachel", power: "Vermogen", today: "Vandaag", target: "Gewenst",
      control: "Regeling", ctl_thermostat: "Thermostaat", ctl_heater: "Kachel zelf", ctl_off: "Uit", ctl_on: "Aan",
      mode: "Modus", level: "Vermogen", fan: "Ventilator", fan_on: "Aan", fan_off: "Uit",
      plug_on_title: "Stekker uitzetten", plug_off_title: "Stekker aanzetten", plug_na_title: "Stekker niet bereikbaar",
      confirm: "Nogmaals tikken om de stekker uit te zetten", no_heater: "Kies een kachel (climate-entiteit) in de editor",
      lower: "Lager", higher: "Hoger",
      modes: { standby: "Standby", smart: "Smart", auto: "Auto", eco: "Eco", comfort: "Comfort", anti_frost: "Vorstvrij" },
    },
    en: {
      connected: "Connected", ago: "ago", now: "just now", unreachable: "Heater unreachable",
      plug_off: "Plug off · heater has no power", plug_na: "Plug unreachable",
      heating: "heating", idle: "on", off: "off", no_power: "no power",
      room: "Room", heater_temp: "Heater sensor", power: "Power", today: "Today", target: "Target",
      control: "Control", ctl_thermostat: "Thermostat", ctl_heater: "Heater itself", ctl_off: "Off", ctl_on: "On",
      mode: "Mode", level: "Power level", fan: "Fan", fan_on: "On", fan_off: "Off",
      plug_on_title: "Switch plug off", plug_off_title: "Switch plug on", plug_na_title: "Plug unreachable",
      confirm: "Tap again to switch the plug off", no_heater: "Choose a heater (climate entity) in the editor",
      lower: "Lower", higher: "Higher",
      modes: { standby: "Standby", smart: "Smart", auto: "Auto", eco: "Eco", comfort: "Comfort", anti_frost: "Anti-frost" },
    },
  };

  const DEFAULTS = {
    name: "",
    language: "nl",
    level_labels: { "1": "750 W", "2": "1250 W", "3": "2000 W" },
    confirm_off: true,
    show_waves: true,
    show_electrical: true,
    heating_threshold: 50,
    theme: "auto",
    fan_with_level: true,
  };

  const BAD = new Set(["unavailable", "unknown", undefined, null, ""]);
  const num = (v) => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const isEnt = (v) => typeof v === "string" && v.includes(".");

  const STYLE = `
    :host { display:block; }
    ha-card { padding:14px 16px 16px; container-type:inline-size; }
    ha-card.light { --ha-card-background:#ffffff; --card-background-color:#ffffff; --primary-text-color:#212121;
      --secondary-text-color:#727272; --divider-color:rgba(0,0,0,.12); --disabled-text-color:#bdbdbd;
      background:#ffffff; color:#212121; color-scheme:light; }
    ha-card.dark { --ha-card-background:#1c1c1c; --card-background-color:#1c1c1c; --primary-text-color:#e1e1e1;
      --secondary-text-color:#9b9b9b; --divider-color:rgba(225,225,225,.12); --disabled-text-color:#6f6f6f;
      background:#1c1c1c; color:#e1e1e1; color-scheme:dark; }
    .head { display:flex; align-items:center; justify-content:space-between; gap:10px; }
    .title { display:flex; align-items:center; gap:10px; min-width:0; }
    .title ha-icon { color:var(--state-climate-heat-color, #ff8100); --mdc-icon-size:22px; flex:none; }
    .name { font-size:16px; font-weight:500; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .sub { font-size:12px; color:var(--secondary-text-color); line-height:1.3; }
    .pwr { width:40px; height:40px; flex:none; border-radius:50%; border:1px solid var(--divider-color, rgba(127,127,127,.3));
      background:transparent; display:flex; align-items:center; justify-content:center; cursor:pointer; padding:0; }
    .pwr:hover { background:rgba(127,127,127,.1); }
    .pwr ha-icon { --mdc-icon-size:24px; }
    .pwr.on ha-icon { color:var(--success-color, #43a047); }
    .pwr.off ha-icon { color:var(--error-color, #db4437); }
    .pwr.na { cursor:not-allowed; background:rgba(127,127,127,.12); }
    .pwr.na ha-icon { color:var(--disabled-text-color, #9e9e9e); }
    .pwr.confirm { outline:2px solid var(--error-color, #db4437); outline-offset:2px; }
    svg.panel { display:block; width:100%; height:auto; margin:6px 0 4px; }
    .body { fill:var(--card-background-color, #fff); stroke:var(--secondary-text-color); stroke-opacity:.45; }
    .louvre { stroke:var(--secondary-text-color); stroke-opacity:.35; stroke-width:1.5; }
    .foot { fill:var(--secondary-text-color); fill-opacity:.35; }
    .lcd { fill:#042C53; }
    .lcdt { font-family:ui-monospace, SFMono-Regular, Menlo, monospace; fill:#85B7EB; }
    .ledt { font-size:11px; fill:var(--secondary-text-color); }
    .wave { stroke:#EF9F27; stroke-width:2; fill:none; stroke-linecap:round; opacity:0; }
    .heat .wave { animation:rise 2.4s linear infinite; }
    .heat .wave.d1 { animation-delay:.8s; } .heat .wave.d2 { animation-delay:1.6s; }
    @keyframes rise { 0% { transform:translateY(0); opacity:0 } 30% { opacity:.9 } 100% { transform:translateY(-24px); opacity:0 } }
    .tiles { display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; }
    .tile { background:rgba(127,127,127,.1); border-radius:10px; padding:7px 9px; min-width:0; }
    .tile .l { font-size:11px; color:var(--secondary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .tile .v { font-size:17px; font-weight:500; white-space:nowrap; }
    .setp { display:flex; align-items:center; gap:4px; }
    .setp button { border:none; background:rgba(127,127,127,.18); color:var(--primary-text-color); border-radius:6px;
      width:22px; height:22px; padding:0; cursor:pointer; display:flex; align-items:center; justify-content:center; }
    .setp button ha-icon { --mdc-icon-size:16px; }
    .elec { margin-top:6px; font-size:12px; color:var(--secondary-text-color); }
    .lbl { font-size:12px; color:var(--secondary-text-color); margin:12px 0 6px; }
    .seg { display:flex; flex-wrap:wrap; gap:6px; }
    .seg button { font:inherit; font-size:13px; padding:5px 12px; border-radius:8px; cursor:pointer;
      border:1px solid var(--divider-color, rgba(127,127,127,.3)); background:transparent; color:var(--primary-text-color);
      display:inline-flex; align-items:center; gap:4px; }
    .seg button ha-icon { --mdc-icon-size:16px; }
    .seg button.on { background:rgba(var(--rgb-primary-color, 3,169,244), .15); border-color:var(--primary-color); color:var(--primary-color); }
    .seg button:disabled { opacity:.45; cursor:not-allowed; }
    .row { display:flex; flex-wrap:wrap; gap:12px; }
    .warn { padding:12px; color:var(--error-color, #db4437); }
    @container (max-width: 380px) { .tiles { grid-template-columns:repeat(2, minmax(0,1fr)); } }
    @media (prefers-reduced-motion: reduce) { .heat .wave { animation:none; opacity:.6; } }
  `;

  class NedisConvectorCard extends HTMLElement {
    static getStubConfig(hass) {
      const ents = Object.values(hass?.entities || {});
      const heater = ents.find((e) => e.platform === "localtuya" && e.entity_id.startsWith("climate."))?.entity_id;
      return heater ? { heater } : {};
    }

    static getConfigForm() {
      const ent = (domain, extra = {}) => ({ entity: { domain, ...extra } });
      return {
        schema: [
          { name: "name", selector: { text: {} } },
          { type: "expandable", name: "", title: "Kachel en regeling", icon: "mdi:radiator", flatten: true, schema: [
            { name: "heater", selector: ent("climate") },
            { name: "thermostat", selector: ent("climate") },
            { name: "room_temperature", selector: ent("sensor", { device_class: "temperature" }) },
          ] },
          { type: "expandable", name: "", title: "Stekker en metingen", icon: "mdi:power-plug", flatten: true, schema: [
            { name: "plug", selector: ent(["switch", "input_boolean"]) },
            { name: "power", selector: ent("sensor", { device_class: "power" }) },
            { name: "energy", selector: ent("sensor", { device_class: "energy" }) },
            { type: "grid", name: "", flatten: true, schema: [
              { name: "voltage", selector: ent("sensor", { device_class: "voltage" }) },
              { name: "current", selector: ent("sensor", { device_class: "current" }) },
            ] },
            { name: "confirm_off", selector: { boolean: {} } },
          ] },
          { type: "expandable", name: "", title: "Modus, vermogen en ventilator", icon: "mdi:tune-variant", flatten: true, schema: [
            { name: "mode", selector: ent(["select", "input_select"]) },
            { name: "level", selector: ent(["select", "input_select"]) },
            { name: "fan", selector: ent(["switch", "input_boolean", "fan"]) },
            { name: "fan_with_level", selector: { boolean: {} } },
          ] },
          { type: "expandable", name: "", title: "Weergave", icon: "mdi:palette-outline", flatten: true, schema: [
            { name: "show_waves", selector: { boolean: {} } },
            { name: "show_electrical", selector: { boolean: {} } },
            { name: "theme", selector: { select: { mode: "dropdown", options: [
              { value: "auto", label: "Volg Home Assistant-thema" }, { value: "light", label: "Altijd licht" }, { value: "dark", label: "Altijd donker" }] } } },
            { name: "heating_threshold", selector: { number: { min: 0, max: 500, step: 10, mode: "box", unit_of_measurement: "W" } } },
            { name: "language", selector: { select: { mode: "dropdown", options: [{ value: "nl", label: "Nederlands" }, { value: "en", label: "English" }] } } },
          ] },
        ],
        computeLabel: (s) => ({
          name: "Naam (leeg = naam van de kachel)",
          heater: "Kachel (climate, LocalTuya)",
          thermostat: "Thermostaat (bijv. Generic thermostat)",
          room_temperature: "Kamertemperatuur",
          plug: "Stekker (aan/uit-knop)",
          power: "Vermogen — leeg = automatisch van de stekker",
          energy: "Verbruik vandaag — leeg = automatisch van de stekker",
          voltage: "Spanning",
          current: "Stroom",
          confirm_off: "Stekker uitzetten: nogmaals tikken ter bevestiging",
          mode: "Modus (select, DP 4)",
          level: "Vermogensstand (select, DP 5)",
          fan: "Ventilator (switch, DP 9)",
          fan_with_level: "Ventilator automatisch aan bij een vermogensstand",
          theme: "Licht of donker",
          show_waves: "Warmtegolven animeren",
          show_electrical: "Spanning en stroom tonen",
          heating_threshold: "Verwarmt vanaf (stekkervermogen)",
          language: "Taal",
        }[s.name] ?? s.name),
        computeHelper: (s) => ({
          thermostat: "Leeg = alleen de thermostaat van de kachel zelf.",
          room_temperature: "Leeg = de temperatuur van de thermostaat of de kachel.",
          plug: "Leeg = geen aan/uit-knop.",
          heating_threshold: "Boven dit vermogen tonen LED en warmtegolven dat de kachel verwarmt.",
        }[s.name]),
      };
    }

    setConfig(config) {
      this._config = { ...DEFAULTS, ...(config || {}) };
      this._config.level_labels = { ...DEFAULTS.level_labels, ...(config?.level_labels || {}) };
      this._lang = String(this._config.language).startsWith("en") ? "en" : "nl";
      this._built = false;
      if (this._hass) { this._build(); this._update(); }
    }

    set hass(hass) {
      this._hass = hass;
      if (!this._built) this._build();
      this._update();
    }

    connectedCallback() { if (!this._tick) this._tick = setInterval(() => this._updateAgo(), 10000); }
    disconnectedCallback() { clearInterval(this._tick); this._tick = null; clearTimeout(this._confirmT); }
    getCardSize() { return 5; }
    getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }
    t(k) { return T[this._lang][k] ?? k; }
    st(id) { return isEnt(id) ? this._hass.states[id] : undefined; }
    call(domain, service, data) { return this._hass.callService(domain, service, data); }

    /* ---------------- entities ---------------- */
    _resolve() {
      const c = this._config, h = this._hass, ents = h.entities || {};
      const r = {
        heater: c.heater, thermostat: c.thermostat, room: c.room_temperature, plug: c.plug,
        power: c.power, energy: c.energy, voltage: c.voltage, current: c.current,
        mode: c.mode, level: c.level, fan: c.fan || c.turbo,
      };
      const plugDev = isEnt(c.plug) ? ents[c.plug]?.device_id : null;
      if (plugDev) {
        const onDev = Object.values(ents).filter((e) => e.device_id === plugDev && e.entity_id.startsWith("sensor.") && !e.hidden);
        // pick the sensor of a device class, preferring names in order and skipping the plug's own use
        const byClass = (dc, prefs = [], avoid = null) => {
          const list = onDev.filter((e) => h.states[e.entity_id]?.attributes.device_class === dc && !(avoid && avoid.test(e.entity_id)));
          for (const p of prefs) { const hit = list.find((e) => p.test(e.entity_id)); if (hit) return hit; }
          return list[0];
        };
        if (!isEnt(r.power)) r.power = byClass("power", [/huidig|current_power|current_consumption/, /vermogen/, /power$/], /device_power/)?.entity_id;
        if (!isEnt(r.energy)) r.energy = byClass("energy", [/today|vandaag|daily|dag/], /device_energy/)?.entity_id;
        if (!isEnt(r.voltage)) r.voltage = byClass("voltage")?.entity_id;
        if (!isEnt(r.current)) r.current = byClass("current")?.entity_id;
      }
      return r;
    }

    /* ---------------- build ---------------- */
    _build() {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      const root = this.shadowRoot;
      root.innerHTML = "";
      const style = document.createElement("style");
      style.textContent = STYLE;
      root.appendChild(style);
      const card = document.createElement("ha-card");
      card.innerHTML = `
        <div class="head">
          <div class="title"><ha-icon icon="mdi:radiator"></ha-icon>
            <div style="min-width:0"><div class="name" id="name"></div><div class="sub" id="sub"></div></div></div>
          <button class="pwr" id="pwr"><ha-icon icon="mdi:power"></ha-icon></button>
        </div>
        <svg class="panel" id="panel" viewBox="0 0 480 150" role="img">
          <g><path class="wave" d="M130 30 q6 -6 0 -12 q-6 -6 0 -12"/><path class="wave d1" d="M210 30 q6 -6 0 -12 q-6 -6 0 -12"/>
            <path class="wave d2" d="M290 30 q6 -6 0 -12 q-6 -6 0 -12"/><path class="wave" d="M350 30 q6 -6 0 -12 q-6 -6 0 -12"/></g>
          <rect class="body" x="40" y="32" width="400" height="100" rx="10"/>
          <line class="louvre" x1="60" y1="44" x2="420" y2="44"/><line class="louvre" x1="60" y1="52" x2="420" y2="52"/>
          <rect class="lcd" x="150" y="66" width="180" height="52" rx="6"/>
          <text class="lcdt" id="lcd" x="240" y="99" text-anchor="middle" font-size="26"></text>
          <text class="lcdt" id="lcd2" x="240" y="112" text-anchor="middle" font-size="10"></text>
          <circle id="led" cx="360" cy="92" r="5"/>
          <text class="ledt" id="ledt" x="372" y="96"></text>
          <rect class="foot" x="70" y="132" width="14" height="14" rx="3"/><rect class="foot" x="396" y="132" width="14" height="14" rx="3"/>
        </svg>
        <div class="tiles" id="tiles"></div>
        <div class="elec" id="elec"></div>
        <div id="controls"></div>`;
      card.classList.toggle("light", this._config.theme === "light");
      card.classList.toggle("dark", this._config.theme === "dark");
      root.appendChild(card);
      this.$ = (id) => root.getElementById(id);
      this.$("pwr").addEventListener("click", () => this._togglePlug());
      this._built = true;
    }

    /* ---------------- helpers ---------------- */
    _fmt(id, digits) {
      const s = this.st(id);
      if (!s || BAD.has(s.state)) return null;
      const n = num(s.state);
      const unit = s.attributes.unit_of_measurement || "";
      if (n === null) return s.state;
      const d = digits ?? (Math.abs(n) >= 100 ? 0 : 1);
      return `${n.toLocaleString(this._lang === "nl" ? "nl-NL" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d })} ${unit}`.trim();
    }
    _temp(v) {
      if (v == null) return "—";
      return `${Number(v).toLocaleString(this._lang === "nl" ? "nl-NL" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C`;
    }
    _ago(s) {
      if (!s) return "";
      const sec = Math.max(0, Math.round((Date.now() - new Date(s.last_updated).getTime()) / 1000));
      if (sec < 5) return this.t("now");
      if (sec < 60) return `${sec} s ${this.t("ago")}`;
      if (sec < 3600) return `${Math.round(sec / 60)} min ${this.t("ago")}`;
      return `${Math.round(sec / 3600)} u ${this.t("ago")}`;
    }
    _modeLabel(o) { return T[this._lang].modes[String(o).toLowerCase()] ?? String(o); }
    _levelLabel(o) { return this._config.level_labels[String(o)] ?? String(o); }
    _isOffLevel(o) { return /^(uit|off|4|0|standby|stand-by)$/i.test(String(o).trim()); }

    _control(r) {
      const th = this.st(r.thermostat), he = this.st(r.heater);
      if (th && !BAD.has(th.state) && th.state !== "off") return "thermostat";
      if (he && !BAD.has(he.state) && he.state !== "off") return "heater";
      return "off";
    }

    /* ---------------- update ---------------- */
    _update() {
      if (!this._built || !this._hass) return;
      const c = this._config, r = this._resolve();
      this._r = r;
      const he = this.st(r.heater), th = this.st(r.thermostat), plug = this.st(r.plug);
      this.$("name").textContent = c.name || he?.attributes.friendly_name || "Convector";

      if (!isEnt(r.heater)) {
        this.$("controls").innerHTML = `<div class="warn"></div>`;
        this.$("controls").firstChild.textContent = this.t("no_heater");
      }

      // plug button
      const pwr = this.$("pwr");
      const plugNa = isEnt(r.plug) && (!plug || BAD.has(plug.state));
      const plugOn = plug?.state === "on";
      pwr.style.display = isEnt(r.plug) ? "flex" : "none";
      pwr.className = `pwr ${plugNa ? "na" : plugOn ? "on" : "off"}${this._confirm ? " confirm" : ""}`;
      pwr.disabled = plugNa;
      pwr.title = plugNa ? this.t("plug_na_title") : plugOn ? this.t("plug_on_title") : this.t("plug_off_title");
      pwr.setAttribute("aria-label", pwr.title);

      const noPower = isEnt(r.plug) && !plugNa && !plugOn;
      const heNa = !he || BAD.has(he.state);
      const ctl = this._control(r);

      // heating?
      const w = num(this.st(r.power)?.state);
      const action = th?.attributes.hvac_action || he?.attributes.hvac_action;
      let heating;
      if (noPower || heNa || he.state === "off") heating = false;
      else if (w !== null) heating = w >= c.heating_threshold;
      else heating = action ? action === "heating" : he.state === "heat";

      // subtitle
      this._subState = { noPower, plugNa, heNa };
      this._updateAgo();

      // panel
      const panel = this.$("panel");
      panel.classList.toggle("heat", !!heating && c.show_waves);
      const target = ctl === "thermostat" ? th?.attributes.temperature : he?.attributes.temperature;
      const mode = this.st(r.mode), level = this.st(r.level), fan = this.st(r.fan);
      const lcdOn = !noPower && !heNa && he.state !== "off";
      this.$("lcd").textContent = noPower || heNa ? "" : lcdOn ? (target != null ? `${Number(target).toFixed(1)}°` : "--.-°") : "--.-°";
      const sub = [];
      if (mode && !BAD.has(mode.state)) sub.push(this._modeLabel(mode.state).toUpperCase());
      if (level && !BAD.has(level.state)) sub.push(this._levelLabel(level.state).replace(" ", ""));
      if (fan?.state === "on") sub.push("VENT");
      this.$("lcd2").textContent = noPower || heNa ? "" : lcdOn ? sub.join(" · ") : this.t("off").toUpperCase();
      this.$("led").setAttribute("fill", heating ? "#E24B4A" : lcdOn ? "#EF9F27" : "#888780");
      this.$("ledt").textContent = noPower ? this.t("no_power") : heNa ? "" : heating ? this.t("heating") : lcdOn ? this.t("idle") : this.t("off");
      panel.setAttribute("aria-label", `${this.$("name").textContent}: ${this.$("ledt").textContent}`);

      // tiles
      const roomS = this.st(r.room);
      const roomT = roomS && !BAD.has(roomS.state) ? num(roomS.state) : (th?.attributes.current_temperature ?? he?.attributes.current_temperature);
      const tiles = [];
      tiles.push([isEnt(r.room) || th ? this.t("room") : this.t("heater_temp"), this._temp(roomT), "room"]);
      if (isEnt(r.power)) tiles.push([this.t("power"), this._fmt(r.power, 0) ?? "—", "power"]);
      if (isEnt(r.energy)) tiles.push([this.t("today"), this._fmt(r.energy, 2) ?? "—", "energy"]);
      tiles.push([this.t("target"), target, "target"]);
      this._renderTiles(tiles, ctl, heNa);

      // electrical line
      const parts = [];
      if (c.show_electrical) {
        const v = this._fmt(r.voltage, 1), a = this._fmt(r.current, 2);
        if (v) parts.push(v); if (a) parts.push(a);
      }
      if ((isEnt(r.room) || th) && he?.attributes.current_temperature != null && !heNa) parts.push(`${this.t("heater_temp")} ${this._temp(he.attributes.current_temperature)}`);
      this.$("elec").textContent = parts.join(" · ");

      if (isEnt(r.heater)) this._renderControls(r, ctl, heNa || noPower);
    }

    _updateAgo() {
      if (!this._r || !this.$) return;
      const { noPower, plugNa, heNa } = this._subState || {};
      const he = this.st(this._r.heater);
      let txt;
      if (noPower) txt = this.t("plug_off");
      else if (heNa) txt = plugNa ? this.t("plug_na") : this.t("unreachable");
      else txt = `${this.t("connected")} · ${this._ago(he)}${plugNa ? ` · ${this.t("plug_na").toLowerCase()}` : ""}`;
      if (this._confirm) txt = this.t("confirm");
      this.$("sub").textContent = txt;
    }

    _renderTiles(tiles, ctl, disabled) {
      const box = this.$("tiles");
      const key = tiles.map((t) => t[2]).join(",");
      if (box.dataset.key !== key) {
        box.dataset.key = key;
        box.innerHTML = "";
        for (const [, , id] of tiles) {
          const d = document.createElement("div");
          d.className = "tile";
          d.innerHTML = id === "target"
            ? `<div class="l"></div><div class="setp"><button data-d="-1"><ha-icon icon="mdi:minus"></ha-icon></button><span class="v"></span><button data-d="1"><ha-icon icon="mdi:plus"></ha-icon></button></div>`
            : `<div class="l"></div><div class="v"></div>`;
          d.dataset.id = id;
          box.appendChild(d);
          if (id === "target") d.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => this._step(Number(b.dataset.d))));
        }
      }
      tiles.forEach(([label, value, id], i) => {
        const d = box.children[i];
        d.querySelector(".l").textContent = label;
        d.querySelector(".v").textContent = id === "target" ? (value != null ? Number(value).toLocaleString(this._lang === "nl" ? "nl-NL" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "—") : value;
        if (id === "target") {
          const off = disabled || ctl === "off";
          d.querySelectorAll("button").forEach((b, j) => { b.disabled = off; b.title = this.t(j ? "higher" : "lower"); b.setAttribute("aria-label", b.title); });
        }
      });
    }

    _renderControls(r, ctl, disabled) {
      const box = this.$("controls");
      const groups = [];
      const hasTh = !!this.st(r.thermostat);
      groups.push({
        id: "ctl", label: this.t("control"),
        opts: hasTh
          ? [["thermostat", this.t("ctl_thermostat")], ["heater", this.t("ctl_heater")], ["off", this.t("ctl_off")]]
          : [["heater", this.t("ctl_on")], ["off", this.t("ctl_off")]],
        value: ctl, disabled,
      });
      const mode = this.st(r.mode), level = this.st(r.level), fan = this.st(r.fan);
      if (mode?.attributes.options) groups.push({ id: "mode", label: this.t("mode"), opts: mode.attributes.options.map((o) => [o, this._modeLabel(o)]), value: mode.state, disabled: disabled || BAD.has(mode.state) });
      if (level?.attributes.options) groups.push({ id: "level", label: this.t("level"), opts: level.attributes.options.map((o) => [o, this._levelLabel(o)]), value: level.state, disabled: disabled || BAD.has(level.state) });
      if (fan) groups.push({ id: "fan", label: this.t("fan"), opts: [["on", this.t("fan_on"), "mdi:fan"], ["off", this.t("fan_off"), "mdi:fan-off"]], value: fan.state === "on" ? "on" : fan.state === "off" ? "off" : "", disabled: disabled || BAD.has(fan.state) });

      const key = JSON.stringify(groups.map((g) => [g.id, g.label, (g.opts || []).map((o) => o[0]), (g.row || []).map((x) => [x.id, x.opts.map((o) => o[0])])]));
      if (box.dataset.key !== key) {
        box.dataset.key = key;
        box.innerHTML = "";
        for (const g of groups) {
          const lbl = document.createElement("div");
          lbl.className = "lbl"; lbl.textContent = g.label;
          box.appendChild(lbl);
          const segs = g.row || [g];
          const wrap = document.createElement("div");
          wrap.className = g.row ? "row" : "";
          for (const s of segs) {
            const seg = document.createElement("div");
            seg.className = "seg"; seg.dataset.id = s.id;
            for (const [val, text, icon] of s.opts) {
              const b = document.createElement("button");
              b.dataset.v = val;
              if (icon) { const i = document.createElement("ha-icon"); i.setAttribute("icon", icon); b.appendChild(i); }
              b.appendChild(document.createTextNode(text));
              b.addEventListener("click", () => this._choose(s.id, val));
              seg.appendChild(b);
            }
            wrap.appendChild(seg);
          }
          box.appendChild(wrap);
        }
      }
      const all = groups.flatMap((g) => g.row || [g]);
      for (const s of all) {
        const seg = box.querySelector(`.seg[data-id="${s.id}"]`);
        if (!seg) continue;
        seg.querySelectorAll("button").forEach((b) => { b.classList.toggle("on", b.dataset.v === s.value); b.disabled = s.disabled; });
      }
    }

    /* ---------------- actions ---------------- */
    _togglePlug() {
      const r = this._r, plug = this.st(r?.plug);
      if (!plug || BAD.has(plug.state)) return;
      const domain = r.plug.split(".")[0];
      if (plug.state === "on" && this._config.confirm_off && !this._confirm) {
        this._confirm = true;
        this._update();
        clearTimeout(this._confirmT);
        this._confirmT = setTimeout(() => { this._confirm = false; this._update(); }, 4000);
        return;
      }
      this._confirm = false;
      clearTimeout(this._confirmT);
      this.call(domain, plug.state === "on" ? "turn_off" : "turn_on", { entity_id: r.plug });
    }

    _choose(group, val) {
      const r = this._r;
      if (group === "ctl") {
        const hasTh = !!this.st(r.thermostat);
        if (val === "thermostat") {
          this.call("climate", "set_hvac_mode", { entity_id: r.thermostat, hvac_mode: "heat" });
        } else if (val === "heater") {
          if (hasTh) this.call("climate", "set_hvac_mode", { entity_id: r.thermostat, hvac_mode: "off" });
          this.call("climate", "set_hvac_mode", { entity_id: r.heater, hvac_mode: "heat" });
        } else {
          if (hasTh) this.call("climate", "set_hvac_mode", { entity_id: r.thermostat, hvac_mode: "off" });
          this.call("climate", "set_hvac_mode", { entity_id: r.heater, hvac_mode: "off" });
        }
      } else if (group === "mode" || group === "level") {
        const id = r[group];
        this.call(id.split(".")[0], "select_option", { entity_id: id, option: val });
        // a heating level switches the fan on as well
        const fan = this.st(r.fan);
        if (group === "level" && this._config.fan_with_level && fan && fan.state !== "on" && !BAD.has(fan.state) && !this._isOffLevel(val)) {
          this.call(r.fan.split(".")[0], "turn_on", { entity_id: r.fan });
        }
      } else if (group === "fan") {
        this.call(r.fan.split(".")[0], val === "on" ? "turn_on" : "turn_off", { entity_id: r.fan });
      }
    }

    _step(dir) {
      const r = this._r, ctl = this._control(r);
      if (ctl === "off") return;
      const id = ctl === "thermostat" ? r.thermostat : r.heater;
      const s = this.st(id);
      if (!s) return;
      const a = s.attributes, step = a.target_temp_step || (ctl === "thermostat" ? 0.5 : 1);
      const cur = num(a.temperature) ?? a.min_temp ?? 7;
      const next = Math.min(a.max_temp ?? 35, Math.max(a.min_temp ?? 7, Math.round((cur + dir * step) / step) * step));
      this.call("climate", "set_temperature", { entity_id: id, temperature: next });
    }
  }

  if (!customElements.get(TAG)) {
    customElements.define(TAG, NedisConvectorCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: TAG, name: "Nedis Convector Card", preview: true,
      description: "Nedis SmartLife convection heater (LocalTuya) with plug power button, thermostat control, mode, power level and fan." });
    console.info(`%c NEDIS-CONVECTOR-CARD %c v${VERSION} `, "color:#fff;background:#E24B4A;font-weight:700", "color:#E24B4A;background:#fff");
  }
})();
