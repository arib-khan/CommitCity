import { Canvas, useFrame, useThree, ThreeEvent } from '@react-three/fiber'
import { AdaptiveDpr, OrbitControls } from '@react-three/drei'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  Component,
  type ReactNode,
} from 'react'
import * as THREE from 'three'
import { Heatmap } from './Heatmap'
import { exportSummary } from './export'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { THEMES, getCycle, formatDate, hash, dateKey } from './model'
import { cityLayout, type Plot } from './cityLayout'
import type { YearData, Settings, Day } from './types'
export type CityAction = 'reset' | 'zoom-in' | 'zoom-out' | 'export' | 'transparent' | 'poster'
interface Shape {
  p: [number, number, number]
  s: [number, number, number]
  c: string
  plot?: Plot
  r?: number
}
const dummy = new THREE.Object3D(),
  color = new THREE.Color()
function Batch({
  items,
  kind = 'box',
  emissive = false,
  pick,
}: {
  items: Shape[]
  kind?: 'box' | 'cone' | 'sphere' | 'cylinder'
  emissive?: boolean
  pick?: { hover: (p: Plot | null, e: ThreeEvent<PointerEvent>) => void; click: (p: Plot) => void }
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geometry = useMemo(
    () =>
      kind === 'cone'
        ? new THREE.ConeGeometry(0.5, 1, 5)
        : kind === 'sphere'
          ? new THREE.IcosahedronGeometry(0.5, 0)
          : kind === 'cylinder'
            ? new THREE.CylinderGeometry(0.5, 0.5, 1, 7)
            : new THREE.BoxGeometry(1, 1, 1),
    [kind],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    items.forEach((item, i) => {
      dummy.position.set(...item.p)
      dummy.rotation.set(0, item.r || 0, 0)
      dummy.scale.set(...item.s)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color.set(item.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  if (!items.length) return null
  return (
    <instancedMesh
      key={items.length}
      ref={ref}
      args={[geometry, undefined, items.length]}
      castShadow={!!pick}
      receiveShadow
      onPointerMove={
        pick
          ? (e) => {
              e.stopPropagation()
              pick.hover(items[e.instanceId ?? 0]?.plot || null, e)
            }
          : undefined
      }
      onPointerOut={pick ? (e) => pick.hover(null, e) : undefined}
      onClick={
        pick
          ? (e) => {
              e.stopPropagation()
              const p = items[e.instanceId ?? 0]?.plot
              if (p) pick.click(p)
            }
          : undefined
      }
    >
      <meshStandardMaterial
        roughness={emissive ? 0.52 : 0.74}
        metalness={emissive ? 0.25 : 0.1}
        emissive={emissive ? '#779480' : '#000000'}
        emissiveIntensity={emissive ? 0.42 : 0}
      />
    </instancedMesh>
  )
}
function Scene({
  data,
  settings,
  cycle,
  cameraAction,
  onHandled,
  onHover,
  onSelect,
  hidden,
}: {
  data: YearData
  settings: Settings
  cycle: string
  cameraAction: { action: CityAction; id: number } | null
  onHandled: (id: number) => void
  onHover: (p: Plot | null, e: ThreeEvent<PointerEvent>) => void
  onSelect: (p: Plot) => void
  hidden: boolean
}) {
  const { camera, gl, scene, size, invalidate, performance } = useThree(),
    controls = useRef<OrbitControlsImpl>(null),
    group = useRef<THREE.Group>(null)
  const theme = THEMES[settings.theme],
    night = cycle === 'night',
    sunset = cycle === 'sunset',
    low = settings.graphics === 'low',
    reduced =
      settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const shapes = useMemo(() => {
    const plots = cityLayout(data.year, data.days, settings.height),
      body: Shape[] = [],
      roofs: Shape[] = [],
      details: Shape[] = [],
      windows: Shape[] = [],
      parks: Shape[] = [],
      trees: Shape[] = [],
      trunks: Shape[] = [],
      cones: Shape[] = [],
      lights: Shape[] = [],
      road: Shape[] = [],
      water: Shape[] = []
    const add = (arr: Shape[], p: Shape['p'], s: Shape['s'], c: string, plot?: Plot, r?: number) =>
      arr.push({ p, s, c, plot, r })
    const available = new Set(data.days.map((d) => d.date))
    for (const p of plots) {
      const { x, z, h, seed, count } = p
      const future = !available.has(p.date)
      add(
        parks,
        [x, 0.035, z],
        [0.94, 0.08, 0.94],
        future ? '#38443e' : count ? theme.ground : settings.greenery ? theme.tree : theme.ground,
        p,
      )
      if (!count) {
        if (settings.greenery && !future && seed > 0.32) {
          add(trunks, [x - 0.16, 0.23, z + 0.1], [0.055, 0.35, 0.055], '#876f55')
          add(trees, [x - 0.16, 0.47, z + 0.1], [0.38, 0.48, 0.38], theme.tree)
          if (seed > 0.78)
            add(trees, [x + 0.2, 0.28, z - 0.15], [0.22, 0.36, 0.22], theme.colors[0])
        }
        continue
      }
      const width = 0.59 + seed * 0.21,
        depth = 0.64 + (1 - seed) * 0.12,
        col = settings.color || theme.colors[Math.min(3, Math.floor((count - 1) / 4))],
        cozy = settings.theme === 'Cozy Town',
        space = settings.theme === 'Space Colony'
      const H = cozy ? Math.min(h, 1.8) : h,
        stepped = seed > 0.6 && H > 1.9 && !cozy
      add(
        body,
        [x, H * (stepped ? 0.39 : 0.5) + 0.09, z],
        [width, H * (stepped ? 0.78 : 1), depth],
        col,
        p,
      )
      if (stepped) {
        add(
          body,
          [x + 0.08, H * 0.89 + 0.09, z - 0.05],
          [width * 0.65, H * 0.22, depth * 0.68],
          theme.colors[1],
          p,
        )
      }
      add(
        roofs,
        [x, H + 0.12, z],
        [stepped ? width * 0.7 : width + 0.035, 0.085, stepped ? depth * 0.72 : depth + 0.035],
        theme.colors[1],
      )
      if (cozy) {
        add(
          cones,
          [x, H + 0.34, z],
          [width * 1.27, 0.48, depth * 1.27],
          seed > 0.5 ? '#8f5844' : '#85715f',
          undefined,
          Math.PI / 4,
        )
      } else if (space) {
        add(trees, [x, H + 0.25, z], [width * 0.62, 0.37, width * 0.62], theme.window)
      } else if (settings.decorations && data.total >= 100 && seed > 0.82 && H > 2) {
        add(details, [x, H + 0.38, z], [0.045, 0.51, 0.045], theme.colors[0])
        add(lights, [x, H + 0.66, z], [0.095, 0.095, 0.095], theme.window)
      } else if (settings.greenery && seed < 0.25)
        add(details, [x, H + 0.17, z], [width * 0.62, 0.09, depth * 0.66], theme.tree)
      else if (seed > 0.4)
        add(details, [x, H + 0.19, z], [width * 0.33, 0.16, depth * 0.35], theme.colors[0])
      if (settings.windows && !low) {
        const floor = Math.floor(H / 0.29)
        const wc = night || sunset ? theme.window : '#283d38'
        for (let f = 0; f < floor; f++) {
          const y = 0.26 + f * 0.29
          if (stepped && y > H * 0.76) continue
          for (let j = -1; j <= 1; j++) {
            if (night && hash(p.date + f + j) < 0.2) continue
            add(
              windows,
              [x + j * width * 0.26, y, z + depth / 2 + 0.008],
              [width * 0.13, 0.105, 0.017],
              wc,
            )
            add(
              windows,
              [x + width / 2 + 0.008, y, z + j * depth * 0.26],
              [0.017, 0.105, depth * 0.13],
              wc,
            )
          }
        }
      }
    }
    // Four quarter districts, with an avenue grid and promenade separating them.
    for (let q = 0; q < 4; q++) {
      const ox = (q % 2) * 16.5 - 15,
        oz = Math.floor(q / 2) * 9.6 - 7.9
      add(road, [ox + 6.7, -0.05, oz + 3.08], [15.1, 0.13, 8.25], theme.road)
      add(road, [ox + 6.7, -0.035, oz - 1.04], [15.4, 0.1, 0.38], theme.colors[0])
      add(road, [ox + 6.7, -0.035, oz + 7.2], [15.4, 0.1, 0.38], theme.colors[0])
      if (settings.greenery)
        for (let i = 0; i < 7; i++) {
          const xx = ox + i * 2.12
          add(trunks, [xx, 0.28, oz + 7.21], [0.06, 0.4, 0.06], '#82715c')
          add(trees, [xx, 0.54, oz + 7.21], [0.45, 0.55, 0.45], theme.tree)
          if (i % 2 === 0) {
            add(details, [xx + 0.55, 0.39, oz + 7.21], [0.045, 0.7, 0.045], theme.colors[1])
            add(lights, [xx + 0.55, 0.77, oz + 7.21], [0.13, 0.1, 0.13], theme.window)
          }
        }
    }
    add(water, [0.23, -0.1, 0.34], [33, 0.09, 0.79], night ? '#173c44' : '#477b83')
    for (let i = 0; i < 4; i++)
      add(road, [-12 + i * 8, 0.045, 0.34], [0.65, 0.13, 1.37], theme.colors[1])
    return { body, roofs, details, windows, parks, trees, trunks, cones, lights, road, water }
  }, [
    data.days,
    data.year,
    settings.height,
    settings.theme,
    settings.color,
    settings.greenery,
    settings.windows,
    settings.decorations,
    data.total,
    night,
    sunset,
    low,
    theme,
  ])
  const fit = () => {
    if (camera instanceof THREE.OrthographicCamera) {
      camera.zoom = Math.min(size.width / 36, size.height / 24) * (size.width < 500 ? 0.73 : 0.91)
      camera.updateProjectionMatrix()
    } else if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 46
      camera.aspect = size.width / size.height
      camera.updateProjectionMatrix()
    }
    invalidate()
  }
  const reset = () => {
    const mode = settings.camera
    if (mode === 'top') camera.position.set(0.01, 55, 0.01)
    else if (mode === 'perspective') camera.position.set(27, 16, 35)
    else camera.position.set(28, 30, 34)
    camera.lookAt(0, 0, 0)
    controls.current?.target.set(0, 0, 0)
    controls.current?.update()
    fit()
  }
  useEffect(() => {
    reset()
  }, [settings.camera, size.width, size.height])
  useEffect(() => {
    scene.background = new THREE.Color(settings.background || theme.sky)
    if (sunset && !settings.background) scene.background.lerp(new THREE.Color('#554033'), 0.35)
    scene.fog = new THREE.Fog(scene.background, 75, 150)
    invalidate()
  }, [theme, night, sunset, settings.background, scene])
  useEffect(() => {
    if (group.current && !reduced) {
      group.current.scale.y = 0.04
      invalidate()
    }
  }, [data.year, data.days, reduced])
  useFrame((_, delta) => {
    if (!group.current || reduced) return
    if (group.current.scale.y < 0.999) {
      group.current.scale.y = THREE.MathUtils.lerp(group.current.scale.y, 1, Math.min(1, delta * 6))
      invalidate()
    }
  })
  useEffect(() => {
    if (!cameraAction) return
    const action = cameraAction.action
    if (action === 'reset') reset()
    else if (action === 'zoom-in' || action === 'zoom-out') {
      if (camera instanceof THREE.OrthographicCamera) {
        camera.zoom = THREE.MathUtils.clamp(
          camera.zoom * (action === 'zoom-in' ? 1.22 : 0.82),
          5,
          100,
        )
        camera.updateProjectionMatrix()
      } else {
        camera.position.multiplyScalar(action === 'zoom-in' ? 0.82 : 1.22)
        controls.current?.update()
      }
      invalidate()
    } else if (action === 'export' || action === 'transparent' || action === 'poster') {
      const old = scene.background,
        oldRatio = gl.getPixelRatio()
      try {
        if (action === 'transparent') {
          scene.background = null
          gl.setClearAlpha(0)
        }
        gl.setPixelRatio(Math.min(3, Math.max(2, oldRatio)))
        gl.render(scene, camera)
        if (action === 'poster') {
          exportSummary(data, true, gl.domElement)
          onHandled(cameraAction.id)
          return
        }
        const a = document.createElement('a')
        a.download = `commitcity-${data.year}${action === 'transparent' ? '-transparent' : ''}.png`
        a.href = gl.domElement.toDataURL('image/png')
        a.click()
      } finally {
        scene.background = old
        gl.setClearAlpha(1)
        gl.setPixelRatio(oldRatio)
        invalidate()
      }
    }
    onHandled(cameraAction.id)
  }, [cameraAction?.id])
  const intensity = settings.lighting
  return (
    <>
      <ambientLight intensity={(night ? 0.8 : 1.65) * intensity} />
      <hemisphereLight
        color={night ? '#b8d8fb' : '#d7f5e7'}
        groundColor={night ? '#2f3d45' : '#52655b'}
        intensity={intensity * (night ? 1.2 : 1.45)}
      />
      <directionalLight
        position={[-16, 28, 12]}
        intensity={(night ? 1.05 : 2.1) * intensity}
        color={sunset ? '#ffd09a' : '#e4f5ed'}
        castShadow={!low}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-23}
        shadow-camera-right={23}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-bias={-0.0005}
      />
      <group>
        <mesh position={[0, -0.37, 0]} receiveShadow>
          <boxGeometry args={[34, 0.6, 19.9]} />
          <meshStandardMaterial color={theme.ground} roughness={0.95} />
        </mesh>
        <mesh position={[0, -0.75, 0]} receiveShadow>
          <boxGeometry args={[35, 0.16, 20.7]} />
          <meshStandardMaterial color={theme.road} />
        </mesh>
        <Batch items={shapes.road} />
        <Batch items={shapes.water} />
        <Batch items={shapes.parks} pick={{ hover: onHover, click: onSelect }} />
        <group ref={group}>
          <Batch items={shapes.body} pick={{ hover: onHover, click: onSelect }} />
          <Batch items={shapes.roofs} />
          <Batch items={shapes.details} />
          <Batch items={shapes.windows} emissive={night || sunset} />
          <Batch items={shapes.trunks} kind="cylinder" />
          <Batch items={shapes.trees} kind="sphere" />
          <Batch items={shapes.cones} kind="cone" />
          <Batch items={shapes.lights} emissive={night || sunset} />
        </group>
      </group>
      {settings.graphics === 'auto' && <AdaptiveDpr />}
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping={!reduced}
        dampingFactor={0.13}
        autoRotate={settings.autoRotate && !hidden && !reduced}
        autoRotateSpeed={0.4}
        minZoom={5}
        maxZoom={100}
        maxPolarAngle={Math.PI / 2.1}
        onStart={() => {
          if (settings.graphics === 'auto') performance.regress()
        }}
        onChange={() => invalidate()}
      />
    </>
  )
}
class WebGLError extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
function supportsWebGL() {
  try {
    const c = document.createElement('canvas'),
      g = c.getContext('webgl2')
    if (!g) return false
    g.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}
export default function City({
  data,
  settings,
  cameraAction,
  onHandled,
  onSelect,
}: {
  data: YearData
  settings: Settings
  cameraAction: { action: CityAction; id: number } | null
  onHandled: (id: number) => void
  onSelect: (day: Day) => void
}) {
  const [hover, setHover] = useState<{ plot: Plot; x: number; y: number } | null>(null),
    [hidden, setHidden] = useState(document.hidden),
    [cycle, setCycle] = useState(getCycle(settings.cycle)),
    [supported] = useState(supportsWebGL)
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const update = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  useEffect(() => {
    setCycle(getCycle(settings.cycle))
    const timer = setInterval(() => setCycle(getCycle(settings.cycle)), 60000)
    return () => clearInterval(timer)
  }, [settings.cycle])
  useEffect(() => {
    if (
      (settings.graphics === '2d' || !supported) &&
      cameraAction &&
      ['export', 'transparent', 'poster'].includes(cameraAction.action)
    ) {
      exportSummary(data, cameraAction.action === 'poster')
      onHandled(cameraAction.id)
    }
  }, [cameraAction?.id])
  const fallback = (
    <div className="fallback">
      <strong>Contribution map</strong>
      <span className="muted">2D mode · select any day to inspect contributions</span>
      <Heatmap data={data} onSelect={onSelect} />
    </div>
  )
  if (settings.graphics === '2d' || !supported) return fallback
  const dpr =
    settings.graphics === 'high'
      ? ([1, 2] as [number, number])
      : settings.graphics === 'low'
        ? ([1, 1] as [number, number])
        : ([1, 1.5] as [number, number])
  return (
    <div className="city-canvas" ref={wrap} onMouseLeave={() => setHover(null)}>
      <WebGLError fallback={fallback}>
        <Canvas
          key={settings.camera}
          orthographic={settings.camera !== 'perspective'}
          dpr={dpr}
          shadows={settings.graphics !== 'low'}
          camera={{
            position: [28, 30, 34],
            zoom: settings.camera === 'perspective' ? 1 : 15,
            near: 0.1,
            far: 150,
          }}
          frameloop={hidden ? 'never' : settings.autoRotate ? 'always' : 'demand'}
          gl={{
            antialias: settings.graphics !== 'low',
            alpha: true,
            preserveDrawingBuffer: true,
            powerPreference: 'low-power',
          }}
        >
          <Scene
            data={data}
            settings={settings}
            cycle={cycle}
            cameraAction={cameraAction}
            onHandled={onHandled}
            hidden={hidden}
            onHover={(plot, e) => {
              if (plot) {
                const rect = wrap.current?.getBoundingClientRect()
                setHover({
                  plot,
                  x: e.nativeEvent.clientX - (rect?.left || 0),
                  y: e.nativeEvent.clientY - (rect?.top || 0),
                })
              } else setHover(null)
            }}
            onSelect={onSelect}
          />
        </Canvas>
      </WebGLError>
      {hover && (
        <div
          className="city-tooltip"
          style={{
            left: Math.min(hover.x + 15, (wrap.current?.clientWidth || 500) - 182),
            top: Math.max(10, hover.y - 70),
          }}
        >
          <span>{formatDate(hover.plot.date)}</span>
          <strong>
            {hover.plot.date > dateKey() ? 'Future plot' : hover.plot.count + ' contributions'}
          </strong>
          {data.activity.some((a) => dateKey(new Date(a.date)) === hover.plot.date) && (
            <small>
              {data.activity.filter((a) => dateKey(new Date(a.date)) === hover.plot.date).length}{' '}
              available events ·{' '}
              {Array.from(
                new Set(
                  data.activity
                    .filter((a) => dateKey(new Date(a.date)) === hover.plot.date)
                    .map((a) => a.repo.split('/').at(-1)),
                ),
              )
                .slice(0, 2)
                .join(', ')}
            </small>
          )}
          <small>Click to inspect day</small>
        </div>
      )}
    </div>
  )
}
