import { useFrame } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

import { usePerformanceLevel } from '../../pages/ai-office/AIOfficePage'
import EnvironmentEffects from './EnvironmentEffects'
import {
  Bookshelf,
  CeilingDetails,
  DeskLamp,
  GlassCup,
  Laptop,
  Pen,
  Phone,
  PottedPlant,
  Rug,
  SideTable,
  WallPainting,
  Whiteboard
} from './office-components'
import { DESK_LEG_GEO } from './office-geometries'
import {
  BASEBOARD_MAT,
  CEILING_MAT,
  DESK_LEG_MAT,
  LIGHT_FIXTURE_MAT,
  METAL_DARK_MAT,
  PERIPHERAL_MAT
} from './office-materials'
import { InteractiveObject } from './SceneInteraction'
import { useEnvMapApplication } from './useEnvMapApplication'
import { useOfficeSceneMaterials } from './useOfficeSceneMaterials'
import { useOfficeScreenMaterials } from './useOfficeScreenMaterials'

export default function OfficeRoom() {
  const { shadowMapSize, reducedMotion } = usePerformanceLevel()
  const monitorLightRef = useRef<THREE.PointLight>(null)
  const plantRefs = useRef<THREE.Group[]>([])
  const [lampOn, setLampOn] = useState(true)
  const toggleLamp = useCallback(() => setLampOn((v) => !v), [])

  const { woodTex, floorTex, wallNormal, envMapHandle, envMap, sideWallMat, floorMat, backWallMat, deskSurfaceMat } =
    useOfficeSceneMaterials()
  const { monitorScreenMat, laptopScreenMat, phoneScreenMat } = useOfficeScreenMaterials()

  useEnvMapApplication(envMap, phoneScreenMat)

  /** Desk legs merged into a single InstancedMesh (4 instances) */
  const deskLegInstances = useMemo(() => {
    const mesh = new THREE.InstancedMesh(DESK_LEG_GEO, DESK_LEG_MAT, 4)
    mesh.castShadow = true
    mesh.frustumCulled = false
    const m = new THREE.Matrix4()
    const positions: [number, number, number][] = [
      [-0.8, -0.35, 0.3],
      [0.8, -0.35, 0.3],
      [-0.8, -0.35, -0.3],
      [0.8, -0.35, -0.3]
    ]
    positions.forEach((pos, i) => {
      m.setPosition(pos[0], pos[1], pos[2])
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
    return mesh
  }, [])

  useEffect(() => {
    const dli = deskLegInstances
    return () => {
      dli.dispose()
    }
  }, [deskLegInstances])

  // Dispose GPU resources on unmount
  useEffect(() => {
    const swm = sideWallMat
    const fm = floorMat
    const bwm = backWallMat
    const dsm = deskSurfaceMat
    const msm = monitorScreenMat
    const lsm = laptopScreenMat
    const psm = phoneScreenMat
    return () => {
      woodTex.dispose()
      floorTex.dispose()
      wallNormal.dispose()
      envMapHandle.release()
      swm.dispose()
      fm.dispose()
      bwm.dispose()
      dsm.dispose()
      msm.dispose()
      lsm.dispose()
      psm.dispose()
    }
  }, [
    woodTex,
    floorTex,
    wallNormal,
    envMapHandle,
    sideWallMat,
    floorMat,
    backWallMat,
    deskSurfaceMat,
    monitorScreenMat,
    laptopScreenMat,
    phoneScreenMat
  ])

  // Monitor glow pulsing + plant leaf sway + screen brightness
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const glowFreq = reducedMotion ? 0.1 : 0.5
    if (monitorLightRef.current) {
      const pulse = Math.sin(t * glowFreq) * 0.15
      const flickerCycle = Math.sin(t * 0.7) * Math.sin(t * 1.3)
      const flicker = flickerCycle > 0.95 ? 0.3 : 0
      monitorLightRef.current.intensity = 0.5 + pulse + flicker
    }

    const screenFreq = reducedMotion ? 0.1 : 0.8
    monitorScreenMat.emissiveIntensity = 0.3 + Math.sin(t * screenFreq) * 0.05
    const laptopFreq = reducedMotion ? 0.08 : 0.6
    laptopScreenMat.emissiveIntensity = 0.2 + Math.sin(t * laptopFreq + 1.0) * 0.05
    const phoneFreq = reducedMotion ? 0.05 : 0.3
    phoneScreenMat.emissiveIntensity = 0.15 + Math.sin(t * phoneFreq + 2.0) * 0.05

    if (!reducedMotion) {
      plantRefs.current.forEach((ref, i) => {
        if (ref) {
          ref.rotation.z = Math.sin(t * 0.4 + i * 1.5) * 0.02
        }
      })
    }
  })

  return (
    <group>
      {/* ── Floor ── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={floorMat}>
        <planeGeometry args={[8, 8]} />
      </mesh>
      <mesh position={[0, 0.05, -3.97]} material={BASEBOARD_MAT}>
        <boxGeometry args={[7.9, 0.1, 0.06]} />
      </mesh>

      {/* ── Walls ── */}
      <mesh position={[0, 2, -4]} receiveShadow material={backWallMat}>
        <planeGeometry args={[8, 4]} />
      </mesh>
      <mesh position={[-4, 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow material={sideWallMat}>
        <planeGeometry args={[8, 4]} />
      </mesh>
      <mesh position={[4, 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow material={sideWallMat}>
        <planeGeometry args={[8, 4]} />
      </mesh>

      {/* ── Ceiling ── */}
      <mesh position={[0, 4, 0]} rotation={[Math.PI / 2, 0, 0]} material={CEILING_MAT}>
        <planeGeometry args={[8, 8]} />
      </mesh>
      <CeilingDetails position={[-1.5, 3.95, -1]} />

      {/* ── Main Desk ── */}
      <group position={[0, 0.7, -1.5]}>
        <mesh castShadow receiveShadow material={deskSurfaceMat}>
          <boxGeometry args={[1.8, 0.06, 0.8]} />
        </mesh>
        <primitive object={deskLegInstances} />
      </group>

      {/* ── Monitor ── */}
      <InteractiveObject
        nameKey="ai_office.interaction.monitor.name"
        descriptionKey="ai_office.interaction.monitor.description">
        <group position={[0, 1.2, -1.6]}>
          <mesh castShadow material={METAL_DARK_MAT}>
            <boxGeometry args={[0.9, 0.55, 0.03]} />
          </mesh>
          <mesh position={[0, 0, 0.02]} material={monitorScreenMat}>
            <planeGeometry args={[0.82, 0.47]} />
          </mesh>
          <mesh position={[0, -0.35, 0]} castShadow material={METAL_DARK_MAT}>
            <boxGeometry args={[0.06, 0.15, 0.06]} />
          </mesh>
          <mesh position={[0, -0.43, 0]} castShadow material={METAL_DARK_MAT}>
            <boxGeometry args={[0.3, 0.02, 0.2]} />
          </mesh>
          <pointLight ref={monitorLightRef} position={[0, 0, 0.5]} color="#4361ee" intensity={0.5} distance={3} />
        </group>
      </InteractiveObject>

      {/* ── Desk Props ── */}
      <InteractiveObject
        nameKey="ai_office.interaction.laptop.name"
        descriptionKey="ai_office.interaction.laptop.description">
        <Laptop position={[-0.5, 0.76, -1.3]} screenMaterial={laptopScreenMat} />
      </InteractiveObject>
      <Pen position={[0.15, 0.76, -1.15]} />
      <InteractiveObject
        nameKey="ai_office.interaction.phone.name"
        descriptionKey="ai_office.interaction.phone.description">
        <Phone position={[-0.65, 0.78, -1.5]} screenMaterial={phoneScreenMat} />
      </InteractiveObject>
      <InteractiveObject
        nameKey="ai_office.interaction.coffee.name"
        descriptionKey="ai_office.interaction.coffee.description">
        <GlassCup position={[0.7, 0.76, -1.2]} />
      </InteractiveObject>
      <InteractiveObject
        nameKey="ai_office.interaction.desk_lamp.name"
        descriptionKey="ai_office.interaction.desk_lamp.description"
        onClickAction={toggleLamp}>
        <DeskLamp position={[-0.75, 0.76, -1.5]} shadowMapSize={shadowMapSize} lampOn={lampOn} />
      </InteractiveObject>
      <mesh position={[-0.1, 0.76, -1.2]} castShadow material={PERIPHERAL_MAT}>
        <boxGeometry args={[0.4, 0.02, 0.15]} />
      </mesh>
      <mesh position={[0.3, 0.76, -1.2]} castShadow material={PERIPHERAL_MAT}>
        <boxGeometry args={[0.06, 0.02, 0.1]} />
      </mesh>

      <InteractiveObject
        nameKey="ai_office.interaction.bookshelf.name"
        descriptionKey="ai_office.interaction.bookshelf.description">
        <Bookshelf position={[-3, 0, -3.8]} />
      </InteractiveObject>
      <InteractiveObject
        nameKey="ai_office.interaction.whiteboard.name"
        descriptionKey="ai_office.interaction.whiteboard.description">
        <Whiteboard position={[2, 2.3, -3.95]} />
      </InteractiveObject>
      <WallPainting position={[-2, 2.5, -3.95]} />

      <group
        ref={(el) => {
          if (el) plantRefs.current[0] = el
        }}>
        <InteractiveObject
          nameKey="ai_office.interaction.potted_plant.name"
          descriptionKey="ai_office.interaction.potted_plant.description">
          <PottedPlant position={[3.2, 0, -2]} variant="leafy" />
        </InteractiveObject>
      </group>
      <group
        ref={(el) => {
          if (el) plantRefs.current[1] = el
        }}>
        <PottedPlant position={[3.5, 0, -3.2]} variant="cactus" />
      </group>
      <group
        ref={(el) => {
          if (el) plantRefs.current[2] = el
        }}>
        <PottedPlant position={[-3.2, 0, 2.5]} variant="succulent" />
      </group>

      <SideTable position={[-2, 0, 1]} />
      <Rug position={[0, 0.005, 0]} />

      {/* ── Lighting ── */}
      <hemisphereLight color="#b1d8f0" groundColor="#a08060" intensity={0.4} />
      <rectAreaLight
        position={[3.9, 2.5, -1]}
        width={1.2}
        height={1}
        intensity={2.0}
        color="#ffeedd"
        rotation={[0, -Math.PI / 2, 0]}
      />
      <pointLight
        position={[0, 3.8, 0]}
        intensity={1.0}
        color="#ffeedd"
        distance={10}
        castShadow
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
      />
      <mesh position={[0, 3.95, 0]} material={LIGHT_FIXTURE_MAT}>
        <cylinderGeometry args={[0.3, 0.3, 0.05, 16]} />
      </mesh>
      <directionalLight
        position={[4, 3, -1]}
        intensity={0.3}
        color="#ffeedd"
        castShadow
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
        shadow-camera-near={0.5}
        shadow-camera-far={15}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <EnvironmentEffects />
    </group>
  )
}
