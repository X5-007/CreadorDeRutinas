# Rutinas personalizadas

Armas la rutina, la publicas y le mandas el link a tu alumna por WhatsApp.
Cada alumna tiene **su link propio y ese link no cambia nunca**: editas la
rutina, vuelves a publicar y ella abre el mismo link de siempre y ve lo nuevo.

El link es solo una dirección (`.../r-7k2fm3-x8q4pn/`). **Sin clave, sin `#`,
sin cifrado.** Si el link llega entero, la rutina abre. La rutina viene escrita
dentro de la propia página, así que se ve aunque falle algo más.

---

## Armar y mandar una rutina

1. Abre el armador (guárdalo en favoritos, tiene que ser con `https`):
   `https://x5-007.github.io/CreadorDeRutinas/armador/`
2. Llena los datos de la alumna y arma los días (o usa **Pegar rutina en texto**).
3. **Vista previa** para revisarla.
4. **Publicar**. Espera a que diga «Ya puedes mandarle el link».
5. **Mensaje de WhatsApp** y pégalo en el chat.

**Imágenes para el alumno**: genera la rutina como historias de 1080 × 1920.
Son una foto fija: si cambias la rutina después hay que volver a generarlas.

### Para la segunda alumna en adelante

Abre la rutina de la que quieras copiar (o arma una) y pulsa
**«Usar como base para otra alumna»**. Copia los días y ejercicios, pero con
código y link propios, y deja en blanco el nombre. **La rutina de la primera
no se toca.**

Nunca cambies solo el nombre de una rutina ya publicada y le des a Publicar: eso
sobrescribe la de la alumna anterior. El armador ahora te avisa si lo intentas.

---

## Editar una rutina ya enviada

**Cargar una rutina** → toca el nombre → haz los cambios → **Publicar**.
El link no cambia. No tienes que mandarle nada nuevo.

Si no la ves en la lista (otra computadora, otro navegador): **Sin conexión a
GitHub → Abrir desde link** y pega su link.

---

## Quitarle el acceso a una alumna

En **Cargar una rutina**, el botón **✕** borra su rutina del servidor: su link
da error 404. No tiene vuelta atrás (te pide escribir `BORRAR`).
También puedes borrar su carpeta directamente en github.com.

Ya no existe «pausar»: era lo que obligaba a cambiar claves y lo que podía
dejar links rotos. Lo que la alumna ya haya guardado en su teléfono no se puede
quitar.

---

## Rutinas anteriores (las que tienen `#k=...` en el link)

Siguen abriendo igual. Para pasarlas al formato nuevo, una por una:

1. **Cargar una rutina** → toca su nombre.
2. **Publicar**.

Su link **no cambia**: el que ya tiene sigue funcionando (la parte del `#` se
ignora). Hazlo con calma, de una en una.

---

## Privacidad, en claro

Las rutinas **ya no van cifradas**. Cualquiera con el link puede abrirla (igual
que antes, si la alumna reenviaba su link). Lo nuevo: si el repositorio es
público, cualquiera que lo navegue puede leer las rutinas, con el nombre de la
alumna y su objetivo. Los links son largos y al azar para que no se puedan
adivinar, pero el repositorio sí se puede recorrer.

Si eso te incomoda, tienes dos caminos:
- Poner el repositorio en **privado**. GitHub Pages en repositorios privados
  requiere el plan **Pro**. El sitio sigue abriéndose con el link; lo que se
  oculta es el contenido del repositorio.
- Escribir solo el nombre de pila en «Alumno» y dejar «Objetivo» en blanco.

---

## Conectar con GitHub (una vez)

1. Botón de arriba a la derecha, **Conectar GitHub**.
2. Crea un token *fine-grained* con acceso **solo a este repositorio** y permiso
   **Contents: Read and write**.
3. Pégalo y listo. Se guarda solo en este navegador. Cuando caduque, genera otro.

---

## Biblioteca de ejercicios y GIF

- **+ Nuevo** agrega un ejercicio. **Guardar biblioteca** lo deja en el sitio.
- Pulsa la **miniatura** de un ejercicio para subirle su GIF o MP4
  (ideal menos de 1 MB; arriba de 8 MB no lo acepta).
- Los clips no se cifran ni llevan datos de ninguna alumna.

---

## Qué hay en cada carpeta

| | |
|---|---|
| `armador/` | Tu panel para crear rutinas. Solo tuyo. |
| `ejercicios.js` | La biblioteca de ejercicios. |
| `coach.js` | Tu nombre y WhatsApp. |
| `clips/` | Los videos y sus miniaturas. |
| `base/` | Diseño de la rutina (`rutina.css`) y generador de imágenes. `rutina.js` solo lo usan las rutinas viejas. |
| `og.jpg` | La imagen de la vista previa de WhatsApp. |
| `r-xxxxxx-xxxxxx/` | Una carpeta por alumna: su rutina. |
