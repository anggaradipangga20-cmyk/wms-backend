// routes/logs.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

// GET /api/logs - Endpoint untuk mengambil semua log
router.get('/', authMiddleware, async (req, res) => {
    try {
        // === QUERY DIUBAH DI SINI ===
        // Query ini sekarang menggabungkan (JOIN) tabel ActivityLogs dan Users
        // untuk mendapatkan email pengguna berdasarkan user_id.
        const query = `
            SELECT 
                l.id, 
                l.action, 
                l.timestamp, 
                u.email AS user_email
            FROM 
                ActivityLogs l
            JOIN 
                Users u ON l.user_id = u.id
            ORDER BY 
                l.timestamp DESC
            LIMIT 20;
        `;
        const allLogs = await pool.query(query);
        
        // Hasilnya sekarang akan berisi kolom 'user_email'
        res.json(allLogs.rows);

    } catch (error) {
        console.error('Error fetching logs:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

module.exports = router;