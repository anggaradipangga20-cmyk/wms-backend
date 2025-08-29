// middleware/superAdminMiddleware.js
const superAdminMiddleware = (req, res, next) => {
    // Middleware ini dijalankan SETELAH authMiddleware
    if (req.user && req.user.role === 'Super Admin') {
        next(); // Jika user adalah Super Admin, izinkan lanjut
    } else {
        res.status(403).json({ message: 'Access denied. Super Admin role required.' });
    }
};

module.exports = superAdminMiddleware;