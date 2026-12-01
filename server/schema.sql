-- =====================================================================
-- Vitrine Platform: database schema (SQLite), 9 tables
-- server/db.js runs this file on every start ("IF NOT EXISTS" makes it safe).
-- Each member owns the tables in their section.
-- =====================================================================

-- ------------------------- Member 1 ----------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,                       -- bcrypt hash, never the real password
  role          TEXT    NOT NULL CHECK (role IN ('customer', 'seller', 'admin')),
  created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------- Member 2 ----------------------------------
CREATE TABLE IF NOT EXISTS vitrines (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id     INTEGER NOT NULL UNIQUE REFERENCES users(id),   -- UNIQUE = one vitrine per seller
  name          TEXT    NOT NULL,
  description   TEXT,
  logo_url      TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  status        TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  vitrine_id  INTEGER NOT NULL REFERENCES vitrines(id),
  name        TEXT    NOT NULL COLLATE NOCASE,
  UNIQUE (vitrine_id, name)                              -- no duplicate names inside one vitrine
);

CREATE TABLE IF NOT EXISTS products (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  vitrine_id   INTEGER NOT NULL REFERENCES vitrines(id),
  category_id  INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,  -- a category with products cannot be deleted
  name         TEXT    NOT NULL,
  description  TEXT,
  image_url    TEXT,
  price        REAL    NOT NULL CHECK (price >= 0),
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),       -- availability only, no stock counts
  created_at   TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------- Member 3 ----------------------------------
CREATE TABLE IF NOT EXISTS favorites (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id)                      -- a product is saved at most once per user
);

-- ------------------------- Member 4 ----------------------------------
CREATE TABLE IF NOT EXISTS carts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL UNIQUE REFERENCES users(id),     -- one cart per customer
  vitrine_id  INTEGER REFERENCES vitrines(id),                  -- the ONE vitrine this cart is locked to (NULL = empty)
  created_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cart_items (
  cart_id     INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL CHECK (quantity >= 1),
  PRIMARY KEY (cart_id, product_id)                      -- same product twice = one row with a bigger quantity
);

CREATE TABLE IF NOT EXISTS orders (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  vitrine_id  INTEGER NOT NULL REFERENCES vitrines(id),
  status      TEXT    NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'accepted', 'ready', 'completed')),
  total       REAL    NOT NULL CHECK (total >= 0),
  created_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INTEGER REFERENCES products(id) ON DELETE SET NULL,  -- history survives if the product is deleted
  product_name TEXT    NOT NULL,                                    -- copied at order time
  unit_price   REAL    NOT NULL CHECK (unit_price >= 0),            -- copied at order time
  quantity     INTEGER NOT NULL CHECK (quantity >= 1)
);

-- ------------------- Business-rule safety nets -----------------------
-- The API checks these rules first and returns 409 with a clear message.
-- The triggers make the database refuse bad data even if the API forgets.

-- Rule 1 (Member 4): every item in a cart comes from the cart's ONE vitrine.
CREATE TRIGGER IF NOT EXISTS cart_single_vitrine
BEFORE INSERT ON cart_items
WHEN (SELECT vitrine_id FROM carts WHERE id = NEW.cart_id)
     IS NOT (SELECT vitrine_id FROM products WHERE id = NEW.product_id)
BEGIN
  SELECT RAISE(ABORT, 'A cart can only contain products from one vitrine');
END;

-- Rule 2 (Member 4): status moves one step forward only:
-- pending -> accepted -> ready -> completed
CREATE TRIGGER IF NOT EXISTS order_status_flow
BEFORE UPDATE OF status ON orders
WHEN NOT ((OLD.status = 'pending'  AND NEW.status = 'accepted')
       OR (OLD.status = 'accepted' AND NEW.status = 'ready')
       OR (OLD.status = 'ready'    AND NEW.status = 'completed'))
BEGIN
  SELECT RAISE(ABORT, 'Invalid order status transition');
END;
