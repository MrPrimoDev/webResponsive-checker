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

const RADIUS_X = 220;
const RADIUS_Z = 120;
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

  // Smooth scale + opacity interpolation every frame
  useFrame((_, delta) => {
    const { scale: targetScale, opacity: targetOpacity } = getDynamicProps(0, index);
    const lerpFactor = 1 - Math.pow(0.001, delta);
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
  });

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

      {/* Monitor stand for desktop devices */}
      {device.type === 'desktop' && (
        <group position={[0, -dims.h / 2, 0]}>
          {/* Stand neck — connects flush to monitor bottom */}
          <mesh position={[0, -15, 0]} castShadow>
            <cylinderGeometry args={[6, 12, 30, 8]} />
            <meshStandardMaterial color="#3a3a3a" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Base plate */}
          <mesh position={[0, -32, 0]} castShadow>
            <cylinderGeometry args={[40, 45, 6, 16]} />
            <meshStandardMaterial color="#2a2a2a" metalness={0.5} roughness={0.5} />
          </mesh>
        </group>
      )}

      {/* Laptop base for laptop devices */}
      {device.type === 'laptop' && (
        <mesh position={[0, -dims.h / 2 - 4, 0]} castShadow>
          <boxGeometry args={[dims.w * 1.05, 6, DEPTH * 1.8]} />
          <meshStandardMaterial color="#4a4a4a" metalness={0.5} roughness={0.5} />
        </mesh>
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

  useFrame(() => {
    if (!groupRef.current) return;
    const diff = targetRotation.current - currentRotation.current;
    currentRotation.current += diff * 0.08;
    groupRef.current.rotation.y = currentRotation.current;
    groupRef.current.updateMatrixWorld(true);
  });

  return (
    <group ref={groupRef} position={[0, 60, 0]}>
      {devices.map((device, i) => {
        const angle = (i * 120 * Math.PI) / 180;
        const x = Math.sin(angle) * RADIUS_X;
        const z = Math.cos(angle) * RADIUS_Z;
        const rotationY = angle;

        const getDynamicProps = (_currentRot: number, index: number) => {
          const effectiveAngleDeg = index * 120 - rotationAngle;
          const normalizedDeg = ((effectiveAngleDeg % 360) + 360) % 360;
          // 0° = front, 180° = back
          const frontness = Math.cos(normalizedDeg * Math.PI / 180);
          return {
            scale: 0.7 + (frontness + 1) * 0.2,
            opacity: 0.55 + (frontness + 1) * 0.225,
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
