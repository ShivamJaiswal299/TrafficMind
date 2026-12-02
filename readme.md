<div align="center">

# TrafficMind
### Interactive Traffic Signal Policy Lab: Live Python in Your Browser

[![Python](https://img.shields.io/badge/Python-3.x%20(Stdlib)-101014?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Pyodide](https://img.shields.io/badge/Pyodide-v0.26.4%20WASM-2D81FF?style=for-the-badge)](https://pyodide.org/)
[![Chart.js](https://img.shields.io/badge/Chart.js-v4.4.1-D64545?style=for-the-badge&logo=chartdotjs&logoColor=white)](https://www.chartjs.org/)
[![Zero Backend](https://img.shields.io/badge/Backend-Zero%20Server-1F8A4C?style=for-the-badge)](#architecture)
[![License: MIT](https://img.shields.io/badge/License-MIT-4A4A50?style=for-the-badge)](#license)

**[Live Demo](#deployment) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Algorithm](#algorithm-and-math) · [Getting Started](#getting-started)**

</div>

---

> [!NOTE]
> **Educational scope:** TrafficMind uses a **rule-based longest-wait policy with a running estimate. It is not Q-learning.** The policy never changes based on rewards. It is a transparent first step for learning states, actions, rewards, and incremental estimates before moving on to Q-tables or Deep RL.

---

## Contents

| # | Section | # | Section |
| :-: | :--- | :-: | :--- |
| 1 | [Screenshots](#screenshots) | 8 | [Usage and Controls](#usage-and-controls) |
| 2 | [Overview](#overview) | 9 | [Python API](#python-api) |
| 3 | [Key Features](#key-features) | 10 | [Deployment](#deployment) |
| 4 | [Tech Stack](#tech-stack) | 11 | [Limitations](#limitations) |
| 5 | [Architecture](#architecture) | 12 | [Project Structure](#project-structure) |
| 6 | [Algorithm and Math](#algorithm-and-math) | 13 | [License](#license) |
| 7 | [Getting Started](#getting-started) | | |

---

## Screenshots

### Main view
![Main intersection view](./assets/screenshot-main.png)
*The scenic intersection with live queues, stat cards, and controls.*

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./assets/screenshot-dark.png" alt="Dark mode" /><br/>
      <sub><b>Dark mode</b> with the right-edge scroll ruler</sub>
    </td>
    <td width="50%" align="center">
      <img src="./assets/screenshot-charts.png" alt="Charts and step log" /><br/>
      <sub><b>Analytics</b>: reward chart and step log</sub>
    </td>
  </tr>
</table>

<details>
<summary><strong>How to add your screenshots</strong></summary>

<br/>

**1. Create the folder** `assets/` in the root of the repository (next to `index.html`).

**2. Save three images with these exact names:**

| File name | What it must show |
| :--- | :--- |
| `screenshot-main.png` | The full intersection, all four traffic lights, cars in at least two lanes, the stat cards, and the Policy Decision box. Use light mode. |
| `screenshot-dark.png` | The same view in dark mode. Hover the right edge so the scroll ruler appears. |
| `screenshot-charts.png` | The Reward per Episode chart with the blue line, moving average, and red random baseline all visible, plus the Step Log table with several rows. |

**3. Make each image readable:**
- Width about 1400 to 1800 px, PNG format, under 1 MB.
- Capture the whole browser content area. Crop out the desktop and taskbar.
- Use the default parameters or a run that shows changing queues, so the picture is not just empty roads.
- Take it after a few steps or a Run, not on the first load.
- Make sure no personal information (name, email, file paths) appears on screen.

**4. Tips for capturing:**
- Windows: press `Win + Shift + S` and select the area.
- macOS: press `Cmd + Shift + 4`.
- Chrome or Edge: use `Ctrl + Shift + P`, then "Capture full size screenshot" for a whole page.

**5. Add them to GitHub:**
```bash
git add assets/
git commit -m "Add screenshots"
git push
```
The images will appear automatically in this README.

</details>

---

## Overview

**TrafficMind** is a zero-backend educational web app for watching, interrupting, and analyzing a traffic signal policy step by step. Most Python web projects need Flask, Django, or a cloud server. TrafficMind runs `policy.py` **directly in the browser tab** using **Pyodide**, which compiles CPython to WebAssembly.

Students can add cars to any lane, change the environment parameters, compare the policy with a random baseline, and read the Python source running on the page.

---

## Key Features

- **Scalable SVG intersection:** Asphalt roads, dashed center lanes, edge lines, zebra crosswalks, sidewalks, and three styles of gently swaying trees. The animation turns off when `prefers-reduced-motion` is set.
- **Three-lamp traffic lights:** Poles, dark housings, 300 ms color transitions, a glowing active lamp, and a "Why this action?" tooltip.
- **Animated car queues:** Cars slide in on arrival and drive off-screen when cleared. Long queues show a `+N more` badge, so the true count is always visible.
- **Live traffic injection:** Click `+ Car (NS)` or `+ Car (EW)` at any entrance, even during a run.
- **Scroll ruler:** Hover the right edge to open a 0 to 100 scale with section labels. Click or drag to scrub the page.
- **Light and dark mode:** Switches the whole UI and the charts. Settings stay in memory only (no `localStorage` or `sessionStorage`).
- **Analytics and export:** Wait-per-step and reward-per-episode charts with a 10-episode moving average and a random baseline. The step log exports to CSV.
- **Python inspector:** A collapsible panel that shows the live `policy.py` source.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| Algorithm | Python 3, standard library only | `policy.py`: state, policy, reward, and estimate |
| Browser runtime | [Pyodide v0.26.4](https://pyodide.org/) (WebAssembly) | Runs `policy.py` in the browser |
| Interface | HTML5, CSS3, vanilla JavaScript | Page layout, controls, and interactions |
| Graphics | Inline SVG, CSS animations, `requestAnimationFrame` | Intersection scene, lights, and cars |
| Charts | [Chart.js v4.4.1](https://www.chartjs.org/) (via cdnjs) | Wait and reward charts |
| Design | ArtCraft system (Archivo, Inter, Geist Mono, Instrument Serif) | Typography, 1 px borders, red and blue accents |

---

## Architecture

TrafficMind runs entirely on the client. JavaScript handles the interface and drawing. Python makes every decision and computes every state change.

```mermaid
flowchart LR
    A[index.html + app.js<br/>UI, controls, SVG] -->|1. Load Pyodide| B[Pyodide<br/>Browser runtime]
    B -->|2. Fetch and run| C[policy.py<br/>Python logic]
    A <-->|3. Call functions| C
    A -->|4. Draw scene| D[SVG intersection<br/>cars, lights, tooltips]
    A -->|5. Plot and log| E[Chart.js and step log]
```

---

## Algorithm and Math

Each episode runs **30 steps** by default. The default run is **100 episodes**. Every episode starts with the North-South queue at 4 cars and the East-West queue at 2 cars.

### 1. State

The state is the pair of queue lengths, where $w_{NS} \geq 0$ and $w_{EW} \geq 0$:

$$s = (w_{NS},\; w_{EW})$$

### 2. Action (longest-wait policy)

The policy picks the road with the longer queue:

$$
a =
\begin{cases}
\text{NS} & \text{if } w_{NS} > w_{EW} \\
\text{EW} & \text{if } w_{EW} > w_{NS} \\
\text{current phase} & \text{if } w_{NS} = w_{EW}
\end{cases}
$$

A tie keeps the current green light, which avoids switching for no reason.

### 3. Transition and reward

Let $k$ be the green reduction (`reduction`, default 2) and $m$ be the red increase (`increase`, default 1). For the green road $g$ and the red road $r$:

$$w_g' = \max(0,\; w_g - k), \qquad w_r' = w_r + m$$

The reward is the negative of the total cars still waiting:

$$R = -\left(w_{NS}' + w_{EW}'\right)$$

A reward closer to 0 means less congestion. The best possible reward is 0.

### 4. Running estimate (exponential moving average)

For each road $a$, the estimate $E_a$ tracks the number of cars cleared on green. Let $c$ be the cars cleared in the latest step and $\alpha = 0.2$:

$$E_a \leftarrow E_a + \alpha\,(c - E_a)$$

This estimate is displayed and tracked. It **does not** affect the chosen action.

### 5. Random baseline

`simulate_random_episode()` chooses NS or EW with equal probability at each step. Its total reward is plotted on the reward chart for comparison with the longest-wait policy.

---

## Getting Started

### Option 1: VS Code Live Server (recommended)

1. Clone the repository:
   ```bash
   git clone https://github.com/shivamjaiswal299/TrafficMind.git
   cd TrafficMind
   ```
2. Open the folder in VS Code.
3. Right-click `index.html` and choose **Open with Live Server**.
4. Wait a few seconds for Pyodide to start. The **Run**, **Step**, and **Reset** buttons unlock when it is ready.

### Option 2: Local Python server

```bash
cd TrafficMind
python -m http.server 8000
```

Open `http://localhost:8000` in your browser.

### Option 3: Open the file directly

Double-click `index.html`. Some browsers block loading `policy.py` from a local file. If that happens, use Option 1 or 2.

---

## Usage and Controls

<details>
<summary><strong>Keyboard shortcuts and mouse controls</strong></summary>

<br/>

| Input | Action |
| :--- | :--- |
| `Space` | Run, pause, or resume auto-play |
| `S` | Advance one signal cycle |
| `R` | Reset the simulation and clear history |
| Click the center hub | Advance one signal cycle |
| Click `+ Car (NS)` or `+ Car (EW)` | Add one car to that road, even during a run |
| Hover a road | Show the exact queue count |
| Hover a traffic light | Show the reason for the decision |
| Hover the right edge | Open the scroll ruler |

</details>

---

## Python API

<details>
<summary><strong>Functions in <code>policy.py</code></strong></summary>

<br/>

| Function | Signature | Description |
| :--- | :--- | :--- |
| `reset_state` | `reset_state(start_ns=4, start_ew=2)` | Returns the starting `(ns_wait, ew_wait)`. |
| `choose_action` | `choose_action(ns_wait, ew_wait, current_phase)` | Returns `"NS"` or `"EW"` by the longest-wait rule. Keeps the current phase on a tie. |
| `step` | `step(ns_wait, ew_wait, action, reduction=2, increase=1)` | Applies the green reduction and red increase. Returns `(next_ns, next_ew, reward)`. |
| `update_estimate` | `update_estimate(estimates, action, reduction_achieved, alpha=0.2)` | Updates the running estimate for the chosen road. |
| `simulate_random_episode` | `simulate_random_episode(start_ns=4, start_ew=2, steps=30, reduction=2, increase=1)` | Runs one random-policy episode and returns its total reward. |

</details>

---

## Deployment

<details>
<summary><strong>Free hosting with GitHub Pages</strong></summary>

<br/>

1. Push all project files, including `assets/`, to your repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch `main` and folder `/ (root)`, then click **Save**.
5. After about a minute, the site is live at `https://shivamjaiswal299.github.io/TrafficMind/`.

</details>

---

## Limitations

- **No learning:** The policy is fixed. Its decisions do not change based on rewards or the estimate.
- **Simplified model:** Cars are counted as queue lengths. The model has no individual vehicles, turns, or pedestrians.
- **Noisy baseline:** The random line is a single episode per point. Averaging many random episodes would give a fairer comparison.
- **Settings are separate:** The defaults in `policy.py` are used only when a function is called without arguments. The UI passes its own values.

---

## Project Structure

```text
TrafficMind/
├── index.html      # Page layout, scene container, controls, and ruler
├── style.css       # Design tokens, light and dark mode, animations
├── app.js          # Pyodide bridge, SVG drawing, charts, interactions
├── policy.py       # Policy, environment step, and running estimate
├── assets/         # Screenshots used in this README
└── README.md
```

---

## License

This project is released under the **MIT License**. You can fork it, change `policy.py`, and test your own traffic control rules.

---
