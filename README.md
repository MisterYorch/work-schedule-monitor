# Work Schedule Monitor 

Monitor personal de disponibilidad y turnos para Work Schedule (`YOUR_SCHEDULE_SITE`), con persistencia histórica, alertas en tiempo real y dashboard móvil (PWA) optimizado para zona horaria de Ecuador (`UTC-5`).

---

## Protocolo Multi-Agente (Para Desarrolladores y Agentes IA)

Este repositorio utiliza un protocolo de relevo continuo para permitir que diferentes agentes (Claude Code, Cursor, Codex, Gemini, etc.) alternen el desarrollo sin perder contexto ni duplicar esfuerzos:

1. **Memoria y Relevo Inmediato:** Revisa el historial de commits y [ROADMAP.md](ROADMAP.md) para conocer el estado exacto donde se quedó el último agente, bloqueos y el siguiente paso a ejecutar.
2. **Plan y Fases:** Consulta [ROADMAP.md](ROADMAP.md) para ver el progreso de las fases de desarrollo.
3. **Decisiones de Arquitectura:** Consulta [docs/adr/](docs/adr/README.md) para entender el porqué de cada decisión técnica.
4. **Regla de Cierre de Sesión:** Antes de entregar el trabajo, el agente en turno **debe actualizar [ROADMAP.md](ROADMAP.md) con el estado del trabajo**.

---

## Stack Tecnológico (Cloudflare Edge)

- **Backend & Cron:** Cloudflare Worker (TypeScript nativo, runtime V8).
- **Ejecución Programada:** Cloudflare Cron Triggers (cada 30 min / 1 h).
- **Base de Datos:** Cloudflare D1 (SQLite en el Edge para historial de snapshots).
- **Alertas Críticas:** `ntfy.sh` (push HTTP prioritario).
- **Frontend:** Dashboard PWA en Cloudflare Pages / Workers Static Assets.
- **Zona Horaria:** KST (`UTC+9`) convertido a Hora de Ecuador (`UTC-5`, America/Guayaquil).

---

## Estructura del Proyecto

```text
├── ROADMAP.md            # Fases del proyecto y lista de tareas
├── SPEC.md               # Especificación funcional original
├── docs/
│   └── adr/              # Architecture Decision Records
│       ├── README.md
│       ├── 0001-record-architecture-decisions.md
│       └── 0002-migrate-to-cloudflare-stack.md
├── monitor.py            # Monitor legacy de fase inicial (Python)
└── .github/workflows/    # Workflow legacy de GitHub Actions
```
