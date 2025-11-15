/**
 * Authentication Guard Middleware
 * Ensures user is logged in
 */

export function authGuard(req, res, next) {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'You must be logged in to access this resource'
        });
    }

    next();
}

export default authGuard;
