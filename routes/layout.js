// routes/layout.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

// GET /api/layout - Mengambil seluruh denah gudang
router.get('/', authMiddleware, async (req, res) => {
    try {
        // PASTIKAN NAMA TABEL DI SINI HURUF KECIL DAN TANPA TANDA KUTIP
        const layoutData = await pool.query('SELECT * FROM warehouselayout ORDER BY id');
        
        res.json(layoutData.rows);
    } catch (error) {
        console.error('Error fetching warehouse layout:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

module.exports = router;