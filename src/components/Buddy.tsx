"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type Group, type Mesh } from "three";

const { clamp, damp } = MathUtils;
const SIZE = 0.6;

/** The orb from the intro. It stays still; only its eyes blink and follow the pointer. */
export default function Buddy({ still }: { still: boolean }) {
  const canvas = useThree((state) => state.gl.domElement);
  const look = useRef({ x: 0, y: 0 });
  const face = useRef<Group>(null);
  const left = useRef<Mesh>(null);
  const right = useRef<Mesh>(null);

  useEffect(() => {
    // Listen on the window: the pointer is usually over the form, outside this canvas.
    const onMove = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      look.current.x = clamp((e.clientX - box.left - box.width / 2) / (window.innerWidth / 2), -1, 1);
      look.current.y = clamp((e.clientY - box.top - box.height / 2) / (window.innerHeight / 2), -1, 1);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [canvas]);

  useFrame(({ clock }, delta) => {
    if (still || !face.current || !left.current || !right.current) return;
    const t = clock.elapsedTime;

    face.current.rotation.y = damp(face.current.rotation.y, look.current.x * 0.75, 6, delta);
    face.current.rotation.x = damp(face.current.rotation.x, look.current.y * 0.5, 6, delta);
    const lid = clamp(Math.abs((t % 3.4) - 3.2) / 0.09, 0.1, 1);
    left.current.scale.y = 0.17 * lid;
    right.current.scale.y = 0.17 * lid;
  });

  return (
    <group scale={SIZE}>
      <mesh>
        <sphereGeometry args={[1, 64, 48]} />
        <meshStandardMaterial color="#0a0a0a" roughness={0.55} />
      </mesh>
      <group ref={face}>
        <mesh ref={left} position={[-0.3, 0.16, 0.94]} scale={[0.11, 0.17, 0.06]}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh ref={right} position={[0.3, 0.16, 0.94]} scale={[0.11, 0.17, 0.06]}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  );
}
