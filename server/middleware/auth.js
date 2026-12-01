// Member 1: all access-control checks live in this one file.
//   401 Unauthorized = nobody is logged in (authentication)
//   403 Forbidden    = logged in, but the wrong role (authorization)
const { db } = require('../db');

// Usage: router.get('/x', requireRole('seller'), handler)   or   requireRole('customer', 'admin')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user) {
      return res.status(401).json({ error: 'Please log in first' });
    }
    if (!roles.includes(req.session.user.role)) {
      return res.status(403).json({ error: `Only ${roles.join(' or ')} accounts can do this` });
    }
    next();
  };
}

// For sellers: loads THEIR OWN vitrine into req.vitrine.
// Every seller query then uses req.vitrine.id, so a seller can never touch another vitrine.
function loadMyVitrine(req, res, next) {
  req.vitrine = db.prepare('SELECT * FROM vitrines WHERE seller_id = ?').get(req.session.user.id);
  if (!req.vitrine) {
    return res.status(404).json({ error: 'Create your vitrine first', code: 'NO_VITRINE' });
  }
  next();
}

module.exports = { requireRole, loadMyVitrine };
