# Roadmap del Proyecto — Work Schedule Monitor

Este documento define las fases de desarrollo, hitos de entrega y estado de cada funcionalidad.

---

## Estado Global
- **Fase 0 (Base y Monitor Inicial en Python):** Completada
- **Fase 1 (Protocolo de Contexto Multi-Agente y ADRs):** Completada
- **Fase 2 (Migración a Cloudflare Worker + Base de Datos D1):** Completada
- **Fase 3 (Rediseño Web Telemetría, Atomic Design Artifact & Validación):** Completada
- **Fase 3.5 (Widgets Nativos para Android & APK Release):** Completada
- **Fase 4 (Web Push & Monitoreo de Calendario):** Completada
- **Fase 5 (Rediseño Better UI, Arquitectura en Pestañas & Layout EVA):** Completada

---

## Desglose de Fases

### Fase 0: Monitor Inicial (Python + GitHub Actions) — COMPLETADA
- [x] Implementar login contra la instancia Supabase de Work Schedule (`YOUR_SUPABASE_PROJECT`).
- [x] Extraer cookies de sesión en formato base64 chunked (`sb-YOUR_SUPABASE_PROJECT-auth-token`).
- [x] Parsear payload React Server Component (`_rsc=1`) de `/availability`.
- [x] Calcular cuenta regresiva y fechas en hora Ecuador (`UTC-5`).
- [x] Enviar notificaciones automáticas a `ntfy.sh`.
- [x] Configurar GitHub Actions (`.github/workflows/monitor.yml`).

---

### Fase 1: Arquitectura de Contexto Multi-Agente y ADRs — COMPLETADA
- [x] Diseñar el sistema de contexto persistente para relevo entre agentes (`CURRENT_CONTEXT.md`).
- [x] Crear el directorio `docs/adr/` y definir plantilla estándar.
- [x] Redactar `ADR 0001: Adopción de ADRs y Protocolo de Relevo Multi-Agente`.
- [x] Redactar `ADR 0002: Migración de Infraestructura a Cloudflare (Workers + D1)`.
- [x] Establecer evaluación de riesgos y hoja de ruta para la migración.

---

### Fase 2: Infraestructura Cloudflare (Worker + D1) — COMPLETADA
- [x] Conectar MCP de Cloudflare (Cuenta: `YOUR_EMAIL's Account`).
- [x] Configurar archivos base (`wrangler.jsonc`, `package.json`, `tsconfig.json`).
- [x] Portar `monitor.py` a TypeScript nativo en `src/index.ts`.
- [x] Crear base de datos D1 en Cloudflare (`work-schedule-db`, UUID `YOUR_D1_DATABASE_ID`).
- [x] Ejecutar migración SQL remota en D1 (tablas `availability_snapshots`, `push_subscriptions`).
- [x] Configurar subdominio y activar SSL en `YOUR_WORKER.workers.dev`.
- [x] Desplegar Worker `work-schedule-monitor` en Cloudflare con binding D1 `DB`.
- [x] Activar Cron Trigger en Cloudflare acelerado a cada 2 minutos (`*/2 * * * *`).
- [x] Implementar caché de autenticación de sesión en D1 (`system_cache`) para evitar inicios de sesión constantes en Supabase.
- [x] Diseñar e implementar el modelo de cadencia adaptativa de alertas (anti-spam según tiempo restante de cierre).
- [x] Implementar persistencia en D1 (filtrado de snapshots clones + latido horario).
- [x] Extraer e incrustar la clave pública del frontend de Work Schedule (`WORK_SCHEDULE_PUBLIC_ANON_KEY`), eliminando la necesidad de claves de Supabase.
- [x] Cargar secretos encriptados con `wrangler secret put` (`SCHEDULE_EMAIL`, `SCHEDULE_PASSWORD`, `NTFY_TOPIC`).
- [x] Ejecutar prueba de verificación en `/check` y confirmar primer registro en D1 (`id: 1`).

---

### Fase 3: Rediseño Telemetría, Atomic Design & Validación en Navegador — COMPLETADA
- [x] Aplicar directivas Anti-Slop (`better-ui`, `better-colors`, `better-typography`, `better-accessibility`, `impeccable`): erradicación de orbes borrosos, textos gradientes arcoíris, emojis como iconos e interfaces genéricas.
- [x] Rediseñar interfaz bajo el concepto **Chrono Telemetry / Precision Flight Instrument**:
  - Reloj dual en vivo (KST Seúl vs ECT Ecuador UTC-5).
  - Cronómetro cuádruple en pods cóncavos con números tabulares (`JetBrains Mono`, `tabular-nums`).
  - Malla semanal de cobertura con chips de estado (`OK` vs `VACÍO`).
  - Micro-interacción háptica con `active:scale-[0.96]` en 150ms.
  - Iconografía vectorial SVG pura (1.5px/2px).
- [x] Crear y guardar el Atomic Design System como **Deska Artifact**: `artifact_c1709e12b96c49f79cccfab37f71de4d` ([docs/atomic-design-system.html](docs/atomic-design-system.html)).
- [x] Desplegar a producción en `https://YOUR_WORKER.workers.dev`.
- [x] Validar de extremo a extremo con Agent Browser (`deska_runtime`): interacción de botón `Verificar Ahora` ejecutada, persistiendo snapshot `#6` en D1 en tiempo real.
- [x] Implementar arquitectura de PTO (Paid Time Off): tabla D1 `pto_ranges`, endpoints `/pto`, chips visuales índigo ` PTO` en la Malla Semanal y descuento en el conteo de días laborales requeridos.

---

### Fase 3.5: Widgets Nativos para Teléfono Android — COMPLETADA
- [x] Diseñar e implementar el endpoint de telemetría de widgets `GET /api/widget` y `POST /api/widget/refresh` en el Cloudflare Worker con cabeceras CORS.
- [x] Estructurar el proyecto nativo Android en `android/` con Gradle, Kotlin y Android SDK 34.
- [x] Crear los 4 receptores de widgets en `android/app/src/main/java/com/workschedule/monitor/widgets/`:
  - **Countdown Widget (`CountdownWidgetProvider`):** Cuenta regresiva al cierre del período en hora Ecuador, semáforo de registro y deadline.
  - **Missing Days Widget (`MissingDaysWidgetProvider`):** Rango de fechas, contador de slots y matriz de días pendientes de marcar.
  - **Telemetry Widget (`TelemetryWidgetProvider`):** Último refresco relativo, estimación del próximo cron y botón de sincronización táctil.
  - **Master Chrono Deck (`MasterDeckWidgetProvider`):** Cockpit completo todo en uno.
- [x] Implementar sincronización en segundo plano con Android **WorkManager** (`WorkScheduleSyncWorker`) y acciones táctiles inmediatas (`WidgetActionReceiver`).
- [x] Implementar caché offline persistente (`WidgetCache` en `SharedPreferences`).
- [x] Crear layouts XML con tokens de diseño Noir Titanio (`bg_widget_card`, `bg_pod_concave`, `bg_chip_missing`).
- [x] Configurar GitHub Actions Workflow (`.github/workflows/build-android.yml`) para compilación de APKs.
- [x] Desarrollar y guardar el simulador interactivo de widgets como **Deska Artifact** ([docs/android-widgets-simulator.html](docs/android-widgets-simulator.html)).

---

### Fase 4: Web Push y Módulo de Calendario — COMPLETADA
- [x] Generar claves VAPID para notificaciones Web Push (RFC 8292 con ECDSA P-256 nativo en Web Crypto API).
- [x] Conectar suscripciones Web Push de la PWA con la tabla `push_subscriptions` de D1 (`/api/subscribe`, `/api/unsubscribe`, `/api/push-subscribers`).
- [x] Envío de notificaciones Web Push automáticas desde el Cloudflare Worker cuando el registro se abre y ante avisos urgentes.
- [x] Endpoint de prueba `/api/test-push` con depuración automática de suscripciones caducadas (404/410).
- [x] Soporte para monitoreo de `/calendar` (detección de turnos pendientes de confirmación con alertas a ntfy y push).
- [x] Dashboard UI con Organism E: Pods de métricas de turnos, lista en tiempo real y botón de activación/prueba de Web Push.

---

### Fase 5: Sinergia Nativa Android APK v1.1.0 & Perfeccionamiento de Notificaciones — COMPLETADA
- [x] **Arquitectura Complementaria Web + APK:**
  - La APK (`com.workschedule.monitor`) se establece como la herramienta nativa prioritaria en teléfonos Android con widgets de pantalla de inicio y alertas del sistema operativo.
  - La consola Web opera como el centro de control universal en la nube para escritorio y dispositivos secundarios.
- [x] **Alertas Nativas del Sistema Android (`NotificationHelper.kt`):**
  - Notificaciones de alta prioridad con canal dedicado `work_schedule_shifts_channel`, sonido del sistema, vibración y acento verde lima (`#84CC16`).
  - Solicitud explícita de permiso en tiempo de ejecución `POST_NOTIFICATIONS` en Android 13+ (API 33+).
  - Alertas automáticas en `WorkScheduleSyncWorker` durante transiciones de apertura o inminencia de cierre (< 12h) respetando cadencia anti-spam.
- [x] **Puente JavaScript Bidireccional (`NativeBridge.kt`):**
  - Inyección de `window.WorkScheduleNative` en WebView de `MainActivity.kt`.
  - Detección contextual en el dashboard: oculta botón redundante de instalación de PWA y añade controles de hardware (disparo de prueba de alerta nativa, sincronización de widgets y feedback háptico).
- [x] **Auto-Actualizador In-App (OTA) sin Desinstalación:**
  - Keystore RSA 2048-bit persistente (`work-schedule-release.jks`) configurado en `build.gradle` para garantizar actualizaciones in-place sin error de firmas.
  - Módulo nativo `AppUpdateManager.kt` que compara `versionCode` contra `/api/app-update`, descarga el APK con barra de progreso y dispara el instalador nativo del sistema vía `FileProvider`.
  - Botón interactivo `ACTUALIZAR` en la barra superior de `activity_main.xml` y verificación silenciosa al inicio.
- [x] **Erradicación de Notificaciones tipo "Anuncio" en la Web:**
  - Endpoints binarios `/icon.png` (96x96 / 192x192 PNG) y `/badge.png` (72x72 PNG monocromático para la barra de estado de Android), evitando errores 404 y fallbacks genéricos de Chrome.
  - Service Worker v6 (`sw.js`) con hidratación reactiva automática contra `/api/widget` para avisos push con información contextual estructurada y botones de acción.
  - Enlace rápido de descarga `/apk` hacia el release en GitHub.

---

### Fase 5.5: Botón Unificado de Alertas Multi-Dispositivo & Streaming SSE en Tiempo Real (v1.1.1) — COMPLETADA
- [x] **Un Solo Botón de Prueba para Todos los Dispositivos:**
  - Sustitución de botones fragmentados ("Activar Push", "Probar Web Push", etc.) por el botón unificado `Probar Notificaciones` en el dashboard web y en el APK nativo.
  - Al pulsar el botón desde la PC, navegador móvil o desde el APK, se disparan simultáneamente las notificaciones Web Push en todos los navegadores/PWA y la notificación nativa en el teléfono Android.
- [x] **Streaming SSE en Tiempo Real (`startLiveAlertStream` en `MainActivity.kt`):**
  - Conexión Server-Sent Events en segundo plano que escucha de forma inmediata el canal de alerta y dispara la notificación del sistema (`NotificationCompat` con sonido, vibración y acento verde lima) en el APK sin latencia.
- [x] **Desacoplamiento del cliente Ntfy:**
  - El usuario no necesita tener instalada la app externa de Ntfy; el APK y el Service Worker gestionan 100% de la experiencia de usuario y alertas nativas.
- [x] **Auto-Suscripción Automática en Navegador:**
  - Al pulsar "Probar Notificaciones" en el navegador si aún no estaba suscrito, solicita el permiso y matricula automáticamente el endpoint en D1 antes de disparar la alerta.

---

### Fase 6: Sincronización con Notion (Planificada)
- [ ] Conexión del Cloudflare Worker con la API de Notion (`https://api.notion.com/v1`).
- [ ] Configuración del secreto de integración `NOTION_API_KEY` y `NOTION_DATABASE_ID`.
- [ ] Mapeo automático de turnos confirmados y pendientes parseados de `/calendar` hacia las propiedades de la base de datos de Notion (Fecha, Horario, Estado, etc.).
- [ ] Sincronización periódica automática sincronizada con el Cron Trigger cada 2 minutos.
