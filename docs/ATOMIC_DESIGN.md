# Modelo Atómico de Diseño — Work Schedule Monitor UI

Este documento especifica el sistema de diseño visual de **Work Schedule Monitor** basado en **Atomic Design**, combinando principios de **Glassmorphism**, sutil **Neomorfismo**, y las guías de calidad de **Impeccable** y **Better UI/Colors**.

---

## 1. Identidad Visual y Paleta de Work Schedule

La paleta se inspira en la estética oficial de Work Schedule (azul marino profundo, azul real eléctrico y contrastes limpios para modo oscuro):

### Tokens de Color (Design Tokens)

| Token | Valor CSS | Uso |
|---|---|---|
| `--color-canvas` | `oklch(0.12 0.03 260)` (~`#060913`) | Fondo base de la aplicación |
| `--color-surface-glass` | `rgba(11, 20, 38, 0.70)` | Superficies translúcidas de tarjetas |
| `--color-surface-pod` | `rgba(6, 12, 24, 0.85)` | Insets neomórficos para pods de conteo |
| `--color-border-glass` | `rgba(255, 255, 255, 0.08)` | Borde especular perimetral de 1px |
| `--color-brand-primary` | `#0066FF` / `#2563EB` | Azul principal Work Schedule |
| `--color-brand-glow` | `rgba(0, 102, 255, 0.35)` | Resplandor ambiental y sombras de acento |
| `--color-status-open` | `#10B981` (Emerald) | Registro abierto / Día cubierto |
| `--color-status-closed` | `#64748B` (Slate) | Registro cerrado |
| `--color-status-urgent` | `#F43F5E` (Rose/Crimson) | Alerta urgente / Días sin turnos |
| `--color-status-warning` | `#F59E0B` (Amber) | Advertencia de plazo próximo |

---

## 2. Jerarquía del Modelo Atómico

```
Páginas (Dashboard Web PWA en producción)
  └── Plantillas (App Layout con Ambient Glow & Grid Responsive)
        └── Organismos (Header, Hero Billboard, Calendar Matrix, D1 History)
              └── Moléculas (Countdown Pod, Status Badge, Stat Card, Day Chip, Action Button)
                    └── Átomos (Tokens de Color, Tipografía, Bordes Concéntricos, Iconos SVG)
```

### A. Átomos (Atoms)
1. **Bordes Concéntricos:** Regla matemática `R_outer = R_inner + padding + border`.
   - Tarjeta externa: `rounded-3xl` (24px) con `p-5` o `p-6`.
   - Pods internos: `rounded-2xl` (16px) o `rounded-xl` (12px).
2. **Reflejos Especulares (Glassmorphism):**
   - `backdrop-filter: blur(20px) saturate(180%)`.
   - Sombra perimetral fina `box-shadow: 0 0 0 1px rgba(255,255,255,0.08), 0 20px 40px -15px rgba(0,0,0,0.7)`.
3. **Micro-interacciones Táctiles:**
   - Botones con `transition-transform duration-150 ease-out enabled:active:scale-[0.96]`.
   - Retardo óptico en iconos (`ps-3.5 pe-3` para alinear visualmente texto e icono).

### B. Moléculas (Molecules)
1. **Countdown Pod:** Contenedor cóncavo neomórfico para Días, Horas, Minutos y Segundos con números tabulares y micro-etiqueta.
2. **Work Schedule Live Badge:** Píldora de estado con pulso lumínico orgánico y borde de color semántico.
3. **Stat Card:** Elevación sutil para métricas clave (`Slots Marcados`, `Días Vacíos`, `Última Revisión`).
4. **Day Slot Chip:** Chip individual para la cuadrícula del período, diferenciando turnos marcados de turnos pendientes.
5. **Action Button:** Botón con relieve y spinner SVG para chequeo en tiempo real.

### C. Organismos (Organisms)
1. **Header Bar:** Barra flotante fija con blur translúcido, identidad del monitor y acceso rápido PWA.
2. **Hero Billboard:** Tarjeta maestra con el estado en vivo, la cuenta regresiva hacia Ecuador y el rango de fechas.
3. **Calendar Matrix:** Visualizador interactivo de todos los días del período.
4. **D1 Snapshot Activity Table:** Tabla de auditoría con los registros históricos persistidos en Cloudflare D1.

### D. Plantilla y Página (Template & Page)
- Layout responsivo para móvil y desktop con luces ambientales esféricas (`blur-[120px]`) que generan profundidad detrás del cristal.
- Servido directamente desde el Cloudflare Worker (`GET /`).
