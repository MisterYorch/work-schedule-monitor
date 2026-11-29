-- Tabla de caché del sistema para sesiones y estado de monitoreo
CREATE TABLE IF NOT EXISTS system_cache (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
