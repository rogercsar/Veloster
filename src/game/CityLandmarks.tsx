import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';

interface CityLandmarksProps {
  cityId: string;
}

/** Creates a crisp neon marquee / billboard CanvasTexture */
function createNeonSignTexture(
  title: string,
  subtitle: string,
  bg: string,
  accent: string,
  secondary: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#060c1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Outer glowing border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);

  // Decorative accent bars
  ctx.fillStyle = secondary;
  ctx.fillRect(28, 30, 456, 8);
  ctx.fillRect(28, 218, 456, 8);

  // Main title
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.fillText(title, 256, 112);

  // Subtitle
  ctx.shadowBlur = 10;
  ctx.fillStyle = accent;
  ctx.font = '700 30px monospace';
  ctx.fillText(subtitle, 256, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Animated Times Square giant LED video screen for New York */
function TimesSquareVideoScreen({
  position,
  rotation,
  size = [22, 14],
  variant = 0,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  size?: [number, number];
  variant?: number;
}) {
  const { canvas, ctx, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const context = c.getContext('2d')!;
    const tex = new THREE.CanvasTexture(c);
    return { canvas: c, ctx: context, texture: tex };
  }, []);

  const timerRef = useRef(0);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  useFrame(({ clock }, delta) => {
    if (useGameStore.getState().isPaused) return;
    timerRef.current += delta;
    if (timerRef.current < 0.08) return; // ~12 FPS crisp LED animation
    timerRef.current = 0;

    const t = clock.getElapsedTime();
    const slide = Math.floor((t * 0.3 + variant) % 3);

    // Dark LED backdrop
    ctx.fillStyle = '#070b18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Animated neon equalizer / speed bars
    const colors = ['#38bdf8', '#ff7a18', '#f43f5e', '#facc15'];
    for (let i = 0; i < 16; i++) {
      const h = 30 + Math.abs(Math.sin(t * 3.5 + i * 0.55 + variant)) * 110;
      ctx.fillStyle = colors[(i + variant) % colors.length];
      ctx.globalAlpha = 0.25;
      ctx.fillRect(i * 32 + 4, 256 - h, 24, h);
    }
    ctx.globalAlpha = 1;

    // Glowing border
    const borderCol = slide === 0 ? '#38bdf8' : slide === 1 ? '#ff7a18' : '#f43f5e';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 240);

    // Headline text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px sans-serif';
    ctx.shadowColor = borderCol;
    ctx.shadowBlur = 20;
    const headlines = ['VELOSTER NYC', 'MIDTOWN LIVE', 'STREET KINGS'];
    const subs = ['TIMES CROSSROADS • 24/7', 'HIGH SPEED • NO LIMITS', 'OPEN CITY RACING'];
    ctx.fillText(headlines[slide], 256, 108);

    ctx.fillStyle = borderCol;
    ctx.font = '700 26px monospace';
    ctx.shadowBlur = 8;
    ctx.fillText(subs[slide], 256, 174);

    texture.needsUpdate = true;
  });

  return (
    <group position={position} rotation={rotation}>
      {/* Backing steel frame */}
      <mesh position={[0, 0, -0.35]}>
        <boxGeometry args={[size[0] + 1.2, size[1] + 1.2, 0.6]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
      </mesh>
      {/* Animated LED screen */}
      <mesh>
        <planeGeometry args={size} />
        <meshBasicMaterial map={texture} />
      </mesh>
    </group>
  );
}

/** New York: Times Square giant LED screens + Art Deco spire skyscraper */
function NewYorkLandmarks() {
  return (
    <group>
      {/* Giant Times Square LED Video Screens flanking the central avenue */}
      <TimesSquareVideoScreen position={[-25, 18, 90]} rotation={[0, Math.PI / 2, 0]} size={[26, 14]} variant={0} />
      <TimesSquareVideoScreen position={[25, 22, 40]} rotation={[0, -Math.PI / 2, 0]} size={[28, 16]} variant={1} />
      <TimesSquareVideoScreen position={[-25, 20, -60]} rotation={[0, Math.PI / 2, 0]} size={[26, 15]} variant={2} />
      <TimesSquareVideoScreen position={[25, 24, -140]} rotation={[0, -Math.PI / 2, 0]} size={[28, 16]} variant={0} />
      {/* Overhead Times Crossroads Jumbo Screen */}
      <TimesSquareVideoScreen position={[0, 26, -38]} rotation={[0, 0, 0]} size={[26, 11]} variant={1} />

      {/* Empire-Style Stepped Art Deco Spire Tower */}
      <group position={[-85, 0, -200]}>
        <mesh position={[0, 65, 0]}>
          <boxGeometry args={[36, 130, 36]} />
          <meshStandardMaterial color="#111b30" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 148, 0]}>
          <boxGeometry args={[22, 36, 22]} />
          <meshStandardMaterial color="#182742" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 180, 0]}>
          <cylinderGeometry args={[0.8, 4.5, 42, 8]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
      </group>
    </group>
  );
}

/** Las Vegas: Casino Resorts, Golden Arches, Pyramid & Bellagio Fountain */
function LasVegasLandmarks() {
  const casinoSign1 = useMemo(
    () => createNeonSignTexture('ROYAL CASINO', '★ JACKPOT 777 ★', '#2d0a31', '#facc15', '#ec4899'),
    []
  );
  const casinoSign2 = useMemo(
    () => createNeonSignTexture('VELOSTER PALACE', 'VIP STRIP RESORT', '#1e0b36', '#ff5500', '#38bdf8'),
    []
  );
  const fountainRef = useRef<THREE.Group>(null);

  useEffect(() => {
    return () => {
      casinoSign1.dispose();
      casinoSign2.dispose();
    };
  }, [casinoSign1, casinoSign2]);

  useFrame(({ clock }) => {
    if (useGameStore.getState().isPaused || !fountainRef.current) return;
    const t = clock.getElapsedTime();
    fountainRef.current.children.forEach((child, idx) => {
      const h = 0.6 + Math.abs(Math.sin(t * 2.8 + idx * 0.7)) * 1.4;
      child.scale.set(1, h, 1);
    });
  });

  return (
    <group>
      {/* Casino Resort Marquee Towers lining the Strip */}
      <group position={[-42, 0, 80]}>
        <mesh position={[0, 26, 0]}>
          <boxGeometry args={[30, 52, 46]} />
          <meshStandardMaterial color="#24123b" metalness={0.55} roughness={0.3} />
        </mesh>
        <mesh position={[15.5, 16, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[30, 14]} />
          <meshBasicMaterial map={casinoSign1} />
        </mesh>
        {/* Golden Casino Crown */}
        <mesh position={[0, 53, 0]}>
          <boxGeometry args={[31, 2.2, 47]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
      </group>

      <group position={[42, 0, -90]}>
        <mesh position={[0, 32, 0]}>
          <boxGeometry args={[30, 64, 52]} />
          <meshStandardMaterial color="#1f1035" metalness={0.6} roughness={0.28} />
        </mesh>
        <mesh position={[-15.5, 18, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[34, 15]} />
          <meshBasicMaterial map={casinoSign2} />
        </mesh>
        <mesh position={[0, 65, 0]}>
          <boxGeometry args={[31, 2.4, 53]} />
          <meshBasicMaterial color="#ff5500" />
        </mesh>
      </group>

      {/* Bellagio-Style Illuminated Fountain Basin along the Strip */}
      <group position={[34, 0.15, 70]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[20, 64]} />
          <meshStandardMaterial color="#06b6d4" emissive="#0891b2" emissiveIntensity={0.6} roughness={0.15} />
        </mesh>
        <group ref={fountainRef}>
          {[-20, -10, 0, 10, 20].map((zOff, idx) => (
            <mesh key={idx} position={[0, 5, zOff]}>
              <cylinderGeometry args={[0.35, 1.1, 10, 8]} />
              <meshBasicMaterial color="#cffafe" transparent opacity={0.65} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Iconic Luxor-Style Illuminated Pyramid with Sky Beam */}
      <group position={[110, 0, -340]}>
        <mesh position={[0, 46, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[72, 92, 4]} />
          <meshStandardMaterial color="#0e0e18" metalness={0.85} roughness={0.15} />
        </mesh>
        <mesh position={[0, 190, 0]}>
          <cylinderGeometry args={[1.8, 4.8, 220, 12, 1, true]} />
          <meshBasicMaterial color="#facc15" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Miami: Art Deco Pastel Neon Hotels + Oceanfront Umbrellas */
function MiamiLandmarks() {
  const hotelSign1 = useMemo(
    () => createNeonSignTexture('OCEAN DECO', 'MIAMI BEACH CLUB', '#2e163b', '#f472b6', '#2dd4bf'),
    []
  );
  const hotelSign2 = useMemo(
    () => createNeonSignTexture('PALM PLAZA', 'SUNSET LOUNGE', '#14293d', '#2dd4bf', '#fb923c'),
    []
  );

  useEffect(() => {
    return () => {
      hotelSign1.dispose();
      hotelSign2.dispose();
    };
  }, [hotelSign1, hotelSign2]);

  return (
    <group>
      {/* Art Deco Pastel Hotel 1 */}
      <group position={[-42, 0, 70]}>
        <mesh position={[0, 14, 0]}>
          <boxGeometry args={[28, 28, 44]} />
          <meshStandardMaterial color="#f1e4f3" roughness={0.55} />
        </mesh>
        {/* Horizontal pink & teal neon Art Deco trim bands */}
        <mesh position={[14.3, 24, 0]}>
          <boxGeometry args={[0.4, 0.8, 44.5]} />
          <meshBasicMaterial color="#f472b6" />
        </mesh>
        <mesh position={[14.3, 18, 0]}>
          <boxGeometry args={[0.4, 0.8, 44.5]} />
          <meshBasicMaterial color="#2dd4bf" />
        </mesh>
        <mesh position={[14.5, 11, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[24, 10]} />
          <meshBasicMaterial map={hotelSign1} />
        </mesh>
      </group>

      {/* Art Deco Pastel Hotel 2 */}
      <group position={[-42, 0, -90]}>
        <mesh position={[0, 16, 0]}>
          <boxGeometry args={[28, 32, 42]} />
          <meshStandardMaterial color="#e0f2fe" roughness={0.55} />
        </mesh>
        <mesh position={[14.3, 28, 0]}>
          <boxGeometry args={[0.4, 0.9, 42.5]} />
          <meshBasicMaterial color="#2dd4bf" />
        </mesh>
        <mesh position={[14.5, 14, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[24, 10]} />
          <meshBasicMaterial map={hotelSign2} />
        </mesh>
      </group>

      {/* Colorful Beachfront Umbrellas along the East Oceanfront */}
      {[-340, -280, -220, -160, -100, -40, 20, 80, 140].map((zPos, i) => (
        <group key={zPos} position={[318, 0, zPos]}>
          <mesh position={[0, 2.2, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 4.4, 6]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0, 4.4, 0]}>
            <coneGeometry args={[2.8, 1.1, 8]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#f472b6' : '#2dd4bf'} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Chicago: Animated Elevated "El" Metro Train + Twin-Antenna Willis Tower */
function ChicagoLandmarks() {
  const trainRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (useGameStore.getState().isPaused || !trainRef.current) return;
    const t = clock.getElapsedTime();
    // Smoothly glide train across the elevated viaduct above z = -40
    const x = ((t * 28) % 240) - 120;
    trainRef.current.position.x = x;
  });

  return (
    <group>
      {/* Elevated "El" Steel Viaducts */}
      {[-40, -180, -340].map((zPos) => (
        <group key={zPos} position={[0, 0, zPos]}>
          <mesh position={[0, 9.5, 0]}>
            <boxGeometry args={[180, 1.8, 7.5]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh position={[0, 10.5, 0]}>
            <boxGeometry args={[180, 0.25, 7.8]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
        </group>
      ))}

      {/* Animated Glowing "El" Metro Train gliding across the front viaduct */}
      <group ref={trainRef} position={[0, 12.1, -40]}>
        {[-12, 0, 12].map((carX) => (
          <group key={carX} position={[carX, 0, 0]}>
            <mesh>
              <boxGeometry args={[10.5, 3.0, 2.8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.3, 1.45]}>
              <planeGeometry args={[9.2, 1.1]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
            <mesh position={[0, 0.3, -1.45]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[9.2, 1.1]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Willis-Style Stepped Twin-Antenna Skyscraper */}
      <group position={[95, 0, -200]}>
        <mesh position={[0, 75, 0]}>
          <boxGeometry args={[38, 150, 38]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[-8, 165, -8]}>
          <cylinderGeometry args={[0.45, 0.9, 45, 8]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[8, 165, 8]}>
          <cylinderGeometry args={[0.45, 0.9, 45, 8]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      </group>
    </group>
  );
}

/** Los Angeles: Hillside "VELOSTER" Hollywood-Style Sign + Sunset Strip Marquees */
function LosAngelesLandmarks() {
  const hillSign = useMemo(
    () => createNeonSignTexture('V E L O S T E R', 'LOS ANGELES HILLS', '#1c1917', '#ffffff', '#fb923c'),
    []
  );
  const stripSign = useMemo(
    () => createNeonSignTexture('SUNSET STRIP', 'BOULEVARD CINEMA', '#291528', '#fb923c', '#f472b6'),
    []
  );

  useEffect(() => {
    return () => {
      hillSign.dispose();
      stripSign.dispose();
    };
  }, [hillSign, stripSign]);

  return (
    <group>
      {/* Distant Sunset Hillside + Giant Hollywood-Style VELOSTER Sign */}
      <group position={[0, 0, -640]}>
        <mesh position={[0, 26, 0]}>
          <coneGeometry args={[220, 68, 7]} />
          <meshStandardMaterial color="#272030" roughness={0.95} />
        </mesh>
        <mesh position={[0, 56, 75]}>
          <planeGeometry args={[120, 28]} />
          <meshBasicMaterial map={hillSign} />
        </mesh>
      </group>

      {/* Sunset Strip Retro Cinema Marquee */}
      <group position={[-40, 0, 50]}>
        <mesh position={[0, 12, 0]}>
          <boxGeometry args={[26, 24, 38]} />
          <meshStandardMaterial color="#31243d" roughness={0.6} />
        </mesh>
        <mesh position={[13.4, 14, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[26, 11]} />
          <meshBasicMaterial map={stripSign} />
        </mesh>
      </group>
    </group>
  );
}

/** Seattle: Space Needle + Rotating Illuminated Great Ferris Wheel on the Waterfront */
function SeattleLandmarks() {
  const wheelRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (useGameStore.getState().isPaused || !wheelRef.current) return;
    wheelRef.current.rotation.z += delta * 0.22;
  });

  return (
    <group>
      {/* Iconic Space Needle Tower */}
      <group position={[-110, 0, -340]}>
        <mesh position={[0, 75, 0]}>
          <cylinderGeometry args={[3.5, 11, 150, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, 148, 0]}>
          <cylinderGeometry args={[26, 18, 8, 24]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh position={[0, 152, 0]}>
          <torusGeometry args={[24, 0.85, 8, 32]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
        <mesh position={[0, 175, 0]}>
          <cylinderGeometry args={[0.4, 1.5, 45, 8]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      </group>

      {/* Seattle Great Ferris Wheel Rotating on the Waterfront */}
      <group position={[340, 0, -140]}>
        {/* A-frame support legs */}
        <mesh position={[0, 22, -4]} rotation={[0.18, 0, 0]}>
          <cylinderGeometry args={[0.8, 1.4, 46, 8]} />
          <meshStandardMaterial color="#475569" metalness={0.7} />
        </mesh>
        <mesh position={[0, 22, 4]} rotation={[-0.18, 0, 0]}>
          <cylinderGeometry args={[0.8, 1.4, 46, 8]} />
          <meshStandardMaterial color="#475569" metalness={0.7} />
        </mesh>

        {/* Rotating LED Rim & Spokes */}
        <group ref={wheelRef} position={[0, 44, 0]}>
          <mesh>
            <torusGeometry args={[34, 1.0, 10, 36]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <mesh>
            <torusGeometry args={[24, 0.5, 8, 28]} />
            <meshBasicMaterial color="#facc15" />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((s) => (
            <mesh key={s} rotation={[0, 0, (s * Math.PI) / 6]}>
              <boxGeometry args={[68, 0.45, 0.45]} />
              <meshBasicMaterial color="#e0f2fe" />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

export function CityLandmarks({ cityId }: CityLandmarksProps) {
  switch (cityId) {
    case 'new-york-neon-crossroads':
      return <NewYorkLandmarks />;
    case 'las-vegas-desert-strip':
      return <LasVegasLandmarks />;
    case 'miami-beach-deco-drive':
      return <MiamiLandmarks />;
    case 'chicago-loop':
      return <ChicagoLandmarks />;
    case 'los-angeles-palm-boulevard':
      return <LosAngelesLandmarks />;
    case 'seattle-waterfront':
      return <SeattleLandmarks />;
    default:
      return null;
  }
}
