import { useEffect, useRef } from "react";
import * as THREE from "three";

const MODULE_OFFSETS = {
  cloud_uplink: new THREE.Vector3(0, 1.35, 0),
  optical_array: new THREE.Vector3(0, 0.72, 0.45),
  neural_core: new THREE.Vector3(0, 0.35, 1.05),
  chassis_frame: new THREE.Vector3(0, 0, -0.35),
  fusion_cell: new THREE.Vector3(0, -0.45, 0.95),
  motor_actuators_left: new THREE.Vector3(-1.15, 0.1, 0.25),
  motor_actuators_right: new THREE.Vector3(1.15, 0.1, 0.25),
};

export default function HologramCanvas3D({
  robot,
  selectedModule,
  onSelectModule,
  explode,
  zoom,
  wireframeMode,
  scanPulse,
  gestureRotationRef,
  activeGestureLabel,
}) {
  const mountRef = useRef(null);
  const stateRef = useRef({
    explode,
    zoom,
    wireframeMode,
    selectedModule,
    holoColor: robot?.holo_color || "#00f0ff",
    scanProgress: -1,
    manualRotX: 0.1,
    manualRotY: 0,
    isDragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    stateRef.current.explode = explode;
    stateRef.current.zoom = zoom;
    stateRef.current.wireframeMode = wireframeMode;
    stateRef.current.selectedModule = selectedModule;
    stateRef.current.holoColor = robot?.holo_color || "#00f0ff";
  }, [explode, zoom, wireframeMode, selectedModule, robot]);

  useEffect(() => {
    if (scanPulse > 0) {
      stateRef.current.scanProgress = 0;
    }
  }, [scanPulse]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.45, 6.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0x88e8ff, 0.9);
    scene.add(ambient);
    const keyLight = new THREE.PointLight(0x00f0ff, 2.6, 20);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x38bdf8, 1.8, 18);
    rimLight.position.set(-4, -2, -4);
    scene.add(rimLight);

    // Hologram base platform & orbital rings
    const baseGroup = new THREE.Group();
    baseGroup.position.y = -2.05;
    scene.add(baseGroup);

    const ringGeo1 = new THREE.RingGeometry(1.75, 1.82, 64);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2;
    baseGroup.add(ring1);

    const ringGeo2 = new THREE.RingGeometry(2.15, 2.18, 64);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = Math.PI / 2;
    baseGroup.add(ring2);

    const gridHelper = new THREE.PolarGridHelper(2.2, 12, 6, 48, 0x00f0ff, 0x0c4a6e);
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.28;
    baseGroup.add(gridHelper);

    // Android Root Group
    const androidGroup = new THREE.Group();
    scene.add(androidGroup);

    const moduleMeshes = [];
    const moduleGroups = {};

    function makeHoloMaterial(hexColor, opacity = 0.32, isWire = false) {
      return new THREE.MeshPhongMaterial({
        color: hexColor,
        emissive: hexColor,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity,
        wireframe: isWire,
        shininess: 110,
      });
    }

    function registerModule(group, moduleKey, basePos) {
      group.position.copy(basePos);
      group.userData = { moduleKey, basePos: basePos.clone() };
      group.traverse((child) => {
        if (child.isMesh) {
          child.userData.moduleKey = moduleKey;
          moduleMeshes.push(child);
        }
      });
      androidGroup.add(group);
      return group;
    }

    // 1. CLOUD UPLINK (Halo & Orbital Nodes above head)
    const cloudGroup = new THREE.Group();
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.025, 16, 48),
      makeHoloMaterial(0x38bdf8, 0.85, false)
    );
    halo.rotation.x = Math.PI / 2;
    cloudGroup.add(halo);
    for (let i = 0; i < 4; i += 1) {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.08),
        makeHoloMaterial(0x00f0ff, 0.9, false)
      );
      const angle = (i * Math.PI) / 2;
      orb.position.set(Math.cos(angle) * 0.68, 0, Math.sin(angle) * 0.68);
      cloudGroup.add(orb);
    }
    moduleGroups.cloud_uplink = registerModule(cloudGroup, "cloud_uplink", new THREE.Vector3(0, 1.85, 0));

    // 2. OPTICAL ARRAY (Head + Glowing Visor)
    const headGroup = new THREE.Group();
    const cranium = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.56, 2),
      makeHoloMaterial(0x00f0ff, 0.26, true)
    );
    headGroup.add(cranium);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.19, 0.24),
      makeHoloMaterial(0x34d399, 0.88, false)
    );
    visor.position.set(0, 0.04, 0.44);
    headGroup.add(visor);
    moduleGroups.optical_array = registerModule(headGroup, "optical_array", new THREE.Vector3(0, 1.15, 0));

    // 3. NEURAL CORE (Glowing Quantum Sphere inside chest/neck)
    const neuralGroup = new THREE.Group();
    const coreSphere = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 1),
      makeHoloMaterial(0x00f0ff, 0.92, false)
    );
    neuralGroup.add(coreSphere);
    const coreShell = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.42, 0.022, 64, 8),
      makeHoloMaterial(0x7dd3fc, 0.55, false)
    );
    neuralGroup.add(coreShell);
    moduleGroups.neural_core = registerModule(neuralGroup, "neural_core", new THREE.Vector3(0, 0.35, 0.16));

    // 4. CHASSIS FRAME (Thorax & Shoulders)
    const chassisGroup = new THREE.Group();
    const torsoOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.46, 1.38, 8, 1, false),
      makeHoloMaterial(0x00f0ff, 0.22, true)
    );
    chassisGroup.add(torsoOuter);
    const torsoSolid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.42, 1.28, 8),
      makeHoloMaterial(0x0284c7, 0.24, false)
    );
    chassisGroup.add(torsoSolid);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.04, 12, 32),
      makeHoloMaterial(0x00f0ff, 0.72, false)
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.68;
    chassisGroup.add(collar);
    moduleGroups.chassis_frame = registerModule(chassisGroup, "chassis_frame", new THREE.Vector3(0, 0.02, 0));

    // 5. FUSION CELL (Lower Core Energy Reactor)
    const fusionGroup = new THREE.Group();
    const cellCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.58, 12),
      makeHoloMaterial(0xf59e0b, 0.78, false)
    );
    fusionGroup.add(cellCyl);
    const cellRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.028, 12, 32),
      makeHoloMaterial(0xfbbf24, 0.85, false)
    );
    cellRing.rotation.x = Math.PI / 2;
    fusionGroup.add(cellRing);
    moduleGroups.fusion_cell = registerModule(fusionGroup, "fusion_cell", new THREE.Vector3(0, -1.02, 0));

    // 6. MOTOR ACTUATORS (Left & Right Robotic Arms)
    const buildArm = (sideSign) => {
      const arm = new THREE.Group();
      const shoulder = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 16),
        makeHoloMaterial(0x00f0ff, 0.52, false)
      );
      shoulder.position.y = 0.45;
      arm.add(shoulder);
      const upper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.11, 0.82, 8),
        makeHoloMaterial(0x38bdf8, 0.34, true)
      );
      upper.position.y = -0.05;
      arm.add(upper);
      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.09, 0.75, 8),
        makeHoloMaterial(0x00f0ff, 0.4, false)
      );
      forearm.position.set(sideSign * 0.08, -0.78, 0.18);
      forearm.rotation.x = -0.35;
      arm.add(forearm);
      return arm;
    };

    moduleGroups.motor_actuators_left = registerModule(
      buildArm(-1),
      "motor_actuators",
      new THREE.Vector3(-0.98, 0.12, 0)
    );
    moduleGroups.motor_actuators_right = registerModule(
      buildArm(1),
      "motor_actuators",
      new THREE.Vector3(0.98, 0.12, 0)
    );

    // Floating holographic particles
    const particleCount = 140;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const r = 1.6 + Math.random() * 2.2;
      const theta = Math.random() * Math.PI * 2;
      pPositions[i * 3] = Math.cos(theta) * r;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 4.4;
      pPositions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x00f0ff,
      size: 0.045,
      transparent: true,
      opacity: 0.65,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Vertical holographic scan wave plane
    const scanRing = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 2.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    scanRing.rotation.x = Math.PI / 2;
    scene.add(scanRing);

    // Raycaster for clicking 3D modules directly
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function handlePointerDown(e) {
      stateRef.current.isDragging = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
    }

    function handlePointerMove(e) {
      if (!stateRef.current.isDragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      stateRef.current.manualRotY += dx * 0.01;
      stateRef.current.manualRotX = Math.max(
        -0.75,
        Math.min(0.75, stateRef.current.manualRotX + dy * 0.008)
      );
    }

    function handlePointerUp(e) {
      const moved =
        Math.abs(e.clientX - stateRef.current.lastX) +
        Math.abs(e.clientY - stateRef.current.lastY);
      stateRef.current.isDragging = false;
      if (moved < 5) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(moduleMeshes, false);
        if (hits.length > 0 && hits[0].object.userData.moduleKey) {
          onSelectModule(hits[0].object.userData.moduleKey);
        }
      }
    }

    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);

    function handleResize() {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener("resize", handleResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    function animate() {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const st = stateRef.current;

      // Apply base color & highlight selected module
      const baseColor = new THREE.Color(st.holoColor);
      const selectedColor = new THREE.Color("#fbbf24");
      keyLight.color.copy(baseColor);
      pMat.color.copy(baseColor);
      ringMat1.color.copy(baseColor);

      moduleMeshes.forEach((mesh) => {
        const isSelected = mesh.userData.moduleKey === st.selectedModule;
        if (st.wireframeMode === "wireframe") {
          mesh.material.wireframe = true;
          mesh.material.opacity = isSelected ? 0.92 : 0.45;
        } else if (st.wireframeMode === "xray") {
          mesh.material.wireframe = false;
          mesh.material.opacity = isSelected ? 0.85 : 0.2;
        } else {
          mesh.material.wireframe = mesh.geometry.type === "IcosahedronGeometry" || mesh.geometry.type === "CylinderGeometry" && mesh.material.opacity < 0.25;
          mesh.material.opacity = isSelected ? 0.9 : 0.42;
        }
        mesh.material.emissive.copy(isSelected ? selectedColor : baseColor);
        mesh.material.emissiveIntensity = isSelected ? 0.78 + Math.sin(t * 5) * 0.18 : 0.42;
      });

      // Combine gentle auto-rotation + manual mouse drag + webcam hand gesture rotation
      const gRot = gestureRotationRef?.current || { x: 0, y: 0, active: false };
      const targetRotY = st.manualRotY + gRot.y + (gRot.active || st.isDragging ? 0 : t * 0.28);
      const targetRotX = Math.max(-0.85, Math.min(0.85, st.manualRotX + gRot.x));

      androidGroup.rotation.y += (targetRotY - androidGroup.rotation.y) * 0.12;
      androidGroup.rotation.x += (targetRotX - androidGroup.rotation.x) * 0.12;
      androidGroup.position.y = Math.sin(t * 1.6) * 0.08;

      // Smooth Exploded View interpolation
      Object.entries(moduleGroups).forEach(([key, grp]) => {
        const offset = MODULE_OFFSETS[key] || new THREE.Vector3();
        const target = grp.userData.basePos.clone().addScaledVector(offset, st.explode);
        grp.position.lerp(target, 0.12);
      });

      // Rotate inner neural core & halo continuously
      coreShell.rotation.x = t * 0.9;
      coreShell.rotation.y = t * 1.2;
      cloudGroup.rotation.y = -t * 0.65;
      ring1.rotation.z = t * 0.22;
      ring2.rotation.z = -t * 0.16;
      particles.rotation.y = t * 0.06;

      // Camera zoom interpolation
      const targetZ = 7.4 - st.zoom * 3.1;
      camera.position.z += (targetZ - camera.position.z) * 0.1;

      // Holographic diagnostic scan wave
      if (st.scanProgress >= 0) {
        st.scanProgress += 0.018;
        scanRing.position.y = -2.0 + st.scanProgress * 4.4;
        scanRing.material.opacity = Math.sin(st.scanProgress * Math.PI) * 0.75;
        if (st.scanProgress >= 1) {
          st.scanProgress = -1;
          scanRing.material.opacity = 0;
        }
      }

      renderer.render(scene, camera);
    }

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      domEl.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
    };
  }, [onSelectModule, gestureRotationRef]);

  return (
    <div className="holo-viewport">
      <span className="hud-corner tl" />
      <span className="hud-corner tr" />
      <span className="hud-corner bl" />
      <span className="hud-corner br" />

      <div className="holo-telemetry-overlay">
        <span>PROTOTIPO: {robot?.code || "FRK-01"} · {robot?.name || "Franky Andrade"}</span>
        <span>DESPIECE 3D: {Math.round(explode * 100)}% · ZOOM: {Math.round(zoom * 100)}%</span>
        <span>ENERGÍA GLOBAL: {robot?.energy ?? 96}% · ESTADO: {robot?.status || "Operativo"}</span>
      </div>

      <div className="holo-gesture-pill">
        <span>{activeGestureLabel}</span>
      </div>

      <div ref={mountRef} className="holo-canvas" />
    </div>
  );
}
