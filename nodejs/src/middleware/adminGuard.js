/**
 * Admin Guard Middleware
 * Ensures user is an administrator
 */
import userService from '../services/userService.js';

export function adminGuard(req, res, next) {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'You must be logged in'
        });
    }

    const user = userService.findById(req.session.userId);

    if (!user || !user.is_admin) {
        return res.status(403).json({
            error: 'Forbidden',
            message: 'Administrator access required'
        });
    }

    req.user = user;
    next();
}

export default adminGuard;
