# Security Policy

## Supported Versions

Velozaar is a static, client-side web application. Security updates and hardening fixes are maintained on the latest release build:

| Version | Supported |
| :--- | :---: |
| Latest (`v13` / current `main`) | Yes |
| Earlier builds (`v1`–`v12`) | No |

---

## Reporting a Vulnerability

If you discover a security vulnerability (such as DOM-based XSS, unsafe storage/code parsing, clickjacking, or supply-chain/CDN exposure) in Velozaar, please report it responsibly rather than opening a public issue:

1. **Contact:** Report privately through the repository's GitHub **Security Advisories** (*Security → Advisories → Report a vulnerability*) or contact the project maintainer (**Sourish Paul / `@sca4s`**) directly.
2. **Include in your report:**
   - A clear description of the vulnerability and its potential impact.
   - Exact reproduction steps, browser/OS version, and any proof-of-concept payload or URL.
   - Suggested remediation if you have one.
3. **Response timeline:**
   - **Acknowledgment:** Within 48 hours.
   - **Triage & assessment:** Within 5 business days.
   - **Fix & disclosure:** Coordinated patch release as soon as a verified fix is tested.

---

## Security & Privacy Architecture

### 1. Zero-Backend, Local-Only Execution
- Velozaar runs **100% client-side** in the user's browser using static HTML, CSS, and ES Modules.
- There is **no backend server, no user accounts, no authentication tokens, no cookies, no analytics SDKs, and no telemetry**.
- Gameplay data never leaves the player's device unless the player explicitly clicks **Share** (which invokes the browser's `navigator.share` API or copies a plain-text score string to the clipboard) or **Snapshot** (which downloads a local PNG blob).

### 2. Local Storage Inventory & Data Integrity
All persistence uses browser `localStorage` wrapped in defensive `try/catch` helpers (`store` in `js/config.js`) so private browsing modes or strict storage policies degrade gracefully without crashing:

| Key | Purpose |
| :--- | :--- |
| `velozaar_prefs` | User preferences (graphics tier, theme, glass skin, rider colour code, audio volume, garage build, fleet slots, Odyssey playlist) |
| `velozaar_gfx_quality` | Legacy graphics quality preference (`hd` / `ld`) |
| `velozaar_saved_session` | Mid-run pause checkpoint for resuming a single run |
| `velozaar_career` | Aggregate local career statistics (runs, distance, combos, diamonds) |
| `velozaar_high_score`, `velozaar_best_time`, `velozaar_last_saved_score`, `velozaar_last_saved_time` | Personal record metrics |
| `velozaar_daily`, `velozaar_titles`, `velozaar_ghost` | Daily bounty progress, unlocked rider titles, and opt-in ghost replay coordinates |
| `velozaar_total_credits`, `velozaar_universal_diamond_vault`, `sou_universal_diamonds` | Local Diamond Vault balance (client-side non-monetary game currency) |

> **Note on Client-Side Integrity:** Because Velozaar is a single-player local arcade game with no server-side leaderboard or real-money economy, `localStorage` values are intentionally client-managed. If you extend Velozaar with online leaderboards or multiplayer rooms, never trust client-submitted scores, diamond balances, or ghost payloads without server-side validation.

### 3. Input Validation & XSS Prevention
- **No `eval()` or dynamic code execution:** The codebase contains no `eval()`, `new Function()`, or dynamic script injection.
- **Strict user-input constraints:**
  - Callsign plate input (`#plate-input`) is strictly sanitized to `^[A-Z0-9]{0,6}$` and rendered onto an offscreen 2D `<canvas>` texture rather than injected into HTML.
  - Share codes (`#code-input`) are parsed purely as alphanumeric seeds (`parseCode()` in `js/progress.js`) and never interpolated into DOM markup.
- **DOM escaping:** Dynamic strings inserted via `innerHTML` in `js/ui.js` (toasts, bounties, titles, badges, vehicle/biome lists) pass through `esc()` (`&`, `<`, `>`, `"` entity encoding), and live HUD bindings use `textContent` exclusively.
- **Hardening note for contributors:** Prefer `textContent` / `document.createElement` for any new UI elements, and always wrap any dynamic strings with `esc()` if template literals are used.

### 4. Browser Permissions & Hardware APIs
Velozaar only activates optional hardware APIs following an explicit user gesture:
- **Web Audio (`AudioContext`):** Initialized strictly after user interaction.
- **Device Orientation (Gyroscope):** Disabled by default; only activated when the user explicitly toggles **Gyro tilt steering** in the Pause menu, and uses `DeviceOrientationEvent.requestPermission()` on iOS.
- **Fullscreen & Vibration:** Triggered only via explicit user interaction (`fullscreen` button / touch feedback).
- **Gamepad API:** Read-only polling of standard browser `navigator.getGamepads()`.
- **No camera, microphone, geolocation, or filesystem access** is requested or used.

### 5. Third-Party CDN Dependencies
`index.html` loads three third-party static libraries over HTTPS:

| Dependency | Origin | Purpose |
| :--- | :--- | :--- |
| **Three.js r128** | `https://cdnjs.cloudflare.com` (fallback: `https://cdn.jsdelivr.net`) | 3D WebGL rendering engine |
| **Font Awesome 6.5.1 CSS** | `https://cdnjs.cloudflare.com` | UI vector icons |
| **Google Fonts** (`Unbounded`, `Instrument Serif`, `Barlow`, `JetBrains Mono`) | `https://fonts.googleapis.com`, `https://fonts.gstatic.com` | Display & monospace typography |

**Production Hardening Recommendations:**
1. **Self-host or pin Subresource Integrity (SRI):** For production deployments, add `integrity="sha384-..."` and `crossorigin="anonymous"` attributes to all external `<script>` and `<link>` tags, or bundle Three.js and Font Awesome locally to eliminate third-party CDN reliance entirely.
2. **Avoid `document.write` fallback in strict CSP setups:** If deploying under a strict Content Security Policy without `'unsafe-inline'`, replace the inline preferences boot script and `document.write` Three.js fallback in `index.html` with local ES module or self-hosted static `<script>` files.

---

## Recommended HTTP Security Headers (Static Hosting)

When deploying Velozaar on Vercel (`vercel.json`), Netlify (`_headers`), Cloudflare Pages, or Nginx, configure the following response headers:

```http
X-Content-Type-Options: nosniff
X-Frame-Options: SAMEORIGIN
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; object-src 'none'
```

*(If you self-host Three.js, Font Awesome, and fonts, tighten `script-src`, `style-src`, and `font-src` to `'self'` and remove `'unsafe-inline'` after moving the tiny theme-restore inline snippet in `index.html` to a small external script.)*
