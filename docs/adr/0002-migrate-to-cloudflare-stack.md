# ADR 0002: Migración de Infraestructura a Cloudflare (Workers + D1)

- **Estado:** Aceptado
- **Fecha:** 2026-11-17
- **Autores / Agentes:** Antigravity / MisterYorch

---

## 1. Contexto y Planteamiento del Problema
La arquitectura inicial especificada en `SPEC.md` contemplaba:
- **Ejecución del monitor:** Script en Python 3.12 ejecutado mediante cron de GitHub Actions cada 4 horas.
- **Base de datos:** Supabase PostgreSQL para snapshots de disponibilidad y suscripciones.
- **Frontend PWA:** Next.js desplegado en Vercel.

### Limitaciones de la arquitectura inicial:
1. **Retrasos de cron en GitHub Actions:** Los crons programados en GitHub Actions sufren frecuentemente demoras de entre 15 y 45 minutos debido a colas de runners compartidos, lo cual es inaceptable cuando la ventana de registro de Work Schedule abre de forma sorpresiva o con plazos estrechos.
2. **Pausa por inactividad en Supabase:** En el plan gratuito de Supabase, las bases de datos inactivas por 7 días se pausan automáticamente, requiriendo reactivación manual.
3. **Fragmentación de proveedores:** Manejar GitHub Actions + Supabase + Vercel añade complejidad en tokens, credenciales y monitoreo para un proyecto personal ligero.

---

## 2. Decisión Adoptada
Migrar el 100% de la infraestructura a la plataforma **Cloudflare**:
1. **Ejecución y API:** Cloudflare Workers en TypeScript nativo.
   - Manejador `scheduled`: Disparado puntualmente al segundo mediante Cloudflare Cron Triggers.
   - Manejador `fetch`: Expone endpoints HTTP ligeros para servir datos a la PWA móvil.
2. **Base de Datos:** Cloudflare D1 (SQLite distribuido en el edge).
   - Acceso nativo con latencia casi cero mediante binding `env.DB`.
   - 5 millones de lecturas y 100.000 escrituras diarias en el plan gratuito (muy superior a las necesidades del proyecto).
   - Sin riesgo de pausa por inactividad.
3. **Frontend:** Cloudflare Pages o Workers Static Assets para alojar la PWA (Next.js export o Vite/React).

---

## 3. Consecuencias
### Positivas
- **Puntualidad exacta:** Los Cron Triggers de Cloudflare se ejecutan en el milisegundo programado.
- **Cero costes de mantenimiento:** Todo el stack entra holgadamente en el Free Tier de Cloudflare de forma permanente.
- **Arquitectura unificada:** Un solo proveedor, un solo archivo de configuración (`wrangler.jsonc`), y un solo comando de despliegue (`wrangler deploy`).
- **Rendimiento:** Workers arranca en menos de 5ms en el runtime V8, a diferencia de iniciar máquinas virtuales completas de Ubuntu en GitHub Actions.

### Negativas / Compromisos (Trade-offs)
- **Portabilidad de lenguaje:** Se reescribe la lógica de `monitor.py` (Python) a TypeScript nativo. Dado que son menos de 200 líneas de peticiones HTTP y regex, la complejidad de migración es mínima.
- **Motor SQLite en lugar de Postgres:** D1 usa sintaxis SQLite. Para las consultas requeridas (inserción y lectura de snapshots JSON), SQLite es más que suficiente y más eficiente en recursos.

---

## 4. Impacto en Relevos Multi-Agente
- Nuevas tareas de backend no deben agregar dependencias de Python ni workflows en `.github/workflows/`.
- Cualquier interacción con la base de datos debe redactarse en SQL compatible con SQLite / Cloudflare D1.
