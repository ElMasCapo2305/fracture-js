// ===== Suelos y techos (suelos.js) =====
// Se carga DESPUÉS de bloques.js.

let sueloMapa = [];
let techoMapa = [];
let paletaSuelo = [];
let paletaTecho = [];
let sFlat = new Uint8Array(0);
let tFlat = new Uint8Array(0);
const sIdx = new Int16Array(36).fill(-1);
const tIdx = new Int16Array(36).fill(-1);
let sCols = 0;
let sFilas = 0;
let haySuelo = false;
let hayTecho = false;
const filaTex = new Array(36).fill(null);

let capaActiva = "suelo";
let modoSuelo = "pincel";
const texturaCapa = { suelo: "piedra", techo: "metal" };
let sueloPintando = false;
let importando = null;

let texturaSuelos = true;
try {
  texturaSuelos = localStorage.getItem("suelosTex") !== "0";
} catch (err) {}

// ----- Las capas de suelo y techo como datos -----

function leerCapa(filasTxt, paleta, filas, cols) {
  const m = [];
  for (let f = 0; f < filas; f++) {
    const txt = filasTxt && typeof filasTxt[f] === "string" ? filasTxt[f] : "";
    const fila = [];
    for (let col = 0; col < cols; col++) {
      const v = col < txt.length ? parseInt(txt[col], 36) : 0;
      fila.push(v <= paleta.length ? v : 0);
    }
    m.push(fila);
  }
  return m;
}

function ajustarCapas(filas, cols) {
  const bien = m => m.length === filas && filas > 0 && m[0].length === cols;
  if (!bien(sueloMapa)) sueloMapa = leerCapa(null, [], filas, cols);
  if (!bien(techoMapa)) techoMapa = leerCapa(null, [], filas, cols);
}

function cargarCapasSuelo(n) {
  const filas = n.mapa.length;
  const cols = n.mapa[0].length;
  paletaSuelo = Array.isArray(n.suelos) ? n.suelos.slice(0, 35) : [];
  paletaTecho = Array.isArray(n.techos) ? n.techos.slice(0, 35) : [];
  sueloMapa = leerCapa(n.suelo, paletaSuelo, filas, cols);
  techoMapa = leerCapa(n.techo, paletaTecho, filas, cols);
}

function prepararSuelos() {
  const filas = mapa.length;
  const cols = mapa[0].length;
  ajustarCapas(filas, cols);
  sCols = cols;
  sFilas = filas;
  if (sFlat.length !== filas * cols) {
    sFlat = new Uint8Array(filas * cols);
    tFlat = new Uint8Array(filas * cols);
  }
  haySuelo = false;
  hayTecho = false;
  for (let f = 0; f < filas; f++) {
    for (let col = 0; col < cols; col++) {
      const k = f * cols + col;
      const s = sueloMapa[f][col];
      const t = techoMapa[f][col];
      sFlat[k] = s;
      tFlat[k] = t;
      if (s > 0) haySuelo = true;
      if (t > 0) hayTecho = true;
    }
  }
  sIdx.fill(-1);
  tIdx.fill(-1);
  for (let i = 0; i < paletaSuelo.length; i++) sIdx[i + 1] = indiceTextura(paletaSuelo[i]);
  for (let i = 0; i < paletaTecho.length; i++) tIdx[i + 1] = indiceTextura(paletaTecho[i]);
}

// ----- Dibujo del suelo y el techo (lo llama dibujar3D) -----

function dibujarFondo(d, w, h, mitad) {
  d.fill(COLOR_TECHO, 0, mitad * w);
  d.fill(COLOR_SUELO, mitad * w);
  if (!texturaSuelos || (!haySuelo && !hayTecho)) return;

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
    if (esSuelo ? !haySuelo : !hayTecho) continue;
    const p = esSuelo ? y + 0.5 - horizonte : horizonte - (y + 0.5);
    if (p < 0.3) continue;
    const z = 0.5 * distProy / p;
    if (z > 30) continue;

    const paso = 0.5 / p;
    const sx = derX * paso;
    const sy = derY * paso;
    let wx = px + dirX * z + sx * (0.5 - w / 2);
    let wy = py + dirY * z + sy * (0.5 - w / 2);

    const brillo = Math.max(0.25, 1 - z / 10);
    const nivel = Math.min(NIVELES - 1, ((1 - brillo) * (NIVELES - 1) / 0.85 + 0.5) | 0);
    let m = 0;
    if (mipmaps) {
      const r = 64 * Math.max(0.5, z) / p;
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
    for (let k = 1; k <= nP; k++) {
      filaTex[k] = idx[k] >= 0 ? biblioteca[idx[k]].mips[m][nivel] : null;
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
}

// ----- Herramienta Suelo del editor -----

function capaMapa() {
  return capaActiva === "techo" ? techoMapa : sueloMapa;
}

function valorPincel() {
  const id = texturaCapa[capaActiva];
  if (!id) return 0;
  const paleta = capaActiva === "techo" ? paletaTecho : paletaSuelo;
  let i = paleta.indexOf(id);
  if (i < 0) {
    if (paleta.length >= 35) {
      avisar("Demasiadas texturas distintas en esta capa");
      return -1;
    }
    paleta.push(id);
    i = paleta.length - 1;
  }
  return i + 1;
}

function ponerSuelo(f, col, v) {
  const L = capaMapa();
  if (f < 0 || col < 0 || f >= L.length || col >= L[0].length) return;
  if (mapa[f][col] > 0) return;
  L[f][col] = v;
  capaSucia = true;
}

function pintarSueloEn(x, y) {
  const m = aMundo(x, y);
  const v = valorPincel();
  if (v < 0) return;
  ponerSuelo(Math.floor(m[1]), Math.floor(m[0]), v);
}

function rellenarCapa(f0, c0, v) {
  const L = capaMapa();
  const filas = L.length;
  const cols = L[0].length;
  if (f0 < 0 || c0 < 0 || f0 >= filas || c0 >= cols || mapa[f0][c0] > 0) return 0;
  const objetivo = L[f0][c0];
  if (objetivo === v) return 0;
  const pila = [f0 * cols + c0];
  let n = 0;
  while (pila.length) {
    const k = pila.pop();
    const f = (k / cols) | 0;
    const col = k % cols;
    if (L[f][col] !== objetivo || mapa[f][col] > 0) continue;
    L[f][col] = v;
    n++;
    if (f > 0) pila.push(k - cols);
    if (f < filas - 1) pila.push(k + cols);
    if (col > 0) pila.push(k - 1);
    if (col < cols - 1) pila.push(k + 1);
  }
  return n;
}

function rellenarEn(x, y) {
  const m = aMundo(x, y);
  const v = valorPincel();
  if (v < 0) return;
  guardarHistorial();
  if (rellenarCapa(Math.floor(m[1]), Math.floor(m[0]), v) === 0) {
    historial.pop();
    return;
  }
  cambioHecho();
}

function sueloRects() {
  const y = edAreaAlto() - 46;
  return {
    capaS: { x: 8, y: y, w: 64, h: 40 },
    capaT: { x: 76, y: y, w: 64, h: 40 },
    pincel: { x: 148, y: y, w: 72, h: 40 },
    relleno: { x: 224, y: y, w: 78, h: 40 },
    tex: { x: 310, y: y, w: 150, h: 40 }
  };
}

function dibujarOpcionesSuelo() {
  const r = sueloRects();
  const boton = (rect, texto, activo) => {
    ctx.fillStyle = activo ? "#b00" : "rgba(0,0,0,0.65)";
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    edTexto(texto, rect.x + rect.w / 2, rect.y + rect.h / 2, 16, "center", "white");
  };
  boton(r.capaS, "Suelo", capaActiva === "suelo");
  boton(r.capaT, "Techo", capaActiva === "techo");
  boton(r.pincel, "Pincel", modoSuelo === "pincel");
  boton(r.relleno, "Relleno", modoSuelo === "relleno");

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
}

function miniLiso(esTecho) {
  const m = document.createElement("canvas");
  m.width = 64;
  m.height = 64;
  const t = m.getContext("2d");
  t.fillStyle = esTecho ? "rgb(51,51,68)" : "rgb(85,85,85)";
  t.fillRect(0, 0, 64, 64);
  return m;
}

function abrirMenuTexSuelo() {
  const esTecho = capaActiva === "techo";
  const items = [{ nombre: "Liso", mini: miniLiso(esTecho) }].concat(
    biblioteca.map(t => ({ nombre: t.nombre, mini: miniaturaTextura(t) }))
  );
  const actual = texturaCapa[capaActiva];
  const elegido = actual ? 1 + indiceTextura(actual) : 0;
  abrirSelector(esTecho ? "Textura del techo" : "Textura del suelo", items, elegido, i => {
    texturaCapa[capaActiva] = i === 0 ? null : biblioteca[i - 1].id;
  });
}

// ----- Conexión con el resto del juego -----

edBotones.splice(4, 0, { id: "suelo", texto: "Suelo" });
edAyudas.suelo = "Pincel: toca o arrastra · Relleno: toca una sala · «Liso» quita la textura";

ajustes.push({
  pestana: 2,
  titulo: "Suelos y techos con textura",
  tipo: "opciones",
  textos: ["Sí", "No"],
  leer: () => texturaSuelos ? 0 : 1,
  escribir: i => { texturaSuelos = i === 0; }
});

guardarAjustes = (function (base) {
  return function () {
    base();
    try { localStorage.setItem("suelosTex", texturaSuelos ? "1" : "0"); } catch (err) {}
  };
})(guardarAjustes);

reconstruir = (function (base) {
  return function () {
    base();
    prepararSuelos();
  };
})(reconstruir);

aplicarNivel = (function (base) {
  return function (n) {
    cargarCapasSuelo(n);
    base(n);
  };
})(aplicarNivel);

nivelAObjeto = (function (base) {
  return function () {
    const o = base();
    ajustarCapas(mapa.length, mapa[0].length);
    if (paletaSuelo.length) {
      o.suelos = paletaSuelo.slice();
      o.suelo = sueloMapa.map(fila => fila.map(v => v.toString(36)).join(""));
    }
    if (paletaTecho.length) {
      o.techos = paletaTecho.slice();
      o.techo = techoMapa.map(fila => fila.map(v => v.toString(36)).join(""));
    }
    return o;
  };
})(nivelAObjeto);

validarNivel = (function (base) {
  return function (n) {
    const error = base(n);
    if (error) return error;
    const pares = [["suelos", "suelo"], ["techos", "techo"]];
    for (const par of pares) {
      const paleta = n[par[0]];
      const filasCapa = n[par[1]];
      if (paleta === undefined && filasCapa === undefined) continue;
      if (!Array.isArray(paleta) || paleta.length > 35) return "paleta de suelos incorrecta";
      for (const id of paleta) {
        if (typeof id !== "string" || id.length > 40) return "textura de suelo incorrecta";
      }
      if (!Array.isArray(filasCapa) || filasCapa.length !== n.mapa.length) return "capa de suelos incorrecta";
      for (const fila of filasCapa) {
        if (typeof fila !== "string" || fila.length !== n.mapa[0].length || !/^[0-9a-z]+$/.test(fila)) {
          return "capa de suelos incorrecta";
        }
        for (const ch of fila) {
          if (parseInt(ch, 36) > paleta.length) return "capa de suelos incorrecta";
        }
      }
    }
    return null;
  };
})(validarNivel);

// Que al importar un nivel a la lista no se pierdan sus suelos y techos
importarNivelNuevo = (function (base) {
  return function (texto, sugerido) {
    importando = null;
    try { importando = JSON.parse(texto); } catch (err) {}
    base(texto, sugerido);
    importando = null;
  };
})(importarNivelNuevo);

crearEntrada = (function (base) {
  return function (nombre, obj) {
    if (importando && typeof importando === "object") {
      for (const k of ["suelos", "suelo", "techos", "techo"]) {
        if (importando[k] !== undefined) obj[k] = importando[k];
      }
    }
    return base(nombre, obj);
  };
})(crearEntrada);

// Herramienta Suelo: pincel y relleno
empezarHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "suelo") {
      base(x, y);
      return;
    }
    toque = { x: x, y: y, movido: false };
    sueloPintando = false;
  };
})(empezarHerramienta);

moverHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "suelo") {
      base(x, y);
      return;
    }
    if (!toque) return;
    if (!toque.movido && Math.hypot(x - toque.x, y - toque.y) > 8) toque.movido = true;
    if (modoSuelo === "pincel" && toque.movido) {
      if (!sueloPintando) {
        guardarHistorial();
        sueloPintando = true;
        pintarSueloEn(toque.x, toque.y);
      }
      pintarSueloEn(x, y);
    }
  };
})(moverHerramienta);

terminarHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "suelo") {
      base(x, y);
      return;
    }
    if (!toque) return;
    if (modoSuelo === "pincel") {
      if (sueloPintando) {
        cambioHecho();
      } else if (!toque.movido) {
        guardarHistorial();
        pintarSueloEn(x, y);
        cambioHecho();
      }
    } else if (!toque.movido) {
      rellenarEn(x, y);
    }
    toque = null;
    sueloPintando = false;
  };
})(terminarHerramienta);

// Botones de la fila de opciones
edBotonEn = (function (base) {
  return function (x, y) {
    if (herramienta === "suelo" && !selector && !panelAbierto) {
      const r = sueloRects();
      if (dentro(x, y, r.capaS)) return "sl:capaS";
      if (dentro(x, y, r.capaT)) return "sl:capaT";
      if (dentro(x, y, r.pincel)) return "sl:pincel";
      if (dentro(x, y, r.relleno)) return "sl:relleno";
      if (dentro(x, y, r.tex)) return "sl:tex";
    }
    return base(x, y);
  };
})(edBotonEn);

ejecutarBoton = (function (base) {
  return function (id) {
    if (id.startsWith("sl:")) {
      const k = id.slice(3);
      if (k === "capaS") {
        capaActiva = "suelo";
        capaSucia = true;
      } else if (k === "capaT") {
        capaActiva = "techo";
        capaSucia = true;
      } else if (k === "pincel") {
        modoSuelo = "pincel";
      } else if (k === "relleno") {
        modoSuelo = "relleno";
      } else if (k === "tex") {
        abrirMenuTexSuelo();
      }
      return;
    }
    base(id);
    if (id.startsWith("b:")) capaSucia = true;
  };
})(ejecutarBoton);

// Ver en el mapa del editor una capa de color sobre las casillas con textura
reconstruirCapa = (function (base) {
  return function () {
    base();
    const t = capa.getContext("2d");
    const verTecho = herramienta === "suelo" && capaActiva === "techo";
    const capaVista = verTecho ? techoMapa : sueloMapa;
    const paleta = verTecho ? paletaTecho : paletaSuelo;
    const filas = mapa.length;
    const cols = mapa[0].length;
    if (capaVista.length !== filas) return;
    const grupos = [];
    for (let f = 0; f < filas; f++) {
      for (let col = 0; col < cols; col++) {
        const v = capaVista[f][col];
        if (v > 0 && mapa[f][col] === 0) {
          if (!grupos[v]) grupos[v] = [];
          grupos[v].push(col, f);
        }
      }
    }
    t.globalAlpha = 0.55;
    for (let v = 1; v < grupos.length; v++) {
      if (!grupos[v]) continue;
      t.fillStyle = cssColor(colorMedio(biblioteca[indiceTextura(paleta[v - 1])]), 1.1);
      t.beginPath();
      const g = grupos[v];
      for (let i = 0; i < g.length; i += 2) t.rect(g[i] * capaPx, g[i + 1] * capaPx, capaPx, capaPx);
      t.fill();
    }
    t.globalAlpha = 1;

    t.strokeStyle = "#78c8ff";
    t.lineWidth = 1;
    for (const w of paredesLibres) {
      const q = esquinas(w[0], w[1], w[2], w[3], w[4]);
      t.fillStyle = cssColor(colorMedio(biblioteca[indiceTextura(w[5])]), 1.25);
      t.beginPath();
      t.moveTo(q[0][0] * capaPx, q[0][1] * capaPx);
      for (let i = 1; i < 4; i++) t.lineTo(q[i][0] * capaPx, q[i][1] * capaPx);
      t.closePath();
      t.fill();
      t.stroke();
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
    if (herramienta === "suelo" && !panelAbierto) dibujarOpcionesSuelo();
    selector = abierto;
    if (selector) dibujarSelector();
  };
})(dibujarPantallaVacia);

// Cargar de nuevo el nivel activo, ahora con sus suelos y techos
ajustarCapas(mapa.length, mapa[0].length);
prepararSuelos();
(function () {
  const obj = nivelActual ? leerNivel(nivelActual) : null;
  if (obj) aplicarNivel(obj);
})();
