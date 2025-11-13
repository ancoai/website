export function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  if (req.session.user.is_blocked) {
    return res.status(403).json({ error: 'user_blocked' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user || !req.session.user.is_admin) {
    return res.status(403).json({ error: 'forbidden' });
  }
  next();
}
