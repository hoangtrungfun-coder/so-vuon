-- Sổ Vườn Cà Phê (SQLite). Bật khóa ngoại mỗi lần mở kết nối.
PRAGMA foreign_keys = ON;
PRAGMA user_version = 1;

CREATE TABLE farms (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  area_m2 REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Dùng chung cho mọi vườn. Tên mùa tính từ ngày, không lưu.
CREATE TABLE seasons (
  id INTEGER PRIMARY KEY,
  start_date TEXT NOT NULL,           -- YYYY-MM-DD
  end_date TEXT,                      -- NULL = đang diễn ra
  CHECK (end_date IS NULL OR end_date >= start_date)
);
-- Chỉ một mùa đang mở
CREATE UNIQUE INDEX one_open_season ON seasons ((end_date IS NULL)) WHERE end_date IS NULL;

CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense')),
  is_labor INTEGER NOT NULL DEFAULT 0,
  UNIQUE (type, name)
);

CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  season_id INTEGER NOT NULL REFERENCES seasons(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  employee_id INTEGER REFERENCES employees(id),
  amount INTEGER NOT NULL CHECK (amount > 0),   -- đồng
  occurred_at TEXT NOT NULL,          -- giờ địa phương, YYYY-MM-DDTHH:MM
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX tx_season_time ON transactions (season_id, occurred_at DESC);

-- Hiện mỗi giao dịch 1 dòng; sau này chia chi chung cho nhiều vườn.
CREATE TABLE allocations (
  transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  farm_id INTEGER NOT NULL REFERENCES farms(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  PRIMARY KEY (transaction_id, farm_id)
);
CREATE INDEX alloc_farm ON allocations (farm_id);

CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);  -- last_farm_id

INSERT INTO farms (name) VALUES ('Vườn của tôi');
INSERT INTO categories (name, type, is_labor) VALUES
  ('Công','expense',1), ('Phân bón','expense',0), ('Thuốc','expense',0),
  ('Nhiên liệu','expense',0), ('Sửa chữa','expense',0), ('Vận chuyển','expense',0), ('Khác','expense',0),
  ('Bán cà phê','income',0), ('Bán phụ phẩm','income',0), ('Thu khác','income',0);
