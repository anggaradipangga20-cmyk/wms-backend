// middleware/authMiddleware.js
const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
    // 1. Ambil token dari header 'Authorization'
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Formatnya: "Bearer TOKEN"

    // 2. Jika tidak ada token, kirim error
    if (token == null) {
        return res.status(401).json({ message: 'No token, authorization denied' });
    }

    // 3. Verifikasi token
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => { // <-- PERUBAHAN DI BARIS INI
        if (err) {
            // Jika token tidak valid (misalnya, sudah expired)
            return res.status(403).json({ message: 'Token is not valid' });
        }
        // 4. Jika valid, simpan data user di request dan lanjutkan
        req.user = user;
        next(); // Lanjut ke proses selanjutnya (logic endpoint)
    });
};

module.exports = authMiddleware;