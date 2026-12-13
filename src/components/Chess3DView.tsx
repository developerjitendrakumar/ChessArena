import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Chess } from 'chess.js';
import { ChevronDown, ChevronUp, Camera } from 'lucide-react';
import { resolveBoardTheme, type BoardThemeDefinition } from '../utils/boardThemes';
import { useAppStore } from '../store';

export type CameraPreset3D = 'classic' | 'broadcast' | 'top' | 'dramatic';

interface Chess3DViewProps {
  chess: Chess | null;
  onMakeMove: (move: { from: string; to: string; promotion?: string }) => void;
  isFlipped: boolean;
  boardStyle: string;
  interactive?: boolean;
  lastMove?: { from: string; to: string } | null;
  hintSquares?: { from?: string; to?: string } | null;
}

const CAMERA_PRESETS: { id: CameraPreset3D; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'top', label: 'Top-Down' },
  { id: 'dramatic', label: 'Dramatic' },
];

// Reusable module-scope math helpers (zero GC inside animation loop)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3(0, 0, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getCameraCoords(preset: CameraPreset3D, isFlipped: boolean, out: THREE.Vector3): THREE.Vector3 {
  const dir = isFlipped ? -1 : 1;
  switch (preset) {
    case 'broadcast':
      return out.set(4.8 * dir, 9.2, 9.2 * dir);
    case 'top':
      return out.set(0, 13.6, 1.15 * dir);
    case 'dramatic':
      return out.set(0, 5.8, 12.2 * dir);
    case 'classic':
    default:
      return out.set(0, 10.4, 9.9 * dir);
  }
}

function squareToWorld(square: string): { x: number; z: number } {
  const file = square.charCodeAt(0) - 97; // a=0..h=7
  const rank = 8 - parseInt(square[1], 10); // 8=0..1=7
  return { x: file - 3.5, z: rank - 3.5 };
}

function createProceduralSurfaceTexture(
  baseHex: number,
  woodGrain: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseHex);
  const r = Math.round(baseColor.r * 255);
  const g = Math.round(baseColor.g * 255);
  const b = Math.round(baseColor.b * 255);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  if (woodGrain) {
    // Layered subtle wood grain fibers
    for (let i = 0; i < 65; i++) {
      const y = (i / 65) * size;
      const dark = i % 2 === 0;
      ctx.strokeStyle = dark ? 'rgba(20, 10, 4, 0.085)' : 'rgba(255, 240, 215, 0.05)';
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        const wave = Math.sin((x / size) * Math.PI * 2 + i * 0.4) * 3.5;
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  } else {
    // Subtle veined marble/stone striations
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,15,18,0.06)';
      ctx.lineWidth = 0.8 + (i % 2) * 0.7;
      ctx.beginPath();
      let x = (i * 23) % size;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < size) {
        y += 28;
        x += Math.sin(y * 0.04 + i) * 14;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.16, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoordinateStripTexture(
  labels: string[],
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#D8B16A';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = canvas.width / labels.length;
  labels.forEach((lbl, idx) => {
    ctx.fillText(lbl, step * (idx + 0.5), canvas.height / 2);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

interface PieceGeometryCache {
  pawn: THREE.LatheGeometry;
  rookBody: THREE.LatheGeometry;
  rookMerlon: THREE.BoxGeometry;
  knightPedestal: THREE.LatheGeometry;
  knightHead: THREE.ExtrudeGeometry;
  bishopBody: THREE.LatheGeometry;
  bishopFinial: THREE.SphereGeometry;
  queenBody: THREE.LatheGeometry;
  queenOrb: THREE.SphereGeometry;
  queenSpike: THREE.ConeGeometry;
  kingBody: THREE.LatheGeometry;
  kingCrossV: THREE.BoxGeometry;
  kingCrossH: THREE.BoxGeometry;
  collarRing: THREE.TorusGeometry;
  dispose: () => void;
}

function createStauntonGeometries(): PieceGeometryCache {
  const lathe = (pts: [number, number][], segs = 26) =>
    new THREE.LatheGeometry(
      pts.map(([x, y]) => new THREE.Vector2(x, y)),
      segs
    );

  // Pawn: classic weighted Staunton curve (height ~0.82)
  const pawn = lathe([
    [0.0, 0.0],
    [0.33, 0.0],
    [0.34, 0.06],
    [0.29, 0.12],
    [0.22, 0.17],
    [0.14, 0.34],
    [0.12, 0.46],
    [0.19, 0.50],
    [0.13, 0.54],
    [0.17, 0.62],
    [0.18, 0.70],
    [0.12, 0.79],
    [0.0, 0.82],
  ]);

  // Rook: tower profile + crenellations (height ~0.95)
  const rookBody = lathe([
    [0.0, 0.0],
    [0.36, 0.0],
    [0.37, 0.07],
    [0.31, 0.14],
    [0.25, 0.21],
    [0.21, 0.48],
    [0.20, 0.68],
    [0.27, 0.75],
    [0.27, 0.87],
    [0.19, 0.87],
    [0.19, 0.81],
    [0.0, 0.81],
  ]);
  const rookMerlon = new THREE.BoxGeometry(0.11, 0.11, 0.08);

  // Knight: turned pedestal + extruded equine silhouette
  const knightPedestal = lathe([
    [0.0, 0.0],
    [0.36, 0.0],
    [0.37, 0.07],
    [0.31, 0.14],
    [0.24, 0.22],
    [0.21, 0.30],
    [0.0, 0.30],
  ]);

  const horseShape = new THREE.Shape();
  horseShape.moveTo(-0.14, 0.0);
  horseShape.lineTo(0.17, 0.0);
  horseShape.quadraticCurveTo(0.21, 0.18, 0.12, 0.34);
  horseShape.quadraticCurveTo(0.24, 0.42, 0.26, 0.48);
  horseShape.lineTo(0.20, 0.55); // muzzle
  horseShape.lineTo(0.06, 0.60); // bridge of nose
  horseShape.lineTo(0.05, 0.72); // ear tip
  horseShape.lineTo(-0.04, 0.64); // crown
  horseShape.quadraticCurveTo(-0.22, 0.54, -0.22, 0.30); // arched mane
  horseShape.quadraticCurveTo(-0.20, 0.12, -0.14, 0.0);
  const knightHead = new THREE.ExtrudeGeometry(horseShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  knightHead.center();

  // Bishop: graceful tapered stem + miter dome (height ~1.12)
  const bishopBody = lathe([
    [0.0, 0.0],
    [0.35, 0.0],
    [0.36, 0.07],
    [0.30, 0.14],
    [0.23, 0.20],
    [0.14, 0.48],
    [0.13, 0.62],
    [0.21, 0.66],
    [0.14, 0.70],
    [0.22, 0.84],
    [0.19, 0.96],
    [0.09, 1.05],
    [0.0, 1.07],
  ]);
  const bishopFinial = new THREE.SphereGeometry(0.065, 16, 16);

  // Queen: slender imperial column + flared coronet (height ~1.28)
  const queenBody = lathe([
    [0.0, 0.0],
    [0.38, 0.0],
    [0.39, 0.08],
    [0.32, 0.16],
    [0.25, 0.22],
    [0.15, 0.58],
    [0.14, 0.78],
    [0.24, 0.83],
    [0.16, 0.88],
    [0.25, 1.04],
    [0.28, 1.12],
    [0.18, 1.15],
    [0.0, 1.13],
  ]);
  const queenOrb = new THREE.SphereGeometry(0.075, 18, 18);
  const queenSpike = new THREE.ConeGeometry(0.042, 0.11, 8);

  // King: tallest Staunton silhouette + imperial crown + cross (height ~1.44)
  const kingBody = lathe([
    [0.0, 0.0],
    [0.40, 0.0],
    [0.41, 0.08],
    [0.34, 0.16],
    [0.27, 0.24],
    [0.17, 0.62],
    [0.16, 0.84],
    [0.26, 0.89],
    [0.18, 0.94],
    [0.25, 1.14],
    [0.27, 1.22],
    [0.15, 1.25],
    [0.0, 1.24],
  ]);
  const kingCrossV = new THREE.BoxGeometry(0.065, 0.22, 0.065);
  const kingCrossH = new THREE.BoxGeometry(0.18, 0.06, 0.065);
  const collarRing = new THREE.TorusGeometry(0.32, 0.018, 10, 28);

  return {
    pawn,
    rookBody,
    rookMerlon,
    knightPedestal,
    knightHead,
    bishopBody,
    bishopFinial,
    queenBody,
    queenOrb,
    queenSpike,
    kingBody,
    kingCrossV,
    kingCrossH,
    collarRing,
    dispose: () => {
      pawn.dispose();
      rookBody.dispose();
      rookMerlon.dispose();
      knightPedestal.dispose();
      knightHead.dispose();
      bishopBody.dispose();
      bishopFinial.dispose();
      queenBody.dispose();
      queenOrb.dispose();
      queenSpike.dispose();
      kingBody.dispose();
      kingCrossV.dispose();
      kingCrossH.dispose();
      collarRing.dispose();
    },
  };
}

function buildStauntonPiece(
  type: string,
  color: 'w' | 'b',
  geoms: PieceGeometryCache,
  bodyMat: THREE.Material,
  brassMat: THREE.Material,
  isSoftwareGl: boolean
): THREE.Group {
  const group = new THREE.Group();
  const cast = !isSoftwareGl;

  // Grounded bottom-center felt/brass accent ring
  const ring = new THREE.Mesh(geoms.collarRing, brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.025;
  group.add(ring);

  if (type === 'p') {
    const mesh = new THREE.Mesh(geoms.pawn, bodyMat);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  } else if (type === 'r') {
    const body = new THREE.Mesh(geoms.rookBody, bodyMat);
    body.castShadow = cast;
    body.receiveShadow = true;
    group.add(body);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const m = new THREE.Mesh(geoms.rookMerlon, bodyMat);
      m.position.set(Math.cos(angle) * 0.22, 0.91, Math.sin(angle) * 0.22);
      m.rotation.y = -angle;
      m.castShadow = cast;
      group.add(m);
    }
  } else if (type === 'n') {
    const ped = new THREE.Mesh(geoms.knightPedestal, bodyMat);
    ped.castShadow = cast;
    ped.receiveShadow = true;
    group.add(ped);
    const head = new THREE.Mesh(geoms.knightHead, bodyMat);
    head.position.set(0, 0.62, 0.02);
    // Rotate knight to face opponent side
    head.rotation.y = color === 'w' ? Math.PI / 2 : -Math.PI / 2;
    head.castShadow = cast;
    head.receiveShadow = true;
    group.add(head);
  } else if (type === 'b') {
    const body = new THREE.Mesh(geoms.bishopBody, bodyMat);
    body.castShadow = cast;
    body.receiveShadow = true;
    group.add(body);
    const fin = new THREE.Mesh(geoms.bishopFinial, brassMat);
    fin.position.y = 1.11;
    fin.castShadow = cast;
    group.add(fin);
  } else if (type === 'q') {
    const body = new THREE.Mesh(geoms.queenBody, bodyMat);
    body.castShadow = cast;
    body.receiveShadow = true;
    group.add(body);
    const orb = new THREE.Mesh(geoms.queenOrb, brassMat);
    orb.position.y = 1.22;
    orb.castShadow = cast;
    group.add(orb);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(geoms.queenSpike, brassMat);
      spike.position.set(Math.cos(angle) * 0.22, 1.15, Math.sin(angle) * 0.22);
      spike.castShadow = cast;
      group.add(spike);
    }
  } else if (type === 'k') {
    const body = new THREE.Mesh(geoms.kingBody, bodyMat);
    body.castShadow = cast;
    body.receiveShadow = true;
    group.add(body);
    const cv = new THREE.Mesh(geoms.kingCrossV, brassMat);
    cv.position.y = 1.35;
    cv.castShadow = cast;
    group.add(cv);
    const ch = new THREE.Mesh(geoms.kingCrossH, brassMat);
    ch.position.y = 1.38;
    ch.castShadow = cast;
    group.add(ch);
  }

  return group;
}

interface ActiveMoveAnim {
  mesh: THREE.Object3D;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  elapsed: number;
  duration: number;
}

export const Chess3DView: React.FC<Chess3DViewProps> = ({
  chess,
  onMakeMove,
  isFlipped,
  boardStyle,
  interactive = true,
  lastMove = null,
  hintSquares = null,
}) => {
  const { cameraPreset3D, setCustomization } = useAppStore();
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [validMoves, setValidMoves] = useState<{ to: string; capture: boolean }[]>([]);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const selectedSquareRef = useRef<string | null>(null);
  const validMovesRef = useRef<{ to: string; capture: boolean }[]>([]);
  useEffect(() => {
    selectedSquareRef.current = selectedSquare;
  }, [selectedSquare]);
  useEffect(() => {
    validMovesRef.current = validMoves;
  }, [validMoves]);

  // Persistent scene handles
  const sceneDataRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    boardGroup: THREE.Group;
    piecesGroup: THREE.Group;
    highlightsGroup: THREE.Group;
    geoms: PieceGeometryCache;
    whiteMat: THREE.MeshPhysicalMaterial;
    blackMat: THREE.MeshPhysicalMaterial;
    brassMat: THREE.MeshPhysicalMaterial;
    frameMat: THREE.MeshStandardMaterial;
    lightSqMat: THREE.MeshStandardMaterial;
    darkSqMat: THREE.MeshStandardMaterial;
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    animations: ActiveMoveAnim[];
    camTransitioning: boolean;
    prevBoardMap: Map<string, string>;
    requestRender: () => void;
    texturesToDispose: THREE.Texture[];
  } | null>(null);

  const propsRef = useRef({ chess, onMakeMove, isFlipped, interactive, cameraPreset3D });
  useEffect(() => {
    propsRef.current = { chess, onMakeMove, isFlipped, interactive, cameraPreset3D };
  }, [chess, onMakeMove, isFlipped, interactive, cameraPreset3D]);

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = mount.clientWidth || 580;
    const height = mount.clientHeight || 580;
    const initialTheme: BoardThemeDefinition = resolveBoardTheme(boardStyle);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialTheme.backdropHex);
    scene.fog = new THREE.FogExp2(initialTheme.backdropHex, 0.022);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    getCameraCoords(propsRef.current.cameraPreset3D, propsRef.current.isFlipped, camera.position);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    // Studio Environment Reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minPolarAngle = 0.08;
    controls.minDistance = 8.5;
    controls.maxDistance = 20;

    // 3-Point Warm Grandmaster Salon Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x261d17, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(7.5, 14, 9.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 36;
      const d = 7.2;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd8b16a, 0.55);
    rimLight.position.set(-9, 8, -10);
    scene.add(rimLight);

    // Materials
    const texturesToDispose: THREE.Texture[] = [];
    const lightTex = createProceduralSurfaceTexture(initialTheme.lightHex, initialTheme.woodGrain, maxAnisotropy);
    const darkTex = createProceduralSurfaceTexture(initialTheme.darkHex, initialTheme.woodGrain, maxAnisotropy);
    const frameTex = createProceduralSurfaceTexture(initialTheme.frameHex, true, maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    const filesTex = createCoordinateStripTexture(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], maxAnisotropy);
    const ranksTex = createCoordinateStripTexture(['8', '7', '6', '5', '4', '3', '2', '1'], maxAnisotropy);
    texturesToDispose.push(lightTex, darkTex, frameTex, shadowTex, filesTex, ranksTex);

    const frameMat = new THREE.MeshStandardMaterial({
      map: frameTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const lightSqMat = new THREE.MeshStandardMaterial({
      map: lightTex,
      roughness: 0.36,
      metalness: 0.04,
    });
    const darkSqMat = new THREE.MeshStandardMaterial({
      map: darkTex,
      roughness: 0.34,
      metalness: 0.06,
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: initialTheme.brassTrimHex,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.4,
    });
    const whiteMat = new THREE.MeshPhysicalMaterial({
      color: initialTheme.whitePieceHex,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const blackMat = new THREE.MeshPhysicalMaterial({
      color: initialTheme.blackPieceHex,
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    });

    // Contact shadow plane beneath the board
    const shadowPlaneGeo = new THREE.PlaneGeometry(13.5, 13.5);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.54;
    scene.add(shadowPlane);

    // Framed Board Assembly
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    // Outer mahogany/walnut bevel frame
    const outerFrameGeo = new THREE.BoxGeometry(9.3, 0.46, 9.3);
    const outerFrame = new THREE.Mesh(outerFrameGeo, frameMat);
    outerFrame.position.y = -0.28;
    outerFrame.receiveShadow = true;
    boardGroup.add(outerFrame);

    // Recessed brushed brass inlay trim border around the 8x8 playing field
    const trimGeo = new THREE.BoxGeometry(8.18, 0.12, 8.18);
    const trimMesh = new THREE.Mesh(trimGeo, brassMat);
    trimMesh.position.y = -0.04;
    trimMesh.receiveShadow = true;
    boardGroup.add(trimMesh);

    // Coordinate label strips on South & West borders
    const stripGeo = new THREE.PlaneGeometry(8.0, 0.42);
    const filesMat = new THREE.MeshBasicMaterial({
      map: filesTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const southStrip = new THREE.Mesh(stripGeo, filesMat);
    southStrip.rotation.x = -Math.PI / 2;
    southStrip.position.set(0, -0.045, 4.35);
    boardGroup.add(southStrip);

    const ranksMat = new THREE.MeshBasicMaterial({
      map: ranksTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const westStrip = new THREE.Mesh(stripGeo, ranksMat);
    westStrip.rotation.x = -Math.PI / 2;
    westStrip.rotation.z = Math.PI / 2;
    westStrip.position.set(-4.35, -0.045, 0);
    boardGroup.add(westStrip);

    // 64 Squares
    const squareGeo = new THREE.BoxGeometry(1, 0.08, 1);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const isLight = (r + c) % 2 === 0;
        const sqMesh = new THREE.Mesh(squareGeo, isLight ? lightSqMat : darkSqMat);
        sqMesh.position.set(c - 3.5, 0.01, r - 3.5);
        sqMesh.receiveShadow = true;
        sqMesh.userData = { squareName: `${String.fromCharCode(97 + c)}${8 - r}` };
        boardGroup.add(sqMesh);
      }
    }

    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);

    const highlightsGroup = new THREE.Group();
    scene.add(highlightsGroup);

    const geoms = createStauntonGeometries();

    // On-demand render scheduler with software-WebGL afterDraw pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 60);
            }
          };
          frameId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // Fallback below
      }
      frameId = window.setTimeout(cb, 60);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(clock.getDelta(), 0.08);
        const state = sceneDataRef.current;
        let keepAnimating = false;

        if (state) {
          // 1. Damped camera preset glide
          if (state.camTransitioning) {
            getCameraCoords(propsRef.current.cameraPreset3D, propsRef.current.isFlipped, _targetCamPos);
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, lambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, lambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, lambda, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, lambda, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, lambda, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, lambda, dt);
            if (camera.position.distanceTo(_targetCamPos) < 0.03) {
              camera.position.copy(_targetCamPos);
              controls.target.copy(_targetLookAt);
              state.camTransitioning = false;
            } else {
              keepAnimating = true;
            }
          }

          // 2. Parabolic piece move animations
          if (state.animations.length > 0) {
            const remaining: ActiveMoveAnim[] = [];
            for (const anim of state.animations) {
              anim.elapsed += dt;
              const t = Math.min(1, anim.elapsed / anim.duration);
              const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
              anim.mesh.position.x = THREE.MathUtils.lerp(anim.fromX, anim.toX, eased);
              anim.mesh.position.z = THREE.MathUtils.lerp(anim.fromZ, anim.toZ, eased);
              anim.mesh.position.y = 0.05 + Math.sin(t * Math.PI) * 0.58;
              if (t < 1) {
                remaining.push(anim);
              } else {
                anim.mesh.position.set(anim.toX, 0.05, anim.toZ);
              }
            }
            state.animations = remaining;
            if (remaining.length > 0) keepAnimating = true;
          }
        }

        const controlsChanged = controls.update();
        if (controlsChanged && !isSoftwareGl) {
          keepAnimating = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || keepAnimating) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const handleControlStart = () => {
      if (sceneDataRef.current) {
        sceneDataRef.current.camTransitioning = false;
      }
      requestRender();
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // WebGL Context Loss Safety
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    // Click-to-Move Raycasting (distinguish clean clicks from orbit drags)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!propsRef.current.interactive) return;
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) return; // User orbited camera

      const { chess: activeChess, onMakeMove: commitMove } = propsRef.current;
      if (!activeChess || activeChess.isGameOver()) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([piecesGroup, boardGroup], true);
      if (hits.length === 0) return;

      let clickedSquare: string | null = null;
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (obj.userData?.fromSquare) {
            clickedSquare = obj.userData.fromSquare;
            break;
          }
          if (obj.userData?.squareName) {
            clickedSquare = obj.userData.squareName;
            break;
          }
          obj = obj.parent;
        }
        if (clickedSquare) break;
      }

      if (!clickedSquare) return;

      const curSelected = selectedSquareRef.current;
      const curValid = validMovesRef.current;

      if (curSelected && curValid.some((m) => m.to === clickedSquare)) {
        const piece = activeChess.get(curSelected as any);
        const isPromo =
          piece?.type === 'p' &&
          ((piece.color === 'w' && clickedSquare[1] === '8') ||
            (piece.color === 'b' && clickedSquare[1] === '1'));
        commitMove({
          from: curSelected,
          to: clickedSquare,
          ...(isPromo ? { promotion: 'q' } : {}),
        });
        setSelectedSquare(null);
        setValidMoves([]);
        return;
      }

      if (curSelected === clickedSquare) {
        setSelectedSquare(null);
        setValidMoves([]);
        return;
      }

      const piece = activeChess.get(clickedSquare as any);
      if (piece && piece.color === activeChess.turn()) {
        const moves = activeChess.moves({ square: clickedSquare as any, verbose: true });
        setSelectedSquare(clickedSquare);
        setValidMoves(
          moves.map((m) => ({
            to: m.to,
            capture: Boolean(m.captured || (m.flags && (m.flags.includes('c') || m.flags.includes('e')))),
          }))
        );
      } else {
        setSelectedSquare(null);
        setValidMoves([]);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver for fluid container resizing
    const resizeObserver = new ResizeObserver(() => {
      if (!mount || disposed) return;
      const w = mount.clientWidth || 580;
      const h = mount.clientHeight || 580;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(mount);

    sceneDataRef.current = {
      scene,
      camera,
      renderer,
      controls,
      boardGroup,
      piecesGroup,
      highlightsGroup,
      geoms,
      whiteMat,
      blackMat,
      brassMat,
      frameMat,
      lightSqMat,
      darkSqMat,
      isSoftwareGl,
      maxAnisotropy,
      animations: [],
      camTransitioning: false,
      prevBoardMap: new Map(),
      requestRender,
      texturesToDispose,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      geoms.dispose();
      squareGeo.dispose();
      outerFrameGeo.dispose();
      trimGeo.dispose();
      stripGeo.dispose();
      shadowPlaneGeo.dispose();
      frameMat.dispose();
      lightSqMat.dispose();
      darkSqMat.dispose();
      brassMat.dispose();
      whiteMat.dispose();
      blackMat.dispose();
      filesMat.dispose();
      ranksMat.dispose();
      shadowPlaneMat.dispose();
      envTarget.dispose();
      texturesToDispose.forEach((t) => t.dispose());
      renderer.dispose();
      sceneDataRef.current = null;
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Synchronize board & piece PBR materials dynamically when theme changes
  useEffect(() => {
    const state = sceneDataRef.current;
    if (!state) return;

    const theme = resolveBoardTheme(boardStyle);
    state.scene.background = new THREE.Color(theme.backdropHex);
    state.scene.fog = new THREE.FogExp2(theme.backdropHex, 0.022);

    const newLightTex = createProceduralSurfaceTexture(theme.lightHex, theme.woodGrain, state.maxAnisotropy);
    const newDarkTex = createProceduralSurfaceTexture(theme.darkHex, theme.woodGrain, state.maxAnisotropy);
    const newFrameTex = createProceduralSurfaceTexture(theme.frameHex, true, state.maxAnisotropy);

    state.lightSqMat.map?.dispose();
    state.darkSqMat.map?.dispose();
    state.frameMat.map?.dispose();
    state.lightSqMat.map = newLightTex;
    state.darkSqMat.map = newDarkTex;
    state.frameMat.map = newFrameTex;
    state.lightSqMat.needsUpdate = true;
    state.darkSqMat.needsUpdate = true;
    state.frameMat.needsUpdate = true;

    state.brassMat.color.setHex(theme.brassTrimHex);
    state.whiteMat.color.setHex(theme.whitePieceHex);
    state.blackMat.color.setHex(theme.blackPieceHex);
    state.texturesToDispose.push(newLightTex, newDarkTex, newFrameTex);
    state.requestRender();
  }, [boardStyle]);

  // Trigger smooth damped camera transition when preset or orientation changes
  useEffect(() => {
    const state = sceneDataRef.current;
    if (!state) return;
    state.camTransitioning = true;
    state.requestRender();
  }, [cameraPreset3D, isFlipped]);

  const currentFen = chess?.fen() || '';

  // Rebuild pieces & highlights on FEN/selection changes with smooth move animations
  useEffect(() => {
    const state = sceneDataRef.current;
    if (!state || !chess) return;

    const { piecesGroup, highlightsGroup, geoms, whiteMat, blackMat, brassMat, isSoftwareGl } = state;

    // Clear old pieces & highlights cleanly
    while (piecesGroup.children.length > 0) {
      piecesGroup.remove(piecesGroup.children[0]);
    }
    while (highlightsGroup.children.length > 0) {
      const child = highlightsGroup.children[0] as THREE.Mesh;
      highlightsGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material && !Array.isArray(child.material)) child.material.dispose();
    }

    // Determine recent move for smooth animation
    const history = chess.history({ verbose: true });
    const latestVerbose = history.length > 0 ? history[history.length - 1] : null;
    const effectiveLastMove = lastMove || (latestVerbose ? { from: latestVerbose.from, to: latestVerbose.to } : null);

    // Build current board map to detect newly moved pieces
    const nextBoardMap = new Map<string, string>();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = board[r][c];
        if (sq) {
          const sqName = `${String.fromCharCode(97 + c)}${8 - r}`;
          nextBoardMap.set(sqName, `${sq.color}${sq.type}`);
        }
      }
    }

    // Detect if board actually stepped by a move from previous snapshot
    let animatedFrom: string | null = null;
    let animatedTo: string | null = null;
    if (
      state.prevBoardMap.size > 0 &&
      effectiveLastMove &&
      state.prevBoardMap.has(effectiveLastMove.from) &&
      !nextBoardMap.has(effectiveLastMove.from) &&
      nextBoardMap.has(effectiveLastMove.to)
    ) {
      animatedFrom = effectiveLastMove.from;
      animatedTo = effectiveLastMove.to;
    }
    state.prevBoardMap = nextBoardMap;
    state.animations = [];

    // Helper for flat square highlight overlays (offset Y >= 0.052 to prevent Z-fighting)
    const addSquareOverlay = (square: string, colorHex: number, opacity: number) => {
      const { x, z } = squareToWorld(square);
      const geo = new THREE.PlaneGeometry(0.96, 0.96);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.056, z);
      highlightsGroup.add(mesh);
    };

    // Highlight last move in warm brass
    if (effectiveLastMove) {
      addSquareOverlay(effectiveLastMove.from, 0xc99a49, 0.24);
      addSquareOverlay(effectiveLastMove.to, 0xc99a49, 0.36);
    }

    // Highlight puzzle hints if provided
    if (hintSquares?.from) addSquareOverlay(hintSquares.from, 0x2e8b57, 0.42);
    if (hintSquares?.to) addSquareOverlay(hintSquares.to, 0x2e8b57, 0.55);

    // Highlight selected square
    if (selectedSquare) {
      addSquareOverlay(selectedSquare, 0xe2b864, 0.48);
    }

    // Highlight valid move destinations
    for (const move of validMoves) {
      const { x, z } = squareToWorld(move.to);
      if (move.capture) {
        const ringGeo = new THREE.RingGeometry(0.34, 0.44, 28);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xd4523b,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.06, z);
        highlightsGroup.add(ring);
      } else {
        const dotGeo = new THREE.CircleGeometry(0.16, 22);
        const dotMat = new THREE.MeshBasicMaterial({
          color: 0xd8aa57,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(x, 0.06, z);
        highlightsGroup.add(dot);
      }
    }

    // Check indicator under checked king
    if (chess.inCheck()) {
      const turn = chess.turn();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = board[r][c];
          if (sq && sq.type === 'k' && sq.color === turn) {
            const kingSq = `${String.fromCharCode(97 + c)}${8 - r}`;
            addSquareOverlay(kingSq, 0xd4523b, 0.58);
          }
        }
      }
    }

    // Place Sculpted Staunton Pieces
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = board[r][c];
        if (!sq) continue;
        const squareName = `${String.fromCharCode(97 + c)}${8 - r}`;
        const { x, z } = squareToWorld(squareName);

        const pieceGroup = buildStauntonPiece(
          sq.type,
          sq.color,
          geoms,
          sq.color === 'w' ? whiteMat : blackMat,
          brassMat,
          isSoftwareGl
        );
        pieceGroup.userData = { fromSquare: squareName };

        if (animatedFrom && animatedTo && squareName === animatedTo) {
          const fromCoords = squareToWorld(animatedFrom);
          pieceGroup.position.set(fromCoords.x, 0.05, fromCoords.z);
          state.animations.push({
            mesh: pieceGroup,
            fromX: fromCoords.x,
            fromZ: fromCoords.z,
            toX: x,
            toZ: z,
            elapsed: 0,
            duration: 0.28,
          });
        } else {
          pieceGroup.position.set(x, 0.05, z);
        }

        piecesGroup.add(pieceGroup);
      }
    }

    state.requestRender();
  }, [currentFen, selectedSquare, validMoves, lastMove, hintSquares, chess]);

  // Clear local selection when FEN changes
  useEffect(() => {
    setSelectedSquare(null);
    setValidMoves([]);
  }, [currentFen]);

  return (
    <div className="relative w-full h-full min-h-[420px] flex items-center justify-center bg-[#14100D] rounded-xl overflow-hidden border border-border">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#14100D]/95 text-center p-6">
          <p className="font-display text-lg text-[#F5EFE6]">3D Graphics Context Paused</p>
          <p className="text-xs text-[#A89A8B] mt-1">Restoring WebGL renderer automatically...</p>
        </div>
      )}

      {/* Collapsible Bottom Camera Preset Dock (Zero side-panel occlusion, no backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1 px-2.5 py-0.5 rounded-t-md bg-[#1D1612]/95 border border-b-0 border-[#3A2E25] text-[11px] font-medium text-[#C9B9A6] hover:text-[#F5EFE6] flex items-center gap-1 transition-colors whitespace-nowrap"
        >
          <Camera className="w-3 h-3 text-[#C99A49]" />
          <span>{dockCollapsed ? 'Camera' : 'Hide'}</span>
          {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {!dockCollapsed && (
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#1D1612]/95 border border-[#3A2E25] shadow-lg">
            {CAMERA_PRESETS.map((preset) => {
              const active = cameraPreset3D === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setCustomization({ cameraPreset3D: preset.id })}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#C99A49] text-[#14100D] font-semibold'
                      : 'text-[#C9B9A6] hover:text-[#F5EFE6] hover:bg-[#2A211B]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
