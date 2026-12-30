import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAppSettings } from '../hooks/useAppSettings'

const FIREFLY_COUNT = 72

// Deterministic RNG so firefly clusters stay well-balanced every load
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export default function Fireflies() {
  const { timeOfDay } = useAppSettings()
  const pointsRef = useRef<THREE.Points>(null)

  const { geometry, material } = useMemo(() => {
    const rand = seededRandom(2027)
    const positions = new Float32Array(FIREFLY_COUNT * 3)
    const colors = new Float32Array(FIREFLY_COUNT * 3)
    const scales = new Float32Array(FIREFLY_COUNT)
    const phases = new Float32Array(FIREFLY_COUNT)

    const colGold = new THREE.Color('#ffe96b')
    const colLime = new THREE.Color('#c8ff70')
    const tmpCol = new THREE.Color()

    for (let i = 0; i < FIREFLY_COUNT; i++) {
      let x = 0
      let z = 0

      if (i < 26) {
        // Around pond banks
        const ang = rand() * Math.PI * 2
        const rx = 9.0 + rand() * 3.2
        const rz = 12.0 + rand() * 3.4
        x = Math.cos(ang) * rx
        z = Math.sin(ang) * rz
      } else if (i < 50) {
        // Meadow & pink trumpet tree avenues
        const side = i % 2 === 0 ? 1 : -1
        x = side * (11.2 + rand() * 8.5)
        z = -20 + rand() * 44
      } else {
        // Christmas cabin & pine forest zone
        x = (rand() - 0.5) * 20
        z = 36.5 + rand() * 15
      }

      const y = 0.45 + rand() * 2.3
      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z

      tmpCol.copy(colGold).lerp(colLime, rand())
      colors[i * 3] = tmpCol.r
      colors[i * 3 + 1] = tmpCol.g
      colors[i * 3 + 2] = tmpCol.b

      scales[i] = 16 + rand() * 20
      phases[i] = rand() * Math.PI * 2
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aScale;
        attribute float aPhase;
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          // Gentle organic floating & sway entirely on GPU
          p.y += sin(uTime * 0.9 + aPhase * 2.1) * 0.28 + sin(uTime * 0.42 + aPhase) * 0.14;
          p.x += cos(uTime * 0.55 + aPhase * 1.7) * 0.36;
          p.z += sin(uTime * 0.48 + aPhase * 1.3) * 0.32;

          // Unique flicker pulse per firefly
          float pulse = 0.5 + 0.5 * sin(uTime * (1.2 + fract(aPhase) * 1.6) + aPhase * 3.0);
          vAlpha = smoothstep(0.18, 0.95, pulse);
          vColor = aColor;

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aScale * (18.0 / max(1.0, -mvPos.z)) * (0.7 + 0.45 * vAlpha);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          // Soft glowing core + outer halo
          float glow = pow(1.0 - dist * 2.0, 2.2);
          gl_FragColor = vec4(vColor, glow * vAlpha * 0.92);
        }
      `,
    })

    return { geometry: geo, material: mat }
  }, [])

  useEffect(() => {
    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [geometry, material])

  useFrame((state) => {
    if (timeOfDay !== 'night') return
    material.uniforms.uTime.value = state.clock.elapsedTime
  })

  if (timeOfDay !== 'night') return null

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />
}
