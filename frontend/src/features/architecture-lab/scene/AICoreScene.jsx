import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

const INPUT_NODES = [
  { id: 'cibil', label: 'CIBIL Score', pos: [-4.1, 1.45, 0.15] },
  { id: 'foir', label: 'FOIR / EMI %', pos: [-4.1, 0.72, -0.2] },
  { id: 'lti', label: 'Loan-to-Income', pos: [-4.1, 0, 0.25] },
  { id: 'assets', label: 'Collateral / LTV', pos: [-4.1, -0.72, -0.2] },
  { id: 'dpd', label: 'Delinquencies', pos: [-4.1, -1.45, 0.15] },
]

const PREP_POS = [-1.45, 0, 0]
const MODEL_POS = [1.45, 0, 0]
const PROB_POS = [4.05, 0.85, 0]
const SHAP_POS = [4.05, -0.85, 0]

function DataPulse({ start, end, speed = 0.55, offset = 0, color = '#38bdf8' }) {
  const ref = useRef()
  const curve = useMemo(() => {
    const mid = [
      (start[0] + end[0]) / 2,
      (start[1] + end[1]) / 2 + 0.12,
      (start[2] + end[2]) / 2,
    ]
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(...start),
      new THREE.Vector3(...mid),
      new THREE.Vector3(...end),
    ])
  }, [start, end])

  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = (clock.getElapsedTime() * speed + offset) % 1
    ref.current.position.copy(curve.getPointAt(t))
  })

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.048, 24, 24]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={1.6}
        roughness={0.2}
      />
    </mesh>
  )
}

function CrispStageTag({ title, subtitle, active, accent = '#38bdf8', onClick }) {
  return (
    <Html center zIndexRange={[10, 0]}>
      <button
        type="button"
        onClick={onClick}
        className={`scene-node-tag ${active ? 'is-active' : ''}`}
        style={{ borderColor: active ? accent : 'rgba(255,255,255,0.16)' }}
      >
        <strong>{title}</strong>
        {subtitle && <span style={{ color: active ? accent : '#a1a1aa' }}>{subtitle}</span>}
      </button>
    </Html>
  )
}

function PrecisionModelCore({ engineMode, active, onSelect }) {
  const coreGroupRef = useRef()
  const ring1Ref = useRef()
  const ring2Ref = useRef()

  const ensembleNodes = useMemo(
    () => [
      [0, 0.62, 0],
      [-0.54, 0.25, 0.34],
      [0.54, 0.25, 0.34],
      [-0.5, -0.32, -0.32],
      [0.5, -0.32, -0.32],
      [0, -0.6, 0.28],
      [0, 0.02, -0.56],
    ],
    [],
  )

  useFrame((_, delta) => {
    if (coreGroupRef.current) {
      coreGroupRef.current.rotation.y += delta * 0.16
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.14
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.x -= delta * 0.11
    }
  })

  const accentColor = engineMode === 'high_ticket' ? '#d4a853' : '#38bdf8'

  if (engineMode === 'high_ticket') {
    return (
      <group position={MODEL_POS}>
        <group ref={coreGroupRef} onClick={onSelect}>
          <mesh castShadow receiveShadow>
            <octahedronGeometry args={[0.36, 2]} />
            <meshPhysicalMaterial
              color="#d4a853"
              emissive="#785819"
              emissiveIntensity={active ? 0.9 : 0.45}
              metalness={0.85}
              roughness={0.18}
              clearcoat={0.9}
              clearcoatRoughness={0.12}
            />
          </mesh>
          <mesh ref={ring1Ref} rotation={[Math.PI / 3, 0.2, 0]}>
            <torusGeometry args={[0.78, 0.015, 24, 140]} />
            <meshStandardMaterial color="#d4a853" metalness={0.9} roughness={0.2} />
          </mesh>
          {ensembleNodes.map((pos, idx) => (
            <group key={idx}>
              <mesh position={pos} castShadow>
                <icosahedronGeometry args={[0.14, 1]} />
                <meshPhysicalMaterial
                  color="#e4e4e7"
                  emissive="#38bdf8"
                  emissiveIntensity={0.25}
                  metalness={0.75}
                  roughness={0.22}
                />
              </mesh>
              <Line points={[[0, 0, 0], pos]} color="rgba(212, 168, 83, 0.45)" lineWidth={1.2} />
            </group>
          ))}
        </group>
        <group position={[0, -1.28, 0]}>
          <CrispStageTag
            title="RandomForest (300 Trees)"
            subtitle="20 features · 100% Test AUC"
            accent="#d4a853"
            active={active}
            onClick={onSelect}
          />
        </group>
      </group>
    )
  }

  return (
    <group position={MODEL_POS}>
      <group ref={coreGroupRef} onClick={onSelect}>
        {/* Precision metallic sigmoid hyperplane disc */}
        <mesh rotation={[0.45, 0.18, 0.25]} castShadow receiveShadow>
          <cylinderGeometry args={[0.82, 0.82, 0.032, 72]} />
          <meshPhysicalMaterial
            color="#181b22"
            metalness={0.85}
            roughness={0.22}
            clearcoat={0.8}
            transparent
            opacity={0.78}
          />
        </mesh>
        <mesh ref={ring1Ref} rotation={[0.45, 0.18, 0.25]}>
          <torusGeometry args={[0.84, 0.016, 24, 160]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={active ? 1.2 : 0.65}
            metalness={0.85}
            roughness={0.18}
          />
        </mesh>
        <mesh ref={ring2Ref} rotation={[-0.6, 0.4, 0]}>
          <torusGeometry args={[0.66, 0.012, 24, 140]} />
          <meshStandardMaterial color="#a1a1aa" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh castShadow>
          <icosahedronGeometry args={[0.38, 4]} />
          <meshPhysicalMaterial
            color={accentColor}
            emissive="#0c4a6e"
            emissiveIntensity={active ? 0.95 : 0.55}
            metalness={0.78}
            roughness={0.15}
            clearcoat={1}
            clearcoatRoughness={0.1}
          />
        </mesh>
      </group>
      <group position={[0, -1.28, 0]}>
        <CrispStageTag
          title={engineMode === 'legacy' ? 'LogisticRegression (v1)' : 'LogisticRegression + SMOTE'}
          subtitle={engineMode === 'legacy' ? '71 features · DM baseline' : '52 features · 86.79% AUC'}
          accent={accentColor}
          active={active}
          onClick={onSelect}
        />
      </group>
    </group>
  )
}

function PipelineGraph({ engineMode, selectedStage, onSelectStage, lastResult }) {
  const prepOuterRef = useRef()
  const activeAccent = engineMode === 'high_ticket' ? '#d4a853' : '#38bdf8'

  useFrame((_, delta) => {
    if (prepOuterRef.current) {
      prepOuterRef.current.rotation.y += delta * 0.2
      prepOuterRef.current.rotation.x += delta * 0.08
    }
  })

  const probLabel = lastResult
    ? `${(Number(lastResult.bad_risk_probability) * 100).toFixed(1)}% Risk`
    : engineMode === 'high_ticket'
      ? 'Threshold 32%'
      : engineMode === 'legacy'
        ? 'Threshold 21%'
        : 'Threshold 70%'

  return (
    <group>
      {/* Subtle architectural reference grid */}
      <gridHelper args={[13, 26, '#1f232b', '#111318']} position={[0, -2.05, 0]} />

      {/* Stage 1: Input Signals */}
      {INPUT_NODES.map((node, idx) => (
        <group key={node.id}>
          <mesh
            position={node.pos}
            castShadow
            onClick={() => onSelectStage('inputs')}
          >
            <sphereGeometry args={[0.15, 36, 36]} />
            <meshPhysicalMaterial
              color={selectedStage === 'inputs' ? '#38bdf8' : '#d4d4d8'}
              emissive={selectedStage === 'inputs' ? '#0284c7' : '#27272a'}
              emissiveIntensity={selectedStage === 'inputs' ? 1.1 : 0.3}
              metalness={0.8}
              roughness={0.18}
              clearcoat={0.7}
            />
          </mesh>
          <Line
            points={[node.pos, PREP_POS]}
            color={selectedStage === 'inputs' ? '#38bdf8' : 'rgba(255,255,255,0.2)'}
            lineWidth={1.3}
          />
          <DataPulse
            start={node.pos}
            end={PREP_POS}
            speed={0.38 + idx * 0.04}
            offset={idx * 0.18}
            color="#38bdf8"
          />
          <group position={[node.pos[0], node.pos[1] + 0.34, node.pos[2]]}>
            <CrispStageTag
              title={node.label}
              active={selectedStage === 'inputs'}
              onClick={() => onSelectStage('inputs')}
            />
          </group>
        </group>
      ))}

      {/* Stage 2: Preprocessing Manifold */}
      <group position={PREP_POS}>
        <mesh ref={prepOuterRef} onClick={() => onSelectStage('preprocessing')} castShadow>
          <octahedronGeometry args={[0.52, 0]} />
          <meshPhysicalMaterial
            color="#27272a"
            metalness={0.85}
            roughness={0.22}
            wireframe
          />
        </mesh>
        <mesh onClick={() => onSelectStage('preprocessing')} castShadow>
          <sphereGeometry args={[0.26, 48, 48]} />
          <meshPhysicalMaterial
            color="#f4f4f5"
            emissive="#38bdf8"
            emissiveIntensity={selectedStage === 'preprocessing' ? 0.8 : 0.2}
            metalness={0.9}
            roughness={0.12}
            clearcoat={1}
          />
        </mesh>
        <group position={[0, -1.12, 0]}>
          <CrispStageTag
            title="Pipeline & Scaling"
            subtitle="Impute · RobustScaler · OHE"
            active={selectedStage === 'preprocessing'}
            onClick={() => onSelectStage('preprocessing')}
          />
        </group>
      </group>

      {/* Conduit Prep -> Model */}
      <Line points={[PREP_POS, MODEL_POS]} color={activeAccent} lineWidth={2.2} />
      <DataPulse start={PREP_POS} end={MODEL_POS} speed={0.5} offset={0.0} color={activeAccent} />
      <DataPulse start={PREP_POS} end={MODEL_POS} speed={0.5} offset={0.5} color="#f4f4f5" />

      {/* Stage 3: Precision Model Core */}
      <PrecisionModelCore
        engineMode={engineMode}
        active={selectedStage === 'model'}
        onSelect={() => onSelectStage('model')}
      />

      {/* Conduits Model -> Outputs */}
      <Line points={[MODEL_POS, PROB_POS]} color="#38bdf8" lineWidth={1.8} />
      <Line points={[MODEL_POS, SHAP_POS]} color="#d4a853" lineWidth={1.8} />
      <DataPulse start={MODEL_POS} end={PROB_POS} speed={0.48} offset={0.2} color="#38bdf8" />
      <DataPulse start={MODEL_POS} end={SHAP_POS} speed={0.48} offset={0.7} color="#d4a853" />

      {/* Stage 4A: Risk Gate */}
      <group position={PROB_POS}>
        <mesh onClick={() => onSelectStage('output')} castShadow>
          <dodecahedronGeometry args={[0.35, 1]} />
          <meshPhysicalMaterial
            color="#38bdf8"
            emissive="#0369a1"
            emissiveIntensity={selectedStage === 'output' ? 1.1 : 0.45}
            metalness={0.78}
            roughness={0.16}
            clearcoat={0.9}
          />
        </mesh>
        <group position={[0, 0.72, 0]}>
          <CrispStageTag
            title="Risk Probability Gate"
            subtitle={probLabel}
            accent="#38bdf8"
            active={selectedStage === 'output'}
            onClick={() => onSelectStage('output')}
          />
        </group>
      </group>

      {/* Stage 4B: SHAP Attribution */}
      <group position={SHAP_POS}>
        <mesh onClick={() => onSelectStage('shap')} castShadow>
          <boxGeometry args={[0.48, 0.48, 0.48]} />
          <meshPhysicalMaterial
            color="#d4a853"
            emissive="#854d0e"
            emissiveIntensity={selectedStage === 'shap' ? 1.1 : 0.45}
            metalness={0.82}
            roughness={0.18}
            clearcoat={0.85}
          />
        </mesh>
        <group position={[0, -0.74, 0]}>
          <CrispStageTag
            title="SHAP Attribution"
            subtitle="Error = 0.000000"
            accent="#d4a853"
            active={selectedStage === 'shap'}
            onClick={() => onSelectStage('shap')}
          />
        </group>
      </group>
    </group>
  )
}

const AICoreScene = forwardRef(function AICoreScene(
  { engineMode = 'retail', selectedStage = 'model', onSelectStage = () => {}, lastResult = null },
  ref,
) {
  const controlsRef = useRef()

  useImperativeHandle(ref, () => ({
    resetCamera() {
      if (controlsRef.current) {
        controlsRef.current.reset()
      }
    },
  }))

  return (
    <div style={{ width: '100%', height: '480px', touchAction: 'none' }}>
      <Canvas
        dpr={[1, 2]}
        shadows
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
        camera={{ position: [0, 1.3, 8.6], fov: 40 }}
      >
        <color attach="background" args={['#070709']} />
        <ambientLight intensity={0.48} />
        <directionalLight position={[6, 8, 6]} intensity={2.2} castShadow color="#f5f5f7" />
        <directionalLight position={[-6, 3, -4]} intensity={1.0} color="#10b981" />
        <pointLight position={[2, -3, 4]} intensity={0.95} color="#d4a853" />
        <PipelineGraph
          engineMode={engineMode}
          selectedStage={selectedStage}
          onSelectStage={onSelectStage}
          lastResult={lastResult}
        />
        <OrbitControls
          ref={controlsRef}
          enableDamping
          dampingFactor={0.06}
          enablePan={false}
          rotateSpeed={0.8}
          zoomSpeed={0.85}
          minDistance={4.4}
          maxDistance={13}
          minPolarAngle={0.18}
          maxPolarAngle={Math.PI - 0.18}
        />
      </Canvas>
    </div>
  )
})

export default AICoreScene
