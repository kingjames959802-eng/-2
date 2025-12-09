import React from 'react';
import { OrbitControls, Environment, PerspectiveCamera, ContactShadows } from '@react-three/drei';
import LuxuryTree from './LuxuryTree.tsx';
import PostProcessingEffects from './PostProcessingEffects.tsx';

interface ExperienceProps {
  isFormed: boolean;
}

const Experience: React.FC<ExperienceProps> = ({ isFormed }) => {
  return (
    <>
      {/* 
        CRITICAL FIX: Explicitly set the 3D scene background color. 
        Without this, PostProcessing (Bloom) may render a pure black background 
        over the transparent canvas, resulting in a "black screen".
      */}
      <color attach="background" args={['#001a14']} />
      
      {/* Add Fog to blend the floor seamlessly into the background */}
      <fog attach="fog" args={['#001a14', 12, 28]} />

      <PerspectiveCamera makeDefault position={[0, 0, 15]} />
      <OrbitControls 
        enablePan={false} 
        minPolarAngle={Math.PI / 4} 
        maxPolarAngle={Math.PI / 1.6}
        minDistance={8}
        maxDistance={20}
        autoRotate={isFormed} 
        autoRotateSpeed={0.5}
      />

      {/* Lighting */}
      <ambientLight intensity={0.5} color="#004225" />
      <spotLight 
        position={[10, 20, 10]} 
        angle={0.25} 
        penumbra={1} 
        intensity={600} 
        castShadow 
        color="#fff5cc"
        shadow-bias={-0.0001}
      />
      <pointLight position={[-10, 5, -10]} intensity={150} color="#d4af37" />
      <pointLight position={[5, -5, 5]} intensity={80} color="#ffaa00" />
      <spotLight position={[0, 10, -10]} intensity={200} color="#00ffcc" angle={0.5} />

      {/* Environment */}
      <Environment preset="city" background={false} />

      <group position={[0, -4, 0]}>
        <LuxuryTree isFormed={isFormed} />
        <ContactShadows 
          resolution={1024} 
          scale={50} 
          blur={2.5} 
          opacity={0.5} 
          far={10} 
          color="#000000" 
        />
      </group>

      <PostProcessingEffects />
    </>
  );
};

export default Experience;