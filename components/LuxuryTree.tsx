import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, Billboard } from '@react-three/drei';
import * as THREE from 'three';

// --- Configuration ---
const TREE_HEIGHT = 10;
const MAX_RADIUS = 3.5;
const FOLIAGE_COUNT = 15000;
const CHAOS_RADIUS = 18;

// --- Shaders for Foliage ---
const foliageVertexShader = `
  uniform float uTime;
  uniform float uProgress; // 0.0 = Chaos, 1.0 = Formed
  
  attribute vec3 aChaosPos;
  attribute vec3 aTargetPos;
  attribute float aRandom;
  
  varying vec3 vColor;
  varying float vAlpha;

  float easeOutCubic(float x) {
    return 1.0 - pow(1.0 - x, 3.0);
  }

  void main() {
    float t = easeOutCubic(uProgress);
    vec3 pos = mix(aChaosPos, aTargetPos, t);
    
    // Breathing effect when formed
    if (uProgress > 0.8) {
       float breathe = sin(uTime * 1.5 + pos.y * 0.5) * 0.05 * aRandom;
       pos.x += breathe;
       pos.z += breathe;
    }

    // Sparkle/Scale effect
    float scale = (1.0 + sin(uTime * 5.0 + aRandom * 10.0) * 0.2) * (0.5 + 0.5 * uProgress);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = (6.0 * aRandom + 2.0) * scale * (20.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
    
    vec3 deepEmerald = vec3(0.0, 0.4, 0.2);
    vec3 brightEmerald = vec3(0.1, 0.6, 0.3);
    vec3 gold = vec3(1.0, 0.84, 0.0);
    
    vColor = mix(deepEmerald, brightEmerald, aRandom);
    if (aRandom > 0.95) {
        vColor = mix(vColor, gold, 0.8);
    }
    vAlpha = 0.8 + 0.2 * sin(uTime + aRandom * 10.0);
  }
`;

const foliageFragmentShader = `
  varying vec3 vColor;
  varying float vAlpha;
  
  void main() {
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);
    if (dist > 0.5) discard;
    float alpha = smoothstep(0.5, 0.3, dist) * vAlpha;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

// --- Materials ---
const GOLD_MAT = new THREE.MeshStandardMaterial({
  color: "#FFD700", roughness: 0.1, metalness: 1.0, emissive: "#554400", emissiveIntensity: 0.2
});
const RED_METAL_MAT = new THREE.MeshStandardMaterial({
  color: "#D00000", roughness: 0.15, metalness: 0.8, emissive: "#330000", emissiveIntensity: 0.2
});
const WHITE_PEARL_MAT = new THREE.MeshStandardMaterial({
  color: "#F8F8FF", roughness: 0.2, metalness: 0.6, emissive: "#222222", emissiveIntensity: 0.1
});
const RED_BOX_MAT = new THREE.MeshStandardMaterial({
  color: "#C60C30", roughness: 0.6, metalness: 0.1 
});
const GREEN_BOX_MAT = new THREE.MeshStandardMaterial({
  color: "#228B22", roughness: 0.6, metalness: 0.1
});
const BLUE_BOX_MAT = new THREE.MeshStandardMaterial({
  color: "#1E90FF", roughness: 0.6, metalness: 0.1
});
const GOLD_BOX_MAT = new THREE.MeshStandardMaterial({
  color: "#DAA520", roughness: 0.4, metalness: 0.8
});
const GLOW_MAT = new THREE.MeshStandardMaterial({
  color: "#FFFFFF", emissive: "#FFFFFF", emissiveIntensity: 2.0, toneMapped: false
});
const STRIP_MAT = new THREE.MeshStandardMaterial({
  color: "#FFCC00", emissive: "#FFAA00", emissiveIntensity: 5.0, toneMapped: false
});

// --- Components ---

const FoliageSystem: React.FC<{ progress: React.MutableRefObject<number> }> = ({ progress }) => {
  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  
  const { positions, chaosPositions, targetPositions, randoms } = useMemo(() => {
    const p = new Float32Array(FOLIAGE_COUNT * 3);
    const c = new Float32Array(FOLIAGE_COUNT * 3);
    const t = new Float32Array(FOLIAGE_COUNT * 3);
    const r = new Float32Array(FOLIAGE_COUNT);

    for (let i = 0; i < FOLIAGE_COUNT; i++) {
      const h = Math.random() * TREE_HEIGHT;
      const radiusAtHeight = (1 - h / TREE_HEIGHT) * MAX_RADIUS;
      const angle = Math.random() * Math.PI * 2;
      const rDist = Math.sqrt(Math.random()) * radiusAtHeight;
      
      t[i * 3] = Math.cos(angle) * rDist;
      t[i * 3 + 1] = h;
      t[i * 3 + 2] = Math.sin(angle) * rDist;

      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const chaosR = CHAOS_RADIUS * Math.cbrt(Math.random());
      
      c[i * 3] = chaosR * Math.sin(phi) * Math.cos(theta);
      c[i * 3 + 1] = chaosR * Math.sin(phi) * Math.sin(theta) + TREE_HEIGHT/2;
      c[i * 3 + 2] = chaosR * Math.cos(phi);

      p[i * 3] = c[i * 3]; p[i * 3 + 1] = c[i * 3 + 1]; p[i * 3 + 2] = c[i * 3 + 2];
      r[i] = Math.random();
    }
    return { positions: p, chaosPositions: c, targetPositions: t, randoms: r };
  }, []);

  useFrame(({ clock }) => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = clock.getElapsedTime();
      shaderRef.current.uniforms.uProgress.value = progress.current;
    }
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={positions.length / 3} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-aChaosPos" count={chaosPositions.length / 3} array={chaosPositions} itemSize={3} />
        <bufferAttribute attach="attributes-aTargetPos" count={targetPositions.length / 3} array={targetPositions} itemSize={3} />
        <bufferAttribute attach="attributes-aRandom" count={randoms.length} array={randoms} itemSize={1} />
      </bufferGeometry>
      <shaderMaterial
        ref={shaderRef}
        vertexShader={foliageVertexShader}
        fragmentShader={foliageFragmentShader}
        uniforms={{ uTime: { value: 0 }, uProgress: { value: 0 } }}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

// --- Ornament Logic ---

type OrnamentData = {
  id: number;
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler; 
  scale: THREE.Vector3;
  weight: number; 
};

const OrnamentGroup: React.FC<{ 
  data: OrnamentData[]; 
  geometry: THREE.BufferGeometry; 
  material: THREE.Material; 
  progress: React.MutableRefObject<number>;
}> = ({ data, geometry, material, progress }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const tempObj = new THREE.Object3D();

  useFrame((state) => {
    if (!meshRef.current) return;
    const p = progress.current;
    const time = state.clock.getElapsedTime();

    data.forEach((item, i) => {
        let localT = THREE.MathUtils.smoothstep(p, 0.0 + (item.weight * 0.2), 1.0);
        
        const pos = new THREE.Vector3().lerpVectors(item.chaosPos, item.targetPos, localT);
        
        const chaosRotX = time + item.id;
        const chaosRotY = time * 0.5 + item.id;
        
        tempObj.rotation.x = THREE.MathUtils.lerp(chaosRotX, item.targetRot.x, localT);
        tempObj.rotation.y = THREE.MathUtils.lerp(chaosRotY, item.targetRot.y, localT);
        tempObj.rotation.z = THREE.MathUtils.lerp(chaosRotX * 0.2, item.targetRot.z, localT);
        
        tempObj.position.copy(pos);
        const s = Math.min(localT * 1.5, 1); 
        tempObj.scale.copy(item.scale).multiplyScalar(0.5 + 0.5 * s);
        
        tempObj.updateMatrix();
        meshRef.current!.setMatrixAt(i, tempObj.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, data.length]} castShadow receiveShadow />
  );
};

// --- Greeting Cards Component ---
const GreetingCards: React.FC<{ progress: React.MutableRefObject<number> }> = ({ progress }) => {
    const cards = useMemo(() => {
        return Array.from({ length: 12 }).map((_, i) => {
            const h = 1.5 + Math.random() * (TREE_HEIGHT - 3);
            // Moved inward to 0.85 (was 1.1) to nestle in foliage and avoid light strip (which is at 1.25)
            const r = (1 - h / TREE_HEIGHT) * MAX_RADIUS * 0.85;
            const angle = (i / 12) * Math.PI * 2 + (Math.random() * 0.5);
            const x = Math.cos(angle) * r;
            const z = Math.sin(angle) * r;
            return {
                target: new THREE.Vector3(x, h, z),
                chaos: new THREE.Vector3((Math.random()-0.5)*30, (Math.random()-0.5)*30, (Math.random()-0.5)*30)
            };
        });
    }, []);

    const groupRef = useRef<THREE.Group>(null);

    useFrame((state) => {
        if (!groupRef.current) return;
        const p = progress.current;
        const t = THREE.MathUtils.smoothstep(p, 0.4, 1.0);
        
        const s = THREE.MathUtils.lerp(0, 1, t);
        groupRef.current.scale.set(s, s, s);

        groupRef.current.children.forEach((child, i) => {
            if (i >= cards.length) return;
            const card = cards[i];
            const pos = new THREE.Vector3().lerpVectors(card.chaos, card.target, t);
            child.position.copy(pos);
            child.position.y += Math.sin(state.clock.elapsedTime + i) * 0.05;
        });
    });

    return (
        <group ref={groupRef}>
            {cards.map((_, i) => (
                <Billboard key={i} follow={true} lockX={false} lockY={false} lockZ={false}>
                    <group>
                        {/* Reduced Size Box 1: 0.6 x 0.4 */}
                        <mesh position={[0, 0, -0.01]}>
                            <boxGeometry args={[0.6, 0.4, 0.03]} />
                            <meshStandardMaterial color="#FFF8E7" roughness={0.9} />
                        </mesh>
                        {/* Reduced Size Box 2 (Gold Rim): 0.65 x 0.45 */}
                        <mesh position={[0, 0, -0.02]}>
                            <boxGeometry args={[0.65, 0.45, 0.02]} />
                            <meshStandardMaterial color="#FFD700" metalness={1} roughness={0.2} />
                        </mesh>
                        <Text
                            position={[0, 0.05, 0.02]}
                            fontSize={0.1}
                            color="#C60C30"
                            font="https://fonts.gstatic.com/s/playfairdisplay/v30/nuFvD-vYSZviVYUb_rj3ij__anPXJzDwcbmjWBN2PKdFvXDXbtM.woff"
                            anchorX="center"
                            anchorY="middle"
                            outlineWidth={0.002}
                            outlineColor="#FFD700"
                        >
                            Merry
                        </Text>
                        <Text
                            position={[0, -0.08, 0.02]}
                            fontSize={0.07}
                            color="#C60C30"
                            font="https://fonts.gstatic.com/s/playfairdisplay/v30/nuFvD-vYSZviVYUb_rj3ij__anPXJzDwcbmjWBN2PKdFvXDXbtM.woff"
                            anchorX="center"
                            anchorY="middle"
                        >
                            Christmas
                        </Text>
                    </group>
                </Billboard>
            ))}
        </group>
    );
};

const FivePointedStar: React.FC<{ isFormed: boolean }> = ({ isFormed }) => {
  const ref = useRef<THREE.Group>(null);
  
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    const pts = 5;
    const outer = 1.0; 
    const inner = 0.45;
    for (let i = 0; i < pts * 2; i++) {
        const r = i % 2 === 0 ? outer : inner;
        // Start from + PI/2 to have the top point pointing UP
        const a = (i / (pts * 2)) * Math.PI * 2 + Math.PI / 2;
        if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    return s;
  }, []);

  const geom = useMemo(() => new THREE.ExtrudeGeometry(shape, {
      depth: 0.3, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.05, bevelSegments: 4
  }), [shape]);

  useFrame((state) => {
    if (ref.current) {
      const targetScale = isFormed ? 1.5 : 0;
      ref.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.05);
      // Continuous rotation
      ref.current.rotation.y = state.clock.getElapsedTime() * 1.5; 
      ref.current.rotation.z = Math.sin(state.clock.getElapsedTime() * 0.5) * 0.1;
    }
  });

  return (
    <group position={[0, TREE_HEIGHT + 1.0, 0]} ref={ref}>
       <mesh geometry={geom} castShadow>
          <meshStandardMaterial 
            color="#FFD700" 
            emissive="#FFD700" 
            emissiveIntensity={4.0} 
            roughness={0.0}
            metalness={1.0}
            toneMapped={false}
          />
       </mesh>
       <pointLight intensity={30} color="#FFD700" distance={15} decay={2} />
    </group>
  );
};

const LuxuryTree: React.FC<{ isFormed: boolean }> = ({ isFormed }) => {
  const progress = useRef(0);
  
  useFrame((_, delta) => {
    const target = isFormed ? 1 : 0;
    progress.current = THREE.MathUtils.lerp(progress.current, target, delta * 1.5);
  });

  const { 
      goldBaubles, 
      redBaubles, 
      whiteBaubles, 
      redGifts, 
      greenGifts, 
      lights, 
      lightStrip,
      baseRedGifts,
      baseGreenGifts,
      baseBlueGifts,
      baseGoldGifts
  } = useMemo(() => {
    const createData = (count: number, type: 'ball' | 'box' | 'light' | 'strip', isBase = false): OrnamentData[] => {
      // Helper for chaos positions
      const getChaosPos = () => {
        const u = Math.random();
        const v = Math.random();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const chaosR = CHAOS_RADIUS * (0.5 + Math.random() * 0.5);
        return new THREE.Vector3(
          chaosR * Math.sin(phi) * Math.cos(theta),
          chaosR * Math.sin(phi) * Math.sin(theta) + 5,
          chaosR * Math.cos(phi)
        );
      };

      if (type === 'strip') {
          return Array.from({ length: count }).map((_, i) => {
             const t = i / count; 
             const h = t * TREE_HEIGHT; // WRAP ENTIRE TREE (0 to 10)
             // Spiral tighter at top
             const r = (1 - h / TREE_HEIGHT) * MAX_RADIUS * 1.25; 
             const windings = 6; // Balanced windings
             const angle = t * Math.PI * 2 * windings;
             
             const x = Math.cos(angle) * r;
             const z = Math.sin(angle) * r;
             const y = h; // Start from 0

             const targetPos = new THREE.Vector3(x, y, z);
             
             const nextT = (i + 1) / count;
             const nextH = nextT * TREE_HEIGHT;
             const nextR = (1 - nextH / TREE_HEIGHT) * MAX_RADIUS * 1.25;
             const nextAngle = nextT * Math.PI * 2 * windings;
             const nextPos = new THREE.Vector3(Math.cos(nextAngle) * nextR, nextH, Math.sin(nextAngle) * nextR);
             
             const dummy = new THREE.Object3D();
             dummy.position.copy(targetPos);
             dummy.lookAt(nextPos);
             
             return {
                 id: i + 10000,
                 targetPos,
                 chaosPos: getChaosPos(),
                 targetRot: dummy.rotation.clone(),
                 weight: 0.1, 
                 scale: new THREE.Vector3(0.12, 0.12, 0.4) 
             };
          });
      }

      return Array.from({ length: count }).map((_, i) => {
        let h, r, tx, ty, tz;

        if (isBase) {
             // BASE GIFTS LOGIC
             h = Math.random() * 1.2;
             r = (Math.random() * 2.5) + 1.5; // Radius 1.5 to 4.0
             const angle = Math.random() * Math.PI * 2;
             tx = Math.cos(angle) * r;
             ty = h;
             tz = Math.sin(angle) * r;
        } else {
             // Standard Tree Logic
             h = Math.random() * (TREE_HEIGHT - 1) + 0.5;
             const depthOffset = type === 'light' ? 0.6 : 0.95; 
             const radiusAtHeight = (1 - h / TREE_HEIGHT) * MAX_RADIUS * depthOffset; 
             const angle = Math.random() * Math.PI * 2;
             tx = Math.cos(angle) * radiusAtHeight;
             ty = h;
             tz = Math.sin(angle) * radiusAtHeight;
        }

        const targetRot = new THREE.Euler(
            Math.random() * 0.5, 
            Math.random() * Math.PI * 2, 
            Math.random() * 0.5
        );
        if (type === 'box') {
            targetRot.x = Math.random() * Math.PI * 2;
            targetRot.z = Math.random() * Math.PI * 2;
        }

        let weight = 0.5;
        let s = 1.0;
        let scaleVec = new THREE.Vector3(s, s, s);

        if (type === 'box') { 
            weight = 0.8; 
            s = 0.2 + Math.random() * 0.25; // REDUCED BOX SIZE (was 0.4+)
            scaleVec.set(s, s, s);
        }
        else if (type === 'light') { 
            weight = 0.1; 
            s = 0.08; 
            scaleVec.set(s, s, s);
        }
        else if (type === 'ball') {
            s = 0.15 + Math.random() * 0.1; 
            scaleVec.set(s, s, s);
        }

        return {
          id: i,
          targetPos: new THREE.Vector3(tx, ty, tz),
          chaosPos: getChaosPos(),
          targetRot,
          weight,
          scale: scaleVec
        };
      });
    };

    return {
      goldBaubles: createData(100, 'ball'),   
      redBaubles: createData(100, 'ball'),    
      whiteBaubles: createData(200, 'ball'),  
      redGifts: createData(100, 'box'),          
      greenGifts: createData(100, 'box'),        
      lights: createData(600, 'light'),          
      lightStrip: createData(1000, 'strip'),
      // Base Layers
      baseRedGifts: createData(40, 'box', true),
      baseGreenGifts: createData(40, 'box', true),
      baseBlueGifts: createData(40, 'box', true),
      baseGoldGifts: createData(40, 'box', true),
    };
  }, []);

  return (
    <group>
      <FoliageSystem progress={progress} />

      {/* Ornaments */}
      <OrnamentGroup 
        data={goldBaubles} 
        geometry={new THREE.SphereGeometry(1, 16, 16)} 
        material={GOLD_MAT} 
        progress={progress} 
      />
      <OrnamentGroup 
        data={redBaubles} 
        geometry={new THREE.SphereGeometry(1, 16, 16)} 
        material={RED_METAL_MAT} 
        progress={progress} 
      />
      <OrnamentGroup 
        data={whiteBaubles} 
        geometry={new THREE.SphereGeometry(1, 16, 16)} 
        material={WHITE_PEARL_MAT} 
        progress={progress} 
      />

      {/* Tree Gifts */}
      <OrnamentGroup 
        data={redGifts} 
        geometry={new THREE.BoxGeometry(1, 1, 1)} 
        material={RED_BOX_MAT} 
        progress={progress} 
      />
      <OrnamentGroup 
        data={greenGifts} 
        geometry={new THREE.BoxGeometry(1, 1, 1)} 
        material={GREEN_BOX_MAT} 
        progress={progress} 
      />

      {/* Base Gifts */}
      <OrnamentGroup 
        data={baseRedGifts} 
        geometry={new THREE.BoxGeometry(1, 1, 1)} 
        material={RED_BOX_MAT} 
        progress={progress} 
      />
      <OrnamentGroup 
        data={baseGreenGifts} 
        geometry={new THREE.BoxGeometry(1, 1, 1)} 
        material={GREEN_BOX_MAT} 
        progress={progress} 
      />
      <OrnamentGroup 
        data={baseBlueGifts} 
        geometry={new THREE.BoxGeometry(1, 1, 1)} 
        material={BLUE_BOX_MAT} 
        progress={progress} 
      />
      <OrnamentGroup 
        data={baseGoldGifts} 
        geometry={new THREE.BoxGeometry(1, 1, 1)} 
        material={GOLD_BOX_MAT} 
        progress={progress} 
      />

      {/* Point Lights */}
      <OrnamentGroup 
        data={lights} 
        geometry={new THREE.IcosahedronGeometry(1, 0)} 
        material={GLOW_MAT} 
        progress={progress} 
      />

      {/* Spiral Light Strip */}
      <OrnamentGroup 
        data={lightStrip} 
        geometry={new THREE.BoxGeometry(1, 1, 1)} 
        material={STRIP_MAT} 
        progress={progress} 
      />
      
      {/* Greeting Cards */}
      <GreetingCards progress={progress} />

      {/* 5-Pointed Star Topper */}
      <FivePointedStar isFormed={isFormed} />
    </group>
  );
};

export default LuxuryTree;