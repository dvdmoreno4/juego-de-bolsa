# Juego de Bolsa

Next.js 15, React 19, Tailwind 4 y Supabase.

## Ejecutar en local

1. `npm install`
2. Crear un proyecto en Supabase y ejecutar `supabase/schema.sql` en su SQL editor.
3. Copiar `.env.example` a `.env.local` y completar las claves de Supabase, `ADMIN_PASSWORD` y `SESSION_SECRET`.
4. `npm run dev`

Pruebas del motor del juego: `npm test`.

## Cómo se juega

- Cada asesor registra su nombre y sus personas en la pestaña Juego. Cada persona empieza con 10,000 USD.
- El juego tiene 5 rondas. En cada una el administrador agrega los eventos o noticias que quiera (al menos 1). Los eventos de una ronda solo se ven cuando el administrador la abre.
- Con la ronda abierta, el asesor registra por cada persona una decisión por activo: Comprar, Vender, Mantener o No hacer nada, con el monto en dólares.
- Se pueden operar las empresas de las noticias de la ronda y de rondas anteriores, más los comodines SPY, GLD y SH (inverso del SPY).
- Vender sin tener acciones abre una venta en corto: gana si el precio baja. El monto se aparta del efectivo como garantía.
- Vender una compra (o comprar de vuelta una venta en corto) cierra toda la posición y congela su rendimiento.
- El administrador busca la empresa de cada noticia en Yahoo Finance: el ticker y el nombre vienen de ahí.
- El administrador fija el precio de compra de cada activo (al cargar la noticia; SPY, GLD y SH en "Precios de compra"). Una ronda no se abre si a uno de sus activos le falta precio.
- Al cerrar la ronda, el administrador escribe cuánto se movió cada activo en %. El precio en el juego es el precio de compra con esos movimientos. SH se mueve al contrario de SPY.
- Las decisiones de una ronda se ejecutan al precio que dejó la ronda anterior. El motor está en `src/lib/game.ts`.

## Acceso

- Asesores: entran sin contraseña a Juego y Ranking.
- Administrador: la pestaña Administrador pide `ADMIN_PASSWORD`. La sesión dura 12 horas.
- Rutas API solo para administrador: envolver el handler con `adminRoute` de `src/lib/api.ts`. Rutas abiertas: `publicRoute`.
