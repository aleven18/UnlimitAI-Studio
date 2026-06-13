/**
 * Minimal standalone entry for AI Office visual QA.
 * Uses React refs + R3F's imperative API to avoid Canvas remounting on state changes.
 */
import { Canvas } from '@react-three/fiber'
import { Avatar, AvatarStateMachine, CameraController, OfficeRoom, PostProcessing } from '@renderer/components/AIOffice'
import type { AnimationState } from '@renderer/components/AIOffice/AnimationStateMachine'
import React from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'

type AvatarStyle = 'realistic' | 'cartoon' | 'q'

// ─── Shared mutable state (no React re-renders for Canvas props) ──
const appState = {
  animationState: 'idle' as AnimationState,
  avatarStyle: 'cartoon' as AvatarStyle,
  cameraPreset: 'overview',
  autoRotate: false,
  postProcessing: true,
  stateMachine: new AvatarStateMachine()
}

// ─── FPS Counter ──────────────────────────────────────────────────
function FpsCounter() {
  const [fps, setFps] = React.useState(0)
  const fc = React.useRef(0)
  const lt = React.useRef(performance.now())
  React.useEffect(() => {
    let raf: number
    const tick = () => {
      fc.current++
      const now = performance.now()
      if (now - lt.current >= 1000) {
        setFps(fc.current)
        fc.current = 0
        lt.current = now
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div
      id="fps-display"
      style={{
        position: 'absolute',
        top: 16,
        right: 16,
        background: 'rgba(0,0,0,0.5)',
        padding: '6px 12px',
        borderRadius: 6,
        fontFamily: 'monospace',
        fontSize: 13,
        color: '#4ade80'
      }}>
      {fps} FPS
    </div>
  )
}

// ─── Scene reads from mutable state on every frame ────────────────
function AnimatedAvatar() {
  // Use useFrame to continuously sync animation state
  React.useEffect(() => {
    // The Avatar component already uses useFrame internally
    // and reads from the stateMachine. We just need to ensure
    // the animationState prop updates.
  })

  return (
    <Avatar
      animationState={appState.animationState}
      stateMachine={appState.stateMachine}
      style={appState.avatarStyle}
    />
  )
}

function AnimatedCamera() {
  return (
    <CameraController
      preset={appState.cameraPreset}
      autoRotate={appState.autoRotate}
      animationState={appState.animationState}
    />
  )
}

function ConditionalPostFX() {
  return appState.postProcessing ? <PostProcessing enabled={true} /> : null
}

function SceneContent() {
  return (
    <>
      <OfficeRoom />
      <AnimatedAvatar />
      <AnimatedCamera />
      <ConditionalPostFX />
    </>
  )
}

// ─── State management via DOM events (avoids React re-renders) ────
function updateScene() {
  // Dispatch a custom event that triggers re-render of overlay controls
  // but the Canvas children use refs / mutable state
  window.dispatchEvent(new CustomEvent('ai-office-state-change'))
}

// ─── Controls (HTML overlay, not inside Canvas) ───────────────────
const btnStyle: React.CSSProperties = {
  padding: '8px 14px',
  border: '1px solid rgba(255,255,255,0.3)',
  background: 'rgba(0,0,0,0.5)',
  color: 'white',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 13
}

const btnActive: React.CSSProperties = {
  ...btnStyle,
  background: '#1677ff',
  borderColor: '#1677ff'
}

const segBase: React.CSSProperties = {
  padding: '4px 10px',
  fontSize: 12,
  cursor: 'pointer',
  borderRadius: 4,
  color: 'rgba(255,255,255,0.7)'
}

const segActive: React.CSSProperties = {
  ...segBase,
  background: '#1677ff',
  color: 'white'
}

function Controls() {
  const [, setTick] = React.useState(0)

  React.useEffect(() => {
    const handler = () => setTick((v) => v + 1)
    window.addEventListener('ai-office-state-change', handler)
    return () => window.removeEventListener('ai-office-state-change', handler)
  }, [])

  const setState = (newState: AnimationState) => {
    if (newState === 'idle') {
      const stopMap: Record<string, unknown> = {
        talking: { type: 'STOP_TALKING' },
        working: { type: 'STOP_WORKING' },
        resting: { type: 'STOP_RESTING' }
      }
      if (stopMap[appState.animationState]) {
        appState.animationState = appState.stateMachine.send(stopMap[appState.animationState])
      }
    } else {
      const eventMap: Record<string, unknown> = {
        talking: appState.animationState === 'talking' ? { type: 'STOP_TALKING' } : { type: 'START_TALKING' },
        working: appState.animationState === 'working' ? { type: 'STOP_WORKING' } : { type: 'START_WORKING' },
        resting: appState.animationState === 'resting' ? { type: 'STOP_RESTING' } : { type: 'START_RESTING' }
      }
      if (eventMap[newState]) {
        appState.animationState = appState.stateMachine.send(eventMap[newState])
      }
    }
    updateScene()
  }

  const labels: Record<string, string> = { idle: '待机中', talking: '对话中', working: '工作中', resting: '休息中' }

  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          background: 'rgba(0,0,0,0.5)',
          padding: '6px 12px',
          borderRadius: 6,
          fontSize: 13,
          color: 'white'
        }}>
        {labels[appState.animationState] || appState.animationState}
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: 16,
          left: 16,
          right: 16,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end'
        }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['idle', 'talking', 'working', 'resting'] as AnimationState[]).map((s) => (
              <button key={s} style={appState.animationState === s ? btnActive : btnStyle} onClick={() => setState(s)}>
                {s}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 2, background: 'rgba(0,0,0,0.4)', borderRadius: 6, padding: 2 }}>
            {['overview', 'front-close', 'side-profile', 'over-shoulder', 'low-angle'].map((p) => (
              <div
                key={p}
                style={appState.cameraPreset === p ? segActive : segBase}
                onClick={() => {
                  appState.cameraPreset = p
                  updateScene()
                }}>
                {p}
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <div style={{ display: 'flex', gap: 2, background: 'rgba(0,0,0,0.4)', borderRadius: 6, padding: 2 }}>
            {(['cartoon', 'q', 'realistic'] as AvatarStyle[]).map((s) => (
              <div
                key={s}
                style={appState.avatarStyle === s ? segActive : segBase}
                onClick={() => {
                  appState.avatarStyle = s
                  updateScene()
                }}>
                {s}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              style={appState.autoRotate ? btnActive : btnStyle}
              onClick={() => {
                appState.autoRotate = !appState.autoRotate
                updateScene()
              }}>
              Rotate
            </button>
            <button
              style={appState.postProcessing ? btnActive : btnStyle}
              onClick={() => {
                appState.postProcessing = !appState.postProcessing
                updateScene()
              }}>
              FX
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── App (Canvas is never remounted) ──────────────────────────────
function App() {
  return (
    <div style={{ width: '100%', height: '100vh', position: 'relative', background: '#1a1a2e' }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [4, 4, 4], fov: 50, near: 0.1, far: 100 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.2,
          preserveDrawingBuffer: true
        }}
        onCreated={({ gl }) => {
          gl.shadowMap.enabled = true
          gl.shadowMap.type = THREE.PCFShadowMap
        }}
        style={{ width: '100%', height: '100%' }}>
        <SceneContent />
      </Canvas>
      <FpsCounter />
      <Controls />
    </div>
  )
}

const root = createRoot(document.getElementById('root')!)
root.render(<App />)
