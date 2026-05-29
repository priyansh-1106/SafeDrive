"use strict";

const LEFT_EYE = [362, 385, 387, 263, 373, 380];
const RIGHT_EYE = [33, 160, 158, 133, 153, 144];
const EAR_THRESH = 0.22;
const FRAME_THRESH = 20;
const EAR_MAX = 0.45;

const state = {
  closedFrames: 0,
  closureStart: null,
  closureDur: 0,
  driverStatus: "STARTING",
  eyeState: "—",
  ear: 0,
  alertCount: 0,
  longestClose: 0,
  frameCount: 0,
  alarmPlaying: false,
  faceDetected: false,
  eyeOpenStart: null,
  sessionStart: Date.now(),
  lastFpsTime: Date.now(),
  fpsFrames: 0,
  fps: 0,
  alertLog: [],
};

const video = document.getElementById("webcam");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const camErr = document.getElementById("camError");
const redFlash = document.getElementById("redFlash");
const vidLbl = document.getElementById("vidLbl");

function $(id) {
  return document.getElementById(id);
}

function setEl(id, val, cls) {
  const el = $(id);
  if (!el) return;
  el.textContent = val;
  if (cls !== undefined) el.className = cls;
}

document.getElementById("resetBtn").addEventListener("click", () => {
  Object.assign(state, {
    closedFrames: 0,
    closureStart: null,
    closureDur: 0,
    alertCount: 0,
    longestClose: 0,
    frameCount: 0,
    fps: 0,
    fpsFrames: 0,
    eyeOpenStart: null,
    sessionStart: Date.now(),
    lastFpsTime: Date.now(),
    alertLog: [],
    driverStatus: "STARTING",
    eyeState: "—",
  });
  haltAlarm();
  if (redFlash) redFlash.classList.remove("active");
  drawLog();
  paint();
});

function dist(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function calcEAR(lm, idx) {
  const [p1, p2, p3, p4, p5, p6] = idx.map((i) => lm[i]);
  const h = dist(p1, p4);
  return h < 1e-6 ? 0 : (dist(p2, p6) + dist(p3, p5)) / (2 * h);
}

function avgEAR(lm) {
  const l = calcEAR(lm, LEFT_EYE);
  const r = calcEAR(lm, RIGHT_EYE);
  return !l ? r : !r ? l : (l + r) / 2;
}

let audioCtx = null,
  oscNode = null;

function saveToLocalStorage(entry) {
  try {
    const STORAGE_KEY = "safedrive_alerts";
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    existing.unshift({ time: entry.time, ear: entry.ear, dur: entry.dur });
    if (existing.length > 200) existing.splice(200);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch (_) {}
}

function fireAlarm() {
  if (state.alarmPlaying) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    oscNode = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    oscNode.type = "square";
    g.gain.value = 0.22;
    oscNode.frequency.setValueCurveAtTime(
      new Float32Array([900, 640, 900, 640, 900, 640, 900, 640, 900, 640]),
      audioCtx.currentTime,
      2.5,
    );
    oscNode.connect(g);
    g.connect(audioCtx.destination);
    oscNode.start();
    state.alarmPlaying = true;
  } catch (_) {}
}

function haltAlarm() {
  if (!state.alarmPlaying) return;
  try {
    oscNode.stop();
  } catch (_) {}
  try {
    audioCtx.close();
  } catch (_) {}
  oscNode = audioCtx = null;
  state.alarmPlaying = false;
}

function drawEye(lm, idx, color) {
  const pts = idx.map((i) => ({
    x: lm[i].x * canvas.width,
    y: lm[i].y * canvas.height,
  }));
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

function fmtUptime(sec) {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, "0");
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
}

function nowStr() {
  return new Date().toTimeString().slice(0, 8);
}

function sevOf(dur) {
  if (dur >= 3) return { cls: "sev-crit", txt: "CRITICAL" };
  if (dur >= 1.5) return { cls: "sev-hi", txt: "HIGH" };
  return { cls: "sev-lo", txt: "LOW" };
}

function drawLog() {
  const body = $("logBody");
  if (!body) return;
  if (!state.alertLog.length) {
    body.innerHTML =
      '<tr class="tbl-empty"><td colspan="5">No alerts this session.</td></tr>';
    return;
  }
  body.innerHTML = state.alertLog
    .map((e) => {
      const s = sevOf(parseFloat(e.dur));
      return `<tr class="row-alert">
            <td>${e.num}</td><td>${e.time}</td>
            <td>${e.ear}</td><td>${e.dur}s</td>
            <td><span class="sev-pill ${s.cls}">${s.txt}</span></td>
        </tr>`;
    })
    .join("");
}

function paint() {
  const drowsy = state.driverStatus === "DROWSY";
  const noFace = state.driverStatus === "NO FACE";
  const open = state.eyeState === "OPEN";

  const pill = $("globalPill");
  if (pill) pill.classList.toggle("alert", drowsy);
  setEl(
    "pillText",
    drowsy
      ? "DROWSINESS ALERT"
      : noFace
        ? "NO FACE DETECTED"
        : "MONITORING ACTIVE",
  );

  const banner = $("alertBanner");
  if (banner) banner.classList.toggle("visible", drowsy);
  if (redFlash) redFlash.classList.toggle("active", drowsy);

  setEl(
    "driverStatus",
    state.driverStatus,
    "card-value big" + (drowsy ? " alert" : ""),
  );

  const glow = $("statusGlow");
  if (glow) glow.className = "status-glow" + (drowsy ? " alert" : "");

  setEl(
    "driverSub",
    drowsy
      ? "Pull over immediately and rest!"
      : noFace
        ? "Position your face in camera view"
        : "Operating within safe parameters",
  );

  setEl(
    "eyeState",
    state.eyeState,
    "card-value" + (!open && !noFace ? " alert" : ""),
  );

  setEl(
    "faceDetected",
    state.faceDetected ? "YES" : "NO",
    "card-value" + (state.faceDetected ? "" : " alert"),
  );

  const earBar = $("earBar");
  if (earBar) {
    earBar.style.width = Math.min(100, (state.ear / EAR_MAX) * 100) + "%";
    earBar.className = "ear-fill" + (state.ear < EAR_THRESH ? " danger" : "");
  }
  const earVal = $("earValue");
  if (earVal) {
    earVal.textContent = state.ear.toFixed(4);
    earVal.style.color = state.ear < EAR_THRESH ? "#DD0000" : "#00AA00";
  }

  setEl(
    "closureDur",
    state.closureDur.toFixed(1) + "s",
    "card-value mono" + (state.closureDur > 1.5 ? " alert" : ""),
  );

  const durBar = $("durBar");
  if (durBar) {
    durBar.style.width = Math.min(100, (state.closureDur / 5) * 100) + "%";
    durBar.className = "dur-fill" + (state.closureDur > 1.5 ? " danger" : "");
  }

  setEl(
    "alertCount",
    state.alertCount,
    "metric-val" + (state.alertCount > 0 ? " alert" : ""),
  );
  setEl("longestClose", state.longestClose.toFixed(1) + "s");
  setEl("frameCount", state.frameCount);
  setEl("fpsVal", state.fps);
  setEl("uptime", fmtUptime((Date.now() - state.sessionStart) / 1000));
  setEl(
    "alarmStatus",
    state.alarmPlaying ? "ON" : "OFF",
    "metric-val" + (state.alarmPlaying ? " alert" : " off"),
  );

  if (vidLbl) {
    vidLbl.textContent = drowsy
      ? "DROWSY — ALERT ACTIVE"
      : noFace
        ? "NO FACE"
        : "DETECTING...";
    vidLbl.className = "vid-lbl" + (drowsy ? " danger" : "");
  }
}

function handleFrame(results) {
  state.frameCount++;
  state.fpsFrames++;
  const now = Date.now();

  if (now - state.lastFpsTime >= 1000) {
    state.fps = state.fpsFrames;
    state.fpsFrames = 0;
    state.lastFpsTime = now;
  }

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
  ctx.restore();

  if (!results.multiFaceLandmarks || !results.multiFaceLandmarks.length) {
    Object.assign(state, {
      faceDetected: false,
      driverStatus: "NO FACE",
      eyeState: "—",
      closedFrames: 0,
      closureStart: null,
      closureDur: 0,
      eyeOpenStart: null,
    });
    haltAlarm();
    if (redFlash) redFlash.classList.remove("active");
    paint();
    return;
  }

  state.faceDetected = true;
  const lm = results.multiFaceLandmarks[0];
  const ear = avgEAR(lm);
  state.ear = ear;

  ctx.save();
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  const eyeColor = ear < EAR_THRESH ? "#DD0000" : "#00AA00";
  drawEye(lm, LEFT_EYE, eyeColor);
  drawEye(lm, RIGHT_EYE, eyeColor);
  ctx.restore();

  if (ear < EAR_THRESH) {
    state.eyeState = "CLOSED";
    state.closedFrames++;
    state.eyeOpenStart = null;
    if (!state.closureStart) state.closureStart = now;
    state.closureDur = (now - state.closureStart) / 1000;
  } else {
    state.eyeState = "OPEN";
    state.closedFrames = 0;
    state.closureStart = null;
    state.closureDur = 0;

    if (state.alarmPlaying) {
      if (!state.eyeOpenStart) {
        state.eyeOpenStart = now;
      } else if (now - state.eyeOpenStart >= 2000) {
        haltAlarm();
        if (redFlash) redFlash.classList.remove("active");
        state.eyeOpenStart = null;
      }
    } else {
      state.eyeOpenStart = null;
    }
  }

  if (state.closedFrames >= FRAME_THRESH) {
    if (state.driverStatus !== "DROWSY") {
      state.alertCount++;
      fireAlarm();
      const entry = {
        num: state.alertCount,
        time: nowStr(),
        ear: state.ear,
        dur: state.closureDur,
      };
      state.alertLog.unshift(entry);
      if (state.alertLog.length > 10) state.alertLog.pop();
      drawLog();
      saveToLocalStorage(entry);
    }
    state.driverStatus = "DROWSY";
    if (state.closureDur > state.longestClose)
      state.longestClose = state.closureDur;
  } else {
    state.driverStatus = "AWAKE";
  }

  paint();
}

async function startCamera(mesh) {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: "user" },
    });
    video.srcObject = stream;
    video.addEventListener("loadedmetadata", () => {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      setEl("pillText", "MONITORING ACTIVE");
      frameLoop(mesh);
    });
    video.play().catch(() => {});
  } catch (err) {
    if (camErr) {
      camErr.textContent =
        "Camera access denied. Allow camera permission and refresh.";
      camErr.style.display = "block";
    }
    setEl("pillText", "CAM ERROR");
  }
}

async function frameLoop(mesh) {
  if (video.readyState >= 2) {
    try {
      await mesh.send({ image: video });
    } catch (_) {}
  }
  requestAnimationFrame(() => frameLoop(mesh));
}

function waitForFaceMesh(retries) {
  if (typeof FaceMesh !== "undefined") {
    const mesh = new FaceMesh({
      locateFile: (f) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/${f}`,
    });
    mesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: false,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    mesh.onResults(handleFrame);
    startCamera(mesh);
    return;
  }
  if (retries <= 0) {
    if (camErr) {
      camErr.textContent =
        "MediaPipe failed to load. Check internet and refresh.";
      camErr.style.display = "block";
    }
    return;
  }
  setTimeout(() => waitForFaceMesh(retries - 1), 500);
}

setInterval(() => {
  const el = $("uptime");
  if (el) el.textContent = fmtUptime((Date.now() - state.sessionStart) / 1000);
}, 1000);

window.addEventListener("DOMContentLoaded", () => {
  waitForFaceMesh(20);
});
