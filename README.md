# PanPaty

App web pequeña para llevar una amasandería: inventario, recetas, horneados,
ventas con cobranza y compras. Se usa desde el celular o el computador, y todas
las personas ven los mismos datos.

**Estado:** esta es la base. Ya están el menú, el inicio de sesión y la base de
datos. Todavía no se puede anotar nada: cada área se construye por separado.

## Verla en tu computador

Necesitas [Node.js](https://nodejs.org) 22.22 o más nuevo. En la carpeta del proyecto:

```sh
npm install
npm run dev
```

Abre la dirección que aparece como `Local`. Para verla en el celular, conéctalo
al mismo wifi y abre la que aparece como `Network`. Sin los pasos siguientes
puedes recorrer la app, pero no guarda datos.

## Conectar la base de datos (una sola vez)

1. Crea una cuenta y un proyecto en [Supabase](https://supabase.com). El plan gratis alcanza para empezar.
2. En **SQL Editor**, pega todo el contenido de [`supabase/esquema.sql`](supabase/esquema.sql) y presiona **Run**.
3. En **Authentication**, desactiva la opción que permite que gente nueva se registre (**Allow new users to sign up**).
4. En **Authentication > Users**, agrega a cada persona con su correo y una contraseña.
5. Vuelve a **SQL Editor** y dales permiso para ver los datos. Repite este paso cada vez que agregues a alguien, revisando antes que en **Users** solo haya gente tuya:

   ```sql
   insert into public.miembros select id from auth.users on conflict do nothing;
   ```

6. Copia `.env.example` con el nombre `.env.local` y complétalo con la dirección (URL) y la clave **publishable** de tu proyecto. Están en el botón **Connect**. No uses la clave secreta.
7. Detén la app y ejecuta `npm run dev` otra vez. Ahora pedirá correo y contraseña.

Sobre el [plan gratis](https://supabase.com/pricing) (revisado en diciembre de 2026):
incluye 500 MB, pausa el proyecto tras una semana sin uso y **no hace respaldos
automáticos**.

## Qué se guarda

| Área | Tablas | Cómo funciona |
| --- | --- | --- |
| Inventario | `insumos`, `productos`, `movimientos` | El stock es la suma de entradas y salidas. No se guarda aparte, así siempre se puede saber de dónde salió. |
| Recetas | `recetas`, `receta_ingredientes` | Cada receta hace un producto y dice cuántas unidades rinde. |
| Horneados | `horneados` | Cada horneado sacará insumos y sumará producto. Guarda el costo de ese día. |
| Ventas | `clientes`, `ventas`, `venta_lineas`, `pagos` | Lo que deben es el total de la venta menos sus pagos. |
| Compras | `compras`, `compra_lineas` | Cada compra sumará insumos y actualizará su costo. |

`miembros` es la lista de personas con permiso. Sin estar en ella no se ve ni se
cambia nada, aunque se tenga cuenta.

### Supuestos por confirmar

- El dinero va en pesos, sin decimales.
- Las cantidades se guardan en gramos, mililitros o unidades.
- El costo de un insumo es el de la última compra, no un promedio.
- Todas las personas con permiso pueden ver y cambiar todo.
- La app necesita internet para guardar.

## Por qué esta tecnología

- **React, TypeScript y Vite:** muy usados y documentados, así que es fácil encontrar ayuda. TypeScript avisa de errores antes de usar la app.
- **Supabase:** da la base de datos y el inicio de sesión ya hechos, sin que haya que programar ni mantener un servidor propio.
- **CSS normal:** la app es pequeña y no necesita una biblioteca de diseño.

## Para desarrollar

- `npm test` prueba la base de datos y sus permisos, sin necesitar Supabase.
- `npm run build` revisa los tipos y deja la app lista para publicar en `dist/`.
- El menú sale de `src/areas.tsx`. Al construir un área, reemplaza su `PantallaArea` en `src/App.tsx`.
