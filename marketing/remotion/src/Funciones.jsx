// Estilo «funciones»: intro de ~1 s (clip propio + «GRATIS» + logo UF que se parte en diagonal),
// luego una función de la app por toma con la pantalla dividida en diagonal: metraje propio a la
// izquierda y el móvil grande a la derecha. Entre funciones, el corte partido de los vídeos de rutina.
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, F, entrada } from './estilo.js';

const lim = (x) => Math.max(0, Math.min(1, x));
const salida = (x) => 1 - Math.pow(1 - x, 3);
const entradaSalida = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function Metraje({ toma, oscuro = 0 }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const n = Math.min(frame, toma.n - 1) + 1;
  const zoom = interpolate(frame, [0, durationInFrames], [1.0, 1.07], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img src={staticFile(`${toma.dir}/${String(n).padStart(4, '0')}.jpg`)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `translateX(${toma.mover ?? 0}px) scale(${zoom})` }} />
      <AbsoluteFill style={{ background: `linear-gradient(to bottom, rgba(0,0,0,${0.3 + oscuro}) 0, rgba(0,0,0,${oscuro}) 25%, rgba(0,0,0,${oscuro}) 60%, rgba(0,0,0,${0.7 + oscuro * 0.3}) 100%)` }} />
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------------ intro
const LOGO = { left: 395, top: 810, width: 290, height: 300 }; // U y F superpuestas forman el logo
const Pieza = ({ src, style }) => <Img src={staticFile(src)} style={{ position: 'absolute', ...LOGO, ...style }} />;

function Gancho({ g }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const golpe = entrada(frame, fps, 0, { damping: 9, mass: 0.4, stiffness: 260 });
  const fuerza = interpolate(frame, [0, 8], [12, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const brillo = 0.55 + 0.45 * Math.abs(Math.sin(frame / 7));
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1250, textAlign: 'center' }}>
      <p style={{ fontFamily: F.inter, fontWeight: 800, fontSize: 46, color: '#fff', textShadow: '0 4px 24px rgba(0,0,0,0.7)' }}>{g.antes}</p>
      <h1 style={{
        fontFamily: F.anton, fontWeight: 400, fontSize: 290, lineHeight: 1, textTransform: 'uppercase', color: C.oro,
        transform: `translate(${Math.sin(frame * 2.9) * fuerza}px, ${Math.cos(frame * 3.3) * fuerza * 0.6}px) scale(${1.28 - 0.28 * golpe})`,
        textShadow: `0 10px 50px rgba(0,0,0,0.75), 0 0 ${60 * brillo}px rgba(232,178,58,${0.55 * brillo})`,
      }}>{g.grande}</h1>
    </div>
  );
}

/** El logo aparece sobre el pecho poco después del «GRATIS» */
function LogoIntro() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = entrada(frame, fps, 7, { damping: 10, mass: 0.5, stiffness: 220 });
  const estilo = { transform: `scale(${e})`, transformOrigin: '145px 150px', filter: 'drop-shadow(0 12px 40px rgba(0,0,0,0.7))' };
  return <AbsoluteFill><Pieza src="logo-u.png" style={estilo} /><Pieza src="logo-f.png" style={estilo} /></AbsoluteFill>;
}

/** Corte de la intro: la imagen se parte en diagonal; la U se va arriba-izquierda y la F abajo-derecha */
const DIAG = { arriba: 'polygon(0 0, 1080px 0, 1080px 660px, 0 1260px)', abajo: 'polygon(0 1260px, 1080px 660px, 1080px 1920px, 0 1920px)' };
const ANG = Math.atan2(-600, 1080);
function CorteLogo({ children, dur }) {
  const frame = useCurrentFrame();
  const p = entradaSalida(lim(frame / dur));
  const escala = 1 + 0.25 * p;
  const filo = (color) => (
    <div style={{ position: 'absolute', left: -210, top: 957, width: 1500, height: 8, background: color, boxShadow: `0 0 26px 4px ${color}`, transformOrigin: '750px 4px', transform: `rotate(${ANG}rad)` }} />
  );
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translate(${-420 * p}px, ${-1500 * p}px)` }}>
        <AbsoluteFill style={{ clipPath: DIAG.arriba }}>{children}</AbsoluteFill>
        {filo(C.oro)}
        <Pieza src="logo-u.png" style={{ transform: `scale(${escala})`, transformOrigin: '145px 150px' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ transform: `translate(${420 * p}px, ${1500 * p}px)` }}>
        <AbsoluteFill style={{ clipPath: DIAG.abajo }}>{children}</AbsoluteFill>
        {filo(C.azul)}
        <Pieza src="logo-f.png" style={{ transform: `scale(${escala})`, transformOrigin: '145px 150px' }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------------ funciones: pantalla en diagonal
const PANEL = { arriba: 700, abajo: 380 }; // borde diagonal por el centro: mitad metraje, mitad app

function Panel() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = entrada(frame, fps, 0, { damping: 16, mass: 0.6, stiffness: 180 });
  const dx = (1 - e) * 800;
  return (
    <AbsoluteFill style={{ transform: `translateX(${dx}px)` }}>
      <AbsoluteFill style={{
        clipPath: `polygon(${PANEL.arriba}px 0, 1080px 0, 1080px 1920px, ${PANEL.abajo}px 1920px)`,
        background: 'radial-gradient(circle at 75% 45%, rgba(204,148,26,0.14), transparent 55%), rgba(8,8,8,0.5)',
        backdropFilter: 'blur(5px)', WebkitBackdropFilter: 'blur(5px)',
      }} />
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <line x1={PANEL.arriba} y1="-20" x2={PANEL.abajo} y2="1940" stroke={C.oro} strokeWidth="7" style={{ filter: `drop-shadow(0 0 14px ${C.oro})` }} />
      </svg>
    </AbsoluteFill>
  );
}

function Movil({ captura, desplazar = 0, tarjeta }) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const e = entrada(frame, fps, 3, { damping: 15, mass: 0.6, stiffness: 170 });
  const flota = Math.sin(frame / 20) * 7;
  const scroll = interpolate(frame, [16, Math.max(24, durationInFrames - 6)], [0, desplazar], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: entradaSalida });
  const caja = tarjeta
    ? { left: 500, top: 430, width: 540, height: 960, borderRadius: 32, border: '3px solid rgba(204,148,26,0.9)' }
    : { left: 530, top: 430, width: 500, height: 1040, borderRadius: 60, border: '8px solid #151515', outline: '1px solid rgba(255,255,255,0.16)' };
  return (
    <div style={{
      position: 'absolute', ...caja, overflow: 'hidden', background: '#0a0a0a',
      boxShadow: '0 50px 110px rgba(0,0,0,0.7), 0 0 80px rgba(204,148,26,0.18)',
      transform: `translate(${(1 - e) * 500}px, ${flota}px) rotate(${(1 - e) * 8 - 1.5}deg) scale(${0.9 + 0.1 * e})`,
    }}>
      <Img src={staticFile(`app/${captura}.png`)} style={tarjeta ? { width: '100%', height: '100%', objectFit: 'cover' } : { width: '100%', transform: `translateY(${-scroll}px)` }} />
    </div>
  );
}

function Rotulo({ eyebrow, titulo }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = entrada(frame, fps, 5, { damping: 14, mass: 0.5 });
  const b = entrada(frame, fps, 8, { damping: 14, mass: 0.5 });
  const sube = (v) => ({ opacity: v, transform: `translateX(${(1 - v) * 60}px)` });
  return (
    <div style={{ position: 'absolute', right: 52, top: 175, width: 440, textAlign: 'right', textShadow: '0 4px 20px rgba(0,0,0,0.6)' }}>
      <p style={{ fontFamily: F.inter, fontWeight: 800, fontSize: 25, letterSpacing: '0.3em', textTransform: 'uppercase', color: C.oro, ...sube(a) }}>{eyebrow}</p>
      <h2 style={{ marginTop: 12, fontFamily: F.anton, fontWeight: 400, fontSize: 76, lineHeight: 0.98, textTransform: 'uppercase', color: '#fff', whiteSpace: 'pre-line', ...sube(b) }}>{titulo}</h2>
    </div>
  );
}

function Cierre({ f, d }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = (r) => { const x = entrada(frame, fps, r, { damping: 12, mass: 0.5 }); return { opacity: x, transform: `translateY(${(1 - x) * 30}px) scale(${0.9 + 0.1 * x})` }; };
  return (
    <AbsoluteFill style={{ background: 'rgba(8,8,8,0.6)', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
      <Img src={staticFile('logo.png')} style={{ width: 300, height: 300, objectFit: 'contain', ...v(2) }} />
      <p style={{ marginTop: 40, fontFamily: F.inter, fontWeight: 800, fontSize: 28, letterSpacing: '0.3em', textTransform: 'uppercase', color: C.oro, ...v(6) }}>{f.eyebrow}</p>
      <h2 style={{ marginTop: 14, fontFamily: F.anton, fontWeight: 400, fontSize: 112, lineHeight: 1, textTransform: 'uppercase', color: '#fff', whiteSpace: 'pre-line', ...v(9) }}>{f.titulo}</h2>
      <p style={{ marginTop: 36, fontFamily: F.inter, fontWeight: 700, fontSize: 36, color: 'rgba(255,255,255,0.8)', ...v(13) }}>{d.web}</p>
    </AbsoluteFill>
  );
}

function Toma({ f, d, ultima }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = entrada(frame, fps, 0, { damping: 12, mass: 0.5, stiffness: 200 });
  const z = (f.gancho ? 1.22 : 1.1) - (f.gancho ? 0.22 : 0.1) * e;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${z})` }}>{f.toma && <Metraje toma={f.toma} oscuro={ultima ? 0.1 : 0} />}</AbsoluteFill>
      {ultima ? <Cierre f={f} d={d} /> : f.gancho ? <Gancho g={f.gancho} /> : (
        <>
          <Panel />
          {f.captura && <Movil captura={f.captura} desplazar={f.desplazar} tarjeta={f.tarjeta} />}
          <Rotulo eyebrow={f.eyebrow} titulo={f.titulo} />
        </>
      )}
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------------ corte entre funciones (como en las rutinas)
const PRE = 6, POST = 12;
const bordes = (k) => {
  const abrir = entradaSalida(lim((k - PRE) / POST));
  return { crecer: salida(lim(k / PRE)), xOro: 540 - 16 - 560 * abrir, xAzul: 540 + 8 + 560 * abrir };
};

function Lineas() {
  const k = useCurrentFrame();
  const { crecer, xOro, xAzul } = bordes(k);
  const linea = { position: 'absolute', width: 8 };
  return (
    <AbsoluteFill>
      <div style={{ ...linea, left: xOro, top: 0, height: 1920 * crecer, background: C.oro, boxShadow: '0 0 26px 4px rgba(204,148,26,0.8)' }} />
      <div style={{ ...linea, left: xAzul, top: 1920 * (1 - crecer), height: 1920 * crecer, background: C.azul, boxShadow: '0 0 26px 4px rgba(0,174,255,0.75)' }} />
    </AbsoluteFill>
  );
}

function Partido({ children }) {
  const frame = useCurrentFrame();
  const { xOro, xAzul } = bordes(frame + PRE);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `inset(0 ${1080 - (xOro + 4)}px 0 0)` }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `inset(0 0 0 ${xAzul + 4}px)` }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
}

export function Funciones({ d }) {
  const { fps, durationInFrames } = useVideoConfig();
  const fr = (s) => Math.round(s * fps);
  const n = d.frases.length;
  const desde = (i) => (i === 0 ? 0 : fr(d.frases[i].ini));
  const hasta = (i) => (i === n - 1 ? durationInFrames : fr(d.frases[i].fin));
  const CORTE_LOGO = 16;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <style>{'*{margin:0;padding:0;box-sizing:border-box}'}</style>
      {d.frases.map((f, i) => (
        <Sequence key={i} from={desde(i)} durationInFrames={hasta(i) - desde(i)} layout="none">
          <Toma f={f} d={d} ultima={i === n - 1} />
          {f.gancho && <LogoIntro />}
        </Sequence>
      ))}
      {d.frases.slice(1).map((f, j) => {
        const c = fr(f.ini);
        const anterior = <Sequence from={-(c - desde(j))} layout="none"><Toma f={d.frases[j]} d={d} ultima={false} /></Sequence>;
        return d.frases[j].gancho ? (
          <Sequence key={`p${j}`} from={c} durationInFrames={CORTE_LOGO} layout="none"><CorteLogo dur={CORTE_LOGO}>{anterior}</CorteLogo></Sequence>
        ) : (
          <Sequence key={`p${j}`} from={c} durationInFrames={POST} layout="none"><Partido>{anterior}</Partido></Sequence>
        );
      })}
      {d.frases.slice(1).map((f, j) => (d.frases[j].gancho ? null : (
        <Sequence key={`l${j}`} from={fr(f.ini) - PRE} durationInFrames={PRE + POST} layout="none"><Lineas /></Sequence>
      )))}
      <Audio src={staticFile(d.audio)} />
    </AbsoluteFill>
  );
}
