// ===== Cielos y techos altos (cielos.js) =====
// Se carga DESPUÉS de plantas.js.

const SKY_W = 512;
const SKY_H = 128;
const cielos = [];
let skyCol = new Float32Array(0);
let skyDist = 0;

let modoTecho = "techo";
let cieloActual = "ceniza";
let alturaPared = 1;

// ----- Cielos generados por código -----

function ruidoSuave(x, y, cx, cy) {
  const nx = SKY_W / cx;
  const gx = x / cx;
  const gy = y / cy;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const xa = ((x0 % nx) + nx) % nx;
  const xb = (xa + 1) % nx;
  const a = hash2(xa, y0);
  const b = hash2(xb, y0);
  const c2 = hash2(xa, y0 + 1);
  const d2 = hash2(xb, y0 + 1);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * sx + (c2 - a) * sy + (a - b - c2 + d2) * sx * sy;
}

function nubes(x, y) {
  return 0.55 * ruidoSuave(x, y, 64, 32) + 0.3 * ruidoSuave(x, y, 32, 16) + 0.15 * ruidoSuave(x, y, 16, 8);
}

function generarCielo(f) {
  const pix = new Uint32Array(SKY_W * SKY_H);
  const cl = v => Math.max(0, Math.min(255, v));
  for (let y = 0; y < SKY_H; y++) {
    for (let x = 0; x < SKY_W; x++) {
      const col = f(x, y, y / SKY_H);
      pix[y * SKY_W + x] = rgb(cl(col[0]), cl(col[1]), cl(col[2]));
    }
  }
  return pix;
}

function agregarCielo(id, nombre, pix) {
  cielos.push({ id: id, nombre: nombre, pix: pix, mini: null });
}

agregarCielo("ceniza", "Ceniza", generarCielo((x, y, t) => {
  if (hash2(x * 7, y * 13) > 0.9985) return [255, 170, 70];
  const g = 62 + 70 * t + (nubes(x, y) - 0.5) * 50;
  return [g * 1.06, g, g * 0.92];
}));

agregarCielo("violeta", "Violeta", generarCielo((x, y, t) => {
  const d1 = Math.hypot(x - 110, y - 40);
  if (d1 < 17) {
    const s = 1 - d1 / 40;
    return [240 * s + 20, 225 * s + 18, 180 * s + 10];
  }
  const d2 = Math.hypot(x - 360, y - 62);
  if (d2 < 11) {
    const s = 1 - d2 / 28;
    return [175 * s + 15, 232 * s + 10, 218 * s + 10];
  }
  const n = nubes(x, y) - 0.5;
  let r = 38 + 120 * t + n * 30;
  let g = 10 + 50 * t + n * 12;
  let b = 78 + 95 * t + n * 36;
  const grieta = 26 + 16 * Math.sin(x * 2 * Math.PI * 3 / SKY_W) + 7 * Math.sin(x * 2 * Math.PI * 11 / SKY_W);
  const dc = Math.abs(y - grieta);
  if (dc < 1.2) return [255, 214, 120];
  const brillo = Math.max(0, 1 - dc / 6) * 60;
  r += brillo;
  g += brillo * 0.8;
  b += brillo * 0.3;
  return [r, g, b];
}));

agregarCielo("noche", "Noche", generarCielo((x, y, t) => {
  if (hash2(x, y) > 0.993) {
    const v = 150 + 105 * hash2(y, x);
    return [v, v, v * 1.05];
  }
  return [6 + 18 * t, 9 + 26 * t, 26 + 48 * t];
}));

function buscarCielo(id) {
  return cielos.find(s => s.id === id) || cielos[0];
}

function miniaturaCielo(s) {
  if (!s.mini) {
    const g = document.createElement("canvas");
    g.width = SKY_W;
    g.height = SKY_H;
    g.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(s.pix.buffer.slice(0)), SKY_W, SKY_H), 0, 0);
    const m = document.createElement("canvas");
    m.width = 64;
    m.height = 64;
    m.getContext("2d").drawImage(g, 0, 0, 64, 64);
    s.mini = m;
  }
  return s.mini;
}

// ----- Dibujo del cielo, el suelo y el techo (sustituye a la versión de suelos.js) -----

function dibujarCielo(d, w, mitad, cielo) {
  if (skyCol.length !== w || skyDist !== distProy) {
    skyCol = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      skyCol[x] = Math.atan((x + 0.5 - w / 2) / distProy) * (SKY_W / (2 * Math.PI));
    }
    skyDist = distProy;
  }
  const base = jugador.angulo * (SKY_W / (2 * Math.PI));
  const pix = cielo.pix;
  for (let y = 0; y < mitad; y++) {
    const fila = ((y * SKY_H / mitad) | 0) * SKY_W;
    let pos = y * w;
    for (let x = 0; x < w; x++) {
      d[pos++] = pix[fila + (((base + skyCol[x]) | 0) & (SKY_W - 1))];
    }
  }
}

dibujarFondo = function (d, w, h, mitad) {
  const cielo = modoTecho === "cielo" ? buscarCielo(cieloActual) : null;
  d.fill(COLOR_SUELO, mitad * w);
  if (cielo) dibujarCielo(d, w, mitad, cielo);
  else d.fill(COLOR_TECHO, 0, mitad * w);

  const hayTechoVisible = !cielo && hayTecho;
  if (!texturaSuelos || (!haySuelo && !hayTechoVisible)) return;

  const dirX = Math.cos(jugador.angulo);
  const dirY = Math.sin(jugador.angulo);
  const derX = -dirY;
  const derY = dirX;
  const px = jugador.x;
  const py = jugador.y;
  const cols = sCols;
  const filas = sFilas;
  const horizonte = h / 2;

  for (let y = 0; y < h; y++) {
    const esSuelo = y + 0.5 > horizonte;
    if (esSuelo ? !haySuelo : !hayTechoVisible) continue;
    const p = esSuelo ? y + 0.5 - horizonte : horizonte - (y + 0.5);
    if (p < 0.3) continue;
    const k = esSuelo ? 0.5 : alturaPared - 0.5;
    const z = k * distProy / p;
    if (z > 30) continue;

    const paso = k / p;
    const sx = derX * paso;
    const sy = derY * paso;
    let wx = px + dirX * z + sx * (0.5 - w / 2);
    let wy = py + dirY * z + sy * (0.5 - w / 2);

    const brillo = Math.max(0.25, 1 - z / 10);
    const nivel = Math.min(NIVELES - 1, ((1 - brillo) * (NIVELES - 1) / 0.85 + 0.5) | 0);
    let m = 0;
    if (mipmaps) {
      const r = 64 * Math.max(k, z) / p;
      if (r > 6) m = 3;
      else if (r > 3) m = 2;
      else if (r > 1.5) m = 1;
    }
    const ts = TEX >> m;
    const mascara = ts - 1;
    const desp = 6 - m;

    const celdas = esSuelo ? sFlat : tFlat;
    const idx = esSuelo ? sIdx : tIdx;
    const nP = esSuelo ? paletaSuelo.length : paletaTecho.length;
    for (let j = 1; j <= nP; j++) {
      filaTex[j] = idx[j] >= 0 ? biblioteca[idx[j]].mips[m][nivel] : null;
    }

    let pos = y * w;
    for (let x = 0; x < w; x++) {
      if (wx >= 0 && wy >= 0) {
        const cx = wx | 0;
        const cy = wy | 0;
        if (cx < cols && cy < filas) {
          const v = celdas[cy * cols + cx];
          if (v > 0) {
            const tex = filaTex[v];
            if (tex) d[pos] = tex[(((wy * ts) & mascara) << desp) + ((wx * ts) & mascara)];
          }
        }
      }
      wx += sx;
      wy += sy;
      pos++;
    }
  }
};

// ----- Cada planta guarda su techo, su cielo y su altura -----

plantaDesde = function (p, numero) {
  return {
    nombre: typeof p.nombre === "string" && p.nombre ? p.nombre : "Planta " + numero,
    mapa: p.mapa,
    paredes: p.paredes || [],
    inicio: p.inicio || [1.5, 1.5, 0],
    suelos: p.suelos,
    suelo: p.suelo,
    techos: p.techos,
    techo: p.techo,
    ascensores: Array.isArray(p.ascensores) ? p.ascensores.map(copiaAscensor) : [],
    techoModo: p.techoModo === "cielo" ? "cielo" : "techo",
    cielo: typeof p.cielo === "string" ? p.cielo : "ceniza",
    altura: Number.isInteger(p.altura) && p.altura >= 1 && p.altura <= 6 ? p.altura : 1
  };
};

nivelAPlantas = function (n) {
  const lista = [plantaDesde({
    nombre: n.nombrePlanta,
    mapa: n.mapa,
    paredes: n.paredes,
    inicio: n.inicio,
    suelos: n.suelos,
    suelo: n.suelo,
    techos: n.techos,
    techo: n.techo,
    ascensores: n.ascensores,
    techoModo: n.techoModo,
    cielo: n.cielo,
    altura: n.altura
  }, 1)];
  if (Array.isArray(n.masPlantas)) {
    for (const p of n.masPlantas) lista.push(plantaDesde(p, lista.length + 1));
  }
  return lista;
};

guardarPlantaActiva = function () {
  if (!plantas[plantaActual]) return;
  const o = nivelAObjetoBase();
  plantas[plantaActual] = {
    nombre: plantas[plantaActual].nombre,
    mapa: o.mapa,
    paredes: o.paredes,
    inicio: o.inicio,
    suelos: o.suelos,
    suelo: o.suelo,
    techos: o.techos,
    techo: o.techo,
    ascensores: ascensores.map(copiaAscensor),
    techoModo: modoTecho,
    cielo: cieloActual,
    altura: alturaPared
  };
};

cargarPlantaCon = function (i, bloquesN) {
  const p = plantas[i];
  aplicarNivelBase({
    bloques: bloquesN,
    mapa: p.mapa,
    paredes: p.paredes,
    inicio: p.inicio,
    suelos: p.suelos,
    suelo: p.suelo,
    techos: p.techos,
    techo: p.techo
  });
  plantaActual = i;
  ascensores = (p.ascensores || []).map(copiaAscensor);
  modoTecho = p.techoModo === "cielo" ? "cielo" : "techo";
  cieloActual = typeof p.cielo === "string" ? p.cielo : "ceniza";
  alturaPared = Number.isInteger(p.altura) && p.altura >= 1 && p.altura <= 6 ? p.altura : 1;
};

nivelAObjeto = (function (base) {
  return function () {
    const r = base();
    const vivo = { techoModo: modoTecho, cielo: cieloActual, altura: alturaPared };
    const poner = (dest, origen) => {
      dest.techoModo = origen.techoModo || "techo";
      dest.cielo = origen.cielo || "ceniza";
      dest.altura = origen.altura || 1;
    };
    poner(r, plantaActual === 0 ? vivo : plantas[0]);
    if (r.masPlantas) {
      r.masPlantas.forEach((p, k) => {
        if (k + 1 === plantaActual) poner(p, vivo);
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
      if (!p || typeof p !== "object") continue;
      if (p.techoModo !== undefined && p.techoModo !== "techo" && p.techoModo !== "cielo") {
        return "modo de techo incorrecto";
      }
      if (p.cielo !== undefined && (typeof p.cielo !== "string" || p.cielo.length > 20)) {
        return "cielo incorrecto";
      }
      if (p.altura !== undefined && !(Number.isInteger(p.altura) && p.altura >= 1 && p.altura <= 6)) {
        return "altura incorrecta";
      }
    }
    return null;
  };
})(validarNivel);

// Que al importar un nivel a la lista se conserve el techo de su primera planta
crearEntrada = (function (base) {
  return function (nombre, obj) {
    if (importando && typeof importando === "object") {
      for (const k of ["techoModo", "cielo", "altura"]) {
        if (importando[k] !== undefined) obj[k] = importando[k];
      }
    }
    return base(nombre, obj);
  };
})(crearEntrada);

// ----- Menú de la planta: techo o cielo, y altura -----

function abrirMenuTecho() {
  const items = [{ nombre: "Techo", mini: miniLiso(true) }].concat(
    cielos.map(s => ({ nombre: "Cielo " + s.nombre, mini: miniaturaCielo(s) }))
  );
  const elegido = modoTecho === "cielo" ? 1 + cielos.findIndex(s => s.id === cieloActual) : 0;
  abrirSelector("Techo de «" + plantas[plantaActual].nombre + "»", items, Math.max(0, elegido), i => {
    guardarHistorial();
    if (i === 0) {
      modoTecho = "techo";
    } else {
      modoTecho = "cielo";
      cieloActual = cielos[i - 1].id;
    }
    cambioHecho();
  });
}

function abrirMenuAltura() {
  const items = [];
  for (let k = 1; k <= 6; k++) items.push({ nombre: "Altura " + k, mini: miniTexto(String(k)) });
  abrirSelector("Altura de las paredes", items, alturaPared - 1, i => {
    guardarHistorial();
    alturaPared = i + 1;
    cambioHecho();
  });
}

abrirMenuPlantas = function () {
  const items = plantas.map((p, i) => ({ nombre: p.nombre.slice(0, 12), mini: miniTexto(String(i + 1)) }));
  items.push({ nombre: "Nueva planta", mini: miniTexto("+") });
  items.push({ nombre: "Renombrar", mini: miniTexto("Aa") });
  items.push({ nombre: "Borrar", mini: miniTexto("x") });
  items.push({ nombre: "Techo / cielo", mini: miniaturaCielo(buscarCielo(cieloActual)) });
  items.push({ nombre: "Altura", mini: miniTexto("H") });
  const n = plantas.length;
  abrirSelector("Plantas", items, plantaActual, i => {
    if (i < n) cambiarPlanta(i);
    else if (i === n) nuevaPlanta();
    else if (i === n + 1) renombrarPlanta();
    else if (i === n + 2) borrarPlanta();
    else if (i === n + 3) abrirMenuTecho();
    else abrirMenuAltura();
  });
};

// Cargar de nuevo el nivel activo, ahora con techo, cielo y altura
(function () {
  const obj = nivelActual ? leerNivel(nivelActual) : null;
  if (obj) aplicarNivel(obj);
})();
