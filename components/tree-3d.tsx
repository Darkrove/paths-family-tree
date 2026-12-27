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
/** Stable per-person seed: same member always grows the same branch shape. */
function seedOf(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 2147483646 + 1;
}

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

    /* Growth logic: the world starts as a seed. Pillar height, branches,
       twiglets, ground trails and motes are all earned by member count —
       0 members = bare sand + seed sprout, 1 = one branch, 30+ = canopy. */
    const memberCount = placed.length;
    const maxGen0 = placed.reduce((m, q) => Math.max(m, q.generation), 0);
    const pillarH = memberCount === 0
      ? 2.4
      : Math.min(19, 4.8 + 2.6 * Math.log2(memberCount + 1) + Math.min(2.4, maxGen0 * 0.6));
    const glowScale = memberCount === 0 ? 0.32 : Math.min(1, 0.45 + memberCount * 0.035);

    // Upward canopy: roots sit at the pillar crown, every next generation
    // rises higher and spreads wider, like a lightning tree into the sky.
    const crownY = pillarH;
    const genRise = maxGen0 <= 1 ? 3.3 : maxGen0 === 2 ? 3.0 : maxGen0 === 3 ? 2.7 : 2.4;
    const canopyTop = memberCount === 0 ? pillarH + 1 : crownY + 1.1 + maxGen0 * genRise;

    /* ---------- Radial canopy layout ----------
       Ancestors at the pillar crown; each generation is a ring around the
       pillar, higher and wider than the last. Angular sectors are allocated
       recursively in proportion to subtree size over the full 360°, so a
       big branch of the family gets more arc and the canopy grows in every
       direction — never as a flat fan. Spouses sit side by side (tangent
       offset) on the same ring; seeded jitter keeps it organic. */
    const parentsOf = new Map<string, string[]>();
    const spousesOf = new Map<string, string[]>();
    const childrenOf = new Map<string, string[]>();
    for (const r of rels) {
      if (r.type === "PARENT") {
        parentsOf.set(r.toPersonId, [...(parentsOf.get(r.toPersonId) ?? []), r.fromPersonId]);
        childrenOf.set(r.fromPersonId, [...(childrenOf.get(r.fromPersonId) ?? []), r.toPersonId]);
      } else {
        spousesOf.set(r.fromPersonId, [...(spousesOf.get(r.fromPersonId) ?? []), r.toPersonId]);
        spousesOf.set(r.toPersonId, [...(spousesOf.get(r.toPersonId) ?? []), r.fromPersonId]);
      }
    }
    const placedById = new Map(placed.map(q => [q.id, q]));
    const genCount = new Map<number, number>();
    for (const q of placed) genCount.set(q.generation, (genCount.get(q.generation) ?? 0) + 1);
    // Ring radius per generation: grows outward, and widens further when a
    // generation is populous so neighbours keep breathing room on the ring.
    const ringRadius = (g: number) => g <= 0 ? 0
      : Math.max(3.4 + (g - 1) * 3.5, ((genCount.get(g) ?? 1) * 3.6) / (2 * Math.PI));
    interface Unit { id: string; partners: string[]; kids: Unit[]; weight: number }
    const inUnit = new Set<string>();
    const buildUnit = (id: string): Unit => {
      inUnit.add(id);
      const partners = (spousesOf.get(id) ?? []).filter(x => x !== id && !inUnit.has(x) && placedById.has(x));
      partners.forEach(x => inUnit.add(x));
      const kidIds = [...new Set([id, ...partners].flatMap(m => childrenOf.get(m) ?? []))]
        .filter(k => placedById.has(k) && !inUnit.has(k));
      const kids = kidIds.map(k => buildUnit(k));
      const weight = 1 + partners.length + kids.reduce((a, k) => a + k.weight, 0);
      return { id, partners, kids, weight };
    };
    const rootIds = placed.filter(q => !(parentsOf.get(q.id)?.length)
      && !(spousesOf.get(q.id) ?? []).some(x => (parentsOf.get(x)?.length ?? 0) > 0)).map(q => q.id);
    const rootUnits: Unit[] = [];
    for (const id of (rootIds.length ? rootIds : placed.slice(0, 1).map(q => q.id))) {
      if (!inUnit.has(id)) rootUnits.push(buildUnit(id));
    }
    const posOf = new Map<string, THREE.Vector3>();
    const angleOf = new Map<string, number>();
    let maxCanopyRadius = 0;
    const placeUnit = (u: Unit, a0: number, a1: number) => {
      const q = placedById.get(u.id)!;
      const g = q.generation;
      const sector = a1 - a0;
      const r = rng(seedOf(u.id));
      // Jitter inside the sector (never across its borders); a single-child
      // chain keeps its direction with a slight natural bend each ring.
      const jitter = (r() - 0.5) * Math.min(sector * 0.3, 0.22);
      const angle = (a0 + a1) / 2 + jitter;
      const radius = ringRadius(g) + (g > 0 ? (r() - 0.5) * 0.7 : 0);
      const y = crownY + 1.1 + g * genRise + (r() - 0.5) * 0.45;
      const centre = new THREE.Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
      const tangent = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
      const members = [u.id, ...u.partners];
      members.forEach((id, i) => {
        const off = (i - (members.length - 1) / 2) * 2.3;
        const pos = centre.clone().addScaledVector(tangent, off);
        // Root couple straddles the crown; a lone root sits dead centre.
        posOf.set(id, pos);
        angleOf.set(id, angle);
        maxCanopyRadius = Math.max(maxCanopyRadius, Math.hypot(pos.x, pos.z));
      });
      const totalW = u.kids.reduce((a, k) => a + k.weight, 0);
      let cursor = a0;
      for (const k of u.kids) {
        const w = totalW > 0 ? sector * (k.weight / totalW) : sector / Math.max(1, u.kids.length);
        placeUnit(k, cursor, cursor + w);
        cursor += w;
      }
    };
    {
      const totalW = rootUnits.reduce((a, u) => a + u.weight, 0);
      let cursor = -Math.PI / 2; // first sector starts facing the camera-left
      for (const u of rootUnits) {
        const w = totalW > 0 ? Math.PI * 2 * (u.weight / totalW) : Math.PI * 2;
        placeUnit(u, cursor, cursor + w);
        cursor += w;
      }
    }
    // Anyone unreachable (disconnected/cyclic data) joins their ring evenly.
    const strays = placed.filter(q => !posOf.has(q.id));
    strays.forEach((q, i) => {
      const angle = (i / Math.max(1, strays.length)) * Math.PI * 2 + 0.4;
      const radius = Math.max(2.2, ringRadius(q.generation));
      const pos = new THREE.Vector3(Math.sin(angle) * radius, crownY + 1.1 + q.generation * genRise, Math.cos(angle) * radius);
      posOf.set(q.id, pos); angleOf.set(q.id, angle);
      maxCanopyRadius = Math.max(maxCanopyRadius, radius);
    });
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x06182c, 0.010);
    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 700);
    const targetY = memberCount === 0 ? 2.2 : canopyTop * 0.52;
    // Frame the whole circular canopy from a slightly elevated 3/4 view.
    const fitDist = memberCount === 0 ? 25
      : Math.min(80, Math.max(27, canopyTop * 1.12, (maxCanopyRadius + 7) * 2.05)) + (isMobile ? 10 : 0);
    const HOME = new THREE.Vector3(fitDist * 0.42, targetY + fitDist * 0.34, fitDist * 0.84);
    const TARGET = new THREE.Vector3(0, targetY, 0);
    camera.position.copy(HOME);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(TARGET);
    controls.enableDamping = true; controls.dampingFactor = 0.06;
    controls.minDistance = 8; controls.maxDistance = 120;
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
          vec3 col = mix(vec3(0.023,0.094,0.173), vec3(0.008,0.03,0.09), smoothstep(0.0,0.55,h));
          col = mix(col, vec3(0.01,0.02,0.07), smoothstep(0.45,1.0,h));
          // aurora ribbons
          float az = atan(d.x, d.z);
          for(int i=0;i<3;i++){
            float fi = float(i);
            float band = 0.34 + fi*0.16 + 0.10*sin(az*2.0 + uTime*0.07 + fi*1.7) + 0.05*sin(az*5.0 - uTime*0.11 + fi);
            float glow = exp(-pow((h-band)*7.5, 2.0));
            float rays = 0.65 + 0.35*sin(az*46.0 + sin(az*7.0+uTime*0.15)*3.0);
            vec3 ac = i==0 ? vec3(0.15,0.95,0.75) : i==1 ? vec3(0.2,0.6,1.0) : vec3(0.45,0.35,0.95);
            col += ac * glow * rays * 0.5 * smoothstep(0.02,0.2,h);
          }
          // stars
          vec3 cell = floor(d*170.0);
          float s = hash(cell);
          float star = smoothstep(0.992,1.0,s) * (0.6+0.4*sin(uTime*2.0+s*40.0));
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
        uGlow: { value: glowScale },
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
        varying vec3 vW; varying float vWave; uniform float uTime; uniform float uGlow;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){
          float d = length(vW.xz);
          vec3 near = vec3(0.46,0.55,0.66);
          vec3 far  = vec3(0.05,0.13,0.24);
          vec3 col = mix(near, far, smoothstep(8.0, 130.0, d));
          // trunk light pool (small for a seed, grows with the family)
          col += vec3(0.35,0.8,0.82) * exp(-d*d*0.02) * 0.4 * uGlow;
          col += vec3(0.85,0.92,0.9) * exp(-d*d*0.14) * 0.35 * uGlow;
          // dune shading stripes
          col *= 0.94 + 0.06*sin(vW.x*0.55 + sin(vW.z*0.4)*3.0);
          // glittering grains
          vec2 cell = floor(vW.xz*14.0);
          float g = hash(cell);
          float sparkle = smoothstep(0.985,1.0,g) * (0.5+0.5*sin(uTime*3.0+g*60.0));
          col += vec3(0.9,0.98,1.0) * sparkle * exp(-d*0.03);
          // cursor wave glow
          col += vec3(0.45,0.95,0.9) * clamp(vWave,0.0,1.2) * 0.55;
          // blend fully into the sky horizon colour: no hard dune band/edge
          col = mix(col, vec3(0.023,0.094,0.173), smoothstep(55.0, 185.0, d));
          gl_FragColor = vec4(col,1.0);
        }`,
    }));
    const sand = new THREE.Mesh(track(new THREE.PlaneGeometry(560, 560, 160, 160)), sandMat);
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
          float a = (0.10 + fres*0.55) * flow * (0.3+core*0.8) * uBoost;
          gl_FragColor = vec4(col*a, a);
        }`,
    }));
    const pillarR = memberCount === 0 ? 0.42 : Math.min(2.3, 0.65 + memberCount * 0.07);
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(pillarR, pillarR * 0.38, pillarH, 40, 1, true)), pillarMat);
    pillar.position.y = pillarH / 2;
    scene.add(pillar);
    const core = new THREE.Mesh(
      track(new THREE.CylinderGeometry(pillarR * 0.22, pillarR * 0.14, pillarH, 20, 1, true)),
      track(new THREE.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })),
    );
    core.position.y = pillarH / 2;
    scene.add(core);
    const haloTex = track(glowTexture());
    const rootGlow = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0.55 * glowScale + 0.12, blending: THREE.AdditiveBlending, depthWrite: false })));
    const rootGlowSize = memberCount === 0 ? 5.5 : Math.min(13, 6 + memberCount * 0.35);
    rootGlow.scale.set(rootGlowSize, rootGlowSize * 0.45, 1); rootGlow.position.y = 0.9;
    scene.add(rootGlow);
    if (memberCount > 0) {
      const crownGlow = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0.34 * glowScale, blending: THREE.AdditiveBlending, depthWrite: false })));
      const crownSize = Math.min(20, 8 + memberCount * 0.5);
      crownGlow.scale.set(crownSize, crownSize * 0.5, 1); crownGlow.position.y = crownY + 1.2;
      scene.add(crownGlow);
    } else {
      // Seed sprout: one small glowing seed waiting at the stub's tip.
      const seed = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: haloTex, color: 0xcffafe, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));
      seed.scale.set(2.6, 2.6, 1); seed.position.y = pillarH + 0.55;
      seed.name = "seedSprout";
      scene.add(seed);
    }

    /* Branches are NOT scenery: each one is grown by a real member below,
       after member positions are known. A new world has none. */

    const rand = rng(987654);
    /* ---------- Glowing paths converging on the sand ---------- */
    const pathMat = track(new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    // Trails are earned too: 0 members = one faint ring, then a trail
    // roughly per member, capped. Soft S-curves, not straight spokes.
    const trailCount = memberCount === 0 ? 0 : Math.min(16, 2 + Math.ceil(memberCount * 0.7));
    for (let i = 0; i < trailCount; i++) {
      const a = (i / Math.max(1, trailCount)) * Math.PI * 2 + rand() * 0.5;
      const bend = (rand() - 0.5) * 1.5;
      const farR = 48 + rand() * 42;
      const curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(Math.cos(a) * farR, 0.12, Math.sin(a) * farR),
        new THREE.Vector3(Math.cos(a + bend) * farR * 0.62, 0.12, Math.sin(a + bend) * farR * 0.62),
        new THREE.Vector3(Math.cos(a - bend * 0.7) * 15, 0.14, Math.sin(a - bend * 0.7) * 15),
        new THREE.Vector3(0, 0.18, 0),
      );
      const g = track(new THREE.BufferGeometry().setFromPoints(curve.getPoints(56)));
      scene.add(new THREE.Line(g, pathMat));
    }
    if (memberCount === 0) {
      const ringPts = Array.from({ length: 73 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a) * 3.4, 0.14, Math.sin(a) * 3.4);
      });
      const ring = new THREE.Line(
        track(new THREE.BufferGeometry().setFromPoints(ringPts)),
        track(new THREE.LineBasicMaterial({ color: 0x9be9ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })),
      );
      scene.add(ring);
    }

    /* ---------- Floating light motes + ground dust ---------- */
    const moteCount = Math.round((isMobile ? 130 : 260) * (memberCount === 0 ? 0.35 : Math.min(2, 0.6 + memberCount * 0.07)));
    const motePos = new Float32Array(moteCount * 3); const moteSeed = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const r = 4 + rand() * 42, a = rand() * Math.PI * 2;
      motePos[i * 3] = Math.cos(a) * r; motePos[i * 3 + 1] = rand() * (canopyTop + 5); motePos[i * 3 + 2] = Math.sin(a) * r;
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

    /* ---------- Family members as glowing orbs (radial positions above) ---------- */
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
      const la = angleOf.get(p.id) ?? 0;
      label.position.set(Math.sin(la) * 0.8, -1.55, Math.cos(la) * 0.8); track(label.material.map!); track(label.material);
      group.add(halo, orb, face, label);
      scene.add(group);
      nodes.push({ id: p.id, group, orb, halo, baseY: pos.y, phase: (seedOf(p.id) % 628) / 100, mats: [orbMat, haloMat, face.material, label.material] });
    }
    /* ---------- Earned branches: one main branch per member ----------
       Root ancestor grows from the pillar top; a child from their primary
       parent; a spouse from their partner. Nobody, no branch. */
    const placedOrder = new Map(placed.map((q, i) => [q.id, i]));
    const growthFrom = new Map<string, string | null>(); // null = pillar
    const growthKind = new Map<string, "root" | "child" | "spouse">();
    const byGrowth = [...placed].sort((a, b) => a.generation - b.generation || (placedOrder.get(a.id)! - placedOrder.get(b.id)!));
    for (const q of byGrowth) {
      const parents = (parentsOf.get(q.id) ?? []).filter(id => posOf.has(id))
        .sort((a, b) => placedOrder.get(a)! - placedOrder.get(b)!);
      const grownSpouse = (spousesOf.get(q.id) ?? []).find(id => growthFrom.has(id));
      if (parents.length) { growthFrom.set(q.id, parents[0]); growthKind.set(q.id, "child"); }
      else if (grownSpouse) { growthFrom.set(q.id, grownSpouse); growthKind.set(q.id, "spouse"); }
      else { growthFrom.set(q.id, null); growthKind.set(q.id, "root"); }
    }
    const isGrowthEdge = (r: RelEdge) =>
      (r.type === "PARENT" && growthFrom.get(r.toPersonId) === r.fromPersonId) ||
      (r.type === "SPOUSE" && (growthFrom.get(r.toPersonId) === r.fromPersonId || growthFrom.get(r.fromPersonId) === r.toPersonId));

    // Secondary relationship lines only (e.g. second parent) + pulses.
    // The primary link is the member's grown branch itself, drawn below.
    interface Link { curve: THREE.QuadraticBezierCurve3; mat: THREE.LineBasicMaterial; a: string; b: string }
    const links: Link[] = [];
    for (const r of rels) {
      if (isGrowthEdge(r)) continue;
      const a = posOf.get(r.fromPersonId), b = posOf.get(r.toPersonId);
      if (!a || !b) continue;
      const spouse = r.type === "SPOUSE";
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += spouse ? 0.7 : 1.8;
      const outLen = Math.hypot(mid.x, mid.z);
      if (outLen > 0.01) { mid.x += (mid.x / outLen) * 0.8; mid.z += (mid.z / outLen) * 0.8; }
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const mat = track(new THREE.LineBasicMaterial({ color: spouse ? 0xf9a8d4 : 0x9be9ff, transparent: true, opacity: spouse ? 0.85 : 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      const g = track(new THREE.BufferGeometry().setFromPoints(curve.getPoints(36)));
      scene.add(new THREE.Line(g, mat));
      links.push({ curve, mat, a: r.fromPersonId, b: r.toPersonId });
    }
    const pulseGeo = track(new THREE.BufferGeometry());
    const pulsePos = new Float32Array(Math.max(1, links.length) * 3);
    for (let i = 0; i < pulsePos.length; i += 3) pulsePos[i + 1] = -50;
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
    const pulseMat = track(new THREE.PointsMaterial({ map: haloTex, color: 0xffffff, size: 0.75, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(new THREE.Points(pulseGeo, pulseMat));

    interface BranchAnim {
      personId: string; curve: THREE.CatmullRomCurve3;
      geo: THREE.BufferGeometry; indexCount: number;
      start: number; duration: number; tip: THREE.Sprite;
      twigMats: THREE.Material[]; appearAt: number; mat: THREE.MeshBasicMaterial;
    }
    const branchAnims: BranchAnim[] = [];
    const appearAtOf = new Map<string, number>();
    const twigsPerMember = memberCount < 3 ? 1 : memberCount < 10 ? 2 : memberCount < 30 ? 3 : 4;
    const twigDepth = memberCount >= 12 ? 2 : 1;
    const genCounters = new Map<number, number>();
    for (const q of byGrowth) {
      const end = posOf.get(q.id)!;
      const fromId = growthFrom.get(q.id);
      const kind = growthKind.get(q.id)!;
      const startPt = fromId ? posOf.get(fromId)! : new THREE.Vector3(0, crownY, 0);
      const r = rng(seedOf(q.id));
      // Lightning-ish path: bowed curve with seeded jitter, stable per member.
      const pts: THREE.Vector3[] = [];
      const STEPS = 7;
      for (let i = 0; i <= STEPS; i++) {
        const t = i / STEPS;
        const pt = startPt.clone().lerp(end, t);
        // Arc upward like lightning reaching for the sky; ease the rise so
        // the tip arrives pointing up, never drooping like a chandelier.
        pt.y += Math.sin(t * Math.PI) * (kind === "spouse" ? 0.5 : 1.25) + t * t * (kind === "spouse" ? 0 : 0.35);
        // Bow outward from the pillar axis so branches arc through 3D space.
        if (kind !== "spouse") { const bow = 1 + Math.sin(t * Math.PI) * 0.14; pt.x *= bow; pt.z *= bow; }
        if (i > 0 && i < STEPS) {
          const j = Math.sin(t * Math.PI) * 0.34;
          pt.x += (r() - 0.5) * j; pt.y += (r() - 0.5) * j * 0.7; pt.z += (r() - 0.5) * j;
        }
        pts.push(pt);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const radius = Math.max(0.045, 0.13 - q.generation * 0.018);
      const geo = track(new THREE.TubeGeometry(curve, 40, radius, 5, false));
      const color = kind === "spouse" ? 0xf9a8d4 : q.generation === 0 ? 0xeaffff : 0x7fe3f2;
      const mat = track(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      const mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);
      const idxInGen = genCounters.get(q.generation) ?? 0;
      genCounters.set(q.generation, idxInGen + 1);
      const start = reduced ? 0 : 0.25 + q.generation * 0.55 + idxInGen * 0.16;
      const duration = reduced ? 0.001 : 0.95;
      const tip = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
      tip.scale.set(1.7, 1.7, 1);
      scene.add(tip);

      // Decorative twiglets sprout ONLY from this member's own branch;
      // count/depth scale with family size, so small trees stay young.
      const twigMats: THREE.Material[] = [];
      if (memberCount > 1) {
        const twigPts: number[] = []; const tipPts: number[] = [];
        const sprout = (from: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number) => {
          let cur = from.clone(); const d = dir.clone();
          for (let i = 0; i < 3; i++) {
            d.x += (r() - 0.5) * 0.6; d.z += (r() - 0.5) * 0.6; d.y += (r() - 0.15) * 0.45;
            d.normalize();
            const next = cur.clone().addScaledVector(d, len / 3);
            twigPts.push(cur.x, cur.y, cur.z, next.x, next.y, next.z);
            cur = next;
          }
          if (depth <= 0) { tipPts.push(cur.x, cur.y, cur.z); return; }
          for (let i = 0; i < 2; i++) {
            const nd = d.clone();
            nd.x += (r() - 0.5) * 1.1; nd.z += (r() - 0.5) * 1.1; nd.y += (r() - 0.5) * 0.5;
            sprout(cur, nd.normalize(), len * 0.62, depth - 1);
          }
        };
        for (let i = 0; i < twigsPerMember; i++) {
          const t = 0.4 + r() * 0.55;
          const at = curve.getPoint(t);
          const out = at.clone().setY(0).normalize();
          if (out.lengthSq() < 0.01) out.set(r() - 0.5, 0, r() - 0.5).normalize();
          const dir = out.multiplyScalar(0.75).add(new THREE.Vector3((r() - 0.5) * 0.7, 1.05 + r() * 0.6, (r() - 0.5) * 0.7)).normalize();
          sprout(at, dir, (0.85 + r() * 0.8) * (memberCount >= 30 ? 1.5 : 1), twigDepth - 1);
        }
        const twigGeo = track(new THREE.BufferGeometry());
        twigGeo.setAttribute("position", new THREE.Float32BufferAttribute(twigPts, 3));
        const twigMat = track(new THREE.LineBasicMaterial({ color: 0x9be9ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
        scene.add(new THREE.LineSegments(twigGeo, twigMat));
        twigMats.push(twigMat);
        if (tipPts.length) {
          const tipGeo = track(new THREE.BufferGeometry());
          tipGeo.setAttribute("position", new THREE.Float32BufferAttribute(tipPts, 3));
          const tipMat = track(new THREE.PointsMaterial({ map: haloTex, color: 0xbdf6ff, size: 0.55, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
          scene.add(new THREE.Points(tipGeo, tipMat));
          twigMats.push(tipMat);
        }
      }
      const appearAt = start + duration * 0.82;
      appearAtOf.set(q.id, appearAt);
      branchAnims.push({
        personId: q.id, curve, geo, indexCount: geo.index?.count ?? 0,
        start, duration, tip, twigMats, appearAt, mat,
      });
    }
    // Branch pulses: one travelling light per grown branch.
    const branchPulseGeo = track(new THREE.BufferGeometry());
    const branchPulsePos = new Float32Array(Math.max(1, branchAnims.length) * 3);
    for (let i = 0; i < branchPulsePos.length; i += 3) branchPulsePos[i + 1] = -50;
    branchPulseGeo.setAttribute("position", new THREE.BufferAttribute(branchPulsePos, 3));
    scene.add(new THREE.Points(branchPulseGeo,
      track(new THREE.PointsMaterial({ map: haloTex, color: 0xffffff, size: 0.7, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))));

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
      pathMat.opacity = 0.17 + Math.sin(t * 1.3) * 0.07;
      rootGlow.material.opacity = (0.5 * glowScale + 0.1) + Math.sin(t * 1.4) * 0.05;
      const seed = scene.getObjectByName("seedSprout") as THREE.Sprite | undefined;
      if (seed) {
        const breathe = reduced ? 1 : 1 + Math.sin(t * 1.8) * 0.16;
        seed.scale.set(2.6 * breathe, 2.6 * breathe, 1);
        seed.position.y = pillarH + 0.55 + (reduced ? 0 : Math.sin(t * 1.1) * 0.12);
      }
      // Branches grow in, staggered by generation; tip light leads growth,
      // twiglets fade in only after their member's branch has arrived.
      branchAnims.forEach((b, i) => {
        const raw = reduced ? 1 : THREE.MathUtils.clamp((t - b.start) / b.duration, 0, 1);
        const eased = 1 - Math.pow(1 - raw, 3);
        if (b.indexCount) b.geo.setDrawRange(0, Math.floor(eased * b.indexCount / 3) * 3);
        const dimBranch = stateRef.current.dimmed.has(b.personId);
        b.mat.opacity = THREE.MathUtils.lerp(b.mat.opacity, dimBranch ? 0.07 : 0.82, 0.12);
        b.tip.material.opacity = raw > 0 && raw < 1 ? 0.95 : 0;
        if (raw > 0 && raw < 1) b.curve.getPoint(Math.max(0.001, eased), b.tip.position);
        for (const m of b.twigMats) {
          const mm = m as THREE.Material & { opacity: number };
          const target = raw >= 1 ? (dimBranch ? 0.06 : 0.5) : 0;
          mm.opacity = THREE.MathUtils.lerp(mm.opacity, target, 0.08);
        }
        if (raw >= 1 && !dimBranch) {
          const u = reduced ? 0.5 : (t * 0.14 + i * 0.31) % 1;
          b.curve.getPoint(u, tmp);
          branchPulsePos[i * 3] = tmp.x; branchPulsePos[i * 3 + 1] = tmp.y; branchPulsePos[i * 3 + 2] = tmp.z;
        } else {
          branchPulsePos[i * 3 + 1] = -50;
        }
      });
      (branchPulseGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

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
        const appear = reduced ? 1 : THREE.MathUtils.clamp((t - (appearAtOf.get(n.id) ?? 0)) / 0.55, 0, 1);
        const back = appear <= 0 ? 0.0001 : 1 + 2.2 * Math.pow(appear - 1, 3) + 1.2 * Math.pow(appear - 1, 2);
        n.group.scale.setScalar(Math.max(0.0001, back));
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
      {placed.length === 0 && ready && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 z-10 flex justify-center px-4">
          <div className="max-w-sm rounded-2xl border border-cyan-200/25 bg-[#04101f]/70 px-5 py-4 text-center backdrop-blur">
            <div className="text-2xl">🌱</div>
            <p className="mt-1 font-serif text-lg font-bold text-cyan-50">Plant your first ancestor</p>
            <p className="mt-1 text-sm text-cyan-100/75">
              This world is only a seed. Add the first ancestor in the panel and watch the first branch of light grow.
            </p>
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
