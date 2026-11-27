import { useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { Camera, CameraOff, Hand } from "lucide-react";

const MEDIAPIPE_WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function countExtendedFingers(lm) {
  const pairs = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ];
  let extended = 0;
  for (const [tip, pip] of pairs) {
    if (lm[tip].y < lm[pip].y - 0.02) extended += 1;
  }
  if (Math.abs(lm[4].x - lm[2].x) > 0.05) extended += 1;
  return extended;
}

export default function HandGestureController({
  gestureRotationRef,
  onExplodeChange,
  onZoomChange,
  onTriggerScan,
  onGestureLabel,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const lastPinchPosRef = useRef(null);
  const lastScanTimeRef = useRef(0);
  const lastClickTimeRef = useRef(0);
  const lastVideoTimeRef = useRef(-1);
  const lastTimestampMsRef = useRef(0);

  const [cameraOn, setCameraOn] = useState(false);
  const [starting, setStarting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("Cámara inactiva · Control por mouse/táctil activo");
  const [errorMsg, setErrorMsg] = useState("");
  const [airCursor, setAirCursor] = useState({ visible: false, x: 0, y: 0, pinching: false });

  const isSecure = typeof window !== "undefined" && window.isSecureContext;
  const originUrl = typeof window !== "undefined" ? window.location.origin : "";

  function stopCamera() {
    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    gestureRotationRef.current.active = false;
    lastVideoTimeRef.current = -1;
    setCameraOn(false);
    setStarting(false);
    setAirCursor({ visible: false, x: 0, y: 0, pinching: false });
    setStatusMsg("Cámara detenida · Control por mouse/táctil activo");
    onGestureLabel("Modo Mouse / Táctil");
  }

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  async function startCamera() {
    setErrorMsg("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(
        "Chrome bloqueó la cámara porque esta URL es HTTP. Usa el comando con --user-data-dir y --unsafely-treat-insecure-origin-as-secure indicado abajo (sin cerrar tus otras pestañas)."
      );
      return;
    }

    setStarting(true);
    try {
      setStatusMsg("Solicitando acceso a cámara web...");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await new Promise((resolve) => {
          if (video.readyState >= 1) {
            resolve();
          } else {
            video.onloadedmetadata = () => resolve();
          }
        });
        await video.play();
      }

      setCameraOn(true);
      setStatusMsg("Cargando modelo IA MediaPipe Hands (0.10.35)...");

      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
        try {
          landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: "GPU" },
            runningMode: "VIDEO",
            numHands: 2,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
        } catch {
          landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: "CPU" },
            runningMode: "VIDEO",
            numHands: 2,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
        }
      }

      setStarting(false);
      setStatusMsg("Tracking gestual activo (21 landmarks · 30 FPS)");
      onGestureLabel("Cámara Gestual Lista · Muestra tu mano");
      detectLoop();
    } catch (err) {
      stopCamera();
      setErrorMsg(`No se pudo activar la cámara gestual: ${err.message || err}`);
    }
  }

  function detectLoop() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;

    if (!video || !canvas || !landmarker || !streamRef.current) return;

    if (
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0 &&
      video.currentTime !== lastVideoTimeRef.current
    ) {
      lastVideoTimeRef.current = video.currentTime;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const nowMs = Math.max(Math.round(performance.now()), lastTimestampMsRef.current + 1);
      lastTimestampMsRef.current = nowMs;

      let hands = [];
      try {
        const result = landmarker.detectForVideo(video, nowMs);
        hands = result.landmarks || [];
      } catch (err) {
        console.warn("Frame gestual omitido:", err);
      }

      // Dibujar esqueleto holográfico de cada mano detectada
      hands.forEach((lm) => {
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 2.6;
        for (const [a, b] of HAND_CONNECTIONS) {
          ctx.beginPath();
          ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
          ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
          ctx.stroke();
        }
        for (const pt of lm) {
          ctx.fillStyle = "#34d399";
          ctx.beginPath();
          ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      if (hands.length === 2) {
        const palmDist = dist2D(hands[0][9], hands[1][9]);
        const normalized = Math.max(0, Math.min(1, (palmDist - 0.14) / 0.44));
        onExplodeChange(normalized);
        onZoomChange(0.25 + normalized * 0.65);
        gestureRotationRef.current.active = true;
        onGestureLabel(`2 Manos · Despiece 3D (${Math.round(normalized * 100)}%)`);
        setAirCursor({ visible: false, x: 0, y: 0, pinching: false });
        lastPinchPosRef.current = null;
      } else if (hands.length === 1) {
        const lm = hands[0];
        const pinchDist = dist2D(lm[4], lm[8]);
        const isPinching = pinchDist < 0.062;
        const fingers = countExtendedFingers(lm);

        const cursorX = (1 - lm[8].x) * window.innerWidth;
        const cursorY = lm[8].y * window.innerHeight;
        setAirCursor({ visible: true, x: cursorX, y: cursorY, pinching: isPinching });

        if (isPinching) {
          gestureRotationRef.current.active = true;
          onGestureLabel("Pellizco · Rotando Holograma 3D");
          if (lastPinchPosRef.current) {
            const dx = (1 - lm[8].x) - lastPinchPosRef.current.x;
            const dy = lm[8].y - lastPinchPosRef.current.y;
            gestureRotationRef.current.y += dx * 5.6;
            gestureRotationRef.current.x = Math.max(
              -0.75,
              Math.min(0.75, gestureRotationRef.current.x + dy * 4.0)
            );
          } else if (nowMs - lastClickTimeRef.current > 850) {
            const el = document.elementFromPoint(cursorX, cursorY);
            const clickable = el?.closest?.("[data-air-clickable='true'], button");
            if (clickable && !clickable.disabled) {
              clickable.click();
              lastClickTimeRef.current = nowMs;
            }
          }
          lastPinchPosRef.current = { x: 1 - lm[8].x, y: lm[8].y };
        } else {
          lastPinchPosRef.current = null;
          gestureRotationRef.current.active = false;
          if (fingers >= 5 && nowMs - lastScanTimeRef.current > 3200) {
            lastScanTimeRef.current = nowMs;
            onTriggerScan();
            onGestureLabel("Palma Abierta · Escaneo Holográfico");
          } else {
            onGestureLabel("Puntero Aéreo Activo");
          }
        }
      } else {
        lastPinchPosRef.current = null;
        gestureRotationRef.current.active = false;
        setAirCursor({ visible: false, x: 0, y: 0, pinching: false });
        onGestureLabel("Cámara Lista · Muestra tu mano");
      }
    }

    rafRef.current = requestAnimationFrame(detectLoop);
  }

  return (
    <>
      {airCursor.visible && (
        <div
          className={`air-cursor ${airCursor.pinching ? "pinching" : ""}`}
          style={{ left: `${airCursor.x}px`, top: `${airCursor.y}px` }}
        />
      )}

      <section className="gesture-card">
        <div className="gesture-head">
          <h2 className="panel-title">
            <Hand size={17} />
            <span>Control Gestual por Cámara (EGG Vision)</span>
          </h2>
          {cameraOn ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={stopCamera}>
              <CameraOff size={14} />
              <span>Apagar cámara</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-holo btn-sm"
              onClick={startCamera}
              disabled={starting}
            >
              <Camera size={14} />
              <span>{starting ? "Iniciando..." : "Activar cámara gestual"}</span>
            </button>
          )}
        </div>

        <div className="gesture-video-box">
          <video ref={videoRef} className="gesture-video" playsInline muted />
          <canvas ref={canvasRef} className="gesture-overlay-canvas" />
          {!cameraOn && (
            <div className="gesture-placeholder">
              <Camera size={28} />
              <span>{statusMsg}</span>
            </div>
          )}
        </div>

        {!isSecure && !cameraOn && (
          <div className="http-cam-notice">
            <strong>Nota HTTP del ALB:</strong> Chrome exige HTTPS para habilitar la cámara web. Para
            tu demostración en vivo (sin cerrar tus otras pestañas), abre una ventana dedicada con:<br />
            <code>google-chrome --user-data-dir="$HOME/.config/chrome-egg-lab" --unsafely-treat-insecure-origin-as-secure="{originUrl}" "{originUrl}"</code>
          </div>
        )}

        {errorMsg && <p className="feedback-err">{errorMsg}</p>}

        <div className="gesture-legend">
          <div className="gesture-item">
            <strong>Pellizco (Pulgar + Índice)</strong>
            Rotar holograma 3D en el aire o clic en botones
          </div>
          <div className="gesture-item">
            <strong>2 Manos (Separar / Juntar)</strong>
            Vista explotada de módulos 3D y zoom
          </div>
          <div className="gesture-item">
            <strong>Señalar con Índice</strong>
            Mover el cursor holográfico aéreo
          </div>
          <div className="gesture-item">
            <strong>Palma Abierta (5 dedos)</strong>
            Activar onda de escaneo biométrico
          </div>
        </div>
      </section>
    </>
  );
}
