"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Placed, RelEdge } from "@/lib/tree-layout";
import { initials } from "@/lib/utils";

export interface Tree3DHandle { zoomIn: () => void; zoomOut: () => void; fit: () => void; }
interface Props {
  placed: Placed[]; rels: RelEdge[]; selectedId: string | null;
  dimmed: Set<string>; onSelect: (id: string) => void; onFail: () => void;
}
const GEN_COLORS = ["#ffeec2", "#f3d98b", "#7dd3c8", "#a78bfa", "#f9a8d4", "#93c5fd", "#86efac"];

function glowTexture(inner = "rgba(255,250,230,1)", outer = "rgba(125,211,200,0)") {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.25, "rgba(190,242,255,0.55)"); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function labelSprite(name: string, sub: string, color: string) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 160;
  const x = c.getContext("2d")!;
  x.textAlign = "center";
  x.shadowColor = "rgba(0,10,25,0.95)"; x.shadowBlur = 14;
  x.fillStyle = "#fffaf0"; x.font = "700 44px Georgia, serif";
  const label = name.length > 24 ? name.slice(0, 23) + "…" : name;
  x.fillText(label, 256, 62);
  if (sub) { x.fillStyle = color; x.font = "34px system-ui, sans-serif"; x.fillText(sub, 256, 116); }
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(4.6, 1.44, 1);
  return sp;
}
function initialsSprite(name: string) {
  const c = document.createElement("canvas"); c.width = c.height = 160;
  const x = c.getContext("2d")!;
  x.beginPath(); x.arc(80, 80, 72, 0, Math.PI * 2);
  x.fillStyle = "rgba(8,25,48,0.92)"; x.fill();
  x.lineWidth = 5; x.strokeStyle = "rgba(255,238,194,0.95)"; x.stroke();
  x.fillStyle = "#fff7dd"; x.font = "700 56px Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(initials(name), 80, 84);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sp.scale.set(1.55, 1.55, 1);
  return sp;
}

/** Deterministic pseudo-random for stable scenery. */
function rng(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

const Tree3D = forwardRef<Tree3DHandle, Props>(function Tree3D({ placed, rels, selectedId, dimmed, onSelect, onFail }, ref) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<Tree3DHandle | null>(null);
  const stateRef = useRef({ selectedId, dimmed, onSelect });
  stateRef.current = { selectedId, dimmed, onSelect };
  const [hoverName, setHoverName] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useImperativeHandle(ref, () => ({
    zoomIn: () => apiRef.current?.zoomIn(),
    zoomOut: () => apiRef.current?.zoomOut(),
    fit: () => apiRef.current?.fit(),
  }), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch { onFail(); return; }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = Math.min(window.innerWidth, window.innerHeight) < 640;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2));
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a1c33, 0.011);
    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 600);
    const HOME = new THREE.Vector3(0, 8.5, 34);
    const TARGET = new THREE.Vector3(0, 8, 0);
    camera.position.copy(HOME);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(TARGET);
    controls.enableDamping = true; controls.dampingFactor = 0.06;
    controls.minDistance = 8; controls.maxDistance = 70;
    controls.maxPolarAngle = Math.PI * 0.54; controls.minPolarAngle = Math.PI * 0.12;
    controls.enablePan = true; controls.panSpeed = 0.6;
    controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.35;
    let idleTimer = 0;
    const wake = () => {
      controls.autoRotate = false;
      window.clearTimeout(idleTimer);
      if (!reduced) idleTimer = window.setTimeout(() => { controls.autoRotate = true; }, 9000);
    };
    controls.addEventListener("start", wake);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(d: T) => { disposables.push(d); return d; };

    /* ---------- Aurora sky dome ---------- */
    const skyMat = track(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vP; uniform float uTime;
        float hash(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
        void main(){
          vec3 d = normalize(vP);
          float h = clamp(d.y, -0.08, 1.0);
          vec3 col = mix(vec3(0.35,0.62,0.72), vec3(0.015,0.05,0.14), smoothstep(0.0,0.55,h));
          col = mix(col, vec3(0.01,0.02,0.07), smoothstep(0.45,1.0,h));
          // aurora ribbons
          float az = atan(d.x, d.z);
          for(int i=0;i<3;i++){
            float fi = float(i);
            float band = 0.34 + fi*0.16 + 0.10*sin(az*2.0 + uTime*0.07 + fi*1.7) + 0.05*sin(az*5.0 - uTime*0.11 + fi);
            float glow = exp(-pow((h-band)*7.5, 2.0));
            float rays = 0.65 + 0.35*sin(az*46.0 + sin(az*7.0+uTime*0.15)*3.0);
            vec3 ac = i==0 ? vec3(0.15,0.95,0.75) : i==1 ? vec3(0.2,0.6,1.0) : vec3(0.45,0.35,0.95);
            col += ac * glow * rays * 0.34 * smoothstep(0.02,0.2,h);
          }
          // stars
          vec3 cell = floor(d*220.0);
          float s = hash(cell);
          float star = smoothstep(0.997,1.0,s) * (0.6+0.4*sin(uTime*2.0+s*40.0));
          col += vec3(0.9,0.96,1.0) * star * smoothstep(0.05,0.35,h);
          gl_FragColor = vec4(col,1.0);
        }`,
    }));
    scene.add(new THREE.Mesh(track(new THREE.SphereGeometry(280, 32, 20)), skyMat));

    /* ---------- Sand desert with cursor ripples ---------- */
    const RIPPLES = 14;
    const sandMat = track(new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uRipples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector3(0, 0, -100)) },
      },
      vertexShader: `
        uniform float uTime; uniform vec3 uRipples[${RIPPLES}];
        varying vec3 vW; varying float vWave;
        float dune(vec2 p){
          return sin(p.x*0.055 + sin(p.y*0.04)*2.2)*1.15
               + sin(p.y*0.075 + p.x*0.02)*0.8
               + sin((p.x+p.y)*0.16)*0.28;
        }
        void main(){
          vec3 pos = position;
          vec4 wp = modelMatrix * vec4(pos,1.0);
          float distC = length(wp.xz);
          float amp = smoothstep(6.0, 42.0, distC);
          pos.y += dune(wp.xz) * amp;
          float wave = 0.0;
          for(int i=0;i<${RIPPLES};i++){
            float age = uTime - uRipples[i].z;
            if(age < 0.0 || age > 2.6) continue;
            float d = distance(wp.xz, uRipples[i].xy);
            float ring = exp(-pow(d - age*7.0, 2.0)*0.55) * exp(-age*1.5);
            wave += ring;
            pos.y += ring * 0.34 * sin(d*2.4 - age*9.0);
          }
          vWave = wave;
          vec4 world = modelMatrix * vec4(pos,1.0);
          vW = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        varying vec3 vW; varying float vWave; uniform float uTime;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){
          float d = length(vW.xz);
          vec3 near = vec3(0.78,0.86,0.92);
          vec3 far  = vec3(0.16,0.34,0.48);
          vec3 col = mix(near, far, smoothstep(8.0, 150.0, d));
          // trunk light pool
          col += vec3(0.55,0.95,0.9) * exp(-d*d*0.012) * 0.75;
          col += vec3(1.0,0.95,0.8) * exp(-d*d*0.09) * 0.8;
          // dune shading stripes
          col *= 0.94 + 0.06*sin(vW.x*0.55 + sin(vW.z*0.4)*3.0);
          // glittering grains
          vec2 cell = floor(vW.xz*14.0);
          float g = hash(cell);
          float sparkle = smoothstep(0.985,1.0,g) * (0.5+0.5*sin(uTime*3.0+g*60.0));
          col += vec3(0.9,0.98,1.0) * sparkle * exp(-d*0.03);
          // cursor wave glow
          col += vec3(0.45,0.95,0.9) * clamp(vWave,0.0,1.2) * 0.55;
          float fogF = 1.0 - exp(-d*0.011);
          col = mix(col, vec3(0.04,0.11,0.20), fogF*0.85);
          gl_FragColor = vec4(col,1.0);
        }`,
    }));
    const sand = new THREE.Mesh(track(new THREE.PlaneGeometry(420, 420, 150, 150)), sandMat);
    sand.rotation.x = -Math.PI / 2;
    scene.add(sand);

    /* ---------- Coordinate pillar of light ---------- */
    const pillarMat = track(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uTime: { value: 0 }, uBoost: { value: 1 } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv=uv; vN=normalize(normalMatrix*normal);
          vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz);
          gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        uniform float uTime; uniform float uBoost;
        void main(){
          float fres = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 1.6);
          float flow = 0.75 + 0.45*sin(vUv.y*46.0 - uTime*2.6 + sin(vUv.x*25.13)*2.0);
          float core = smoothstep(0.0,0.25,vUv.y)*smoothstep(1.0,0.72,vUv.y);
          vec3 col = mix(vec3(0.2,0.85,0.95), vec3(0.95,1.0,1.0), core*0.75);
          float a = (0.16 + fres*0.85) * flow * (0.35+core) * uBoost;
          gl_FragColor = vec4(col*a, a);
        }`,
    }));
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 0.85, 19, 40, 1, true)), pillarMat);
    pillar.position.y = 9.5;
    scene.add(pillar);
    const core = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.5, 0.28, 19, 20, 1, true)),
      track(new THREE.MeshBasicMaterial({ color: 0xf4feff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })),
    );
    core.position.y = 9.5;
    scene.add(core);
    const haloTex = track(glowTexture());
    const rootGlow = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })));
    rootGlow.scale.set(17, 8, 1); rootGlow.position.y = 1.1;
    scene.add(rootGlow);
    const crownGlow = rootGlow.clone();
    crownGlow.material = track(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    crownGlow.scale.set(26, 13, 1); crownGlow.position.y = 17.5;
    scene.add(crownGlow);

    /* ---------- Lightning canopy branches ---------- */
    const rand = rng(987654);
    const branchPts: number[] = []; const branchCols: number[] = [];
    const tipPts: THREE.Vector3[] = [];
    const cA = new THREE.Color(0xeaffff), cB = new THREE.Color(0x2dd4ee), cC = new THREE.Color(0x7dd3c8);
    const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number) => {
      const segs = 3;
      let p = from.clone(); const d = dir.clone();
      for (let i = 0; i < segs; i++) {
        d.x += (rand() - 0.5) * 0.55; d.z += (rand() - 0.5) * 0.55; d.y += (rand() - 0.42) * 0.3;
        d.normalize();
        const next = p.clone().addScaledVector(d, len / segs);
        branchPts.push(p.x, p.y, p.z, next.x, next.y, next.z);
        const col = depth > 2 ? cA : depth > 0 ? cB : cC;
        branchCols.push(col.r, col.g, col.b, col.r, col.g, col.b);
        p = next;
      }
      if (depth <= 0) { tipPts.push(p.clone()); return; }
      const kids = depth > 2 ? 3 : 2;
      for (let i = 0; i < kids; i++) {
        const nd = d.clone();
        nd.x += (rand() - 0.5) * 1.15; nd.z += (rand() - 0.5) * 1.15; nd.y += (rand() - 0.55) * 0.55;
        grow(p, nd.normalize(), len * (0.62 + rand() * 0.16), depth - 1);
      }
    };
    const mainBranches = isMobile ? 9 : 13;
    for (let i = 0; i < mainBranches; i++) {
      const a = (i / mainBranches) * Math.PI * 2 + rand() * 0.4;
      const start = new THREE.Vector3(Math.cos(a) * 0.5, 15.2 + rand() * 2.2, Math.sin(a) * 0.5);
      grow(start, new THREE.Vector3(Math.cos(a), 0.34 + rand() * 0.3, Math.sin(a)).normalize(), 7.5 + rand() * 3.5, 3);
    }
    const branchGeo = track(new THREE.BufferGeometry());
    branchGeo.setAttribute("position", new THREE.Float32BufferAttribute(branchPts, 3));
    branchGeo.setAttribute("color", new THREE.Float32BufferAttribute(branchCols, 3));
    const branchMat = track(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(new THREE.LineSegments(branchGeo, branchMat));
    // glowing tips
    const tipGeo = track(new THREE.BufferGeometry());
    tipGeo.setAttribute("position", new THREE.Float32BufferAttribute(tipPts.flatMap(p => [p.x, p.y, p.z]), 3));
    const tipMat = track(new THREE.PointsMaterial({ map: haloTex, color: 0xbdf6ff, size: 0.85, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    scene.add(new THREE.Points(tipGeo, tipMat));

    /* ---------- Glowing paths converging on the sand ---------- */
    const pathMat = track(new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rand() * 0.25;
      const far = new THREE.Vector3(Math.cos(a) * (55 + rand() * 45), 0.12, Math.sin(a) * (55 + rand() * 45));
      const mid = new THREE.Vector3(Math.cos(a + 0.35) * 22, 0.12, Math.sin(a + 0.35) * 22);
      const curve = new THREE.QuadraticBezierCurve3(far, mid, new THREE.Vector3(0, 0.18, 0));
      const g = track(new THREE.BufferGeometry().setFromPoints(curve.getPoints(42)));
      scene.add(new THREE.Line(g, pathMat));
    }

    /* ---------- Floating light motes + ground dust ---------- */
    const moteCount = isMobile ? 260 : 520;
    const motePos = new Float32Array(moteCount * 3); const moteSeed = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const r = 4 + rand() * 42, a = rand() * Math.PI * 2;
      motePos[i * 3] = Math.cos(a) * r; motePos[i * 3 + 1] = rand() * 20; motePos[i * 3 + 2] = Math.sin(a) * r;
      moteSeed[i] = rand() * 100;
    }
    const moteGeo = track(new THREE.BufferGeometry());
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    const moteMat = track(new THREE.PointsMaterial({ map: haloTex, color: 0xd9fbff, size: 0.32, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Cursor dust pool
    const DUST = isMobile ? 260 : 520;
    const dustPos = new Float32Array(DUST * 3); const dustVel = new Float32Array(DUST * 3); const dustLife = new Float32Array(DUST);
    for (let i = 0; i < DUST; i++) dustPos[i * 3 + 1] = -50;
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = track(new THREE.PointsMaterial({ map: haloTex, color: 0xe8f6ff, size: 0.42, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(new THREE.Points(dustGeo, dustMat));
    let dustCursor = 0;
    const puff = (at: THREE.Vector3, n: number, power = 1) => {
      for (let k = 0; k < n; k++) {
        const i = dustCursor; dustCursor = (dustCursor + 1) % DUST;
        dustPos[i * 3] = at.x + (rand() - 0.5) * 0.8;
        dustPos[i * 3 + 1] = Math.max(0.15, at.y) + rand() * 0.3;
        dustPos[i * 3 + 2] = at.z + (rand() - 0.5) * 0.8;
        dustVel[i * 3] = (rand() - 0.5) * 2.2 * power;
        dustVel[i * 3 + 1] = (0.8 + rand() * 1.7) * power;
        dustVel[i * 3 + 2] = (rand() - 0.5) * 2.2 * power;
        dustLife[i] = 0.9 + rand() * 0.9;
      }
    };

    /* ---------- Family members as glowing orbs ---------- */
    const maxGen = placed.reduce((m, p) => Math.max(m, p.generation), 0);
    const maxAbsX = Math.max(1, ...placed.map(p => Math.abs(p.x)));
    const posOf = new Map<string, THREE.Vector3>();
    for (const p of placed) {
      const t = p.x / maxAbsX;                       // -1..1 across the family
      const angle = t * 1.12;                        // spread around the pillar (front arc)
      const radius = 2.4 + p.generation * 2.55 + Math.abs(t) * 2.6;
      const y = 14.6 - p.generation * Math.min(3.4, 11 / Math.max(1, maxGen + 0.6));
      posOf.set(p.id, new THREE.Vector3(Math.sin(angle) * radius * 1.55, y, Math.cos(angle) * radius - radius * 0.55));
    }
    interface NodeObj { id: string; group: THREE.Group; orb: THREE.Mesh; halo: THREE.Sprite; baseY: number; phase: number; mats: THREE.Material[] }
    const nodes: NodeObj[] = [];
    const orbGeo = track(new THREE.SphereGeometry(0.62, 28, 20));
    for (const p of placed) {
      const pos = posOf.get(p.id)!;
      const color = new THREE.Color(GEN_COLORS[p.generation % GEN_COLORS.length]);
      const group = new THREE.Group(); group.position.copy(pos);
      const orbMat = track(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.96 }));
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.userData.personId = p.id;
      const haloMat = track(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      const halo = new THREE.Sprite(haloMat); halo.scale.set(4.4, 4.4, 1);
      const face = initialsSprite(p.name); track(face.material.map!); track(face.material);
      const sub = p.birthYear || p.deathYear ? `${p.birthYear ?? "?"} – ${p.deathYear ?? "present"}` : "";
      const label = labelSprite(p.name, sub, GEN_COLORS[p.generation % GEN_COLORS.length]);
      label.position.y = -1.55; track(label.material.map!); track(label.material);
      group.add(halo, orb, face, label);
      scene.add(group);
      nodes.push({ id: p.id, group, orb, halo, baseY: pos.y, phase: rand() * Math.PI * 2, mats: [orbMat, haloMat, face.material, label.material] });
    }
    // Relationship light-lines + travelling pulses
    interface Link { curve: THREE.QuadraticBezierCurve3; mat: THREE.LineBasicMaterial; a: string; b: string }
    const links: Link[] = [];
    for (const r of rels) {
      const a = posOf.get(r.fromPersonId), b = posOf.get(r.toPersonId);
      if (!a || !b) continue;
      const spouse = r.type === "SPOUSE";
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += spouse ? 0.9 : 1.4; mid.z += 0.6;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const mat = track(new THREE.LineBasicMaterial({ color: spouse ? 0xf9a8d4 : 0x9be9ff, transparent: true, opacity: spouse ? 0.85 : 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      const g = track(new THREE.BufferGeometry().setFromPoints(curve.getPoints(36)));
      scene.add(new THREE.Line(g, mat));
      links.push({ curve, mat, a: r.fromPersonId, b: r.toPersonId });
    }
    const pulseGeo = track(new THREE.BufferGeometry());
    const pulsePos = new Float32Array(Math.max(1, links.length) * 3);
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
    const pulseMat = track(new THREE.PointsMaterial({ map: haloTex, color: 0xffffff, size: 0.75, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(new THREE.Points(pulseGeo, pulseMat));

    /* ---------- Interaction: hover, tap, sand waves ---------- */
    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();
    let rippleIdx = 0; let lastRipple = 0; let lastGround: THREE.Vector3 | null = null;
    let downAt = 0; let downXY: [number, number] = [0, 0]; let hovered: string | null = null;
    let flyTarget: THREE.Vector3 | null = null;
    const clock = new THREE.Clock();
    let elapsed = 0;

    const setPointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(pointer, camera);
    };
    const groundHit = () => ray.ray.intersectPlane(groundPlane, hitPoint) ? hitPoint : null;
    const addRipple = (p: THREE.Vector3, strong = false) => {
      const v = (sandMat.uniforms.uRipples.value as THREE.Vector3[])[rippleIdx];
      v.set(p.x, p.z, elapsed);
      rippleIdx = (rippleIdx + 1) % RIPPLES;
      puff(p, strong ? 42 : 12, strong ? 1.7 : 1);
      lastRipple = elapsed;
    };
    const onMove = (e: PointerEvent) => {
      setPointer(e);
      const orbs = nodes.map(n => n.orb);
      const hit = ray.intersectObjects(orbs, false)[0];
      const id = hit ? (hit.object.userData.personId as string) : null;
      if (id !== hovered) {
        hovered = id;
        const person = placed.find(p => p.id === id);
        setHoverName(person ? person.name : null);
        renderer.domElement.style.cursor = id ? "pointer" : "grab";
      }
      const g = groundHit();
      if (g && Math.abs(g.x) < 90 && Math.abs(g.z) < 90) {
        const moved = !lastGround || lastGround.distanceTo(g) > 2.4;
        if (moved && elapsed - lastRipple > 0.14 && !reduced) {
          addRipple(g.clone());
          lastGround = g.clone();
        }
      }
    };
    const onDown = (e: PointerEvent) => { downAt = performance.now(); downXY = [e.clientX, e.clientY]; wake(); };
    const onUp = (e: PointerEvent) => {
      const quick = performance.now() - downAt < 350;
      const still = Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) < 9;
      if (!quick || !still) return;
      setPointer(e);
      const hit = ray.intersectObjects(nodes.map(n => n.orb), false)[0];
      if (hit) {
        const id = hit.object.userData.personId as string;
        stateRef.current.onSelect(id);
        const pos = posOf.get(id);
        if (pos) { flyTarget = pos.clone(); puff(pos.clone().setY(Math.max(0.2, pos.y - 2)), 18, 0.8); }
        return;
      }
      const g = groundHit();
      if (g) addRipple(g.clone(), true);
    };
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    apiRef.current = {
      zoomIn: () => { wake(); dolly(0.78); },
      zoomOut: () => { wake(); dolly(1.28); },
      fit: () => { wake(); flyTarget = null; camera.position.copy(HOME); controls.target.copy(TARGET); },
    };
    function dolly(f: number) {
      const dir = camera.position.clone().sub(controls.target);
      const len = THREE.MathUtils.clamp(dir.length() * f, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).addScaledVector(dir.normalize(), len);
    }

    /* ---------- Resize / visibility / loop ---------- */
    const resize = () => {
      const w = host.clientWidth || 1, h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(host);
    let visible = true; let raf = 0;
    const io = new IntersectionObserver(es => { visible = es[0]?.isIntersecting ?? true; });
    io.observe(host);
    setReady(true);

    const tmp = new THREE.Vector3();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) { clock.getDelta(); return; }
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += reduced ? 0 : dt;
      const t = elapsed;
      skyMat.uniforms.uTime.value = t;
      sandMat.uniforms.uTime.value = t;
      pillarMat.uniforms.uTime.value = t;
      pillarMat.uniforms.uBoost.value = 1 + Math.sin(t * 0.9) * 0.14;
      branchMat.opacity = 0.62 + Math.sin(t * 1.7) * 0.18;
      tipMat.opacity = 0.7 + Math.sin(t * 2.3) * 0.25;
      pathMat.opacity = 0.3 + Math.sin(t * 1.3) * 0.14;
      rootGlow.material.opacity = 0.85 + Math.sin(t * 1.4) * 0.12;

      // motes drift
      const mp = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        mp.array[i * 3 + 1] += Math.sin(t * 0.5 + moteSeed[i]) * 0.0035;
        mp.array[i * 3] += Math.cos(t * 0.22 + moteSeed[i]) * 0.004;
      }
      mp.needsUpdate = true;
      // dust physics
      for (let i = 0; i < DUST; i++) {
        if (dustLife[i] <= 0) continue;
        dustLife[i] -= dt;
        dustVel[i * 3 + 1] -= dt * 1.15;
        dustVel[i * 3] *= 0.985; dustVel[i * 3 + 2] *= 0.985;
        dustPos[i * 3] += dustVel[i * 3] * dt;
        dustPos[i * 3 + 1] += dustVel[i * 3 + 1] * dt;
        dustPos[i * 3 + 2] += dustVel[i * 3 + 2] * dt;
        if (dustLife[i] <= 0 || dustPos[i * 3 + 1] < 0.02) { dustLife[i] = 0; dustPos[i * 3 + 1] = -50; }
      }
      (dustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      // nodes: bob, selection pulse, dimming
      const { selectedId: sel, dimmed: dim } = stateRef.current;
      for (const n of nodes) {
        n.group.position.y = n.baseY + (reduced ? 0 : Math.sin(t * 0.9 + n.phase) * 0.16);
        const isSel = sel === n.id, isHover = hovered === n.id;
        const target = isSel ? 1.32 + Math.sin(t * 3.2) * 0.07 : isHover ? 1.18 : 1;
        const s = THREE.MathUtils.lerp(n.orb.scale.x, target, 0.14);
        n.orb.scale.setScalar(s);
        const fade = dim.has(n.id) ? 0.13 : 1;
        for (const m of n.mats) {
          const mm = m as THREE.Material & { opacity: number };
          mm.opacity = THREE.MathUtils.lerp(mm.opacity, (m === n.halo.material ? 0.85 : 0.97) * fade, 0.12);
        }
      }
      links.forEach((l, i) => {
        const faded = dim.has(l.a) || dim.has(l.b);
        l.mat.opacity = THREE.MathUtils.lerp(l.mat.opacity, faded ? 0.05 : 0.72, 0.12);
        const u = reduced ? 0.5 : (t * 0.16 + i * 0.37) % 1;
        l.curve.getPoint(u, tmp);
        pulsePos[i * 3] = tmp.x; pulsePos[i * 3 + 1] = tmp.y; pulsePos[i * 3 + 2] = tmp.z;
      });
      (pulseGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      // gentle camera fly toward selected node
      if (flyTarget) {
        controls.target.lerp(flyTarget, 0.045);
        tmp.copy(camera.position).sub(controls.target);
        const want = 17;
        tmp.setLength(THREE.MathUtils.lerp(tmp.length(), want, 0.045));
        camera.position.copy(controls.target).add(tmp);
        if (controls.target.distanceTo(flyTarget) < 0.08) flyTarget = null;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(idleTimer);
      ro.disconnect(); io.disconnect();
      controls.removeEventListener("start", wake);
      controls.dispose();
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      scene.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      disposables.forEach(d => { try { d.dispose(); } catch { /* already gone */ } });
      renderer.dispose();
      renderer.domElement.remove();
      apiRef.current = null;
    };
    // Rebuild scene when family data changes; selection/dim read via ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed, rels]);

  return (
    <div ref={hostRef} className="absolute inset-0" role="img"
      aria-label="3D World of Paths: drag to orbit, pinch or scroll to zoom, tap a glowing member">
      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-[#07182e]">
          <div className="animate-pulse text-center">
            <div className="text-4xl">🌌</div>
            <p className="mt-2 text-sm text-cyan-100/80">Entering the World of Paths…</p>
          </div>
        </div>
      )}
      {hoverName && (
        <div className="pointer-events-none absolute bottom-14 left-1/2 z-10 -translate-x-1/2 rounded-full border border-cyan-200/40 bg-[#07182e]/85 px-4 py-1.5 text-sm font-medium text-cyan-50 backdrop-blur">
          ✨ {hoverName}
        </div>
      )}
    </div>
  );
});

export default Tree3D;
