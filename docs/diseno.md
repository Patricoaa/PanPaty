# Diseño de PanPaty

La app la usa una persona mayor con poca costumbre de usar aplicaciones. Cada
pantalla debe poder leerse sin acercar el teléfono y entenderse sin que alguien la
explique. Los valores están al inicio de `src/estilos.css`.

## La idea

En los barrios de Chile, el pan amasado se anuncia con un cartel pintado a mano:
«Hay pan amasado». La app toma su forma de ese cartel: el título de
Inicio va pintado igual, y el resumen dice **Hay pan** y cuánto queda, o **No hay pan**.

De ahí sale todo lo demás: colores planos de pintura, letras gruesas de letrero,
franjas de lado a lado y esquinas rectas. No hay tarjetas redondeadas, sombras suaves
ni degradados. La única sombra es la del letrero de Inicio.

## Reglas

1. **El color dice una sola cosa.** Azul es para actuar. Amarillo marca dónde estás y qué elegiste. Rojo es para errores y para borrar. Siempre va con un texto, un ícono o una forma, nunca solo.
2. **Nada de letra chica.** El texto normal mide 19 px y el secundario, 16,6 px. Solo el menú de abajo baja de eso, para que quepan los seis nombres. Los tamaños van en `rem`, así crecen si el teléfono tiene la letra agrandada.
3. **Todo lo que se toca mide al menos 57 px de alto.**
4. **Las opciones están a la vista.** Hasta cinco se muestran como botones; con más, en una lista.
5. **Cada acción responde.** Al guardar o borrar aparece bajo el título una franja verde que se queda ahí, sin contar segundos.
6. **Se puede corregir.** Todo lo que no se puede deshacer pregunta antes, y la salida segura va primero.
7. **Palabras de todos los días.** «Te deben», no «por cobrar». El botón dice lo que hace: «Guardar venta», no «Aceptar».
8. **Un error dice qué pasó y qué hacer.**

## Color

Todos los textos tienen un contraste de 7:1 o más (nivel AAA de WCAG).

| Nombre | Valor | Uso |
| --- | --- | --- |
| `--azul` | `#15397f` | Botones, enlaces, menú y líneas |
| `--amarillo` | `#ffc81e` | Letrero de cada pantalla, opción elegida y total |
| `--celeste` | `#e4edfa` | Franja que agrupa campos |
| `--rojo` | `#97141a` | Errores y borrar |
| `--verde` | `#0b5a37` | Algo quedó guardado |
| `--aviso` | `#8a2a06` | Conviene comprar, queda debiendo |
| `--texto`, `--texto-suave` | `#0e1f45`, `#3d4b69` | Texto principal y secundario |
| `--naranja` | `#e8552b` | Solo la sombra del letrero de Inicio, nunca texto |

## Letra

- **[Londrina Solid](https://fonts.google.com/specimen/Londrina+Solid)** para títulos, botones y cifras. Nació de los letreros pintados en las calles de São Paulo. Es angosta y gruesa, así que se usa de 26 px para arriba.
- **[Andika](https://software.sil.org/andika/)** para todo lo que se lee. SIL la hizo para quienes están aprendiendo a leer: no se confunden la I, la l y el 1, y el cero no lleva una raya por dentro. Solo hay normal (400) y negrita (700).

Las dos vienen dentro de la app, sin pedirlas a otro sitio.

## Dibujos

Las áreas usan siluetas rellenas de cosas de la amasandería: saco de harina, cuaderno,
horno de barro, moneda y canasto. Están en `src/areas.tsx`. El pan, pinchado con
tenedor, está en `src/componentes/Panes.tsx`.

## Piezas

| Pieza | Cuándo usarla |
| --- | --- |
| `Elegir`, `Opciones`, `Lista` | Pedir una opción. `Elegir` decide sola entre botones y lista. |
| `CampoNumero` | Cantidades que se cuentan, con botones de menos y más |
| `CampoCantidad` | Pesos y volúmenes, con su medida |
| `CampoPesos` | Dinero. Pone los puntos al salir del campo. |
| `CampoFecha` | Hoy, ayer u otro día |
| `EscanearBoleta` | Llenar una compra desde una foto. Siempre se revisa antes de guardar. |
| `Confirmar` | Antes de borrar o de algo que no se puede deshacer |
| `MensajeError`, `ErrorCarga`, `Cargando`, `useAvisar` | Contar qué está pasando |
| `Volver` | Arriba de cada pantalla que se abre desde otra |

Botones: el normal es la acción principal, y conviene que haya uno por pantalla.
`secundario` es para el resto, `peligro` para borrar y `enlace` para lo menos usado.

El ícono de persona, arriba a la derecha, abre “Tu cuenta” desde cualquier pantalla. Es el
único dibujo sin nombre a la vista: los demás van siempre con su palabra.

En el celular, los formularios esconden el menú de abajo. Así hay más espacio y no se
pierde lo escrito por un toque sin querer.
