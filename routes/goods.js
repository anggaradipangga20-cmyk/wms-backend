// routes/goods.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

// POST /api/goods - Endpoint untuk menambahkan barang baru
router.post('/', authMiddleware, async (req, res) => {
    const { soNumber, itemName, quantity, notes } = req.body;
    const userId = req.user.userId;

    if (!soNumber || !quantity) {
        return res.status(400).json({ message: 'SO Number and quantity are required' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const goodsQuery = `
            INSERT INTO Goods (so_number, item_name, quantity, notes) 
            VALUES ($1, $2, $3, $4) RETURNING id;
        `;
        const newGood = await client.query(goodsQuery, [soNumber, itemName, quantity, notes]);
        const newGoodId = newGood.rows[0].id;
        const logAction = `Received item ${soNumber}, Qty: ${quantity}`;
        const logQuery = `
            INSERT INTO ActivityLogs (action, user_id) VALUES ($1, $2);
        `;
        await client.query(logQuery, [logAction, userId]);
        await client.query('COMMIT');
        res.status(201).json({ message: 'Good received and logged successfully', goodId: newGoodId });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error receiving good:', error);
        res.status(500).json({ message: 'Internal server error' });
    } finally {
        client.release();
    }
});

// PUT /api/goods/:id - Endpoint untuk mengedit detail barang
router.put('/:id', authMiddleware, async (req, res) => {
    const { id } = req.params;
    const { quantity, notes } = req.body;
    const userId = req.user.userId;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const oldData = await client.query('SELECT so_number, quantity FROM Goods WHERE id = $1', [id]);
        const soNumber = oldData.rows[0].so_number;
        const oldQuantity = oldData.rows[0].quantity;
        const updatedGood = await client.query(
            'UPDATE Goods SET quantity = $1, notes = $2 WHERE id = $3 RETURNING *',
            [quantity, notes, id]
        );
        const logAction = `Edited item ${soNumber}. Quantity changed from ${oldQuantity} to ${quantity}.`;
        await client.query('INSERT INTO ActivityLogs (action, user_id) VALUES ($1, $2)', [logAction, userId]);
        await client.query('COMMIT');
        res.json(updatedGood.rows[0]);
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error updating good:', error);
        res.status(500).json({ message: 'Internal server error' });
    } finally {
        client.release();
    }
});

// GET /api/goods/by-id/:id - Mencari barang berdasarkan ID primernya
router.get('/by-id/:id', authMiddleware, async (req, res) => {
    const { id } = req.params;
    try {
        const goodQuery = await pool.query('SELECT * FROM Goods WHERE id = $1', [id]);
        if (goodQuery.rows.length === 0) {
            return res.status(404).json({ message: 'Good with this ID not found' });
        }
        res.json(goodQuery.rows[0]);
    } catch (error) {
        console.error('Error fetching good by ID:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// GET /api/goods/:soNumber/history - Mengambil riwayat untuk barang spesifik
router.get('/:soNumber/history', authMiddleware, async (req, res) => {
    const { soNumber } = req.params;
    try {
        const query = `
            SELECT l.timestamp, u.email AS user_email, l.action
            FROM ActivityLogs l
            JOIN Users u ON l.user_id = u.id
            WHERE l.action LIKE '%' || $1 || '%'
            ORDER BY l.timestamp DESC;
        `;
        const history = await pool.query(query, [soNumber]);
        res.json(history.rows);
    } catch (error) {
        console.error(`Error fetching history for ${soNumber}:`, error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// GET /api/goods/:soNumber - Endpoint untuk mencari barang berdasarkan SO Number (UNTUK SCANNER)
// PENTING: Rute ini harus diletakkan paling akhir agar tidak bentrok dengan '/by-id/:id' atau '/:soNumber/history'
router.get('/:soNumber', authMiddleware, async (req, res) => {
    const { soNumber } = req.params;
    try {
        const query = `
            SELECT 
                g.id, g.so_number, g.item_name, g.quantity, g.notes, p.location_id 
            FROM Goods g
            LEFT JOIN Pallets p ON g.id = p.good_id
            WHERE g.so_number = $1;
        `;
        const goodQuery = await pool.query(query, [soNumber]);
        if (goodQuery.rows.length === 0) {
            return res.status(404).json({ message: 'SO Number not found' });
        }
        const result = goodQuery.rows[0];
        const itemData = {
            id: result.id,
            soNumber: result.so_number,
            itemName: result.item_name,
            quantity: result.quantity,
            notes: result.notes,
            locationId: result.location_id
        };
        res.json(itemData);
    } catch (error) {
        console.error('Error fetching good by SO number:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

module.exports = router;