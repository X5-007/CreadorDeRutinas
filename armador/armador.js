/* =========================================================================
   ARMADOR DE RUTINAS  (versión simple)
   =========================================================================
   Tres columnas: biblioteca de ejercicios · días de la semana · acciones.

   Qué hace:
   - Publica cada rutina como una página completa y fija, en su propia
     carpeta del repositorio. El link es solo la dirección: sin clave, sin
     "#", sin cifrado. Si el link llega entero, la rutina abre.
   - Sube los GIF de los ejercicios desde tu computadora.
   - Genera las imágenes para compartir.

   Las rutinas viejas (cifradas, con #k=...) se siguen abriendo y editando.
   Al volver a publicarlas quedan en el formato nuevo y SU LINK NO CAMBIA.

   Tus datos de coach salen de coach.js.
   ========================================================================= */

(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const LS = 'cdr_borrador';
  const LS_BIB = 'cdr_biblioteca_extra';
  const LS_LLAVERO = 'cdr_llavero';

  const COACH = (() => {
    const d = (typeof COACH_DATOS !== 'undefined' && COACH_DATOS) || {};
    const w = d.whatsapp || {};
    return {
      nombre: d.nombre || 'Damian Torres',
      rol: d.rol || 'Coach de entrenamiento',
      whatsapp: w.numero || '',
      lada: w.lada || '52',
      mostrar: w.mostrar || '',
    };
  })();

  const SITIO_DEF = (typeof COACH_DATOS !== 'undefined' && COACH_DATOS.sitio)
    || 'https://x5-007.github.io/CreadorDeRutinas';

  /* Nombres que no se pueden usar de código: son carpetas del sitio. */
  const RESERVADOS = ['armador', 'base', 'clips', 'img', 'vista-previa', 'index', '404'];

  const esc = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* Fecha de HOY en tu zona horaria (no en UTC, que adelanta el día de noche). */
  const hoy = () => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };

  const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();

  /* =====================================================================
     RUTINAS VIEJAS (cifradas): solo para poder abrirlas y editarlas
     ===================================================================== */
  const deB64 = (s) => {
    const base = String(s).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(base + '==='.slice((base.length + 3) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  async function descifrar(sobre, claveB64) {
    const clave = await crypto.subtle.importKey('raw', deB64(claveB64), { name: 'AES-GCM' }, false, ['decrypt']);
    const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(sobre.iv) }, clave, deB64(sobre.d));
    return JSON.parse(new TextDecoder().decode(plano));
  }

  /* =====================================================================
     ESTADO
     ===================================================================== */
  const vacio = () => ({
    version: 4,
    alumno: '', slug: '', objetivo: '', paquete: '', vigencia: '',
    actualizado: hoy(), nota: '', sitio: SITIO_DEF, dias: [],
  });

  let R = vacio();
  let diaActivo = 0;
  let filtroGrupo = '';
  let busqueda = '';
  let extras = [];
  let llavero = [];
  /* Código de la rutina que abriste para editar. Sirve para avisarte si
     estás a punto de pisar la rutina de otra alumna. */
  let slugAbierto = '';

  const leerLS = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (e) { return def; } };
  const escribirLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const guardar = () => escribirLS(LS, R);
  const guardarExtras = () => escribirLS(LS_BIB, extras);
  const guardarLlavero = () => escribirLS(LS_LLAVERO, llavero);

  function cargarExtras() {
    extras = leerLS(LS_BIB, []);
    const enArchivo = new Set(EJERCICIOS.map((e) => e.id));
    const antes = extras.length;
    extras = extras.filter((e) => !enArchivo.has(e.id));
    if (extras.length !== antes) guardarExtras();
  }

  function biblioteca() {
    // Los propios pisan a los del archivo si comparten id, nunca se duplican
    const mapa = new Map();
    EJERCICIOS.forEach((e) => mapa.set(e.id, e));
    extras.forEach((e) => mapa.set(e.id, e));
    return Array.from(mapa.values());
  }
  function gruposTodos() {
    const g = GRUPOS.slice();
    extras.forEach((e) => { if (e.grupo && !g.includes(e.grupo)) g.push(e.grupo); });
    return g;
  }
  const porId = (id) => biblioteca().find((e) => e.id === id);

  /* =====================================================================
     UTILIDADES
     ===================================================================== */
  function slugId(txt) {
    return String(txt).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim()
      .replace(/\s+/g, '-').replace(/-+/g, '-');
  }
  function codigo(n) {
    const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    const b = crypto.getRandomValues(new Uint8Array(n));
    let s = '';
    for (let i = 0; i < n; i++) s += abc[b[i] % abc.length];
    return s;
  }
  /* El link es la única "contraseña" de la rutina: por eso es largo y al azar. */
  const slugAuto = () => `r-${codigo(6)}-${codigo(6)}`;

  function fechaLarga(iso) {
    const p = String(iso || '').split('-');
    if (p.length !== 3) return iso || '';
    const m = ['enero','febrero','marzo','abril','mayo','junio','julio',
               'agosto','septiembre','octubre','noviembre','diciembre'][Number(p[1]) - 1];
    return m ? `${Number(p[2])} de ${m} de ${p[0]}` : iso;
  }
  const base = () => (R.sitio || SITIO_DEF).replace(/\/+$/, '');
  const urlRutina = () => `${base()}/${R.slug || 'r-xxxx'}/`;
  const esVideo = (f) => /\.(mp4|webm|mov)$/i.test(f || '');

  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.hidden = true; }, 3400);
  }

  const abrir = (id) => { $('#' + id).hidden = false; };
  const cerrar = (id) => { $('#' + id).hidden = true; };

  /* =====================================================================
     COLUMNA 1 — BIBLIOTECA
     ===================================================================== */
  function pintarFiltros() {
    $('#filtros').innerHTML =
      `<button class="chip${filtroGrupo === '' ? ' on' : ''}" data-g="">Todos</button>` +
      gruposTodos().map((g) => `<button class="chip${filtroGrupo === g ? ' on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('');
  }

  /* La portada (.jpg) es lo más fiable: siempre se ve. Si no hay, se usa el
     propio clip. Si falla, el elemento se quita y queda el "+ GIF" de debajo. */
  function miniatura(e) {
    if (e.poster) return `<img class="mini" src="../clips/${esc(e.poster)}" alt="" loading="lazy" onerror="this.remove()">`;
    if (!e.clip) return '';
    const src = `../clips/${esc(e.clip)}`;
    return esVideo(e.clip)
      ? `<video class="mini" src="${src}" muted loop playsinline autoplay onerror="this.remove()"></video>`
      : `<img class="mini" src="${src}" alt="" loading="lazy" onerror="this.remove()">`;
  }

  function pintarBiblio() {
    const q = busqueda.toLowerCase();
    const lista = biblioteca().filter((e) =>
      (!filtroGrupo || e.grupo === filtroGrupo) &&
      (!q || e.nombre.toLowerCase().includes(q) || e.grupo.toLowerCase().includes(q)));
    const propios = new Set(extras.map((e) => e.id));

    $('#biblioList').innerHTML = lista.length ? lista.map((e) => `
      <div class="ejb" data-id="${esc(e.id)}">
        <button class="ejb__gif${e.clip ? ' lleno' : ''}" data-gif="${esc(e.id)}"
                title="${e.clip ? 'Cambiar el GIF' : 'Añadir GIF desde tu computadora'}" type="button">
          <span class="ejb__gif-mas">+</span><span class="ejb__gif-txt">GIF</span>
          ${miniatura(e)}
        </button>
        <button class="ejb__txt" data-add="${esc(e.id)}" type="button">
          <b>${esc(e.nombre)}${propios.has(e.id) ? '<i class="ejb__tuyo">tuyo</i>' : ''}</b>
          <span>${esc(e.grupo)}</span>
        </button>
        ${propios.has(e.id) ? `<button class="mini-btn mini-btn--del ejb__quitar" data-quitar="${esc(e.id)}" title="Quitar" type="button">✕</button>` : ''}
        <button class="ejb__mas" data-add="${esc(e.id)}" title="Añadir al día" type="button">+</button>
      </div>`).join('')
      : '<p class="vacio">Ningún ejercicio coincide.<br>Créalo con <b>+ Nuevo</b>.</p>';

    const n = extras.length;
    $('#biblioGuardar').hidden = n === 0;
    if (n) {
      $('#extrasCuenta').innerHTML = n === 1
        ? '<b>1 ejercicio tuyo</b> solo está en este navegador.'
        : `<b>${n} ejercicios tuyos</b> solo están en este navegador.`;
    }
  }

  /* =====================================================================
     COLUMNA 2 — DÍAS
     ===================================================================== */
  /* Agrupa solo los ejercicios que van SEGUIDOS del mismo grupo muscular.
     Así mandas tú el orden: dos de cuádriceps, uno de glúteo y otro de
     cuádriceps salen como tres bloques, en ese mismo orden. */
  function agrupar(ejercicios) {
    const bloques = [];
    ejercicios.forEach((ej) => {
      const ultimo = bloques[bloques.length - 1];
      if (ultimo && ultimo.grupo === ej.grupo) ultimo.ejercicios.push(ej);
      else bloques.push({ grupo: ej.grupo, ejercicios: [ej] });
    });
    return bloques;
  }

  function contador(di, ei, campo, etiqueta, clase) {
    const v = R.dias[di].ejercicios[ei][campo] || '';
    return `
      <div class="cont ${clase || ''}">
        <button class="cont__btn" data-paso="${di}:${ei}:${campo}:-1" type="button">−</button>
        <span class="cont__medio">
          <input class="cont__val" data-ej="${di}:${ei}" data-campo="${campo}"
                 value="${esc(v)}" aria-label="${esc(etiqueta)}">
          <span class="cont__et">${esc(etiqueta)}</span>
        </span>
        <button class="cont__btn" data-paso="${di}:${ei}:${campo}:1" type="button">+</button>
      </div>`;
  }

  function pintarDias() {
    const cont = $('#dias');
    $('#diaActivoNombre').textContent = R.dias.length
      ? `Se añade a: ${R.dias[diaActivo] ? (R.dias[diaActivo].nombre || 'Día ' + (diaActivo + 1)) : '—'}`
      : '';

    if (!R.dias.length) {
      cont.innerHTML = '<p class="vacio">Todavía no hay días. Añade el primero abajo.</p>';
      return;
    }

    cont.innerHTML = R.dias.map((dia, i) => {
      const bloques = agrupar(dia.ejercicios || []);
      const cuerpo = bloques.length ? bloques.map((bl) => `
        <div class="bloque-ed">
          <p class="bloque-ed__t">${esc(bl.grupo)}</p>
          ${bl.ejercicios.map((ej) => filaDia(ej, i, (dia.ejercicios || []).indexOf(ej))).join('')}
        </div>`).join('')
        : '<p class="dia-vacio">Elige ejercicios de la izquierda para este día.</p>';

      return `
        <article class="dia-card${i === diaActivo ? ' activo' : ''}">
          <header class="dia-card__cabeza" data-activar="${i}">
            <span class="dia-card__n">${i + 1}</span>
            <span class="dia-card__campos">
              <input class="input" data-campo="nombre" data-dia="${i}" value="${esc(dia.nombre || '')}" placeholder="Lunes">
              <input class="input" data-campo="enfoque" data-dia="${i}" value="${esc(dia.enfoque || '')}" placeholder="Pecho / Tríceps">
            </span>
            <span class="dia-card__tools">
              <button class="mini-btn" data-mover-dia="${i}" data-dir="-1" title="Subir" type="button">↑</button>
              <button class="mini-btn" data-mover-dia="${i}" data-dir="1" title="Bajar" type="button">↓</button>
              <button class="mini-btn mini-btn--del" data-borrar-dia="${i}" title="Eliminar día" type="button">✕</button>
            </span>
          </header>
          <div class="dia-card__cuerpo">${cuerpo}</div>
        </article>`;
    }).join('');
  }

  function filaDia(ej, di, ei) {
    return `
      <div class="ejd">
        <span class="ejd__gif">${miniatura(ej)}</span>
        <div class="ejd__cuerpo">
          <div class="ejd__nombre">${esc(ej.nombre)}</div>
          <div class="contadores">
            ${contador(di, ei, 'series', 'series', 'cont--series')}
            ${contador(di, ei, 'reps', 'reps')}
            ${contador(di, ei, 'descanso', 'descanso')}
          </div>
          <div class="ejd__nota">
            <input class="input" data-ej="${di}:${ei}" data-campo="nota"
                   value="${esc(ej.nota || '')}" placeholder="Nota de técnica (opcional)">
          </div>
        </div>
        <div class="ejd__tools">
          <button class="mini-btn" data-mover-ej="${di}:${ei}" data-dir="-1" title="Subir" type="button">↑</button>
          <button class="mini-btn" data-mover-ej="${di}:${ei}" data-dir="1" title="Bajar" type="button">↓</button>
          <button class="mini-btn mini-btn--del" data-borrar-ej="${di}:${ei}" title="Quitar" type="button">✕</button>
        </div>
      </div>`;
  }

  /* Sube o baja el valor de un campo respetando su formato.
     "8-10" +1 → "9-11"   ·   "90 s" +1 → "1 min"   ·   "3" +1 → "4"      */
  function pasoValor(campo, valor, dir) {
    const v = String(valor || '').trim();

    if (campo === 'descanso') {
      const m = v.match(/^(\d+(?:[.,]\d+)?)\s*(min|m|s|seg)?/i);
      let seg = 60;
      if (m) {
        const n = parseFloat(m[1].replace(',', '.'));
        seg = /^m/i.test(m[2] || '') ? Math.round(n * 60) : Math.round(n);
      }
      seg = Math.max(0, seg + dir * 15);
      if (seg === 0) return '0 s';
      return seg % 60 === 0 && seg >= 60 ? `${seg / 60} min` : `${seg} s`;
    }

    if (!/\d/.test(v)) return dir > 0 ? '1' : v;
    // Sube o baja todos los números que haya: así "10-12" avanza entero
    return v.replace(/\d+/g, (n) => String(Math.max(0, parseInt(n, 10) + dir)));
  }

  /* =====================================================================
     DATOS DE LA RUTINA
     ===================================================================== */
  function datosRutina() {
    return {
      version: 4,
      alumno: R.alumno.trim(), objetivo: R.objetivo.trim(), paquete: R.paquete.trim(),
      vigencia: R.vigencia.trim(), actualizado: R.actualizado, nota: R.nota.trim(),
      coach: COACH,
      dias: R.dias.map((dia) => ({
        nombre: dia.nombre || '', enfoque: dia.enfoque || '',
        bloques: agrupar(dia.ejercicios || []).map((bl) => ({
          grupo: bl.grupo,
          ejercicios: bl.ejercicios.map((ej) => ({
            nombre: ej.nombre, grupo: ej.grupo,
            clip: ej.clip || '', poster: ej.poster || '',
            series: ej.series || '', reps: ej.reps || '',
            descanso: ej.descanso || '', nota: ej.nota || '',
          })),
        })),
      })),
    };
  }

  /* =====================================================================
     LA PÁGINA DE LA ALUMNA
     =====================================================================
     Se arma ENTERA aquí, al publicar: la rutina ya viene escrita en el
     HTML. No hay que descifrar nada ni esperar a ningún archivo de
     JavaScript para ver los ejercicios; si algo falla, lo peor que pasa es
     que los videos no arrancan solos. */

  /* <RENDER> */
  const ICONOS = {
    objetivo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg>',
    calendario: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    paquete: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/></svg>',
    nota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>',
    pesa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 10v4M2.5 9v6M7 8v8M17 8v8M21.5 9v6M20 10v4M7 12h10"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.3A9 9 0 1 0 12 3zm0 16.2a7.2 7.2 0 0 1-3.7-1l-.3-.2-2.7.8.8-2.6-.2-.3A7.2 7.2 0 1 1 12 19.2zm4-5.4c-.2-.1-1.3-.6-1.5-.7-.2-.1-.3-.1-.5.1s-.6.7-.7.9-.3.2-.5.1a5.9 5.9 0 0 1-1.7-1 6.4 6.4 0 0 1-1.2-1.5c-.1-.2 0-.3.1-.4l.3-.4c.1-.1.1-.2.2-.4a.4.4 0 0 0 0-.4c-.1-.1-.5-1.2-.7-1.6s-.4-.4-.5-.4h-.4a.9.9 0 0 0-.6.3 2.6 2.6 0 0 0-.8 2c0 1.2.9 2.3 1 2.5s1.7 2.6 4.2 3.6a5.4 5.4 0 0 0 3.2.2 2.4 2.4 0 0 0 1.5-1.1c.2-.4.2-.7.1-.8s-.2-.1-.4-.2z"/></svg>',
  };

  const esAnimado = (f) => /\.(gif|webp|png|jpe?g)$/i.test(f || '');

  function fechaLargaR(iso) {
    const p = String(iso || '').split('-');
    if (p.length !== 3) return iso || '';
    const m = ['enero','febrero','marzo','abril','mayo','junio','julio',
               'agosto','septiembre','octubre','noviembre','diciembre'][Number(p[1]) - 1];
    return m ? `${Number(p[2])} de ${m} de ${p[0]}` : iso;
  }

  function tarjetaHTML(ej, n) {
    const media = ej.clip
      ? (esAnimado(ej.clip)
          ? `<img src="../clips/${esc(ej.clip)}" alt="" loading="lazy">`
          : `<video class="ej__video" muted loop playsinline preload="none" disablepictureinpicture
                ${ej.poster ? `poster="../clips/${esc(ej.poster)}"` : ''}
                data-src="../clips/${esc(ej.clip)}"></video>`)
      : (ej.poster
          ? `<img src="../clips/${esc(ej.poster)}" alt="" loading="lazy">`
          : `<div class="ej__media--vacio" style="width:100%;height:100%">${ICONOS.pesa}</div>`);

    const datos = [
      ej.series ? `<span class="dato dato--series"><b>${esc(ej.series)}</b><span>series</span></span>` : '',
      ej.reps ? `<span class="dato"><b>${esc(ej.reps)}</b><span>reps</span></span>` : '',
      ej.descanso ? `<span class="dato"><b>${esc(ej.descanso)}</b><span>descanso</span></span>` : '',
    ].filter(Boolean).join('');

    return `
        <article class="ej">
          <div class="ej__media">
            <span class="ej__num">${n}</span>
            ${media}
          </div>
          <div class="ej__cuerpo">
            <h4 class="ej__nombre">${esc(ej.nombre || 'Ejercicio')}</h4>
            ${datos ? `<div class="ej__datos">${datos}</div>` : ''}
            ${ej.nota ? `<div class="ej__nota">${ICONOS.nota}<span>${esc(ej.nota)}</span></div>` : ''}
          </div>
        </article>`;
  }

  function panelHTML(dia, i, totalDias) {
    const bloques = (dia.bloques || []).filter((b) => (b.ejercicios || []).length);
    let n = 0;
    const cuerpo = bloques.map((bl) => `
        <section class="bloque">
          <h3 class="bloque__titulo">${esc(bl.grupo || 'Ejercicios')}</h3>
          <div class="ejercicios">
            ${(bl.ejercicios || []).map((ej) => tarjetaHTML(ej, ++n)).join('')}
          </div>
        </section>`).join('');

    return `
        <section class="dia" data-dia="${i}">
          <div class="caja">
            <header class="dia__cabeza">
              <p class="antetitulo">Día ${i + 1} de ${totalDias}</p>
              <h2>${esc(dia.nombre || 'Día ' + (i + 1))}</h2>
              ${dia.enfoque ? `<p>${esc(dia.enfoque)}</p>` : ''}
            </header>
            ${cuerpo || '<p>Día de descanso.</p>'}
          </div>
        </section>`;
  }

  function cuerpoHTML(d) {
    const coach = d.coach || {};
    const dias = Array.isArray(d.dias) ? d.dias : [];

    const total = dias.reduce((a, dia) =>
      a + (dia.bloques || []).reduce((b, bl) => b + (bl.ejercicios || []).length, 0), 0);
    const resumen = [];
    if (dias.length) resumen.push(`${dias.length} ${dias.length === 1 ? 'día' : 'días'} de entrenamiento`);
    if (total) resumen.push(`${total} ejercicios`);

    const chips = [];
    if (d.objetivo) chips.push({ i: 'objetivo', t: d.objetivo, oro: true });
    if (d.paquete) chips.push({ i: 'paquete', t: d.paquete });
    if (d.vigencia) chips.push({ i: 'calendario', t: d.vigencia });
    if (d.actualizado) chips.push({ i: 'nota', t: 'Actualizada el ' + fechaLargaR(d.actualizado) });

    const num = String(coach.whatsapp || '').replace(/\D/g, '');
    const wa = num
      ? `https://wa.me/${coach.lada || '52'}${num}?text=${encodeURIComponent(`Hola ${coach.nombre || ''}, tengo una duda con mi rutina.`)}`
      : '';

    const tabs = dias.map((dia, i) => `
        <button class="dia-tab${i === 0 ? ' activa' : ''}" data-dia="${i}" type="button">
          <strong>${esc(dia.nombre || 'Día ' + (i + 1))}</strong>
          ${dia.enfoque ? `<span>${esc(dia.enfoque)}</span>` : ''}
        </button>`).join('');

    const paneles = dias.length
      ? dias.map((dia, i) => panelHTML(dia, i, dias.length)).join('')
      : '<div class="caja" style="padding-block:40px"><p>Esta rutina todavía no tiene días cargados.</p></div>';

    return `
<header class="barra" id="barra">
  <div class="caja barra__interior">
    <img class="barra__foto" src="../img/perfil.webp" alt=""
         onerror="this.onerror=null;this.src='../img/perfil.png'">
    <div>
      <div class="barra__nombre" id="coachNombre">${esc(coach.nombre || '')}</div>
      <div class="barra__rol" id="coachRol">${esc(coach.rol || '')}</div>
    </div>
  </div>
</header>

<section class="ficha">
  <div class="caja ficha__interior">
    <p class="antetitulo">Plan de entrenamiento</p>
    <h1 id="alumno">${esc(d.alumno || 'Tu rutina')}</h1>
    <p class="ficha__resumen" id="resumen">${esc(resumen.join(' · '))}</p>
    <div class="ficha__chips" id="chips">${chips.map((c) =>
      `<span class="chip${c.oro ? ' chip--oro' : ''}">${ICONOS[c.i]}${esc(c.t)}</span>`).join('')}</div>
    ${d.nota ? `<div class="nota-coach" id="notaCoach">${ICONOS.nota}<p>${esc(d.nota)}</p></div>` : ''}
  </div>
</section>

${dias.length ? `<nav class="dias" id="dias" aria-label="Días de entrenamiento">
  <div class="caja dias__scroll" id="diasTabs">${tabs}
  </div>
</nav>` : ''}

<div id="diasPaneles">${paneles}
</div>

<footer class="pie">
  <div class="caja">
    <img class="pie__foto" src="../img/perfil.webp" alt=""
         onerror="this.onerror=null;this.src='../img/perfil.png'">
    <strong id="pieNombre">${esc(coach.nombre || '')}</strong>
    <p id="pieRol">${esc(coach.rol || '')}</p>
  </div>
</footer>

${wa ? `<a class="wa-boton" id="waBoton" href="${esc(wa)}">${ICONOS.whatsapp}<span>Dudas con tu rutina</span></a>` : ''}`;
  }
  /* </RENDER> */

  /* Lo único que corre en el teléfono de la alumna: cambiar de día con las
     pestañas y arrancar los videos que se ven. Va dentro de la propia página,
     así que no depende de ningún otro archivo. Sin él, la rutina se lee igual:
     todos los días salen uno debajo del otro. */
  const SCRIPT_ALUMNA = `
(function(){
  var barra=document.getElementById('barra');
  var tabs=document.getElementById('diasTabs');
  var pan=document.getElementById('diasPaneles');
  var menos=false;
  try{menos=window.matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
  function fija(){if(barra)barra.classList.toggle('esta-fija',window.scrollY>8);}
  fija();window.addEventListener('scroll',fija,{passive:true});
  function activar(v){
    if(!v.getAttribute('src'))v.src=v.getAttribute('data-src');
    var p=v.play();
    if(p&&p.then){p.then(function(){v.parentNode.classList.remove('bloqueado');},function(){v.parentNode.classList.add('bloqueado');});}
  }
  var obs=null;
  if('IntersectionObserver' in window&&!menos){
    obs=new IntersectionObserver(function(es){
      es.forEach(function(en){var v=en.target;if(en.isIntersecting)activar(v);else if(!v.paused)v.pause();});
    },{rootMargin:'120px 0px',threshold:0.2});
  }
  function visibles(){
    var vs=document.querySelectorAll('.dia:not([hidden]) .ej__video');
    for(var i=0;i<vs.length;i++){
      if(obs)obs.observe(vs[i]);
      else if(!menos)activar(vs[i]);
      else vs[i].parentNode.classList.add('bloqueado');
    }
  }
  var ps=pan?pan.querySelectorAll('.dia'):[];
  for(var i=1;i<ps.length;i++)ps[i].hidden=true;
  document.documentElement.classList.remove('sin-js');
  if(tabs){
    tabs.addEventListener('click',function(e){
      var b=e.target.closest?e.target.closest('.dia-tab'):null;if(!b)return;
      var idx=b.getAttribute('data-dia');
      var bs=tabs.querySelectorAll('.dia-tab');
      for(var j=0;j<bs.length;j++)bs[j].classList.toggle('activa',bs[j]===b);
      for(var k=0;k<ps.length;k++)ps[k].hidden=ps[k].getAttribute('data-dia')!==idx;
      try{b.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});
          window.scrollTo({top:pan.offsetTop-110,behavior:'smooth'});}catch(x){}
      visibles();
    });
  }
  document.addEventListener('click',function(e){
    var m=e.target.closest?e.target.closest('.ej__media.bloqueado'):null;if(!m)return;
    var v=m.querySelector('video');if(v)activar(v);
  });
  visibles();
})();`;

  const FUENTES = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap';

  /* Página completa de una rutina. `version` es una marca única de cada
     publicación: sirve para saber cuándo GitHub ya muestra la versión nueva. */
  function plantilla(d, extraHead, version) {
    const raiz = base();
    const url = `${raiz}/${R.slug}/`;
    const pila = String(d.alumno || '').trim().split(/\s+/)[0] || '';
    const titulo = pila ? `Rutina de ${pila} — ${COACH.nombre}` : `Tu rutina — ${COACH.nombre}`;
    const desc = 'Tu plan día por día, con video de cada ejercicio. Ábrelo desde el link que te mandaron.';
    const json = JSON.stringify(d).replace(/</g, '\\u003c');

    return `<!DOCTYPE html>
<html lang="es" class="sin-js">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#171512">
<meta name="robots" content="noindex, nofollow">
<meta name="version-rutina" content="${esc(version || '')}">

<!-- Vista previa al compartir por WhatsApp -->
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(COACH.nombre)} — ${esc(COACH.rol)}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(raiz)}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(titulo)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(raiz)}/og.jpg">
${extraHead || ''}
<link rel="icon" href="../img/perfil.png">
<style>.sin-js #dias{display:none!important}</style>
<link rel="stylesheet" href="../base/rutina.css">
<!-- Las fuentes cargan sin bloquear: si tardan o no llegan, se lee igual -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FUENTES}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="${FUENTES}"></noscript>
</head>
<body>
${cuerpoHTML(d)}

<script type="application/json" id="datos">${json}</script>
<script>${SCRIPT_ALUMNA}</script>
</body>
</html>
`;
  }

  /* Arma el ejercicios.js completo: lo del archivo más lo que añadiste. */
  function archivoBiblioteca() {
    const todos = biblioteca(), grupos = gruposTodos();
    const linea = (e) => `  { id: ${JSON.stringify(e.id)}, nombre: ${JSON.stringify(e.nombre)}, `
      + `grupo: ${JSON.stringify(e.grupo)}, clip: ${JSON.stringify(e.clip || '')}`
      + (e.poster ? `, poster: ${JSON.stringify(e.poster)}` : '') + ' },';
    return `/* =========================================================================
   BIBLIOTECA DE EJERCICIOS
   =========================================================================
   La lista de la que eliges al armar una rutina. Puedes añadir ejercicios
   desde el armador (botón "+ Nuevo") y sus GIF desde la miniatura.

   id      -> identificador único, en minúsculas y con guiones. No lo repitas.
   nombre  -> como se ve en la rutina del alumno.
   grupo   -> tiene que ser uno de los de GRUPOS (abajo).
   clip    -> archivo dentro de clips/ (GIF, MP4 o WebM). "" si aún no lo tienes.
   poster  -> imagen que se ve antes de que cargue el video (opcional).

   Generado desde el armador el ${new Date().toLocaleDateString('es-MX')}.
   ========================================================================= */

const GRUPOS = [
${grupos.map((g) => `  ${JSON.stringify(g)},`).join('\n')}
];

const EJERCICIOS = [
${todos.map(linea).join('\n')}
];
`;
  }

  /* =====================================================================
     GIF DESDE TU COMPUTADORA
     ===================================================================== */
  let gifDestino = null;   // id del ejercicio que espera archivo

  // Saca el primer fotograma para usarlo de portada del video
  function portadaDe(file, url) {
    return new Promise((res) => {
      const lienzo = document.createElement('canvas');
      const pintar = (fuente, w, h) => {
        const lado = Math.min(w, h) || 480;
        lienzo.width = lienzo.height = Math.min(640, lado);
        const ctx = lienzo.getContext('2d');
        const escala = Math.max(lienzo.width / w, lienzo.height / h);
        ctx.drawImage(fuente, (lienzo.width - w * escala) / 2, (lienzo.height - h * escala) / 2,
                      w * escala, h * escala);
        lienzo.toBlob((b) => res(b), 'image/jpeg', 0.82);
      };
      if (/^video\//.test(file.type)) {
        const v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
        v.onloadeddata = () => { v.currentTime = Math.min(0.4, (v.duration || 1) / 3); };
        v.onseeked = () => pintar(v, v.videoWidth, v.videoHeight);
        v.onerror = () => res(null);
        setTimeout(() => res(null), 8000);
      } else {
        const i = new Image();
        i.onload = () => pintar(i, i.naturalWidth, i.naturalHeight);
        i.onerror = () => res(null);
        i.src = url;
      }
    });
  }

  async function subirGif(file) {
    const ej = porId(gifDestino);
    if (!ej) { toast('Elige primero el ejercicio: pulsa su miniatura'); return; }

    const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [, 'mp4'])[1].toLowerCase();
    const permitidas = ['gif', 'mp4', 'webm', 'mov', 'webp'];
    if (!permitidas.includes(ext)) { toast('Usa un GIF, un MP4 o un WebM'); return; }

    const mb = file.size / 1048576;
    if (mb > 8) { toast(`Ese archivo pesa ${mb.toFixed(1)} MB. Comprímelo a menos de 8 MB.`); return; }
    if (mb > 3) toast(`Pesa ${mb.toFixed(1)} MB: a tu alumno le costará datos. Mejor por debajo de 1 MB.`);

    const boton = $(`[data-gif="${CSS.escape(ej.id)}"]`);
    if (boton) boton.classList.add('subiendo');

    const antes = { clip: ej.clip, poster: ej.poster };
    try {
      const nombreClip = `${ej.id}.${ext === 'mov' ? 'mp4' : ext}`;
      const url = URL.createObjectURL(file);
      const portada = await portadaDe(file, url);
      URL.revokeObjectURL(url);

      if (!Publicador.hayToken()) {
        toast('Conecta GitHub para subir GIF (botón de arriba a la derecha)');
        return;
      }

      const archivos = [{ ruta: `clips/${nombreClip}`, base64: await Publicador.archivoABase64(file) }];
      let nombrePortada = '';
      if (portada) {
        nombrePortada = `${ej.id}.jpg`;
        archivos.push({ ruta: `clips/${nombrePortada}`, base64: Publicador.aBase64(await portada.arrayBuffer()) });
      }

      // ej apunta al ejercicio real, venga del archivo o de los tuyos
      ej.clip = nombreClip;
      ej.poster = nombrePortada;

      // La biblioteca actualizada viaja con el clip: así el cambio queda en el
      // repositorio y no se pierde al recargar.
      archivos.push({ ruta: 'ejercicios.js', base64: Publicador.textoABase64(archivoBiblioteca()) });
      await Publicador.subirVarios(archivos, `Clip de ${ej.nombre}`);

      extras = [];          // ya están todos dentro de ejercicios.js
      guardarExtras();

      // Los días que ya usan ese ejercicio también se actualizan
      R.dias.forEach((d) => (d.ejercicios || []).forEach((x) => {
        if (x.id === ej.id) { x.clip = nombreClip; x.poster = nombrePortada; }
      }));
      guardar();

      pintarBiblio(); pintarDias();
      toast(`GIF de "${ej.nombre}" subido`);
    } catch (e) {
      console.error('[GIF]', e);
      ej.clip = antes.clip; ej.poster = antes.poster;   // que no quede apuntando a un archivo que no existe
      toast('No se pudo subir: ' + (e.message || e));
    } finally {
      const b2 = $(`[data-gif="${CSS.escape(ej.id)}"]`);
      if (b2) b2.classList.remove('subiendo');
    }
  }

  /* =====================================================================
     PUBLICAR
     ===================================================================== */
  function pintarPasos(pasos) {
    $('#pubProgreso').innerHTML = pasos.map((p) => `
      <div class="paso ${p.estado}">
        <span class="paso__marca">${p.estado === 'listo' ? '✓' : p.estado === 'falla' ? '✕' : p.n}</span>
        <span>${esc(p.txt)}</span>
      </div>`).join('');
  }

  function listoParaPublicar() {
    if (!Publicador.hayToken()) {
      toast('Primero conecta GitHub con el botón de arriba a la derecha');
      abrir('modalToken');
      return false;
    }
    return true;
  }

  /* Evita pisar la rutina de otra alumna.
     Pasaba así: abrías el armador, el borrador seguía siendo el de la alumna
     anterior (mismo código), le cambiabas el nombre a la nueva y al publicar
     se sobrescribía la carpeta de la primera. Ahora, si ese código ya está
     publicado y no lo abriste tú para editarlo, te lo pregunta. */
  async function confirmarCodigo() {
    if (slugAbierto === R.slug) return true;
    const mio = llavero.find((x) => x.slug === R.slug);
    if (mio && norm(mio.alumno) === norm(R.alumno)) return true;

    const existe = await Publicador.shaDe(`${R.slug}/index.html`);
    if (!existe) return true;

    return confirm(
      `Ojo: ya hay una rutina publicada en el código ${R.slug} y no la abriste para editarla.\n\n`
      + `Si sigues, la REEMPLAZAS con la de ${R.alumno}. Si era de otra alumna, ella dejará de ver la suya.\n\n`
      + `Para empezar una rutina distinta usa «Usar como base para otra alumna» o «Rutina nueva».\n\n`
      + `¿Reemplazar de todos modos?`);
  }

  /* GitHub tarda en publicar. Esto espera a que la página en línea ya sea la
     versión que acabas de subir (no solo "que responda"). */
  async function esperarVersion(url, marca, msMax) {
    const fin = Date.now() + (msMax || 120000);
    while (Date.now() < fin) {
      try {
        const r = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' });
        if (r.ok && (await r.text()).includes(marca)) return true;
      } catch (e) {}
      await new Promise((res) => setTimeout(res, 3000));
    }
    return false;
  }

  async function publicar() {
    if (!validar()) return;
    if (!listoParaPublicar()) return;

    let seguir = false;
    try { seguir = await confirmarCodigo(); }
    catch (e) { toast(e.message || 'No se pudo comprobar el código'); return; }
    if (!seguir) return;

    const pasos = [
      { n: 1, txt: 'Preparando la rutina', estado: 'haciendo' },
      { n: 2, txt: 'Subiendo al repositorio', estado: '' },
      { n: 3, txt: 'Esperando a que GitHub la publique', estado: '' },
    ];
    $('#pubTitulo').textContent = 'Publicando…';
    $('#pubResultado').innerHTML = '';
    pintarPasos(pasos);
    abrir('modalPublicar');

    try {
      const version = Date.now().toString(36);
      const html = plantilla(datosRutina(), '', version);
      pasos[0].estado = 'listo'; pasos[1].estado = 'haciendo'; pintarPasos(pasos);

      const archivos = [{ ruta: `${R.slug}/index.html`, base64: Publicador.textoABase64(html) }];
      if (extras.length) {
        archivos.push({ ruta: 'ejercicios.js', base64: Publicador.textoABase64(archivoBiblioteca()) });
      }
      await Publicador.subirVarios(archivos, `Rutina de ${R.alumno || 'alumno'}`);

      // Si la biblioteca ya quedó en el archivo, se limpia la copia local
      if (extras.length) { extras = []; guardarExtras(); pintarBiblio(); }

      pasos[1].estado = 'listo'; pasos[2].estado = 'haciendo'; pintarPasos(pasos);

      slugAbierto = R.slug;
      recordarEnLlavero();
      const enLinea = await esperarVersion(`${base()}/${R.slug}/`, `content="${version}"`, 120000);
      pasos[2].estado = enLinea ? 'listo' : 'falla';
      pintarPasos(pasos);

      $('#pubTitulo').textContent = enLinea ? 'Rutina publicada' : 'Subida, publicándose';
      $('#pubResultado').innerHTML = `
        <div class="resultado-ok">
          <strong>${enLinea ? 'Ya puedes mandarle el link.' : 'GitHub está tardando más de lo normal; el link se actualizará en unos minutos.'}</strong>
          <code>${esc(urlRutina())}</code>
          <div class="modal__acciones" style="margin:0">
            <button class="btn btn--primary" id="pubWa" type="button">Copiar mensaje de WhatsApp</button>
            <button class="btn btn--fantasma" id="pubLink" type="button">Copiar solo el link</button>
          </div>
        </div>`;
      $('#pubWa').addEventListener('click', copiarMensajeWa);
      $('#pubLink').addEventListener('click', () => copiar(urlRutina(), 'Link copiado'));

      pintarLink();
    } catch (e) {
      console.error('[Publicar]', e);
      pasos.forEach((p) => { if (p.estado === 'haciendo') p.estado = 'falla'; });
      pintarPasos(pasos);
      $('#pubTitulo').textContent = 'No se pudo publicar';
      $('#pubResultado').innerHTML = `
        <div class="peligro">
          <strong>${esc(e.message || e)}</strong>
          <p>Si el token caducó, genera otro y vuelve a conectarlo desde el botón de la barra.
             También puedes descargar el archivo y subirlo a mano desde «Sin conexión a GitHub».</p>
        </div>`;
    }
  }

  function recordarEnLlavero() {
    const i = llavero.findIndex((x) => x.slug === R.slug);
    const entrada = { slug: R.slug, alumno: R.alumno, fecha: R.actualizado, sitio: R.sitio };
    if (i >= 0) llavero[i] = entrada; else llavero.unshift(entrada);
    llavero = llavero.slice(0, 200);
    guardarLlavero();
  }

  /* =====================================================================
     CARGAR UNA RUTINA
     ===================================================================== */
  function pintarListaRutinas() {
    if (!llavero.length) {
      $('#listaRutinas').innerHTML = '<p class="vacio">Todavía no has publicado ninguna rutina desde este navegador.<br>'
        + 'Puedes abrir una con «Abrir desde link».</p>';
      return;
    }
    $('#listaRutinas').innerHTML = llavero.map((x, i) => `
      <div class="rut-item">
        <button class="rut-item__txt" data-abrir="${i}" type="button">
          <b>${esc(x.alumno || x.slug)}</b>
          <span>${esc(x.slug)} · ${esc(fechaLarga(x.fecha))}</span>
        </button>
        <div class="rut-acc">
          <button class="mini-btn mini-btn--del" data-borrarpub="${i}" title="Borrar del servidor" type="button">✕</button>
        </div>
      </div>`).join('');
  }

  async function abrirDelLlavero(i) {
    const x = llavero[i];
    if (!x) return;
    cerrar('modalCargar');
    toast('Abriendo ' + (x.alumno || x.slug) + '…');
    // Las rutinas viejas guardaron su clave; las nuevas no la necesitan.
    const url = `${(x.sitio || SITIO_DEF).replace(/\/+$/, '')}/${x.slug}/` + (x.clave ? `#k=${x.clave}` : '');
    await importarDesdeLink(url);
  }

  /* Lee los datos de la página publicada: planos en las nuevas, cifrados
     (y con clave en el link) en las viejas. */
  async function leerDatos(html, clave) {
    const m = html.match(/<script type="application\/json" id="datos">([\s\S]*?)<\/script>/);
    if (!m) throw new Error('sin datos');
    const sobre = JSON.parse(m[1]);
    if (Array.isArray(sobre.dias)) return sobre;
    if (!clave) throw new Error('cifrada');
    return descifrar(sobre, clave);
  }

  async function importarDesdeLink(url) {
    let u;
    try { u = new URL(String(url).trim()); } catch (e) { toast('Ese no parece un link válido'); return; }
    const k = new URLSearchParams(u.hash.replace(/^#/, '')).get('k');

    const tramos = u.pathname.split('/').filter(Boolean).filter((t) => t !== 'index.html');
    const carpeta = u.origin + '/' + tramos.join('/') + '/';
    try {
      const resp = await fetch(carpeta + 'index.html?t=' + Date.now(), { cache: 'no-store' });
      if (!resp.ok) throw new Error(resp.status);
      const datos = await leerDatos(await resp.text(), k);
      const slug = tramos[tramos.length - 1];
      const esReal = u.protocol === 'https:' && !/^(localhost|127\.|\[?::1)/.test(u.hostname);
      const sitio = esReal
        ? u.origin + (tramos.length > 1 ? '/' + tramos.slice(0, -1).join('/') : '')
        : (R.sitio || SITIO_DEF);
      cargarEnEditor(datos, { slug, sitio });
      toast(`Rutina de ${R.alumno || 'alumno'} cargada`);
    } catch (e) {
      toast(e && e.message === 'cifrada'
        ? 'Esa rutina es de la versión anterior: pega el link completo, con la parte del #'
        : 'No se pudo leer esa rutina. Revisa que el link esté completo.');
    }
  }

  function cargarEnEditor(d, extra) {
    R = Object.assign(vacio(), {
      alumno: d.alumno || '', objetivo: d.objetivo || '', paquete: d.paquete || '',
      vigencia: d.vigencia || '', actualizado: d.actualizado || hoy(), nota: d.nota || '',
      slug: (extra && extra.slug) || '',
      sitio: (extra && extra.sitio) || SITIO_DEF,
      dias: (d.dias || []).map((dia) => ({
        nombre: dia.nombre || '', enfoque: dia.enfoque || '',
        ejercicios: (dia.bloques || []).reduce((a, bl) => a.concat(bl.ejercicios || []), []),
      })),
    });
    slugAbierto = R.slug;      // la abriste para editarla: publicar la actualiza, no la pisa
    diaActivo = 0;
    pintarTodo();
    guardar();
  }

  async function borrarPublicada(i) {
    const x = llavero[i];
    if (!x || !listoParaPublicar()) return;
    const quien = x.alumno || x.slug;

    if (!confirm(`Borrar del servidor la rutina de ${quien}.\n\n`
      + `Esto NO se puede deshacer: su link dará error 404.\n\n¿Sigo?`)) return;
    if ((prompt(`Para confirmar, escribe BORRAR`) || '').trim().toUpperCase() !== 'BORRAR') {
      toast('Cancelado, no se borró nada');
      return;
    }

    toast(`Borrando la rutina de ${quien}…`);
    try {
      await Publicador.borrar(`${x.slug}/index.html`, `Eliminar la rutina de ${quien}`);
      llavero.splice(i, 1);
      guardarLlavero();
      pintarListaRutinas();
      toast(`Rutina de ${quien} borrada. Su link ya da 404.`);
    } catch (e) {
      console.error('[Borrar]', e);
      alert(`No se pudo borrar:\n\n${e.message || e}`);
    }
  }

  /* =====================================================================
     VALIDAR, VISTA PREVIA, DESCARGAS
     ===================================================================== */
  function validar() {
    if (!R.alumno.trim()) { toast('Ponle el nombre del alumno'); $('#fichaAlumno').open = true; $('#fAlumno').focus(); return false; }
    if (!R.dias.length) { toast('Añade al menos un día'); return false; }
    if (!R.slug) { R.slug = slugAuto(); $('#fSlug').value = R.slug; }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(R.slug) || RESERVADOS.includes(R.slug)) {
      toast('El código solo puede llevar letras minúsculas, números y guiones (y no puede ser "' + RESERVADOS.join('", "') + '")');
      $('#fichaAlumno').open = true; $('#fSlug').focus();
      return false;
    }
    pintarLink();
    guardar();
    return true;
  }

  function descargar(nombre, texto, tipo) {
    const blob = new Blob([texto], { type: tipo + ';charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function vistaPrevia() {
    if (!validar()) return;
    const extra = `<base href="${new URL('../vista-previa/', location.href).href}">`;
    const w = window.open('', '_blank');
    if (!w) { toast('Tu navegador bloqueó la ventana emergente'); return; }
    w.document.open(); w.document.write(plantilla(datosRutina(), extra, 'previa')); w.document.close();
  }

  async function copiar(texto, ok) {
    try { await navigator.clipboard.writeText(texto); toast(ok); }
    catch (e) { prompt('Copia este texto:', texto); }
  }
  function textoWa(alumno, link) {
    const pila = String(alumno || '').trim().split(/\s+/)[0] || 'crack';
    return `Hola ${pila}, aquí está tu rutina 💪\n`
      + `Está dividida por días y cada ejercicio trae su video.\n\n${link}\n\n`
      + `Cualquier duda me escribes.`;
  }
  function copiarMensajeWa() {
    copiar(textoWa(R.alumno, urlRutina()), 'Mensaje copiado, pégalo en WhatsApp');
  }

  const pintarLink = () => {
    $('#linkFinal').textContent = urlRutina();
    $('#railLink').hidden = !R.slug;
    $('#avisoCodigo').textContent = R.slug ? '' : 'se genera solo';
  };

  /* =====================================================================
     IMÁGENES
     ===================================================================== */
  let imgs = [];
  async function generarImagenes() {
    if (!validar()) return;
    if (typeof RutinaImagenes === 'undefined') { toast('No se pudo cargar el generador'); return; }
    const btn = $('#btnImagenes');
    const original = btn.textContent;
    btn.disabled = true; btn.textContent = 'Generando…';
    try {
      imgs.forEach((i) => URL.revokeObjectURL(i.url));
      imgs = await RutinaImagenes.generar(datosRutina(), { rutaClips: '../clips/' });
      $('#imgCuenta').textContent = `${imgs.length} ${imgs.length === 1 ? 'imagen' : 'imágenes'}`;
      $('#btnBajarTodas').hidden = false;
      $('#imgGrid').innerHTML = imgs.map((im, i) => `
        <figure class="img-card">
          <img src="${im.url}" alt="${esc(im.etiqueta)}" loading="lazy">
          <figcaption>
            <span>${esc(im.etiqueta)}</span>
            <button class="btn btn--mini" data-bajar="${i}" type="button">Descargar</button>
          </figcaption>
        </figure>`).join('');
      abrir('modalImg');
    } catch (e) {
      console.error('[Imágenes]', e);
      $('#imgCuenta').textContent = '';
      $('#btnBajarTodas').hidden = true;
      $('#imgGrid').innerHTML = `
        <div class="img-error">
          <strong>No se pudieron generar las imágenes</strong>
          <p>${esc((e && e.message) ? e.message : String(e))}</p>
          <p class="hint">Si no se entiende, abre la consola con <b>F12</b> y mándame lo que salga en rojo.</p>
        </div>`;
      abrir('modalImg');
    } finally { btn.disabled = false; btn.textContent = original; }
  }

  /* =====================================================================
     EVENTOS
     ===================================================================== */
  const campos = {
    fAlumno: 'alumno', fSlug: 'slug', fObjetivo: 'objetivo', fPaquete: 'paquete',
    fVigencia: 'vigencia', fFecha: 'actualizado', fNota: 'nota',
  };
  Object.keys(campos).forEach((id) => {
    $('#' + id).addEventListener('input', (e) => {
      R[campos[id]] = id === 'fSlug' ? e.target.value.trim().toLowerCase() : e.target.value;
      if (id === 'fAlumno') $('#resumenAlumno').textContent = R.alumno.trim() || 'Datos del alumno';
      pintarLink(); guardar();
    });
  });

  $('#btnSlug').addEventListener('click', () => {
    if (llavero.some((x) => x.slug === R.slug)
      && !confirm('Esta rutina ya está publicada con este código.\n\n'
        + 'Si lo cambias se publicará con un link NUEVO; la publicada se queda como está.\n¿Seguro?')) return;
    R.slug = slugAuto(); slugAbierto = ''; $('#fSlug').value = R.slug; pintarLink(); guardar();
  });

  $('#buscar').addEventListener('input', (e) => { busqueda = e.target.value; pintarBiblio(); });
  $('#filtros').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    filtroGrupo = b.dataset.g; pintarFiltros(); pintarBiblio();
  });

  $('#biblioList').addEventListener('click', (e) => {
    const gif = e.target.closest('[data-gif]');
    if (gif) { gifDestino = gif.dataset.gif; $('#fileClip').value = ''; $('#fileClip').click(); return; }

    const quitar = e.target.closest('[data-quitar]');
    if (quitar) {
      const id = quitar.dataset.quitar;
      const ej = extras.find((x) => x.id === id);
      if (!confirm(`¿Quitar "${ej ? ej.nombre : id}" de la biblioteca?\n\nLas rutinas que ya lo usan no se tocan.`)) return;
      extras = extras.filter((x) => x.id !== id);
      guardarExtras(); pintarFiltros(); pintarBiblio();
      return;
    }

    const add = e.target.closest('[data-add]');
    if (!add) return;
    if (!R.dias.length) { toast('Primero añade un día'); return; }
    const b = porId(add.dataset.add); if (!b) return;
    R.dias[diaActivo].ejercicios.push({
      id: b.id, nombre: b.nombre, grupo: b.grupo,
      clip: b.clip || '', poster: b.poster || '',
      series: '3', reps: '10-12', descanso: '60 s', nota: '',
    });
    pintarDias(); guardar();
    toast(`${b.nombre} → ${R.dias[diaActivo].nombre || 'Día ' + (diaActivo + 1)}`);
  });

  $('#fileClip').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) subirGif(f);
  });

  $('#btnDia').addEventListener('click', () => {
    const n = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
    R.dias.push({ nombre: n[R.dias.length] || 'Día ' + (R.dias.length + 1), enfoque: '', ejercicios: [] });
    diaActivo = R.dias.length - 1;
    pintarDias(); pintarBiblio(); guardar();
  });

  $('#dias').addEventListener('click', (e) => {
    const paso = e.target.closest('[data-paso]');
    if (paso) {
      const [di, ei, campo, dir] = paso.dataset.paso.split(':');
      const ej = R.dias[+di].ejercicios[+ei];
      ej[campo] = pasoValor(campo, ej[campo], Number(dir));
      const input = $(`[data-ej="${di}:${ei}"][data-campo="${campo}"]`);
      if (input) input.value = ej[campo];
      guardar();
      return;
    }
    const movD = e.target.closest('[data-mover-dia]');
    const delD = e.target.closest('[data-borrar-dia]');
    const movE = e.target.closest('[data-mover-ej]');
    const delE = e.target.closest('[data-borrar-ej]');
    const act = e.target.closest('[data-activar]');

    if (movD) {
      const i = +movD.dataset.moverDia, j = i + Number(movD.dataset.dir);
      if (j < 0 || j >= R.dias.length) return;
      [R.dias[i], R.dias[j]] = [R.dias[j], R.dias[i]];
      if (diaActivo === i) diaActivo = j; else if (diaActivo === j) diaActivo = i;
      pintarDias(); guardar(); return;
    }
    if (delD) {
      const i = +delD.dataset.borrarDia;
      if (!confirm(`¿Eliminar ${R.dias[i].nombre || 'este día'} y sus ejercicios?`)) return;
      R.dias.splice(i, 1);
      diaActivo = Math.max(0, Math.min(diaActivo, R.dias.length - 1));
      pintarDias(); pintarBiblio(); guardar(); return;
    }
    if (movE) {
      // Se mueve por todo el día, cruzando grupos musculares si hace falta
      const [di, ei] = movE.dataset.moverEj.split(':').map(Number);
      const lista = R.dias[di].ejercicios;
      const destino = ei + Number(movE.dataset.dir);
      if (destino < 0 || destino >= lista.length) return;
      [lista[ei], lista[destino]] = [lista[destino], lista[ei]];
      pintarDias(); guardar(); return;
    }
    if (delE) {
      const [di, ei] = delE.dataset.borrarEj.split(':').map(Number);
      R.dias[di].ejercicios.splice(ei, 1);
      pintarDias(); guardar(); return;
    }
    if (act) { diaActivo = +act.dataset.activar; pintarDias(); pintarBiblio(); }
  });

  $('#dias').addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.ej) {
      const [di, ei] = t.dataset.ej.split(':').map(Number);
      R.dias[di].ejercicios[ei][t.dataset.campo] = t.value;
      guardar();
    } else if (t.dataset.dia !== undefined && t.dataset.campo) {
      R.dias[+t.dataset.dia][t.dataset.campo] = t.value;
      guardar();
      if (t.dataset.campo === 'nombre') pintarDias.nombreTimer = (clearTimeout(pintarDias.nombreTimer),
        setTimeout(() => { $('#diaActivoNombre').textContent =
          `Se añade a: ${R.dias[diaActivo].nombre || 'Día ' + (diaActivo + 1)}`; }, 300));
    }
  });

  // --- Acciones del rail ---
  $('#btnPublicar').addEventListener('click', publicar);
  $('#btnVista').addEventListener('click', vistaPrevia);
  $('#btnImagenes').addEventListener('click', generarImagenes);
  $('#btnCopiarLink').addEventListener('click', () => {
    if (!validar()) return; copiar(urlRutina(), 'Link copiado');
  });
  $('#btnWa').addEventListener('click', () => {
    if (!validar()) return; copiarMensajeWa();
  });
  $('#btnCargar').addEventListener('click', () => { pintarListaRutinas(); abrir('modalCargar'); });
  $('#listaRutinas').addEventListener('click', (e) => {
    const del = e.target.closest('[data-borrarpub]');
    if (del) { borrarPublicada(+del.dataset.borrarpub); return; }
    const b = e.target.closest('[data-abrir]');
    if (b) abrirDelLlavero(+b.dataset.abrir);
  });

  $('#btnNueva').addEventListener('click', () => {
    if (!confirm('¿Empezar una rutina nueva? El borrador actual se pierde si no lo has publicado.')) return;
    R = vacio(); R.slug = slugAuto(); slugAbierto = ''; diaActivo = 0;
    pintarTodo(); guardar();
    toast('Listo para una rutina nueva');
  });

  /* Para la segunda alumna en adelante: copia los días y ejercicios, pero con
     código y link propios. La rutina de la primera no se toca. */
  $('#btnDuplicar').addEventListener('click', () => {
    if (!R.dias.length) { toast('Primero arma o abre una rutina para usarla de base'); return; }
    if (!confirm('Se copian los días y ejercicios para una alumna nueva, con su propio link.\n'
      + 'La rutina actual no se toca.\n\n¿Continuar?')) return;
    R.slug = slugAuto(); slugAbierto = '';
    R.alumno = ''; R.objetivo = ''; R.nota = ''; R.actualizado = hoy();
    pintarTodo(); guardar();
    $('#fichaAlumno').open = true; $('#fAlumno').focus();
    toast('Copia lista. Ponle el nombre de la nueva alumna.');
  });

  // --- Sin conexión ---
  $('#btnExportar').addEventListener('click', () => {
    if (!validar()) return;
    $('#mRuta').textContent = R.slug;
    abrir('modal');
  });
  $('#btnFileHtml').addEventListener('click', () => {
    descargar('index.html', plantilla(datosRutina(), '', Date.now().toString(36)), 'text/html');
  });
  $('#btnImportarLink').addEventListener('click', () => {
    const url = prompt('Pega el link del alumno:');
    if (url) importarDesdeLink(url);
  });

  // --- Biblioteca: nuevo ejercicio ---
  $('#btnNuevoEj').addEventListener('click', () => {
    const sel = $('#nvGrupo');
    sel.innerHTML = gruposTodos().map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('')
      + '<option value="__otro">Otro grupo nuevo…</option>';
    if (filtroGrupo) sel.value = filtroGrupo;
    $('#nvGrupoOtroCampo').hidden = true;
    $('#nvNombre').value = ''; $('#nvGrupoOtro').value = '';
    abrir('modalEj'); $('#nvNombre').focus();
  });
  $('#nvGrupo').addEventListener('change', (e) => {
    const otro = e.target.value === '__otro';
    $('#nvGrupoOtroCampo').hidden = !otro;
    if (otro) $('#nvGrupoOtro').focus();
  });
  $('#nvGuardar').addEventListener('click', () => {
    const nombre = $('#nvNombre').value.trim();
    if (!nombre) { toast('Ponle nombre al ejercicio'); $('#nvNombre').focus(); return; }
    let grupo = $('#nvGrupo').value;
    if (grupo === '__otro') {
      grupo = $('#nvGrupoOtro').value.trim();
      if (!grupo) { toast('Escribe el nombre del grupo'); $('#nvGrupoOtro').focus(); return; }
    }
    let id = slugId(nombre);
    if (!id) { toast('Ese nombre no sirve para generar un identificador'); return; }
    if (biblioteca().some((e) => e.id === id)) {
      if (!confirm(`Ya existe un ejercicio con el identificador "${id}".\n¿Guardarlo igual con un sufijo?`)) return;
      let i = 2;
      while (biblioteca().some((e) => e.id === `${id}-${i}`)) i++;
      id = `${id}-${i}`;
    }
    extras.push({ id, nombre, grupo, clip: '', poster: '' });
    guardarExtras();
    cerrar('modalEj');
    filtroGrupo = ''; busqueda = ''; $('#buscar').value = '';
    pintarFiltros(); pintarBiblio();
    toast(`"${nombre}" añadido a ${grupo}. Pulsa su miniatura para subirle el GIF.`);
  });

  $('#btnBajarBiblio').addEventListener('click', async () => {
    if (Publicador.hayToken()) {
      try {
        await Publicador.subir('ejercicios.js', Publicador.textoABase64(archivoBiblioteca()), 'Actualizar biblioteca de ejercicios');
        extras = []; guardarExtras(); pintarBiblio();
        toast('Biblioteca guardada en el repositorio');
      } catch (e) { toast('No se pudo guardar: ' + (e.message || e)); }
    } else {
      abrir('modalBib');
    }
  });
  $('#btnFileBib').addEventListener('click', () => descargar('ejercicios.js', archivoBiblioteca(), 'text/javascript'));

  // --- Imágenes: descargas ---
  const bajarImg = (im) => {
    const a = document.createElement('a');
    a.href = im.url; a.download = im.archivo;
    document.body.appendChild(a); a.click(); a.remove();
  };
  $('#imgGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bajar]');
    if (b) bajarImg(imgs[+b.dataset.bajar]);
  });
  $('#btnBajarTodas').addEventListener('click', () => {
    imgs.forEach((im, i) => setTimeout(() => bajarImg(im), i * 400));
    toast('Descargando ' + imgs.length + ' imágenes');
  });

  // --- Tema claro / oscuro ---
  const LS_TEMA = 'cdr_tema';
  function aplicarTema(t) {
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem(LS_TEMA, t); } catch (e) {}
  }
  $('#btnTema').addEventListener('click', () => {
    aplicarTema(document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro');
  });

  // --- Token ---
  $('#estadoRepo').addEventListener('click', () => {
    const r = Publicador.detectarRepo();
    $('#tokRepo').textContent = r.repo || 'CreadorDeRutinas';
    $('#fToken').value = '';
    abrir('modalToken');
  });
  $('#btnGuardarToken').addEventListener('click', async () => {
    const t = $('#fToken').value.trim();
    if (!t) { toast('Pega el token'); return; }
    Publicador.guardarToken(t);
    await comprobarConexion(true);
    if (Publicador.hayToken()) cerrar('modalToken');
  });
  $('#btnQuitarToken').addEventListener('click', () => {
    Publicador.guardarToken('');
    comprobarConexion();
    toast('Desconectado de GitHub');
  });

  async function comprobarConexion(avisar) {
    const el = $('#estadoRepo');
    const txt = el.querySelector('.estado__txt');
    el.classList.remove('ok', 'mal');
    if (!Publicador.configurable()) { txt.textContent = 'Local (sin publicar)'; return; }
    if (!Publicador.hayToken()) { txt.textContent = 'Conectar GitHub'; el.classList.add('mal'); return; }
    txt.textContent = 'Comprobando…';
    try {
      const info = await Publicador.verificar();
      el.classList.add('ok');
      txt.textContent = info.nombre;
      if (avisar) toast('Conectado a ' + info.nombre);
    } catch (e) {
      el.classList.add('mal');
      txt.textContent = 'Revisar conexión';
      if (avisar) toast(e.message || 'No se pudo conectar');
    }
  }

  // --- Cierre de modales ---
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-cerrar]');
    if (x) cerrar(x.dataset.cerrar);
    if (e.target.classList && e.target.classList.contains('modal')) e.target.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $$('.modal').forEach((m) => { m.hidden = true; });
  });

  /* =====================================================================
     PEGAR RUTINA EN TEXTO
     =====================================================================
     Lee la rutina tal como la escribe el coach:

       Lunes                              <- el día
       Glúteo / Cuádriceps / Abductor     <- el enfoque
       --Gluteos                          <- el grupo muscular
       Peso Muerto Rumano 4 8 - 12 3min   <- nombre, series, reps, descanso

     Lo que va después de "#" se ignora, para que pueda dejar sus notas. */

  const DIAS_SEMANA = [
    ['lunes', 'Lunes'], ['martes', 'Martes'], ['miercoles', 'Miércoles'],
    ['jueves', 'Jueves'], ['viernes', 'Viernes'], ['sabado', 'Sábado'],
    ['domingo', 'Domingo'],
  ];

  const sinTildes = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const claveTxt = (t) => sinTildes(t).replace(/[^a-z0-9]+/g, ' ').trim();
  /* Los grupos se comparan en singular: "Gluteos" encuentra "Glúteo". */
  const claveGrupo = (t) => claveTxt(t).split(' ').map((p) => p.replace(/es$|s$/, '')).join(' ');
  /* Y los nombres también, para que "Tricep" encuentre "Tríceps". */
  const claveSing = (t) => claveTxt(t).split(' ')
    .map((p) => (p.length > 3 ? p.replace(/es$|s$/, '') : p)).join(' ');

  function resolverGrupo(txt) {
    if (!txt) return '';
    const g = claveGrupo(txt);
    return gruposTodos().find((x) => claveGrupo(x) === g) || txt.trim();
  }

  /* Busca el ejercicio en la biblioteca. Primero por nombre exacto; si no,
     por contenido, y solo cuando no haya duda de cuál es. */
  function buscarEj(nombre, grupo) {
    const k = claveTxt(nombre);
    if (!k) return null;
    const lista = biblioteca();
    const exacto = lista.filter((e) => claveTxt(e.nombre) === k);
    let cand = exacto;
    if (!cand.length) {
      const ks = claveSing(nombre);
      cand = lista.filter((e) => claveSing(e.nombre) === ks);
    }
    if (!cand.length && k.length >= 5) {
      cand = lista.filter((e) => {
        const ke = claveTxt(e.nombre);
        return ke.includes(k) || k.includes(ke);
      });
    }
    if (cand.length > 1 && grupo) {
      const g = claveGrupo(grupo);
      const mismo = cand.filter((e) => claveGrupo(e.grupo) === g);
      if (mismo.length) cand = mismo;
    }
    if (cand.length > 1 && !exacto.length) return null;  // ambiguo: mejor crearlo
    return cand[0] || null;
  }

  const limpiaReps = (t) => String(t).replace(/\s*[-–—]\s*/g, '-').replace(/\s+/g, ' ').trim();

  function limpiaDescanso(t) {
    const m = String(t).trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
    if (!m) return String(t).trim();
    let u = sinTildes(m[2]).replace(/\./g, '').trim();
    if (/^(min|minuto|minutos|m)$/.test(u)) u = 'min';
    else if (/^(s|seg|segs|segundo|segundos)$/.test(u)) u = 's';
    else if (!u) u = 's';
    return `${m[1].replace(',', '.')} ${u}`;
  }

  /* Devuelve { nombre, series, reps, descanso } o null si la línea no es
     un ejercicio con números. */
  function leerLineaEj(l) {
    const unidad = '(?:min|minutos?|mins?|m|s|segs?|segundos?)';
    let m = l.match(new RegExp(`^(.*?)\\s+(\\d{1,2})\\s+(.+?)\\s+(\\d+(?:[.,]\\d+)?\\s*${unidad}\\.?)$`, 'i'));
    if (m) return { nombre: m[1], series: m[2], reps: limpiaReps(m[3]), descanso: limpiaDescanso(m[4]) };

    // nombre  series x reps  [descanso]
    m = l.match(new RegExp(`^(.*?)\\s+(\\d{1,2})\\s*[x×]\\s*(\\d+(?:\\s*[-–a]\\s*\\d+)?)\\s*(?:[·/,]\\s*)?(\\d+(?:[.,]\\d+)?\\s*${unidad}\\.?)?$`, 'i'));
    if (m) return { nombre: m[1], series: m[2], reps: limpiaReps(m[3]), descanso: m[4] ? limpiaDescanso(m[4]) : '60 s' };

    // nombre  series  reps   (sin descanso)
    m = l.match(/^(.*?)\s+(\d{1,2})\s+(\d+(?:\s*[-–a]\s*\d+)?)$/);
    if (m) return { nombre: m[1], series: m[2], reps: limpiaReps(m[3]), descanso: '60 s' };

    return null;
  }

  function leerPegado(texto) {
    const dias = [];
    const avisos = [];
    let dia = null, grupoTxt = '', esperaEnfoque = false;
    let hallados = 0, nuevos = 0;

    const nuevoDia = (nombre) => {
      dia = { nombre, enfoque: '', ejercicios: [] };
      dias.push(dia);
      grupoTxt = '';
    };

    String(texto).split(/\r?\n/).forEach((cruda) => {
      const l = cruda.split('#')[0].replace(/\s+/g, ' ').trim();
      if (!l) return;

      // ¿Es un día?
      const plano = sinTildes(l).replace(/[:.;,\-–—]+$/, '').trim();
      const dw = DIAS_SEMANA.find(([k]) => plano === k || plano === 'dia ' + k);
      if (dw || /^dia\s*\d+$/.test(plano)) {
        nuevoDia(dw ? dw[1] : l.replace(/[:.;,]+$/, ''));
        esperaEnfoque = true;
        return;
      }

      // ¿Es un grupo muscular?
      if (/^(-{2,}|[•·*])/.test(l)) {
        grupoTxt = l.replace(/^(-{2,}|[•·*])\s*/, '').replace(/[:]+$/, '').trim();
        esperaEnfoque = false;
        return;
      }

      const datos = leerLineaEj(l);

      // ¿Es la línea del enfoque? (justo debajo del día y sin números)
      if (!datos && esperaEnfoque && dia) {
        dia.enfoque = l.replace(/[:]+$/, '').trim();
        esperaEnfoque = false;
        return;
      }
      esperaEnfoque = false;

      if (!dia) nuevoDia('Día 1');

      const nombre = (datos ? datos.nombre : l).trim();
      if (!nombre) return;
      const grupo = resolverGrupo(grupoTxt);
      const enBiblio = buscarEj(nombre, grupoTxt);
      if (enBiblio) hallados++; else nuevos++;

      dia.ejercicios.push({
        id: enBiblio ? enBiblio.id : slugId(nombre) || slugId('ej ' + codigo(4)),
        nombre: enBiblio ? enBiblio.nombre : nombre,
        grupo: enBiblio ? enBiblio.grupo : (grupo || 'Sin grupo'),
        clip: enBiblio ? (enBiblio.clip || '') : '',
        poster: enBiblio ? (enBiblio.poster || '') : '',
        series: datos ? datos.series : '3',
        reps: datos ? datos.reps : '10-12',
        descanso: datos ? datos.descanso : '60 s',
        nota: '',
        _nuevo: !enBiblio,
        _sinNumeros: !datos,
      });
    });

    dias.forEach((d) => {
      if (!d.ejercicios.length) avisos.push(`${d.nombre} se quedó sin ejercicios.`);
    });
    if (!dias.length) avisos.push('No encontré ningún día. Empieza cada bloque con el nombre del día (Lunes, Martes…).');

    return { dias, avisos, hallados, nuevos };
  }

  let pegadoActual = null;

  function pintarPegado() {
    const txt = $('#pegarTexto').value;
    const vista = $('#pegarVista');
    const resumen = $('#pegarResumen');
    const btn = $('#btnAplicarPegado');

    if (!txt.trim()) {
      pegadoActual = null;
      vista.innerHTML = '<p class="vacio">Pega el texto y aquí verás cómo queda.</p>';
      resumen.textContent = '';
      btn.disabled = true;
      return;
    }

    const r = leerPegado(txt);
    pegadoActual = r;

    let html = '';
    r.dias.forEach((d) => {
      html += `<p class="pv-dia">${esc(d.nombre)}</p>`;
      if (d.enfoque) html += `<p class="pv-enfoque">${esc(d.enfoque)}</p>`;
      agrupar(d.ejercicios).forEach((b) => {
        html += `<p class="pv-grupo">${esc(b.grupo || 'Sin grupo')}</p>`;
        b.ejercicios.forEach((ej) => {
          html += `<div class="pv-ej"><b>${esc(ej.nombre)}`
            + (ej._nuevo ? '<i class="pv-nuevo">nuevo</i>' : '')
            + `</b><span>${esc(ej.series)} × ${esc(ej.reps)} · ${esc(ej.descanso)}</span></div>`;
        });
      });
    });
    r.avisos.forEach((a) => { html += `<p class="pv-aviso">${esc(a)}</p>`; });
    vista.innerHTML = html || '<p class="vacio">No entendí nada de ese texto.</p>';

    const total = r.hallados + r.nuevos;
    const partes = [];
    partes.push(`${r.dias.length} ${r.dias.length === 1 ? 'día' : 'días'}`);
    partes.push(`${total} ${total === 1 ? 'ejercicio' : 'ejercicios'}`);
    if (r.nuevos) partes.push(`${r.nuevos} sin GIF todavía`);
    resumen.textContent = total ? partes.join(' · ') : '';
    btn.disabled = !total;
  }

  function aplicarPegado() {
    const r = pegadoActual;
    if (!r || !r.dias.length) return;

    const yaHay = R.dias.reduce((n, d) => n + d.ejercicios.length, 0);
    if (yaHay && !confirm(`Esto reemplaza lo que ya tienes armado (${R.dias.length} `
      + `${R.dias.length === 1 ? 'día' : 'días'}, ${yaHay} ejercicios).\n¿Lo cambio por la rutina pegada?`)) return;

    // Los ejercicios que no estaban en la biblioteca se guardan para poder
    // reusarlos y subirles el GIF después.
    let creados = 0;
    if ($('#pegarCrear').checked) {
      r.dias.forEach((d) => d.ejercicios.forEach((ej) => {
        if (!ej._nuevo) return;
        if (biblioteca().some((e) => e.id === ej.id)) return;
        extras.push({ id: ej.id, nombre: ej.nombre, grupo: ej.grupo, clip: '', poster: '' });
        creados++;
      }));
      if (creados) { guardarExtras(); pintarFiltros(); }
    }

    R.dias = r.dias.map((d) => ({
      nombre: d.nombre,
      enfoque: d.enfoque,
      ejercicios: d.ejercicios.map((ej) => ({
        id: ej.id, nombre: ej.nombre, grupo: ej.grupo,
        clip: ej.clip, poster: ej.poster,
        series: ej.series, reps: ej.reps, descanso: ej.descanso, nota: '',
      })),
    }));
    diaActivo = 0;
    guardar();
    cerrar('modalPegar');
    pintarTodo();
    toast(creados
      ? `Rutina montada. ${creados} ${creados === 1 ? 'ejercicio nuevo está' : 'ejercicios nuevos están'} en la biblioteca, súbeles su GIF.`
      : 'Rutina montada. Revísala y publícala.');
  }

  $('#btnPegar').addEventListener('click', () => {
    abrir('modalPegar');
    pintarPegado();
    $('#pegarTexto').focus();
  });
  let pegarT;
  $('#pegarTexto').addEventListener('input', () => {
    clearTimeout(pegarT);
    pegarT = setTimeout(pintarPegado, 220);
  });
  $('#btnAplicarPegado').addEventListener('click', aplicarPegado);

  /* =====================================================================
     ARRANQUE
     ===================================================================== */
  function pintarTodo() {
    $('#fAlumno').value = R.alumno;
    $('#fSlug').value = R.slug;
    $('#fObjetivo').value = R.objetivo;
    $('#fPaquete').value = R.paquete;
    $('#fVigencia').value = R.vigencia;
    $('#fFecha').value = R.actualizado;
    $('#fNota').value = R.nota;
    $('#resumenAlumno').textContent = R.alumno.trim() || 'Datos del alumno';
    pintarFiltros(); pintarBiblio(); pintarDias(); pintarLink();
  }

  (function inicio() {
    // Arranca en oscuro, que es como se pidió; el interruptor guarda la elección.
    let tema = 'oscuro';
    try { tema = localStorage.getItem(LS_TEMA) || 'oscuro'; } catch (e) {}
    document.documentElement.dataset.tema = tema;

    $('#barRol').textContent = `${COACH.nombre} · uso interno`;
    cargarExtras();
    llavero = leerLS(LS_LLAVERO, []);
    R = Object.assign(vacio(), leerLS(LS, {}));
    delete R.clave;                       // las claves ya no existen
    if (!R.slug) R.slug = slugAuto();
    guardar();
    pintarTodo();
    comprobarConexion();
  })();
})();
