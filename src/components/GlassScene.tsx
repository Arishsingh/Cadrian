"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { ShaderMaterial } from "three";
import Buddy from "./Buddy";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Soft colours seen through vertical glass ribs. Each rib bends what is behind it.
const fragmentShader = `
  varying vec2 vUv;
  uniform float uTime;

  float blob(vec2 p, vec2 c, vec2 r) {
    vec2 d = (p - c) / r;
    return exp(-dot(d, d));
  }

  vec3 scene(vec2 p) {
    float t = uTime * 0.25;
    vec3 c = vec3(0.96, 0.55, 0.42);
    c = mix(c, vec3(1.00, 0.60, 0.13), blob(p, vec2(0.12 + 0.06 * sin(t), 0.95), vec2(0.55, 0.32)));
    c = mix(c, vec3(0.86, 0.64, 0.90), blob(p, vec2(0.18, 0.36 + 0.06 * cos(t * 1.2)), vec2(0.42, 0.26)));
    c = mix(c, vec3(0.45, 0.34, 0.55), 0.8 * blob(p, vec2(-0.02, 0.58), vec2(0.22, 0.14)));
    c = mix(c, vec3(0.99, 0.86, 0.55), blob(p, vec2(1.0, 0.10 + 0.05 * sin(t)), vec2(0.46, 0.38)));
    float curve = 0.62 + 0.14 * sin(p.y * 3.0 + t);
    c = mix(c, vec3(0.96, 0.17, 0.13), 0.9 * blob(p, vec2(curve, p.y), vec2(0.17, 1.0)));
    c = mix(c, vec3(0.93, 0.13, 0.18), blob(p, vec2(0.15, 0.0), vec2(0.45, 0.09)));
    c = mix(c, vec3(0.74, 0.66, 0.76), 0.8 * blob(p, vec2(1.0, 0.92), vec2(0.22, 0.2)));
    return c;
  }

  void main() {
    float ribs = 22.0;
    float f = fract(vUv.x * ribs);
    vec2 p = vUv;
    p.x += (f - 0.5) * 0.26;
    p.y += (f - 0.5) * (f - 0.5) * 0.10;
    vec3 c = scene(p);
    c += 0.16 * smoothstep(0.80, 0.97, f) * (1.0 - smoothstep(0.97, 1.0, f));
    c *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.16, f));
    // Darken towards the edges, leaving a soft glow behind the ball.
    float glow = blob(vUv, vec2(0.5, 0.5), vec2(0.48, 0.42));
    c = pow(c, vec3(1.25)) * mix(0.30, 0.74, glow);
    gl_FragColor = vec4(c, 1.0);
  }
`;

function Glass() {
  const material = useRef<ShaderMaterial>(null);
  useFrame(({ clock }) => {
    if (material.current) material.current.uniforms.uTime.value = clock.elapsedTime;
  });
  return (
    <mesh frustumCulled={false} renderOrder={-1}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={material} vertexShader={vertexShader} fragmentShader={fragmentShader} uniforms={UNIFORMS} depthTest={false} depthWrite={false} />
    </mesh>
  );
}

const UNIFORMS = { uTime: { value: 0 } };

export default function GlassScene() {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <Canvas dpr={[1, 2]} frameloop={still ? "demand" : "always"} camera={{ position: [0, 0, 8], fov: 40 }} fallback={null}>
      <ambientLight intensity={1} />
      <directionalLight position={[-3, 5, 6]} intensity={3} />
      <Glass />
      <Buddy still={still} />
    </Canvas>
  );
}
