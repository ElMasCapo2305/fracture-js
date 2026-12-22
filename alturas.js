// ===== Alturas reales (alturas.js) =====
// Se carga DESPUÉS de cielos.js.

const MC = 32;
const ZFAR = 40;
const PASO_MAX = 0.4;
const EYE = 0.5;
const ESCALON_TEX = "piedra";

let pisoMapa = [];
let pFlat = new Uint8Array(0);
let pCols = 0;
let pFilas = 0;
let alturaPincel = 4;
let segTipo = new Uint8Array(0);
let segF = new Float32Array(0);

let colN = new Uint8Array(0);
let colZ = new Float32Array(0);
let colId = new Int16Array(0);
let colU = new Float32Array(0);
let opZ = new Float32Array(0);
let invP = new Float32Array(0);

const lutNivel = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  const zi = i / 8;
  const brilloi = Math.max(0.25, 1 - zi / 10);
  lutNivel[i] = Math.min(NIVELES - 1, ((1 - brilloi) * (NIVELES - 1) / 0.85 + 0.5) | 0);
}

const planoS = new Array(36).fill(null);
const planoT = new Array(36).fill(null);

let fw = 0;
let fh = 0;
let fd = null;
let fdp = 1;
let fhor = 0;
let fpx = 0;
let fpy = 0;
let fcols = 0;
let ffilas = 0;
let feye = 0;
let fH = 1;
let ftex = true;
let fZ1 = 1;
let fZ2 = 1;
let fZ3 = 1;
let cAx = 0;
let cAy = 0;
let fSkyBase = 0;
let fCieloPix = null;

// ----- Alturas del suelo como datos -----

function pisoEn(x, y) {
  const f = Math.floor(y);
  const col = Math.floor(x);
  if (f < 0 || col < 0 || f >= pFilas || col >= pCols) return 0;
  return pFlat[f * pCols + col] / 8;
}

function hayPisos() {
  for (const fila of pisoMapa) {
    for (const v of fila) {
      if (v > 0) return true;
    }
  }
  return false;
}

function prepararPisos() {
  const filas = mapa.length;
  const cols = mapa[0].length;
  if (pisoMapa.length !== filas || pisoMapa[0].length !== cols) {
    pisoMapa = leerCapa(null, [], filas, cols);
  }
  pCols = cols;
  pFilas = filas;
  if (pFlat.length !== filas * cols) pFlat = new Uint8Array(filas * cols);
  for (let f = 0; f < filas; f++) {
    for (let col = 0; col < cols; col++) pFlat[f * cols + col] = pisoMapa[f][col];
  }
}

// ----- Propiedades extra por planta (así no hay que reescribir lo anterior cada vez) -----

const propsPlanta = [];

function registrarPropPlanta(clave, leer, aplicar) {
  propsPlanta.push({ clave: clave, leer: leer, aplicar: aplicar });
}

function leerPropsVivas() {
  const vivo = {};
  for (const pr of propsPlanta) {
    const v = pr.leer();
    if (v !== undefined) vivo[pr.clave] = v;
  }
  return vivo;
}

registrarPropPlanta(
  "piso",
  () => hayPisos() ? pisoMapa.map(fila => fila.map(v => v.toString(36)).join("")) : undefined,
  (valor, p) => {
    pisoMapa = leerCapa(valor, new Array(35), p.mapa.length, p.mapa[0].length);
  }
);

plantaDesde = (function (base) {
  return function (p, numero) {
    const r = base(p, numero);
    r.ext = p.ext && typeof p.ext === "object" ? p.ext : {};
    return r;
  };
})(plantaDesde);

nivelAPlantas = (function (base) {
  return function (n) {
    const lista = base(n);
    lista[0].ext = n.ext && typeof n.ext === "object" ? n.ext : {};
    return lista;
  };
})(nivelAPlantas);

guardarPlantaActiva = (function (base) {
  return function () {
    base();
    const p = plantas[plantaActual];
    if (p) p.ext = leerPropsVivas();
  };
})(guardarPlantaActiva);

cargarPlantaCon = (function (base) {
  return function (i, bloquesN) {
    const p = plantas[i];
    const ext = p.ext || {};
    for (const pr of propsPlanta) pr.aplicar(ext[pr.clave], p);
    base(i, bloquesN);
  };
})(cargarPlantaCon);

nivelAObjeto = (function (base) {
  return function () {
    const r = base();
    const vivo = leerPropsVivas();
    const deLista = p => (p && p.ext) || {};
    r.ext = plantaActual === 0 ? vivo : deLista(plantas[0]);
    if (Object.keys(r.ext).length === 0) delete r.ext;
    if (r.masPlantas) {
      r.masPlantas.forEach((p, k) => {
        const e = k + 1 === plantaActual ? vivo : deLista(plantas[k + 1]);
        if (Object.keys(e).length) p.ext = e;
        else delete p.ext;
      });
    }
    return r;
  };
})(nivelAObjeto);

validarNivel = (function (base) {
  return function (n) {
    const error = base(n);
    if (error) return error;
    const todas = [n].concat(Array.isArray(n.masPlantas) ? n.masPlantas : []);
    for (const p of todas) {
      if (!p || typeof p !== "object" || p.ext === undefined) continue;
      if (!p.ext || typeof p.ext !== "object") return "propiedades de planta incorrectas";
      const pisos = p.ext.piso;
      if (pisos !== undefined) {
        if (!Array.isArray(pisos) || !Array.isArray(p.mapa) || pisos.length !== p.mapa.length) {
          return "alturas incorrectas";
        }
        for (const fila of pisos) {
          if (typeof fila !== "string" || fila.length !== p.mapa[0].length || !/^[0-9a-z]+$/.test(fila)) {
            return "alturas incorrectas";
          }
        }
      }
    }
    return null;
  };
})(validarNivel);

crearEntrada = (function (base) {
  return function (nombre, obj) {
    if (importando && typeof importando === "object" && importando.ext !== undefined) {
      obj.ext = importando.ext;
    }
    return base(nombre, obj);
  };
})(crearEntrada);

reconstruir = (function (base) {
  return function () {
    prepararPisos();
    base();
  };
})(reconstruir);

nuevoVacio = (function (base) {
  return function () {
    base();
    pisoMapa = leerCapa(null, [], mapa.length, mapa[0].length);
    reconstruir();
    guardarNivel();
  };
})(nuevoVacio);

// ----- Segmentos: paredes sólidas y escalones -----

construirSegmentos = function () {
  const lista = [];
  const filas = mapa.length;
  const cols = mapa[0].length;
  const celda = (f, c2) => (f >= 0 && f < filas && c2 >= 0 && c2 < cols) ? mapa[f][c2] : -1;
  const piso = (f, c2) => (f >= 0 && f < filas && c2 >= 0 && c2 < cols) ? pFlat[f * cols + c2] : 0;
  const esc = indiceTextura(ESCALON_TEX);

  const nuevo = (clave, x1, y1, x2, y2) => {
    if (clave >= 10000) {
      const k = clave - 10000;
      lista.push([x1, y1, x2, y2, esc, 1, (k / 64) | 0, k % 64]);
    } else {
      const v = (clave / 64) | 0;
      const f0 = clave % 64;
      lista.push([x1, y1, x2, y2, texturaDeCelda(v), 0, f0, f0]);
    }
  };

  for (let y = 0; y <= filas; y++) {
    let iniA = -1;
    let claveA = 0;
    let iniB = -1;
    let claveB = 0;
    for (let col = 0; col <= cols; col++) {
      const abajo = celda(y, col);
      const arriba = celda(y - 1, col);
      const pa = piso(y - 1, col);
      const pb = piso(y, col);
      let kUp = 0;
      if (abajo > 0 && arriba === 0) kUp = abajo * 64 + pa;
      else if (abajo === 0 && arriba === 0 && pb > pa) kUp = 10000 + pa * 64 + pb;
      let kDown = 0;
      if (arriba > 0 && abajo === 0) kDown = arriba * 64 + pb;
      else if (abajo === 0 && arriba === 0 && pa > pb) kDown = 10000 + pb * 64 + pa;

      if (iniA >= 0 && kUp !== claveA) {
        nuevo(claveA, col, y, iniA, y);
        iniA = -1;
      }
      if (iniA < 0 && kUp > 0) {
        iniA = col;
        claveA = kUp;
      }
      if (iniB >= 0 && kDown !== claveB) {
        nuevo(claveB, iniB, y, col, y);
        iniB = -1;
      }
      if (iniB < 0 && kDown > 0) {
        iniB = col;
        claveB = kDown;
      }
    }
  }

  for (let x = 0; x <= cols; x++) {
    let iniA = -1;
    let claveA = 0;
    let iniB = -1;
    let claveB = 0;
    for (let f = 0; f <= filas; f++) {
      const der = celda(f, x);
      const izq = celda(f, x - 1);
      const pDe = piso(f, x);
      const pIz = piso(f, x - 1);
      let kIzq = 0;
      if (der > 0 && izq === 0) kIzq = der * 64 + pIz;
      else if (der === 0 && izq === 0 && pDe > pIz) kIzq = 10000 + pIz * 64 + pDe;
      let kDer = 0;
      if (izq > 0 && der === 0) kDer = izq * 64 + pDe;
      else if (der === 0 && izq === 0 && pIz > pDe) kDer = 10000 + pDe * 64 + pIz;

      if (iniA >= 0 && kIzq !== claveA) {
        nuevo(claveA, x, iniA, x, f);
        iniA = -1;
      }
      if (iniA < 0 && kIzq > 0) {
        iniA = f;
        claveA = kIzq;
      }
      if (iniB >= 0 && kDer !== claveB) {
        nuevo(claveB, x, f, x, iniB);
        iniB = -1;
      }
      if (iniB < 0 && kDer > 0) {
        iniB = f;
        claveB = kDer;
      }
    }
  }

  for (const p of paredesLibres) {
    const antes = lista.length;
    agregarPared(lista, p[0], p[1], p[2], p[3], p[4]);
    const t = indiceTextura(p[5]);
    const f0 = Math.round(pisoEn((p[0] + p[2]) / 2, (p[1] + p[3]) / 2) * 8);
    for (let i = antes; i < lista.length; i++) lista[i].push(t, 0, f0, f0);
  }

  nSegs = lista.length;
  segs = new Float32Array(nSegs * 6);
  segTex = new Uint16Array(nSegs);
  segTipo = new Uint8Array(nSegs);
  segF = new Float32Array(nSegs * 2);
  for (let i = 0; i < nSegs; i++) {
    const s = lista[i];
    const largo = Math.hypot(s[2] - s[0], s[3] - s[1]);
    segs[i * 6] = s[0];
    segs[i * 6 + 1] = s[1];
    segs[i * 6 + 2] = s[2];
    segs[i * 6 + 3] = s[3];
    segs[i * 6 + 4] = largo;
    segs[i * 6 + 5] = 0.7 + 0.3 * Math.abs(s[3] - s[1]) / largo;
    segTex[i] = s[4];
    segTipo[i] = s[5];
    segF[i * 2] = s[6] / 8;
    segF[i * 2 + 1] = s[7] / 8;
  }
};

// ----- El jugador sube y baja escalones -----

empujar = function () {
  const pie = pisoEn(jugador.x, jugador.y);
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    let empujado = false;
    for (let i = 0; i < nSegs; i++) {
      const k = i * 6;
      const x1 = segs[k];
      const y1 = segs[k + 1];
      const sx = segs[k + 2] - x1;
      const sy = segs[k + 3] - y1;
      if (segTipo[i] === 1) {
        const cruz = sx * (jugador.y - y1) - sy * (jugador.x - x1);
        if (cruz <= 0) continue;
        if (segF[i * 2 + 1] - pie <= PASO_MAX) continue;
      }
      let t = ((jugador.x - x1) * sx + (jugador.y - y1) * sy) / (sx * sx + sy * sy);
      t = Math.max(0, Math.min(1, t));
      const ex = jugador.x - (x1 + sx * t);
      const ey = jugador.y - (y1 + sy * t);
      const d2 = ex * ex + ey * ey;
      if (d2 < MARGEN * MARGEN && d2 > 1e-12) {
        const d = Math.sqrt(d2);
        const f = (MARGEN - d) / d;
        jugador.x += ex * f;
        jugador.y += ey * f;
        empujado = true;
      }
    }
    if (!empujado) break;
  }
};

actualizar = (function (base) {
  return function (dt) {
    base(dt);
    const objetivo = pisoEn(jugador.x, jugador.y);
    jugador.z += (objetivo - jugador.z) * Math.min(1, dt * 14);
  };
})(actualizar);

colocarJugador = (function (base) {
  return function () {
    base();
    jugador.z = pisoEn(jugador.x, jugador.y);
  };
})(colocarJugador);

// ----- Dibujo 3D con alturas (sustituye al de index.html) -----

function planoDe(t) {
  if (!t.plano) t.plano = [].concat(t.mips[0], t.mips[1], t.mips[2], t.mips[3]);
  return t.plano;
}

function asegurarBuffers(w, h) {
  if (colN.length !== w) {
    colN = new Uint8Array(w);
    colZ = new Float32Array(w * MC);
    colId = new Int16Array(w * MC);
    colU = new Float32Array(w * MC);
    opZ = new Float32Array(w);
  }
  if (invP.length !== h) {
    invP = new Float32Array(h);
    for (let y = 0; y < h; y++) invP[y] = 1 / Math.abs(y + 0.5 - h / 2);
  }
}

function rellenarCol(x, y0, y1, color) {
  let pos = y0 * fw + x;
  for (let y = y0; y < y1; y++) {
    fd[pos] = color;
    pos += fw;
  }
}

function pintarPlano(x, y0, y1, hRel, esTecho) {
  const d = fd;
  const w = fw;
  const celdas = esTecho ? tFlat : sFlat;
  const plano = esTecho ? planoT : planoS;
  const liso = esTecho ? COLOR_TECHO : COLOR_SUELO;
  const usar = ftex && (esTecho ? hayTecho : haySuelo);
  let pos = y0 * w + x;
  for (let y = y0; y < y1; y++) {
    const q = hRel * invP[y];
    const z = q * fdp;
    let color = liso;
    if (usar && z <= 30) {
      const wx = fpx + cAx * q;
      const wy = fpy + cAy * q;
      if (wx >= 0 && wy >= 0) {
        const cx = wx | 0;
        const cy = wy | 0;
        if (cx < fcols && cy < ffilas) {
          const v = celdas[cy * fcols + cx];
          if (v > 0) {
            const arr = plano[v];
            if (arr) {
              let ii = (z * 8) | 0;
              if (ii > 255) ii = 255;
              const m = z > fZ3 ? 3 : z > fZ2 ? 2 : z > fZ1 ? 1 : 0;
              const ts = TEX >> m;
              const mask = ts - 1;
              color = arr[m * NIVELES + lutNivel[ii]][(((wy * ts) & mask) << (6 - m)) + ((wx * ts) & mask)];
            }
          }
        }
      }
    }
    d[pos] = color;
    pos += w;
  }
}

function pintarPared(x, y0, y1, z, id, u) {
  const d = fd;
  const w = fw;
  const t = biblioteca[segTex[id]];
  const brillo = Math.max(0.25, 1 - z / 10) * segs[id * 6 + 5];
  const nivel = Math.min(NIVELES - 1, ((1 - brillo) * (NIVELES - 1) / 0.85 + 0.5) | 0);
  const r = TEX * z / fdp;
  let m = 0;
  if (mipmaps) {
    if (r > 6) m = 3;
    else if (r > 3) m = 2;
    else if (r > 1.5) m = 1;
  }
  const ts = TEX >> m;
  const mask = ts - 1;
  const desp = 6 - m;
  const tex = t.mips[m][nivel];
  const texX = Math.min(ts - 1, ((u - Math.floor(u)) * ts) | 0);
  const paso = ts * z / fdp;
  const alturaMundo = feye - (y0 + 0.5 - fhor) * z / fdp;
  let texPos = (fH - alturaMundo) * ts;
  let pos = y0 * w + x;
  for (let y = y0; y < y1; y++) {
    d[pos] = tex[(((texPos | 0) & mask) << desp) + texX];
    texPos += paso;
    pos += w;
  }
}

function pintarCielo(x, y0, y1) {
  const d = fd;
  const w = fw;
  const u = ((fSkyBase + skyCol[x]) | 0) & (SKY_W - 1);
  let pos = y0 * w + x;
  for (let y = y0; y < y1; y++) {
    let v = (y * SKY_H / fhor) | 0;
    if (v >= SKY_H) v = SKY_H - 1;
    d[pos] = fCieloPix[v * SKY_W + u];
    pos += w;
  }
}

dibujar3D = function () {
  const w = resX;
  const h = resY;
  asegurarBuffers(w, h);
  colN.fill(0);
  opZ.fill(1e9);

  const dp = distProy;
  const hor = h / 2;
  const dirX = Math.cos(jugador.angulo);
  const dirY = Math.sin(jugador.angulo);
  const derX = -dirY;
  const derY = dirX;
  const px = jugador.x;
  const py = jugador.y;
  const eye = (jugador.z || 0) + EYE;
  const H = alturaPared;
  const pisoCam = pisoEn(px, py);
  const cielo = modoTecho === "cielo" ? buscarCielo(cieloActual) : null;

  fw = w;
  fh = h;
  fd = datos;
  fdp = dp;
  fhor = hor;
  fpx = px;
  fpy = py;
  fcols = sCols;
  ffilas = sFilas;
  feye = eye;
  fH = H;
  ftex = texturaSuelos;
  fZ1 = mipmaps ? Math.sqrt(0.0117 * dp) : 1e9;
  fZ2 = mipmaps ? Math.sqrt(0.0234 * dp) : 1e9;
  fZ3 = mipmaps ? Math.sqrt(0.0469 * dp) : 1e9;
  if (cielo) {
    if (skyCol.length !== w || skyDist !== dp) {
      skyCol = new Float32Array(w);
      for (let x = 0; x < w; x++) {
        skyCol[x] = Math.atan((x + 0.5 - w / 2) / dp) * (SKY_W / (2 * Math.PI));
      }
      skyDist = dp;
    }
    fSkyBase = jugador.angulo * (SKY_W / (2 * Math.PI));
    fCieloPix = cielo.pix;
  }
  for (let v = 1; v <= paletaSuelo.length; v++) {
    planoS[v] = sIdx[v] >= 0 ? planoDe(biblioteca[sIdx[v]]) : null;
  }
  for (let v = 1; v <= paletaTecho.length; v++) {
    planoT[v] = tIdx[v] >= 0 ? planoDe(biblioteca[tIdx[v]]) : null;
  }

  // Pasada 1: cada segmento se anota en las columnas que cubre, ordenado por distancia
  const mitadW = w / 2;
  for (let i = 0; i < nSegs; i++) {
    const k = i * 6;
    const ax = segs[k] - px;
    const ay = segs[k + 1] - py;
    const bx = segs[k + 2] - px;
    const bq = segs[k + 3] - py;
    let za = ax * dirX + ay * dirY;
    let la = ax * derX + ay * derY;
    let zb = bx * dirX + bq * dirY;
    let lb = bx * derX + bq * derY;
    let sa = 0;
    let sb = segs[k + 4];

    if (za < NEAR && zb < NEAR) continue;
    if (za < NEAR) {
      const t = (NEAR - za) / (zb - za);
      la += (lb - la) * t;
      sa += (sb - sa) * t;
      za = NEAR;
    } else if (zb < NEAR) {
      const t = (NEAR - zb) / (za - zb);
      lb += (la - lb) * t;
      sb += (sa - sb) * t;
      zb = NEAR;
    }

    const xa = mitadW + la / za * dp;
    const xb = mitadW + lb / zb * dp;
    if (xa >= xb) continue;
    const x0 = Math.max(0, Math.ceil(xa - 0.5));
    const x1 = Math.min(w - 1, Math.floor(xb - 0.5));
    if (x0 > x1) continue;

    const ia = 1 / za;
    const ib = 1 / zb;
    const sua = sa * ia;
    const sub = sb * ib;
    const invAncho = 1 / (xb - xa);
    const opaco = segTipo[i] === 0;
    for (let x = x0; x <= x1; x++) {
      const t = (x + 0.5 - xa) * invAncho;
      const z = 1 / (ia + (ib - ia) * t);
      if (z >= opZ[x]) continue;
      const n = colN[x];
      const b0 = x * MC;
      let j = n;
      if (n === MC) {
        if (z >= colZ[b0 + n - 1]) continue;
        j = n - 1;
      } else {
        colN[x] = n + 1;
      }
      while (j > 0 && colZ[b0 + j - 1] > z) {
        colZ[b0 + j] = colZ[b0 + j - 1];
        colId[b0 + j] = colId[b0 + j - 1];
        colU[b0 + j] = colU[b0 + j - 1];
        j--;
      }
      colZ[b0 + j] = z;
      colId[b0 + j] = i;
      colU[b0 + j] = (sua + (sub - sua) * t) * z;
      if (opaco) opZ[x] = z;
    }
  }

  // Pasada 2: cada columna se dibuja de cerca a lejos, con una ventana que se va cerrando
  for (let x = 0; x < w; x++) {
    const xc = x + 0.5 - w / 2;
    cAx = dirX * dp + derX * xc;
    cAy = dirY * dp + derY * xc;
    let top = 0;
    let bot = h;
    let curF = pisoCam;
    let cerrada = false;
    const n = colN[x];
    const b0 = x * MC;

    for (let k = 0; k < n; k++) {
      const z = colZ[b0 + k];
      const id = colId[b0 + k];
      const kz = dp / z;
      const yPiso = hor + (eye - curF) * kz;
      const yc = Math.ceil(hor + (eye - H) * kz - 0.5);

      let ya = Math.ceil(yPiso - 0.5);
      if (ya < top) ya = top;
      if (ya < bot) {
        pintarPlano(x, ya, bot, eye - curF, false);
        bot = ya;
      }
      if (!cielo) {
        const yb = yc < bot ? yc : bot;
        if (top < yb) {
          pintarPlano(x, top, yb, Math.max(0.01, H - eye), true);
          top = yb;
        }
      }

      if (segTipo[id] === 0) {
        let wTop = top;
        if (cielo && yc > top) {
          wTop = yc < bot ? yc : bot;
          pintarCielo(x, top, wTop);
        }
        if (wTop < bot) pintarPared(x, wTop, bot, z, id, colU[b0 + k]);
        cerrada = true;
        break;
      }

      const bF = segF[id * 2 + 1];
      if (bF > curF) {
        let yr = Math.ceil(hor + (eye - bF) * kz - 0.5);
        if (yr < top) yr = top;
        if (yr < bot) {
          pintarPared(x, yr, bot, z, id, colU[b0 + k]);
          bot = yr;
        }
      }
      curF = bF;
      if (top >= bot) {
        cerrada = true;
        break;
      }
    }

    if (!cerrada && top < bot) {
      const kz = dp / ZFAR;
      let ya = Math.ceil(hor + (eye - curF) * kz - 0.5);
      if (ya < top) ya = top;
      if (ya < bot) {
        pintarPlano(x, ya, bot, eye - curF, false);
        bot = ya;
      }
      if (!cielo) {
        const yb = Math.min(Math.ceil(hor + (eye - H) * kz - 0.5), bot);
        if (top < yb) {
          pintarPlano(x, top, yb, Math.max(0.01, H - eye), true);
          top = yb;
        }
      }
      if (top < bot) {
        if (cielo) pintarCielo(x, top, bot);
        else rellenarCol(x, top, bot, COLOR_TECHO);
      }
    }
  }

  bctx.putImageData(imagen, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, 0, 0, w, h, 0, 0, c.width, c.height);
};

// ----- Editor: capa Altura dentro de la herramienta Suelo -----

capaMapa = (function (base) {
  return function () {
    return capaActiva === "altura" ? pisoMapa : base();
  };
})(capaMapa);

valorPincel = (function (base) {
  return function () {
    return capaActiva === "altura" ? alturaPincel : base();
  };
})(valorPincel);

sueloRects = function () {
  const y = edAreaAlto() - 46;
  return {
    capaS: { x: 8, y: y, w: 56, h: 40 },
    capaT: { x: 68, y: y, w: 56, h: 40 },
    capaA: { x: 128, y: y, w: 56, h: 40 },
    pincel: { x: 190, y: y, w: 62, h: 40 },
    relleno: { x: 256, y: y, w: 70, h: 40 },
    rampa: { x: 330, y: y, w: 62, h: 40 },
    tex: { x: 400, y: y, w: 150, h: 40 },
    menos: { x: 400, y: y, w: 44, h: 40 },
    valor: { x: 448, y: y, w: 96, h: 40 },
    mas: { x: 548, y: y, w: 44, h: 40 }
  };
};

dibujarOpcionesSuelo = function () {
  const r = sueloRects();
  const boton = (rect, texto, activo) => {
    ctx.fillStyle = activo ? "#b00" : "rgba(0,0,0,0.65)";
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    edTexto(texto, rect.x + rect.w / 2, rect.y + rect.h / 2, 16, "center", "white");
  };
  boton(r.capaS, "Suelo", capaActiva === "suelo");
  boton(r.capaT, "Techo", capaActiva === "techo");
  boton(r.capaA, "Altura", capaActiva === "altura");
  boton(r.pincel, "Pincel", modoSuelo === "pincel");
  boton(r.relleno, "Relleno", modoSuelo === "relleno");
  if (capaActiva === "altura") {
    boton(r.rampa, "Rampa", modoSuelo === "rampa");
    boton(r.menos, "−", false);
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(r.valor.x, r.valor.y, r.valor.w, r.valor.h);
    edTexto(alturaPincel + " · " + (alturaPincel / 8).toFixed(2), r.valor.x + r.valor.w / 2,
            r.valor.y + r.valor.h / 2, 16, "center", "white");
    boton(r.mas, "+", false);
    return;
  }
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(r.tex.x, r.tex.y, r.tex.w, r.tex.h);
  const id = texturaCapa[capaActiva];
  if (id) {
    const t = biblioteca[indiceTextura(id)];
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(miniaturaTextura(t), r.tex.x + 4, r.tex.y + 4, 32, 32);
    edTexto(t.nombre.slice(0, 10), r.tex.x + 42, r.tex.y + r.tex.h / 2, 16, "left", "white");
  } else {
    edTexto("Liso", r.tex.x + 14, r.tex.y + r.tex.h / 2, 16, "left", "white");
  }
};

edAyudas.suelo = "Capa Suelo, Techo o Altura · Rampa: arrastra de la casilla baja a la alta";

edBotonEn = (function (base) {
  return function (x, y) {
    if (herramienta === "suelo" && !selector && !panelAbierto) {
      const r = sueloRects();
      if (dentro(x, y, r.capaA)) return "sl:capaA";
      if (capaActiva === "altura") {
        if (dentro(x, y, r.rampa)) return "sl:rampa";
        if (dentro(x, y, r.menos)) return "sl:am";
        if (dentro(x, y, r.mas)) return "sl:ap";
        if (dentro(x, y, r.valor)) return "sl:vacio";
      }
    }
    return base(x, y);
  };
})(edBotonEn);

ejecutarBoton = (function (base) {
  return function (id) {
    if (id === "sl:capaA") {
      capaActiva = "altura";
      capaSucia = true;
      return;
    }
    if (id === "sl:rampa") {
      modoSuelo = "rampa";
      return;
    }
    if (id === "sl:am") {
      alturaPincel = Math.max(0, alturaPincel - 1);
      return;
    }
    if (id === "sl:ap") {
      alturaPincel = Math.min(35, alturaPincel + 1);
      return;
    }
    if (id === "sl:vacio") return;
    if (id === "sl:pincel" || id === "sl:relleno") {
      base(id);
      return;
    }
    base(id);
  };
})(ejecutarBoton);

function lineaCeldas(f0, c0, f1, c1) {
  const salida = [];
  let f = f0;
  let col = c0;
  const df = Math.abs(f1 - f0);
  const dc = Math.abs(c1 - c0);
  const sf = f0 < f1 ? 1 : -1;
  const sc = c0 < c1 ? 1 : -1;
  let err = dc - df;
  while (true) {
    salida.push([f, col]);
    if (f === f1 && col === c1) break;
    const e2 = 2 * err;
    if (e2 > -df) {
      err -= df;
      col += sc;
    }
    if (e2 < dc) {
      err += dc;
      f += sf;
    }
  }
  return salida;
}

function hacerRampa(xA, yA, xB, yB) {
  const a = aMundo(xA, yA);
  const b = aMundo(xB, yB);
  const fA = Math.floor(a[1]);
  const cA = Math.floor(a[0]);
  const fB = Math.floor(b[1]);
  const cB = Math.floor(b[0]);
  const filas = mapa.length;
  const cols = mapa[0].length;
  if (fA < 0 || cA < 0 || fB < 0 || cB < 0 || fA >= filas || fB >= filas || cA >= cols || cB >= cols) return;
  const celdas = lineaCeldas(fA, cA, fB, cB);
  const h0 = pisoMapa[fA][cA];
  const h1 = alturaPincel;
  guardarHistorial();
  const n = celdas.length;
  for (let i = 0; i < n; i++) {
    const f = celdas[i][0];
    const col = celdas[i][1];
    if (mapa[f][col] > 0) continue;
    const t = n === 1 ? 1 : i / (n - 1);
    pisoMapa[f][col] = Math.max(0, Math.min(35, Math.round(h0 + (h1 - h0) * t)));
  }
  capaSucia = true;
  cambioHecho();
}

terminarHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta === "suelo" && capaActiva === "altura" && modoSuelo === "rampa") {
      if (!toque) return;
      if (toque.movido) hacerRampa(toque.x, toque.y, x, y);
      toque = null;
      return;
    }
    base(x, y);
  };
})(terminarHerramienta);

function dibujarNumerosAltura() {
  const z = vista.zoom;
  if (z < 20) return;
  const H = edAreaAlto();
  const x0 = Math.max(0, Math.floor(vista.x - c.width / 2 / z));
  const x1 = Math.min(mapa[0].length - 1, Math.ceil(vista.x + c.width / 2 / z));
  const y0 = Math.max(0, Math.floor(vista.y - H / 2 / z));
  const y1 = Math.min(mapa.length - 1, Math.ceil(vista.y + H / 2 / z));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, c.width, H);
  ctx.clip();
  for (let f = y0; f <= y1; f++) {
    for (let col = x0; col <= x1; col++) {
      const v = pisoMapa[f] ? pisoMapa[f][col] : 0;
      if (v > 0 && mapa[f][col] === 0) {
        const p = aPantalla(col + 0.5, f + 0.5);
        edTexto(String(v), p[0], p[1], Math.min(16, z * 0.5), "center", "#ffffff");
      }
    }
  }
  ctx.restore();
}

reconstruirCapa = (function (base) {
  return function () {
    base();
    if (herramienta !== "suelo" || capaActiva !== "altura" || pisoMapa.length !== mapa.length) return;
    const t = capa.getContext("2d");
    for (let f = 0; f < mapa.length; f++) {
      for (let col = 0; col < mapa[0].length; col++) {
        const v = pisoMapa[f][col];
        if (v > 0 && mapa[f][col] === 0) {
          t.fillStyle = "rgba(255,255,255," + (0.12 + 0.5 * v / 35).toFixed(2) + ")";
          t.fillRect(col * capaPx, f * capaPx, capaPx, capaPx);
        }
      }
    }
  };
})(reconstruirCapa);

dibujarPantallaVacia = (function (base) {
  return function () {
    if (estado !== "editor") {
      base();
      return;
    }
    const abierto = selector;
    selector = null;
    base();
    if (herramienta === "suelo" && capaActiva === "altura" && !panelAbierto) dibujarNumerosAltura();
    selector = abierto;
    if (selector) dibujarSelector();
  };
})(dibujarPantallaVacia);

// Cargar de nuevo el nivel activo, ahora con sus alturas
jugador.z = 0;
(function () {
  const obj = nivelActual ? leerNivel(nivelActual) : null;
  if (obj) aplicarNivel(obj);
  prepararPisos();
  jugador.z = pisoEn(jugador.x, jugador.y);
})();
