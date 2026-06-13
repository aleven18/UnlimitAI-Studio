import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { usePerformanceLevel } from '../../pages/ai-office/AIOfficePage'
import { mulberry32 } from './DeterministicRandom'
import { acquireSharedEnvMap } from './SharedTextures'

/**
 * Procedural dust/steam particle system + dynamic sky shader.
 * Extracted from OfficeRoom so the main file stays focused on geometry.
 */

// ─── Dust Particles ────────────────────────────────────────────────────────────
// 50-100 small particles drifting through sunlight

function DustParticles() {
  const count = 120
  const meshRef = useRef<THREE.Points>(null)

  const { positions, velocities, colors, sizes } = useMemo(() => {
    const rand = mulberry32(999)
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const siz = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 6
      pos[i * 3 + 1] = rand() * 3.5 + 0.3
      pos[i * 3 + 2] = (rand() - 0.5) * 6
      vel[i * 3] = (rand() - 0.5) * 0.02
      vel[i * 3 + 1] = (rand() - 0.5) * 0.005
      vel[i * 3 + 2] = (rand() - 0.5) * 0.02
      // Warm color variation: gold → amber → soft white
      const warmth = rand()
      col[i * 3] = 1.0
      col[i * 3 + 1] = 0.92 + warmth * 0.08
      col[i * 3 + 2] = 0.8 + warmth * 0.15
      // Size variation: 0.008 to 0.025
      siz[i] = 0.008 + rand() * 0.017
    }
    return { positions: pos, velocities: vel, colors: col, sizes: siz }
  }, [])

  useFrame((_, delta) => {
    if (!meshRef.current) return
    const geo = meshRef.current.geometry
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute
    const arr = posAttr.array as Float32Array
    for (let i = 0; i < count; i++) {
      const idx = i * 3
      arr[idx] += velocities[idx] * delta * 10
      arr[idx + 1] += velocities[idx + 1] * delta * 10
      arr[idx + 2] += velocities[idx + 2] * delta * 10
      // Wrap around if out of bounds
      if (arr[idx] > 3) arr[idx] = -3
      if (arr[idx] < -3) arr[idx] = 3
      if (arr[idx + 1] > 3.8) arr[idx + 1] = 0.3
      if (arr[idx + 1] < 0.3) arr[idx + 1] = 3.8
      if (arr[idx + 2] > 3) arr[idx + 2] = -3
      if (arr[idx + 2] < -3) arr[idx + 2] = 3
    }
    posAttr.needsUpdate = true
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} count={count} itemSize={3} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} count={count} itemSize={3} />
        <bufferAttribute attach="attributes-size" args={[sizes, 1]} count={count} itemSize={1} />
      </bufferGeometry>
      <pointsMaterial
        color="#ffffee"
        size={0.02}
        transparent
        opacity={0.5}
        sizeAttenuation
        depthWrite={false}
        vertexColors
      />
    </points>
  )
}

// ─── Steam Particles (coffee cup) ──────────────────────────────────────────────

const STEAM_COUNT = 40

function SteamParticles() {
  const meshRef = useRef<THREE.Points>(null)

  const { positions, opacities } = useMemo(() => {
    const rand = mulberry32(1000)
    const pos = new Float32Array(STEAM_COUNT * 3)
    const opa = new Float32Array(STEAM_COUNT)
    for (let i = 0; i < STEAM_COUNT; i++) {
      pos[i * 3] = (rand() - 0.5) * 0.03
      pos[i * 3 + 1] = rand() * 0.15
      pos[i * 3 + 2] = (rand() - 0.5) * 0.03
      // Opacity gradient: particles higher up are more transparent
      opa[i] = 0.5 - (i / STEAM_COUNT) * 0.35
    }
    return { positions: pos, opacities: opa }
  }, [])

  useFrame((state) => {
    if (!meshRef.current) return
    const t = state.clock.elapsedTime
    const geo = meshRef.current.geometry
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute
    const arr = posAttr.array as Float32Array
    for (let i = 0; i < STEAM_COUNT; i++) {
      const idx = i * 3
      const phase = i * 0.7
      arr[idx] = Math.sin(t * 0.8 + phase) * 0.02
      arr[idx + 1] = (t * 0.03 + i * 0.05) % 0.2
      arr[idx + 2] = Math.cos(t * 0.6 + phase) * 0.02
    }
    posAttr.needsUpdate = true
    // Animate opacity: fade particles as they rise
    const mat = meshRef.current.material as THREE.PointsMaterial
    mat.opacity = 0.3 + Math.sin(t * 0.5) * 0.05
  })

  return (
    <points ref={meshRef} position={[0.7, 0.82, -1.2]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} count={STEAM_COUNT} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#ffffff" size={0.015} transparent opacity={0.3} sizeAttenuation depthWrite={false} />
    </points>
  )
}

// ─── Shared Materials (module-level constants to avoid per-render rebuilds) ─────

const CURTAIN_MAT = new THREE.MeshPhysicalMaterial({
  color: '#f5efe8',
  roughness: 0.85,
  transparent: true,
  opacity: 0.45,
  side: THREE.DoubleSide
})

const WINDOW_FRAME_MAT = new THREE.MeshPhysicalMaterial({
  color: '#e8e0d8',
  transparent: true,
  opacity: 0
})

const WINDOW_CROSS_MAT = new THREE.MeshPhysicalMaterial({
  color: '#f0ebe5',
  roughness: 0.5
})

const WINDOW_GLASS_MAT = new THREE.MeshPhysicalMaterial({
  transparent: true,
  opacity: 0.15,
  roughness: 0.05,
  metalness: 0.0,
  transmission: 0.85,
  ior: 1.5,
  thickness: 0.01,
  side: THREE.DoubleSide
})

// ─── Dynamic Sky Shader (window view) ──────────────────────────────────────────

const skyVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const skyFragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  // Hash-based value noise for natural cloud textures
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f); // smoothstep interpolation
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.0;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Cycle period: ~60 seconds for a full day cycle
    float cycle = mod(uTime * 0.0166, 1.0);

    // Sky gradient: blue at top → warm horizon
    vec3 dayTop = vec3(0.4, 0.65, 0.95);
    vec3 dayHorizon = vec3(0.75, 0.85, 0.95);
    vec3 sunsetTop = vec3(0.2, 0.25, 0.5);
    vec3 sunsetHorizon = vec3(0.95, 0.55, 0.25);

    // Blend between day and sunset based on cycle
    float sunsetFactor = smoothstep(0.4, 0.7, cycle) * (1.0 - smoothstep(0.7, 0.85, cycle));
    vec3 topColor = mix(dayTop, sunsetTop, sunsetFactor);
    vec3 horizonColor = mix(dayHorizon, sunsetHorizon, sunsetFactor);

    float y = vUv.y;
    vec3 color = mix(horizonColor, topColor, smoothstep(0.0, 1.0, y));

    // Layered FBM noise for natural cloud coverage
    float cloud = fbm(vUv * 4.0 + uTime * 0.02);
    cloud = smoothstep(0.4, 0.7, cloud) * 0.35;
    color += vec3(cloud * 0.9, cloud * 0.95, cloud);

    gl_FragColor = vec4(color, 1.0);
  }
`

function DynamicSky({ reducedMotion = false }: { reducedMotion?: boolean }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const matRef = useRef<THREE.ShaderMaterial>(null)

  useFrame((state) => {
    if (matRef.current) {
      // Slow sky shader speed when reducedMotion (1/8th normal rate)
      const speed = reducedMotion ? 0.125 : 1
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime * speed
    }
  })

  return (
    <mesh rotation={[0, -Math.PI / 2, 0]}>
      <planeGeometry args={[1.2, 1]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={skyVertexShader}
        fragmentShader={skyFragmentShader}
        uniforms={uniforms}
      />
    </mesh>
  )
}

// ─── Curtain Sway Animation ────────────────────────────────────────────────────

interface CurtainProps {
  position: [number, number, number]
  rotation?: [number, number, number]
  reducedMotion?: boolean
}

function Curtain({ position, rotation, reducedMotion = false }: CurtainProps) {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (!meshRef.current) return
    // Gentle sine-wave sway via vertex displacement — skip when reducedMotion
    if (!reducedMotion) {
      const t = state.clock.elapsedTime
      meshRef.current.rotation.z = Math.sin(t * 0.3) * 0.015
    }
  })

  return (
    <mesh ref={meshRef} position={position} rotation={rotation}>
      <planeGeometry args={[0.55, 1.1]} />
      <primitive object={CURTAIN_MAT} attach="material" />
    </mesh>
  )
}

// ─── Exported Component ─────────────────────────────────────────────────────────

export default function EnvironmentEffects() {
  const { particleScale, reducedMotion } = usePerformanceLevel()

  // Apply envMap to window glass material (shared singleton, ref-counted)
  const envMapHandle = useMemo(() => acquireSharedEnvMap(), [])
  const envMap = envMapHandle.texture
  useEffect(() => {
    WINDOW_GLASS_MAT.envMap = envMap
    WINDOW_GLASS_MAT.envMapIntensity = 0.5
    WINDOW_GLASS_MAT.needsUpdate = true
    return () => {
      WINDOW_GLASS_MAT.envMap = null
      WINDOW_GLASS_MAT.needsUpdate = true
      envMapHandle.release()
    }
  }, [envMap, envMapHandle])

  return (
    <group>
      {/* Dust & steam particles — fully disabled when reducedMotion */}
      {!reducedMotion && particleScale > 0 && <DustParticles />}
      {!reducedMotion && particleScale > 0 && <SteamParticles />}

      {/* Window with dynamic sky */}
      <group position={[3.95, 2.2, -1]}>
        <DynamicSky reducedMotion={reducedMotion} />
        {/* Glass pane in front of sky — semi-transparent reflection */}
        <mesh position={[0.005, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.2, 1]} />
          <primitive object={WINDOW_GLASS_MAT} attach="material" />
        </mesh>
        {/* Window frame */}
        <mesh position={[-0.01, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.3, 1.1]} />
          <primitive object={WINDOW_FRAME_MAT} attach="material" />
        </mesh>
        {/* Window cross bars */}
        <mesh position={[0, 0, 0.01]} rotation={[0, -Math.PI / 2, 0]}>
          <boxGeometry args={[1.22, 0.02, 0.02]} />
          <primitive object={WINDOW_CROSS_MAT} attach="material" />
        </mesh>
        <mesh position={[0, 0, 0.01]} rotation={[0, -Math.PI / 2, 0]}>
          <boxGeometry args={[0.02, 1.02, 0.02]} />
          <primitive object={WINDOW_CROSS_MAT} attach="material" />
        </mesh>
      </group>

      {/* Curtains — sway disabled when reducedMotion */}
      <Curtain position={[3.93, 2.2, -0.2]} rotation={[0, -Math.PI / 2, 0]} reducedMotion={reducedMotion} />
      <Curtain position={[3.93, 2.2, -1.8]} rotation={[0, -Math.PI / 2, 0]} reducedMotion={reducedMotion} />
    </group>
  )
}

export { Curtain, DustParticles, DynamicSky, SteamParticles }
