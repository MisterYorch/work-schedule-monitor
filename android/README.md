# Work Schedule Monitor — Módulo Android & Widgets Nativos

Este módulo contiene la aplicación nativa para Android y los **widgets de pantalla de inicio** para **Work Schedule Monitor**.

---

## Widgets Disponibles para la Pantalla de Inicio

Una vez descargada e instalada la aplicación (APK), el usuario puede mantener presionada la pantalla de inicio de su teléfono Android, abrir el menú de **Widgets**, buscar **Work Schedule Monitor** y elegir cualquiera de los siguientes widgets según sus preferencias:

| Widget | Dimensiones Recomendadas | Funcionalidad Clave |
|---|---|---|
| **1. Cuenta Atrás (Chrono)** | `2x1` / `2x2` | Cuenta regresiva en tiempo real (Días, Horas, Minutos) hacia el cierre del registro en hora de Ecuador (`UTC-5`), estado del período (`ABIERTO` / `CERRADO`) y botón de refresco táctil. |
| **2. Días Faltantes (Coverage)** | `4x2` / `3x2` | Rango de fechas del período, conteo de slots marcados y matriz visual con los días que faltan por marcar (`MISSING` / `FALTANTES`). |
| **3. Tiempos de Refresco (Telemetry)** | `2x1` / `3x1` | Tiempo relativo desde el último chequeo exitoso, estimación del próximo ciclo cron (`*/30 * * * *`), ID de snapshot en Cloudflare D1 y botón de actualización manual inmediata. |
| **4. Master Chrono Deck (Cockpit All-in-One)** | `4x2` / `4x3` | Panel de control integrado que combina el cronómetro triple, la cuadrícula de días pendientes y la barra de sincronización. |

---

## Arquitectura Técnica

1. **Backend Telemetry API:**
   - Consume en tiempo real el endpoint `GET https://YOUR_WORKER.workers.dev/api/widget`.
   - Soporte para sincronización forzada bajo demanda con `GET /api/widget?refresh=1` o `POST /api/widget/refresh`.
2. **Sincronización en Segundo Plano:**
   - **WorkManager (`WorkScheduleSyncWorker`):** Ejecuta tareas periódicas automáticas cada 15 a 30 minutos sin agotar la batería del teléfono.
   - **PendingIntents (`WidgetActionReceiver`):** Permite sincronización instantánea al pulsar el botón de refresco de cualquier widget, actualizando la caché y la interfaz en pantalla inmediatamente.
3. **Persistencia Local y Modo Offline:**
   - **`WidgetCache`:** Almacena el último snapshot de telemetría en `SharedPreferences`, garantizando que los widgets nunca queden en blanco tras reiniciar el dispositivo o sin cobertura de red.
4. **Diseño Visual:**
   - Aplica el **Atomic Design System** de Work Schedule Monitor: Canvas Noir Titanio (`#080B11`), tipografía monoespaciada para números tabulares, biseles hairline de 1px y semáforos de estado (Emerald, Amber, Rose).

---

## Cómo Compilar el APK

### Prerrequisitos
- JDK 17 o superior.
- Android SDK (API 34).

### Comandos de Compilación
```bash
cd android

# En Linux/macOS:
./gradlew assembleDebug

# En Windows PowerShell:
.\gradlew.bat assembleDebug
```

El archivo APK generado se ubicará en:
`android/app/build/outputs/apk/debug/app-debug.apk`
