# Pound Bound — Height → Max Weight

**A fair, continuous Classic Physique cap for every height.**  
Official anchor points in, **smooth, shape-preserving** curve out. No steps. No loopholes.

- 🌐 **Web app (client-only):** runs entirely in your browser; no tracking.
- ♿ **Accessible:** keyboard & screen-reader friendly; high contrast; reduced-motion aware.
- 🔒 **Secure:** strict CSP; self-hosted assets; zero third-party requests when deployed as static files.
- 🔁 **Units:** Metric (cm/kg) and Imperial (ft/in, lb) with an accessible **units toggle**.
- 🖼️ **Output:** highlighted result — **“At _H_, the athlete can weigh _W_”** — plus a chart, PNG export, and copy/share link.

---

## Table of Contents

- [Why this exists](#why-this-exists)
- [How it works (math)](#how-it-works-math)
- [Official anchors](#official-anchors)
- [Proposal for federations (governance blueprint)](#proposal-for-federations-governance-blueprint)
  - [1) Athlete “height of record”](#1-athlete-height-of-record)
  - [2) Measurement protocol (suggested)](#2-measurement-protocol-suggested)
  - [3) Validity & remeasurement](#3-validity--remeasurement)
  - [4) Enforcement & rounding](#4-enforcement--rounding)
  - [5) Transparency & versioning](#5-transparency--versioning)
- [How athletes use it](#how-athletes-use-it)
- [Run locally / Host for free](#run-locally--host-for-free)
- [Project layout](#project-layout)
- [Security & accessibility notes](#security--accessibility-notes)
- [Limitations & open questions](#limitations--open-questions)
- [License & credit](#license--credit)
- [Contact](#contact)

---

## Why this exists

Classic Physique **height bands** create step thresholds. Two athletes ≈2.5 cm (~1 in) apart can face the **same** cap; being just below a cutoff confers advantage. That’s avoidable.

**Pound Bound** replaces steps with a **continuous, anchor-true** curve:
- Matches the official anchors **exactly**
- Assigns a **unique cap** to **every** height between anchors
- Removes “border gaming” while honoring existing intent

---

## How it works (math)

For a height \(h\) (cm), the cap \(W(h)\) is computed via a **monotone, shape-preserving cubic Hermite** interpolant (Fritsch–Carlson / “PCHIP-style”) through the official anchors \((x_i\ \text{cm},\ y_i\ \text{kg})\).

**Properties**
- **Anchor-passing:** \(f(x_i)=y_i\) for all anchors  
- **Monotone:** no dips/overshoot between increasing anchors  
- **Local:** changes are confined to their intervals

Outputs are shown in **kg** or **lb**; heights in **cm** or **ft′in″**. The plot shows both the continuous curve and the original anchors.

---

## Official anchors (SI & Imperial) — reordered

**Heights** and **max weights** in both **SI (cm, kg)** and **Imperial (ft/in, lb)**.  
(Conversions use 2.54 cm/in and 2.20462262185 lb/kg; pounds rounded to **1 decimal**.)

| Height (cm) | Max (kg) | Height (ft/in) | Max (lb) |
|---:|---:|:---:|---:|
| 162.6 | 80.3 | 5'4"  | 177.0 |
| 165.1 | 82.6 | 5'5"  | 182.1 |
| 167.6 | 84.8 | 5'6"  | 187.0 |
| 170.2 | 87.1 | 5'7"  | 192.0 |
| 172.7 | 89.4 | 5'8"  | 197.1 |
| 175.3 | 92.5 | 5'9"  | 203.9 |
| 177.8 | 96.2 | 5'10" | 212.1 |
| 180.3 | 99.3 | 5'11" | 218.9 |
| 182.9 | 103.0 | 6'0"  | 227.1 |
| 185.4 | 106.1 | 6'1"  | 233.9 |
| 188.0 | 109.8 | 6'2"  | 242.1 |
| 190.5 | 112.9 | 6'3"  | 248.9 |
| 193.0 | 116.1 | 6'4"  | 256.0 |
| 195.6 | 119.3 | 6'5"  | 263.0 |
| 198.1 | 122.5 | 6'6"  | 270.1 |
| 200.7 | 125.6 | 6'7"  | 276.9 |



> The curve **only** removes steps; it does **not** invent new target values.

---

## Proposal for federations (governance blueprint)

This is a **non-binding** template. Final policy (frequency, validity, appeals, rounding, tolerance) remains with NPC/IFBB.

### 1) Athlete “height of record”

- **One official measurement per season** (calendar or competitive year).
- Store the **height of record** \(H\) with precision **0.1 cm** (or **1/8 in**) and a timestamp.
- Athlete’s **max classic weight** is **\(W(H)\)** from Pound Bound’s curve (public, versioned).

### 2) Measurement protocol (suggested)

- **Device:** wall-mounted or portable **stadiometer** (medical spec); **monthly calibration**.  
- **Preparation:** barefoot; light clothing; hair uncompressed; heels together; **Frankfurt plane** horizontal; natural posture; normal inhalation.  
- **Time of day:** standard window (e.g., **12:00–18:00**) to reduce diurnal variance.  
- **Replicates:** take **2** readings.  
  - If \(|\Delta| \le 0.3\,\text{cm}\) (⅛ in) → **average** and round to **0.1 cm**.  
  - Else take a **3rd** reading → record the **median**.  
- **Record:** raw readings, final height, operator, device ID, location, and **UTC** time.

> Internally store heights in **cm**; display **ft/in** as needed (2.54 cm per inch, exact).

### 3) Validity & remeasurement

- **Validity:** height of record applies for the **entire season**.  
- **Athlete remeasure:** up to **1 discretionary remeasure** per season (via promoter; optional fee).  
- **Medical remeasure:** allowed with documentation (e.g., post-surgery).  
- **Out-of-range cases:** heights outside anchor domain follow existing federation rules (e.g., clamp to min/max anchor).

### 4) Enforcement & rounding

- Algorithm outputs decimals. Choose and publish **one policy**:
  - **Rounding:** e.g., **floor** to **0.10 kg** or **0.25 lb**, or enforce **exact** to **0.00**.  
  - **Tolerance:** optional, aligned with scale spec (e.g., ±0.05 kg).
- **Display vs enforcement:** the app shows two decimals; enforcement follows the federation’s rounding rule.

### 5) Transparency & versioning

Publish a tiny **anchors JSON** with a version tag:

```json
{
  "version": "v1",
  "units": { "height": "cm", "weight": "kg" },
  "anchors": [
    [162.6,80.3],[165.1,82.6],[167.6,84.8],[170.2,87.1],
    [172.7,89.4],[175.3,92.5],[177.8,96.2],[180.3,99.3],
    [182.9,103.0],[185.4,106.1],[188.0,109.8],[190.5,112.9],
    [193.0,116.1],[195.6,119.3],[198.1,122.5],[200.7,125.6]
  ]
}
```

If anchors change, **bump the version**; the curve updates automatically.

---

## How athletes use it

1. Get measured at an official station → receive your **height of record \(H\)**.  
2. Open **Pound Bound** → select **cm/kg** or **ft/in + lb**.  
3. Enter **\(H\)** → see: **“At _H_, the athlete can weigh _W(H)_”** and a chart.  
4. **Export PNG** or **Copy** the result for your coach/promoter.

> No account. No data leaves your device.

---

## Run locally / Host for free

### Files

```
index.html
styles.css
app.js
chart.umd.min.js
favicon-poundbound.svg
```

### Local test

```bash
python -m http.server 8000
# open http://localhost:8000
```

### Get Chart.js locally (keeps CSP to 'self')

**Windows (PowerShell):**
```powershell
Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js" -OutFile "chart.umd.min.js"
```

**macOS/Linux:**
```bash
curl -L -o chart.umd.min.js "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"
```

### Free hosting

- **GitHub Pages** (simple)  
- **Cloudflare Pages** / **Netlify** (optional edge headers via `_headers`)

---

## Project layout

```
pound-bound/
├─ index.html
├─ styles.css
├─ app.js
├─ chart.umd.min.js
└─ favicon-poundbound.svg
```

---

## Security & accessibility notes

- **Security**
  - Content-Security-Policy (meta):
    ```
    default-src 'self';
    script-src 'self';
    style-src 'self';
    img-src 'self' data:;
    base-uri 'none';
    form-action 'none';
    frame-ancestors 'none'
    ```
  - No analytics, cookies, or third-party calls when self-hosted.

- **Accessibility**
  - Labeled inputs, clear focus styles, keyboard navigation.
  - `role="status"` with `aria-live="polite"` for result updates.
  - Respects `prefers-reduced-motion`.
  - High-contrast palette (dark/light).

---

## Limitations & open questions

- **Interpolative, not biological.** The curve reflects federation anchors without steps; it does not model physiology.  
- **Anchor quality matters.** If anchors were ever non-monotone, guardrails or revisions are needed.  
- **Rounding/tolerance** remain policy decisions; publish once to avoid venue-by-venue drift.

---

## License & credit

- **Code:** Apache-2.0  
- **Docs & imagery:** CC BY 4.0  
- **Third-party:** Chart.js (MIT)

_Pound Bound is independent and not affiliated with IFBB/NPC. It’s a transparent, practical mechanism to modernize Classic Physique limits while honoring official anchors._

---

## Contact

Created by **Johnnie Data**.  
PRs and discussions welcome. For federation pilots or a one-page policy brief, open a discussion or reach out.
