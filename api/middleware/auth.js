// api/middleware/auth.js
// Expects "Authorization: Bearer <token>". Sets req.user = { id }.
const jwt = require('jsonwebtoken');

module.exports = function auth(req, res, next) {
  const header = req.header('Authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  try {
    const decoded = jwt.verify(token, req.app.locals.jwtSecret);
    if (!decoded.user || !decoded.user.id) {
      return res.status(401).json({ msg: 'Token is not valid' });
    }
    req.user = decoded.user;
    return next();
  } catch {
    return res.status(401).json({ msg: 'Token is not valid' });
  }
};
