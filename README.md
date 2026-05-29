# SafeDrive — Real-Time Driver Drowsiness Detection System


SafeDrive is a browser-based AI safety system that monitors driver alertness in real time using your device's front camera. It detects eye closure through the Eye Aspect Ratio (EAR) algorithm powered by MediaPipe Face Mesh, and fires an audio alarm combined with a full-screen red flash the moment drowsiness is detected.

---


## How It Works

```
Your Camera  →  MediaPipe Face Mesh (468 landmarks)
             →  EAR Calculation (both eyes averaged)
             →  EAR < 0.22 for 20+ frames  →  DROWSY
             →  Audio alarm + Red screen flash
             →  Eyes open for 2 seconds  →  Alarm stops
             →  Event saved to browser localStorage
```

### Eye Aspect Ratio Formula

```
EAR = ( ||P2–P6|| + ||P3–P5|| ) / ( 2 × ||P1–P4|| )

P1, P4  →  horizontal eye corners
P2, P3, P5, P6  →  vertical eye landmark points

Open eye   →  EAR ≈ 0.25 – 0.35
Closed eye →  EAR < 0.22  (threshold)
```

At 30fps, 20 consecutive closed frames ≈ 0.67 seconds of eye closure before alert fires.

---

## Pages

| Route        | Page                  | Description                                              |
|--------------|-----------------------|----------------------------------------------------------|
| `/`          | Landing               | Project overview, statistics, how it works               |
| `/dashboard` | Drowsiness Monitor    | Live detection with camera feed and real-time stats      |
| `/history`   | Alert History         | All past alerts stored in localStorage, exportable CSV   |
| `/cautions`  | Cautions & Dangers    | Drowsy and drunk driving safety information              |
| `/tips`      | Safe Driving Tips     | 30+ expert tips across 6 categories                     |

---

## Project Structure

```
safedrive/
│
├── app.py                        
├── requirements.txt             
├── vercel.json                  
├── .gitignore
├── README.md
│
├── templates/
│   ├── landing.html             
│   ├── sidebar.html             
│   ├── dashboard.html           
│   ├── history.html             
│   ├── cautions.html             
│   └── tips.html                 
│
└── static/
    ├── images/
    │   └── logo.svg              
    ├── css/
    │   └── style.css            
    └── js/
        ├── detector.js          
        └── nav.js                
```

---

## Tech Stack

| Layer         | Technology                        |
|---------------|-----------------------------------|
| Backend       | Python · Flask                    |
| Detection     | MediaPipe Face Mesh (JS, CDN)     |
| EAR Algorithm | Pure JavaScript                   |
| Alarm         | Web Audio API (no audio files)    |
| Storage       | Browser localStorage              |
| Fonts         | Space Grotesk + Space Mono        |
| Deployment    | Vercel (serverless)               |



**Requirements:**
- Python 3.8 or higher
- A device with a front-facing camera
- Modern browser (Chrome, Firefox, Edge, Safari)
- Internet connection (MediaPipe loads from CDN)

---


## Detection Parameters

These are hardcoded constants:

| Parameter          | Value | Description                                          |
|--------------------|-------|------------------------------------------------------|
| `EAR_THRESH`       | 0.22  | EAR below this = eye considered closed               |
| `FRAME_THRESH`     | 20    | Consecutive closed frames before DROWSY alert        |
| `EAR_MAX`          | 0.45  | Reference value for fully open eye (bar scaling)     |
| Alarm stop delay   | 2000ms| Eyes must stay open for 2 seconds to stop alarm      |


---

## Alert History

All drowsiness events are saved automatically to `localStorage` under the key `safedrive_alerts`. Each entry stores:

```json
{
  "time": "14:32:07",
  "ear":  0.1142,
  "dur":  2.34
}
```

Up to **200 entries** are kept. The History page (`/history`) lets you:
- View all alerts with severity labels (Critical / High / Low)
- Filter by severity
- See summary statistics (total, average EAR, average duration, longest closure)
- Export everything as a CSV file
- Clear all history

---

## Severity Classification

| Severity | Closure Duration | Meaning                              |
|----------|-----------------|--------------------------------------|
| LOW      | < 1.5 seconds   | Brief drowsiness, worth monitoring   |
| HIGH     | 1.5 – 3 seconds | Significant fatigue, take a break    |
| CRITICAL | ≥ 3 seconds     | Dangerous — pull over immediately    |

---

## Privacy

- **No video leaves your device.** All face landmark processing runs locally in the browser via WebAssembly.
- MediaPipe WASM binaries load from jsDelivr CDN on first use (cached after that).
- No account, no server-side storage, no tracking.

---


## Drowsy Driving Facts

- **328,000** drowsy-driving crashes are reported annually in the US *(NHTSA)*
- **6,400+** people die each year from drowsy driving *(AAA Foundation)*
- **17 hours** without sleep = 0.05% BAC equivalent impairment
- **24 hours** without sleep = 0.10% BAC — legally drunk in every country
- A microsleep at 100 km/h means travelling up to **833 metres with eyes closed**

---


