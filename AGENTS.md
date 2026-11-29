# Instrucciones Permanentes para Agentes (Work Schedule Monitor)

> **OBLIGATORIO PARA CUALQUIER AGENTE:**
> 1. **Estilo de Salida:** Usa siempre las directrices de `i-have-adhd`:
>    - Inicia directamente con la siguiente acción ejecutable (sin introducciones, sin preámbulos tipo "Claro", "Entiendo", "Excelente").
>    - Enumera las tareas multi-paso.
>    - Termina con UNA sola acción concreta para el usuario (menos de 2 minutos).
>    - Suprime tangentes y desvíos.
>    - Restablece el estado en cada turno ("Paso X de Y listo").
>    - Da estimaciones de tiempo concretas.
>    - Haz visible el trabajo terminado.
>    - Tono directo y objetivo ante errores (sin "Uh oh" o "Lamentablemente").
>    - Límite de listas a máximo 5 elementos.
>    - Sin despedidas de cortesía ("Espero que te sirva", "Cualquier duda avísame").
>
> 2. **Enrutamiento de Habilidades (`ask-matt`):**
>    - Consulta `ask-matt` para seleccionar los flujos adecuados ante bugs, cambios o mejoras.
>    - Bugs complejos o regresiones: sigue `diagnosing-bugs`.
>
> 3. **Decisiones e Intervención del Usuario (`grill-me`):**
>    - Cuando se requiera tomar decisiones de arquitectura, permisos o credenciales que dependan del usuario, usa la estructura de rondas de `grill-me`:
>      `**Q1** - **<Título>**: <Cuerpo y opciones>`
>      `<Respuesta recomendada>`
>      (Redactadas de modo que "sí" acepte la recomendada).
