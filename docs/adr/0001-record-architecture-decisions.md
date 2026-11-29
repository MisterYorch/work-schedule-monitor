# ADR 0001: Adopción de ADRs y Protocolo de Relevo Multi-Agente

- **Estado:** Aceptado
- **Fecha:** 2026-11-17
- **Autores / Agentes:** Antigravity / MisterYorch

---

## 1. Contexto y Planteamiento del Problema
El desarrollo de **Work Schedule Monitor** se realiza mediante sesiones iterativas con múltiples agentes de IA (Claude Code, Gemini, Codex, Cursor, etc.). En este esquema de trabajo, un agente suele completar una tarea y finalizar su turno; posteriormente, el usuario inicia otra sesión con otro agente diciendo frases como *"continuemos donde nos quedamos"*. 

Sin una fuente centralizada y persistente de memoria en el repositorio, los agentes:
1. Pierden tiempo inspeccionando manualmente todo el historial de commits o haciendo preguntas redundantes.
2. Pueden contradecir decisiones de diseño previas.
3. Repiten análisis ya efectuados o intentan rehacer componentes existentes.

---

## 2. Decisión Adoptada
Adoptar un sistema dual de documentación viva en Markdown versionado en Git:
1. **`CURRENT_CONTEXT.md` (Documento de Relevo):** Archivo raíz que actúa como memoria de corto y mediano plazo. Contiene el último estado verificado, la tarea completada recientemente, bloqueos activos y el siguiente paso específico para el próximo agente.
2. **`ROADMAP.md`:** Archivo raíz con la visión global, fases e hitos del proyecto con casillas de verificación.
3. **`docs/adr/` (Architecture Decision Records):** Registro formal e inmutable de decisiones técnicas estructurales (stack, bases de datos, APIs, protocolos de seguridad).

### Regla de Protocolo de Relevo (Handshake):
- **Al iniciar:** Todo agente DEBE leer obligatoriamente `CURRENT_CONTEXT.md` y `ROADMAP.md` antes de escribir código.
- **Al finalizar:** Todo agente DEBE actualizar `CURRENT_CONTEXT.md` con el resumen del trabajo realizado y el siguiente paso concreto.

---

## 3. Consecuencias
### Positivas
- Cero fricción al cambiar de agente o iniciar una nueva sesión: el nuevo agente continúa de forma inmediata y precisa.
- Las decisiones arquitectónicas quedan documentadas con sus razones y alternativas descartadas.
- Trazabilidad completa del proyecto sin depender de la ventana de contexto temporal del chat.

### Negativas / Compromisos
- Requiere disciplina para actualizar `CURRENT_CONTEXT.md` al término de cada intervención.
