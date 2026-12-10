import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, RoundedBox, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

interface BelongingsSceneProps {
  isMobile: boolean;
  prefersReducedMotion: boolean;
}

function BackpackModel() {
  return (
    <group position={[-1.55, 0.32, 0.18]} rotation={[0.14, 0.48, -0.08]}>
      {/* Main body */}
      <RoundedBox args={[0.88, 1.08, 0.46]} radius={0.14} smoothness={4}>
        <meshPhysicalMaterial
          color="#172554"
          roughness={0.42}
          metalness={0.08}
          clearcoat={0.25}
        />
      </RoundedBox>
      {/* Front pocket */}
      <RoundedBox
        args={[0.68, 0.52, 0.16]}
        radius={0.08}
        smoothness={4}
        position={[0, -0.2, 0.25]}
      >
        <meshStandardMaterial color="#1e3a8a" roughness={0.48} metalness={0.1} />
      </RoundedBox>
      {/* Cyan trim & zipper accent */}
      <RoundedBox
        args={[0.56, 0.045, 0.04]}
        radius={0.015}
        position={[0, 0.02, 0.33]}
      >
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#06b6d4"
          emissiveIntensity={0.65}
          roughness={0.25}
          metalness={0.4}
        />
      </RoundedBox>
      {/* Top carry handle */}
      <mesh position={[0, 0.57, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.14, 0.032, 12, 24, Math.PI]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} />
      </mesh>
      {/* Shoulder straps */}
      <RoundedBox
        args={[0.12, 0.82, 0.06]}
        radius={0.03}
        position={[-0.24, -0.04, -0.25]}
      >
        <meshStandardMaterial color="#0f172a" roughness={0.6} />
      </RoundedBox>
      <RoundedBox
        args={[0.12, 0.82, 0.06]}
        radius={0.03}
        position={[0.24, -0.04, -0.25]}
      >
        <meshStandardMaterial color="#0f172a" roughness={0.6} />
      </RoundedBox>
    </group>
  );
}

function HeadphonesModel() {
  return (
    <group position={[1.45, 0.72, 0.24]} rotation={[0.18, -0.52, 0.15]}>
      {/* Headband arch */}
      <mesh rotation={[0, 0, 0]}>
        <torusGeometry args={[0.48, 0.055, 16, 40, Math.PI]} />
        <meshPhysicalMaterial
          color="#1e293b"
          roughness={0.28}
          metalness={0.65}
          clearcoat={0.6}
        />
      </mesh>
      {/* Left earcup + cyan halo */}
      <group position={[-0.48, -0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh>
          <cylinderGeometry args={[0.21, 0.21, 0.13, 28]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.3} metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.072, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.17, 0.016, 12, 32]} />
          <meshStandardMaterial
            color="#22d3ee"
            emissive="#22d3ee"
            emissiveIntensity={0.9}
          />
        </mesh>
      </group>
      {/* Right earcup + cyan halo */}
      <group position={[0.48, -0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh>
          <cylinderGeometry args={[0.21, 0.21, 0.13, 28]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.3} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.072, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.17, 0.016, 12, 32]} />
          <meshStandardMaterial
            color="#22d3ee"
            emissive="#22d3ee"
            emissiveIntensity={0.9}
          />
        </mesh>
      </group>
    </group>
  );
}

function WalletModel() {
  return (
    <group position={[1.28, -0.68, 0.42]} rotation={[-0.28, -0.45, -0.14]}>
      {/* Leather/tech bifold wallet */}
      <RoundedBox args={[0.84, 0.56, 0.14]} radius={0.05} smoothness={4}>
        <meshPhysicalMaterial
          color="#1e293b"
          roughness={0.55}
          metalness={0.15}
          clearcoat={0.2}
        />
      </RoundedBox>
      {/* Metallic clip accent */}
      <RoundedBox
        args={[0.14, 0.26, 0.16]}
        radius={0.02}
        position={[0.28, 0, 0]}
      >
        <meshStandardMaterial color="#38bdf8" roughness={0.22} metalness={0.85} />
      </RoundedBox>
      {/* Peeking campus ID card */}
      <RoundedBox
        args={[0.56, 0.34, 0.025]}
        radius={0.02}
        position={[-0.04, 0.24, 0.01]}
        rotation={[0, 0, 0.06]}
      >
        <meshPhysicalMaterial
          color="#e0f2fe"
          roughness={0.2}
          metalness={0.1}
          clearcoat={0.8}
        />
      </RoundedBox>
      {/* Microchip */}
      <mesh position={[-0.18, 0.27, 0.028]}>
        <boxGeometry args={[0.09, 0.07, 0.01]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.25} metalness={0.85} />
      </mesh>
    </group>
  );
}

function KeysModel() {
  return (
    <group position={[-1.18, -0.78, 0.5]} rotation={[0.24, 0.35, 0.22]}>
      {/* Split keyring */}
      <mesh>
        <torusGeometry args={[0.18, 0.025, 12, 32]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.18} metalness={0.92} />
      </mesh>
      {/* Brass key */}
      <group position={[0.12, -0.26, 0.03]} rotation={[0, 0, 0.28]}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.022, 20]} />
          <meshStandardMaterial color="#fbbf24" roughness={0.25} metalness={0.85} />
        </mesh>
        <mesh position={[0, -0.09, 0]}>
          <boxGeometry args={[0.055, 0.32, 0.02]} />
          <meshStandardMaterial color="#fbbf24" roughness={0.25} metalness={0.85} />
        </mesh>
      </group>
      {/* Chrome key */}
      <group position={[-0.1, -0.25, -0.03]} rotation={[0, 0, -0.26]}>
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.022, 20]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.2} metalness={0.9} />
        </mesh>
        <mesh position={[0, -0.08, 0]}>
          <boxGeometry args={[0.05, 0.28, 0.02]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.2} metalness={0.9} />
        </mesh>
      </group>
      {/* Smart cyan fob */}
      <RoundedBox
        args={[0.22, 0.34, 0.06]}
        radius={0.05}
        position={[0, -0.24, 0.08]}
      >
        <meshPhysicalMaterial
          color="#0284c7"
          roughness={0.25}
          metalness={0.3}
          clearcoat={0.75}
        />
      </RoundedBox>
    </group>
  );
}

function WaterBottleModel() {
  return (
    <group position={[0.06, -1.04, -0.25]} rotation={[0.14, 0.2, -0.18]}>
      {/* Stainless flask */}
      <mesh>
        <cylinderGeometry args={[0.19, 0.2, 0.82, 28]} />
        <meshPhysicalMaterial
          color="#0891b2"
          roughness={0.22}
          metalness={0.62}
          clearcoat={0.7}
        />
      </mesh>
      {/* Brushed collar */}
      <mesh position={[0, 0.44, 0]}>
        <cylinderGeometry args={[0.14, 0.185, 0.08, 28]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.2} metalness={0.9} />
      </mesh>
      {/* Cap */}
      <mesh position={[0, 0.53, 0]}>
        <cylinderGeometry args={[0.135, 0.135, 0.12, 24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.2} />
      </mesh>
    </group>
  );
}

function RecoveryCore() {
  const coreRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!coreRef.current) return;
    coreRef.current.rotation.y += delta * 0.32;
    coreRef.current.rotation.z += delta * 0.12;
  });

  return (
    <group ref={coreRef} position={[0, 0.08, -0.1]}>
      {/* Central faceted recovery beacon */}
      <mesh>
        <octahedronGeometry args={[0.42, 0]} />
        <meshPhysicalMaterial
          color="#38bdf8"
          emissive="#0284c7"
          emissiveIntensity={0.75}
          roughness={0.14}
          metalness={0.55}
          clearcoat={1}
        />
      </mesh>
      {/* Inner electric-blue connection ring */}
      <mesh rotation={[Math.PI / 3, 0.4, 0]}>
        <torusGeometry args={[0.92, 0.018, 14, 64]} />
        <meshStandardMaterial
          color="#3b82f6"
          emissive="#2563eb"
          emissiveIntensity={0.85}
        />
      </mesh>
      {/* Outer cyan orbital ring */}
      <mesh rotation={[-Math.PI / 3.4, -0.35, 0]}>
        <torusGeometry args={[1.38, 0.014, 14, 72]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#06b6d4"
          emissiveIntensity={0.75}
        />
      </mesh>
    </group>
  );
}

function SceneRig({
  isMobile,
  prefersReducedMotion,
}: BelongingsSceneProps) {
  const rigRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!rigRef.current || prefersReducedMotion) return;

    const pointerScale = isMobile ? 0.12 : 0.28;
    const targetY =
      state.pointer.x * pointerScale + Math.sin(state.clock.elapsedTime * 0.35) * 0.08;
    const targetX =
      -state.pointer.y * (pointerScale * 0.6) +
      Math.cos(state.clock.elapsedTime * 0.28) * 0.04;

    rigRef.current.rotation.y = THREE.MathUtils.lerp(
      rigRef.current.rotation.y,
      targetY,
      Math.min(1, delta * 3.5),
    );
    rigRef.current.rotation.x = THREE.MathUtils.lerp(
      rigRef.current.rotation.x,
      targetX,
      Math.min(1, delta * 3.5),
    );
  });

  const floatSpeed = prefersReducedMotion ? 0 : 1.6;
  const floatIntensity = prefersReducedMotion ? 0 : 0.42;

  return (
    <>
      <ambientLight intensity={0.78} color="#dbeafe" />
      <hemisphereLight args={['#38bdf8', '#020617', 0.75]} />
      <directionalLight position={[5, 7, 5]} intensity={1.9} color="#f8fafc" />
      <directionalLight position={[-4, 3, -3]} intensity={1.1} color="#38bdf8" />
      <pointLight position={[-4, 2, 3]} intensity={2.4} color="#3b82f6" />
      <pointLight position={[3.5, -1.5, 2.5]} intensity={2.2} color="#22d3ee" />

      <group ref={rigRef} scale={isMobile ? 0.78 : 0.96}>
        <RecoveryCore />

        <Float
          speed={floatSpeed}
          rotationIntensity={prefersReducedMotion ? 0 : 0.25}
          floatIntensity={floatIntensity}
        >
          <BackpackModel />
        </Float>

        <Float
          speed={floatSpeed * 1.15}
          rotationIntensity={prefersReducedMotion ? 0 : 0.3}
          floatIntensity={floatIntensity}
        >
          <HeadphonesModel />
        </Float>

        <Float
          speed={floatSpeed * 0.9}
          rotationIntensity={prefersReducedMotion ? 0 : 0.22}
          floatIntensity={floatIntensity}
        >
          <WalletModel />
        </Float>

        <Float
          speed={floatSpeed * 1.2}
          rotationIntensity={prefersReducedMotion ? 0 : 0.28}
          floatIntensity={floatIntensity}
        >
          <KeysModel />
        </Float>

        <Float
          speed={floatSpeed * 0.95}
          rotationIntensity={prefersReducedMotion ? 0 : 0.2}
          floatIntensity={floatIntensity * 0.85}
        >
          <WaterBottleModel />
        </Float>
      </group>

      {!prefersReducedMotion && (
        <Sparkles
          count={isMobile ? 16 : 36}
          scale={[5.5, 4, 3.5]}
          size={isMobile ? 1.8 : 2.3}
          speed={0.35}
          color="#38bdf8"
          opacity={0.55}
        />
      )}

      {!isMobile && (
        <mesh position={[0, -1.72, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.9, 2.35, 48]} />
          <meshBasicMaterial
            color="#0ea5e9"
            transparent
            opacity={0.14}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </>
  );
}

export default function BelongingsScene({
  isMobile,
  prefersReducedMotion,
}: BelongingsSceneProps) {
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  return (
    <Canvas
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      camera={{ position: [0, 0.15, 5.2], fov: 42 }}
      frameloop={prefersReducedMotion ? 'demand' : 'always'}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
      onCreated={({ gl }) => {
        const domElement = gl.domElement;
        const handleContextLost = (event: Event) => {
          event.preventDefault();
        };
        domElement.addEventListener(
          'webglcontextlost',
          handleContextLost,
          false,
        );
        cleanupRef.current = () => {
          domElement.removeEventListener(
            'webglcontextlost',
            handleContextLost,
            false,
          );
        };
      }}
    >
      <SceneRig
        isMobile={isMobile}
        prefersReducedMotion={prefersReducedMotion}
      />
    </Canvas>
  );
}
