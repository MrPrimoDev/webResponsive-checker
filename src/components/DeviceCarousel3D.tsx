import { useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox, Html, ContactShadows, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { Device } from '../data/devices';
import { Loader2, AlertTriangle } from 'lucide-react';

interface DeviceCarousel3DProps {
  devices: [Device, Device, Device];
  url: string;
  rotationAngle: number;
  onDeviceClick: (device: Device) => void;
}

const RADIUS_X = 320;
const RADIUS_Z = 180;
const DEPTH = 5;

function getDeviceColor(type: Device['type']): string {
  switch (type) {
    case 'phone': return '#1a1a1a';
    case 'tablet': return '#27272a';
    case 'laptop': return '#4a4a4a';
    case 'desktop': return '#18181b';
    default: return '#1a1a1a';
  }
}

function getDeviceDimensions(device: Device) {
  const totalHeight = device.height + device.bezelWidth * 2;
  const totalWidth = device.width + device.bezelWidth * 2;
  const scale = Math.min(220 / totalHeight, 0.22);
  return {
    w: totalWidth * scale,
    h: totalHeight * scale,
    screenW: device.width * scale,
    screenH: device.height * scale,
    bezel: device.bezelWidth * scale,
    radius: device.bezelRadius * scale,
    scale,
  };
}

interface DeviceMeshProps {
  device: Device;
  url: string;
  position: [number, number, number];
  rotationY: number;
  baseScale: number;
  getDynamicProps: (currentRot: number, index: number) => { scale: number; opacity: number };
  index: number;
  onClick: (device: Device) => void;
}

function DeviceMesh({ device, url, position, rotationY, baseScale, getDynamicProps, index, onClick }: DeviceMeshProps) {
  const meshRef = useRef<THREE.Group>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const dims = getDeviceDimensions(device);
  const color = getDeviceColor(device.type);
  const currentScale = useRef(baseScale);
  const currentOpacity = useRef(1);

  // Smooth scale + opacity interpolation every frame (runs after carousel rotation, before Html)
  useFrame((_, delta) => {
    // renderPriority: runs after CarouselGroup (-1) but before drei Html (0)
    const { scale: targetScale, opacity: targetOpacity } = getDynamicProps(0, index);
    const lerpFactor = 1 - Math.pow(0.0000001, delta);
    currentScale.current = THREE.MathUtils.lerp(currentScale.current, targetScale, lerpFactor);
    currentOpacity.current = THREE.MathUtils.lerp(currentOpacity.current, targetOpacity, lerpFactor);

    if (meshRef.current) {
      meshRef.current.scale.setScalar(currentScale.current);
      meshRef.current.updateMatrixWorld();
      meshRef.current.traverse((child) => {
        if ((child as THREE.Mesh).material) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.transparent = true;
          mat.opacity = currentOpacity.current;
        }
      });
    }
  }, -0.5); // renderPriority: runs after CarouselGroup (-1) but before drei Html (0)

  useEffect(() => {
    setIsLoading(true);
    setHasError(false);
  }, [url]);

  return (
    <group
      ref={meshRef}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={baseScale}
      onClick={(e) => {
        e.stopPropagation();
        onClick(device);
      }}
    >
      {/* Device body with thickness */}
      <RoundedBox
        args={[dims.w, dims.h, DEPTH]}
        radius={Math.min(dims.radius, DEPTH * 0.4)}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={color}
          metalness={0.5}
          roughness={0.5}
          emissive={color}
          emissiveIntensity={0.15}
        />
      </RoundedBox>

      {/* Screen recess (slightly inset dark plane) */}
      <mesh position={[0, 0, DEPTH / 2 + 0.001]}>
        <planeGeometry args={[dims.w - dims.bezel * 2, dims.h - dims.bezel * 2]} />
        <meshStandardMaterial color="#000000" metalness={0.1} roughness={0.8} />
      </mesh>

      {/* === Realistic device details === */}

      {/* Dynamic Island for iPhone 14 Pro+ */}
      {device.hasDynamicIsland && device.type === 'phone' && (
        <mesh position={[0, dims.screenH / 2 - dims.screenH * 0.025, DEPTH / 2 + 0.05]}>
          <boxGeometry args={[dims.screenW * 0.32, dims.screenH * 0.043, 1]} />
          <meshStandardMaterial color="#000000" metalness={0.3} roughness={0.7} />
        </mesh>
      )}

      {/* Notch for modern iPhones */}
      {device.hasNotch && device.type === 'phone' && (
        <mesh position={[0, dims.screenH / 2 - dims.screenH * 0.02, DEPTH / 2 + 0.05]}>
          <boxGeometry args={[dims.screenW * 0.38, dims.screenH * 0.04, 1]} />
          <meshStandardMaterial color="#000000" metalness={0.3} roughness={0.7} />
        </mesh>
      )}

      {/* Home button for older phones */}
      {device.hasHomeButton && device.type === 'phone' && (
        <mesh position={[0, -dims.screenH / 2 + dims.screenW * 0.07, DEPTH / 2 + 0.05]}>
          <cylinderGeometry args={[dims.screenW * 0.05, dims.screenW * 0.05, 1, 16]} />
          <meshStandardMaterial color="#1a1a1a" metalness={0.4} roughness={0.6} />
        </mesh>
      )}

      {/* Laptop notch (MacBook Pro style) */}
      {device.hasNotch && device.type === 'laptop' && (
        <mesh position={[0, dims.screenH / 2 - dims.screenH * 0.015, DEPTH / 2 + 0.05]}>
          <boxGeometry args={[dims.screenW * 0.16, dims.screenH * 0.03, 1]} />
          <meshStandardMaterial color="#000000" metalness={0.3} roughness={0.7} />
        </mesh>
      )}

      {/* Side buttons for phones - power button (right side) */}
      {device.type === 'phone' && (
        <>
          <mesh position={[dims.w / 2 + 0.8, dims.screenH * 0.14, 0]} castShadow>
            <boxGeometry args={[1.5, dims.screenH * 0.07, DEPTH * 0.5]} />
            <meshStandardMaterial color="#333333" metalness={0.5} roughness={0.5} />
          </mesh>
          {/* Volume buttons (left side) */}
          <mesh position={[-dims.w / 2 - 0.8, dims.screenH * 0.12, 0]} castShadow>
            <boxGeometry args={[1.5, dims.screenH * 0.04, DEPTH * 0.5]} />
            <meshStandardMaterial color="#333333" metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[-dims.w / 2 - 0.8, dims.screenH * 0.18, 0]} castShadow>
            <boxGeometry args={[1.5, dims.screenH * 0.04, DEPTH * 0.5]} />
            <meshStandardMaterial color="#333333" metalness={0.5} roughness={0.5} />
          </mesh>
        </>
      )}

      {/* Tablet front camera lens */}
      {device.type === 'tablet' && (
        <mesh position={[0, dims.screenH / 2 - dims.bezel * 0.4, DEPTH / 2 + 0.05]}>
          <cylinderGeometry args={[1.2, 1.2, 0.5, 12]} />
          <meshStandardMaterial color="#050505" metalness={0.2} roughness={0.9} />
        </mesh>
      )}

      {/* Desktop power LED */}
      {device.type === 'desktop' && (
        <mesh position={[dims.w * 0.35, -dims.h * 0.4, DEPTH / 2 + 0.05]}>
          <sphereGeometry args={[0.8, 8, 8]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.8} />
        </mesh>
      )}

      {/* Live iframe overlay on front face */}
      <Html
        position={[0, 0, DEPTH / 2 + 0.01]}
        transform
        occlude
        pointerEvents="none"
        distanceFactor={400}
        scale={dims.scale}
        style={{
          width: `${device.width - 3}px`,
          height: `${device.height - 3}px`,
          overflow: 'hidden',
          background: '#ffffff',
          border: 'none',
          pointerEvents: 'none',
          borderRadius: `${device.bezelRadius * dims.scale * 1.5}px`,
        }}
     >
        <div style={{ width: '100%', height: '100%', position: 'relative', background: '#fff' }}>
          {isLoading && (
            <div style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#f1f5f9',
              zIndex: 20,
            }}>
              <Loader2 size={24} className="text-blue-500 animate-spin" />
            </div>
          )}
          {hasError && (
            <div style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#f1f5f9',
              zIndex: 20,
            }}>
              <AlertTriangle size={24} className="text-amber-500" />
              <p style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>Failed to load</p>
            </div>
          )}
          <iframe
            src={url}
            title={`${device.name} preview`}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              background: '#fff',
              pointerEvents: 'none',
            }}
            sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
            onLoad={() => setIsLoading(false)}
            onError={() => {
              setIsLoading(false);
              setHasError(true);
            }}
          />
        </div>
      </Html>

      {/* Enhanced monitor stand for desktop devices */}
      {device.type === 'desktop' && (
        <group position={[0, -dims.h / 2, 0]}>
          {/* Stand neck - tapered metallic */}
          <mesh position={[0, -18, 0]} castShadow>
            <cylinderGeometry args={[5, 14, 36, 8]} />
            <meshStandardMaterial color="#3a3a3a" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Stand base plate - wider and flatter */}
          <mesh position={[0, -38, 0]} castShadow>
            <cylinderGeometry args={[45, 50, 5, 24]} />
            <meshStandardMaterial color="#2a2a2a" metalness={0.6} roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* Enhanced laptop base for laptop devices */}
      {device.type === 'laptop' && (
        <group position={[0, -dims.h / 2 - 3, 0]}>
          {/* Base slab */}
          <mesh position={[0, -3, DEPTH * 0.4]} castShadow>
            <boxGeometry args={[dims.w * 1.08, 5, DEPTH * 2.2]} />
            <meshStandardMaterial color="#4a4a4a" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Trackpad hint */}
          <mesh position={[0, -0.5, DEPTH * 1.2]}>
            <boxGeometry args={[dims.w * 0.35, 0.5, DEPTH * 0.6]} />
            <meshStandardMaterial color="#3a3a3a" metalness={0.4} roughness={0.6} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function CarouselGroup({
  devices,
  url,
  rotationAngle,
  onDeviceClick,
}: DeviceCarousel3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const targetRotation = useRef(0);
  const currentRotation = useRef(0);

  targetRotation.current = -(rotationAngle * Math.PI) / 180;

  // renderPriority -1: runs before DeviceMesh and drei Html so matrices are updated first
  useFrame(() => {
    if (!groupRef.current) return;
    const diff = targetRotation.current - currentRotation.current;
    // Near-instant easing to minimize lag between 3D meshes and HTML iframe overlays
    const lerpFactor = 1 - Math.pow(0.0000001, 0.016);
    currentRotation.current += diff * lerpFactor;
    groupRef.current.rotation.y = currentRotation.current;
    // Two rotations: 1) carousel group rotation, 2) per-device counter-rotation + perspective tilt
    // Child rotation is LOCAL to the group, so we must counter-rotate the group rotation
    // to make screens face the camera, then add a ±30° tilt for perspective
    groupRef.current.children.forEach((child, i) => {
      const deviceAngleDeg = i * 120;
      const groupRotDeg = (currentRotation.current * 180) / Math.PI;
      const effectiveDeg = deviceAngleDeg + groupRotDeg;
      const normalizedDeg = ((effectiveDeg % 360) + 360) % 360;
      const signedDeg = normalizedDeg > 180 ? normalizedDeg - 360 : normalizedDeg;
      // Clamp to [-120, 120] then scale: 120° → 30° tilt
      const clampedDeg = Math.max(-120, Math.min(120, signedDeg));
      const tiltRad = (clampedDeg * 0.25 * Math.PI) / 180;
      // Counter-rotate group rotation (so screen faces camera) + add perspective tilt
      child.rotation.y = -currentRotation.current + tiltRad;
    });
    groupRef.current.updateMatrixWorld(true);
  }, -1); // renderPriority: runs before DeviceMesh and drei Html

  return (
    <group ref={groupRef} position={[0, 60, 0]}>
      {devices.map((device, i) => {
        const angle = (i * 120 * Math.PI) / 180;
        const x = Math.sin(angle) * RADIUS_X;
        const z = Math.cos(angle) * RADIUS_Z;
        const rotationY = 0; // counter-rotated by parent useFrame to always face camera

        const getDynamicProps = (_currentRot: number, index: number) => {
          const effectiveAngleDeg = index * 120 - rotationAngle;
          const normalizedDeg = ((effectiveAngleDeg % 360) + 360) % 360;
          // 0° = front, 180° = back
          const frontness = Math.cos(normalizedDeg * Math.PI / 180);
          return {
            scale: 0.5 + (frontness + 1) * 0.25,
            opacity: 0.45 + (frontness + 1) * 0.275,
          };
        };

        return (
          <DeviceMesh
            key={device.name}
            device={device}
            url={url}
            position={[x, 0, z]}
            rotationY={rotationY}
            baseScale={0.9}
            getDynamicProps={getDynamicProps}
            index={i}
            onClick={onDeviceClick}
          />
        );
      })}
    </group>
  );
}

export default function DeviceCarousel3D({
  devices,
  url,
  rotationAngle,
  onDeviceClick,
}: DeviceCarousel3DProps) {
  return (
    <Canvas
      shadows
      camera={{ position: [0, 100, 800], fov: 45 }}
      style={{ width: '100%', height: '520px' }}
      dpr={[1, 2]}
    >
      {/* Lighting setup */}
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[500, 800, 500]}
        intensity={1.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <pointLight position={[-500, 300, -500]} intensity={0.5} color="#60a5fa" />
      <pointLight position={[0, -200, 500]} intensity={0.3} color="#a78bfa" />
      {/* Rim lights to illuminate device edges in dark mode */}
      <pointLight position={[0, 0, -500]} intensity={0.4} color="#94a3b8" />
      <pointLight position={[400, 0, 0]} intensity={0.3} color="#cbd5e1" />
      <pointLight position={[-400, 0, 0]} intensity={0.3} color="#cbd5e1" />

      {/* Environment for metal reflections */}
      <Environment preset="studio" />

      {/* Device carousel */}
      <CarouselGroup
        devices={devices}
        url={url}
        rotationAngle={rotationAngle}
        onDeviceClick={onDeviceClick}
      />

      {/* Ground contact shadows */}
      <ContactShadows
        position={[0, -60, 0]}
        opacity={0.4}
        scale={800}
        blur={150}
        far={300}
      />
    </Canvas>
  );
}
