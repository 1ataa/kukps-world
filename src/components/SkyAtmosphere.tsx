import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAppSettings, type TimeOfDay } from '../hooks/useAppSettings'

const ATMOSPHERE: Record<
  TimeOfDay,
  {
    bg: string
    fog: string
    fogNear: number
    fogFar: number
    hemiSky: string
    hemiGround: string
    hemiInt: number
    ambientInt: number
    ambientColor: string
    sunPos: [number, number, number]
    sunColor: string
    sunInt: number
    fillColor: string
    fillInt: number
  }
> = {
  day: {
    bg: '#b8e3f8',
    fog: '#dceef7',
    fogNear: 42,
    fogFar: 118,
    hemiSky: '#d4f0ff',
    hemiGround: '#a2cc82',
    hemiInt: 1.15,
    ambientInt: 0.28,
    ambientColor: '#fff6e6',
    sunPos: [26, 36, 22],
    sunColor: '#ffefc9',
    sunInt: 2.15,
    fillColor: '#cce8ff',
    fillInt: 0.45,
  },
  sunset: {
    bg: '#f2a48c',
    fog: '#f6c2b0',
    fogNear: 38,
    fogFar: 112,
    hemiSky: '#ffc4a8',
    hemiGround: '#7a8a68',
    hemiInt: 0.95,
    ambientInt: 0.34,
    ambientColor: '#ffd9c0',
    sunPos: [-32, 14, -22],
    sunColor: '#ffca88',
    sunInt: 1.9,
    fillColor: '#c4b5fd',
    fillInt: 0.48,
  },
  night: {
    bg: '#162447',
    fog: '#1f2f56',
    fogNear: 36,
    fogFar: 116,
    hemiSky: '#6384b8',
    hemiGround: '#2f4558',
    hemiInt: 0.92,
    ambientInt: 0.38,
    ambientColor: '#9fb8e8',
    sunPos: [-28, 34, -36],
    sunColor: '#b7d5ff',
    sunInt: 1.15,
    fillColor: '#4c5b8c',
    fillInt: 0.42,
  },
}

function AuroraRibbons({ opacity }: { opacity: number }) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: opacity },
    }),
    [],
  )

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float wave = sin(pos.x * 0.08 + uTime * 0.45) * 3.2 + cos(pos.x * 0.14 - uTime * 0.28) * 1.6;
            pos.z += wave;
            pos.y += sin(pos.x * 0.06 + uTime * 0.32) * 1.4;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
            float edgeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
            float shimmer = 0.72 + 0.28 * sin(vUv.x * 16.0 - uTime * 0.9);
            vec3 c1 = vec3(0.08, 0.92, 0.62); // emerald
            vec3 c2 = vec3(0.22, 0.75, 0.98); // sky cyan
            vec3 c3 = vec3(0.68, 0.45, 0.98); // soft violet
            vec3 col = mix(c1, mix(c2, c3, vUv.y), smoothstep(0.15, 0.85, vUv.x));
            float alpha = edgeX * edgeY * shimmer * uOpacity;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    [uniforms],
  )

  useEffect(() => {
    return () => {
      mat.dispose()
    }
  }, [mat])

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uOpacity.value = THREE.MathUtils.lerp(uniforms.uOpacity.value, opacity, 0.04)
  })

  if (opacity <= 0.005) return null

  return (
    <group>
      <mesh position={[-8, 36, -54]} rotation={[0.2, 0.22, 0.06]} material={mat}>
        <planeGeometry args={[92, 16, 36, 4]} />
      </mesh>
      <mesh position={[16, 41, -48]} rotation={[0.25, -0.35, -0.04]} material={mat}>
        <planeGeometry args={[76, 13, 30, 4]} />
      </mesh>
      <mesh position={[-28, 39, -32]} rotation={[0.22, 0.78, 0.05]} material={mat}>
        <planeGeometry args={[68, 12, 26, 4]} />
      </mesh>
    </group>
  )
}

function NightStars({ visible }: { visible: boolean }) {
  const pointsRef = useRef<THREE.Points>(null)
  const geo = useMemo(() => {
    const count = 210
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180)
      const phi = 0.12 + ((i * 73) % 100) / 100 * 0.42 * Math.PI
      const r = 72 + (i % 5) * 4
      positions[i * 3] = Math.cos(theta) * Math.sin(phi) * r
      positions[i * 3 + 1] = 20 + Math.cos(phi) * r * 0.55
      positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [])

  useEffect(() => {
    return () => {
      geo.dispose()
    }
  }, [geo])

  useFrame((state) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.008
    }
  })

  if (!visible) return null

  return (
    <points ref={pointsRef} geometry={geo}>
      <pointsMaterial
        color="#f8fafc"
        size={0.85}
        sizeAttenuation
        transparent
        opacity={0.92}
        depthWrite={false}
      />
    </points>
  )
}

export default function SkyAtmosphere() {
  const { timeOfDay } = useAppSettings()
  const cfg = ATMOSPHERE[timeOfDay]
  const isNight = timeOfDay === 'night'
  const isSunset = timeOfDay === 'sunset'

  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.fog, cfg.fogNear, cfg.fogFar]} />

      <hemisphereLight args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiInt]} />
      <ambientLight intensity={cfg.ambientInt} color={cfg.ambientColor} />

      <directionalLight
        position={cfg.sunPos}
        intensity={cfg.sunInt}
        color={cfg.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-44}
        shadow-camera-right={44}
        shadow-camera-top={44}
        shadow-camera-bottom={-58}
        shadow-camera-near={5}
        shadow-camera-far={120}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />

      <directionalLight position={[-22, 16, -18]} intensity={cfg.fillInt} color={cfg.fillColor} />

      {/* Stars & Aurora */}
      <NightStars visible={isNight} />
      <AuroraRibbons opacity={isNight ? 0.42 : isSunset ? 0.1 : 0} />

      {/* Soft glowing moon visible at night & sunset */}
      {(isNight || isSunset) && (
        <group position={[-32, isNight ? 34 : 20, -48]}>
          <mesh>
            <dodecahedronGeometry args={[3.1, 1]} />
            <meshBasicMaterial color={isNight ? '#fef9c3' : '#fed7aa'} />
          </mesh>
          <mesh>
            <sphereGeometry args={[4.6, 12, 12]} />
            <meshBasicMaterial
              color={isNight ? '#bfdbfe' : '#fdba74'}
              transparent
              opacity={isNight ? 0.2 : 0.14}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      )}
    </>
  )
}
