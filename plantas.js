// ===== Plantas y ascensores (plantas.js) =====
// Se carga DESPUÉS de suelos.js.

let plantas = [];
let plantaActual = 0;
let ascensores = [];
let nivelAObjetoBase = null;
let aplicarNivelBase = null;
let trans = null;
let ascCerca = null;

const T_CERRAR = 0.7;
const T_NEGRO = 0.5;
const T_ABRIR = 0.7;

const copiaAscensor = a => ({ id: a.id, x: a.x, y: a.y, destino: a.destino || null });
const copiaBloques = () => bloques.map(b => ({ nombre: b.nombre, textura: b.textura }));

// Textura nueva para las puertas de la cabina del ascensor
agregarTextura("puertas", "Puertas", generarPix((x, y) => {
  const base = 105 + (hash2(x, y) - 0.5) * 8;
  if (x === 31 || x === 32) return [30, 33, 38];
  if (x < 2 || x > 61 || y < 2 || y > 61) return [60, 66, 74];
  if (x === 3 || x === 60 || y === 3 || y === 60) return [150, 158, 168];
  if (y >= 8 && y <= 11 && x >= 28 && x <= 35) return x < 32 ? [220, 70, 60] : [70, 200, 90];
  return [base * 0.9, base, base * 1.12];
}), true);

// ----- Las plantas como datos -----

function plantaDesde(p, numero) {
  return {
    nombre: typeof p.nombre === "string" && p.nombre ? p.nombre : "Planta " + numero,
    mapa: p.mapa,
    paredes: p.paredes || [],
    inicio: p.inicio || [1.5, 1.5, 0],
    suelos: p.suelos,
    suelo: p.suelo,
    techos: p.techos,
    techo: p.techo,
    ascensores: Array.isArray(p.ascensores) ? p.ascensores.map(copiaAscensor) : []
  };
}

function nivelAPlantas(n) {
  const lista = [plantaDesde({
    nombre: n.nombrePlanta,
    mapa: n.mapa,
    paredes: n.paredes,
    inicio: n.inicio,
    suelos: n.suelos,
    suelo: n.suelo,
    techos: n.techos,
    techo: n.techo,
    ascensores: n.ascensores
  }, 1)];
  if (Array.isArray(n.masPlantas)) {
    for (const p of n.masPlantas) lista.push(plantaDesde(p, lista.length + 1));
  }
  return lista;
}

function guardarPlantaActiva() {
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
    ascensores: ascensores.map(copiaAscensor)
  };
}

function cargarPlantaCon(i, bloquesN) {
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
}

function cargarPlanta(i) {
  if (i !== plantaActual) guardarPlantaActiva();
  cargarPlantaCon(i, copiaBloques());
}

// Sustituyen a las versiones anteriores: ahora el nivel puede tener varias plantas
aplicarNivel = (function (base) {
  aplicarNivelBase = base;
  return function (n) {
    plantas = nivelAPlantas(n);
    let i = Number.isInteger(n.activa) ? n.activa : 0;
    if (i < 0 || i >= plantas.length) i = 0;
    trans = null;
    ascCerca = null;
    cargarPlantaCon(i, n.bloques);
  };
})(aplicarNivel);

nivelAObjeto = (function (base) {
  nivelAObjetoBase = base;
  return function () {
    const o = base();
    const viva = {
      nombre: plantas[plantaActual] ? plantas[plantaActual].nombre : "Planta 1",
      mapa: o.mapa,
      paredes: o.paredes,
      inicio: o.inicio,
      suelos: o.suelos,
      suelo: o.suelo,
      techos: o.techos,
      techo: o.techo,
      ascensores: ascensores.map(copiaAscensor)
    };
    if (plantas.length === 0) plantas = [viva];
    const lista = plantas.map((p, i) => i === plantaActual ? viva : p);
    const p0 = lista[0];
    const r = {
      version: 3,
      nombre: o.nombre,
      bloques: o.bloques,
      activa: plantaActual,
      nombrePlanta: p0.nombre,
      mapa: p0.mapa,
      paredes: p0.paredes,
      inicio: p0.inicio,
      ascensores: p0.ascensores
    };
    if (p0.suelos) {
      r.suelos = p0.suelos;
      r.suelo = p0.suelo;
    }
    if (p0.techos) {
      r.techos = p0.techos;
      r.techo = p0.techo;
    }
    if (lista.length > 1) r.masPlantas = lista.slice(1);
    return r;
  };
})(nivelAObjeto);

validarNivel = (function (base) {
  return function (n) {
    const error = base(n);
    if (error) return error;
    if (n.masPlantas !== undefined) {
      if (!Array.isArray(n.masPlantas) || n.masPlantas.length > 8) return "lista de plantas incorrecta";
      for (const p of n.masPlantas) {
        if (!p || typeof p !== "object") return "planta incorrecta";
        const e = base({
          bloques: n.bloques,
          mapa: p.mapa,
          paredes: p.paredes,
          inicio: p.inicio,
          suelos: p.suelos,
          suelo: p.suelo,
          techos: p.techos,
          techo: p.techo
        });
        if (e) return e;
      }
    }
    const todas = [{ ascensores: n.ascensores }].concat(n.masPlantas || []);
    for (const p of todas) {
      if (p.ascensores === undefined) continue;
      if (!Array.isArray(p.ascensores) || p.ascensores.length > 40) return "lista de ascensores incorrecta";
      for (const a of p.ascensores) {
        const destinoMal = a && a.destino !== null && a.destino !== undefined &&
                           (typeof a.destino !== "string" || a.destino.length > 20);
        if (!a || typeof a.id !== "string" || a.id.length > 20 ||
            !Number.isFinite(a.x) || !Number.isFinite(a.y) || destinoMal) {
          return "ascensor incorrecto";
        }
      }
    }
    return null;
  };
})(validarNivel);

infoNivel = (function (base) {
  return function (obj) {
    const s = base(obj);
    const k = 1 + (Array.isArray(obj.masPlantas) ? obj.masPlantas.length : 0);
    return k > 1 ? s + " · " + k + " plantas" : s;
  };
})(infoNivel);

// Que al importar un nivel a la lista no se pierdan sus plantas
crearEntrada = (function (base) {
  return function (nombre, obj) {
    if (importando && typeof importando === "object") {
      for (const k of ["masPlantas", "nombrePlanta", "ascensores"]) {
        if (importando[k] !== undefined) obj[k] = importando[k];
      }
    }
    return base(nombre, obj);
  };
})(crearEntrada);

// Los bloques son del nivel: hay que contarlos en todas las plantas
contarBloques = (function (base) {
  return function () {
    const n = base();
    plantas.forEach((p, j) => {
      if (j === plantaActual || !p.mapa) return;
      for (const fila of p.mapa) {
        for (const ch of fila) {
          const v = parseInt(ch, 36);
          if (v > 0 && v < n.length) n[v]++;
        }
      }
    });
    return n;
  };
})(contarBloques);

borrarBloque = (function (base) {
  return function (i) {
    const antes = bloques.length;
    base(i);
    if (bloques.length !== antes - 1) return;
    const v = i + 1;
    plantas.forEach((p, j) => {
      if (j === plantaActual || !p.mapa) return;
      p.mapa = p.mapa.map(fila => fila.split("").map(ch => {
        const k = parseInt(ch, 36);
        return (k > v ? k - 1 : k).toString(36);
      }).join(""));
    });
    guardarNivel();
  };
})(borrarBloque);

nuevoVacio = function () {
  guardarHistorial();
  ascensores = [];
  aplicarNivelBase({
    bloques: copiaBloques(),
    mapa: Array(mapa.length).fill("0".repeat(mapa[0].length)),
    paredes: [],
    inicio: [spawn.x, spawn.y, spawn.angulo]
  });
  guardarPlantaActiva();
  limpiarEnlacesRotos();
  ascensores = plantas[plantaActual].ascensores.map(copiaAscensor);
  guardarNivel();
  avisar("Planta vaciada");
};

// ----- Editor: cambiar, crear, renombrar y borrar plantas -----

function cambiarPlanta(i) {
  if (i === plantaActual) return;
  cargarPlanta(i);
  historial.length = 0;
  vista.x = spawn.x;
  vista.y = spawn.y;
  capaSucia = true;
  guardarNivel();
  avisar(plantas[i].nombre);
}

function nuevaPlanta() {
  if (plantas.length >= 9) {
    avisar("Máximo 9 plantas");
    return;
  }
  guardarPlantaActiva();
  const filas = mapa.length;
  const cols = mapa[0].length;
  let n = plantas.length + 1;
  while (plantas.some(p => p.nombre === "Planta " + n)) n++;
  plantas.push({
    nombre: "Planta " + n,
    mapa: Array(filas).fill("0".repeat(cols)),
    paredes: [],
    inicio: [Math.floor(cols / 2) + 0.5, Math.floor(filas / 2) + 0.5, 0],
    ascensores: []
  });
  cargarPlanta(plantas.length - 1);
  historial.length = 0;
  vista.x = spawn.x;
  vista.y = spawn.y;
  capaSucia = true;
  guardarNivel();
  avisar("Planta creada");
}

function renombrarPlanta() {
  const nuevo = prompt("Nombre de la planta:", plantas[plantaActual].nombre);
  if (!nuevo || !nuevo.trim()) return;
  plantas[plantaActual].nombre = nuevo.trim().slice(0, 20);
  guardarNivel();
  avisar("Planta renombrada");
}

function borrarPlanta() {
  if (plantas.length <= 1) {
    avisar("Debe quedar al menos una planta");
    return;
  }
  if (!confirm("¿Borrar «" + plantas[plantaActual].nombre + "» con todo lo que contiene?")) return;
  guardarPlantaActiva();
  const idx = plantaActual;
  plantas.splice(idx, 1);
  limpiarEnlacesRotos();
  cargarPlantaCon(Math.max(0, idx - 1), copiaBloques());
  historial.length = 0;
  vista.x = spawn.x;
  vista.y = spawn.y;
  capaSucia = true;
  guardarNivel();
  avisar("Planta borrada");
}

function miniTexto(texto) {
  const m = document.createElement("canvas");
  m.width = 64;
  m.height = 64;
  const t = m.getContext("2d");
  t.fillStyle = "#26323d";
  t.fillRect(0, 0, 64, 64);
  t.fillStyle = "white";
  t.font = "bold 26px sans-serif";
  t.textAlign = "center";
  t.textBaseline = "middle";
  t.fillText(texto, 32, 33);
  return m;
}

function abrirMenuPlantas() {
  const items = plantas.map((p, i) => ({ nombre: p.nombre.slice(0, 12), mini: miniTexto(String(i + 1)) }));
  items.push({ nombre: "Nueva planta", mini: miniTexto("+") });
  items.push({ nombre: "Renombrar", mini: miniTexto("Aa") });
  items.push({ nombre: "Borrar", mini: miniTexto("x") });
  abrirSelector("Plantas", items, plantaActual, i => {
    if (i < plantas.length) cambiarPlanta(i);
    else if (i === plantas.length) nuevaPlanta();
    else if (i === plantas.length + 1) renombrarPlanta();
    else borrarPlanta();
  });
}

function rectPlanta() {
  return { x: 250, y: 30, w: 170, h: 34 };
}

function dibujarBotonPlanta() {
  const r = rectPlanta();
  ctx.fillStyle = "#2a323b";
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const p = plantas[plantaActual];
  edTexto(p ? p.nombre.slice(0, 14) : "Planta", r.x + r.w / 2, r.y + r.h / 2, 18, "center", "white");
}

// ----- Editor: ascensores -----

function nuevoIdAscensor() {
  let max = 0;
  const listas = [ascensores];
  plantas.forEach((p, i) => {
    if (i !== plantaActual && p.ascensores) listas.push(p.ascensores);
  });
  for (const l of listas) {
    for (const a of l) {
      const n = parseInt(a.id.slice(1), 10);
      if (n > max) max = n;
    }
  }
  return "a" + (max + 1);
}

function limpiarEnlacesRotos() {
  const ids = new Set();
  for (const p of plantas) {
    for (const a of (p.ascensores || [])) ids.add(a.id);
  }
  for (const p of plantas) {
    for (const a of (p.ascensores || [])) {
      if (a.destino && !ids.has(a.destino)) a.destino = null;
    }
  }
}

function editarAscensores(cambio) {
  guardarPlantaActiva();
  cambio();
  ascensores = plantas[plantaActual].ascensores.map(copiaAscensor);
  guardarNivel();
}

function listaAscensores() {
  guardarPlantaActiva();
  const salida = [];
  plantas.forEach((p, j) => {
    (p.ascensores || []).forEach((a, k) => {
      salida.push({ planta: j, a: a, nombre: p.nombre + " · Ascensor " + (k + 1) });
    });
  });
  return salida;
}

function enlazar(idA, idB) {
  guardarHistorial();
  editarAscensores(() => {
    const todos = [];
    for (const p of plantas) {
      for (const a of (p.ascensores || [])) todos.push(a);
    }
    const A = todos.find(a => a.id === idA);
    const B = idB ? todos.find(a => a.id === idB) : null;
    if (!A) return;
    for (const a of todos) {
      if (a.destino === idA && a !== B) a.destino = null;
    }
    if (A.destino) {
      const viejo = todos.find(a => a.id === A.destino);
      if (viejo && viejo !== B) viejo.destino = null;
    }
    A.destino = B ? B.id : null;
    if (B) {
      if (B.destino && B.destino !== idA) {
        const otro = todos.find(a => a.id === B.destino);
        if (otro) otro.destino = null;
      }
      B.destino = idA;
    }
  });
  avisar(idB ? "Ascensores enlazados" : "Enlace quitado");
}

function quitarAscensor(id) {
  editarAscensores(() => {
    for (const p of plantas) {
      p.ascensores = (p.ascensores || []).filter(a => a.id !== id);
    }
    limpiarEnlacesRotos();
  });
}

function abrirMenuEnlace(id) {
  const todos = listaAscensores();
  const origen = todos.find(e => e.a.id === id);
  if (!origen) return;
  const candidatos = todos.filter(e => e.a.id !== id);
  const items = candidatos.map(e => ({ nombre: e.nombre.slice(0, 14), mini: miniTexto(String(e.planta + 1)) }));
  items.push({ nombre: "Sin enlace", mini: miniTexto("0") });
  items.push({ nombre: "Quitar", mini: miniTexto("x") });
  const actual = candidatos.findIndex(e => e.a.id === origen.a.destino);
  abrirSelector("Enlazar: " + origen.nombre, items, actual >= 0 ? actual : candidatos.length, i => {
    if (i < candidatos.length) {
      enlazar(id, candidatos[i].a.id);
    } else if (i === candidatos.length) {
      enlazar(id, null);
    } else {
      guardarHistorial();
      quitarAscensor(id);
      avisar("Ascensor borrado");
    }
  });
}

function tocarAscensor(x, y) {
  const m = aMundo(x, y);
  const cercano = ascensores.find(a => Math.hypot(a.x - m[0], a.y - m[1]) < 0.7);
  if (cercano) {
    abrirMenuEnlace(cercano.id);
    return;
  }
  const f = Math.floor(m[1]);
  const col = Math.floor(m[0]);
  if (f < 0 || col < 0 || f >= mapa.length || col >= mapa[0].length || mapa[f][col] > 0) return;
  guardarHistorial();
  ascensores.push({ id: nuevoIdAscensor(), x: col + 0.5, y: f + 0.5, destino: null });
  cambioHecho();
  avisar("Ascensor colocado · tócalo para enlazarlo");
}

function plantaDeAscensor(id) {
  for (let j = 0; j < plantas.length; j++) {
    const lista = j === plantaActual ? ascensores : (plantas[j].ascensores || []);
    if (lista.some(a => a.id === id)) return j;
  }
  return -1;
}

function dibujarAscensoresEditor() {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, c.width, edAreaAlto());
  ctx.clip();
  for (const a of ascensores) {
    const p = aPantalla(a.x, a.y);
    const r = Math.max(9, vista.zoom * 0.35);
    ctx.fillStyle = a.destino ? "#26c6a2" : "#ffb74d";
    ctx.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
    const dest = a.destino ? plantaDeAscensor(a.destino) : -1;
    edTexto(dest >= 0 ? "→" + (dest + 1) : "A", p[0], p[1], Math.max(12, r * 1.3), "center", "#0d1014");
  }
  ctx.restore();
}

// ----- Juego: usar el ascensor -----

function buscarAscensorCerca() {
  for (const a of ascensores) {
    if (a.destino && Math.hypot(jugador.x - a.x, jugador.y - a.y) < 0.9) return a;
  }
  return null;
}

function iniciarTransicion(a) {
  guardarPlantaActiva();
  let destino = null;
  plantas.forEach((p, j) => {
    for (const b of (p.ascensores || [])) {
      if (b.id === a.destino) destino = { planta: j, x: b.x, y: b.y };
    }
  });
  if (!destino) return;
  trans = { fase: 0, t: 0, destino: destino, hecho: false };
  ascCerca = null;
  soltarControles();
}

function avanzarTransicion(dt) {
  trans.t += dt;
  if (trans.fase === 0 && trans.t >= T_CERRAR) {
    trans.fase = 1;
    trans.t = 0;
  }
  if (trans.fase === 1) {
    if (!trans.hecho) {
      trans.hecho = true;
      if (trans.destino.planta !== plantaActual) cargarPlanta(trans.destino.planta);
      jugador.x = trans.destino.x;
      jugador.y = trans.destino.y;
    }
    if (trans.t >= T_NEGRO) {
      trans.fase = 2;
      trans.t = 0;
    }
  } else if (trans.fase === 2 && trans.t >= T_ABRIR) {
    trans = null;
  }
}

function dibujarTransicion() {
  let p;
  if (trans.fase === 0) p = trans.t / T_CERRAR;
  else if (trans.fase === 1) p = 1;
  else p = 1 - trans.t / T_ABRIR;
  p = Math.max(0, Math.min(1, p));
  const mitad = c.width / 2;
  ctx.fillStyle = "#3a4048";
  ctx.fillRect(0, 0, mitad * p, c.height);
  ctx.fillRect(c.width - mitad * p, 0, mitad * p, c.height);
  ctx.fillStyle = "#8d98a5";
  ctx.fillRect(mitad * p - 3, 0, 3, c.height);
  ctx.fillRect(c.width - mitad * p, 0, 3, c.height);
  if (trans.fase === 1) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, c.height);
  }
}

function rectUsar() {
  return { x: c.width / 2 - 70, y: by - 64, w: 140, h: 50 };
}

function dibujarBotonUsar() {
  const r = rectUsar();
  ctx.fillStyle = "rgba(38,198,162,0.85)";
  ctx.fillRect(r.x, r.y, r.w, r.h);
  edTexto("Usar", r.x + r.w / 2, r.y + r.h / 2, 22, "center", "#0d1014");
}

actualizar = (function (base) {
  return function (dt) {
    if (trans) {
      avanzarTransicion(dt);
      return;
    }
    base(dt);
    ascCerca = buscarAscensorCerca();
  };
})(actualizar);

dibujarJuego = (function (base) {
  return function () {
    base();
    if (ascCerca && !trans) dibujarBotonUsar();
    if (trans) dibujarTransicion();
  };
})(dibujarJuego);

addEventListener("keydown", e => {
  if (estado === "juego" && (e.key === "e" || e.key === "E") && ascCerca && !trans) {
    iniciarTransicion(ascCerca);
  }
});

c.addEventListener("pointerdown", e => {
  if (estado !== "juego" || trans || !ascCerca) return;
  if (dentro(e.clientX, e.clientY, rectUsar())) iniciarTransicion(ascCerca);
});

// ----- Conexión con el editor y el juego -----

edBotones.splice(5, 0, { id: "ascensor", texto: "Ascensor" });
edAyudas.ascensor = "Toca una casilla libre para colocar un ascensor · tócalo para enlazarlo";
edPanel[3] = "Vaciar planta";

empezarHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "ascensor") {
      base(x, y);
      return;
    }
    toque = { x: x, y: y, movido: false };
  };
})(empezarHerramienta);

moverHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "ascensor") {
      base(x, y);
      return;
    }
    if (toque && !toque.movido && Math.hypot(x - toque.x, y - toque.y) > 8) toque.movido = true;
  };
})(moverHerramienta);

terminarHerramienta = (function (base) {
  return function (x, y) {
    if (herramienta !== "ascensor") {
      base(x, y);
      return;
    }
    if (!toque) return;
    if (!toque.movido) tocarAscensor(x, y);
    toque = null;
  };
})(terminarHerramienta);

borrarEn = (function (base) {
  return function (wx, wy) {
    const a = ascensores.find(e => Math.hypot(e.x - wx, e.y - wy) < 0.6);
    if (a) {
      guardarHistorial();
      quitarAscensor(a.id);
      avisar("Ascensor borrado");
      return;
    }
    base(wx, wy);
  };
})(borrarEn);

edBotonEn = (function (base) {
  return function (x, y) {
    if (!selector && !panelAbierto && dentro(x, y, rectPlanta())) return "pl";
    return base(x, y);
  };
})(edBotonEn);

ejecutarBoton = (function (base) {
  return function (id) {
    if (id === "pl") {
      abrirMenuPlantas();
      return;
    }
    base(id);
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
    dibujarAscensoresEditor();
    if (!panelAbierto) dibujarBotonPlanta();
    selector = abierto;
    if (selector) dibujarSelector();
  };
})(dibujarPantallaVacia);

irA = (function (base) {
  return function (nuevo) {
    if (nuevo === "juego" && estado !== "pausa") {
      if (estado === "editor") guardarPlantaActiva();
      else if (plantaActual !== 0 && plantas.length > 0) cargarPlanta(0);
      trans = null;
      ascCerca = null;
    }
    base(nuevo);
  };
})(irA);

// Cargar de nuevo el nivel activo, ahora con sus plantas
(function () {
  const obj = nivelActual ? leerNivel(nivelActual) : null;
  if (obj) {
    aplicarNivel(obj);
  } else {
    plantas = nivelAPlantas(nivelAObjetoBase());
    plantaActual = 0;
    ascensores = [];
  }
})();
