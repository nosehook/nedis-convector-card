# Nedis Convector Card

A Lovelace card for Home Assistant for a **Nedis SmartLife convection heater** (HTCO50WTW and similar Tuya convectors) that is controlled locally through [LocalTuya](https://github.com/xZetsubou/hass-localtuya). It draws the front of the heater, with its LCD, status LED and rising heat waves, and brings together the heater, an external thermostat and the smart plug it is connected to.

![Preview](preview.png)

## Features

- **Front panel** of the heater: louvres, LCD with set point, mode, power level and fan, a status LED and animated heat waves while it heats.
- **Power button** for the smart plug the heater is plugged into, so you can really cut the power:
  - green icon = plug on, red icon = plug off
  - grey and not clickable when the plug is unreachable
  - hidden when no plug is configured
  - optional confirmation: tap twice to switch off
- **Measured power and energy** from the plug. Power, energy today, voltage and current are found automatically on the plug's device; you can also pick them yourself.
- **Control**: an external thermostat (for example a [Generic thermostat](https://www.home-assistant.io/integrations/generic_thermostat/) with a room sensor), the heater's own thermostat, or off. The +/- buttons change the set point of whichever is in control.
- **Mode, power level and fan** through optional select and switch entities. Choosing a heating power level (750, 1250 or 2000 W) switches the fan on as well.
- **Room temperature** from any temperature sensor, with the heater's own sensor shown as a secondary value.
- **Visual editor**: pick the source entity for every element from the dashboard UI.
- Light and dark mode: follow the Home Assistant theme, or force light or dark per card.
- Dutch and English labels.

## Requirements

- The heater in [LocalTuya](https://github.com/xZetsubou/hass-localtuya) as a `climate` entity.
- Optional: a smart plug with power monitoring (for example a TP-Link Tapo plug).
- Optional: a thermostat entity, e.g. a Generic thermostat with a room temperature sensor.
- Optional: LocalTuya entities for mode, power level and fan (see below).

### Data points of the HTCO50WTW

| DP | Function | Values | LocalTuya entity |
|---|---|---|---|
| 1 | Power | `true` / `false` | `climate` (HVAC mode DP) |
| 2 | Set point | °C | `climate` (target temperature DP) |
| 3 | Current temperature | °C | `climate` (current temperature DP) |
| 4 | Mode | `standby`, `smart`, `auto` | `select` → `mode` |
| 5 | Power level | `4` = off (element not heating), `1` = 750 W, `2` = 1250 W, `3` = 2000 W | `select` → `level` |
| 9 | Fan | `true` / `false` | `switch` → `fan` |

For the power level select, use *Valid entries* `4;1;2;3` and *User friendly options* `Off;750 W;1250 W;2000 W`. The card shows the options as they come from the entity.

If the heater does not answer the first status request, fill in *DPIDs to send in RESET command* (for example `1,2,3,4,5,9`) in the LocalTuya device settings.

## Installation

### HACS
Add `https://github.com/nosehook/nedis-convector-card` as a custom repository, category **Dashboard**, and install **Nedis Convector Card**.

### Manual
1. Copy `nedis-convector-card.js` to `/config/www/`.
2. Settings → Dashboards → ⋮ → Resources → add `/local/nedis-convector-card.js` as a **JavaScript module**.

## Configuration

Add the card from the card picker and use the visual editor, or in YAML:

```yaml
type: custom:nedis-convector-card
heater: climate.convector
thermostat: climate.attic_thermostat
room_temperature: sensor.attic_temperature
plug: switch.convector_plug
mode: select.convector_mode
level: select.convector_power_level
fan: switch.convector_fan
```

| Option | Default | Description |
|---|---|---|
| `heater` | first LocalTuya climate | The heater's `climate` entity |
| `name` | heater name | Card name |
| `thermostat` | – | External thermostat (`climate`) that switches the heater |
| `room_temperature` | – | Temperature sensor shown as room temperature |
| `plug` | – | `switch` of the smart plug; without it there is no power button |
| `power` | auto from plug | Power sensor |
| `energy` | auto from plug | Energy sensor (today) |
| `voltage`, `current` | auto from plug | Voltage and current sensors |
| `confirm_off` | `true` | Tap the power button twice to switch the plug off |
| `mode` | – | `select` for the mode (DP 4) |
| `level` | – | `select` for the power level (DP 5) |
| `level_labels` | `{1: 750 W, 2: 1250 W, 3: 2000 W}` | Labels for the power level options |
| `fan` | – | `switch` for the fan (DP 9); `turbo` is accepted as an alias |
| `fan_with_level` | `true` | Switch the fan on when a heating power level is chosen (not when *Off* is chosen) |
| `theme` | `auto` | `auto` (follow the Home Assistant theme), `light` or `dark` |
| `show_waves` | `true` | Animate heat waves while heating |
| `show_electrical` | `true` | Show voltage and current |
| `heating_threshold` | `50` | Plug power (W) above which the heater counts as heating |
| `language` | `nl` | `nl` or `en` |

### Control modes

| Button | Thermostat | Heater |
|---|---|---|
| Thermostat | heat | switched by the thermostat |
| Heater itself | off | heat (its own thermostat) |
| Off | off | off |

Without a thermostat the control row shows *On* and *Off* for the heater only.

### Notes

- The plug button cuts the power. Whether the heater comes back on in its previous state when power returns depends on the model; check yours.
- When the heater runs on its own thermostat, its sensor sits close to the element and reads higher than the room.

## License

MIT
