# Work Schedule Monitor — Especificación Técnica

## Objetivo
Sistema personal para monitorear disponibilidad y turnos en `YOUR_SCHEDULE_SITE`, guardar el historial en Supabase, enviar alertas críticas vía ntfy y mostrar todo en una PWA móvil (Next.js + Vercel).

## Stack
- **Monitor (ya existe en raíz):** `monitor.py` en Python 3.12 (librería estándar) ejecutado por `.github/workflows/monitor.yml`.
- **Base de datos:** Supabase (PostgreSQL).
- **Frontend PWA:** Next.js (App Router + Tailwind CSS) dentro de la carpeta `/web`, desplegada en Vercel.
- **Notificaciones:** ntfy (respaldo crítico actual) + Web Push (VAPID) en la PWA.

## Zona horaria
- Work Schedule opera en KST (`UTC+9`).
- Toda fecha límite y cuenta regresiva para el usuario debe mostrarse en hora local de Ecuador (`UTC-5`, America/Guayaquil).

## Fases de desarrollo
1. **Fase 1 (Base de datos + Monitor):**
   - Crear `supabase_schema.sql` con tabla `availability_snapshots` (id, checked_at, registration_open, period_complete, collection_friday, marking_start, marking_end, days_until_deadline, marked_slots, missing_days jsonb).
   - Actualizar `monitor.py` para insertar/actualizar el snapshot en Supabase usando `SUPABASE_PROJECT_URL` y `SUPABASE_SERVICE_KEY` (si están configuradas en `os.environ`).
2. **Fase 2 (PWA en `/web`):**
   - App Next.js tema oscuro móvil-first (estilo dashboard compacto).
   - Tarjeta principal: estado del registro (`ABIERTO` / `CERRADO`), cuenta regresiva al cierre en hora Ecuador, rango del período (`markingStart` - `markingEnd`), total de slots marcados y cuadrícula de días cubiertos vs. faltantes.
   - `manifest.json` e íconos para instalar en Android (Chrome -> Add to Home Screen).
3. **Fase 3 (Web Push + `/calendar`):**
   - Suscripción Web Push en la PWA guardada en Supabase (`push_subscriptions`).
   - Ampliar `monitor.py` para leer turnos pendientes de confirmar en `/calendar`.
