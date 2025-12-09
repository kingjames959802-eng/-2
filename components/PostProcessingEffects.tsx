import React from 'react';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';

const PostProcessingEffects: React.FC = () => {
  return (
    <EffectComposer enableNormalPass={false}>
      {/* Cinematic Bloom */}
      <Bloom 
        luminanceThreshold={0.65} 
        intensity={1.0}           
        mipmapBlur 
        radius={0.7}
      />
      
      {/* Subtle bloom fill */}
      <Bloom 
        luminanceThreshold={0.4} 
        intensity={0.2} 
        mipmapBlur 
        radius={0.3}
      />
      
      {/* Vignette - Kept light to prevent "tunnel vision" black screen effect */}
      <Vignette 
        eskil={false} 
        offset={0.1} 
        darkness={0.4} 
      />
      
      <Noise 
        opacity={0.02} 
        blendFunction={BlendFunction.OVERLAY}
      />
    </EffectComposer>
  );
};

export default PostProcessingEffects;