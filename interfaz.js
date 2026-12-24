// ===== Interfaz del editor y controles de PC (interfaz.js) =====
// Se carga al FINAL de la lista de scripts.

const UI_TOP = 52;
const UI_RAIL = 140;

// La ayuda de cada herramienta ya no va fija arriba: se muestra al elegirla
const ayudasEd = Object.assign({}, edAyudas);
for (const k in edAyudas) edAyudas[k] = "";

// Solo quedan las herramientas en la columna; las acciones pasan a la barra de arriba
(function () {
  const copia = edBotones.slice();
  edBotones.length = 0;
  for (const id of ["pared", "bloque", "suelo", "ascensor", "inicio", "borrar"]) {
    const b = copia.find(e => e.id === id);
    if (b) edBotones.push(b);
  }
})();

const accionesEd = [
  { id: "b:deshacer", texto: "Deshacer" },
  { id: "b:archivo", texto: "Archivo" },
  { id: "b:probar", texto: "Probar" }
];

function yFaja() {
  return c.height - ED_BARRA + 4;
}

function centroMapa() {
  return [UI_RAIL + (c.width - UI_RAIL) / 2, UI_TOP + (edAreaAlto() - UI_TOP) / 2];
}

function rectAccion(i) {
  const aw = c.width >= 760 ? 90 : 74;
  return { x: c.width - 110 - (3 - i) * (aw + 6), y: 8, w: aw, h: 36 };
}

// ----- Posiciones nuevas (sustituyen a las anteriores) -----

edRectBoton = function (i) {
  return { x: 8 + (i % 2) * 64, y: UI_TOP + 8 + Math.floor(i / 2) * 50, w: 60, h: 44 };
};

rectTab = function (i) {
  return { x: 8 + i * 96, y: 8, w: 90, h: 36 };
};

rectPlanta = function () {
  return { x: 204, y: 8, w: c.width >= 760 ? 130 : 110, h: 36 };
};

rectNuevoBloque = function () {
  return { x: 204, y: 8, w: 150, h: 36 };
};

edRectGrosor = function (i) {
  const xs = [8, 58, 184];
  const ws = [44, 120, 44];
  return { x: xs[i], y: yFaja(), w: ws[i], h: 40 };
};

edRectTextura = function () {
  return { x: 236, y: yFaja(), w: 150, h: 40 };
};

rectBotonBloque = function () {
  return { x: 8, y: yFaja(), w: 200, h: 40 };
};

sueloRects = function () {
  const y = yFaja();
  return {
    capaS: { x: 8, y: y, w: 64, h: 40 },
    capaT: { x: 76, y: y, w: 64, h: 40 },
    pincel: { x: 148, y: y, w: 72, h: 40 },
    relleno: { x: 224, y: y, w: 78, h: 40 },
    tex: { x: 310, y: y, w: 150, h: 40 }
  };
};

edRectPanel = function () {
  const w = Math.min(c.width - 24, 460);
  const h = 232;
  return { x: (c.width - w) / 2, y: Math.max(UI_TOP + 4, (c.height - h) / 2), w: w, h: h };
};

// ----- El mapa se centra en el espacio libre -----

aPantalla = function (wx, wy) {
  const ce = centroMapa();
  return [(wx - vista.x) * vista.zoom + ce[0], (wy - vista.y) * vista.zoom + ce[1]];
};

aMundo = function (sx, sy) {
  const ce = centroMapa();
  return [(sx - ce[0]) / vista.zoom + vista.x, (sy - ce[1]) / vista.zoom + vista.y];
};

moverGesto = function () {
  const dedos = Array.from(punteros.values());
  const a = dedos[0];
  const b = dedos[1];
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
  vista.zoom = Math.max(8, Math.min(64, gesto.zoom * d / gesto.dist));
  const ce = centroMapa();
  vista.x = gesto.mundo[0] - (mx - ce[0]) / vista.zoom;
  vista.y = gesto.mundo[1] - (my - ce[1]) / vista.zoom;
};

// ----- Toques: acciones de la barra de arriba y zonas que no son mapa -----

edBotonEn = (function (base) {
  return function (x, y) {
    if (!selector && !panelAbierto) {
      for (let i = 0; i < accionesEd.length; i++) {
        if (dentro(x, y, rectAccion(i))) return accionesEd[i].id;
      }
    }
    const r = base(x, y);
    if (r) return r;
    if (!selector && !panelAbierto) {
      if (y < UI_TOP || x < UI_RAIL || y >= edAreaAlto()) return "ui";
    }
    return null;
  };
})(edBotonEn);

ejecutarBoton = (function (base) {
  return function (id) {
    if (id === "ui") return;
    base(id);
    if (id.startsWith("b:")) {
      const t = id.slice(2);
      if ((t === "suelo" || t === "ascensor" || t === "inicio" || t === "borrar") && ayudasEd[t]) {
        avisar(ayudasEd[t]);
      }
    }
  };
})(ejecutarBoton);

// ----- Dibujo -----

function dibujarMarcosEditor() {
  const H = edAreaAlto();
  const a = panelAbierto ? 0.5 : 1;

  ctx.globalAlpha = a;
  ctx.fillStyle = "#0b0e12";
  ctx.fillRect(0, 0, c.width, UI_TOP);
  ctx.fillRect(0, UI_TOP, UI_RAIL, H - UI_TOP);
  ctx.fillStyle = "#1c242c";
  ctx.fillRect(0, UI_TOP - 1, c.width, 1);
  ctx.fillRect(UI_RAIL - 1, UI_TOP, 1, H - UI_TOP);
  ctx.globalAlpha = 1;

  dibujarTabs();

  ctx.globalAlpha = a;
  dibujarBotonPlanta();
  for (let i = 0; i < accionesEd.length; i++) {
    const r = rectAccion(i);
    ctx.fillStyle = "#2a323b";
    ctx.fillRect(r.x, r.y, r.w, r.h);
    edTexto(accionesEd[i].texto, r.x + r.w / 2, r.y + r.h / 2, 16, "center", "white");
  }
  for (let i = 0; i < edBotones.length; i++) {
    const r = edRectBoton(i);
    ctx.fillStyle = edBotones[i].id === herramienta ? "#b00" : "#2a323b";
    ctx.fillRect(r.x, r.y, r.w, r.h);
    edTexto(edBotones[i].texto, r.x + r.w / 2, r.y + r.h / 2, 14, "center", "white");
  }
  dibujarBotonSup("Volver");
  ctx.globalAlpha = 1;
}

function dibujarAvisoEditor() {
  if (performance.now() < avisoHasta) {
    ctx.font = "18px sans-serif";
    const ancho = ctx.measureText(aviso).width + 28;
    const cx = UI_RAIL + (c.width - UI_RAIL) / 2;
    ctx.fillStyle = "rgba(0,0,0,0.8)";
    ctx.fillRect(cx - ancho / 2, UI_TOP + 8, ancho, 34);
    edTexto(aviso, cx, UI_TOP + 25, 18, "center", "white");
  }
}

dibujarPantallaVacia = (function (base) {
  return function () {
    if (estado !== "editor") {
      base();
      return;
    }
    const abierto = selector;
    const hastaAviso = avisoHasta;
    selector = null;
    avisoHasta = 0;
    base();
    avisoHasta = hastaAviso;
    dibujarMarcosEditor();
    if (!panelAbierto && herramienta !== "pared" && herramienta !== "bloque" && herramienta !== "suelo") {
      edTexto(ayudasEd[herramienta] || "", 12, c.height - ED_BARRA / 2, 15, "left", "rgba(255,255,255,0.7)");
    }
    selector = abierto;
    if (selector) dibujarSelector();
    dibujarAvisoEditor();
  };
})(dibujarPantallaVacia);

// ----- Controles de PC -----

let modoTactil = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
let ayudaHasta = 0;

addEventListener("pointerdown", e => {
  modoTactil = e.pointerType !== "mouse";
}, true);

// Mirar con el ratón: se captura el cursor al hacer clic en el juego
c.addEventListener("pointerdown", e => {
  if (e.pointerType !== "mouse" || estado !== "juego" || document.pointerLockElement) return;
  if (!c.requestPointerLock) return;
  try {
    const p = c.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (err) {}
});

document.addEventListener("mousemove", e => {
  if (document.pointerLockElement !== c || estado !== "juego" || trans) return;
  jugador.angulo += e.movementX * 0.0025 * sensibilidad / 5;
});

// Si se suelta el ratón (Esc) durante el juego, se pausa
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement && estado === "juego" && !modoTactil) irA("pausa");
});

irA = (function (base) {
  return function (nuevo) {
    if (nuevo !== "juego" && document.pointerLockElement) document.exitPointerLock();
    if (nuevo === "juego" && estado !== "pausa") ayudaHasta = performance.now() + 7000;
    base(nuevo);
  };
})(irA);

// En PC, A y D se desplazan de lado en vez de girar
actualizar = (function (base) {
  return function (dt) {
    if (modoTactil || joy.id !== null) {
      base(dt);
      return;
    }
    const a = teclas["a"];
    const d = teclas["d"];
    teclas["a"] = false;
    teclas["d"] = false;
    joy.dx = (d ? 1 : 0) - (a ? 1 : 0);
    base(dt);
    teclas["a"] = a;
    teclas["d"] = d;
    joy.dx = 0;
  };
})(actualizar);

function dibujarAyudaPC() {
  const texto = "W A S D: moverse · Ratón: mirar · E: usar · Esc: pausa";
  ctx.font = "16px sans-serif";
  const ancho = ctx.measureText(texto).width + 24;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect((c.width - ancho) / 2, c.height - 44, ancho, 30);
  edTexto(texto, c.width / 2, c.height - 29, 16, "center", "white");
}

// En PC no se dibujan los botones ni el joystick táctiles
dibujarJuego = (function (base) {
  return function () {
    if (modoTactil) {
      base();
    } else {
      const joystickReal = dibujarJoystick;
      const controlesReales = controles;
      dibujarJoystick = function () {};
      controles = "joystick";
      base();
      controles = controlesReales;
      dibujarJoystick = joystickReal;
      if (performance.now() < ayudaHasta) dibujarAyudaPC();
    }
  };
})(dibujarJuego);

dibujarBotonUsar = (function (base) {
  return function () {
    if (modoTactil) {
      base();
      return;
    }
    const r = rectUsar();
    edTexto("[E] Usar", c.width / 2, r.y + r.h / 2, 22, "center", "#26c6a2");
  };
})(dibujarBotonUsar);
