# Emotion-Aware Smart Classroom System

Professional classroom analytics dashboard with role-based class access:
- Teachers create a class, run live webcam emotion analysis, and download final PDF reports.
- Live analytics are shown directly inside the teacher dashboard.

## Tech Stack
- Next.js (App Router) + React + TypeScript
- Tailwind CSS
- Recharts
- TensorFlow.js + face-api.js (browser inference)
- Jitsi Meet External API
- jsPDF (report export)

## Role Flow
1. Open `Create Class` and configure class details.
2. Teacher opens the dashboard and starts the class session.
3. Teacher monitors aggregated analytics dashboard and participant activity table.
4. Teacher downloads PDF report after stopping session.

## Core Features
- Emotion detection every 2 seconds:
  - `angry`, `disgust`, `fear`, `happy`, `sad`, `surprise`, `neutral`
- Classroom mapping:
  - `happy -> Engaged`
  - `neutral -> Attentive`
  - `sad`, `fear -> Confused`
  - `angry`, `disgust -> Distracted`
  - `surprise -> Active`
- Teacher dashboard:
  - Left-side control panel for session management
  - Integrated webcam emotion detection
  - Live emotion distribution
  - Engagement/confusion/distracted metrics
  - 60-second trend chart
  - Alert banners
  - Participant activity table (name, signal count, last emotion/time)
  - AI teaching insights
  - Final session summary + PDF export
- Privacy-safe processing:
  - No face image storage
  - Only aggregated emotion signals and counts

## Setup
1. Install dependencies:
```bash
npm install
```

2. Add face-api model files under `public/models`:
```text
public/models/
  tiny_face_detector_model-weights_manifest.json
  tiny_face_detector_model-shard1
  face_expression_model-weights_manifest.json
  face_expression_model-shard1
```

3. Run app:
```bash
npm run dev
```

Open `http://localhost:3000`.

## Routes
- `/` Home page with feature overview
- `/create-class` Teacher setup page
- `/teacher?room=...&name=...&title=...` Teacher analytics dashboard

## Notes
- Webcam and Jitsi components run client-side (`ssr: false`).
- If camera access is blocked, the dashboard shows graceful permission errors.
- PDF export is available to class creator (teacher) after stopping session.
