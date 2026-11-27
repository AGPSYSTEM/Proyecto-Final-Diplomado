import { useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { Camera, CameraOff, Hand } from "lucide-react";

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

  const [cameraOn, setCameraOn] = useState(false);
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
    gestureRotationRef.current.active = false;
    setCameraOn(false);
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
        "El navegador bloqueó la cámara porque esta URL es HTTP (contexto no seguro). Abre Chrome con el flag de origen seguro o usa HTTPS en producción."
      );
      return;
    }

    try {
      setStatusMsg("Iniciando cámara y cargando IA gestual MediaPipe...");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 360, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm"
        );
        landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
      }

      setCameraOn(true);
      setStatusMsg("Tracking gestual activo (21 landmarks · 30 FPS)");
      onGestureLabel("Cámara Gestual Lista");
      detectLoop();
    } catch (err) {
      stopCamera();
      setErrorMsg(`No se pudo activar la cámara: ${err.message}`);
    }
  }

  function detectLoop() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;

    if (!video || !canvas || !landmarker || !streamRef.current) return;

    if (video.readyState >= 2) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const nowMs = performance.now();
      const result = landmarker.detectForVideo(video, nowMs);
      const hands = result.landmarks || [];

      // Dibujar esqueleto holográfico de cada mano detectada
      hands.forEach((lm) => {
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 2.4;
        for (const [a, b] of HAND_CONNECTIONS) {
          ctx.beginPath();
          ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
          ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
          ctx.stroke();
        }
        for (const pt of lm) {
          ctx.fillStyle = "#34d399";
          ctx.beginPath();
          ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      if (hands.length === 2) {
        // Dos manos: separar/juntar las manos controla Exploded View y Zoom
        const palmDist = dist2D(hands[0][9], hands[1][9]);
        const normalized = Math.max(0, Math.min(1, (palmDist - 0.16) / 0.44));
        onExplodeChange(normalized);
        onZoomChange(0.25 + normalized * 0.65);
        gestureRotationRef.current.active = true;
        onGestureLabel(`2 Manos · Despiece 3D (${Math.round(normalized * 100)}%)`);
        setAirCursor({ visible: false, x: 0, y: 0, pinching: false });
        lastPinchPosRef.current = null;
      } else if (hands.length === 1) {
        const lm = hands[0];
        const pinchDist = dist2D(lm[4], lm[8]);
        const isPinching = pinchDist < 0.055;
        const fingers = countExtendedFingers(lm);

        // Coordenadas espejo para el cursor aéreo
        const cursorX = (1 - lm[8].x) * window.innerWidth;
        const cursorY = lm[8].y * window.innerHeight;
        setAirCursor({ visible: true, x: cursorX, y: cursorY, pinching: isPinching });

        if (isPinching) {
          gestureRotationRef.current.active = true;
          onGestureLabel("Pellizco · Rotando Holograma 3D");
          if (lastPinchPosRef.current) {
            const dx = (1 - lm[8].x) - lastPinchPosRef.current.x;
            const dy = lm[8].y - lastPinchPosRef.current.y;
            gestureRotationRef.current.y += dx * 5.2;
            gestureRotationRef.current.x = Math.max(
              -0.75,
              Math.min(0.75, gestureRotationRef.current.x + dy * 3.8)
            );
          } else if (nowMs - lastClickTimeRef.current > 900) {
            // Si el pellizco inicia sobre un botón interactivo, disparar clic aéreo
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
          if (fingers >= 5 && nowMs - lastScanTimeRef.current > 3500) {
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
            <button type="button" className="btn btn-holo btn-sm" onClick={startCamera}>
              <Camera size={14} />
              <span>Activar cámara gestual</span>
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
            tu demostración en vivo sobre HTTP, abre Chrome con:<br />
            <code>google-chrome --unsafely-treat-insecure-origin-as-secure={originUrl} {originUrl}</code>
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
