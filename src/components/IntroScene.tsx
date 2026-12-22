"use client";

import { useRef, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Color, MathUtils, type Group, type Mesh, type MeshPhysicalMaterial, type MeshStandardMaterial } from "three";

const { clamp, lerp } = MathUtils;
const WHITE = new Color("#ffffff");
const BLACK = new Color("#0a0a0a");
const BLINKS = [1.5, 2.8, 3.75, 4.8, 6.9];

const part = (t: number, from: number, to: number) => clamp((t - from) / (to - from), 0, 1);
const smooth = (x: number) => x * x * (3 - 2 * x);
const spring = (x: number) => 1 + 2.8 * (x - 1) ** 3 + 1.8 * (x - 1) ** 2;
const bezier = (a: number, b: number, c: number, d: number, u: number) => {
  const v = 1 - u;
  return v ** 3 * a + 3 * v * v * u * b + 3 * v * u * u * c + u ** 3 * d;
};

type Props = {
  /** Receives the --flash, --word and --line progress values. */
  root: RefObject<HTMLDivElement | null>;
  /** Marks where the dot of the "i" belongs. */
  slot: RefObject<SVGRectElement | null>;
  onFinish: () => void;
};

/** One scene unit is one CSS pixel, so the orb can land exactly on the "i". */
function Orb({ root, slot, onFinish }: Props) {
  const time = useRef(0);
  const finished = useRef(false);
  const orb = useRef<Group>(null);
  const skin = useRef<MeshPhysicalMaterial>(null);
  const face = useRef<Group>(null);
  const left = useRef<Mesh>(null);
  const right = useRef<Mesh>(null);
  const leftSkin = useRef<MeshStandardMaterial>(null);
  const rightSkin = useRef<MeshStandardMaterial>(null);
  const orbit = useRef<Group>(null);
  const moon = useRef<Mesh>(null);
  const ringSkin = useRef<MeshStandardMaterial>(null);
  const moonSkin = useRef<MeshStandardMaterial>(null);

  useFrame(({ size }, delta) => {
    // Cap each step so a slow first frame cannot skip part of the story.
    const t = (time.current += Math.min(delta, 0.05));
    if (!root.current || !slot.current || !orb.current || !skin.current || !face.current) return;
    if (!leftSkin.current || !rightSkin.current) return;
    if (!left.current || !right.current || !orbit.current || !moon.current || !ringSkin.current || !moonSkin.current) return;

    const box = slot.current.getBoundingClientRect();
    const fontSize = parseFloat(getComputedStyle(slot.current).fontSize);
    const target = {
      x: box.left + box.width / 2 - size.width / 2,
      y: size.height / 2 - box.top - box.height / 2,
      r: fontSize * 0.135,
    };

    // 1. A dot grows into an orb.
    const full = Math.min(Math.min(size.width, size.height) * 0.06, 48);
    let radius = lerp(3, full, spring(part(t, 0.3, 1.2)));

    // 2. The orbit appears, then the orb breathes in.
    const ringOpacity = part(t, 1.3, 2) * (1 - part(t, 3.1, 3.5));
    ringSkin.current.opacity = ringOpacity;
    moonSkin.current.opacity = ringOpacity;
    orbit.current.rotation.z = 0.35 + t * 0.15;
    moon.current.position.set(Math.cos(t * 2.5) * 1.55, Math.sin(t * 2.5) * 1.55, 0);
    // Swap to a black orb with white eyes as the screen turns light, hidden by a blink.
    const dark = smooth(part(t, 3.5, 4));
    skin.current.color.copy(WHITE).lerp(BLACK, dark);
    // Less shine on black keeps the small white eyes readable.
    skin.current.clearcoat = 1 - dark;
    skin.current.roughness = lerp(0.2, 0.6, dark);
    leftSkin.current.color.copy(BLACK).lerp(WHITE, dark);
    rightSkin.current.color.copy(BLACK).lerp(WHITE, dark);
    radius *= 1 - Math.sin(part(t, 2.9, 3.4) * Math.PI) * 0.1;

    // 3. The screen turns light while the orb sinks. It waits as the name is drawn, then arcs over into it.
    const start = { x: target.x - Math.min(size.width * 0.17, 240), y: target.y - size.height * 0.28 };
    const sink = smooth(part(t, 3.4, 4.1));
    const flight = part(t, 5.2, 6.2);
    const u = smooth(flight);
    const top = target.y + size.height * 0.5;
    let x = lerp(0, start.x, sink);
    let y = lerp(0, start.y, sink);
    radius = lerp(radius, target.r, sink);
    if (flight > 0) {
      x = bezier(start.x, start.x - 30, target.x + 20, target.x, u);
      y = bezier(start.y, top, top, target.y, u);
    }
    const settle = part(t, 6.2, 6.7);
    y += Math.sin(settle * Math.PI) * target.r * 0.5;
    const squash = 1 + Math.sin(part(t, 6.15, 6.3) * Math.PI) * 0.12;
    orb.current.position.set(x, y, 0);
    orb.current.scale.set(radius * squash, radius / squash, radius);

    // 4. The eyes glance around, follow the flight and blink.
    const glance = Math.sin(part(t, 1.3, 3.3) * Math.PI * 2) * 0.5;
    const pitch = flight < 1 ? lerp(-0.45 * sink, 0.4, flight) : 0;
    face.current.rotation.set(pitch, glance, 0);
    face.current.visible = t > 0.75;
    const lid = BLINKS.reduce((open, at) => Math.min(open, Math.max(0.1, Math.abs(t - at) / 0.09)), 1);
    left.current.scale.y = 0.17 * lid;
    right.current.scale.y = 0.17 * lid;

    root.current.style.setProperty("--flash", String(part(t, 3.5, 4)));
    root.current.style.setProperty("--word", String(part(t, 4, 5.7)));
    root.current.style.setProperty("--line", String(smooth(part(t, 6.2, 6.9))));

    if (t > 7.5 && !finished.current) {
      finished.current = true;
      onFinish();
    }
  });

  return (
    <group ref={orb} scale={0.001}>
      <mesh>
        <sphereGeometry args={[1, 64, 48]} />
        <meshPhysicalMaterial ref={skin} roughness={0.2} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <group ref={face}>
        <mesh ref={left} position={[-0.3, 0.16, 0.94]} scale={[0.11, 0.17, 0.06]}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshStandardMaterial ref={leftSkin} roughness={0.2} />
        </mesh>
        <mesh ref={right} position={[0.3, 0.16, 0.94]} scale={[0.11, 0.17, 0.06]}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshStandardMaterial ref={rightSkin} roughness={0.2} />
        </mesh>
      </group>
      <group rotation={[1.15, 0.25, 0]}>
        <group ref={orbit}>
          <mesh>
            <torusGeometry args={[1.55, 0.04, 16, 128]} />
            <meshStandardMaterial ref={ringSkin} color="#e8efe9" transparent opacity={0} />
          </mesh>
          <mesh ref={moon}>
            <sphereGeometry args={[0.14, 24, 24]} />
            <meshStandardMaterial ref={moonSkin} color="#f0b740" transparent opacity={0} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function IntroScene(props: Props) {
  return (
    <Canvas orthographic dpr={[1, 2]} camera={{ position: [0, 0, 1000], near: 1, far: 2000, zoom: 1 }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[-300, 400, 600]} intensity={2} />
      {/* Built in code, so the reflections need no download. */}
      <Environment resolution={64} frames={1}>
        <Lightformer position={[0, 4, 3]} scale={[6, 2, 1]} intensity={3} />
        <Lightformer position={[-4, 0, 3]} scale={[2, 4, 1]} intensity={1.5} />
        <Lightformer position={[4, -2, 3]} scale={[2, 3, 1]} intensity={1} color="#bfe8ff" />
      </Environment>
      <Orb {...props} />
    </Canvas>
  );
}
