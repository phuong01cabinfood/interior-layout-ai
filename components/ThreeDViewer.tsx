
import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Environment, ContactShadows, Text, Float } from '@react-three/drei';
import { FurnitureItem } from '../types';

interface ThreeDViewerProps {
  items: FurnitureItem[];
  roomDimensions?: { width: number; depth: number };
  selectedIndex?: number | null;
  onSelect?: (index: number) => void;
}

const FurnitureObject: React.FC<{ item: FurnitureItem; index: number; isSelected: boolean; onSelect?: (index: number) => void }> = ({ item, index, isSelected, onSelect }) => {
  if (!item || !item.position || !item.dimensionsCm) return null;

  // Coordinate System Mapping:
  // Gemini Prompt: X (Left-Right), Z (Back-Front). 
  // ThreeJS: x (Left-Right), z (Back-Front), y (Up).
  const x = item.position.x || 0;
  const z = item.position.z || 0;
  
  // Dimensions
  // Width: Side to Side. Length: Front to Back (Depth).
  const widthM = (item.dimensionsCm.width || 50) / 100;
  const lengthM = (item.dimensionsCm.length || 50) / 100; // This is Z-depth
  let heightM = (item.dimensionsCm.height || 50) / 100;

  // Placement Adjustments
  let elevation = (item.position.y || 0);

  // Special handling for rugs (very thin, on floor)
  if (item.placement === 'rug' || item.category?.toLowerCase().includes('rug')) {
    heightM = 0.02; // 2cm thickness
    elevation = 0.01;
  } else if (item.placement === 'wall') {
    // Wall items: Elevation is usually center of object. Box needs to be centered there.
    // No adjustment needed if item.position.y is accurate center.
    // If thickness (length) is suspiciously thick for a painting, flatten it.
    if (lengthM > 0.15 && (item.category?.toLowerCase().includes('painting') || item.category?.toLowerCase().includes('art'))) {
      // Force paintings to be thin
    }
  } else {
    // Standard Floor item: position.y usually 0. Box needs to be raised by half height.
    elevation += heightM / 2;
  }

  // Rotation
  const rotationY = (item.rotation || 0) * (Math.PI / 180);

  const color = item.color || '#cccccc';
  const isMetal = (item.material || '').toLowerCase().includes('metal');
  
  // Is this a painting?
  const isPainting = item.placement === 'wall' || item.category?.toLowerCase().includes('painting') || item.category?.toLowerCase().includes('art');

  return (
    <group 
      position={[x, elevation, z]} 
      rotation={[0, rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        if (onSelect) onSelect(index);
      }}
    >
      {/* Main Box */}
      <mesh castShadow={!isPainting} receiveShadow>
        <boxGeometry args={[widthM, heightM, isPainting ? 0.05 : lengthM]} />
        <meshStandardMaterial 
          color={color} 
          metalness={isMetal ? 0.8 : 0.2}
          roughness={0.5} 
          emissive={isSelected ? "#6366f1" : "#000000"}
          emissiveIntensity={isSelected ? 0.4 : 0}
        />
      </mesh>

      {/* Front Indicator (The "Nose") */}
      {/* We add a small detail on the positive Z face (which is "Front" before rotation if we consider 0 deg = South/+Z) */}
      {!isPainting && item.placement !== 'rug' && (
        <mesh position={[0, 0, (lengthM / 2) + 0.02]} castShadow>
          <boxGeometry args={[widthM * 0.5, heightM * 0.2, 0.04]} />
          <meshStandardMaterial 
            color={isMetal ? "#333" : "#555"}
            emissive={isSelected ? "#6366f1" : "#000000"}
            emissiveIntensity={isSelected ? 0.4 : 0}
          />
        </mesh>
      )}

      {/* Label */}
      <Float speed={isPainting ? 0 : 2} rotationIntensity={isPainting ? 0 : 0.5} floatIntensity={isPainting ? 0 : 0.5}>
        <Text
          position={[0, heightM / 2 + 0.2, 0]}
          fontSize={0.12}
          color={isSelected ? "#4f46e5" : "black"}
          anchorX="center"
          anchorY="middle"
          rotation={[0, -rotationY, 0]} // Keep text facing camera somewhat? Or just local.
          outlineWidth={0.01}
          outlineColor="white"
        >
          {item.name}
        </Text>
      </Float>
    </group>
  );
};

export const ThreeDViewer: React.FC<ThreeDViewerProps> = ({ items, roomDimensions, selectedIndex, onSelect }) => {
  const width = roomDimensions?.width || 5;
  const depth = roomDimensions?.depth || 5;

  return (
    <div className="w-full h-full bg-slate-100 rounded-lg overflow-hidden relative border border-slate-200">
      <Canvas shadows camera={{ position: [0, 10, 8], fov: 40 }} onPointerMissed={() => onSelect && onSelect(-1)}>
        <color attach="background" args={['#f8fafc']} />
        <Suspense fallback={null}>
          <Environment preset="apartment" />
          <ambientLight intensity={0.6} />
          <pointLight position={[5, 8, 5]} castShadow intensity={0.8} />
          <directionalLight 
            position={[-5, 10, -5]} 
            castShadow 
            intensity={1} 
            shadow-mapSize={[1024, 1024]}
          />
          
          <group>
            {/* Floor based on actual room dimensions */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
              <planeGeometry args={[width, depth]} />
              <meshStandardMaterial color="#f1f5f9" />
            </mesh>
            
            {/* Grid helper - slight offset to prevent z-fighting with floor */}
            <group position={[0, 0.001, 0]}>
              <Grid 
                infiniteGrid 
                fadeDistance={25} 
                cellColor="#cbd5e1" 
                sectionColor="#94a3b8" 
                sectionThickness={1}
                cellSize={1} // 1 meter cells
                sectionSize={5}
              />
            </group>

            {(items || []).map((item, idx) => (
              <FurnitureObject 
                key={idx} 
                item={item} 
                index={idx}
                isSelected={selectedIndex === idx}
                onSelect={onSelect}
              />
            ))}
          </group>

          <ContactShadows position={[0, 0, 0]} opacity={0.4} scale={Math.max(width, depth) * 2} blur={2} far={2} />
          <OrbitControls makeDefault minPolarAngle={0} maxPolarAngle={Math.PI / 2.2} />
        </Suspense>
      </Canvas>
      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm p-3 rounded-xl text-[10px] font-mono text-slate-600 border border-slate-200 shadow-lg pointer-events-none">
        <div className="flex flex-col gap-1">
          <span className="font-bold text-indigo-600">ROOM: {width}m x {depth}m</span>
          <span>Gray Box = Front of Item</span>
          <span>Click Item to Select</span>
        </div>
      </div>
    </div>
  );
};
