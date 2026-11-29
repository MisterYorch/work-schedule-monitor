export const ICON_PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAACS0lEQVR42u3dsVXEQAyE4QsIICDjEVIdpVAXFVANDUABHHf27kozWv37njMC33zIZ/ts6XJhsVgsFitoPTw//lTfCBoYgreDIHgRBEELIQhXiOD6QT++XvdHUAc8u5VGqBi4G0gJgIzgVRDW4SuCV0DYATgEnwlhE75j8FkQcoDRQJ7eXoY3JwRZ+JmBrwaRIKjCjwx+BqIsgGPwoxDlANyDH4EoA1At/EyEcICq4WchSMN3Dv4shB3ATuFHIkgAIsL5/H7/s2Uj2AAo/vOzAFYjLAdQHXpcAM4ipAJEHp8zAVZWwVIA5ZduNsAqhBSAjDMUBcAthHQA9SmnG8BRhHCArHN0FcBsFSwBcLjgcgQ4ghAKkHmVqgSYqYJpAJfbDaMAq7BGqyAMIPs+zQjA6ooB4ESg1/5+FgGAA2H+F3xJAKfbzUfCjAx/9HsgBEBxr/5eoNHhj1bB9gD3gl99ugrAic3heqAtgMsF2TYA1/YjO/y2ALfOPtxvT7cBcL0nNAzgdA1wD8BlX1pWgMu+tD0EASD84E5Pz20P4P74IgAAAABAF4CuCOm/B1AF/CQJAACmAN0QZM8FUQXiJ+OoAoNnQ7tXgfXj6bsj2Lwf0LUKSryitCuC3TtinRBKvqa6C4L1e8IdqsD6TfndEbZo1kG3FPoF1ekXRMcscccsesYV7xlH10T6htI3lM65RgD0jjZp4E33dIP29cwPYIJGnQkazJBpNMiHKUrMEWOYG5P0mCXJQE+mqYLAYGeCB6JG8ECYBM9isVissusXaaZXRGhsk3IAAAAASUVORK5CYII=";

export const BADGE_PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAEgAAABICAYAAABV7bNHAAABMUlEQVR42u2cixXCMAwDs//SgQl4tIkVyTkNYNkH5FPsjoEQQgihTZpfAWFBQLkJ1hQKOF0gTQMBJg2UKvlISKeSjYDkkKAtJLekrPJx/Vpb5KVcgCMhVZlXx5IAqjRWxCuHVGmoilkGqNpMGXc7JIWJOvZWDwC9NKj+CSuWiJGy0D2N/9S/rA7VLvDE420OVwBayWN7LcpzxD8eq7lsr0d5Cv3ls7OwdoBUTyUjAanufK0AWZ2H3ADZHRhdAFmeqE9v8RFeLtu87Z0MQEaAVA1U8YDGoX9lAAQgI0CpkErquQFQxAOzdoDSIJXW0RlQ3F0p8iIMoMaQWjUwxOeb1MDdsomqRY7uzdutGzkHrcCXfWh02jOrwbQP82IM1jGayWAvI+LMzfPmBd7dgRBCyE8fGZZuj1aZ5uYAAAAASUVORK5CYII=";

export function getManifestJson(): string {
  return JSON.stringify(
    {
      name: "Work Schedule Monitor",
      short_name: "Work Schedule",
      description: "Telemetría y monitor de turnos para Work Schedule",
      start_url: "/",
      display: "standalone",
      background_color: "#050806",
      theme_color: "#070D0A",
      icons: [
        {
          src: "/icon.png",
          sizes: "96x96",
          type: "image/png",
        },
        {
          src: "/icon.png",
          sizes: "192x192",
          type: "image/png",
        },
      ],
    },
    null,
    2
  );
}

export function getServiceWorkerJs(): string {
  return `
const CACHE_NAME = 'work-schedule-monitor-v7';

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(clients.claim());
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});

// Fase 4 & 5: Notificaciones Web Push estructuradas con hidratación en vivo
self.addEventListener('push', (e) => {
  const fetchAndShow = async () => {
    let payload = null;
    if (e.data) {
      try {
        payload = e.data.json();
      } catch (err) {
        const text = e.data.text();
        if (text) payload = { body: text };
      }
    }

    if (payload && payload.title && payload.body) {
      return self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: '/icon.png',
        badge: '/badge.png',
        vibrate: [200, 100, 200],
        tag: 'work-schedule-shift-alert',
        renotify: true,
        data: { url: payload.url || '/' },
        actions: [
          { action: 'open', title: 'Abrir Monitor' },
          { action: 'close', title: 'Cerrar' }
        ]
      });
    }

    try {
      const res = await fetch('/api/widget', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        let title = 'Ventana de Turnos Abierta';
        let body = 'Faltan ' + data.missing_count + 'Vías por marcar (' + data.marking_start + ' al ' + data.marking_end + '). Cierre en ' + (data.countdown && data.countdown.formatted ? data.countdown.formatted : 'tiempo límite') + '.';

        if (!data.registration_open) {
          title = 'Work Schedule Monitor · Período Cerrado';
          body = data.period_complete
            ? 'Todos los turnos de la semana están marcados y confirmados.'
            : 'El período de disponibilidad para registrar turnos está actualmente cerrado.';
        }

        return self.registration.showNotification(title, {
          body: body,
          icon: '/icon.png',
          badge: '/badge.png',
          vibrate: [200, 100, 200],
          tag: 'work-schedule-shift-alert',
          renotify: true,
          data: { url: '/' },
          actions: [
            { action: 'open', title: 'Abrir Monitor' },
            { action: 'close', title: 'Cerrar' }
          ]
        });
      }
    } catch (err) {}

    return self.registration.showNotification('Work Schedule Monitor', {
      body: 'Actualización en el estado de turnos y disponibilidad.',
      icon: '/icon.png',
      badge: '/badge.png',
      vibrate: [200, 100, 200],
      tag: 'work-schedule-shift-alert',
      renotify: true,
      data: { url: '/' },
      actions: [
        { action: 'open', title: 'Abrir Monitor' },
        { action: 'close', title: 'Cerrar' }
      ]
    });
  };

  e.waitUntil(fetchAndShow());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  if (e.action === 'close') return;

  const targetUrl = (e.notification.data && e.notification.data.url) ? e.notification.data.url : '/';

  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url.indexOf(self.location.origin) !== -1 && 'focus' in client) {
          if ('navigate' in client) {
            client.navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
`;
}

export interface DashboardUserProfile {
  name?: string;
  role?: string;
  email?: string;
  workerId?: string;
}

export function renderDashboardHtml(profile?: DashboardUserProfile): string {
  const rawName = (profile?.name || "YOUR_NAME").toUpperCase();
  const rawRole = profile?.role || "Host";
  const initials = rawName.split(" ").filter(Boolean).map(x => x[0]).slice(0, 2).join("") || "WS";
  const roleSubtitle = `${rawRole} · ${profile?.email ? profile.email.replace(/@login\.work-schedule\.local$/i, "") : "Quito (UTC-5)"}`;
  return `<!DOCTYPE html>
<html lang="es" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <title>Work Schedule Monitor — Monitor y Telemetría</title>
  <meta name="description" content="Consola de telemetría, turnos y alertas en tiempo real para Work Schedule en Cloudflare Edge">
  <meta name="theme-color" content="#070D0A">
  <link rel="manifest" href="/manifest.json">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='24' fill='%23050806'/%3E%3Ccircle cx='50' cy='50' r='38' fill='none' stroke='%2384CC16' stroke-width='4' stroke-dasharray='5 3'/%3E%3Ccircle cx='50' cy='50' r='26' fill='%230A120E' stroke='%2310B981' stroke-width='2'/%3E%3Cpath d='M50 32v18l12 6' stroke='%23BEF264' stroke-width='4' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3Ccircle cx='50' cy='50' r='4' fill='%2384CC16'/%3E%3C/svg%3E">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'monospace'],
          },
          colors: {
            canvas: '#050806',
            sidebar: '#070D0A',
            card: {
              DEFAULT: '#0A120E',
              hover: '#0E1A14',
              pod: '#060B08',
            },
            lime: {
              300: '#BEF264',
              400: '#A3E635',
              500: '#84CC16',
              600: '#65A30D'
            },
            emerald: {
              400: '#34D399',
              500: '#10B981',
              600: '#059669',
              950: '#022C22'
            }
          }
        }
      }
    }
  </script>
  <style>
    :root {
      --canvas: #050806;
      --sidebar: #070D0A;
      --card: #0A120E;
      --card-hover: #0E1A14;
      --pod: #060B08;
      --border-subtle: rgba(255, 255, 255, 0.07);
      --border-card: rgba(16, 185, 129, 0.12);
      --border-card-hover: rgba(132, 204, 22, 0.28);
      --brand-lime: #84CC16;
      --brand-lime-light: #BEF264;
      --brand-emerald: #10B981;
      --brand-rose: #FB7185;
      --brand-amber: #FBBF24;
      --text-primary: #FFFFFF;
      --text-secondary: #CBD5E1;
      --text-muted: #64748B;
    }

    * {
      box-sizing: border-box;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    body {
      background-color: var(--canvas);
      color: var(--text-primary);
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      overflow-x: hidden;
    }

    ::selection {
      background: var(--brand-lime);
      color: #050806;
    }

    /* Scrollbar styling */
    ::-webkit-scrollbar {
      width: 5px;
      height: 5px;
    }
    ::-webkit-scrollbar-track {
      background: #050806;
    }
    ::-webkit-scrollbar-thumb {
      background: #112117;
      border-radius: 3px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: #172D20;
    }

    /* Better-UI tactile feedback */
    .btn-tactile {
      transition-property: background-color, border-color, color, transform, opacity, box-shadow;
      transition-duration: 150ms;
      transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
      -webkit-tap-highlight-color: transparent;
    }
    .btn-tactile:active:not(:disabled) {
      transform: scale(0.96);
    }

    /* Concentric surfaces */
    .eva-card {
      background-color: var(--card);
      border: 1px solid var(--border-subtle);
      border-radius: 18px;
      box-shadow: 0 10px 30px -10px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.04);
      transition-property: border-color, box-shadow;
      transition-duration: 150ms;
      transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
    }
    .eva-card:hover {
      border-color: rgba(132, 204, 22, 0.22);
    }

    .eva-pod {
      background-color: var(--pod);
      border: 1px solid var(--border-subtle);
      border-radius: 12px;
      box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.4);
    }

    /* Tabular figures for time and numeric telemetry */
    .tabular-data {
      font-variant-numeric: tabular-nums;
      font-feature-settings: "tnum";
    }

    /* Subtle LED pulse */
    @keyframes led-blink {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.35; transform: scale(0.9); }
    }
    .animate-led {
      animation: led-blink 2.2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    }

    /* Tab transition crossfade */
    .tab-content {
      opacity: 0;
      display: none;
      transition-property: opacity;
      transition-duration: 150ms;
      transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
    }
    .tab-content.active {
      opacity: 1;
      display: block;
    }

    /* Sidebar active link */
    .nav-link {
      transition-property: background-color, color, border-color;
      transition-duration: 150ms;
      transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
      -webkit-tap-highlight-color: transparent;
    }
    .nav-link.active {
      background-color: #101F16;
      color: #FFFFFF;
      border-color: rgba(132, 204, 22, 0.3);
    }
    .nav-link.active svg {
      color: #84CC16;
    }

    @media (prefers-reduced-motion: reduce) {
      .animate-led { animation: none; }
      .btn-tactile { transition: none; }
      .tab-content { transition: none; }
    }
  </style>
</head>
<body class="min-h-screen bg-[#050806] text-[#FFFFFF] flex flex-col antialiased">

  <!-- Desktop App Shell Container -->
  <div class="flex-1 flex w-full">

    <!-- ========================================== -->
    <!-- SIDEBAR NAVIGATION (Desktop & Tablet)      -->
    <!-- ========================================== -->
    <aside class="hidden lg:flex w-64 bg-[#070D0A] border-r border-white/[0.07] flex-col justify-between fixed top-0 bottom-0 left-0 z-40">
      
      <!-- Top Brand Section -->
      <div>
        <div class="p-5 border-b border-white/[0.06] flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-lime-400/15 border border-lime-400/30 flex items-center justify-center text-lime-400 shadow-sm shadow-lime-500/10">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
                <circle cx="12" cy="15" r="2" fill="currentColor"/>
              </svg>
            </div>
            <div>
              <div class="flex items-center gap-1.5">
                <span class="text-xs font-extrabold tracking-tight text-white uppercase font-mono">Work Schedule</span>
                <span class="text-xs font-extrabold tracking-tight text-lime-400 uppercase font-mono">Watch</span>
              </div>
              <p class="text-[10px] text-emerald-400/70 font-mono flex items-center gap-1 mt-0.5">
                <span class="w-1.5 h-1.5 rounded-full bg-lime-400 animate-led"></span>
                <span>EDGE D1 · ONLINE</span>
              </p>
            </div>
          </div>
        </div>

        <!-- Navigation Links -->
        <nav class="p-3 space-y-1.5" role="tablist" aria-label="Navegación principal">
          
          <!-- Tab 1: Inicio -->
          <button onclick="switchTab('tab-home')" id="nav-tab-home" role="tab" aria-selected="true" class="nav-link active w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent text-left">
            <svg class="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <span>Inicio</span>
          </button>

          <!-- Tab 2: Malla & Calendario -->
          <button onclick="switchTab('tab-shifts')" id="nav-tab-shifts" role="tab" aria-selected="false" class="nav-link w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent text-left">
            <svg class="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            <span>Malla &amp; Turnos</span>
          </button>

          <!-- Tab: Auto-Disponibilidad ( Programador de Horarios) -->
          <button onclick="switchTab('tab-availability')" id="nav-tab-availability" role="tab" aria-selected="false" class="nav-link w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent text-left">
            <svg class="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
            <div class="flex items-center justify-between flex-1">
              <span>Auto-Disponibilidad</span>
              <span class="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-lime-400/20 text-lime-300 border border-lime-400/30">AUTO</span>
            </div>
          </button>

          <!-- Tab 3: Session Engagement (Notion) -->
          <button onclick="switchTab('tab-engagement')" id="nav-tab-engagement" role="tab" aria-selected="false" class="nav-link w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent text-left">
            <svg class="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <div class="flex items-center justify-between flex-1">
              <span>Session Engagement</span>
              <span id="nav-eng-badge" class="hidden text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">!</span>
            </div>
          </button>

          <!-- Tab 4: Descanso (PTO) -->
          <button onclick="switchTab('tab-pto')" id="nav-tab-pto" role="tab" aria-selected="false" class="nav-link w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent text-left">
            <svg class="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="5"/>
              <line x1="12" y1="1" x2="12" y2="3"/>
              <line x1="12" y1="21" x2="12" y2="23"/>
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
              <line x1="1" y1="12" x2="3" y2="12"/>
              <line x1="21" y1="12" x2="23" y2="12"/>
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
            </svg>
            <span>Descanso (PTO)</span>
          </button>

          <!-- Tab 5: Historial D1 -->
          <button onclick="switchTab('tab-history')" id="nav-tab-history" role="tab" aria-selected="false" class="nav-link w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent text-left">
            <svg class="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="20" x2="18" y2="10"/>
              <line x1="12" y1="20" x2="12" y2="4"/>
              <line x1="6" y1="20" x2="6" y2="14"/>
            </svg>
            <span>Historial D1</span>
          </button>

          <!-- Tab 6: Dispositivos & Sistema -->
          <button onclick="switchTab('tab-system')" id="nav-tab-system" role="tab" aria-selected="false" class="nav-link w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent text-left">
            <svg class="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
              <line x1="12" y1="18" x2="12.01" y2="18"/>
            </svg>
            <span>Dispositivos &amp; Alertas</span>
          </button>

        </nav>
      </div>

      <!-- Bottom Profile & Quick Actions -->
      <div class="p-3 border-t border-white/[0.06] space-y-3">
        
        <!-- User Profile Chip (EVA styled) -->
        <div class="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05] flex items-center justify-between">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-full bg-lime-400/20 border border-lime-400/40 flex items-center justify-center text-lime-300 text-xs font-bold shrink-0">
              ${initials}
            </div>
            <div class="min-w-0">
              <p class="text-xs font-bold text-white truncate">${rawName}</p>
              <p class="text-[10px] text-slate-400 truncate font-mono">${roleSubtitle}</p>
            </div>
          </div>
          <button onclick="logout()" title="Cerrar sesión" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0 ml-1">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </button>
        </div>

        <!-- Quick Manual Check Button -->
        <button id="sidebar-btn-check" onclick="triggerCheck()" class="w-full text-xs bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold py-2 px-3 rounded-xl border border-lime-300/40 shadow-sm shadow-lime-500/20 btn-tactile flex items-center justify-center gap-2">
          <svg id="sidebar-check-icon" class="w-3.5 h-3.5 text-slate-950" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
          <span id="sidebar-check-text">Verificar Ahora</span>
        </button>

      </div>

    </aside>

    <!-- ========================================== -->
    <!-- MAIN CONTENT AREA                          -->
    <!-- ========================================== -->
    <div class="flex-1 lg:ml-64 flex flex-col min-h-screen">
      
      <!-- Top Chrome Bar -->
      <header class="h-16 border-b border-white/[0.07] bg-[#070D0A]/90 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between">
        
        <!-- Mobile Brand + Current View Title -->
        <div class="flex items-center gap-3">
          <div class="lg:hidden w-8 h-8 rounded-lg bg-lime-400/15 border border-lime-400/30 flex items-center justify-center text-lime-400 shrink-0">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          </div>
          <div>
            <h1 id="topbar-title" class="text-sm font-extrabold text-white tracking-tight uppercase font-mono">Panel Principal</h1>
            <p id="topbar-subtitle" class="text-[11px] text-slate-400 hidden sm:block">Monitor de disponibilidad en tiempo real</p>
          </div>
        </div>

        <!-- Clocks & Universal Action Cluster -->
        <div class="flex items-center gap-2.5 sm:gap-4">
          
          <!-- Clocks Cluster (KST & ECT) -->
          <div class="hidden sm:flex items-center gap-2 bg-[#060B08] px-3 py-1 rounded-full border border-white/[0.06] text-[11px] font-mono">
            <span class="text-emerald-400 font-bold">KST</span>
            <span id="clock-kst" class="text-slate-300 font-medium tabular-data">--:--:--</span>
            <span class="text-white/20">|</span>
            <span class="text-lime-400 font-bold">ECT</span>
            <span id="clock-ect" class="text-white font-semibold tabular-data">--:--:--</span>
          </div>

          <!-- Notification Test Action -->
          <button id="btn-unified-test" onclick="triggerUnifiedTestNotification()" title="Probar notificación en todos los dispositivos" class="text-xs bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 hover:text-white px-3 py-2 rounded-xl border border-white/[0.08] btn-tactile flex items-center gap-2 font-medium">
            <svg class="w-4 h-4 text-lime-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span id="unified-test-text" class="hidden sm:inline">Probar Alertas</span>
          </button>

          <!-- Top Check Button (Mobile visible) -->
          <button id="btn-check" onclick="triggerCheck()" class="lg:hidden text-xs bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold px-3 py-2 rounded-xl border border-lime-300/40 shadow-sm shadow-lime-500/20 btn-tactile flex items-center gap-1.5">
            <svg id="check-icon" class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
            <span id="check-text">Verificar</span>
          </button>

          <!-- Logout Action Button -->
          <button onclick="logout()" title="Cerrar sesión" class="text-xs bg-white/[0.04] hover:bg-rose-500/15 text-slate-300 hover:text-rose-300 px-2.5 py-2 rounded-xl border border-white/[0.08] hover:border-rose-500/30 btn-tactile flex items-center gap-1.5 font-medium transition">
            <svg class="w-3.5 h-3.5 text-slate-400 hover:text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            <span class="hidden md:inline">Salir</span>
          </button>

        </div>

      </header>

      <!-- Main Viewport Body -->
      <main class="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto pb-24 lg:pb-12 space-y-5">
        
        <!-- Mobile Browser APK Notification Card -->
        <div id="web-apk-download-banner" class="hidden eva-card p-4 border border-lime-500/30 bg-[#07130C] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-lime-400/20 border border-lime-400/40 flex items-center justify-center text-lime-300 text-lg">
              
            </div>
            <div>
              <p class="font-extrabold text-white text-sm">¿Estás en tu teléfono Android?</p>
              <p class="text-slate-300 text-xs">Descarga la App Nativa con 4 Widgets de inicio y alertas del sistema directas.</p>
            </div>
          </div>
          <a href="/apk" class="px-3.5 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-xs transition-colors flex items-center gap-2 shadow-sm shadow-lime-500/30 btn-tactile">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>Descargar APK v1.1.1</span>
          </a>
        </div>

        <!-- ========================================================= -->
        <!-- TAB 1: INICIO (HOME / COCKPIT)                            -->
        <!-- ========================================================= -->
        <div id="tab-home" class="tab-content active space-y-5" role="tabpanel" aria-labelledby="nav-tab-home">
          
          <!-- Banner Radar: Turnos Vacíos / Horas Extras Detectadas -->
          <div id="empty-shift-alert-banner" class="hidden eva-card p-4 sm:p-5 border-l-4 border-l-lime-400 bg-lime-500/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="w-10 h-10 rounded-xl bg-lime-500/20 border border-lime-500/40 flex items-center justify-center text-lime-300 shrink-0 text-xl font-mono">
                
              </div>
              <div>
                <div class="text-xs font-bold text-lime-200">¡Radar de Horas Extras: Turnos Vacíos Detectados!</div>
                <div id="empty-shift-msg" class="text-[11px] text-lime-300/80 leading-relaxed">
                  Work Schedule tiene turnos disponibles para voluntarios esta semana.
                </div>
              </div>
            </div>
            <a href="https://YOUR_SCHEDULE_SITE/calendar" target="_blank" class="text-xs font-extrabold bg-lime-400 hover:bg-lime-300 text-slate-950 px-4 py-2 rounded-xl btn-tactile shrink-0">
              Ver Turnos en Calendario →
            </a>
          </div>

          <!-- Banner Alerta: Session Engagement Pendiente -->
          <div id="engagement-alert-banner" class="hidden eva-card p-4 sm:p-5 border-l-4 border-l-amber-400 bg-amber-500/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                  <circle cx="9" cy="7" r="4"/>
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                  <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                </svg>
              </div>
              <div>
                <div class="text-xs font-bold text-amber-200">Session Engagement Pendiente (<span id="banner-eng-week">--</span>)</div>
                <div class="text-[11px] text-amber-300/80 leading-relaxed">
                  Límite: Domingo 19:00 ECT (09:00 KST). Slack Bot audita y descuenta 10 puntos si no está registrado.
                </div>
              </div>
            </div>
            <button onclick="switchTab('tab-engagement')" class="text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 px-4 py-2 rounded-xl btn-tactile shrink-0">
              Completar Reporte →
            </button>
          </div>
          
          <!-- HERO CARD: Session & Availability Status (EVA layout pattern) -->
          <div class="eva-card p-5 sm:p-7 relative border-t-2 border-t-lime-400/50">
            
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              
              <!-- Left Column: Period Info & Massive Countdown -->
              <div class="lg:col-span-7 space-y-3">
                <div class="flex items-center gap-2">
                  <span class="text-[11px] font-mono font-bold uppercase tracking-wider text-lime-400/90">Período Activo de Turnos</span>
                  <span class="text-white/20">·</span>
                  <span id="period-badge-today" class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/[0.06] text-slate-300 border border-white/[0.08]">
                    Semana Actual
                  </span>
                </div>

                <!-- Big Title -->
                <h2 id="period-title-text" class="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-snug">
                  -- al --
                </h2>

                <!-- Big Countdown Display (matching EVA time numbers) -->
                <div class="pt-1">
                  <div class="flex items-baseline gap-2">
                    <span id="hero-countdown-time" class="text-3xl sm:text-5xl font-extrabold text-lime-300 font-mono tracking-tight tabular-data">
                      --:--:--
                    </span>
                    <span class="text-xs text-slate-400 font-mono font-semibold uppercase">Restante</span>
                  </div>
                </div>

                <!-- Mode & Details -->
                <div class="pt-2 text-xs text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>Modo: <strong class="text-slate-200 font-medium">Automático en Edge D1</strong></span>
                  <span>·</span>
                  <span id="hero-deadline-str">Límite: <strong class="text-lime-400 font-mono tabular-data">Viernes 09:59 AM (Ecuador)</strong></span>
                </div>

                <!-- Expandable details trigger -->
                <div class="pt-2">
                  <button onclick="togglePeriodDetails()" class="text-xs text-slate-400 hover:text-lime-300 transition-colors flex items-center gap-1.5 font-medium group">
                    <span id="period-details-arrow" class="transition-transform group-hover:translate-x-0.5">&gt;</span>
                    <span>Ver desglose de días y zonas horarias</span>
                  </button>
                  <div id="period-details-box" class="hidden mt-3 p-3.5 rounded-xl bg-[#060B08] border border-white/[0.06] text-xs font-mono text-slate-300 space-y-1.5">
                    <div class="flex justify-between">
                      <span class="text-slate-500">Cierre en Seúl:</span>
                      <span class="text-slate-200">Viernes 23:59 KST</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-slate-500">Cierre en Ecuador:</span>
                      <span class="text-lime-300 font-bold">Viernes 09:59 AM ECT (UTC-5)</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-slate-500">Ciclo de Chequeo:</span>
                      <span class="text-emerald-400">Cada 2 minutos en Worker</span>
                    </div>
                  </div>
                </div>

              </div>

              <!-- Right Column: Status Banner & Session Action (EVA right card split) -->
              <div class="lg:col-span-5 lg:border-l lg:border-white/[0.06] lg:pl-6 space-y-3.5">
                
                <div id="master-status-pill">
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-white/[0.04] text-slate-400 border border-white/[0.08]">
                    <span class="w-2 h-2 rounded-full bg-slate-500"></span>
                    <span>Sincronizando estado...</span>
                  </span>
                </div>

                <div>
                  <h3 id="session-status-headline" class="text-base sm:text-lg font-bold text-white tracking-tight">
                    Comprobando ventana de registro...
                  </h3>
                  <p id="session-status-description" class="text-xs text-slate-400 mt-1 leading-relaxed">
                    El sistema consulta continuamente la API de Work Schedule. Al abrirse la ventana de turnos, se enviarán alertas a tus dispositivos.
                  </p>
                </div>

                <div class="pt-2 flex flex-wrap gap-2.5">
                  <button onclick="triggerCheck()" class="text-xs bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold px-4 py-2.5 rounded-xl border border-lime-300/40 shadow-sm shadow-lime-500/20 btn-tactile flex items-center gap-2">
                    <svg class="w-3.5 h-3.5 text-slate-950" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                    </svg>
                    <span>Verificar Ahora</span>
                  </button>
                  <button onclick="switchTab('tab-shifts')" class="text-xs bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 px-3.5 py-2.5 rounded-xl border border-white/[0.07] btn-tactile">
                    Ver Malla Semanal
                  </button>
                </div>

              </div>

            </div>

          </div>

          <!-- DEVICE ALERTS BANNER (Identical layout to the EVA Alert Banner) -->
          <div class="eva-card p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-l-4 border-l-lime-400">
            <div class="flex items-start gap-3.5">
              <div class="w-10 h-10 rounded-xl bg-lime-400/15 border border-lime-400/30 flex items-center justify-center text-lime-400 shrink-0 mt-0.5 sm:mt-0">
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
              </div>
              <div class="space-y-0.5">
                <h4 class="text-xs sm:text-sm font-extrabold text-white">Recibir alertas de Work Schedule en este dispositivo</h4>
                <p class="text-xs text-slate-400 leading-relaxed max-w-2xl">
                  Te avisamos al instante cuando se abra el registro, cuando falten días por marcar o si cambia el estado de tus turnos. Puedes activar Web Push o la APK Android.
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button id="banner-btn-push" onclick="toggleWebPush()" class="text-xs bg-white text-slate-950 hover:bg-slate-200 font-extrabold px-4 py-2 rounded-xl btn-tactile">
                Activar Alertas
              </button>
              <button onclick="triggerUnifiedTestNotification()" class="text-xs text-slate-400 hover:text-white px-3 py-2 rounded-xl btn-tactile">
                Probar
              </button>
            </div>
          </div>

          <!-- THREE TELEMETRY METRIC PODS -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            
            <!-- Metric 1: Slots Marcados -->
            <div class="eva-card p-4 sm:p-5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Turnos Marcados</span>
                <div class="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </div>
              </div>
              <div class="mt-3 flex items-baseline gap-2">
                <span id="slots-count" class="text-3xl font-extrabold font-mono text-white tabular-data">0</span>
                <span class="text-xs text-slate-400 font-medium">slots registrados</span>
              </div>
              <div class="mt-2 text-[11px] text-emerald-400/80 font-mono">Sincronizado con Work Schedule API</div>
            </div>

            <!-- Metric 2: Días por Cubrir -->
            <div class="eva-card p-4 sm:p-5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Días sin Turnos</span>
                <div id="missing-icon-box" class="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                </div>
              </div>
              <div class="mt-3 flex items-baseline gap-2">
                <span id="missing-count" class="text-3xl font-extrabold font-mono text-rose-400 tabular-data">0</span>
                <span class="text-xs text-slate-400 font-medium">días pendientes</span>
              </div>
              <div id="missing-subtext" class="mt-2 text-[11px] text-rose-400/80 font-mono">Requiere atención en malla</div>
            </div>

            <!-- Metric 3: Última Auditoría -->
            <div class="eva-card p-4 sm:p-5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Última Revisión</span>
                <div class="w-7 h-7 rounded-lg bg-lime-400/15 border border-lime-400/30 flex items-center justify-center text-lime-400">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="23 4 23 10 17 10"/>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                  </svg>
                </div>
              </div>
              <div class="mt-3 text-sm font-bold text-white font-mono tabular-data truncate" id="last-check-txt">
                --
              </div>
              <div class="mt-2 text-[11px] text-slate-400 font-mono flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-lime-400 animate-led"></span>
                Cron cada 2 min (Cloudflare)
              </div>
            </div>

          </div>

          <!-- QUICK SCHEDULE SUMMARY STRIP -->
          <div class="eva-card p-5 space-y-3">
            <div class="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div class="flex items-center gap-2">
                <div class="w-6 h-6 rounded-lg bg-lime-400/15 border border-lime-400/30 flex items-center justify-center text-lime-400">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                    <line x1="16" y1="2" x2="16" y2="6"/>
                    <line x1="8" y1="2" x2="8" y2="6"/>
                    <line x1="3" y1="10" x2="21" y2="10"/>
                  </svg>
                </div>
                <h3 class="text-xs font-mono font-bold text-white uppercase tracking-wider">Vista Rápida de Malla</h3>
              </div>
              <button onclick="switchTab('tab-shifts')" class="text-xs font-mono text-lime-400 hover:text-lime-300 font-semibold flex items-center gap-1">
                <span>Ver Malla Completa</span>
                <span>&rarr;</span>
              </button>
            </div>
            
            <div id="home-days-grid" class="flex flex-wrap gap-2 pt-1">
              <span class="text-xs text-slate-500 font-mono">Cargando días del período...</span>
            </div>
          </div>

        </div>

        <!-- ========================================================= -->
        <!-- TAB 2: MALLA & CALENDARIO (SHIFTS & COVERAGE)             -->
        <!-- ========================================================= -->
        <div id="tab-shifts" class="tab-content space-y-5" role="tabpanel" aria-labelledby="nav-tab-shifts">
          
          <!-- Full Schedule Matrix -->
          <div class="eva-card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
              <div>
                <h2 class="text-sm font-extrabold text-white tracking-tight uppercase font-mono">Malla Semanal de Cobertura</h2>
                <p class="text-xs text-slate-400 mt-0.5">Estado de cada día del período de disponibilidad</p>
              </div>
              <div id="days-summary-txt" class="text-xs font-mono font-medium text-slate-300 tabular-data bg-[#060B08] px-3 py-1.5 rounded-xl border border-white/[0.06]">
                Calculando cobertura...
              </div>
            </div>

            <div id="days-grid" class="flex flex-wrap gap-2.5 pt-2">
              <span class="text-xs text-slate-500 font-mono">Cargando malla de turnos...</span>
            </div>
          </div>

          <!-- Calendar & Confirmed Shifts Monitor (/calendar) -->
          <div class="eva-card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
              <div>
                <h2 class="text-sm font-extrabold text-white tracking-tight uppercase font-mono">Turnos Confirmados en Calendario (/calendar)</h2>
                <p class="text-xs text-slate-400 mt-0.5">Extracción directa desde la agenda oficial de Work Schedule</p>
              </div>
              <div class="flex items-center gap-2">
                <span id="calendar-last-sync" class="text-[11px] font-mono text-slate-400 tabular-data bg-[#060B08] px-3 py-1 rounded-xl border border-white/[0.06]">
                  Sincronizando...
                </span>
                <button onclick="loadCalendarData()" class="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 btn-tactile" title="Refrescar turnos">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="23 4 23 10 17 10"/>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                  </svg>
                </button>
              </div>
            </div>

            <!-- Metrics Ribbon -->
            <div class="grid grid-cols-3 gap-2.5 sm:gap-4">
              <div class="eva-pod p-3 text-center">
                <span id="cal-total" class="block font-mono text-xl sm:text-2xl font-extrabold text-white tabular-data">--</span>
                <span class="block text-[10px] font-mono uppercase font-semibold text-slate-400 tracking-wider mt-0.5">Total Turnos</span>
              </div>
              <div class="eva-pod p-3 text-center">
                <span id="cal-confirmed" class="block font-mono text-xl sm:text-2xl font-extrabold text-emerald-400 tabular-data">--</span>
                <span class="block text-[10px] font-mono uppercase font-semibold text-emerald-400 tracking-wider mt-0.5">Confirmados</span>
              </div>
              <div class="eva-pod p-3 text-center">
                <span id="cal-pending" class="block font-mono text-xl sm:text-2xl font-extrabold text-amber-400 tabular-data">--</span>
                <span class="block text-[10px] font-mono uppercase font-semibold text-amber-400 tracking-wider mt-0.5">Pendientes</span>
              </div>
            </div>

            <!-- Shifts List View -->
            <div id="calendar-shifts-container" class="space-y-2 pt-1">
              <div class="text-xs text-slate-500 font-mono text-center py-4 bg-[#060B08] rounded-xl border border-white/[0.05]">
                Consultando turnos en servidor de Work Schedule...
              </div>
            </div>

          </div>

        </div>

        <!-- ========================================================= -->
        <!-- TAB: AUTO-DISPONIBILIDAD (PROGRAMADOR DE HORARIO)         -->
        <!-- ========================================================= -->
        <div id="tab-availability" class="tab-content space-y-5" role="tabpanel" aria-labelledby="nav-tab-availability">
          
          <!-- Hero Card: Programador de Disponibilidad Recurrente -->
          <div class="eva-card p-5 sm:p-7 relative border-t-2 border-t-lime-400/50 space-y-6">
            <div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-[11px] font-mono font-bold uppercase tracking-wider text-lime-400">Motor de Auto-Marcado</span>
                  <span class="text-white/20">·</span>
                  <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-lime-500/15 text-lime-300 border border-lime-500/30">
                    Work Schedule Schedule API
                  </span>
                </div>
                <h2 class="text-lg sm:text-xl font-extrabold text-white tracking-tight mt-1">
                  Programador de Disponibilidad
                </h2>
                <p class="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
                  Configura tus días de trabajo, tu hora de inicio en hora Ecuador y la cantidad de horas continuas. Al presionar subir, la app enviará automáticamente cada slot a la matriz oficial de Work Schedule y opcionalmente cerrará el período.
                </p>
              </div>

              <!-- Dual Time Indicator -->
              <div class="bg-[#060B08] p-3 rounded-2xl border border-white/[0.08] text-xs font-mono space-y-1 text-right">
                <div class="text-slate-400 text-[10px] uppercase font-bold">Conversión Horaria Automática</div>
                <div class="text-white"><span class="text-lime-400 font-bold">1h ECT</span> (Ecuador) = <span class="text-emerald-400 font-bold">+14h KST</span> (Seúl)</div>
              </div>
            </div>

            <!-- Configuration Form -->
            <form id="auto-fill-form" onsubmit="event.preventDefault(); submitAutoFill();" class="space-y-6">
              
              <!-- 1. Días de la semana -->
              <div class="space-y-2">
                <label class="block text-xs font-mono font-bold uppercase text-slate-300">
                  1. Días de Trabajo en la Semana
                </label>
                <div class="grid grid-cols-7 gap-1.5 sm:gap-2">
                  <button type="button" onclick="toggleDayChip(this, 1)" class="day-chip active py-3 px-1 rounded-xl bg-lime-400/20 text-lime-300 border border-lime-400/40 text-center font-mono text-xs font-extrabold btn-tactile" data-day="1">Lun</button>
                  <button type="button" onclick="toggleDayChip(this, 2)" class="day-chip active py-3 px-1 rounded-xl bg-lime-400/20 text-lime-300 border border-lime-400/40 text-center font-mono text-xs font-extrabold btn-tactile" data-day="2">Mar</button>
                  <button type="button" onclick="toggleDayChip(this, 3)" class="day-chip active py-3 px-1 rounded-xl bg-lime-400/20 text-lime-300 border border-lime-400/40 text-center font-mono text-xs font-extrabold btn-tactile" data-day="3">Mié</button>
                  <button type="button" onclick="toggleDayChip(this, 4)" class="day-chip active py-3 px-1 rounded-xl bg-lime-400/20 text-lime-300 border border-lime-400/40 text-center font-mono text-xs font-extrabold btn-tactile" data-day="4">Jue</button>
                  <button type="button" onclick="toggleDayChip(this, 5)" class="day-chip active py-3 px-1 rounded-xl bg-lime-400/20 text-lime-300 border border-lime-400/40 text-center font-mono text-xs font-extrabold btn-tactile" data-day="5">Vie</button>
                  <button type="button" onclick="toggleDayChip(this, 6)" class="day-chip py-3 px-1 rounded-xl bg-[#060B08] text-slate-400 border border-white/[0.08] text-center font-mono text-xs font-extrabold btn-tactile" data-day="6">Sáb</button>
                  <button type="button" onclick="toggleDayChip(this, 7)" class="day-chip py-3 px-1 rounded-xl bg-[#060B08] text-slate-400 border border-white/[0.08] text-center font-mono text-xs font-extrabold btn-tactile" data-day="7">Dom</button>
                </div>
              </div>

              <!-- 2. Horarios y Rol -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                
                <!-- Hora de Inicio -->
                <div class="space-y-1.5">
                  <label class="block text-xs font-mono font-bold uppercase text-slate-300">
                    2. Hora de Inicio (Ecuador)
                  </label>
                  <select id="af-start-hour" onchange="updateAutoFillPreview()" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:border-lime-400 focus:outline-none">
                    <option value="0">00:00 ECT (14:00 KST)</option>
                    <option value="1">01:00 ECT (15:00 KST)</option>
                    <option value="2">02:00 ECT (16:00 KST)</option>
                    <option value="3">03:00 ECT (17:00 KST)</option>
                    <option value="4">04:00 ECT (18:00 KST)</option>
                    <option value="5">05:00 ECT (19:00 KST)</option>
                    <option value="6">06:00 ECT (20:00 KST)</option>
                    <option value="7">07:00 ECT (21:00 KST)</option>
                    <option value="8">08:00 ECT (22:00 KST)</option>
                    <option value="9">09:00 ECT (23:00 KST)</option>
                    <option value="10" selected>10:00 ECT (00:00 KST +1d)</option>
                    <option value="11">11:00 ECT (01:00 KST +1d)</option>
                    <option value="12">12:00 ECT (02:00 KST +1d)</option>
                    <option value="13">13:00 ECT (03:00 KST +1d)</option>
                    <option value="14">14:00 ECT (04:00 KST +1d)</option>
                    <option value="15">15:00 ECT (05:00 KST +1d)</option>
                    <option value="16">16:00 ECT (06:00 KST +1d)</option>
                    <option value="17">17:00 ECT (07:00 KST +1d)</option>
                    <option value="18">18:00 ECT (08:00 KST +1d)</option>
                    <option value="19">19:00 ECT (09:00 KST +1d)</option>
                    <option value="20">20:00 ECT (10:00 KST +1d)</option>
                    <option value="21">21:00 ECT (11:00 KST +1d)</option>
                    <option value="22">22:00 ECT (12:00 KST +1d)</option>
                    <option value="23">23:00 ECT (13:00 KST +1d)</option>
                  </select>
                </div>

                <!-- Duración de horas -->
                <div class="space-y-1.5">
                  <label class="block text-xs font-mono font-bold uppercase text-slate-300">
                    3. Horas Continuas por Día
                  </label>
                  <select id="af-duration" onchange="updateAutoFillPreview()" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:border-lime-400 focus:outline-none">
                    <option value="1">1 hora por día</option>
                    <option value="2">2 horas por día</option>
                    <option value="3">3 horas por día</option>
                    <option value="4" selected>4 horas por día</option>
                    <option value="5">5 horas por día</option>
                    <option value="6">6 horas por día</option>
                    <option value="8">8 horas por día</option>
                  </select>
                </div>

                <!-- Rol -->
                <div class="space-y-1.5">
                  <label class="block text-xs font-mono font-bold uppercase text-slate-300">
                    4. Rol de Trabajo
                  </label>
                  <select id="af-role" onchange="updateAutoFillPreview()" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:border-lime-400 focus:outline-none">
                    <option value="guide2" selected>Guide 2 (Tu rol asignado)</option>
                    <option value="guide1">Guide 1</option>
                    <option value="host">Host</option>
                    <option value="officer">Officer</option>
                    <option value="operator">Operator</option>
                  </select>
                </div>

              </div>

              <!-- 3. Rango de Fechas a Cubrir -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="space-y-1.5">
                  <label class="block text-xs font-mono font-bold uppercase text-slate-300">
                    Fecha Desde (Inicio Período)
                  </label>
                  <input type="date" id="af-start-date" onchange="updateAutoFillPreview()" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:border-lime-400 focus:outline-none">
                </div>
                <div class="space-y-1.5">
                  <label class="block text-xs font-mono font-bold uppercase text-slate-300">
                    Fecha Hasta (Fin Período)
                  </label>
                  <input type="date" id="af-end-date" onchange="updateAutoFillPreview()" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:border-lime-400 focus:outline-none">
                </div>
              </div>

              <!-- 4. Checkbox de cierre formal -->
              <div class="p-3.5 rounded-xl bg-[#060B08] border border-white/[0.08] flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <input type="checkbox" id="af-auto-submit" class="w-4 h-4 rounded text-lime-400 bg-black border-white/20 focus:ring-lime-400">
                  <label for="af-auto-submit" class="text-xs text-slate-300 font-medium cursor-pointer">
                    Confirmar formalmente la disponibilidad tras subir (<code class="text-lime-300 text-[11px]">period-complete</code>)
                  </label>
                </div>
                <span class="text-[10px] font-mono text-slate-500 uppercase">Opcional</span>
              </div>

              <!-- 5. Live Preview Card -->
              <div class="eva-pod p-4 border border-lime-500/20 bg-lime-950/10 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-mono font-bold text-lime-300 uppercase">Resumen de Slots a Generar</span>
                  <span id="af-slots-count-badge" class="px-2.5 py-0.5 rounded-full text-xs font-mono font-extrabold bg-lime-400 text-slate-950">20 slots</span>
                </div>
                <p id="af-summary-text" class="text-xs text-slate-300 leading-relaxed font-mono">
                  Calculando combinación...
                </p>
              </div>

              <!-- Action Buttons -->
              <div class="flex flex-wrap items-center gap-3 pt-2">
                <button type="submit" id="btn-submit-autofill" class="flex-1 py-3 px-5 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-xs font-mono tracking-tight flex items-center justify-center gap-2 shadow-lg shadow-lime-500/20 btn-tactile">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
                  <span>Subir Disponibilidad a Work Schedule</span>
                </button>

                <button type="button" onclick="completePeriodNow()" class="py-3 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] text-slate-300 border border-white/[0.1] font-mono text-xs font-bold btn-tactile">
                   Cerrar Período Oficial
                </button>
              </div>

              <!-- Result feedback -->
              <div id="af-result-msg" class="hidden p-3.5 rounded-xl text-xs font-mono"></div>

            </form>
          </div>

        </div>

        <!-- ========================================================= -->
        <!-- TAB: SESSION ENGAGEMENT (NOTION SYNC & REPORT BUILDER)    -->
        <!-- ========================================================= -->
        <div id="tab-engagement" class="tab-content space-y-5" role="tabpanel" aria-labelledby="nav-tab-engagement">
          
          <!-- Card Notion Connection Status (1-Click OAuth 2.0) -->
          <div id="notion-conn-card" class="eva-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border border-white/[0.08] bg-white/[0.02]">
            <div class="flex items-center gap-3 min-w-0">
              <div id="notion-conn-icon" class="w-10 h-10 rounded-xl bg-lime-400/10 border border-lime-400/20 flex items-center justify-center text-lg shrink-0">
                
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <h4 class="text-xs font-mono font-bold uppercase tracking-wider text-white">Sincronización con Notion</h4>
                  <span id="notion-conn-badge" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">CONSULTANDO...</span>
                </div>
                <p id="notion-conn-desc" class="text-xs text-slate-400 mt-0.5 truncate">Conectado a Work Schedule Operation vía Hub Central.</p>
              </div>
            </div>
            
            <!-- Combobox interactivo con todas las filas oficiales de Notion -->
            <div class="flex items-center gap-2 bg-black/40 border border-white/[0.1] rounded-xl px-3 py-1.5 shrink-0">
              <span class="text-xs text-slate-400 font-mono flex items-center gap-1.5">
                <span></span>
                <span class="hidden sm:inline">Fila asignada:</span>
              </span>
              <select id="notion-worker-combobox" onchange="onWorkerComboboxChange(this.value)" class="text-xs bg-[#060B08] border border-white/[0.15] text-lime-300 font-mono font-bold rounded-lg px-2.5 py-1 focus:border-lime-400 focus:outline-none cursor-pointer">
                <option value="">Cargando filas...</option>
              </select>
            </div>
          </div>

          <!-- Card 1: Estado del Período Actual & Cuenta Regresiva al Deadline -->
          <div class="eva-card p-5 sm:p-7 relative border-t-2 border-t-lime-400/50">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              
              <!-- Info del Reporte & Estado -->
              <div class="lg:col-span-7 space-y-3">
                <div class="flex items-center gap-2">
                  <span class="text-[11px] font-mono font-bold uppercase tracking-wider text-lime-400/90">Reporte Semanal en Notion</span>
                  <span class="text-white/20">·</span>
                  <span id="eng-period-badge" class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/[0.06] text-slate-300 border border-white/[0.08]">
                    Semana Actual
                  </span>
                </div>

                <h2 id="eng-week-title" class="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-snug">
                  Cargando semana...
                </h2>

                <div class="flex flex-wrap items-center gap-2 pt-1">
                  <span id="eng-status-pill" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                    <span>CONSULTANDO ESTADO...</span>
                  </span>
                  <span class="text-xs font-mono text-slate-400 bg-white/[0.04] px-2.5 py-1 rounded-lg border border-white/[0.06]">
                    Columna Notion: <strong id="eng-col-id" class="text-lime-300">--</strong>
                  </span>
                </div>

                <div class="pt-2 text-xs text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>Límite estricto: <strong class="text-slate-200 font-medium">Domingo 19:00 ECT</strong> (Lunes 09:00 KST)</span>
                  <span>·</span>
                  <span>Slack Audit Bot: <strong class="text-red-400 font-medium">-10 pts si falta</strong></span>
                </div>
              </div>

              <!-- Cuenta Regresiva EVA Styled -->
              <div class="lg:col-span-5 flex flex-col items-start lg:items-end justify-center">
                <div class="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                  Tiempo hasta el cierre
                </div>
                <div class="grid grid-cols-4 gap-2 text-center w-full max-w-xs">
                  <div class="eva-pod p-2.5">
                    <span id="eng-cd-days" class="block font-mono text-xl sm:text-2xl font-extrabold text-lime-300 tabular-data">--</span>
                    <span class="block text-[9px] font-mono uppercase text-slate-400 mt-0.5">Días</span>
                  </div>
                  <div class="eva-pod p-2.5">
                    <span id="eng-cd-hours" class="block font-mono text-xl sm:text-2xl font-extrabold text-lime-300 tabular-data">--</span>
                    <span class="block text-[9px] font-mono uppercase text-slate-400 mt-0.5">Horas</span>
                  </div>
                  <div class="eva-pod p-2.5">
                    <span id="eng-cd-mins" class="block font-mono text-xl sm:text-2xl font-extrabold text-lime-300 tabular-data">--</span>
                    <span class="block text-[9px] font-mono uppercase text-slate-400 mt-0.5">Min</span>
                  </div>
                  <div class="eva-pod p-2.5">
                    <span id="eng-cd-secs" class="block font-mono text-xl sm:text-2xl font-extrabold text-lime-300 tabular-data">--</span>
                    <span class="block text-[9px] font-mono uppercase text-slate-400 mt-0.5">Seg</span>
                  </div>
                </div>
              </div>

            </div>
          </div>

          <!-- Card 2: Cadencia de Recordatorios -->
          <div class="eva-card p-4 sm:p-5 border-l-4 border-l-lime-400">
            <div class="flex items-start justify-between gap-3">
              <div class="space-y-1">
                <h3 class="text-xs font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
                  <span> Sistema de Recordatorios</span>
                  <span class="text-[10px] font-normal px-2 py-0.5 rounded-full bg-lime-400/10 text-lime-400 border border-lime-400/20">ACTIVO</span>
                </h3>
                <p class="text-xs text-slate-300 leading-relaxed">
                  Las notificaciones se activan automáticamente en cuanto el manager crea la columna semanal en Notion y se envían a tu PC (Web Push) y a tu teléfono Android (APK / Ntfy).
                </p>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-3 mt-3 border-t border-white/[0.06] text-[11px] font-mono">
              <div class="p-2 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                <div class="text-lime-400 font-bold">1. Apertura</div>
                <div class="text-slate-400 text-[10px] mt-0.5">Alerta inmediata cuando el manager crea la columna.</div>
              </div>
              <div class="p-2 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                <div class="text-slate-300 font-bold">2. Lun - Jue</div>
                <div class="text-slate-400 text-[10px] mt-0.5">1 recordatorio diario de tus 5 sesiones.</div>
              </div>
              <div class="p-2 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                <div class="text-amber-300 font-bold">3. Vie - Sáb</div>
                <div class="text-slate-400 text-[10px] mt-0.5">Alertas cada 12h y 6h antes del fin de semana.</div>
              </div>
              <div class="p-2 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                <div class="text-red-400 font-bold">4. Dom (&lt; 6h)</div>
                <div class="text-slate-400 text-[10px] mt-0.5">¡Insistente cada 30-45m hasta registrarlo o marcar PTO!</div>
              </div>
            </div>
          </div>

          <!-- Card 3: Pod de Reporte Enviado (Visible cuando está COMPLETADO o PTO) -->
          <div id="eng-submitted-pod" class="hidden eva-card p-5 sm:p-6 border-l-4 border-l-emerald-400 bg-emerald-500/[0.06] space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-emerald-400/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <div>
                  <h4 id="eng-submitted-title" class="text-xs font-mono font-bold uppercase tracking-wider text-emerald-300">Reporte Registrado (Alarmas Silenciadas)</h4>
                  <div class="text-[11px] text-slate-400">Enviado: <span id="eng-submitted-date" class="text-slate-200">--</span></div>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button type="button" onclick="copySubmittedEngagementAndOpenNotion()" class="text-xs font-extrabold bg-lime-400 hover:bg-lime-300 text-slate-950 px-3.5 py-1.5 rounded-lg btn-tactile flex items-center gap-1.5 shadow-sm shadow-lime-500/20">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  <span> Copiar y Abrir Notion</span>
                </button>
                <button onclick="toggleEditEngagement()" class="text-xs font-mono text-slate-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.1] px-3 py-1.5 rounded-lg border border-white/[0.08]">
                  Editar
                </button>
              </div>
            </div>
            <div class="p-3.5 rounded-xl bg-[#060B08] border border-white/[0.08] text-xs font-mono text-slate-200 whitespace-pre-line" id="eng-submitted-content">
              --
            </div>
          </div>

          <!-- Card 4: Constructor de Reporte & Publicador (Visible cuando PENDING o en modo edición) -->
          <div id="eng-editor-card" class="eva-card p-5 sm:p-7 space-y-5">
            
            <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
              <div>
                <h3 class="text-sm font-extrabold text-white tracking-tight">Constructor de Session Engagement</h3>
                <p class="text-xs text-slate-400 mt-0.5">Norma oficial de Work Schedule (desde Octubre 2026): Redacta una historia breve de 3 líneas o marca PTO.</p>
              </div>

              <!-- Selector de Modo -->
              <div class="flex items-center p-1 rounded-xl bg-[#060B08] border border-white/[0.08] text-xs font-mono">
                <button type="button" id="btn-mode-story" onclick="setEngagementMode('story')" class="px-3 py-1.5 rounded-lg font-bold bg-lime-400 text-slate-950 btn-tactile">
                   Historia (3 Líneas)
                </button>
                <button type="button" id="btn-mode-pto" onclick="setEngagementMode('pto')" class="px-3 py-1.5 rounded-lg font-semibold text-slate-400 hover:text-white btn-tactile">
                   Marcar PTO
                </button>
              </div>
            </div>

            <!-- Formulario Modo Historia -->
            <form id="eng-form" onsubmit="handleEngagementSubmit(event)" class="space-y-4">
              
              <!-- Guía oficial de las 3 líneas -->
              <div class="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1.5 text-xs">
                <div class="text-[11px] font-mono uppercase font-bold text-slate-300">Formato oficial requerido:</div>
                <div class="text-slate-400 leading-relaxed">
                  <strong class="text-slate-200">1. Who:</strong> País y 1 detalle (ej. estudiante, médico, primer día).<br/>
                  <strong class="text-slate-200">2. What they said:</strong> Una frase textual que recuerdes de su conversación.<br/>
                  <strong class="text-slate-200">3. What surprised you:</strong> El momento que más te impactó o llamó la atención.
                </div>
              </div>

              <div id="eng-inputs-container" class="space-y-3">
                <div>
                  <label class="block text-[11px] font-mono text-slate-300 mb-1">
                    1. ¿Con quién hablaste? (Who)
                  </label>
                  <input type="text" id="eng-who" oninput="updateEngagementPreview()" placeholder="Ej: Chica de Japón, estudiante de arquitectura en su primera sesión en Work Schedule" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-lime-400">
                </div>

                <div>
                  <label class="block text-[11px] font-mono text-slate-300 mb-1">
                    2. ¿Qué te dijo memorable? (What they said)
                  </label>
                  <input type="text" id="eng-said" oninput="updateEngagementPreview()" placeholder="Ej: Me dijo que le apasiona el arte rupestre y que quería viajar a Ecuador por los Andes" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-lime-400">
                </div>

                <div>
                  <label class="block text-[11px] font-mono text-slate-300 mb-1">
                    3. ¿Qué te sorprendió? (What surprised you)
                  </label>
                  <input type="text" id="eng-surprised" oninput="updateEngagementPreview()" placeholder="Ej: Que conocía la comida típica de mi ciudad y pasamos 5 minutos riéndonos de pronunciaciones" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-lime-400">
                </div>
              </div>

              <!-- Vista Modo PTO -->
              <div id="eng-pto-notice" class="hidden p-4 rounded-xl bg-cyan-500/[0.08] border border-cyan-500/30 text-xs text-cyan-200 space-y-1">
                <div class="font-bold flex items-center gap-2">
                  <span>Justificación de Descanso (PTO)</span>
                </div>
                <p class="leading-relaxed text-cyan-100/80">
                  Al confirmar, se registrará "PTO" en la columna semanal de Notion. Esto le indica al bot de Slack que estuviste en descanso justificado y previene cualquier deducción de puntos.
                </p>
              </div>

              <!-- Previsualización en Tiempo Real -->
              <div class="pt-2">
                <div class="flex items-center justify-between mb-1.5">
                  <span class="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-wider">
                    Previsualización de lo que se publicará en Notion:
                  </span>
                  <span class="text-[10px] font-mono text-lime-400">Formato exacto</span>
                </div>
                <div id="eng-live-preview" class="p-3.5 rounded-xl bg-[#060B08] border border-white/[0.08] font-mono text-xs text-slate-300 min-h-[70px] whitespace-pre-line leading-relaxed">
                  Who: ...
                  Said: "..."
                  Surprised: ...
                </div>
              </div>

              <!-- Botones de Acción -->
              <div class="flex flex-wrap items-center gap-3 pt-3">
                <button type="submit" id="btn-eng-submit" class="px-5 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-sm shadow-lime-500/30 btn-tactile">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                  <span id="btn-eng-submit-text">Guardar y Abrir Notion</span>
                </button>

                <button type="button" onclick="copyEngagementAndOpenNotion()" id="btn-eng-copy" class="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 text-xs font-semibold border border-white/[0.08] flex items-center gap-2 btn-tactile">
                  <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  <span>Copiar y Abrir Notion</span>
                </button>

                <button type="button" onclick="handleEngagementSync()" id="btn-eng-sync" class="px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-white/[0.04] text-slate-400 hover:text-white text-xs font-mono flex items-center gap-1.5">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
                  <span>Sincronizar</span>
                </button>
              </div>

            </form>

          </div>

          <!-- Card 5: Historial de Session Engagements en D1 -->
          <div class="eva-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div>
                <h4 class="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">Historial de Reportes Semanales</h4>
                <p class="text-[11px] text-slate-400">Registro persistente en Cloudflare D1</p>
              </div>
              <button onclick="loadEngagementData()" class="text-xs text-slate-400 hover:text-white font-mono">Actualizar</button>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs font-mono">
                <thead>
                  <tr class="border-b border-white/[0.06] text-slate-400">
                    <th class="py-2 px-3 font-semibold">Semana</th>
                    <th class="py-2 px-3 font-semibold">Estado</th>
                    <th class="py-2 px-3 font-semibold">Límite</th>
                    <th class="py-2 px-3 font-semibold">Reporte</th>
                    <th class="py-2 px-3 font-semibold">Fecha Envío</th>
                  </tr>
                </thead>
                <tbody id="eng-history-tbody">
                  <tr>
                    <td colspan="5" class="py-4 text-center text-slate-500">Cargando historial de reportes...</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>

        <!-- ========================================================= -->
        <!-- TAB 3: HISTORIAL D1 (ACTIVITY & SNAPSHOTS)                -->
        <!-- ========================================================= -->
        <div id="tab-history" class="tab-content space-y-5" role="tabpanel" aria-labelledby="nav-tab-history">
          
          <!-- Conciliador Salarial y Acuerdo Mensual (/api/settlement/me) -->
          <div class="eva-card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
              <div>
                <h2 class="text-sm font-extrabold text-white tracking-tight uppercase font-mono">Liquidación Salarial Mensual</h2>
                <p class="text-xs text-slate-400 mt-0.5">Conciliación de horas trabajadas y aprobación de nómina oficial (/me)</p>
              </div>
              <div id="settlement-status-badge" class="text-xs font-mono font-bold px-3 py-1 rounded-xl bg-white/[0.05] text-slate-300 border border-white/[0.08]">
                Consultando estado...
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="eva-pod p-3.5">
                <span class="block text-[10px] font-mono uppercase text-slate-400">Mes a Liquidar</span>
                <span id="settlement-month-label" class="text-base font-bold text-white font-mono mt-1 block">Noviembre 2026</span>
              </div>
              <div class="eva-pod p-3.5">
                <span class="block text-[10px] font-mono uppercase text-slate-400">Estado en Work Schedule</span>
                <span id="settlement-response-txt" class="text-base font-bold text-lime-400 font-mono mt-1 block">Cargando...</span>
              </div>
              <div class="eva-pod p-3.5 flex items-center justify-center">
                <button id="btn-approve-settlement" onclick="approveSettlement()" class="w-full py-2 px-3 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 text-xs font-mono font-extrabold btn-tactile">
                   Aprobar Liquidación
                </button>
              </div>
            </div>
          </div>

          <div class="eva-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between pb-4 border-b border-white/[0.06]">
              <div>
                <h2 class="text-sm font-extrabold text-white tracking-tight uppercase font-mono">Registro Histórico en Cloudflare D1</h2>
                <p class="text-xs text-slate-400 mt-0.5">Auditoría inmutable de cada ciclo de verificación del Worker</p>
              </div>
              <span class="text-xs font-mono text-slate-300 tabular-data bg-[#060B08] px-3 py-1.5 rounded-xl border border-white/[0.06]" id="snapshots-count">
                0 registros
              </span>
            </div>

            <!-- Snapshots Table -->
            <div class="overflow-x-auto rounded-xl border border-white/[0.07]">
              <table class="w-full text-left text-xs text-slate-200">
                <thead class="text-[10px] uppercase font-mono font-bold text-slate-400 bg-[#060B08] border-b border-white/[0.06]">
                  <tr>
                    <th class="py-3 px-3.5">ID</th>
                    <th class="py-3 px-3.5">Hora Auditoría (Ecuador)</th>
                    <th class="py-3 px-3.5">Estado Registro</th>
                    <th class="py-3 px-3.5">Turnos</th>
                    <th class="py-3 px-3.5">Alerta NTFY</th>
                  </tr>
                </thead>
                <tbody id="snapshots-tbody" class="divide-y divide-white/[0.05] font-mono">
                  <tr>
                    <td colspan="5" class="py-6 text-center text-slate-500 font-medium">Cargando registros de D1...</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>

        <!-- ========================================================= -->
        <!-- TAB 4: DESCANSO / PTO (VACATIONS & LEAVE)                 -->
        <!-- ========================================================= -->
        <div id="tab-pto" class="tab-content space-y-5" role="tabpanel" aria-labelledby="nav-tab-pto">
          
          <!-- PTO Explainer -->
          <div class="eva-card p-5 border-l-4 border-l-emerald-400">
            <h3 class="text-sm font-extrabold text-white">Gestión de Días de Descanso y Vacaciones (PTO)</h3>
            <p class="text-xs text-slate-300 mt-1 leading-relaxed">
              Los días que registres en este módulo quedan formalmente cubiertos y se excluyen automáticamente de los cálculos de "días faltantes". Esto evita alertas innecesarias y actualiza la malla en tus widgets y panel.
            </p>
          </div>

          <!-- Add New PTO Form -->
          <div class="eva-card p-5 sm:p-6 space-y-4">
            <h4 class="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">Registrar Nuevo Período de Descanso</h4>
            
            <form id="pto-form" onsubmit="handlePtoSubmit(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block text-[11px] font-mono text-slate-400 mb-1">Fecha Inicio (YYYY-MM-DD)</label>
                <input type="date" id="pto-start" required class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-lime-400 font-mono">
              </div>
              <div>
                <label class="block text-[11px] font-mono text-slate-400 mb-1">Fecha Fin (YYYY-MM-DD)</label>
                <input type="date" id="pto-end" required class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-lime-400 font-mono">
              </div>
              <div>
                <label class="block text-[11px] font-mono text-slate-400 mb-1">Motivo / Razón</label>
                <input type="text" id="pto-reason" placeholder="Ej: Vacaciones / Viaje" class="w-full bg-[#060B08] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-lime-400">
              </div>
              <div class="sm:col-span-3 pt-2">
                <button type="submit" id="btn-save-pto" class="text-xs bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold px-5 py-2.5 rounded-xl btn-tactile">
                  Guardar Período de Descanso
                </button>
              </div>
            </form>
          </div>

          <!-- Active PTO Ranges List -->
          <div class="eva-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <h4 class="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">Períodos de Descanso Registrados</h4>
              <button onclick="loadPtoData()" class="text-xs text-slate-400 hover:text-white font-mono">Actualizar</button>
            </div>

            <div id="pto-list-container" class="space-y-2">
              <div class="text-xs text-slate-500 font-mono text-center py-4 bg-[#060B08] rounded-xl border border-white/[0.05]">
                Cargando períodos de descanso...
              </div>
            </div>
          </div>

        </div>

        <!-- ========================================================= -->
        <!-- TAB 5: DISPOSITIVOS & SISTEMA (DEVICES & ALERTS)          -->
        <!-- ========================================================= -->
        <div id="tab-system" class="tab-content space-y-5" role="tabpanel" aria-labelledby="nav-tab-system">
          
          <!-- Native Android APK Card -->
          <div class="eva-card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-lime-400/20 border border-lime-400/40 flex items-center justify-center text-lime-400">
                  <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
                    <line x1="12" y1="18" x2="12.01" y2="18"/>
                  </svg>
                </div>
                <div>
                  <h3 class="text-sm font-extrabold text-white">App Nativa para Android (v1.1.1)</h3>
                  <p class="text-xs text-slate-400 font-mono">Widgets para pantalla de inicio y alertas del sistema</p>
                </div>
              </div>
              <a href="/apk" class="px-4 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-xs btn-tactile flex items-center gap-2">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                <span>Descargar APK v1.1.1</span>
              </a>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div class="eva-pod p-3 space-y-1">
                <span class="font-bold text-white block">4 Widgets Nativos Incluidos</span>
                <p class="text-slate-400 leading-relaxed">Cuenta atrás (2x1), Cobertura de días (4x2), Telemetría de refresco (2x1) y Master Deck integrado.</p>
              </div>
              <div class="eva-pod p-3 space-y-1">
                <span class="font-bold text-white block">Auto-actualizador In-App</span>
                <p class="text-slate-400 leading-relaxed">Firma criptográfica persistente que permite actualizar la app sin desinstalar ni perder tus widgets configurados.</p>
              </div>
            </div>
          </div>

          <!-- Web Push Notifications Card -->
          <div class="eva-card p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div>
                <h3 class="text-sm font-extrabold text-white">Notificaciones Web Push (VAPID RFC 8292)</h3>
                <p class="text-xs text-slate-400">Alertas directas en Chrome, Edge y navegadores móviles compatibles</p>
              </div>
              <div class="flex items-center gap-2">
                <button id="btn-push" onclick="toggleWebPush()" class="text-xs bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 px-3.5 py-2 rounded-xl border border-white/[0.08] btn-tactile flex items-center gap-2">
                  <span id="push-status-dot" class="w-1.5 h-1.5 rounded-full bg-slate-500"></span>
                  <span id="push-btn-text">Comprobar Push</span>
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div class="eva-pod p-3">
                <span class="text-slate-400 block text-[11px]">Dispositivos Suscritos a Push:</span>
                <span id="subscribers-count" class="text-lg font-bold text-lime-300 block mt-1">--</span>
              </div>
              <div class="eva-pod p-3">
                <span class="text-slate-400 block text-[11px]">Bus en Vivo (SSE Real-time):</span>
                <span class="text-xs text-emerald-400 font-bold block mt-1">Conectado a ntfy.sh</span>
              </div>
            </div>
          </div>

          <!-- Edge Node Diagnostic Card -->
          <div class="eva-card p-5 sm:p-6 space-y-3">
            <h3 class="text-sm font-extrabold text-white">Diagnóstico de Infraestructura Cloudflare</h3>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div class="eva-pod p-3">
                <span class="text-slate-500 block text-[10px] uppercase">Base de Datos</span>
                <span class="text-slate-200 font-bold block mt-0.5">D1 (work-schedule-db)</span>
              </div>
              <div class="eva-pod p-3">
                <span class="text-slate-500 block text-[10px] uppercase">Cron Edge Trigger</span>
                <span class="text-lime-300 font-bold block mt-0.5">*/2 * * * * (2 min)</span>
              </div>
              <div class="eva-pod p-3">
                <span class="text-slate-500 block text-[10px] uppercase">Autenticación Supabase</span>
                <span class="text-emerald-400 font-bold block mt-0.5">Sesión en Cache D1</span>
              </div>
            </div>
          </div>

          <!-- Active Session Card -->
          <div class="eva-card p-5 sm:p-6 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div>
                <h3 class="text-sm font-extrabold text-white">Sesión Activa de Work Schedule</h3>
                <p class="text-xs text-slate-400">Autenticado vía credenciales seguras de trabajador Work Schedule</p>
              </div>
              <button onclick="logout()" class="text-xs bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 px-3.5 py-2 rounded-xl btn-tactile flex items-center gap-2 font-medium">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                  <polyline points="16 17 21 12 16 7"/>
                  <line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
                <span>Cerrar Sesión</span>
              </button>
            </div>
            <p class="text-[11px] text-slate-400 font-mono">Las sesiones se validan con tokens criptográficos SHA-256 en Cloudflare D1 (expiran en 7 días de inactividad).</p>
          </div>

        </div>

      </main>

      <!-- Desktop Footer -->
      <footer class="border-t border-white/[0.06] py-4 px-6 text-xs text-slate-500 font-mono flex flex-wrap items-center justify-between gap-2 max-w-6xl w-full mx-auto">
        <div>Work Schedule Monitor · Cloudflare Workers Edge &amp; D1 Database</div>
        <div class="text-[11px]">Auto-refresh: cada 30s</div>
      </footer>

    </div>

  </div>

  <!-- ========================================== -->
  <!-- MOBILE BOTTOM NAVIGATION BAR               -->
  <!-- ========================================== -->
  <nav class="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-[#070D0A]/95 backdrop-blur-md border-t border-white/[0.07] z-50 flex items-center justify-around px-2" role="tablist">
    
    <button onclick="switchTab('tab-home')" id="m-nav-tab-home" class="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-lime-400 py-1 px-2 btn-tactile">
      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      </svg>
      <span>Inicio</span>
    </button>

    <button onclick="switchTab('tab-shifts')" id="m-nav-tab-shifts" class="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-400 py-1 px-2 btn-tactile">
      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
      </svg>
      <span>Malla</span>
    </button>

    <button onclick="switchTab('tab-availability')" id="m-nav-tab-availability" class="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-400 py-1 px-2 btn-tactile">
      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <polyline points="12 6 12 12 16 14"/>
      </svg>
      <span>Auto-Fill</span>
    </button>

    <button onclick="switchTab('tab-engagement')" id="m-nav-tab-engagement" class="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-400 py-1 px-2 btn-tactile relative">
      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
        <circle cx="9" cy="7" r="4"/>
      </svg>
      <span>Engage</span>
      <span id="m-eng-badge" class="hidden absolute top-0.5 right-2 w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
    </button>

    <button onclick="switchTab('tab-pto')" id="m-nav-tab-pto" class="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-400 py-1 px-2 btn-tactile">
      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="5"/>
      </svg>
      <span>PTO</span>
    </button>

    <button onclick="switchTab('tab-history')" id="m-nav-tab-history" class="hidden flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-400 py-1 px-2 btn-tactile">
      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <line x1="18" y1="20" x2="18" y2="10"/>
        <line x1="12" y1="20" x2="12" y2="4"/>
      </svg>
      <span>Historial</span>
    </button>

    <button onclick="switchTab('tab-system')" id="m-nav-tab-system" class="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-400 py-1 px-2 btn-tactile">
      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
      </svg>
      <span>Ajustes</span>
    </button>

  </nav>

  <!-- ========================================== -->
  <!-- APPLICATION LOGIC & DATA HYDRATION         -->
  <!-- ========================================== -->
  <script>
    let currentDeadlineMs = null;
    let countdownInterval = null;
    let currentTabId = 'tab-home';

    // TAB SWITCHER WITH OPTICAL FEEDBACK
    const tabTitles = {
      'tab-home': { title: 'Panel Principal', subtitle: 'Monitor de disponibilidad en tiempo real' },
      'tab-shifts': { title: 'Malla & Turnos', subtitle: 'Malla de cobertura semanal y agenda oficial' },
      'tab-availability': { title: 'Auto-Disponibilidad', subtitle: 'Programación recurrente y auto-llenado en Work Schedule' },
      'tab-engagement': { title: 'Session Engagement', subtitle: 'Reporte semanal & sincronización con Notion' },
      'tab-pto': { title: 'Descanso (PTO)', subtitle: 'Gestión de días de vacaciones y exclusiones' },
      'tab-history': { title: 'Historial D1', subtitle: 'Auditoría inmutable de comprobaciones' },
      'tab-system': { title: 'Dispositivos & Ajustes', subtitle: 'Configuración Web Push, APK Android y diagnósticos' }
    };

    function switchTab(tabId) {
      if (!tabId) return;
      currentTabId = tabId;

      // 1. Hide all panels
      document.querySelectorAll('.tab-content').forEach(el => {
        el.classList.remove('active');
      });

      // 2. Show targeted panel
      const targetPanel = document.getElementById(tabId);
      if (targetPanel) {
        targetPanel.classList.add('active');
      }

      // 3. Update desktop navigation states
      document.querySelectorAll('.nav-link').forEach(btn => {
        btn.classList.remove('active');
        btn.setAttribute('aria-selected', 'false');
      });
      const activeDesktopTab = document.getElementById('nav-' + tabId);
      if (activeDesktopTab) {
        activeDesktopTab.classList.add('active');
        activeDesktopTab.setAttribute('aria-selected', 'true');
      }

      // 4. Update mobile bottom navigation states
      ['tab-home', 'tab-shifts', 'tab-availability', 'tab-engagement', 'tab-pto', 'tab-history', 'tab-system'].forEach(id => {
        const mTab = document.getElementById('m-nav-' + id);
        if (mTab) {
          if (id === tabId) {
            mTab.className = 'flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-lime-400 py-1 px-2 btn-tactile';
          } else {
            mTab.className = 'flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-400 py-1 px-2 btn-tactile';
          }
        }
      });

      // 5. Update header breadcrumb
      if (tabTitles[tabId]) {
        const titleEl = document.getElementById('topbar-title');
        const subEl = document.getElementById('topbar-subtitle');
        if (titleEl) titleEl.textContent = tabTitles[tabId].title;
        if (subEl) subEl.textContent = tabTitles[tabId].subtitle;
      }

      // If opening tab, ensure its respective fresh data is fetched
      if (tabId === 'tab-pto') {
        loadPtoData();
      } else if (tabId === 'tab-shifts') {
        loadCalendarData();
      } else if (tabId === 'tab-engagement') {
        loadEngagementData();
        checkNotionConnectionStatus();
      } else if (tabId === 'tab-availability') {
        loadAutoFillRule();
      } else if (tabId === 'tab-history') {
        loadSettlementData();
      }
    }

    function togglePeriodDetails() {
      const box = document.getElementById('period-details-box');
      const arrow = document.getElementById('period-details-arrow');
      if (!box) return;
      if (box.classList.contains('hidden')) {
        box.classList.remove('hidden');
        if (arrow) arrow.textContent = 'v';
      } else {
        box.classList.add('hidden');
        if (arrow) arrow.textContent = '>';
      }
    }

    // Dual Clock Live Runner (KST Seoul and ECT Ecuador)
    function updateLiveClocks() {
      const now = new Date();
      const kstStr = now.toLocaleTimeString('es-EC', { 
        timeZone: 'Asia/Seoul', 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit' 
      });
      const ectStr = now.toLocaleTimeString('es-EC', { 
        timeZone: 'America/Guayaquil', 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit' 
      });

      const kstEl = document.getElementById('clock-kst');
      const ectEl = document.getElementById('clock-ect');
      if (kstEl) kstEl.textContent = kstStr;
      if (ectEl) ectEl.textContent = ectStr;
    }
    setInterval(updateLiveClocks, 1000);
    updateLiveClocks();

    // Convert ISO to Ecuador local time string (UTC-5)
    function formatTime(isoStr) {
      if (!isoStr) return '--';
      try {
        const d = new Date(isoStr);
        return d.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/Guayaquil' }) + 
               ' (' + d.toLocaleDateString('es-EC', { day: '2-digit', month: '2-digit', timeZone: 'America/Guayaquil' }) + ')';
      } catch (e) {
        return isoStr;
      }
    }

    // Live Countdown Logic
    function updateCountdown() {
      if (!currentDeadlineMs) return;
      const now = Date.now();
      const diff = currentDeadlineMs - now;

      const heroEl = document.getElementById('hero-countdown-time');
      if (!heroEl) return;

      if (diff <= 0) {
        heroEl.textContent = '00d 00h 00m 00s';
        return;
      }

      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);

      const pad = (n) => n.toString().padStart(2, '0');
      heroEl.textContent = d + 'd ' + pad(h) + 'h ' + pad(m) + 'm ' + pad(s) + 's';
    }

    // Main data loader from D1 via /snapshots
    async function loadDashboard() {
      try {
        const res = await fetch('/snapshots');
        const snapshots = await res.json();

        if (!snapshots || snapshots.length === 0) {
          const pill = document.getElementById('master-status-pill');
          if (pill) {
            pill.innerHTML = 
              '<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-white/[0.04] text-slate-400 border border-white/[0.08]">' +
                '<span class="w-2 h-2 rounded-full bg-slate-500"></span>' +
                '<span>SIN REGISTROS EN D1</span>' +
              '</span>';
          }
          return;
        }

        const latest = snapshots[0];
        const isOpen = latest.registration_open === 1;

        // Master Status Pill & Headlines
        const pill = document.getElementById('master-status-pill');
        const headlineEl = document.getElementById('session-status-headline');
        const descEl = document.getElementById('session-status-description');

        if (isOpen) {
          if (pill) {
            pill.innerHTML = 
              '<span class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold bg-lime-400/20 text-lime-300 border border-lime-400/40">' +
                '<span class="w-2 h-2 rounded-full bg-lime-400 animate-led"></span>' +
                '<span>REGISTRO ABIERTO</span>' +
              '</span>';
          }
          if (headlineEl) headlineEl.textContent = '¡La ventana de turnos está abierta!';
          if (descEl) descEl.textContent = 'El registro de disponibilidad está activo ahora en Work Schedule. Asegúrate de marcar todos los días requeridos antes de la fecha límite.';
        } else {
          if (pill) {
            pill.innerHTML = 
              '<span class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold bg-white/[0.04] text-slate-300 border border-white/[0.08]">' +
                '<span class="w-2 h-2 rounded-full bg-slate-500"></span>' +
                '<span>STANDBY · CERRADO</span>' +
              '</span>';
          }
          if (headlineEl) headlineEl.textContent = 'La sesión de registro no está abierta aún.';
          if (descEl) descEl.textContent = 'El motor Edge de Cloudflare verifica continuamente. Si se abre la ventana, se enviará una alerta simultánea con sonido a tus dispositivos.';
        }

        // Period & Deadline
        const periodTitle = document.getElementById('period-title-text');
        if (periodTitle) {
          periodTitle.textContent = (latest.marking_start && latest.marking_end) 
            ? (latest.marking_start + ' al ' + latest.marking_end)
            : 'Período no especificado';
        }

        const heroDeadline = document.getElementById('hero-deadline-str');
        if (heroDeadline) {
          heroDeadline.innerHTML = 'Límite: <strong class="text-lime-400 font-mono tabular-data">' + (latest.deadline_ect || 'Viernes 09:59 AM (Ecuador)') + '</strong>';
        }

        // Countdown Target Calculation
        if (latest.collection_friday) {
          const parts = latest.collection_friday.split('-');
          currentDeadlineMs = Date.UTC(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]), 14, 59, 0);
          updateCountdown();
          if (!countdownInterval) {
            countdownInterval = setInterval(updateCountdown, 1000);
          }
        }

        // Metrics
        const slotsEl = document.getElementById('slots-count');
        if (slotsEl) slotsEl.textContent = latest.marked_slots || 0;

        const lastCheckEl = document.getElementById('last-check-txt');
        if (lastCheckEl) lastCheckEl.textContent = formatTime(latest.checked_at);

        // Parse Missing & PTO days
        let missing = [];
        let pto = [];
        try {
          missing = typeof latest.missing_days === 'string' ? JSON.parse(latest.missing_days) : (latest.missing_days || []);
        } catch(e) {}
        try {
          pto = typeof latest.pto_days === 'string' ? JSON.parse(latest.pto_days) : (latest.pto_days || []);
        } catch(e) {}

        const missingEl = document.getElementById('missing-count');
        const missingSub = document.getElementById('missing-subtext');
        if (missingEl) {
          missingEl.textContent = missing.length;
          if (missing.length === 0) {
            missingEl.className = "text-3xl font-extrabold font-mono text-lime-300 tabular-data";
            if (missingSub) {
              missingSub.textContent = pto.length > 0 
                ? (pto.length + " días en PTO · Período 100% cubierto")
                : "100% de la semana cubierta";
              missingSub.className = "mt-2 text-[11px] text-lime-400/90 font-mono";
            }
          } else {
            missingEl.className = "text-3xl font-extrabold font-mono text-rose-400 tabular-data";
            if (missingSub) {
              missingSub.textContent = pto.length > 0
                ? (missing.length + " días requieren turno (" + pto.length + " en PTO)")
                : (missing.length + " días requieren turno");
              missingSub.className = "mt-2 text-[11px] text-rose-400/90 font-mono";
            }
          }
        }

        let summaryTxt = "Todos los días cubiertos";
        if (missing.length > 0) {
          summaryTxt = missing.length + " días sin turnos asignados";
          if (pto.length > 0) {
            summaryTxt += " · " + pto.length + " en PTO (descanso)";
          }
        } else if (pto.length > 0) {
          summaryTxt = pto.length + " días cubiertos por PTO · Resto asignado";
        }
        const sumEl = document.getElementById('days-summary-txt');
        if (sumEl) sumEl.textContent = summaryTxt;

        // Render Day Chips (Schedule Matrix) in both Tab 1 and Tab 2
        renderDayChips(latest.marking_start, latest.marking_end, missing, pto);

        // Render Snapshots Table in Tab 3
        renderSnapshotsTable(snapshots);

      } catch (err) {
        console.error('Error cargando snapshots de D1:', err);
      }
    }

    function renderDayChips(markingStart, markingEnd, missing, pto) {
      const gridHome = document.getElementById('home-days-grid');
      const gridFull = document.getElementById('days-grid');
      if (!gridHome && !gridFull) return;

      if (!markingStart || !markingEnd) {
        const emptyMsg = '<span class="text-xs text-slate-500 font-mono">Sin período activo asignado</span>';
        if (gridHome) gridHome.innerHTML = emptyMsg;
        if (gridFull) gridFull.innerHTML = emptyMsg;
        return;
      }

      const weekdayNames = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
      const cur = new Date(markingStart + 'T00:00:00Z');
      const end = new Date(markingEnd + 'T00:00:00Z');

      if (gridHome) gridHome.innerHTML = '';
      if (gridFull) gridFull.innerHTML = '';

      while (cur <= end) {
        const pad = (n) => n.toString().padStart(2, '0');
        const dayKey = pad(cur.getUTCDate()) + '/' + pad(cur.getUTCMonth() + 1);
        const isPto = pto.includes(dayKey);
        const isMissing = missing.includes(dayKey);
        const dayOfWeek = weekdayNames[cur.getUTCDay()];

        const createChip = () => {
          const chip = document.createElement('div');
          if (isPto) {
            chip.className = 'eva-pod px-3 py-2 border-emerald-500/30 bg-[#06150D] flex flex-col items-center min-w-[68px] text-center rounded-xl';
            chip.innerHTML = 
              '<span class="text-[10px] font-mono font-bold tracking-wider uppercase text-slate-400">' + dayOfWeek + '</span>' +
              '<span class="font-mono text-xs font-extrabold text-lime-300 my-0.5">' + dayKey + '</span>' +
              '<span class="text-[9px] font-mono text-emerald-400 font-bold">PTO</span>';
          } else if (isMissing) {
            chip.className = 'eva-pod px-3 py-2 border-rose-500/30 bg-[#160709] flex flex-col items-center min-w-[68px] text-center rounded-xl';
            chip.innerHTML = 
              '<span class="text-[10px] font-mono font-bold tracking-wider uppercase text-slate-400">' + dayOfWeek + '</span>' +
              '<span class="font-mono text-xs font-extrabold text-rose-300 my-0.5">' + dayKey + '</span>' +
              '<span class="text-[9px] font-mono font-bold text-rose-400">VACÍO</span>';
          } else {
            chip.className = 'eva-pod px-3 py-2 border-white/[0.08] bg-[#070D0A] flex flex-col items-center min-w-[68px] text-center rounded-xl';
            chip.innerHTML = 
              '<span class="text-[10px] font-mono font-bold tracking-wider uppercase text-slate-400">' + dayOfWeek + '</span>' +
              '<span class="font-mono text-xs font-extrabold text-slate-200 my-0.5">' + dayKey + '</span>' +
              '<span class="text-[9px] font-mono font-bold text-emerald-400">OK</span>';
          }
          return chip;
        };

        if (gridHome) gridHome.appendChild(createChip());
        if (gridFull) gridFull.appendChild(createChip());

        cur.setUTCDate(cur.getUTCDate() + 1);
      }
    }

    function renderSnapshotsTable(snapshots) {
      const countEl = document.getElementById('snapshots-count');
      if (countEl) countEl.textContent = snapshots.length + ' registros';

      const tbody = document.getElementById('snapshots-tbody');
      if (!tbody) return;

      tbody.innerHTML = '';
      snapshots.forEach(s => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-white/[0.03] transition-colors';

        const openBadge = s.registration_open 
          ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-lime-400/20 text-lime-300 border border-lime-400/40">Abierto</span>' 
          : '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-white/[0.04] text-slate-400 border border-white/[0.08]">Cerrado</span>';
        
        const alertBadge = s.alert_sent 
          ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Enviada</span>' 
          : '<span class="text-slate-500 text-[10px] font-mono">No</span>';

        tr.innerHTML = 
          '<td class="py-2.5 px-3.5 font-mono text-lime-400 font-bold">#' + s.id + '</td>' +
          '<td class="py-2.5 px-3.5 text-slate-200 font-mono text-[11px] tabular-data">' + formatTime(s.checked_at) + '</td>' +
          '<td class="py-2.5 px-3.5">' + openBadge + '</td>' +
          '<td class="py-2.5 px-3.5 font-mono font-bold text-white tabular-data">' + (s.marked_slots || 0) + '</td>' +
          '<td class="py-2.5 px-3.5">' + alertBadge + '</td>';
        tbody.appendChild(tr);
      });
    }

    // Manual check trigger with tactile feedback and native hardware bridge
    async function triggerCheck() {
      const btn = document.getElementById('btn-check');
      const text = document.getElementById('check-text');
      const sidebarBtn = document.getElementById('sidebar-btn-check');
      const sidebarText = document.getElementById('sidebar-check-text');

      if (window.WorkScheduleNative) {
        if (typeof window.WorkScheduleNative.triggerHaptic === 'function') {
          window.WorkScheduleNative.triggerHaptic();
        }
        if (typeof window.WorkScheduleNative.refreshWidgets === 'function') {
          window.WorkScheduleNative.refreshWidgets();
        }
      }

      if (btn) btn.disabled = true;
      if (text) text.textContent = 'Verificando...';
      if (sidebarBtn) sidebarBtn.disabled = true;
      if (sidebarText) sidebarText.textContent = 'Verificando...';

      try {
        const res = await fetch('/check');
        const data = await res.json();
        await loadDashboard();
      } catch (err) {
        alert('Error en verificación: ' + err.message);
      } finally {
        if (btn) btn.disabled = false;
        if (text) text.textContent = 'Verificar';
        if (sidebarBtn) sidebarBtn.disabled = false;
        if (sidebarText) sidebarText.textContent = 'Verificar Ahora';
      }
    }

    // Unified test notifications dispatcher
    async function triggerUnifiedTestNotification() {
      const btn = document.getElementById('btn-unified-test');
      const text = document.getElementById('unified-test-text');
      if (btn) btn.disabled = true;
      if (text) text.textContent = 'Enviando...';

      if (window.WorkScheduleNative && typeof window.WorkScheduleNative.testNotification === 'function') {
        window.WorkScheduleNative.testNotification();
        if (typeof window.WorkScheduleNative.triggerHaptic === 'function') {
          window.WorkScheduleNative.triggerHaptic();
        }
      }

      try {
        const res = await fetch('/api/test-notifications');
        const data = await res.json();
        if (!window.WorkScheduleNative) {
          alert('Notificación de prueba disparada simultáneamente en tu PC, navegador móvil y APK Android.');
        }
      } catch (err) {
        if (!window.WorkScheduleNative) {
          alert('Error al enviar alerta: ' + err.message);
        }
      } finally {
        if (btn) btn.disabled = false;
        if (text) text.textContent = 'Probar Alertas';
      }
    }

    // Calendar Data Loader (/api/calendar)
    async function loadCalendarData() {
      try {
        const res = await fetch('/api/calendar');
        if (!res.ok) return;
        const data = await res.json();

        const totalEl = document.getElementById('cal-total');
        const confEl = document.getElementById('cal-confirmed');
        const pendEl = document.getElementById('cal-pending');
        const syncEl = document.getElementById('calendar-last-sync');
        const listEl = document.getElementById('calendar-shifts-container');

        if (totalEl) totalEl.textContent = data.totalShifts || 0;
        if (confEl) confEl.textContent = data.confirmedShifts || 0;
        if (pendEl) {
          pendEl.textContent = data.pendingShifts || 0;
          if (data.pendingShifts > 0) {
            pendEl.className = 'block font-mono text-xl sm:text-2xl font-extrabold text-amber-400 animate-led tabular-data';
          } else {
            pendEl.className = 'block font-mono text-xl sm:text-2xl font-extrabold text-slate-400 tabular-data';
          }
        }
        if (syncEl) syncEl.textContent = 'Actualizado: ' + (data.checkedAt ? formatTime(data.checkedAt) : 'reciente');

        if (listEl) {
          if (!data.shifts || data.shifts.length === 0) {
            listEl.innerHTML = '<div class="text-xs text-slate-500 font-mono text-center py-4 bg-[#060B08] rounded-xl border border-white/[0.05]">No hay turnos registrados en este período.</div>';
          } else {
            listEl.innerHTML = '';
            data.shifts.slice(0, 10).forEach(s => {
              const item = document.createElement('div');
              item.className = 'eva-pod px-4 py-3 flex items-center justify-between text-xs font-mono rounded-xl';
              const isConf = s.isConfirmed !== false;
              item.innerHTML = 
                '<div class="flex items-center gap-3">' +
                  '<span class="w-2 h-2 rounded-full ' + (isConf ? 'bg-lime-400' : 'bg-amber-400 animate-led') + '"></span>' +
                  '<span class="font-extrabold text-white tabular-data">' + (s.date || '--') + '</span>' +
                  '<span class="text-slate-400 tabular-data">' + (s.time || '') + '</span>' +
                '</div>' +
                '<div class="flex items-center gap-2">' +
                  (!isConf ? '<button data-shift-id="' + s.id + '" onclick="confirmShift(this.dataset.shiftId)" class="px-2.5 py-1 rounded-lg text-[10px] font-mono font-extrabold bg-lime-400 text-slate-950 hover:bg-lime-300 btn-tactile shadow-sm shadow-lime-500/30"> Confirmar (1-Click)</button>' : '') +
                  '<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ' + 
                    (isConf ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30') + '">' +
                    (s.status || (isConf ? 'CONFIRMADO' : 'PENDIENTE')) +
                  '</span>' +
                '</div>';
              listEl.appendChild(item);
            });
          }
        }
      } catch (err) {
        console.warn('Error cargando calendario:', err);
      }
    }

    // 1-Click Shift Confirmation (/api/shifts/respond)
    async function confirmShift(shiftId) {
      if (!confirm('¿Deseas confirmar este turno asignado en Work Schedule?')) return;
      try {
        const res = await fetch('/api/shifts/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ shiftId, action: 'confirm' })
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Error al confirmar turno');
        if (window.WorkScheduleNative && window.WorkScheduleNative.triggerHaptic) {
          window.WorkScheduleNative.triggerHaptic();
        }
        alert(' ' + (d.message || 'Turno confirmado con éxito'));
        await loadCalendarData();
      } catch (e) {
        alert('Error: ' + e.message);
      }
    }

    // Radar de Horas Extras & Turnos Vacíos (/api/calendar/empty-shift-alert)
    async function loadEmptyShiftAlert() {
      try {
        const res = await fetch('/api/calendar/empty-shift-alert');
        if (!res.ok) return;
        const data = await res.json();
        const banner = document.getElementById('empty-shift-alert-banner');
        const msg = document.getElementById('empty-shift-msg');
        if (banner && data.active && data.message) {
          banner.classList.remove('hidden');
          if (msg) msg.textContent = data.message;
        } else if (banner) {
          banner.classList.add('hidden');
        }
      } catch (e) {}
    }

    // Liquidación Salarial Mensual (/api/settlement/me)
    async function loadSettlementData() {
      try {
        const now = new Date();
        const monthStart = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-01';
        const res = await fetch('/api/settlement/me?monthStart=' + monthStart);
        if (!res.ok) return;
        const data = await res.json();
        const badge = document.getElementById('settlement-status-badge');
        const txt = document.getElementById('settlement-response-txt');
        const btn = document.getElementById('btn-approve-settlement');
        
        const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const mLabel = document.getElementById('settlement-month-label');
        if (mLabel) mLabel.textContent = monthNames[now.getMonth()] + ' ' + now.getFullYear();

        if (data.settlement && data.settlement.response === 'agree') {
          if (badge) {
            badge.className = 'text-xs font-mono font-bold px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
            badge.textContent = 'APROBADO (AGREE)';
          }
          if (txt) txt.textContent = 'Aprobado el ' + (data.settlement.created_at ? data.settlement.created_at.slice(0, 10) : 'reciente');
          if (btn) {
            btn.disabled = true;
            btn.className = 'w-full py-2 px-3 rounded-xl bg-white/[0.05] text-slate-500 text-xs font-mono font-bold cursor-not-allowed';
            btn.textContent = 'Liquidación Ya Aprobada';
          }
        } else {
          if (badge) {
            badge.className = 'text-xs font-mono font-bold px-3 py-1 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30';
            badge.textContent = 'PENDIENTE DE APROBAR';
          }
          if (txt) txt.textContent = 'Pendiente de revisión';
          if (btn) {
            btn.disabled = false;
            btn.className = 'w-full py-2 px-3 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 text-xs font-mono font-extrabold btn-tactile';
            btn.textContent = 'Aprobar Liquidación';
          }
        }
      } catch (e) {}
    }

    async function approveSettlement() {
      if (!confirm('¿Deseas enviar tu conformidad (AGREE) a la liquidación salarial de este mes?')) return;
      try {
        const now = new Date();
        const monthStart = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-01';
        const res = await fetch('/api/settlement/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            monthStart: monthStart,
            response: 'agree',
            reason: null
          })
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Error al aprobar liquidación');
        if (window.WorkScheduleNative && window.WorkScheduleNative.triggerHaptic) {
          window.WorkScheduleNative.triggerHaptic();
        }
        alert('¡Liquidación mensual aprobada y registrada en Work Schedule!');
        await loadSettlementData();
      } catch (e) {
        alert('Error: ' + e.message);
      }
    }

    // Programador de Auto-Disponibilidad (Auto-Fill Rule Handlers)
    let selectedDays = new Set([1, 2, 3, 4, 5]);

    function toggleDayChip(btn, dayNum) {
      if (selectedDays.has(dayNum)) {
        if (selectedDays.size === 1) return;
        selectedDays.delete(dayNum);
        btn.className = 'day-chip py-3 px-1 rounded-xl bg-[#060B08] text-slate-400 border border-white/[0.08] text-center font-mono text-xs font-extrabold btn-tactile';
      } else {
        selectedDays.add(dayNum);
        btn.className = 'day-chip active py-3 px-1 rounded-xl bg-lime-400/20 text-lime-300 border border-lime-400/40 text-center font-mono text-xs font-extrabold btn-tactile';
      }
      updateAutoFillPreview();
    }

    function updateAutoFillPreview() {
      const startEl = document.getElementById('af-start-date');
      const endEl = document.getElementById('af-end-date');
      const hourEl = document.getElementById('af-start-hour');
      const durEl = document.getElementById('af-duration');
      const roleEl = document.getElementById('af-role');
      const badge = document.getElementById('af-slots-count-badge');
      const txt = document.getElementById('af-summary-text');

      if (!startEl || !endEl || !hourEl || !durEl || !badge || !txt) return;

      const start = new Date(startEl.value + 'T12:00:00Z');
      const end = new Date(endEl.value + 'T12:00:00Z');
      const dur = parseInt(durEl.value, 10) || 4;
      const startHour = parseInt(hourEl.value, 10) || 10;
      const endHour = startHour + dur;

      let validDays = 0;
      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end >= start) {
        const cur = new Date(start);
        while (cur <= end) {
          const jsDay = cur.getUTCDay();
          const dayNum = jsDay === 0 ? 7 : jsDay;
          if (selectedDays.has(dayNum)) validDays++;
          cur.setUTCDate(cur.getUTCDate() + 1);
        }
      }

      const totalSlots = validDays * dur;
      badge.textContent = totalSlots + ' slots';
      
      const dayNames = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' };
      const sortedDays = Array.from(selectedDays).sort().map(d => dayNames[d]).join(', ');

      const kstStartHour = (startHour + 14) % 24;
      const kstEndHour = (endHour + 14) % 24;

      txt.innerHTML = 
        '<span class="text-white font-bold">' + validDays + ' días</span> (' + sortedDays + ') × ' +
        '<span class="text-lime-400 font-bold">' + dur + ' horas</span> = ' +
        '<span class="text-white font-extrabold">' + totalSlots + ' slots</span>.<br>' +
        'Horario Ecuador: <span class="text-slate-200">' + String(startHour).padStart(2,'0') + ':00 &rarr; ' + String(endHour).padStart(2,'0') + ':00 ECT</span> ' +
        '(Equivalente Seúl: <span class="text-emerald-400 font-bold">' + String(kstStartHour).padStart(2,'0') + ':00 &rarr; ' + String(kstEndHour).padStart(2,'0') + ':00 KST</span>).';
    }

    async function loadAutoFillRule() {
      try {
        const res = await fetch('/api/availability/rule');
        if (!res.ok) return;
        const rule = await res.json();
        if (rule.daysOfWeek) {
          selectedDays = new Set(rule.daysOfWeek);
          document.querySelectorAll('.day-chip').forEach(btn => {
            const d = parseInt(btn.dataset.day, 10);
            if (selectedDays.has(d)) {
              btn.className = 'day-chip active py-3 px-1 rounded-xl bg-lime-400/20 text-lime-300 border border-lime-400/40 text-center font-mono text-xs font-extrabold btn-tactile';
            } else {
              btn.className = 'day-chip py-3 px-1 rounded-xl bg-[#060B08] text-slate-400 border border-white/[0.08] text-center font-mono text-xs font-extrabold btn-tactile';
            }
          });
        }
        if (rule.startHourEct !== undefined) {
          const h = document.getElementById('af-start-hour');
          if (h) h.value = String(rule.startHourEct);
        }
        if (rule.durationHours) {
          const d = document.getElementById('af-duration');
          if (d) d.value = String(rule.durationHours);
        }
        if (rule.role) {
          const r = document.getElementById('af-role');
          if (r) r.value = rule.role;
        }

        const startEl = document.getElementById('af-start-date');
        const endEl = document.getElementById('af-end-date');
        if (startEl && !startEl.value) {
          const today = new Date();
          const nextMon = new Date(today);
          nextMon.setDate(today.getDate() + ((1 + 7 - today.getDay()) % 7 || 7));
          startEl.value = nextMon.toISOString().slice(0, 10);
          const nextSun = new Date(nextMon);
          nextSun.setDate(nextMon.getDate() + 6);
          if (endEl) endEl.value = nextSun.toISOString().slice(0, 10);
        }
        updateAutoFillPreview();
      } catch (e) {}
    }

    async function submitAutoFill() {
      const btn = document.getElementById('btn-submit-autofill');
      const msg = document.getElementById('af-result-msg');
      const startEl = document.getElementById('af-start-date');
      const endEl = document.getElementById('af-end-date');
      const hourEl = document.getElementById('af-start-hour');
      const durEl = document.getElementById('af-duration');
      const roleEl = document.getElementById('af-role');
      const autoSubEl = document.getElementById('af-auto-submit');

      if (!startEl.value || !endEl.value) {
        alert('Selecciona las fechas de inicio y fin del período');
        return;
      }

      if (!confirm('¿Deseas enviar los slots de disponibilidad programados a Work Schedule?')) return;

      btn.disabled = true;
      btn.innerHTML = '<span class="animate-spin mr-2"></span> Subiendo a Work Schedule...';
      if (msg) msg.className = 'hidden';

      try {
        const payload = {
          startDate: startEl.value,
          endDate: endEl.value,
          daysOfWeek: Array.from(selectedDays),
          startHourEct: parseInt(hourEl.value, 10),
          durationHours: parseInt(durEl.value, 10),
          role: roleEl.value,
          autoSubmit: autoSubEl.checked
        };

        const res = await fetch('/api/availability/auto-fill', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Error al auto-llenar disponibilidad');

        if (window.WorkScheduleNative && window.WorkScheduleNative.triggerHaptic) {
          window.WorkScheduleNative.triggerHaptic();
        }

        if (msg) {
          msg.className = 'p-3.5 rounded-xl text-xs font-mono bg-lime-500/20 text-lime-300 border border-lime-500/30';
          msg.innerHTML = '<strong>' + d.message + '</strong>' + 
            (d.periodCompleted ? '<br> Período confirmado oficialmente (period-complete).' : '') +
            (d.errors && d.errors.length ? '<br><span class="text-amber-400">Avisos: ' + d.errors.join(', ') + '</span>' : '');
        }

        await loadDashboard();
      } catch (err) {
        if (msg) {
          msg.className = 'p-3.5 rounded-xl text-xs font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30';
          msg.textContent = 'Error: ' + err.message;
        }
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg><span>Subir Disponibilidad a Work Schedule</span>';
      }
    }

    async function completePeriodNow() {
      if (!confirm('¿Deseas confirmar y cerrar formalmente el período de disponibilidad en Work Schedule (period-complete)?')) return;
      try {
        const res = await fetch('/api/availability/period-complete', { method: 'POST' });
        const d = await res.json();
        if (!res.ok || !d.success) throw new Error(d.error || 'Error al cerrar período');
        if (window.WorkScheduleNative && window.WorkScheduleNative.triggerHaptic) {
          window.WorkScheduleNative.triggerHaptic();
        }
        alert('Período de disponibilidad confirmado y cerrado formalmente en Work Schedule.');
        await loadDashboard();
      } catch (e) {
        alert('Error: ' + e.message);
      }
    }

    // PTO Data Loader & Handlers (/pto)
    async function loadPtoData() {
      const container = document.getElementById('pto-list-container');
      if (!container) return;

      try {
        const res = await fetch('/pto');
        if (!res.ok) throw new Error('Error al consultar PTO');
        const ptoList = await res.json();

        if (!ptoList || ptoList.length === 0) {
          container.innerHTML = '<div class="text-xs text-slate-500 font-mono text-center py-4 bg-[#060B08] rounded-xl border border-white/[0.05]">No hay períodos de descanso registrados actualmente.</div>';
          return;
        }

        container.innerHTML = '';
        ptoList.forEach(p => {
          const item = document.createElement('div');
          item.className = 'eva-pod p-3.5 flex items-center justify-between gap-3 text-xs';
          item.innerHTML = 
            '<div>' +
              '<div class="flex items-center gap-2">' +
                '<span class="font-mono font-bold text-white text-sm">' + p.start_date + ' &rarr; ' + p.end_date + '</span>' +
                '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">PTO</span>' +
              '</div>' +
              '<p class="text-[11px] text-slate-400 mt-0.5 font-medium">' + (p.reason || 'Sin motivo especificado') + '</p>' +
            '</div>' +
            '<button onclick="deletePto(' + p.id + ')" class="text-xs text-rose-400 hover:text-rose-300 font-mono px-3 py-1.5 rounded-lg border border-rose-500/20 hover:border-rose-500/40 btn-tactile">' +
              'Eliminar' +
            '</button>';
          container.appendChild(item);
        });

      } catch (err) {
        container.innerHTML = '<div class="text-xs text-rose-400 font-mono text-center py-3">Error cargando PTO: ' + err.message + '</div>';
      }
    }

    async function handlePtoSubmit(e) {
      e.preventDefault();
      const start = document.getElementById('pto-start').value;
      const end = document.getElementById('pto-end').value;
      const reason = document.getElementById('pto-reason').value;
      const btn = document.getElementById('btn-save-pto');

      if (!start || !end) {
        alert('Por favor especifica fecha de inicio y fin.');
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Guardando...';

      try {
        const res = await fetch('/pto', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ start_date: start, end_date: end, reason: reason })
        });
        const data = await res.json();
        if (res.ok) {
          document.getElementById('pto-form').reset();
          await loadPtoData();
          await triggerCheck();
          alert('Período de descanso registrado correctamente.');
        } else {
          alert('Error: ' + (data.error || 'No se pudo guardar'));
        }
      } catch (err) {
        alert('Error en conexión: ' + err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Guardar Período de Descanso';
      }
    }

    async function deletePto(id) {
      if (!confirm('¿Deseas eliminar este período de descanso?')) return;
      try {
        const res = await fetch('/pto?id=' + id, { method: 'DELETE' });
        if (res.ok) {
          await loadPtoData();
          await triggerCheck();
        } else {
          alert('Error eliminando PTO');
        }
      } catch (err) {
        alert('Error: ' + err.message);
      }
    }

    // =========================================================
    // SESSION ENGAGEMENT & NOTION LOGIC (/api/session-engagement)
    // =========================================================
    let currentEngagementMode = 'story'; // 'story' | 'pto'
    let activeEngagementData = null;
    let engagementCountdownTimer = null;

    function setEngagementMode(mode) {
      currentEngagementMode = mode;
      const btnStory = document.getElementById('btn-mode-story');
      const btnPto = document.getElementById('btn-mode-pto');
      const inputsContainer = document.getElementById('eng-inputs-container');
      const ptoNotice = document.getElementById('eng-pto-notice');
      const btnSubmitText = document.getElementById('btn-eng-submit-text');

      if (mode === 'pto') {
        if (btnStory) {
          btnStory.className = 'px-3 py-1.5 rounded-lg font-semibold text-slate-400 hover:text-white btn-tactile';
        }
        if (btnPto) {
          btnPto.className = 'px-3 py-1.5 rounded-lg font-bold bg-cyan-400 text-slate-950 btn-tactile';
        }
        if (inputsContainer) inputsContainer.classList.add('hidden');
        if (ptoNotice) ptoNotice.classList.remove('hidden');
        if (btnSubmitText) btnSubmitText.textContent = 'Confirmar PTO y Abrir Notion';
      } else {
        if (btnStory) {
          btnStory.className = 'px-3 py-1.5 rounded-lg font-bold bg-lime-400 text-slate-950 btn-tactile';
        }
        if (btnPto) {
          btnPto.className = 'px-3 py-1.5 rounded-lg font-semibold text-slate-400 hover:text-white btn-tactile';
        }
        if (inputsContainer) inputsContainer.classList.remove('hidden');
        if (ptoNotice) ptoNotice.classList.add('hidden');
        if (btnSubmitText) btnSubmitText.textContent = 'Guardar y Abrir Notion';
      }
      updateEngagementPreview();
    }

    function updateEngagementPreview() {
      const previewEl = document.getElementById('eng-live-preview');
      if (!previewEl) return;

      if (currentEngagementMode === 'pto') {
        previewEl.textContent = 'PTO';
        previewEl.className = 'p-3.5 rounded-xl bg-[#060B08] border border-cyan-500/30 font-mono text-xs text-cyan-300 font-bold';
        return;
      }

      previewEl.className = 'p-3.5 rounded-xl bg-[#060B08] border border-white/[0.08] font-mono text-xs text-slate-300 min-h-[70px] whitespace-pre-line leading-relaxed';
      const who = document.getElementById('eng-who')?.value?.trim() || '...';
      const said = document.getElementById('eng-said')?.value?.trim() || '...';
      const surprised = document.getElementById('eng-surprised')?.value?.trim() || '...';

      previewEl.textContent = [
        'Who: ' + who,
        'Said: "' + said + '"',
        'Surprised: ' + surprised
      ].join(String.fromCharCode(10));
    }

    function toggleEditEngagement() {
      const editorCard = document.getElementById('eng-editor-card');
      const submittedPod = document.getElementById('eng-submitted-pod');
      if (editorCard) editorCard.classList.remove('hidden');
      if (submittedPod) submittedPod.classList.add('hidden');
    }

    function updateEngagementCountdown() {
      if (!activeEngagementData || !activeEngagementData.deadline_utc_ms) return;
      const now = Date.now();
      const diffMs = activeEngagementData.deadline_utc_ms - now;

      const daysEl = document.getElementById('eng-cd-days');
      const hoursEl = document.getElementById('eng-cd-hours');
      const minsEl = document.getElementById('eng-cd-mins');
      const secsEl = document.getElementById('eng-cd-secs');

      if (diffMs <= 0) {
        if (daysEl) daysEl.textContent = '00';
        if (hoursEl) hoursEl.textContent = '00';
        if (minsEl) minsEl.textContent = '00';
        if (secsEl) secsEl.textContent = '00';
        return;
      }

      const totalSec = Math.floor(diffMs / 1000);
      const days = Math.floor(totalSec / 86400);
      const hours = Math.floor((totalSec % 86400) / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;

      const pad = (n) => String(n).padStart(2, '0');
      if (daysEl) daysEl.textContent = pad(days);
      if (hoursEl) hoursEl.textContent = pad(hours);
      if (minsEl) minsEl.textContent = pad(mins);
      if (secsEl) secsEl.textContent = pad(secs);
    }

    async function loadEngagementData() {
      try {
        const res = await fetch('/api/session-engagement');
        if (!res.ok) return;
        const data = await res.json();
        const active = data.active_week;
        activeEngagementData = active;

        // Banner in Tab Home
        const homeBanner = document.getElementById('engagement-alert-banner');
        const bannerWeek = document.getElementById('banner-eng-week');
        const navEngBadge = document.getElementById('nav-eng-badge');
        const mEngBadge = document.getElementById('m-eng-badge');

        if (active) {
          const isPending = active.status === 'PENDING';

          if (isPending) {
            if (homeBanner) homeBanner.classList.remove('hidden');
            if (bannerWeek) bannerWeek.textContent = active.column_name;
            if (navEngBadge) navEngBadge.classList.remove('hidden');
            if (mEngBadge) mEngBadge.classList.remove('hidden');
          } else {
            if (homeBanner) homeBanner.classList.add('hidden');
            if (navEngBadge) navEngBadge.classList.add('hidden');
            if (mEngBadge) mEngBadge.classList.add('hidden');
          }

          // Tab Engagement Fields
          const titleEl = document.getElementById('eng-week-title');
          const colIdEl = document.getElementById('eng-col-id');
          const statusPill = document.getElementById('eng-status-pill');

          if (titleEl) titleEl.textContent = 'Semana ' + active.column_name;
          if (colIdEl) colIdEl.textContent = active.prop_id || '--';

          if (statusPill) {
            if (active.status === 'COMPLETED') {
              statusPill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-lime-400/20 text-lime-300 border border-lime-400/40';
              statusPill.innerHTML = '<span class="w-2 h-2 rounded-full bg-lime-400"></span><span>REGISTRADO (ALARMAS SILENCIADAS)</span>';
            } else if (active.status === 'PTO') {
              statusPill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-400/20 text-cyan-300 border border-cyan-400/40';
              statusPill.innerHTML = '<span class="w-2 h-2 rounded-full bg-cyan-400"></span><span>MARCADO COMO PTO</span>';
            } else {
              statusPill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40';
              statusPill.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span><span>PENDIENTE DE REPORTE</span>';
            }
          }

          // Show submitted pod if already submitted
          const submittedPod = document.getElementById('eng-submitted-pod');
          const editorCard = document.getElementById('eng-editor-card');
          const submittedDate = document.getElementById('eng-submitted-date');
          const submittedContent = document.getElementById('eng-submitted-content');

          if (!isPending && active.full_report) {
            if (submittedPod) submittedPod.classList.remove('hidden');
            if (editorCard) editorCard.classList.add('hidden');
            if (submittedDate) submittedDate.textContent = active.submitted_at ? formatTime(active.submitted_at) : 'Reciente';
            if (submittedContent) submittedContent.textContent = active.full_report;
          } else {
            if (submittedPod) submittedPod.classList.add('hidden');
            if (editorCard) editorCard.classList.remove('hidden');
          }

          // Start or restart countdown
          if (!engagementCountdownTimer) {
            updateEngagementCountdown();
            engagementCountdownTimer = setInterval(updateEngagementCountdown, 1000);
          }
        }

        // Render recent history table
        const tbody = document.getElementById('eng-history-tbody');
        if (tbody) {
          const list = data.recent_history || [];
          if (list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="py-4 text-center text-slate-500 font-mono">No hay reportes históricos registrados en D1 aún.</td></tr>';
          } else {
            tbody.innerHTML = '';
            list.forEach(row => {
              const tr = document.createElement('tr');
              tr.className = 'hover:bg-white/[0.03] transition-colors border-b border-white/[0.04]';

              let badge = '<span class="text-amber-400 font-bold">PENDIENTE</span>';
              if (row.status === 'COMPLETED') {
                badge = '<span class="text-lime-400 font-bold">REGISTRADO</span>';
              } else if (row.status === 'PTO') {
                badge = '<span class="text-cyan-400 font-bold">PTO</span>';
              }

              const previewSnippet = row.full_report 
                ? (row.full_report.length > 40 ? row.full_report.slice(0, 40) + '...' : row.full_report)
                : '<span class="text-slate-600">--</span>';

              tr.innerHTML = 
                '<td class="py-2.5 px-3 font-mono font-bold text-white">' + row.column_name + '</td>' +
                '<td class="py-2.5 px-3 font-mono text-[11px]">' + badge + '</td>' +
                '<td class="py-2.5 px-3 text-slate-400 font-mono text-[11px]">' + (row.deadline_at ? row.deadline_at.slice(5, 10) : '--') + '</td>' +
                '<td class="py-2.5 px-3 text-slate-300 font-mono text-[11px] truncate max-w-[200px]">' + previewSnippet + '</td>' +
                '<td class="py-2.5 px-3 text-slate-400 font-mono text-[11px]">' + (row.submitted_at ? formatTime(row.submitted_at) : '--') + '</td>';
              tbody.appendChild(tr);
            });
          }
        }
      } catch (err) {
        console.warn('Error cargando session engagement:', err);
      }
    }

    async function handleEngagementSubmit(e) {
      e.preventDefault();
      if (!activeEngagementData) {
        alert('No se detectó un período activo de Session Engagement.');
        return;
      }

      const btn = document.getElementById('btn-eng-submit');
      const btnText = document.getElementById('btn-eng-submit-text');
      const isPto = currentEngagementMode === 'pto';

      let storyWho = '';
      let storySaid = '';
      let storySurprised = '';

      if (!isPto) {
        storyWho = document.getElementById('eng-who')?.value?.trim() || '';
        storySaid = document.getElementById('eng-said')?.value?.trim() || '';
        storySurprised = document.getElementById('eng-surprised')?.value?.trim() || '';

        if (!storyWho || !storySaid || !storySurprised) {
          alert('Por favor completa los 3 campos de la historia (Who, What they said, What surprised you) o selecciona Marcar PTO.');
          return;
        }
      }

      if (btn) btn.disabled = true;
      if (btnText) btnText.textContent = 'Publicando en Notion...';

      try {
        const payload = {
          week_key: activeEngagementData.week_key,
          prop_id: activeEngagementData.prop_id,
          is_pto: isPto,
          story_who: storyWho,
          story_said: storySaid,
          story_surprised: storySurprised,
        };

        const res = await fetch('/api/session-engagement/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          const reportText = data.full_report || (isPto ? 'PTO' : '');
          try {
            if (reportText && navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(reportText);
            }
          } catch (e) {}

          const targetUrl = data.notion_row_url || activeEngagementData?.notion_row_url || data.notion_url || activeEngagementData?.notion_url || 'https://www.notion.so/work-schedule/Session-Engagement-254f09a84bfb80f2b6aae95ba8094bdb';
          window.open(targetUrl, '_blank');

          let msg = 'Session Engagement registrado exitosamente en Work Schedule Monitor (alarmas silenciadas).';
          msg += String.fromCharCode(10) + String.fromCharCode(10) + ' ¡Reporte COPIADO al portapapeles y Notion abierto en tu fila!';
          msg += String.fromCharCode(10) + 'Solo haz clic en tu celda y presiona Ctrl + V.';
          alert(msg);
          await loadEngagementData();
        } else {
          alert('Error al registrar: ' + (data.error || 'Error desconocido'));
        }
      } catch (err) {
        alert('Error en conexión: ' + err.message);
      } finally {
        if (btn) btn.disabled = false;
        if (btnText) btnText.textContent = 'Guardar y Abrir Notion';
      }
    }

    async function handleEngagementSync() {
      const btn = document.getElementById('btn-eng-sync');
      if (btn) btn.classList.add('opacity-50');

      try {
        const res = await fetch('/api/session-engagement/sync', { method: 'POST' });
        const data = await res.json();
        await loadEngagementData();
        alert('Sincronización con Notion completada.');
      } catch (err) {
        alert('Error al sincronizar con Notion: ' + err.message);
      } finally {
        if (btn) btn.classList.remove('opacity-50');
      }
    }

    async function copyEngagementAndOpenNotion() {
      const isPto = currentEngagementMode === 'pto';
      let text = 'PTO';
      if (!isPto) {
        const who = document.getElementById('eng-who')?.value?.trim() || '';
        const said = document.getElementById('eng-said')?.value?.trim() || '';
        const surprised = document.getElementById('eng-surprised')?.value?.trim() || '';
        text = [
          'Who: ' + who,
          'Said: "' + said + '"',
          'Surprised: ' + surprised
        ].join(String.fromCharCode(10));
      }

      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        }
      } catch (e) {}

      const notionUrl = activeEngagementData?.notion_row_url || activeEngagementData?.notion_url || 'https://www.notion.so/work-schedule/Session-Engagement-254f09a84bfb80f2b6aae95ba8094bdb';
      window.open(notionUrl, '_blank');
      alert('Texto copiado al portapapeles.' + String.fromCharCode(10) + 'Abriendo Notion directamente en tu fila. Solo presiona Ctrl + V.');
    }

    async function copySubmittedEngagementAndOpenNotion() {
      const text = document.getElementById('eng-submitted-content')?.textContent?.trim() || '';
      try {
        if (text && navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        }
      } catch (e) {}

      const notionUrl = activeEngagementData?.notion_row_url || activeEngagementData?.notion_url || 'https://www.notion.so/work-schedule/Session-Engagement-254f09a84bfb80f2b6aae95ba8094bdb';
      window.open(notionUrl, '_blank');
      alert('Reporte copiado al portapapeles.' + String.fromCharCode(10) + 'Abriendo Notion directamente en tu fila. Solo haz Ctrl + V.');
    }

    let cachedWorkersList = [];

    async function checkNotionConnectionStatus() {
      const badge = document.getElementById('notion-conn-badge');
      const desc = document.getElementById('notion-conn-desc');

      try {
        const res = await fetch('/api/notion/status');
        if (!res.ok) return;
        const data = await res.json();

        if (data.allWorkers && data.allWorkers.length > 0) {
          cachedWorkersList = data.allWorkers;
          populateWorkerCombobox(cachedWorkersList, data.matchedRowId);
        }

        if (data.connected) {
          if (badge) {
            badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
            badge.textContent = 'CONECTADO';
          }
          if (desc) {
            desc.innerHTML = 'Vinculado a <strong>' + (data.workspaceName || 'Work Schedule Operation (Hub Central)') + '</strong> · Fila activa: <span class="text-lime-300 font-bold">' + (data.matchedRowName || 'Jorge') + '</span>';
          }
        } else {
          if (badge) {
            badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30';
            badge.textContent = 'SELECCIONA FILA';
          }
          if (desc) {
            desc.textContent = 'Selecciona tu nombre en el combobox para activar la sincronización:';
          }
        }
      } catch (err) {
        console.warn('Error verificando estado de Notion:', err);
      }
    }

    function populateWorkerCombobox(workers, selectedId) {
      const combobox = document.getElementById('notion-worker-combobox');
      if (!combobox) return;
      combobox.innerHTML = '<option value="">-- Elige tu fila en Notion --</option>';
      workers.forEach(w => {
        const opt = document.createElement('option');
        opt.value = w.id;
        const icon = w.icon ? (w.icon + ' ') : '';
        opt.textContent = icon + w.name;
        if (selectedId && w.id === selectedId) {
          opt.selected = true;
        }
        combobox.appendChild(opt);
      });
    }

    async function onWorkerComboboxChange(blockId) {
      if (!blockId) return;
      const combobox = document.getElementById('notion-worker-combobox');
      const rawText = combobox?.options[combobox.selectedIndex]?.textContent || '';
      // Quitar el símbolo inicial si existe para el nombre puro
      const name = rawText.replace(/^[^\w\s]+\s*/, '').trim();

      try {
        const res = await fetch('/api/notion/bind-row', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ blockId, name }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          const badge = document.getElementById('notion-conn-badge');
          const desc = document.getElementById('notion-conn-desc');
          if (badge) {
            badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
            badge.textContent = 'CONECTADO';
          }
          if (desc) {
            desc.innerHTML = 'Vinculado a <strong>Work Schedule Operation (Hub Central)</strong> · Fila activa: <span class="text-lime-300 font-bold">' + name + '</span>';
          }
          await loadEngagementData();
        } else {
          alert('Error vinculando fila: ' + (data.error || 'Desconocido'));
        }
      } catch (e) {
        alert('Error de conexión: ' + e.message);
      }
    }

    // Web Push Logic
    function urlBase64ToUint8Array(base64String) {
      const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
      const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
      }
      return outputArray;
    }

    async function initWebPush() {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        updatePushUi(!!sub);

        // Fetch subscriber count
        const countRes = await fetch('/api/push-subscribers');
        if (countRes.ok) {
          const countData = await countRes.json();
          const subCountEl = document.getElementById('subscribers-count');
          if (subCountEl) subCountEl.textContent = countData.count + ' dispositivos activos';
        }
      } catch (err) {
        console.warn('Web push init check:', err);
      }
    }

    function updatePushUi(isSubscribed) {
      const dot = document.getElementById('push-status-dot');
      const text = document.getElementById('push-btn-text');
      const bannerBtn = document.getElementById('banner-btn-push');
      
      if (dot && text) {
        if (isSubscribed) {
          dot.className = 'w-1.5 h-1.5 rounded-full bg-lime-400 animate-led';
          text.textContent = 'Push Activo';
        } else {
          dot.className = 'w-1.5 h-1.5 rounded-full bg-slate-500';
          text.textContent = 'Activar Push';
        }
      }

      if (bannerBtn) {
        if (isSubscribed) {
          bannerBtn.textContent = 'Alertas Activas';
          bannerBtn.className = 'text-xs bg-lime-400 text-slate-950 font-extrabold px-4 py-2 rounded-xl btn-tactile';
        } else {
          bannerBtn.textContent = 'Activar Alertas';
          bannerBtn.className = 'text-xs bg-white text-slate-950 hover:bg-slate-200 font-extrabold px-4 py-2 rounded-xl btn-tactile';
        }
      }
    }

    async function toggleWebPush() {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        alert('Tu navegador no soporta notificaciones Web Push.');
        return;
      }

      try {
        const reg = await navigator.serviceWorker.ready;
        const currentSub = await reg.pushManager.getSubscription();

        if (currentSub) {
          const confirmUnsub = confirm('¿Deseas desactivar las alertas Web Push en este dispositivo?');
          if (!confirmUnsub) return;

          await fetch('/api/unsubscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: currentSub.endpoint }),
          });
          await currentSub.unsubscribe();
          updatePushUi(false);
          alert('Notificaciones Web Push desactivadas.');
        } else {
          const permission = await Notification.requestPermission();
          if (permission !== 'granted') {
            alert('Permiso de notificaciones denegado en el navegador.');
            return;
          }

          const keyRes = await fetch('/api/vapid-public-key');
          const dataKey = await keyRes.json();
          const convertedKey = urlBase64ToUint8Array(dataKey.publicKey);

          const sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: convertedKey,
          });

          await fetch('/api/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sub.toJSON()),
          });

          updatePushUi(true);
          alert('¡Notificaciones Web Push activadas con éxito en este dispositivo!');
        }
      } catch (err) {
        alert('Error en suscripción Web Push: ' + err.message);
      }
    }

    async function logout() {
      if (!confirm('¿Deseas cerrar la sesión en Work Schedule Monitor?')) return;
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch (err) {
        console.error('Error al cerrar sesión:', err);
      }
      location.replace('/');
    }

    function initNativeEnvironment() {
      if (window.WorkScheduleNative) {
        const webDownloadBanner = document.getElementById('web-apk-download-banner');
        if (webDownloadBanner) webDownloadBanner.style.display = 'none';

        const unifiedBtn = document.getElementById('btn-unified-test');
        if (unifiedBtn) {
          const text = document.getElementById('unified-test-text');
          if (text) text.textContent = 'Probar Notificación Nativa';
        }
      } else {
        const isAndroidBrowser = /Android/i.test(navigator.userAgent);
        if (isAndroidBrowser) {
          const webDownloadBanner = document.getElementById('web-apk-download-banner');
          if (webDownloadBanner) webDownloadBanner.classList.remove('hidden');
        }
      }
    }

    // App Initialization
    initNativeEnvironment();
    loadDashboard();
    setInterval(loadDashboard, 30000);

    loadCalendarData();
    setInterval(loadCalendarData, 60000);

    loadEngagementData();
    setInterval(loadEngagementData, 60000);

    loadEmptyShiftAlert();
    setInterval(loadEmptyShiftAlert, 60000);

    loadSettlementData();
    checkNotionConnectionStatus();

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('notion_connected') === '1') {
      alert('¡Tu cuenta de Notion ha sido vinculada con éxito!');
      window.history.replaceState({}, document.title, window.location.pathname);
      switchTab('tab-engagement');
    } else if (urlParams.get('notion_error')) {
      alert('Aviso de Notion: ' + urlParams.get('notion_error'));
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (urlParams.get('tab')) {
      switchTab(urlParams.get('tab'));
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(() => initWebPush())
        .catch(err => console.log('SW registration:', err));
    }
  </script>
</body>
</html>`;
}
