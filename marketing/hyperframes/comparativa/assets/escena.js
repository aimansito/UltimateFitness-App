// Escena 3D de la comparativa: un gimnasio visto desde arriba con dos muñecos.
// Blanco = entrena sin plan. Dorado = entrena con Ultimate Fitness.
//
// Todo lo que se ve es función del tiempo t (segundos del vídeo): HyperFrames
// pide cada fotograma con un evento `hf-seek` y aquí se dibuja ese instante.
// Las etiquetas HTML (#etiquetas) se colocan proyectando puntos 3D a pantalla.
import * as THREE from "./vendor/three-path-tracer.min.js";

const READY_KEY = "comparativa-escena";
const W = 1080;
const H = 1920;
const ORO = "#cc941a";

// ---------------------------------------------------------------- utilidades
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const prog = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const suave = (t) => t * t * (3 - 2 * t);
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const backOut = (t) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const UP = V(0, 1, 0);
const FWD = V(0, 0, 1);

// ---------------------------------------------------------------- render
const canvas = document.getElementById("escena");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#0b0b0c");
scene.fog = new THREE.Fog("#0b0b0c", 16, 34);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 80);

const mat = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

// ---------------------------------------------------------------- luces
scene.add(new THREE.HemisphereLight("#e8ecff", "#1b1712", 1.1));
const sol = new THREE.DirectionalLight("#fff4e6", 2.4);
sol.position.set(4.5, 12, 7);
sol.target.position.set(0, 0, -2);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
sol.shadow.camera.left = -8;
sol.shadow.camera.right = 8;
sol.shadow.camera.top = 9;
sol.shadow.camera.bottom = -9;
sol.shadow.camera.near = 2;
sol.shadow.camera.far = 32;
sol.shadow.bias = -0.0004;
sol.shadow.normalBias = 0.02;
sol.shadow.radius = 5;
scene.add(sol, sol.target);
const contra = new THREE.DirectionalLight("#9fb4ff", 0.9);
contra.position.set(-5, 6, -10);
scene.add(contra);
const calido = new THREE.PointLight(ORO, 6, 9, 2);
calido.position.set(1.4, 3.2, -1.6);
scene.add(calido);

// ---------------------------------------------------------------- texturas
function lienzo(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function texturaSuelo() {
  // 12 x 18 m a 128 px/m. Mundo x -> (x+6)*128 ; mundo z -> (z+12)*128
  const [c, g] = lienzo(1536, 2304);
  g.fillStyle = "#151515";
  g.fillRect(0, 0, c.width, c.height);
  // charcos de luz bajo cada zona
  for (const cx of [-1.2, 1.2]) {
    const gx = (cx + 6) * 128, gz = (-1.6 + 12) * 128;
    const rg = g.createRadialGradient(gx, gz, 20, gx, gz, 520);
    rg.addColorStop(0, "rgba(255,255,255,0.075)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, c.width, c.height);
  }
  // losetas de caucho de 1 m
  g.strokeStyle = "rgba(255,255,255,0.045)";
  g.lineWidth = 3;
  for (let x = 0; x <= 12; x++) { g.beginPath(); g.moveTo(x * 128, 0); g.lineTo(x * 128, c.height); g.stroke(); }
  for (let z = 0; z <= 18; z++) { g.beginPath(); g.moveTo(0, z * 128); g.lineTo(c.width, z * 128); g.stroke(); }
  // línea central dorada que separa las dos mitades
  g.fillStyle = "rgba(204,148,26,0.9)";
  g.fillRect(768 - 6, 0, 12, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function texturaPared(logo) {
  // pared del fondo 12 x 5 m a 256 px/m
  const PX = 256;
  const [c, g] = lienzo(12 * PX, 5 * PX);
  const fondo = g.createLinearGradient(0, 0, 0, c.height);
  fondo.addColorStop(0, "#0c0c0d");
  fondo.addColorStop(1, "#161617");
  g.fillStyle = fondo;
  g.fillRect(0, 0, c.width, c.height);
  // vallas bajas (como las de una pista), de 3 m cada una
  const yv = c.height - 2.0 * PX, hv = 0.62 * PX;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < 4; i++) {
    const x = i * 3 * PX;
    g.fillStyle = i % 2 ? "#121212" : "#181818";
    g.fillRect(x + 6, yv, 3 * PX - 12, hv);
    g.font = "92px Anton";
    g.fillStyle = i % 2 ? "rgba(204,148,26,0.72)" : "rgba(239,239,239,0.5)";
    g.fillText("ULTIMATE FITNESS", x + 1.5 * PX, yv + hv / 2 + 4);
  }
  // logo grande iluminado en el centro
  if (logo) {
    const cy = c.height - 3.55 * PX;
    const lw = 2.0 * PX, lh = lw * (logo.height / logo.width);
    const halo = g.createRadialGradient(c.width / 2, cy, 10, c.width / 2, cy, 2.2 * PX);
    halo.addColorStop(0, "rgba(204,148,26,0.22)");
    halo.addColorStop(1, "rgba(204,148,26,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(logo, c.width / 2 - lw / 2, cy - lh / 2, lw, lh);
  }
  // tiras de luz verticales
  g.fillStyle = "rgba(255,255,255,0.10)";
  for (const x of [1.2 * PX, 10.8 * PX]) g.fillRect(x - 10, 0.4 * PX, 20, 3 * PX);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function cargarImagen(src) {
  return new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  });
}

// ---------------------------------------------------------------- gimnasio
const metal = mat("#9a9a9a", 0.38, 0.75);
const negro = mat("#1c1c1c", 0.85);
const tapiz = mat("#232323", 0.7);
const oroMat = mat(ORO, 0.45, 0.35);

function caja(w, h, d, m, x, y, z, padre = scene) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  padre.add(o);
  return o;
}
function cilindro(r, h, m, padre = scene, seg = 24) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  o.castShadow = true;
  o.receiveShadow = true;
  padre.add(o);
  return o;
}

// Disco de barra. Eje a lo largo de X local de la barra.
function disco(r, grosor, m, padre) {
  const o = cilindro(r, grosor, m, padre, 32);
  o.rotation.z = Math.PI / 2;
  return o;
}

// Barra con discos: devuelve el grupo y una función para fijar los kilos.
function barra() {
  const g = new THREE.Group();
  const eje = cilindro(0.016, 1.62, metal, g, 12);
  eje.rotation.z = Math.PI / 2;
  const discos = {};
  for (const s of [1, -1]) {
    const d20 = disco(0.225, 0.055, negro, g);
    d20.position.x = s * 0.5;
    const d125 = disco(0.1, 0.022, oroMat, g);
    d125.position.x = s * 0.54;
    const d25 = disco(0.12, 0.028, oroMat, g);
    d25.position.x = s * 0.543;
    const tope = cilindro(0.03, 0.03, metal, g, 12);
    tope.rotation.z = Math.PI / 2;
    tope.position.x = s * 0.58;
    discos[s] = { d125, d25, tope };
  }
  // kilos: 60 = barra 20 + 2x20 ; 62,5 = + 2x1,25 ; 65 = + 2x2,5
  function kilos(k, aparicion = 1) {
    for (const s of [1, -1]) {
      const { d125, d25, tope } = discos[s];
      d125.visible = k > 61 && k < 64;
      d25.visible = k >= 64;
      const e = backOut(clamp(aparicion, 0, 1));
      d125.scale.set(1, e, e);
      d25.scale.set(1, e, e);
      tope.position.x = s * (k > 61 ? 0.58 : 0.545);
    }
  }
  kilos(60);
  return { g, kilos };
}

// Banco de press en el marco "canónico": a lo largo de Z, cabeza hacia -Z.
function banco(padre) {
  caja(0.3, 0.08, 1.2, tapiz, 0, 0.43, -0.15, padre);
  caja(0.08, 0.39, 0.08, metal, 0, 0.195, 0.35, padre);
  caja(0.08, 0.39, 0.08, metal, 0, 0.195, -0.6, padre);
  caja(0.5, 0.04, 0.08, metal, 0, 0.02, 0.35, padre);
  caja(0.5, 0.04, 0.08, metal, 0, 0.02, -0.6, padre);
  // soportes de la barra en la cabecera
  for (const s of [1, -1]) {
    caja(0.06, 1.12, 0.06, metal, s * 0.44, 0.56, -0.72, padre);
    caja(0.06, 0.06, 0.12, metal, s * 0.44, 1.1, -0.68, padre);
  }
  caja(0.94, 0.05, 0.06, metal, 0, 0.03, -0.72, padre);
}

// Rack de mancuernas pegado a la pared.
function rackMancuernas(x, z, ancho) {
  caja(ancho, 0.06, 0.5, metal, x, 0.55, z);
  caja(ancho, 0.06, 0.5, metal, x, 0.95, z - 0.08);
  for (const s of [-1, 1]) caja(0.06, 1.0, 0.5, metal, x + s * ancho / 2, 0.5, z);
  const n = Math.floor(ancho / 0.32);
  for (let i = 0; i < n; i++) {
    const px = x - ancho / 2 + 0.2 + i * 0.32;
    for (const [py, pz, r] of [[0.64, z + 0.05, 0.07 + i * 0.004], [1.04, z - 0.05, 0.06 + i * 0.003]]) {
      for (const s of [-1, 1]) {
        const c = cilindro(r, 0.06, negro, scene, 16);
        c.rotation.x = Math.PI / 2;
        c.position.set(px, py, pz + s * 0.12);
      }
    }
  }
}

// Jaula de sentadillas.
function jaula(x, z) {
  for (const [dx, dz] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) caja(0.08, 2.3, 0.08, metal, x + dx, 1.15, z + dz);
  for (const dz of [-0.5, 0.5]) caja(1.28, 0.08, 0.08, metal, x, 2.3, z + dz);
  for (const dx of [-0.6, 0.6]) caja(0.08, 0.08, 1.08, metal, x + dx, 2.3, z);
  const b = barra();
  b.g.position.set(x, 1.35, z + 0.42);
  scene.add(b.g);
}

// Máquina de poleas (columna).
function polea(x, z) {
  caja(0.5, 2.2, 0.4, mat("#2a2a2a", 0.6, 0.3), x, 1.1, z);
  caja(0.3, 0.9, 0.06, negro, x, 0.7, z + 0.23);
  caja(0.7, 0.06, 0.06, metal, x, 2.2, z + 0.3);
}

// Árbol de discos.
function arbolDiscos(x, z) {
  caja(0.06, 1.2, 0.06, metal, x, 0.6, z);
  caja(0.5, 0.04, 0.5, metal, x, 0.02, z);
  for (const [y, r, s] of [[0.35, 0.225, 1], [0.35, 0.225, -1], [0.75, 0.16, 1], [0.75, 0.16, -1]]) {
    const d = cilindro(r, 0.05, negro, scene, 28);
    d.rotation.z = Math.PI / 2;
    d.position.set(x + s * 0.09, y, z);
  }
}

function construirGimnasio(logo) {
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(12, 18), new THREE.MeshStandardMaterial({ map: texturaSuelo(), roughness: 0.92 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.set(0, 0, -3);
  suelo.receiveShadow = true;
  scene.add(suelo);

  const pared = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), new THREE.MeshStandardMaterial({ map: texturaPared(logo), roughness: 0.9 }));
  pared.position.set(0, 2.5, -12);
  pared.receiveShadow = true;
  scene.add(pared);
  for (const s of [-1, 1]) {
    const lateral = new THREE.Mesh(new THREE.PlaneGeometry(18, 5), mat("#0f0f10", 0.95));
    lateral.rotation.y = -s * Math.PI / 2;
    lateral.position.set(s * 6, 2.5, -3);
    scene.add(lateral);
  }
  // equipamiento simétrico en las dos mitades (es el mismo gimnasio)
  for (const s of [-1, 1]) {
    rackMancuernas(s * 3.2, -11.4, 3.4);
    jaula(s * 3.6, -6.2);
    arbolDiscos(s * 1.1, -7.6);
    polea(s * 4.6, -2.6);
  }
}

// ---------------------------------------------------------------- muñeco
const GEO = {
  esfera: new THREE.SphereGeometry(1, 28, 18),
  cil: new THREE.CylinderGeometry(0.84, 1, 1, 22),
  recto: new THREE.CylinderGeometry(1, 1, 1, 18),
  pie: new THREE.BoxGeometry(1, 1, 1),
};

const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4();
function segmento(mesh, a, b, r) {
  _a.subVectors(b, a);
  const len = _a.length() || 1e-4;
  mesh.position.copy(a).addScaledVector(_a, 0.5);
  mesh.scale.set(r, len, r);
  mesh.quaternion.setFromUnitVectors(UP, _a.divideScalar(len));
}
function orientar(mesh, y, z) {
  const yy = _a.copy(y).normalize();
  const zz = _b.copy(z).addScaledVector(yy, -z.dot(yy)).normalize();
  const xx = _c.crossVectors(yy, zz);
  _m.makeBasis(xx, yy, zz);
  mesh.quaternion.setFromRotationMatrix(_m);
}

// IK de dos huesos: codo/rodilla a partir de raíz A, objetivo C y polo.
function ik(A, C, l1, l2, polo) {
  const d = V().subVectors(C, A);
  const len = d.length() || 1e-4;
  const u = d.divideScalar(len);
  const L = Math.min(len, l1 + l2 - 1e-3);
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const v = V().copy(polo).addScaledVector(u, -polo.dot(u));
  if (v.lengthSq() < 1e-8) v.set(0, 0, 1);
  v.normalize();
  const E = V().copy(A).addScaledVector(u, a).addScaledVector(v, h);
  const Cf = V().copy(A).addScaledVector(u, L);
  return [E, Cf];
}

const BRAZO = 0.29, ANTEBRAZO = 0.27, MUSLO = 0.44, ESPINILLA = 0.44;

class Muneco {
  constructor(colorCamiseta) {
    this.g = new THREE.Group();
    scene.add(this.g);
    const M = {
      piel: mat("#d3cec8", 0.5),
      cam: mat(colorCamiseta, 0.55),
      pan: mat("#161616", 0.8),
      zap: mat("#ececec", 0.5),
    };
    const add = (geo, m) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = true;
      o.receiveShadow = true;
      this.g.add(o);
      return o;
    };
    this.torso = add(GEO.esfera, M.cam);
    this.vientre = add(GEO.esfera, M.cam);
    this.cadera = add(GEO.esfera, M.pan);
    this.cuello = add(GEO.recto, M.piel);
    this.cabeza = add(GEO.esfera, M.piel);
    this.lado = {};
    for (const s of ["L", "R"]) {
      this.lado[s] = {
        hombro: add(GEO.esfera, M.cam),
        manga: add(GEO.cil, M.cam),
        brazo: add(GEO.cil, M.piel),
        codo: add(GEO.esfera, M.piel),
        antebrazo: add(GEO.cil, M.piel),
        mano: add(GEO.esfera, M.piel),
        pernera: add(GEO.cil, M.pan),
        muslo: add(GEO.cil, M.piel),
        rodilla: add(GEO.esfera, M.piel),
        espinilla: add(GEO.cil, M.piel),
        pie: add(GEO.pie, M.zap),
      };
    }
    this.mano = { L: V(), R: V() };
    this.cabezaPos = V();
  }

  // p: pose en coordenadas locales del grupo (mirando a +Z, su izquierda en +X)
  aplicar(p) {
    const espalda = V().subVectors(p.chest, p.pelvis).normalize();
    const centroTorso = V().copy(p.chest).addScaledVector(espalda, -0.12);
    this.torso.position.copy(centroTorso);
    this.torso.scale.set(0.195, 0.2, 0.125);
    orientar(this.torso, espalda, p.fwd);
    this.vientre.position.lerpVectors(p.pelvis, p.chest, 0.36);
    this.vientre.scale.set(0.16, 0.17, 0.112);
    orientar(this.vientre, espalda, p.fwd);
    this.cadera.position.copy(p.pelvis);
    this.cadera.scale.set(0.168, 0.12, 0.122);
    orientar(this.cadera, espalda, p.fwd);

    const cuelloBase = V().copy(p.chest).addScaledVector(espalda, 0.03);
    const dirCabeza = V().subVectors(p.head, cuelloBase).normalize();
    const cuelloFin = V().copy(p.head).addScaledVector(dirCabeza, -0.07);
    segmento(this.cuello, cuelloBase, cuelloFin, 0.048);
    this.cabeza.position.copy(p.head);
    this.cabeza.scale.set(0.1, 0.122, 0.108);
    orientar(this.cabeza, dirCabeza, p.fwd);
    this.cabezaPos.copy(p.head);

    for (const s of ["L", "R"]) {
      const P = this.lado[s];
      const sh = p["sh" + s], ha = p["ha" + s], hi = p["hi" + s], an = p["an" + s];
      const [el, wr] = ik(sh, ha, BRAZO, ANTEBRAZO, p["poEl" + s]);
      P.hombro.position.copy(sh);
      P.hombro.scale.setScalar(0.066);
      segmento(P.manga, sh, V().lerpVectors(sh, el, 0.5), 0.066);
      segmento(P.brazo, sh, el, 0.052);
      P.codo.position.copy(el);
      P.codo.scale.setScalar(0.046);
      segmento(P.antebrazo, el, wr, 0.046);
      const dirMano = V().subVectors(wr, el).normalize();
      P.mano.position.copy(wr).addScaledVector(dirMano, 0.035);
      P.mano.scale.set(0.045, 0.058, 0.045);
      orientar(P.mano, dirMano, p.fwd);
      this.mano[s].copy(P.mano.position);

      const [kn, ank] = ik(hi, an, MUSLO, ESPINILLA, p["poKn" + s]);
      segmento(P.pernera, hi, V().lerpVectors(hi, kn, 0.58), 0.094);
      segmento(P.muslo, hi, kn, 0.08);
      P.rodilla.position.copy(kn);
      P.rodilla.scale.setScalar(0.062);
      segmento(P.espinilla, kn, ank, 0.06);
      const fd = p["fd" + s];
      P.pie.scale.set(0.1, 0.075, 0.26);
      P.pie.position.copy(ank).addScaledVector(fd, 0.065);
      P.pie.position.y = Math.max(0.0375, ank.y - 0.045);
      P.pie.quaternion.setFromUnitVectors(FWD, V(fd.x, 0, fd.z).normalize());
    }
  }

  local(v) {
    return this.g.localToWorld(v.clone());
  }
}

// ---------------------------------------------------------------- poses
function pose(o) {
  return o;
}
function copiaPose(p) {
  const q = {};
  for (const k in p) q[k] = p[k].clone();
  return q;
}
function mezcla(p, q, w) {
  if (w <= 0) return p;
  if (w >= 1) return q;
  const r = {};
  for (const k in p) r[k] = V().lerpVectors(p[k], q[k], w);
  r.fwd.normalize();
  r.fdL.normalize();
  r.fdR.normalize();
  return r;
}

function pDePie(t, fase = 0) {
  const b = Math.sin((t + fase) * 2.2) * 0.006;
  return pose({
    pelvis: V(0, 0.97 + b * 0.4, 0),
    chest: V(0, 1.385 + b, 0.01),
    head: V(0, 1.64 + b, 0.015),
    fwd: V(0, 0, 1),
    shL: V(0.19, 1.365 + b, 0),
    shR: V(-0.19, 1.365 + b, 0),
    haL: V(0.24, 0.83, 0.04),
    haR: V(-0.24, 0.83, 0.04),
    hiL: V(0.1, 0.9, 0),
    hiR: V(-0.1, 0.9, 0),
    anL: V(0.12, 0.085, 0.0),
    anR: V(-0.12, 0.085, -0.02),
    poElL: V(0.4, 0, -1),
    poElR: V(-0.4, 0, -1),
    poKnL: V(0, 0, 1),
    poKnR: V(0, 0, 1),
    fdL: V(0.14, 0, 1).normalize(),
    fdR: V(-0.14, 0, 1).normalize(),
  });
}

const ZANCADA = 0.3;
function pierna(ph) {
  ph = ((ph % 1) + 1) % 1;
  if (ph < 0.5) return [ZANCADA * (1 - 4 * ph), 0.085];
  const u = (ph - 0.5) / 0.5;
  return [-ZANCADA + 2 * ZANCADA * suave(u), 0.085 + 0.11 * Math.sin(Math.PI * u)];
}
function pAndar(psi, t) {
  const p = pDePie(t);
  const [zl, yl] = pierna(psi);
  const [zr, yr] = pierna(psi + 0.5);
  p.anL.set(0.11, yl, zl);
  p.anR.set(-0.11, yr, zr);
  const bote = 0.022 * Math.cos(4 * Math.PI * psi) - 0.012;
  for (const k of ["pelvis", "chest", "head", "shL", "shR", "hiL", "hiR"]) p[k].y += bote;
  p.chest.z += 0.035;
  p.head.z += 0.05;
  p.shL.z += 0.03;
  p.shR.z += 0.03;
  p.haL.set(0.24, 0.85 + bote, -0.8 * zl + 0.05);
  p.haR.set(-0.24, 0.85 + bote, -0.8 * zr + 0.05);
  p.poElL.set(0.3, -0.2, -1);
  p.poElR.set(-0.3, -0.2, -1);
  return p;
}

function pRascar(t) {
  const p = pDePie(t, 1.3);
  p.haR.copy(p.head).add(V(-0.12, 0.07, 0.03 + 0.012 * Math.sin(t * 22)));
  p.poElR.set(-1, 0.1, 0.25);
  p.head.x -= 0.03;
  p.head.z += 0.01;
  p.haL.set(0.27, 0.95, 0.12);
  p.poElL.set(0.6, -0.3, -1);
  return p;
}

function pMovil(t) {
  const p = pDePie(t, 0.7);
  p.haR.set(-0.06, 1.2, 0.3);
  p.haL.set(0.05, 1.16, 0.27);
  p.poElL.set(0.5, -1, -0.4);
  p.poElR.set(-0.5, -1, -0.4);
  p.head.set(0, 1.62, 0.06);
  return p;
}

function pEncoger(t) {
  const p = pDePie(t, 0.4);
  p.shL.y += 0.05;
  p.shR.y += 0.05;
  p.haL.set(0.42, 1.02, 0.22);
  p.haR.set(-0.42, 1.02, 0.22);
  p.poElL.set(1, -0.7, -0.4);
  p.poElR.set(-1, -0.7, -0.4);
  p.head.x += 0.035;
  p.head.y -= 0.01;
  return p;
}

function pBiceps(t) {
  const p = pDePie(t, 2.0);
  p.shL.y += 0.025;
  p.shR.y += 0.025;
  p.chest.z += 0.025;
  p.haL.set(0.41, 1.66, 0.06);
  p.haR.set(-0.41, 1.66, 0.06);
  p.poElL.set(1, -0.9, 0.05);
  p.poElR.set(-1, -0.9, 0.05);
  p.anL.x = 0.17;
  p.anR.x = -0.17;
  return p;
}

// Tumbado en el banco (marco canónico del banco, cabeza hacia -Z). up: 0 abajo, 1 arriba
function pBanca(up) {
  const y = 0.82 + 0.3 * up;
  return pose({
    pelvis: V(0, 0.585, 0.36),
    chest: V(0, 0.625, -0.06),
    head: V(0, 0.635, -0.33),
    fwd: V(0, 1, 0),
    shL: V(0.19, 0.605, -0.06),
    shR: V(-0.19, 0.605, -0.06),
    haL: V(0.34, y, -0.05),
    haR: V(-0.34, y, -0.05),
    hiL: V(0.1, 0.555, 0.4),
    hiR: V(-0.1, 0.555, 0.4),
    anL: V(0.25, 0.085, 0.98),
    anR: V(-0.25, 0.085, 0.98),
    poElL: V(1, -0.9, 0.2),
    poElR: V(-1, -0.9, 0.2),
    poKnL: V(0, 1, 0.25),
    poKnR: V(0, 1, 0.25),
    fdL: V(0.3, 0, 1).normalize(),
    fdR: V(-0.3, 0, 1).normalize(),
  });
}
// ciclo de repetición: baja 0,85 s, sube 0,75 s
function subida(t, fase) {
  const T = 1.6;
  const u = (((t + fase) % T) + T) % T;
  if (u < 0.85) return 1 - inOut(u / 0.85);
  return inOut((u - 0.85) / 0.75);
}

// ---------------------------------------------------------------- recorridos
function curva(puntos) {
  const c = new THREE.CatmullRomCurve3(puntos.map(([x, z]) => V(x, 0, z)), false, "centripetal", 0.5);
  c.arcLengthDivisions = 400;
  return { c, L: c.getLength() };
}
function yawDe(tan) {
  return Math.atan2(tan.x, tan.z);
}
function angInterp(a, b, w) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * w;
}

// Coordenadas de las dos zonas
const XB = 0.92; // x de cada banco (izquierda -XB, derecha +XB)
const ZB = -2.2; // z de los bancos
const Z_ENTRADA = 0.9;

const entradaSin = curva([[-XB, 3.6], [-XB, Z_ENTRADA]]);
const entradaCon = curva([[XB, 3.6], [XB, Z_ENTRADA]]);
const vueltas = curva([
  [-XB, Z_ENTRADA], [-2.3, 0.2], [-3.1, -1.4], [-3.0, -3.6], [-2.0, -4.8], [-0.8, -4.3],
  [-0.6, -3.4], [-1.5, -3.25], [-2.6, -2.9], [-3.3, -1.2], [-2.4, 0.3],
]);
const directo = curva([[XB, Z_ENTRADA], [XB, -0.95]]);

// ---------------------------------------------------------------- tiempos clave
export const T = {
  entrada: [0.15, 2.6],
  dudaIni: 3.05, dudaFin: 4.5,
  vueltas: [4.5, 7.0],
  movil: [7.25, 9.35],
  directo: [9.35, 10.55],
  banca: 11.0,
  semana4: 13.6,
  semana8: 16.65,
  pesoCard: [15.05, 16.5],
  final: 19.5,
  fin: 24.6,
};

// ---------------------------------------------------------------- personajes y objetos
const sin = new Muneco("#e6e6e6");
const con = new Muneco(ORO);

// estaciones de banco (banco + barra) en su marco canónico
function estacion(x, yaw) {
  const g = new THREE.Group();
  g.position.set(x, 0, ZB);
  g.rotation.y = yaw;
  scene.add(g);
  banco(g);
  const b = barra();
  g.add(b.g);
  b.g.position.set(0, 1.12, -0.68);
  return { g, b };
}
const estSin = estacion(-XB, Math.PI);
const estCon = estacion(XB, Math.PI);

// móvil en la mano del dorado
const movil = new THREE.Group();
const cuerpoMovil = caja(0.078, 0.155, 0.012, mat("#0d0d0d", 0.4, 0.4), 0, 0, 0, movil);
cuerpoMovil.castShadow = false;
const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.14), new THREE.MeshBasicMaterial({ color: ORO }));
pantalla.position.z = 0.0065;
movil.add(pantalla);
scene.add(movil);

// rastro de pasos (puntos en el suelo)
function rastro(cur, color, n) {
  const geo = new THREE.CircleGeometry(0.06, 16);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
  const inst = new THREE.InstancedMesh(geo, m, n);
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const p = cur.c.getPointAt(u);
    d.position.set(p.x, 0.012, p.z);
    d.updateMatrix();
    inst.setMatrixAt(i, d.matrix);
  }
  inst.count = 0;
  inst.frustumCulled = false;
  scene.add(inst);
  return inst;
}
const rastroSin = rastro(vueltas, "#f2f2f2", 120);
const rastroCon = rastro(directo, ORO, 18);

// ---------------------------------------------------------------- estado por tiempo
function colocar(m, x, z, yaw, p) {
  m.g.position.set(x, 0, z);
  m.g.rotation.set(0, yaw, 0);
  m.g.updateMatrixWorld(true);
  m.aplicar(p);
}

function andarPor(m, cur, t, t0, t1, faseExtra = 0) {
  const w = inOut(prog(t, t0, t1));
  const dist = w * cur.L;
  const u = clamp(dist / cur.L, 0, 1);
  const p = cur.c.getPointAt(u);
  const tan = cur.c.getTangentAt(Math.min(u, 0.999));
  const psi = dist / (4 * ZANCADA) + faseExtra;
  // al arrancar y al parar se mezcla con la pose de pie
  const mov = Math.min(prog(t, t0, t0 + 0.25), 1 - prog(t, t1 - 0.25, t1));
  const pz = mezcla(pDePie(t), pAndar(psi, t), suave(mov));
  return { x: p.x, z: p.z, yaw: yawDe(tan), p: pz };
}

function estadoSin(t) {
  if (t >= T.final) {
    const w = suave(prog(t, T.final + 0.35, T.final + 0.75));
    return { modo: "pie", x: -0.88, z: -0.45, yaw: 0, p: mezcla(pDePie(t), pEncoger(t), w) };
  }
  if (t >= T.banca) return { modo: "banca", up: subida(tReal, 0.55) };
  if (t < T.entrada[1]) {
    const e = andarPor(sin, entradaSin, t, T.entrada[0], T.entrada[1]);
    return { modo: "pie", ...e };
  }
  if (t < T.vueltas[0]) {
    // mira a un lado y a otro y se rasca la cabeza
    const k = prog(t, T.dudaIni, T.dudaFin);
    const env = Math.sin(Math.PI * k);
    const yaw = Math.PI + 0.85 * Math.sin((t - T.dudaIni) * 4.6) * env;
    const w = suave(prog(t, T.dudaIni, T.dudaIni + 0.3)) * (1 - suave(prog(t, T.dudaFin - 0.3, T.dudaFin)));
    return { modo: "pie", x: -XB, z: Z_ENTRADA, yaw, p: mezcla(pDePie(t), pRascar(t), w) };
  }
  if (t < T.vueltas[1]) {
    const e = andarPor(sin, vueltas, t, T.vueltas[0], T.vueltas[1]);
    return { modo: "pie", ...e };
  }
  // sigue sin saber qué hacer: mira alrededor
  const end = vueltas.c.getPointAt(1);
  const yaw0 = yawDe(vueltas.c.getTangentAt(0.999));
  const yaw = yaw0 + 0.7 * Math.sin((t - T.vueltas[1]) * 1.6);
  return { modo: "pie", x: end.x, z: end.z, yaw, p: pRascar(t) };
}

function estadoCon(t) {
  if (t >= T.final) {
    const w = suave(prog(t, T.final + 0.5, T.final + 0.9));
    return { modo: "pie", x: 0.88, z: -0.45, yaw: 0, p: mezcla(pDePie(t, 0.9), pBiceps(t), w) };
  }
  if (t >= T.banca) return { modo: "banca", up: subida(tReal, 0) };
  if (t < T.entrada[1]) {
    const e = andarPor(con, entradaCon, t, T.entrada[0] + 0.12, T.entrada[1] + 0.05, 0.25);
    return { modo: "pie", ...e };
  }
  if (t < T.directo[0]) {
    const w = suave(prog(t, T.movil[0], T.movil[0] + 0.35)) * (1 - suave(prog(t, T.movil[1] - 0.3, T.movil[1])));
    return { modo: "pie", x: XB, z: Z_ENTRADA, yaw: Math.PI, p: mezcla(pDePie(t, 0.9), pMovil(t), w), movil: w };
  }
  const e = andarPor(con, directo, t, T.directo[0], T.directo[1]);
  return { modo: "pie", ...e };
}

function kilosCon(t) {
  if (t < T.semana4) return [60, 1];
  if (t < T.semana8) return [62.5, prog(t, T.semana4, T.semana4 + 0.35)];
  return [65, prog(t, T.semana8, T.semana8 + 0.35)];
}

function aplicarFigura(m, est, e, t) {
  if (e.modo === "banca") {
    m.g.position.copy(est.g.position);
    m.g.rotation.copy(est.g.rotation);
    m.g.updateMatrixWorld(true);
    m.aplicar(pBanca(e.up));
    // la barra sigue a las manos
    est.b.g.position.set(0, 0.82 + 0.3 * e.up + 0.005, -0.05);
  } else {
    colocar(m, e.x, e.z, e.yaw, e.p);
    est.b.g.position.set(0, 1.12, -0.68);
  }
}

// ---------------------------------------------------------------- cámara
// [t, posición, objetivo, fov]
const CAM = [
  [0.0, [0, 7.0, 9.0], [0, 0.3, -1.8], 50],
  [3.0, [0, 6.4, 8.2], [0, 0.3, -1.8], 50],
  [3.75, [-1.7, 7.4, 5.4], [-1.75, 0, -2.3], 52],
  [7.0, [-1.6, 7.0, 5.2], [-1.7, 0, -2.2], 52],
  [7.7, [1.6, 5.4, 5.4], [1.25, 0.5, -0.9], 50],
  [10.95, [1.45, 5.0, 4.6], [1.2, 0.45, -1.4], 50],
  // corte: los dos en el banco, vistos de frente
  [11.0, [0, 3.4, 3.6], [0, 0.185, -2.04], 56, "corte"],
  [19.45, [0, 3.33, 3.42], [0, 0.2, -2.05], 56],
  // corte: de pie, resultado
  [19.5, [0, 2.0, 8.05], [0, 1.4, -0.45], 50, "corte"],
  [24.8, [0, 1.95, 7.5], [0, 1.38, -0.45], 50],
];
function camara(t) {
  let i = 0;
  while (i < CAM.length - 1 && t >= CAM[i + 1][0]) i++;
  const a = CAM[i];
  const b = CAM[Math.min(i + 1, CAM.length - 1)];
  let w = b === a ? 0 : prog(t, a[0], b[0]);
  if (b[4] === "corte") w = 0;
  // los tramos largos son movimientos lentos y lineales; los cortos, con easing
  const dur = b[0] - a[0];
  w = dur > 2.5 ? w : inOut(w);
  camera.position.set(lerp(a[1][0], b[1][0], w), lerp(a[1][1], b[1][1], w), lerp(a[1][2], b[1][2], w));
  camera.fov = lerp(a[3], b[3], w);
  camera.updateProjectionMatrix();
  camera.lookAt(lerp(a[2][0], b[2][0], w), lerp(a[2][1], b[2][1], w), lerp(a[2][2], b[2][2], w));
  camera.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- etiquetas HTML
const $ = (id) => document.getElementById(id);
const E = {
  tagSin: $("tag-sin"), tagCon: $("tag-con"),
  duda: $("duda"),
  relojSin: $("reloj-sin"), relojSinN: $("reloj-sin-n"),
  relojCon: $("reloj-con"),
  pesoSin: $("peso-sin"), pesoCon: $("peso-con"), pesoConN: $("peso-con-n"), mas: $("peso-mas"),
  cardRutina: $("card-rutina"), cardPeso: $("card-peso"),
};
const _p = V();
function aPantalla(v) {
  _p.copy(v).project(camera);
  return [(_p.x + 1) * 0.5 * W, (1 - _p.y) * 0.5 * H];
}
function poner(el, v, op, escala = 1) {
  if (!el) return;
  if (op <= 0.001) {
    el.style.opacity = "0";
    return;
  }
  let [x, y] = aPantalla(v);
  // dentro de la zona segura de las apps (x 120-888)
  const mitad = (el.offsetWidth * escala) / 2;
  x = clamp(x, 120 + mitad, 840 - mitad);
  el.style.left = x.toFixed(1) + "px";
  el.style.top = y.toFixed(1) + "px";
  el.style.opacity = op.toFixed(3);
  el.style.setProperty("--s", escala.toFixed(3));
}
// aparece con rebote y desaparece rápido
function vis(t, a, b, entrada = 0.28, salida = 0.18) {
  if (t < a || t > b) return [0, 0.6];
  const i = prog(t, a, a + entrada);
  const o = 1 - prog(t, b - salida, b);
  return [Math.min(i * 1.4, 1) * o, lerp(0.6, 1, backOut(i))];
}
const fmtKg = (k) => (Number.isInteger(k) ? String(k) : String(k).replace(".", ",")) + " kg";

function etiquetas(t) {
  const cabezaSin = sin.local(sin.cabezaPos).add(V(0, 0.36, 0));
  const cabezaCon = con.local(con.cabezaPos).add(V(0, 0.36, 0));

  // nombres sobre la cabeza
  let [o, s] = vis(t, 1.6, 3.15);
  const [o2, s2] = [0, 1];
  poner(E.tagSin, cabezaSin, Math.max(o, o2), o2 > 0 ? s2 : s);
  [o, s] = vis(t, 1.7, 3.15);
  poner(E.tagCon, cabezaCon, Math.max(o, o2), o2 > 0 ? s2 : s);

  // la duda
  [o, s] = vis(t, T.dudaIni + 0.1, T.vueltas[0] + 0.15);
  poner(E.duda, sin.local(sin.cabezaPos).add(V(0, 0.42, 0)), o, s * (1 + 0.06 * Math.sin(t * 9)));

  // reloj de minutos perdidos
  [o, s] = vis(t, T.vueltas[0] - 0.05, 7.35);
  poner(E.relojSin, cabezaSin, o, s);
  const min = Math.round(12 * suave(prog(t, T.vueltas[0], 6.05)));
  E.relojSinN.textContent = min + " min";
  [o, s] = vis(t, T.directo[1] - 0.15, 10.95);
  poner(E.relojCon, cabezaCon, o, s);

  // kilos sobre cada barra
  // ancladas a una altura fija sobre cada banco (no suben y bajan con la barra)
  const barSin = estSin.g.localToWorld(V(0, 1.32, -0.05));
  const barCon = estCon.g.localToWorld(V(0, 1.32, -0.05));
  [o, s] = vis(t, T.banca + 0.35, T.final - 0.05, 0.3, 0.1);
  poner(E.pesoSin, barSin, o, s);
  poner(E.pesoCon, barCon, o, s);
  const [kg] = kilosCon(t);
  E.pesoConN.textContent = fmtKg(kg);
  const salto = Math.max(vis(t, T.semana4, T.semana4 + 1.1, 0.2, 0.3)[0], vis(t, T.semana8, T.semana8 + 1.1, 0.2, 0.3)[0]);
  E.mas.style.opacity = salto.toFixed(3);
  E.mas.style.transform = `translate(-50%, calc(-100% - ${(6 + 22 * salto).toFixed(1)}px))`;
  const pulso = Math.max(vis(t, T.semana4, T.semana4 + 0.5)[1], vis(t, T.semana8, T.semana8 + 0.5)[1]);
  if ((t > T.semana4 && t < T.semana4 + 0.5) || (t > T.semana8 && t < T.semana8 + 0.5)) {
    E.pesoCon.style.setProperty("--s", (s * (1 + 0.25 * (1 - pulso) + 0.0)).toFixed(3));
  }

  // tarjeta real de la app: rutina del día, sale del móvil
  const kR = prog(t, T.movil[0] + 0.35, T.movil[0] + 0.85);
  const kRo = prog(t, T.movil[1] - 0.35, T.movil[1] + 0.05);
  if (kR > 0 && kRo < 1) {
    const [mx, my] = aPantalla(movil.position);
    const a = expoOut(kR) * (1 - inOut(kRo));
    const fx = 540, fy = 720;
    E.cardRutina.style.left = lerp(mx, fx, a).toFixed(1) + "px";
    E.cardRutina.style.top = lerp(my, fy, a).toFixed(1) + "px";
    E.cardRutina.style.setProperty("--s", lerp(0.04, 1, a).toFixed(3));
    E.cardRutina.style.opacity = Math.min(1, a * 3).toFixed(3);
  } else E.cardRutina.style.opacity = "0";

  // tarjeta real de la app: «sube peso»
  const kP = prog(t, T.pesoCard[0], T.pesoCard[0] + 0.45);
  const kPo = prog(t, T.pesoCard[1] - 0.25, T.pesoCard[1]);
  if (kP > 0 && kPo < 1) {
    const a = expoOut(kP);
    E.cardPeso.style.opacity = (Math.min(1, a * 2) * (1 - kPo)).toFixed(3);
    E.cardPeso.style.setProperty("--s", lerp(0.85, 1, a).toFixed(3));
    E.cardPeso.style.setProperty("--y", (lerp(40, 0, a) - 30 * kPo).toFixed(1) + "px");
  } else E.cardPeso.style.opacity = "0";
}

// ---------------------------------------------------------------- dibujar un instante
// La escena se diseñó con otros tiempos; la voz marca los nuevos.
// Cada par es [segundo del vídeo, segundo de la animación].
const RITMO = [
  [0, 0], [4.1, 3.0], [6.4, 4.5], [8.0, 6.05], [9.45, 7.0], [9.95, 7.25], [10.3, 7.6],
  [11.6, 9.35], [12.8, 10.45], [14.6, 11.0], [16.5, 13.6], [19.0, 15.05], [20.5, 16.65],
  [22.75, 19.5], [26.4, 24.4], [40, 38],
];
function aEscena(t) {
  for (let i = 0; i < RITMO.length - 1; i++) {
    const [a0, b0] = RITMO[i], [a1, b1] = RITMO[i + 1];
    if (t <= a1) return b0 + (b1 - b0) * clamp((t - a0) / (a1 - a0), 0, 1);
  }
  return t;
}
// las repeticiones del press van a tiempo real, a ritmo constante
let tReal = 0;

function dibujar(tv) {
  tReal = tv;
  const t = aEscena(tv);
  camara(t);

  const eS = estadoSin(t);
  const eC = estadoCon(t);
  aplicarFigura(sin, estSin, eS, t);
  aplicarFigura(con, estCon, eC, t);

  // discos de la barra dorada
  const [kg, ap] = kilosCon(t);
  estCon.b.kilos(kg, ap);
  estSin.b.kilos(60);

  // móvil
  const wm = eC.movil || 0;
  movil.visible = wm > 0.02;
  if (movil.visible) {
    const mano = con.local(con.mano.R);
    movil.position.copy(mano).add(V(0.0, 0.05, 0));
    movil.lookAt(con.local(con.cabezaPos));
    movil.scale.setScalar(clamp(wm * 1.4, 0, 1));
    pantalla.material.color.set(ORO);
  }
  calido.intensity = t < T.banca ? 6 * clamp(wm * 1.5, 0, 1) : 3;

  // rastros
  rastroSin.count = t < T.banca ? Math.floor(120 * clamp(prog(t, T.vueltas[0], T.vueltas[1]), 0, 1)) : 0;
  rastroSin.material.opacity = 0.75 * (1 - prog(t, 10.4, 10.95));
  rastroCon.count = t < T.banca ? Math.floor(18 * prog(t, T.directo[0], T.directo[1])) : 0;

  // los bancos y las barras se ven siempre; en el final, los muñecos de pie delante
  scene.updateMatrixWorld(true);
  etiquetas(t);
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- arranque y protocolo de HyperFrames
const pixel = new Uint8Array(4);
function esperarGpu() {
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
}

let mostrado = null;
async function preparar() {
  await Promise.all([document.fonts.load("900 92px Inter"), document.fonts.load("64px Anton")]);
  const logo = await cargarImagen("assets/logo-uf.png");
  construirGimnasio(logo);
  dibujar(0);
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  esperarGpu();
}

const listo = preparar();
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady[READY_KEY] = listo;

let cola = listo;
window.addEventListener("hf-seek", (e) => {
  const t = e.detail.time;
  cola = cola
    .catch(() => {})
    .then(() => listo)
    .then(() => {
      if (t === mostrado) return;
      dibujar(t);
      esperarGpu();
      mostrado = t;
    });
  e.detail.waitUntil(cola);
});
