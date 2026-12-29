# Juego de Bolsa

Next.js 15, React 19, Tailwind 4 y Supabase.

## Ejecutar en local

1. `npm install`
2. Crear un proyecto en Supabase y ejecutar `supabase/schema.sql` en su SQL editor.
3. Copiar `.env.example` a `.env.local` y completar las claves de Supabase, `ADMIN_PASSWORD` y `SESSION_SECRET`.
4. `npm run dev`

## Acceso

- Asesores: entran sin contraseña a Juego y Ranking.
- Administrador: la pestaña Administrador pide `ADMIN_PASSWORD`. La sesión dura 12 horas.
- Rutas API solo para administrador: envolver el handler con `adminRoute` de `src/lib/api.ts`. Rutas abiertas: `publicRoute`.
