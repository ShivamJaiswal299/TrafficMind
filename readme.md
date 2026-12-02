<div align="center">

# TrafficMind
### Interactive Traffic Signal Policy Lab: Live Python in Your Browser

[![Python](https://img.shields.io/badge/Python-3.x%20(Stdlib)-101014?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Pyodide](https://img.shields.io/badge/Pyodide-v0.26.4%20WASM-2D81FF?style=for-the-badge)](https://pyodide.org/)
[![Chart.js](https://img.shields.io/badge/Chart.js-v4.4.1-D64545?style=for-the-badge&logo=chartdotjs&logoColor=white)](https://www.chartjs.org/)
[![Zero Backend](https://img.shields.io/badge/Backend-Zero%20Server-1F8A4C?style=for-the-badge)](#architecture)
[![License: MIT](https://img.shields.io/badge/License-MIT-4A4A50?style=for-the-badge)](#license)

**[Live Demo](#deployment) • [Screenshots](#screenshots) • [Architecture](#architecture) • [Algorithm](#algorithm--math) • [Getting Started](#getting-started) • [Viva Q&A](#viva--faq)**

</div>

---

> [!NOTE]
> **Educational Scope:** TrafficMind implements a **rule-based longest-wait policy with a running estimate (not full Q-learning)**. It is a transparent stepping stone: students can learn states, actions, rewards, and incremental value estimation ($\alpha = 0.2$) before moving on to Q-tables or Deep RL.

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
- [Limitations](#limitations)
- [Viva & FAQ](#viva--faq)
- [License](#license)

---

## Screenshots

<!--
  HOW TO ADD YOUR SNAPSHOTS:
  1. Create a folder named `assets/` in the root of your repository.
  2. Save your screenshots as:
     - assets/screenshot-main.png
     - assets/screenshot-dark.png
     - assets/screenshot-charts.png
  3. Commit and push the `assets/` folder. GitHub renders them automatically.
-->

### Main Intersection View
![TrafficMind Main Intersection View](./assets/screenshot-main.png)
*The scenic intersection, stat cards, and controls.*

| Dark Mode & Scroll Ruler | Live Analytics & Step Log |
| :---: | :---: |
| ![TrafficMind Dark Mode](./assets/screenshot-dark.png) | ![TrafficMind Charts & Step Log](./assets/screenshot-charts.png) |
| *Dark theme with the right-edge scroll ruler* | *Reward charts and the step log* |

---

## Overview

**TrafficMind** is a zero-backend educational web app for watching, interrupting, and analyzing a traffic signal control policy step by step. Most Python web projects need Flask, Django, or a cloud server. TrafficMind runs `policy.py` **directly in the browser tab** using **Pyodide (CPython compiled to WebAssembly)**.

Students can add traffic to any lane, change the environment parameters, compare the policy with a random baseline, and read the exact Python source running on the page.

---

## Key Features

- **Scalable SVG Intersection:** Textured asphalt roads, dashed center lanes, solid edge lines, zebra crosswalks, sidewalks, and three styles of gently swaying trees (disabled when `prefers-reduced-motion` is set).
- **Three-Lamp Traffic Lights:** Vertical poles, dark rounded housings, 300 ms lamp transitions, soft glowing halos, and a "Why this action?" hover tooltip.
- **Animated Car Queues:** Cars slide into lanes on arrival and drive off-screen when cleared. Long queues show a `+N more` badge so the true count is always visible.
- **Live Traffic Injection:** Click `+ Car (NS)` or `+ Car (EW)` at any entrance, even during a run, to see how the policy reacts to sudden congestion.
- **Right-Edge Scroll Ruler:** Hover the right edge to open a `0–100` scale with section labels, live viewport tracking, and click or drag scrubbing.
- **Light & Dark Mode:** Instant theme switching across the UI and charts. Preferences are kept in memory only, with no `localStorage` or `sessionStorage`.
- **Analytics & CSV Export:** Chart.js plots for total wait per step and reward per episode, with a 10-episode moving average and a random-policy baseline. The full step log exports to CSV.
- **Built-In Python Inspector:** A collapsible panel shows the live `policy.py` source.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Algorithm Logic** | Python 3 (standard library only) | `policy.py`: state, policy, reward, and estimate math. |
| **Browser Runtime** | [Pyodide v0.26.4](https://pyodide.org/) (WebAssembly) | Runs `policy.py` in the browser with no backend. |
| **Frontend UI** | HTML5, CSS3, vanilla JavaScript | Three files: `index.html`, `style.css`, `app.js`. |
| **Graphics & Motion** | Inline SVG, CSS animations, `requestAnimationFrame` | Intersection scene, lights, and car movement. |
| **Data Visualization** | [Chart.js v4.4.1](https://www.chartjs.org/) (via cdnjs) | Wait-per-step and reward-per-episode charts. |
| **Design System** | ArtCraft System (`Archivo`, `Inter`, `Geist Mono`, `Instrument Serif`) | Editorial typography, 1px borders, and restrained red and blue accents. |

---

## Architecture

TrafficMind runs entirely on the client. JavaScript handles interaction and drawing. Python decides every action and computes every state change:

```mermaid
flowchart LR
    A[index.html + app.js<br/>UI, Controls & SVG] -->|1. Load WASM| B[Pyodide v0.26.4<br/>Browser Runtime]
    B -->|2. fetch & runPython| C[policy.py<br/>Pure Python Logic]
    A <-->|3. pyodide.globals.get<br/>choose_action / step / update_estimate| C
    A -->|4. Render Updates| D[SVG Intersection<br/>Cars, Lights & Tooltips]
    A -->|5. Plot & Log| E[Chart.js Graphs<br/>& CSV Step Log]
```

---

## Algorithm & Math

Each episode runs **30 steps** by default, and the default run is **100 episodes**. Every episode starts at `(NS_wait = 4, EW_wait = 2)`.

1. **State ($s$):**
   $$s = (\text{NS\_wait}, \text{EW\_wait}), \quad \text{where } \text{NS\_wait}, \text{EW\_wait} \ge 0$$

2. **Action Selection (longest-wait policy):**
   - If $\text{NS\_wait} > \text{EW\_wait}$, choose `"NS"`.
   - If $\text{EW\_wait} > \text{NS\_wait}$, choose `"EW"`.
   - If tied, keep `current_phase` to avoid unnecessary switching.

3. **Transition and Reward ($r$):**
   - The green road clears up to `reduction` cars (default `2`, never below `0`).
   - The red road gains `increase` cars (default `1`).
   - Reward penalizes remaining congestion:
     $$r = -(\text{next\_NS} + \text{next\_EW})$$

4. **Running Clearance Estimate (exponential moving average, $\alpha = 0.2$):**
   $$\text{estimate}[a] \leftarrow \text{estimate}[a] + \alpha \cdot (\text{reduction\_achieved} - \text{estimate}[a])$$
   This estimate is displayed and tracked. It does **not** affect the chosen action.

5. **Random-Policy Baseline:**
   `simulate_random_episode()` picks `"NS"` or `"EW"` uniformly at random. It is plotted on the reward chart for comparison.

---

## Project Structure

```text
TrafficMind/
├── index.html          # Page layout, SVG scene container, controls & scroll ruler
├── style.css           # Design tokens, light/dark mode, animations & ruler styles
├── app.js              # Pyodide bridge, SVG drawing, Chart.js & interactions
├── policy.py           # Python policy, environment step & running estimate
├── assets/             # Website screenshots
│   ├── screenshot-main.png
│   ├── screenshot-dark.png
│   └── screenshot-charts.png
└── README.md           # Project documentation
```

---

## Getting Started

### Option 1: VS Code Live Server (recommended, loads `policy.py` automatically)
1. Clone the repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/TrafficMind.git
   cd TrafficMind
   ```
2. Open the folder in **VS Code**.
3. Right-click `index.html` and choose **Open with Live Server**.
4. Wait a few seconds for Pyodide to start. `policy.py` loads automatically, and **Run / Step / Reset** unlock.

### Option 2: Direct Browser Open (`file://`, no server)
1. Download or clone the repository.
2. Double-click `index.html`.
3. Browsers block `fetch('policy.py')` on `file://` URLs, so once Pyodide is ready, TrafficMind shows a **Select `policy.py`** button. Choose `policy.py` from the folder to start.

---

## Usage & Controls

<details>
<summary><strong>Click to expand: Keyboard shortcuts and controls</strong></summary>

| Control / Key | Action |
| :--- | :--- |
| **`Space`** | Run / Pause / Resume auto-play |
| **`S`** | Advance one signal cycle (Step) |
| **`R`** | Reset simulation and clear history |
| **Click the center `GREEN` hub** | Advance one signal cycle manually |
| **Click `+ Car (NS)` / `+ Car (EW)`** | Add one car to that road, even during a run |
| **Hover any road** | Show the exact queue count |
| **Hover any traffic light** | Show the "Why this action?" reason |
| **Hover the right edge** | Open the `0–100` scroll ruler |

</details>

---

## Python API Reference

<details>
<summary><strong>Click to expand: Functions in <code>policy.py</code></strong></summary>

| Function | Signature | Description |
| :--- | :--- | :--- |
| `reset_state` | `reset_state(start_ns=4, start_ew=2)` | Returns non-negative `(ns_wait, ew_wait)` at the start of an episode. |
| `choose_action` | `choose_action(ns_wait, ew_wait, current_phase)` | Returns `"NS"` or `"EW"` by the longest-wait rule. Keeps the current phase on ties. |
| `step` | `step(ns_wait, ew_wait, action, reduction=2, increase=1)` | Applies the green reduction (minimum 0) and red increase. Returns `(next_ns, next_ew, reward)`. |
| `update_estimate` | `update_estimate(estimates, action, reduction_achieved, alpha=0.2)` | Updates the running clearance estimate for the chosen road. |
| `simulate_random_episode` | `simulate_random_episode(start_ns=4, start_ew=2, steps=30, reduction=2, increase=1)` | Runs one random-policy episode and returns its total reward. |

</details>

---

## Deployment

<details>
<summary><strong>Click to expand: Free hosting on GitHub Pages</strong></summary>

1. Push `index.html`, `style.css`, `app.js`, `policy.py`, `assets/`, and `README.md` to your repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. After about a minute, the live site is available. It loads `policy.py` automatically.

</details>

---

## Limitations

- **No learning:** The policy is fixed. Its decisions don't change based on rewards or the estimate.
- **Simplified model:** Cars are counted as numbers in queues. There are no individual vehicle routes, turning movements, or pedestrians.
- **Baseline comparison:** The random baseline is a single episode per point and is noisy. Averaging many random episodes would give a fairer comparison.
- **Scope of the Python API:** The functions in `policy.py` are plain Python, so they can be tested without a browser. Changing the parameters in the UI does not update the Python API defaults.

---

## Viva & FAQ

<details>
<summary><strong>Q1: Why didn't you use full Q-learning?</strong></summary>
<br/>
TrafficMind is an educational foundation. It teaches the core reinforcement learning loop (states, actions, rewards, and incremental value estimation with $\alpha = 0.2$) in readable Python before moving on to Q-tables or neural networks.
</details>

<details>
<summary><strong>Q2: How does Python run in HTML without Flask or Django?</strong></summary>
<br/>
It uses <strong>Pyodide</strong>, which compiles the CPython interpreter to WebAssembly. The browser loads Pyodide from a CDN, runs <code>policy.py</code> in memory, and JavaScript calls the Python functions through <code>pyodide.globals.get(...)</code>.
</details>

<details>
<summary><strong>Q3: Why is the reward negative?</strong></summary>
<br/>
The reward is $r = -(\text{next\_NS} + \text{next\_EW})$, the negative of the total waiting cars. A value closer to $0$ means less congestion, so the best possible reward is $0$.
</details>

---

## License

This project is open-source under the **MIT License**. You are free to fork it, change `policy.py`, and try your own traffic control rules.

---

## Acknowledgements

Built as a CS205B (Artificial Intelligence & Applications) course project at KIET Group of Institutions.
