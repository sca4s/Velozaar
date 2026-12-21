# Security Policy

## Scope

Velozaar is a static, client-side web application. Security maintenance applies to the current release build.

---

## Reporting a Vulnerability

If you discover a security vulnerability (such as DOM-based XSS, unsafe storage parsing, or clickjacking) in Velozaar, please report it privately to the maintainer (**Sourish Paul / `@sca4s`**) before public disclosure:

1. Describe the vulnerability and its potential impact.
2. Include reproduction steps and a minimal proof-of-concept if applicable.
3. Suggest remediation if available.

Target response timeline: acknowledgment within 48 hours, triage within 5 business days, and a coordinated fix once verified.

---

## Security & Privacy Architecture

### 1. Zero-Backend, Local-Only Execution
* Velozaar runs 100% client-side using static HTML, CSS, and JavaScript.
* There is no backend server, no user accounts, no authentication tokens, no cookies, no analytics, and no telemetry.
* Gameplay data stays on the local device unless the player explicitly triggers **Share**, **Snapshot**, **Backup JSON**, or **Career CSV**.

### 2. Local Storage Usage
All persistence uses browser `localStorage` wrapped in defensive `try/catch` helpers (`store` in `js/config.js`) so private browsing or restricted storage degrades gracefully:

* `velozaar_prefs` — User preferences (graphics tier, theme, glass skin, rider colour code, FOV, blur, contrast, audio, garage build, Odyssey playlist).
* `velozaar_tech_prefs`, `velozaar_custom_prefs`, `velozaar_prog_prefs` — Extended radio, HUD, accessibility, customization, leaderboard, and trophy state.
* `velozaar_saved_session` — Mid-run pause checkpoint.
* `velozaar_career`, `velozaar_high_score`, `velozaar_best_time`, `velozaar_daily`, `velozaar_titles`, `velozaar_ghost` — Local career stats, records, bounties, and opt-in ghost replay data.
* `velozaar_total_credits`, `velozaar_universal_diamond_vault`, `sou_universal_diamonds` — Local non-monetary in-game Diamond Vault balance.

### 3. Input Validation & XSS Prevention
* No `eval()`, `new Function()`, or dynamic script evaluation is used.
* Callsign plate input (`#plate-input`) is strictly sanitized to `^[A-Z0-9]{0,6}$` and painted onto an offscreen 2D canvas.
* Share codes (`#code-input`) and wave codes (`#vz-wave-in`) are parsed strictly against fixed alphanumeric patterns.
* Dynamic strings inserted into markup pass through entity escaping (`esc()`), and live HUD bindings update `textContent` exclusively.

### 4. Browser Hardware APIs
Optional hardware APIs activate only after an explicit user gesture:
* **Web Audio:** Initialized after user interaction.
* **Device Orientation (Gyroscope):** Disabled by default; enabled only when toggled on by the user, requesting browser permission when required.
* **Fullscreen, Vibration & Gamepad:** Activated only on user interaction or standard read-only gamepad polling.
* No camera, microphone, geolocation, or filesystem access is requested.

### 5. Recommended Static Hosting Headers

```http
X-Content-Type-Options: nosniff
X-Frame-Options: SAMEORIGIN
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Strict-Transport-Security: max-age=31536000; includeSubDomains
```
