<div align="center">

# TrafficMind
### Interactive Reinforcement Learning Signal Lab — Running Live Python in Your Browser

[![Python](https://img.shields.io/badge/Python-3.x%20(Stdlib)-101014?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Pyodide](https://img.shields.io/badge/Pyodide-v0.26.4%20WASM-2D81FF?style=for-the-badge)](https://pyodide.org/)
[![Chart.js](https://img.shields.io/badge/Chart.js-v4.4.1-D64545?style=for-the-badge&logo=chartdotjs&logoColor=white)](https://www.chartjs.org/)
[![Zero Backend](https://img.shields.io/badge/Backend-Zero%20Server-1F8A4C?style=for-the-badge)](#architecture)
[![License: MIT](https://img.shields.io/badge/License-MIT-4A4A50?style=for-the-badge)](#license)

**[Live Demo](#deployment) • [Screenshots](#screenshots) • [Architecture](#architecture) • [Algorithm](#algorithm--math) • [Getting Started](#getting-started) • [Viva Q&A](#viva--faq)**

</div>

---

> [!NOTE]
> **Educational Scope:** TrafficMind implements a **rule-based longest-wait policy with a running estimate (not full Q-learning)**. It is intentionally designed as a transparent stepping stone so students can master states, actions, rewards, and incremental value estimation ($\alpha = 0.2$) before advancing to Q-tables or Deep RL.

---

## Table of Contents

- [Screenshots](#screenshots)
- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Algorithm & Math](#algorithm--math)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Usage & Controls](#usage--controls)
- [Python API Reference](#python-api-reference)
- [Deployment](#deployment)
- [Viva & FAQ](#viva--faq)
- [License](#license)

---

## Screenshots

<!--
  HOW TO ADD YOUR SNAPSHOTS:
  1. Create a folder named `assets/` in the root of your repository.
  2. Take screenshots of your website and save them as:
     - assets/screenshot-main.png
     - assets/screenshot-dark.png
     - assets/screenshot-charts.png
  3. Commit and push the `assets/` folder — GitHub will render them automatically!
-->

### Main Intersection View (Light Mode)
![TrafficMind Main Intersection View](./assets/screenshot-main.png)
*Placeholder: Replace `./assets/screenshot-main.png` with a full-width snapshot of the scenic intersection and stat cards.*

| Dark Mode & Right-Edge Scroll Ruler | Live Analytics & Step Log |
| :---: | :---: |
| ![TrafficMind Dark Mode](./assets/screenshot-dark.png) | ![TrafficMind Charts & Step Log](./assets/screenshot-charts.png) |
| *Placeholder: `./assets/screenshot-dark.png`* | *Placeholder: `./assets/screenshot-charts.png`* |

---

## Overview

**TrafficMind** is a zero-backend educational web application that lets students watch, interrupt, and analyze a traffic signal control policy step by step. Unlike traditional Python web projects that require Flask, Django, or cloud servers, TrafficMind executes `policy.py` **directly inside the browser tab** using **Pyodide (CPython compiled to WebAssembly)**.

Students can inject live traffic into any lane, adjust clearance and arrival parameters, compare the policy against a random baseline in real time, and inspect the exact Python source code running on the page.

---

## Key Features

- **Scenic Scalable SVG Intersection:** Textured asphalt roads, dashed center lanes, solid edge lines, zebra crosswalks, sidewalks, and 3 styles of gently swaying trees (respecting `prefers-reduced-motion`).
- **3-Lamp Traffic Light Fixtures:** Vertical poles with dark rounded housings, 300ms smooth lamp transitions, soft glowing halos, and *"Why this action?"* hover tooltips.
- **Animated Top-Down Car Queues:** Vehicles slide into lanes on arrival and drive smoothly off-screen when cleared. High queues cleanly display a `+N more` overflow badge.
- **Live Traffic Injection:** Click `+ Car (NS)` or `+ Car (EW)` at any entrance—even mid-run—to test how the policy reacts to sudden congestion.
- **Right-Edge Interactive Scroll Ruler:** Hover the right edge to expand a `0–100` precision scale with non-overlapping section labels, live viewport tracking, and click/drag page scrubbing.
- **Light & Dark Mode Toggle:** Instant ArtCraft-inspired theme switching across the UI and Chart.js graphs (in-memory only, zero `localStorage`/`sessionStorage`).
- **Real-Time Analytics & CSV Export:** Live Chart.js plots for *Total Wait per Step* and *Reward per Episode* (with a 10-episode moving average and Random Policy baseline), plus one-click CSV export of the full Step Log.
- **Built-In Python Inspector:** Collapsible panel displaying the live `policy.py` source code right on the page.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Algorithm Logic** | Python 3 (Standard Library only) | `policy.py` — Pure Python state, policy, reward, and estimate math. |
| **Browser Runtime** | [Pyodide v0.26.4](https://pyodide.org/) (WebAssembly) | Executes `policy.py` natively in the browser without a backend server. |
| **Frontend UI** | HTML5, CSS3, Vanilla JavaScript | Modular 3-file frontend (`index.html`, `style.css`, `app.js`). |
| **Graphics & Motion** | Inline SVG + CSS Animations + `requestAnimationFrame` | Responsive intersection arena, 3-lamp lights, and smooth car motion. |
| **Data Visualization** | [Chart.js v4.4.1](https://www.chartjs.org/) (via cdnjs) | Real-time wait-per-step and reward-per-episode comparison charts. |
| **Design System** | ArtCraft System (`Archivo`, `Inter`, `Geist Mono`, `Instrument Serif`) | High-contrast editorial typography, crisp 1px borders, and restrained red/blue accents. |

---

## Architecture

TrafficMind runs 100% client-side. JavaScript handles user interactions and rendering, while Python owns every decision and state transition:

```mermaid
flowchart LR
    A[index.html + app.js<br/>UI, Controls & SVG] -->|1. Load WASM| B[Pyodide v0.26.4<br/>Browser Runtime]
    B -->|2. fetch & runPython| C[policy.py<br/>Pure Python Logic]
    A <-->|3. pyodide.globals.get<br/>choose_action / step / update_estimate| C
    A -->|4. Render Updates| D[Scenic SVG Arena<br/>Cars, Lights & Tooltips]
    A -->|5. Plot & Log| E[Chart.js Graphs<br/>& CSV Step Log]
```

---

## Algorithm & Math

Each episode runs for **30 steps** (default) across **100 episodes** (default), starting at `(NS_wait = 4, EW_wait = 2)`:

1. **State ($s$):**
   $$s = (\text{NS\_wait}, \text{EW\_wait}), \quad \text{where } \text{NS\_wait}, \text{EW\_wait} \ge 0$$

2. **Action Selection (Longest-Wait Policy):**
   - If $\text{NS\_wait} > \text{EW\_wait} \rightarrow$ choose `"NS"`
   - If $\text{EW\_wait} > \text{NS\_wait} \rightarrow$ choose `"EW"`
   - If tied $\rightarrow$ keep `current_phase` to avoid unnecessary switching.

3. **Environment Transition & Reward ($r$):**
   - The green road clears up to `reduction` cars (default `2`, clamped at `0`).
   - The red road accumulates `increase` cars (default `1`).
   - Reward penalizes remaining congestion:
     $$r = -(\text{next\_NS} + \text{next\_EW})$$

4. **Running Clearance Estimate (Exponential Moving Average, $\alpha = 0.2$):**
   $$\text{estimate}[a] \leftarrow \text{estimate}[a] + \alpha \cdot (\text{reduction\_achieved} - \text{estimate}[a])$$

5. **Random-Policy Baseline:**
   At the end of every episode, `simulate_random_episode()` runs an agent that picks `"NS"` or `"EW"` uniformly at random so students can visually compare performance on the reward chart.

---

## Project Structure

```text
TrafficMind/
├── index.html          # Page layout, SVG scene container, controls & scroll ruler
├── style.css           # ArtCraft design tokens, Light/Dark mode, animations & ruler CSS
├── app.js              # Pyodide bridge, SVG drawing functions, Chart.js & interactions
├── policy.py           # Pure Python RL policy, environment step & running estimate
├── assets/             # (Add your website screenshots here)
│   ├── screenshot-main.png
│   ├── screenshot-dark.png
│   └── screenshot-charts.png
└── README.md           # Project documentation
```

---

## Getting Started

### Option 1: VS Code Live Server (Recommended — Auto-Loads `policy.py`)
1. Clone this repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/TrafficMind.git
   cd TrafficMind
   ```
2. Open the folder in **VS Code**.
3. Right-click `index.html` and select **Open with Live Server**.
4. Wait a few seconds for Pyodide to initialize—`policy.py` loads automatically and **Run / Step / Reset** unlock.

### Option 2: Direct Browser Open (`file://` — Zero Server)
1. Download or clone the repository.
2. Double-click `index.html` in your file explorer.
3. Because browsers block automatic `fetch('policy.py')` on `file://` URLs, TrafficMind displays a **Select `policy.py`** button once Pyodide is ready. Pick `policy.py` from the folder to start immediately.

---

## Usage & Controls

<details>
<summary><strong>Click to expand: Keyboard Shortcuts & Interactive Controls</strong></summary>

| Control / Key | Action |
| :--- | :--- |
| **`Space`** | Run / Pause / Resume auto-play |
| **`S`** | Advance one signal cycle (Step) |
| **`R`** | Reset simulation and clear history |
| **Click Center `GREEN` Hub** | Manually advance one signal cycle |
| **Click `+ Car (NS)` / `+ Car (EW)`** | Inject 1 car into that road live (works during Run) |
| **Hover any Road** | Displays exact queue count tooltip |
| **Hover any Traffic Light** | Displays *"Why this action?"* decision reason |
| **Hover Right Edge** | Expands the `0–100` interactive scroll ruler |

</details>

---

## Python API Reference

<details>
<summary><strong>Click to expand: Functions in <code>policy.py</code></strong></summary>

| Function | Signature | Description |
| :--- | :--- | :--- |
| `reset_state` | `reset_state(start_ns=4, start_ew=2)` | Returns non-negative `(ns_wait, ew_wait)` at episode start. |
| `choose_action` | `choose_action(ns_wait, ew_wait, current_phase)` | Returns `"NS"` or `"EW"` using the longest-wait rule; holds phase on ties. |
| `step` | `step(ns_wait, ew_wait, action, reduction=2, increase=1)` | Applies green reduction (min 0) and red increase; returns `(next_ns, next_ew, reward)`. |
| `update_estimate` | `update_estimate(estimates, action, reduction_achieved, alpha=0.2)` | Updates the running clearance estimate for the chosen road. |
| `simulate_random_episode` | `simulate_random_episode(start_ns=4, start_ew=2, steps=30, reduction=2, increase=1)` | Runs one baseline episode choosing phases randomly and returns total reward. |

</details>

---

## Deployment

<details>
<summary><strong>Click to expand: Deploy Free on GitHub Pages (Auto-Loads <code>policy.py</code>)</strong></summary>

1. Push `index.html`, `style.css`, `app.js`, `policy.py`, `assets/`, and `README.md` to your GitHub repository.
2. Go to **Settings → Pages** in your repository.
3. Under **Build and deployment → Source**, select **Deploy from a branch**.
4. Choose branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. After ~1 minute, your live TrafficMind URL will be active and will auto-load `policy.py` with zero extra clicks.

</details>

---

## Viva & FAQ

<details>
<summary><strong>Q1: Why didn't you use full Q-learning?</strong></summary>
<br/>
TrafficMind is designed as an educational foundation. It teaches the core Reinforcement Learning loop—states, actions, rewards, and incremental value estimation ($\alpha = 0.2$)—in transparent, readable Python before introducing Q-tables or neural networks.
</details>

<details>
<summary><strong>Q2: How does Python run in HTML without Flask or Django?</strong></summary>
<br/>
It uses <strong>Pyodide</strong>, which compiles the CPython interpreter to WebAssembly. The browser loads Pyodide from a CDN, executes <code>policy.py</code> locally in memory, and JavaScript invokes the Python functions directly via <code>pyodide.globals.get(...)</code>.
</details>

<details>
<summary><strong>Q3: Why is the reward negative?</strong></summary>
<br/>
Reward is defined as $r = -(\text{next\_NS} + \text{next\_EW})$. Treating waiting cars as a negative penalty aligns with standard RL: maximizing reward (getting closer to $0$) directly minimizes total intersection congestion.
</details>

---

## License

This project is open-source and available under the **MIT License**. Feel free to fork, modify `policy.py`, and experiment with your own traffic control algorithms!