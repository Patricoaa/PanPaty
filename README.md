# PanPaty

App web pequeña para llevar una amasandería: inventario, recetas, horneados,
ventas con cobranza y compras. Se usa desde el celular o el computador, y todas
las personas ven los mismos datos.

Cada persona se registra y entra con su cuenta de Google, sin contraseñas nuevas. En Android se instala
desde Chrome y queda con su ícono, como cualquier otra app.

**Estado:** ya funcionan las cinco áreas: Inventario, Recetas, Horneados, Ventas y
Compras.

## Dejarla funcionando (una sola vez)

La base de datos ya está creada en Supabase. Faltan tres cosas:

1. **Google.** En [Google Cloud](https://console.cloud.google.com/auth/clients) crea un proyecto y un cliente de tipo **Web application**. En **Authorized redirect URIs** pon:

   ```
   https://sdfezfrxrnjkxarbixax.supabase.co/auth/v1/callback
   ```

   En **Audience** elige **External** y publica la app; si queda en pruebas, solo entran los correos de prueba.

2. **Supabase.** En [Authentication > Providers > Google](https://supabase.com/dashboard/project/sdfezfrxrnjkxarbixax/auth/providers) activa Google y pega el Client ID y el Client Secret. En [URL Configuration](https://supabase.com/dashboard/project/sdfezfrxrnjkxarbixax/auth/url-configuration) pon `https://patricoaa.github.io/PanPaty/` como **Site URL** y agrega `http://localhost:5173/` en **Redirect URLs**. En **Authentication > Sign In / Providers** deja activada **Allow new users to sign up**, o nadie podrá registrarse.

3. **Publicación.** En [Settings > Pages](https://github.com/Patricoaa/PanPaty/settings/pages) del repositorio elige **GitHub Actions** como origen. Desde ahí, cada cambio que llegue a `main` se publica en <https://patricoaa.github.io/PanPaty/>.

## Registrarse y aceptar a otras personas

La primera persona que toque **Continuar con Google** queda registrada y dentro, así
que entra tú primero apenas publiques la app. Las siguientes se registran igual, pero
no ven nada hasta que alguien de adentro las acepte en **Personas con acceso**, que se abre desde el ícono de persona de arriba. Ahí mismo se
puede quitar a alguien.

## Instalarla en Android

Abre <https://patricoaa.github.io/PanPaty/> en Chrome, toca el menú de tres puntos y
elige **Agregar a la pantalla principal** o **Instalar app**.

El [plan gratis de Supabase](https://supabase.com/pricing) (revisado en diciembre de
2026) incluye 500 MB, pausa el proyecto tras una semana sin uso y **no hace
respaldos automáticos**.

## Compras e inventario

- **Empezar:** en **Inventario** crea cada insumo. Si ya tienes de él, ábrelo y toca **Corregir con conteo** para anotar cuánto hay.
- **Comprar con foto:** en **Compras > Anotar compra** toca **Sacar foto a la boleta**. La app llena los productos, y tú los revisas antes de guardar. Nada se guarda solo.
- **Comprar a mano:** en la misma pantalla pon cuánto compraste en total y cuánto pagaste. Suma al stock y actualiza el costo. Si te equivocaste, borra la compra y anótala de nuevo.
- **Perder:** en **Inventario > Anotar pérdida o merma** elige un insumo o un producto listo para vender y pon cuánto se perdió. Si te equivocas, toca **Deshacer**. Ahí también se anotan otros usos. Lo que gastas al hornear se descuenta solo al anotar el horneado.

### Activar la lectura de boletas (una sola vez)

La foto la lee [Qwen 3.8 27B](https://console.groq.com/docs/model/qwen/qwen3.8-27b), un
modelo abierto (licencia Apache 2.0), en el plan gratis de Groq. Sin este paso, la app
pide anotar la compra a mano.

1. Crea una cuenta en [Groq](https://console.groq.com/keys) y una clave (**Create API Key**).
2. En [Supabase > Edge Functions > Secrets](https://supabase.com/dashboard/project/sdfezfrxrnjkxarbixax/functions/secrets) agrégala con el nombre `GROQ_API_KEY`. Nunca la pongas en el código ni en `.env`, porque el repositorio es público.
3. Publica la función con `npx supabase functions deploy leer-boleta --project-ref sdfezfrxrnjkxarbixax`.

- **Límite:** revisado en diciembre de 2026, el plan gratis permite al menos unas 100 lecturas al día. Al pasarse, la app avisa y no cobra.
- **Privacidad:** la app no guarda la foto. Groq [no la conserva por defecto](https://console.groq.com/docs/your-data), pero puede guardar registros hasta 30 días para investigar fallas o abusos. Eso se puede desactivar en **Data Controls**.
- **Si Groq retira el modelo:** pon otro que lea imágenes en el secreto `GROQ_MODELO`, sin cambiar código.

## Recetas y horneados

- **Crear la receta:** en **Recetas > Nueva receta** pon qué lleva una tanda y cuántas unidades salen. Muestra el costo de los insumos y, si pones el precio de venta, cuánto queda por unidad.
- **Hornear:** en **Horneados > Anotar horneado** pon cuántas tandas hiciste y cuántas unidades salieron de verdad. Descuenta los insumos y suma las unidades a **Listo para vender**.
- **Corregir:** si te equivocaste, borra el horneado y anótalo de nuevo. Los insumos vuelven al inventario.

## Ventas y cobranza

- **Vender:** en **Ventas > Anotar venta** elige el producto y cuántas unidades. El precio viene de la receta y se puede cambiar en esa venta. Descuenta las unidades de **Listo para vender**.
- **Vender fiado:** en **¿Te pagó?** elige si pagó una parte o queda debiendo, y quién es el cliente.
- **Cobrar:** en **Ventas > Te deben** toca a la persona y luego **Anotar pago**. El pago cubre primero su venta más antigua.
- **Corregir:** borra la venta o el pago y anótalo de nuevo. Al borrar una venta también se borra lo que se pagó de ella.

## Ganancias

En **Inicio > Cuánto ganaste** se ve lo vendido menos lo que costaron sus insumos, por mes, por año o entre dos fechas. Debajo, aparte, se ven las compras y las mermas de esas fechas. No se guarda: se calcula cada vez, así que corregir una venta o un horneado también corrige la ganancia.

## Qué se guarda

| Área | Tablas | Cómo funciona |
| --- | --- | --- |
| Inventario | `insumos`, `productos`, `movimientos` | El stock es la suma de entradas y salidas. No se guarda aparte, así siempre se puede saber de dónde salió. |
| Recetas | `recetas`, `receta_ingredientes` | Cada receta hace un producto, con su mismo nombre, y dice cuántas unidades rinde. |
| Horneados | `horneados` | Cada horneado saca insumos y suma producto. Guarda el costo de los insumos al anotarlo. |
| Ventas | `clientes`, `ventas`, `venta_lineas`, `pagos` | Lo que deben es el total de la venta menos sus pagos. Un pago que cubre varias ventas guarda una fila por cada una, con el mismo `abono_id`. |
| Compras | `compras`, `compra_lineas` | Cada compra suma insumos y actualiza su costo. |

`miembros` guarda a las personas registradas y si ya fueron aceptadas. Sin estar
aceptado no se ve ni se cambia nada.

### Supuestos por confirmar

- El dinero va en pesos, sin decimales.
- Las cantidades se guardan en gramos, mililitros o unidades.
- El costo de un insumo es el promedio de lo que queda guardado: cada compra se mezcla con el stock que había ese día. Si tienes 10 kg a $1.000 y compras 10 kg a $1.400, queda en $1.200 por kg.
- Lo que ya tenías antes de usar la app toma el costo de la primera compra. Lo recibido gratis no cambia el costo.
- El costo es lo que se pagó en total, con IVA. Si una factura muestra los productos sin IVA, la lectura se lo suma cuando así cuadra con el total. Otros impuestos, como el anticipo de IVA de la harina, no se reparten: la app avisa que el total no cuadra.
- Lo que se hornea se cuenta y se vende por unidad. Cada formato de distinto tamaño va como su propia receta.
- Se aceptan pagos parciales, y un pago no puede ser mayor que la deuda.
- Una venta que queda debiendo necesita un cliente; una pagada, no.
- Una venta se puede guardar aunque no alcancen las unidades. La app avisa y el producto queda bajo cero hasta anotar el horneado que falta.
- El costo de una receta son solo sus insumos, sin gas, luz ni trabajo.
- La ganancia cuenta las ventas el día en que se hicieron, aunque falte cobrarlas.
- Cada unidad vendida cuesta lo que costó en el último horneado anterior a la venta. Si no hay, vale el siguiente, y si nunca se horneó, la receta con los costos de hoy.
- La ganancia no resta gas, luz, arriendo ni trabajo. Las compras y las mermas del período se muestran aparte y no la cambian.
- Lo que se perdió incluye los horneados de los que no salió nada. Un insumo perdido vale su costo promedio de hoy.
- Cambiar una receta no altera los horneados ya anotados. Una receta con horneados no se puede borrar.
- Un horneado se puede guardar aunque no alcancen los insumos, porque el pan ya se hizo. La app avisa y el insumo queda bajo cero hasta anotar la compra que falta.
- Una salida anotada a mano no puede ser mayor que el stock que muestra la app; si hay más, se corrige con un conteo.
- La unidad de un insumo no se puede cambiar después de crearlo.
- Todas las personas aceptadas pueden ver y cambiar todo, y aceptar a otras.
- La app necesita internet para guardar.

## Por qué esta tecnología

- **React, TypeScript y Vite:** muy usados y documentados, así que es fácil encontrar ayuda. TypeScript avisa de errores antes de usar la app.
- **Supabase:** da la base de datos y el inicio de sesión ya hechos, sin que haya que programar ni mantener un servidor propio.
- **CSS normal:** la app es pequeña y no necesita una biblioteca de diseño. Las reglas para que sea fácil de leer y usar están en [docs/diseno.md](docs/diseno.md).

## Para desarrollar

Necesitas [Node.js](https://nodejs.org) 22.22 o más nuevo. Ejecuta `npm install` una
vez y luego `npm run dev`. Ojo: usa la misma base de datos que la app publicada.

- `npm test` prueba la base de datos y sus permisos, sin necesitar Supabase.
- Los cambios a la base de datos van en un archivo nuevo dentro de `supabase/migrations/`.
- La lectura de boletas está en `supabase/functions/leer-boleta/`. No se publica sola: hay que volver a ejecutar el paso 3 de arriba.
- `npm run build` revisa los tipos y deja la app lista para publicar en `dist/`.
- El menú sale de `src/areas.tsx`. Las rutas de cada área están en `src/App.tsx`.
