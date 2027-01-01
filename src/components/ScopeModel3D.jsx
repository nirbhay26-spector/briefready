import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const TIER_META = {
  confirmed: {
    y: 1.18,
    label: 'CONFIRMED',
    color: '#10b981',
    emissive: '#34d399',
    edgeColor: '#6ee7b7',
    plateTint: '#0d3b2e',
    spawnFromY: 4.1
  },
  unclear: {
    y: 0.0,
    label: 'UNCLEAR',
    color: '#f59e0b',
    emissive: '#fbbf24',
    edgeColor: '#fde68a',
    plateTint: '#3d2c0b',
    spawnFromY: 2.6
  },
  missing: {
    y: -1.18,
    label: 'MISSING',
    color: '#f43f5e',
    emissive: '#fb7185',
    edgeColor: '#fda4af',
    plateTint: '#3f121e',
    spawnFromY: -3.6
  }
};

function GlassPlate({ tierKey, count, index, activeHighlight }) {
  const meta = TIER_META[tierKey];
  const groupRef = useRef();
  const edgeMatRef = useRef();
  const targetY = meta.y;
  const startY = tierKey === 'confirmed' ? 3.8 : tierKey === 'missing' ? -3.8 : 0;

  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.position.y = startY;
      groupRef.current.scale.set(0.75, 0.75, 0.75);
    }
  }, [startY]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    const floatOffset = Math.sin(t * 1.15 + index * 1.7) * 0.045;
    const desiredY = targetY + floatOffset;
    const dt = Math.min(delta, 0.05);

    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, desiredY, 1 - Math.exp(-5.2 * dt));
    const s = THREE.MathUtils.lerp(groupRef.current.scale.x, 1, 1 - Math.exp(-5.5 * dt));
    groupRef.current.scale.set(s, s, s);

    if (edgeMatRef.current) {
      const pulse = activeHighlight ? 1.85 + Math.sin(t * 6) * 0.45 : 1.05 + Math.sin(t * 1.8 + index) * 0.15;
      edgeMatRef.current.emissiveIntensity = pulse;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Main glossy translucent glass slab */}
      <RoundedBox args={[3.45, 0.12, 2.35]} radius={0.05} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={meta.plateTint}
          transparent
          opacity={0.42}
          roughness={0.08}
          metalness={0.18}
          clearcoat={1}
          clearcoatRoughness={0.05}
          reflectivity={0.95}
          emissive={meta.color}
          emissiveIntensity={activeHighlight ? 0.28 : 0.11}
          depthWrite={false}
        />
      </RoundedBox>

      {/* Subtle glowing neon rim frame */}
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(3.48, 0.135, 2.38)]} />
        <lineBasicMaterial color={meta.edgeColor} transparent opacity={activeHighlight ? 0.95 : 0.55} />
      </lineSegments>

      {/* Thin glowing inner accent bar */}
      <mesh position={[0, 0.065, 1.12]} ref={edgeMatRef}>
        <boxGeometry args={[2.9, 0.018, 0.03]} />
        <meshStandardMaterial
          color={meta.edgeColor}
          emissive={meta.emissive}
          emissiveIntensity={1.2}
          toneMapped={false}
        />
      </mesh>

      {/* Crisp tier label */}
      <Html
        position={[-1.62, 0.13, 1.05]}
        transform={false}
        distanceFactor={8.5}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '2px 8px',
            borderRadius: 999,
            background: 'rgba(3, 7, 18, 0.78)',
            border: `1px solid ${meta.emissive}`,
            color: meta.edgeColor,
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.07em',
            whiteSpace: 'nowrap',
            boxShadow: `0 0 12px ${meta.color}66`
          }}
        >
          <span>{meta.label}</span>
          <span style={{ color: '#fff' }}>{count}</span>
        </div>
      </Html>
    </group>
  );
}

function GlowingSphere({ tierKey, slotIndex, total, pulseKey, isSelected }) {
  const meta = TIER_META[tierKey];
  const meshRef = useRef();

  // Compute neat grid-like landing position on the glass plate
  const target = useMemo(() => {
    const cols = Math.max(1, Math.min(5, Math.ceil(Math.sqrt(Math.max(1, total) * 1.6))));
    const rows = Math.ceil(Math.max(1, total) / cols);
    const col = slotIndex % cols;
    const row = Math.floor(slotIndex / cols);
    const spreadX = Math.min(0.62, 2.35 / Math.max(1, cols));
    const spreadZ = Math.min(0.58, 1.5 / Math.max(1, rows));
    const x = (col - (cols - 1) / 2) * spreadX;
    const z = (row - (rows - 1) / 2) * spreadZ;
    const yBase = meta.y + 0.22;
    return { x, y: yBase, z };
  }, [slotIndex, total, meta.y]);

  useEffect(() => {
    if (!meshRef.current) return;
    meshRef.current.position.set(
      target.x + (Math.sin(slotIndex * 2.3) * 0.9),
      meta.spawnFromY + slotIndex * 0.15,
      target.z + (Math.cos(slotIndex * 1.7) * 0.7)
    );
    meshRef.current.scale.set(0.2, 0.2, 0.2);
  }, [pulseKey, target.x, target.z, meta.spawnFromY, slotIndex]);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const floatAmp = tierKey === 'unclear' ? 0.085 : 0.038;
    const bob = Math.sin(t * 2.2 + slotIndex * 0.9) * floatAmp;
    const smooth = 1 - Math.exp(-4.6 * dt);

    meshRef.current.position.x = THREE.MathUtils.lerp(meshRef.current.position.x, target.x, smooth);
    meshRef.current.position.y = THREE.MathUtils.lerp(meshRef.current.position.y, target.y + bob, smooth);
    meshRef.current.position.z = THREE.MathUtils.lerp(meshRef.current.position.z, target.z, smooth);

    const desiredScale = isSelected ? 1.38 + Math.sin(t * 7) * 0.1 : 1;
    const nextS = THREE.MathUtils.lerp(meshRef.current.scale.x, desiredScale, 1 - Math.exp(-6 * dt));
    meshRef.current.scale.set(nextS, nextS, nextS);
  });

  return (
    <mesh ref={meshRef} castShadow>
      <sphereGeometry args={[0.145, 28, 28]} />
      <meshPhysicalMaterial
        color={meta.edgeColor}
        emissive={meta.emissive}
        emissiveIntensity={isSelected ? 1.9 : 0.95}
        roughness={0.12}
        metalness={0.25}
        clearcoat={1}
        clearcoatRoughness={0.05}
      />
    </mesh>
  );
}

function ScopeScene({ counts, activeTier, pulseKey, resetSignal }) {
  const controlsRef = useRef();
  const rigRef = useRef();
  const { camera } = useThree();

  const defaultCamPos = useMemo(() => new THREE.Vector3(4.9, 3.0, 5.4), []);
  const defaultTarget = useMemo(() => new THREE.Vector3(0, 0, 0), []);

  useEffect(() => {
    if (!resetSignal) return;
    camera.position.copy(defaultCamPos);
    if (controlsRef.current) {
      controlsRef.current.target.copy(defaultTarget);
      controlsRef.current.update();
    }
  }, [resetSignal, camera, defaultCamPos, defaultTarget]);

  useFrame((state) => {
    if (rigRef.current) {
      rigRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.25) * 0.08;
    }
  });

  const confirmedCount = Math.min(12, counts.confirmed || 0);
  const unclearCount = Math.min(12, counts.unclear || 0);
  const missingCount = Math.min(12, counts.missing || 0);

  return (
    <>
      <color attach="background" args={['#060913']} />
      <fog attach="fog" args={['#060913', 9, 18]} />

      {/* Studio-grade lighting: Ambient + Shadow-casting Key + Glossy Rim */}
      <ambientLight intensity={0.48} color="#c7d2fe" />
      <directionalLight
        position={[5, 8, 5]}
        intensity={2.1}
        color="#ffffff"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-6, 3, -5]} intensity={1.45} color="#818cf8" />
      <pointLight position={[0, 2.2, 2.2]} intensity={1.1} color="#34d399" distance={7} />
      <pointLight position={[0, -2.2, 1.8]} intensity={0.9} color="#fb7185" distance={7} />

      <group ref={rigRef}>
        <GlassPlate tierKey="confirmed" count={counts.confirmed || 0} index={0} activeHighlight={activeTier === 'confirmed'} />
        <GlassPlate tierKey="unclear" count={counts.unclear || 0} index={1} activeHighlight={activeTier === 'unclear'} />
        <GlassPlate tierKey="missing" count={counts.missing || 0} index={2} activeHighlight={activeTier === 'missing'} />

        {/* Subtle vertical connecting energy rails */}
        {[-1.55, 1.55].map((x) =>
          [-0.98, 0.98].map((z) => (
            <mesh key={`${x}_${z}`} position={[x, 0, z]}>
              <cylinderGeometry args={[0.012, 0.012, 2.48, 8]} />
              <meshStandardMaterial color="#475569" emissive="#6366f1" emissiveIntensity={0.35} transparent opacity={0.45} />
            </mesh>
          ))
        )}

        {/* Glowing spheres per tier */}
        {Array.from({ length: confirmedCount }).map((_, i) => (
          <GlowingSphere
            key={`c_${i}`}
            tierKey="confirmed"
            slotIndex={i}
            total={confirmedCount}
            pulseKey={pulseKey}
            isSelected={activeTier === 'confirmed' && i === 0}
          />
        ))}
        {Array.from({ length: unclearCount }).map((_, i) => (
          <GlowingSphere
            key={`u_${i}`}
            tierKey="unclear"
            slotIndex={i}
            total={unclearCount}
            pulseKey={pulseKey}
            isSelected={activeTier === 'unclear' && i === 0}
          />
        ))}
        {Array.from({ length: missingCount }).map((_, i) => (
          <GlowingSphere
            key={`m_${i}`}
            tierKey="missing"
            slotIndex={i}
            total={missingCount}
            pulseKey={pulseKey}
            isSelected={activeTier === 'missing' && i === 0}
          />
        ))}
      </group>

      <ContactShadows position={[0, -2.0, 0]} opacity={0.55} scale={9} blur={2.4} far={5} color="#000000" />
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.07}
        enablePan={false}
        minDistance={3.6}
        maxDistance={10.5}
      />
    </>
  );
}

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="webgl-fallback">
          <div>
            <strong>3D Scope Model unavailable in this browser context.</strong>
            <p className="panel-hint">All BriefReady analysis features continue to work normally.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function ScopeModel3D({ counts, activeTier, pulseKey }) {
  const [resetSignal, setResetSignal] = useState(0);

  return (
    <div className="glass-card viewport-card">
      <div className="viewport-topbar">
        <span className="viewport-title">Interactive 3D Scope Model</span>
        <button
          type="button"
          className="btn btn-glass btn-xs"
          onClick={() => setResetSignal((n) => n + 1)}
        >
          Reset view
        </button>
      </div>

      <div
        className="viewport-canvas-wrap"
        onDoubleClick={() => setResetSignal((n) => n + 1)}
        aria-label="Interactive 3D Scope Model. Drag to orbit, scroll to zoom, double-click to reset."
      >
        <WebGLErrorBoundary>
          <Canvas
            shadows
            dpr={[1, 2]}
            style={{ width: '100%', height: '100%', display: 'block' }}
            camera={{ position: [4.9, 3.0, 5.4], fov: 42 }}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
          >
            <ScopeScene
              counts={counts}
              activeTier={activeTier}
              pulseKey={pulseKey}
              resetSignal={resetSignal}
            />
          </Canvas>
        </WebGLErrorBoundary>
      </div>

      <div className="viewport-footer">
        <div className="viewport-legend">
          <span className="legend-item"><span className="dot-indicator dot-emerald" /> Confirmed</span>
          <span className="legend-item"><span className="dot-indicator dot-amber" /> Unclear</span>
          <span className="legend-item"><span className="dot-indicator dot-coral" /> Missing</span>
        </div>
        <span>Drag to orbit · Scroll to zoom · Double-click to reset</span>
      </div>
    </div>
  );
}
