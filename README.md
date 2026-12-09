# Multimodal Construction Intelligence Platform

**[VIST LIVE DEMO]
(https://multimodal-construction-intelligence-platform-2.ai.studio/login)**

An end-to-end AI-powered web application for construction site safety inspection, concrete crack detection, phased project scheduling, material cost estimation, and automated engineering PDF report generation.

---

## Problem Statement

Construction projects regularly face preventable safety incidents, undetected structural defects, schedule overruns, and fragmented cost tracking because site photos, inspection logs, schedules, and budgets live in disconnected tools. This platform unifies multimodal computer vision, schedule planning, quantity takeoff costing, and executive reporting into a single authenticated engineering workspace.

---

## Features and Modules

1. **Authentication & Protected Workspace**
   - Login-first architecture powered by Firebase Authentication (Google Sign-In).
   - Persistent session management and strict route protection across `/dashboard`, `/safety`, `/cracks`, `/planning`, `/costing`, and `/reports`.
   - Per-user cloud persistence in Firebase Firestore with hardened security rules.

2. **Safety Analysis (`/safety`)**
   - Upload construction site photographs (or load built-in sample site imagery).
   - Uses Gemini Vision AI to count workers, flag missing hard hats and high-visibility safety vests, identify visible hazards, and draw localized bounding boxes directly on the image preview.

3. **Crack Detection (`/cracks`)**
   - Upload concrete column, wall, beam, or slab photos.
   - Detects and highlights structural fractures with bounding overlays, estimates crack width (`mm`) and length (`cm`), classifies severity, and provides concrete remediation guidance.
   - Includes a high-contrast inspection toggle to visually emphasize hairline fractures.

4. **Project Planning (`/planning`)**
   - Accepts project classification, floor area, story count, target start date, and site constraints.
   - Generates a multi-phase construction schedule with an interactive Gantt timeline, crew allocations, milestones, deliverables, and critical path summary.

5. **Cost Estimation (`/costing`)**
   - Interactive Bill of Quantities (BOQ) editor with Commercial and Residential presets.
   - Real-time calculation of direct material/labor totals, site overhead percentage, contingency reserve, grand total, and category breakdown donut visualization.

6. **AI Report Generation (`/reports`)**
   - Synthesizes recorded Safety Analysis, Crack Detection, Project Planning, and Cost Estimation records into a structured engineering audit.
   - Generates and downloads a formatted multi-table PDF report using `jsPDF` and `jspdf-autotable`.

---

## Technologies Used

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite
- **Backend:** Node.js, Express 4 (`server.ts`)
- **AI & Vision:** `@google/genai` SDK (`gemini-4-hydrogen`)
- **Database & Auth:** Firebase Authentication, Cloud Firestore (`firebase-blueprint.json`, `firestore.rules`)
- **PDF Export:** `jspdf`, `jspdf-autotable`

---

## Screenshots

| View | Visual Reference |
| --- | --- |
| Construction Site Overview | ![Construction Site Overview](src/assets/images/construction_site_overview_1796810300671.jpg) |
| Safety Analysis Sample Inspection | ![Safety Analysis Sample](src/assets/images/sample_safety_site_1796810299392.jpg) |
| Concrete Crack Detection Sample | ![Crack Detection Sample](src/assets/images/sample_concrete_crack_1796810299871.jpg) |

> Add your captured UI screenshots (Login Gate, Dashboard Overview, Gantt Timeline, Cost Breakdown, and PDF Preview) inside a `docs/screenshots/` folder when publishing your repository.

---

## Installation Instructions

### Prerequisites

- Node.js `v20+` (tested on `v22.x`)
- A Gemini API key (`GEMINI_API_KEY`)
- A Firebase project with Authentication (Google provider) and Firestore enabled

### Setup Steps

1. **Clone the repository**
   ```bash
   git clone <GITHUB_REPOSITORY_URL>
   cd multimodal-construction-intelligence-platform
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```
   - `GEMINI_API_KEY`: Your Gemini API key (server-side only).
   - `APP_URL`: Hosted application URL.
   - `VITE_LIVE_DEMO_URL` *(optional)*: Published Live Demo URL for the UI button.
   - `VITE_GITHUB_REPO_URL` *(optional)*: Your GitHub repository URL for the UI button.

4. **Configure Firebase**
   Ensure `firebase-applet-config.json` is populated with your Firebase project credentials and deploy `firestore.rules` to your Firestore database.

5. **Run in development mode**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

6. **Build and run for production**
   ```bash
   npm run build
   npm start
   ```

---

## Demo Link

- **Live Demo:** `<PUBLISHED_APP_URL>` *(Replace this placeholder with your deployed application URL and optionally set `VITE_LIVE_DEMO_URL`.)*

## GitHub Repository Link

- **GitHub Repository:** `<GITHUB_REPOSITORY_URL>` *(Replace this placeholder with your repository URL after pushing and optionally set `VITE_GITHUB_REPO_URL`.)*
