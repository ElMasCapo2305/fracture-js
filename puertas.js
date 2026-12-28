// ===== Puertas (puertas.js) =====
// Se carga al FINAL de la lista de scripts (después de interfaz.js).

const T_PUERTA = 0.9;

const TIPOS_PUERTA = [
  { id: "sube", nombre: "Sube", corto: "Sube" },
  { id: "baja", nombre: "Baja", corto: "Baja" },
  { id: "partida", nombre: "Mitades", corto: "1/2" },
  { id: "bat_izq", nombre: "Giro izq.", corto: "Izq" },
  { id: "bat_der", nombre: "Giro der.", corto: "Der" },
  { id: "doble", nombre: "Corrediza", corto: "<>" }
];

const TIPOS_COND = [
  { id: "llave", nombre: "Llave", corto: "L" },
  { id: "objeto", nombre: "Objeto", corto: "O" },
  { id: "enemigo", nombre: "Enemigo", corto: "E" },
  { id: "oleada", nombre: "Oleada", corto: "W" },
  { id: "interruptor", nombre: "Interruptor", corto: "I" }
];

const LLAVES = ["roja", "azul", "amarilla", "verde", "AEGIS"];

const AYUDA_PUERTA = "Toca una casilla libre para colocar una puerta · tócala para editarla";
ayudasEd.puerta = "";

// Lo que el juego sabe que se ha cumplido (llaves, enemigos derrotados...). Los sistemas futuros lo rellenarán.
const estadoJuego = { flags: new Set() };

let puertas = [];
let puertaTipo = "doble";
let puertaEje = "h";
let puertaTex = "puertas";
let puertaAuto = false;
let puertaCerca = null;
let mensajeJuego = "";
let mensajeHasta = 0;

// ----- Condiciones -----

function claveCond(x) {
  return x.tipo + ":" + x.id;
}

function condCumple(x) {
  return estadoJuego.flags.has(claveCond(x));
}

function etiquetaCond(x) {
  if (x.tipo === "llave") return "Llave " + x.id;
  if (x.tipo === "objeto") return "Obj: " + x.id;
  if (x.tipo === "enemigo") return "Enem: " + x.id;
  if (x.tipo === "oleada") return "Olea: " + x.id;
  return "Int: " + x.id;
}

function textoFalta(x) {
  if (x.tipo === "llave") return "Necesitas la llave " + x.id;
  if (x.tipo === "objeto") return "Necesitas: " + x.id;
  if (x.tipo === "enemigo") return "Derrota a: " + x.id;
  if (x.tipo === "oleada") return "Derrota la oleada: " + x.id;
  return "Activa el interruptor: " + x.id;
}

function condFalta(p) {
  return p.cond.find(x => !condCumple(x)) || null;
}

function cortoCond(tipo) {
  const t = TIPOS_COND.find(e => e.id === tipo);
  return t ? t.corto : "?";
}

// ----- Puertas como datos -----

function nuevaPuertaObj(d) {
  return {
    id: String(d.id),
    fila: d.fila,
    col: d.col,
    eje: d.eje === "v" ? "v" : "h",
    tipo: TIPOS_PUERTA.some(t => t.id === d.tipo) ? d.tipo : "doble",
    tex: typeof d.tex === "string" ? d.tex : "puertas",
    auto: !!d.auto,
    cond: Array.isArray(d.cond) ? d.cond.map(x => ({ tipo: x.tipo, id: x.id })) : [],
    ab: 0,
    obj: 0,
    sentido: 1,
    tCierre: 0
  };
}

function serializarPuerta(p) {
  return {
    id: p.id,
    fila: p.fila,
    col: p.col,
    eje: p.eje,
    tipo: p.tipo,
    tex: p.tex,
    auto: p.auto,
    cond: p.cond.map(x => ({ tipo: x.tipo, id: x.id }))
  };
}

function extremos(p) {
  if (p.eje === "h") return { x1: p.col, y1: p.fila + 0.5, x2: p.col + 1, y2: p.fila + 0.5 };
  return { x1: p.col + 0.5, y1: p.fila, x2: p.col + 0.5, y2: p.fila + 1 };
}

function centroPuerta(p) {
  const g = extremos(p);
  return [(g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2];
}

function nuevoIdPuerta() {
  let max = 0;
  const listas = [puertas];
  plantas.forEach((pl, i) => {
    if (i !== plantaActual && pl.ext && pl.ext.puertas) listas.push(pl.ext.puertas);
  });
  for (const l of listas) {
    for (const d of l) {
      const n = parseInt(String(d.id).slice(1), 10);
      if (n > max) max = n;
    }
  }
  return "p" + (max + 1);
}

function validarPuertas(lista, p) {
  if (!Array.isArray(lista) || lista.length > 100) return "lista de puertas incorrecta";
  const filas = Array.isArray(p.mapa) ? p.mapa.length : 0;
  const cols = filas ? p.mapa[0].length : 0;
  for (const d of lista) {
    if (!d || typeof d !== "object" || typeof d.id !== "string" || d.id.length > 12) return "puerta incorrecta";
    if (!Number.isInteger(d.fila) || !Number.isInteger(d.col) ||
        d.fila < 0 || d.col < 0 || d.fila >= filas || d.col >= cols) {
      return "puerta fuera del mapa";
    }
    if (d.eje !== "h" && d.eje !== "v") return "eje de puerta incorrecto";
    if (!TIPOS_PUERTA.some(t => t.id === d.tipo)) return "tipo de puerta incorrecto";
    if (typeof d.tex !== "string" || d.tex.length > 40) return "textura de puerta incorrecta";
    if (!Array.isArray(d.cond) || d.cond.length > 8) return "condiciones incorrectas";
    for (const x of d.cond) {
      if (!x || !TIPOS_COND.some(t => t.id === x.tipo) || typeof x.id !== "string" || x.id.length > 30) {
        return "condición incorrecta";
      }
    }
  }
  return null;
}

// ----- Propiedades extra por planta (aquí guardamos las puertas) -----

const propsPlanta = [];

function registrarPropPlanta(clave, leer, aplicar, validar) {
  propsPlanta.push({ clave: clave, leer: leer, aplicar: aplicar, validar: validar });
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
  "puertas",
  () => puertas.length ? puertas.map(serializarPuerta) : undefined,
  valor => { puertas = Array.isArray(valor) ? valor.map(nuevaPuertaObj) : []; },
  validarPuertas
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
      for (const pr of propsPlanta) {
        if (p.ext[pr.clave] === undefined || !pr.validar) continue;
        const e = pr.validar(p.ext[pr.clave], p);
        if (e) return e;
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

nuevoVacio = (function (base) {
  return function () {
    base();
    puertas = [];
    reconstruir();
    guardarNivel();
  };
})(nuevoVacio);

// ----- Forma de cada puerta según su tipo y lo abierta que esté -----

function panelesPuerta(p) {
  const g = extremos(p);
  const H = alturaPared;
  const ab = p.ab;
  const salida = [];

  const lineal = (q1, q2, u1, u2, h0, h1, sh) => {
    if (h1 <= h0 + 1e-4 || Math.abs(q2 - q1) < 1e-4) return;
    salida.push({
      x1: g.x1 + (g.x2 - g.x1) * q1,
      y1: g.y1 + (g.y2 - g.y1) * q1,
      x2: g.x1 + (g.x2 - g.x1) * q2,
      y2: g.y1 + (g.y2 - g.y1) * q2,
      u1: u1, u2: u2, h0: h0, h1: h1, sh: sh, tex: p.tex
    });
  };

  if (p.tipo === "sube") {
    const d = ab * H;
    lineal(0, 1, 0, 1, d, H, d);
  } else if (p.tipo === "baja") {
    const d = ab * H;
    lineal(0, 1, 0, 1, 0, H - d, -d);
  } else if (p.tipo === "partida") {
    const d = ab * H / 2;
    lineal(0, 1, 0, 1, H / 2 + d, H, d);
    lineal(0, 1, 0, 1, 0, H / 2 - d, -d);
  } else if (p.tipo === "doble") {
    const o = ab * 0.5;
    lineal(0, 0.5 - o, o, 0.5, 0, H, 0);
    lineal(0.5 + o, 1, 0.5, 1 - o, 0, H, 0);
  } else {
    const izq = p.tipo === "bat_izq";
    const hx = izq ? g.x1 : g.x2;
    const hy = izq ? g.y1 : g.y2;
    const ux = (izq ? g.x2 : g.x1) - hx;
    const uy = (izq ? g.y2 : g.y1) - hy;
    const nx = -(g.y2 - g.y1) * p.sentido;
    const ny = (g.x2 - g.x1) * p.sentido;
    const ang = ab * Math.PI / 2;
    salida.push({
      x1: hx,
      y1: hy,
      x2: hx + ux * Math.cos(ang) + nx * Math.sin(ang),
      y2: hy + uy * Math.cos(ang) + ny * Math.sin(ang),
      u1: izq ? 0 : 1,
      u2: izq ? 1 : 0,
      h0: 0,
      h1: H,
      sh: 0,
      tex: p.tex
    });
  }
  return salida;
}

// ----- Dibujo 3D: se llama desde dibujar3D, justo antes de volcar la imagen -----

function dibujarPanelPuerta(q, w, h, d, dp, hor, dirX, dirY, derX, derY, px, py, H, eye) {
  const ax = q.x1 - px;
  const ay = q.y1 - py;
  const bx = q.x2 - px;
  const bq = q.y2 - py;
  let za = ax * dirX + ay * dirY;
  let la = ax * derX + ay * derY;
  let zb = bx * dirX + bq * dirY;
  let lb = bx * derX + bq * derY;
  let ua = q.u1;
  let ub = q.u2;
  if (za < NEAR && zb < NEAR) return;
  if (za < NEAR) {
    const tc = (NEAR - za) / (zb - za);
    la += (lb - la) * tc;
    ua += (ub - ua) * tc;
    za = NEAR;
  } else if (zb < NEAR) {
    const tc = (NEAR - zb) / (za - zb);
    lb += (la - lb) * tc;
    ub += (ua - ub) * tc;
    zb = NEAR;
  }
  let xa = w / 2 + la / za * dp;
  let xb = w / 2 + lb / zb * dp;
  if (xa === xb) return;
  if (xa > xb) {
    let tmp = xa; xa = xb; xb = tmp;
    tmp = za; za = zb; zb = tmp;
    tmp = ua; ua = ub; ub = tmp;
  }
  const x0 = Math.max(0, Math.ceil(xa - 0.5));
  const x1 = Math.min(w - 1, Math.floor(xb - 0.5));
  if (x0 > x1) return;

  const largo = Math.hypot(q.x2 - q.x1, q.y2 - q.y1);
  if (largo < 1e-4) return;
  const sombra = 0.7 + 0.3 * Math.abs(q.y2 - q.y1) / largo;
  const t = biblioteca[indiceTextura(q.tex)];
  const ia = 1 / za;
  const ib = 1 / zb;
  const sua = ua * ia;
  const sub = ub * ib;
  const inv = 1 / (xb - xa);

  for (let x = x0; x <= x1; x++) {
    const tt = (x + 0.5 - xa) * inv;
    const z = 1 / (ia + (ib - ia) * tt);
    if (z >= zBuf[x]) continue;
    const u = (sua + (sub - sua) * tt) * z;
    const kz = dp / z;
    const y0 = Math.max(0, Math.ceil(hor + (eye - q.h1) * kz - 0.5));
    const y1 = Math.min(h, Math.ceil(hor + (eye - q.h0) * kz - 0.5));
    if (y0 >= y1) continue;

    const brillo = Math.max(0.25, 1 - z / 10) * sombra;
    const nivel = Math.min(NIVELES - 1, ((1 - brillo) * (NIVELES - 1) / 0.85 + 0.5) | 0);
    const r = TEX * z / dp;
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
    const paso = ts * z / dp;
    let texPos = (H - (eye - (y0 + 0.5 - hor) * z / dp) + q.sh) * ts;
    let pos = y0 * w + x;
    for (let y = y0; y < y1; y++) {
      d[pos] = tex[(((texPos | 0) & mask) << desp) + texX];
      texPos += paso;
      pos += w;
    }
  }
}

function pasadaPuertas() {
  if (puertas.length === 0) return;
  const dirX = Math.cos(jugador.angulo);
  const dirY = Math.sin(jugador.angulo);
  const px = jugador.x;
  const py = jugador.y;
  const lista = [];
  for (const p of puertas) {
    for (const q of panelesPuerta(p)) {
      q.zm = ((q.x1 + q.x2) / 2 - px) * dirX + ((q.y1 + q.y2) / 2 - py) * dirY;
      lista.push(q);
    }
  }
  lista.sort((a, b) => b.zm - a.zm);
  for (const q of lista) {
    dibujarPanelPuerta(q, resX, resY, datos, distProy, resY / 2, dirX, dirY, -dirY, dirX, px, py, alturaPared, 0.5);
  }
}

// ----- Funcionamiento en el juego -----

function avisarJuego(texto) {
  mensajeJuego = texto;
  mensajeHasta = performance.now() + 2200;
}

function abrirPuerta(p) {
  const g = extremos(p);
  const cruz = (g.x2 - g.x1) * (jugador.y - g.y1) - (g.y2 - g.y1) * (jugador.x - g.x1);
  p.sentido = cruz > 0 ? -1 : 1;
  p.obj = 1;
  p.tCierre = 0;
}

function cerrarPuerta(p) {
  const ce = centroPuerta(p);
  if (Math.hypot(ce[0] - jugador.x, ce[1] - jugador.y) < 0.7) return;
  p.obj = 0;
}

function usarPuerta(p) {
  if (p.obj === 1) {
    cerrarPuerta(p);
    return;
  }
  const falta = condFalta(p);
  if (falta) {
    avisarJuego(textoFalta(falta));
    return;
  }
  abrirPuerta(p);
}

function buscarPuertaCerca() {
  let mejor = null;
  let md = 1.3;
  for (const p of puertas) {
    const ce = centroPuerta(p);
    const dx = ce[0] - jugador.x;
    const dy = ce[1] - jugador.y;
    const dist = Math.hypot(dx, dy);
    if (dist > md) continue;
    if (dist > 0.35) {
      const cos = (Math.cos(jugador.angulo) * dx + Math.sin(jugador.angulo) * dy) / dist;
      if (cos < 0.5) continue;
    }
    mejor = p;
    md = dist;
  }
  return mejor;
}

function colisionesPuerta(p) {
  if (p.tipo === "sube" || p.tipo === "baja" || p.tipo === "partida") {
    if (p.ab >= 0.85) return [];
    const g = extremos(p);
    return [[g.x1, g.y1, g.x2, g.y2]];
  }
  return panelesPuerta(p).map(q => [q.x1, q.y1, q.x2, q.y2]);
}

function empujarPuertas() {
  const radio = MARGEN + 0.07;
  for (const p of puertas) {
    for (const s of colisionesPuerta(p)) {
      const sx = s[2] - s[0];
      const sy = s[3] - s[1];
      const den = sx * sx + sy * sy;
      if (den < 1e-8) continue;
      let t = ((jugador.x - s[0]) * sx + (jugador.y - s[1]) * sy) / den;
      t = Math.max(0, Math.min(1, t));
      const ex = jugador.x - (s[0] + sx * t);
      const ey = jugador.y - (s[1] + sy * t);
      const d2 = ex * ex + ey * ey;
      if (d2 < radio * radio && d2 > 1e-12) {
        const dd = Math.sqrt(d2);
        const f = (radio - dd) / dd;
        jugador.x += ex * f;
        jugador.y += ey * f;
      }
    }
  }
}

empujar = (function (base) {
  return function () {
    base();
    if (puertas.length) {
      empujarPuertas();
      base();
    }
  };
})(empujar);

actualizar = (function (base) {
  return function (dt) {
    base(dt);
    if (trans) {
      puertaCerca = null;
      return;
    }
    puertaCerca = buscarPuertaCerca();
    for (const p of puertas) {
      if (p.ab !== p.obj) {
        p.ab += Math.sign(p.obj - p.ab) * dt / T_PUERTA;
        if ((p.obj === 1 && p.ab > 1) || (p.obj === 0 && p.ab < 0)) p.ab = p.obj;
      }
      if (p.auto) {
        const ce = centroPuerta(p);
        const dist = Math.hypot(ce[0] - jugador.x, ce[1] - jugador.y);
        if (p.obj === 0 && dist < 1.3 && !condFalta(p)) {
          abrirPuerta(p);
        } else if (p.obj === 1 && p.ab >= 0.99 && dist > 2.2) {
          p.tCierre += dt;
          if (p.tCierre > 1) cerrarPuerta(p);
        } else if (dist <= 2.2) {
          p.tCierre = 0;
        }
      }
    }
  };
})(actualizar);

addEventListener("keydown", e => {
  if (estado === "juego" && !trans && !ascCerca && puertaCerca && (e.key === "e" || e.key === "E")) {
    usarPuerta(puertaCerca);
  }
});

c.addEventListener("pointerdown", e => {
  if (estado !== "juego" || trans || ascCerca || !puertaCerca) return;
  if (dentro(e.clientX, e.clientY, rectUsar())) usarPuerta(puertaCerca);
});

dibujarJuego = (function (base) {
  return function () {
    base();
    if (puertaCerca && !ascCerca && !trans) dibujarBotonUsar();
    if (performance.now() < mensajeHasta) {
      ctx.font = "20px sans-serif";
      const ancho = ctx.measureText(mensajeJuego).width + 32;
      ctx.fillStyle = "rgba(0,0,0,0.75)";
      ctx.fillRect((c.width - ancho) / 2, 64, ancho, 38);
      edTexto(mensajeJuego, c.width / 2, 83, 20, "center", "white");
    }
  };
})(dibujarJuego);

irA = (function (base) {
  return function (nuevo) {
    if (nuevo === "juego" && estado !== "pausa") {
      if (estado !== "editor") estadoJuego.flags.clear();
      for (const p of puertas) {
        p.ab = 0;
        p.obj = 0;
        p.tCierre = 0;
      }
      puertaCerca = null;
      mensajeHasta = 0;
    }
    base(nuevo);
  };
})(irA);

// ----- Editor: herramienta Puerta -----

edBotones.splice(3, 0, { id: "puerta", texto: "Puerta" });

edRectBoton = function (i) {
  return { x: 8 + (i % 2) * 64, y: UI_TOP + 8 + Math.floor(i / 2) * 44, w: 60, h: 40 };
};

function rectsPuerta() {
  const y = yFaja();
  return {
    tipo: { x: 8, y: y, w: 150, h: 40 },
    eje: { x: 164, y: y, w: 100, h: 40 },
    tex: { x: 270, y: y, w: 130, h: 40 },
    auto: { x: 406, y: y, w: 96, h: 40 },
    pruebas: { x: 508, y: y, w: 90, h: 40 }
  };
}

function dibujarOpcionesPuerta() {
  const r = rectsPuerta();
  const boton = (rect, texto) => {
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    edTexto(texto, rect.x + rect.w / 2, rect.y + rect.h / 2, 16, "center", "white");
  };
  boton(r.tipo, TIPOS_PUERTA.find(t => t.id === puertaTipo).nombre);
  boton(r.eje, puertaEje === "h" ? "Eje: horiz." : "Eje: vert.");
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(r.tex.x, r.tex.y, r.tex.w, r.tex.h);
  const t = biblioteca[indiceTextura(puertaTex)];
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(miniaturaTextura(t), r.tex.x + 4, r.tex.y + 4, 32, 32);
  edTexto(t.nombre.slice(0, 8), r.tex.x + 42, r.tex.y + r.tex.h / 2, 16, "left", "white");
  boton(r.auto, puertaAuto ? "Auto: Sí" : "Auto: No");
  boton(r.pruebas, "Pruebas");
}

function editarPuerta(id, cambio) {
  guardarHistorial();
  const p = puertas.find(x => x.id === id);
  if (p) cambio(p);
  cambioHecho();
}

function abrirMenuTexPuerta(alElegir) {
  const items = biblioteca.map(t => ({ nombre: t.nombre, mini: miniaturaTextura(t) }));
  abrirSelector("Textura de la puerta", items, -1, i => alElegir(biblioteca[i].id));
}

function abrirMenuTipoPuerta(alElegir, actual) {
  const items = TIPOS_PUERTA.map(t => ({ nombre: t.nombre, mini: miniTexto(t.corto) }));
  abrirSelector("Tipo de puerta", items, TIPOS_PUERTA.findIndex(t => t.id === actual), i => alElegir(TIPOS_PUERTA[i].id));
}

function agregarCondicion(id, tipo, valor) {
  editarPuerta(id, p => {
    if (p.cond.length < 8) p.cond.push({ tipo: tipo, id: valor });
  });
}

function pedirCondicion(id, tipo) {
  if (tipo === "llave") {
    const items = LLAVES.map(k => ({ nombre: k, mini: miniTexto("L") }));
    items.push({ nombre: "Otra...", mini: miniTexto("?") });
    abrirSelector("¿Qué llave?", items, -1, i => {
      let valor = i < LLAVES.length ? LLAVES[i] : prompt("Nombre de la llave:");
      if (valor && valor.trim()) agregarCondicion(id, "llave", valor.trim().slice(0, 30));
      abrirMenuCondiciones(id);
    });
    return;
  }
  const preguntas = {
    objeto: "Nombre del objeto (por ejemplo: nucleo_terrenal):",
    enemigo: "Identificador del enemigo (por ejemplo: jefe1):",
    oleada: "Identificador de la oleada (por ejemplo: o1):",
    interruptor: "Identificador del interruptor (por ejemplo: s1):"
  };
  const valor = prompt(preguntas[tipo]);
  if (valor && valor.trim()) agregarCondicion(id, tipo, valor.trim().slice(0, 30));
  abrirMenuCondiciones(id);
}

function abrirMenuCondiciones(id) {
  const p = puertas.find(x => x.id === id);
  if (!p) return;
  const items = p.cond.map(x => ({ nombre: etiquetaCond(x).slice(0, 12), mini: miniTexto(cortoCond(x.tipo)) }));
  const n = items.length;
  for (const t of TIPOS_COND) items.push({ nombre: "+ " + t.nombre, mini: miniTexto("+" + t.corto) });
  items.push({ nombre: "Volver", mini: miniTexto("<") });
  abrirSelector("Condiciones (toca una para quitarla)", items, -1, i => {
    if (i < n) {
      editarPuerta(id, q => q.cond.splice(i, 1));
      abrirMenuCondiciones(id);
    } else if (i < n + TIPOS_COND.length) {
      pedirCondicion(id, TIPOS_COND[i - n].id);
    } else {
      abrirMenuPuerta(id);
    }
  });
}

function abrirMenuPuerta(id) {
  const p = puertas.find(x => x.id === id);
  if (!p) return;
  const tipo = TIPOS_PUERTA.find(t => t.id === p.tipo);
  const items = [
    { nombre: "Tipo", mini: miniTexto(tipo.corto) },
    { nombre: "Textura", mini: miniaturaTextura(biblioteca[indiceTextura(p.tex)]) },
    { nombre: p.eje === "h" ? "Eje: horiz." : "Eje: vert.", mini: miniTexto(p.eje === "h" ? "H" : "V") },
    { nombre: "Condiciones", mini: miniTexto(String(p.cond.length)) },
    { nombre: p.auto ? "Auto: Sí" : "Auto: No", mini: miniTexto(p.auto ? "A" : "-") },
    { nombre: "Borrar", mini: miniTexto("x") }
  ];
  abrirSelector("Puerta " + p.id, items, -1, i => {
    if (i === 0) {
      abrirMenuTipoPuerta(valor => {
        editarPuerta(id, q => { q.tipo = valor; });
        abrirMenuPuerta(id);
      }, p.tipo);
    } else if (i === 1) {
      abrirMenuTexPuerta(valor => {
        editarPuerta(id, q => { q.tex = valor; });
        abrirMenuPuerta(id);
      });
    } else if (i === 2) {
      editarPuerta(id, q => { q.eje = q.eje === "h" ? "v" : "h"; });
      abrirMenuPuerta(id);
    } else if (i === 3) {
      abrirMenuCondiciones(id);
    } else if (i === 4) {
      editarPuerta(id, q => { q.auto = !q.auto; });
      abrirMenuPuerta(id);
    } else {
      guardarHistorial();
      puertas = puertas.filter(x => x.id !== id);
      cambioHecho();
      avisar("Puerta borrada");
    }
  });
}

function abrirMenuPruebas() {
  guardarPlantaActiva();
  const vistas = new Map();
  for (const pl of plantas) {
    for (const d of ((pl.ext && pl.ext.puertas) || [])) {
      for (const x of d.cond) vistas.set(claveCond(x), x);
    }
  }
  const conds = Array.from(vistas.values());
  if (conds.length === 0) {
    avisar("Ninguna puerta tiene condiciones");
    return;
  }
  const items = conds.map(x => ({ nombre: etiquetaCond(x).slice(0, 12), mini: miniTexto(condCumple(x) ? "SI" : "NO") }));
  items.push({ nombre: "Reiniciar", mini: miniTexto("0") });
  items.push({ nombre: "Cerrar", mini: miniTexto("x") });
  abrirSelector("Condiciones de prueba", items, -1, i => {
    if (i < conds.length) {
      const k = claveCond(conds[i]);
      if (estadoJuego.flags.has(k)) estadoJuego.flags.delete(k);
      else estadoJuego.flags.add(k);
      abrirMenuPruebas();
    } else if (i === conds.length) {
      estadoJuego.flags.clear();
      abrirMenuPruebas();
    }
  });
}

function tocarPuerta(x, y) {
  const m = aMundo(x, y);
  const fila = Math.floor(m[1]);
  const col = Math.floor(m[0]);
  const existente = puertas.find(p => p.fila === fila && p.col === col);
  if (existente) {
    abrirMenuPuerta(existente.id);
    return;
  }
  if (fila < 0 || col < 0 || fila >= mapa.length || col >= mapa[0].length || mapa[fila][col] > 0) return;
  guardarHistorial();
  puertas.push(nuevaPuertaObj({
    id: nuevoIdPuerta(),
    fila: fila,
    col: col,
    eje: puertaEje,
    tipo: puertaTipo,
    tex: puertaTex,
    auto: puertaAuto,
    cond: []
  }));
  cambioHecho();
  avisar("Puerta colocada · tócala para editarla");
}

empezarHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "puerta") {
      base(x, y);
      return;
    }
    toque = { x: x, y: y, movido: false };
  };
})(empezarHerramienta);

moverHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "puerta") {
      base(x, y);
      return;
    }
    if (toque && !toque.movido && Math.hypot(x - toque.x, y - toque.y) > 8) toque.movido = true;
  };
})(moverHerramienta);

terminarHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "puerta") {
      base(x, y);
      return;
    }
    if (!toque) return;
    if (!toque.movido) tocarPuerta(x, y);
    toque = null;
  };
})(terminarHerramienta);

borrarEn = (function (base) {
  return function (wx, wy) {
    const fila = Math.floor(wy);
    const col = Math.floor(wx);
    const p = puertas.find(e => e.fila === fila && e.col === col);
    if (p) {
      guardarHistorial();
      puertas = puertas.filter(e => e !== p);
      cambioHecho();
      avisar("Puerta borrada");
      return;
    }
    base(wx, wy);
  };
})(borrarEn);

edBotonEn = (function (base) {
  return function (x, y) {
    if (herramienta === "puerta" && !selector && !panelAbierto) {
      const r = rectsPuerta();
      if (dentro(x, y, r.tipo)) return "pu:tipo";
      if (dentro(x, y, r.eje)) return "pu:eje";
      if (dentro(x, y, r.tex)) return "pu:tex";
      if (dentro(x, y, r.auto)) return "pu:auto";
      if (dentro(x, y, r.pruebas)) return "pu:pruebas";
    }
    return base(x, y);
  };
})(edBotonEn);

ejecutarBoton = (function (base) {
  return function (id) {
    if (id.startsWith("pu:")) {
      const k = id.slice(3);
      if (k === "tipo") {
        abrirMenuTipoPuerta(valor => { puertaTipo = valor; }, puertaTipo);
      } else if (k === "eje") {
        puertaEje = puertaEje === "h" ? "v" : "h";
      } else if (k === "tex") {
        abrirMenuTexPuerta(valor => { puertaTex = valor; });
      } else if (k === "auto") {
        puertaAuto = !puertaAuto;
      } else if (k === "pruebas") {
        abrirMenuPruebas();
      }
      return;
    }
    base(id);
    if (id === "b:puerta") avisar(AYUDA_PUERTA);
  };
})(ejecutarBoton);

dibujarPantallaVacia = (function (base) {
  return function () {
    if (estado !== "editor") {
      base();
      return;
    }
    const abierto = selector;
    selector = null;
    base();
    if (herramienta === "puerta" && !panelAbierto) dibujarOpcionesPuerta();
    selector = abierto;
    if (selector) dibujarSelector();
  };
})(dibujarPantallaVacia);

// Las puertas se ven en el mapa del editor como una raya con su tipo
reconstruirCapa = (function (base) {
  return function () {
    base();
    if (puertas.length === 0) return;
    const t = capa.getContext("2d");
    for (const p of puertas) {
      const g = extremos(p);
      t.strokeStyle = p.cond.length ? "#ffb74d" : "#4dd0e1";
      t.lineWidth = Math.max(3, capaPx * 0.18);
      t.beginPath();
      t.moveTo(g.x1 * capaPx, g.y1 * capaPx);
      t.lineTo(g.x2 * capaPx, g.y2 * capaPx);
      t.stroke();
      t.fillStyle = "#ffffff";
      t.font = Math.max(8, capaPx * 0.4) + "px sans-serif";
      t.textAlign = "center";
      t.textBaseline = "middle";
      const tipo = TIPOS_PUERTA.find(e => e.id === p.tipo);
      const ce = centroPuerta(p);
      t.fillText(tipo.corto, ce[0] * capaPx, ce[1] * capaPx - capaPx * 0.28);
    }
  };
})(reconstruirCapa);

// Cargar de nuevo el nivel activo, ahora con sus puertas
(function () {
  const obj = nivelActual ? leerNivel(nivelActual) : null;
  if (obj) aplicarNivel(obj);
})();
