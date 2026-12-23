# Diseño de PanPaty

La app la usa una persona mayor con poca costumbre de usar aplicaciones. Cada
pantalla debe poder leerse sin acercar el teléfono y entenderse sin que alguien la
explique. Los valores están al inicio de `src/estilos.css`.

## Reglas

1. **El color dice una sola cosa.** Verde es para actuar. Dorado marca dónde estás y qué elegiste. Rojo es para errores y para borrar. Siempre va con un texto, un ícono o una forma, nunca solo.
2. **Nada de letra chica.** El texto normal mide 19 px y el secundario, 16,6 px. Solo el menú de abajo baja de eso, para que quepan los cinco nombres. Los tamaños van en `rem`, así crecen si el teléfono tiene la letra agrandada.
3. **Todo lo que se toca mide al menos 57 px de alto.**
4. **Las opciones están a la vista.** Hasta cinco se muestran como botones; con más, en una lista.
5. **Cada acción responde.** Al guardar o borrar aparece arriba un aviso verde que se queda ahí, sin contar segundos.
6. **Se puede corregir.** Todo lo que no se puede deshacer pregunta antes, y la salida segura va primero.
7. **Palabras de todos los días.** «Te deben», no «por cobrar». El botón dice lo que hace: «Guardar venta», no «Aceptar».
8. **Un error dice qué pasó y qué hacer.**

## Color

Todos los textos tienen un contraste de 7:1 o más (nivel AAA de WCAG).

| Nombre | Valor | Uso |
| --- | --- | --- |
| `--verde` | `#1f5a41` | Botones, enlaces, marca |
| `--dorado` | `#f2c14e` | Pantalla actual y opción elegida |
| `--rojo` | `#8f1f14` | Errores y borrar |
| `--aviso` | `#703a00` | Falta comprar, queda debiendo |
| `--texto`, `--texto-suave` | `#17211b`, `#45514a` | Texto principal y secundario |
| `--fondo`, `--superficie` | `#f3f5f0`, `#ffffff` | Pantalla, y listas o campos |

## Letra

[Andika](https://software.sil.org/andika/), hecha por SIL para quienes están
aprendiendo a leer. No se confunden la I, la l y el 1, y el cero no lleva una raya
por dentro, que en los precios podría confundir. Viene dentro de la app, sin pedirla
a otro sitio. Solo hay normal (400) y negrita (700).

## Piezas

| Pieza | Cuándo usarla |
| --- | --- |
| `Elegir`, `Opciones`, `Lista` | Pedir una opción. `Elegir` decide sola entre botones y lista. |
| `CampoNumero` | Cantidades que se cuentan, con botones de menos y más |
| `CampoCantidad` | Pesos y volúmenes, con su medida |
| `CampoPesos` | Dinero. Pone los puntos al salir del campo. |
| `CampoFecha` | Hoy, ayer u otro día |
| `Confirmar` | Antes de borrar o de algo que no se puede deshacer |
| `MensajeError`, `ErrorCarga`, `Cargando`, `useAvisar` | Contar qué está pasando |
| `Volver` | Arriba de cada pantalla que se abre desde otra |

Botones: el normal es la acción principal, y conviene que haya uno por pantalla.
`secundario` es para el resto, `peligro` para borrar y `enlace` para lo menos usado.

En el celular, los formularios esconden el menú de abajo. Así hay más espacio y no se
pierde lo escrito por un toque sin querer.
