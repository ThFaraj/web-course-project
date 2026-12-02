// Member 1: all access-control checks live in this one file.
//   401 Unauthorized = nobody is logged in (authentication)
//   403 Forbidden    = logged in, but the wrong role (authorization)
const Vitrine = require('../models/Vitrine');

// Usage: router.get('/x', requireRole('seller'), handler)   or   requireRole('customer', 'admin')
function requireRole(...roles) {
  return (req, res, next) => {
    const user = req.session?.user;
    if (!user) {
      return res.status(401).json({ error: 'Please log in first' });
    }
    if (!roles.includes(user.role)) {
      return res.status(403).json({ error: `Only ${roles.join(' or ')} accounts can do this` });
    }
    next();
  };
}

// For sellers: loads THEIR OWN vitrine into req.vitrine.
// Every seller query then uses req.vitrine._id, so a seller can never touch another vitrine.
async function loadMyVitrine(req, res, next) {
  try {
    const userId = req.session?.user?.id;
    req.vitrine = await Vitrine.findOne({ sellerId: userId });
    if (!req.vitrine) {
      return res.status(404).json({ error: 'Create your vitrine first', code: 'NO_VITRINE' });
    }
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireRole, loadMyVitrine };
