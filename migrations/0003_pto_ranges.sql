-- Tabla de períodos de descanso / PTO (Paid Time Off)
CREATE TABLE IF NOT EXISTS pto_ranges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  start_date TEXT NOT NULL,         -- '2026-12-03'
  end_date TEXT NOT NULL,           -- '2026-12-15'
  reason TEXT DEFAULT 'PTO',
  source TEXT DEFAULT 'manual',     -- 'manual', 'user_stated' o 'bursalab_api'
  external_id TEXT UNIQUE,          -- ID UUID de BursaLab / Work Schedule
  status TEXT DEFAULT 'approved',   -- 'pending', 'checked', 'approved', etc.
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_pto_ranges_external_id ON pto_ranges(external_id);

-- Agregar columna pto_days a availability_snapshots si no existe
-- (Nota: ya ejecutado en D1 remoto)
