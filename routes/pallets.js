// routes/pallets.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

// GET /api/pallets - Mengambil status semua palet
router.get('/', authMiddleware, async (req, res) => {
    try {
        const query = `
            SELECT 
                p.location_id, p.is_occupied,
                g.so_number, g.item_name, g.quantity
            FROM Pallets p
            LEFT JOIN Goods g ON p.good_id = g.id
            ORDER BY p.id;
        `;
        const allPallets = await pool.query(query);
        res.json(allPallets.rows);
    } catch (error) {
        console.error('Error fetching all pallets:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// PUT /api/pallets/:locationId/occupy - Menempati palet (Put Away)
router.put('/:locationId/occupy', authMiddleware, async (req, res) => {
    const { locationId } = req.params;
    const { soNumber } = req.body;
    const userId = req.user.userId;

    if (!soNumber) {
        return res.status(400).json({ message: 'SO Number is required' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const goodResult = await client.query('SELECT id FROM Goods WHERE so_number = $1', [soNumber]);
        if (goodResult.rows.length === 0) throw new Error('Good not found for the given SO Number');
        
        const goodId = goodResult.rows[0].id;
        const updatePalletQuery = `
            UPDATE Pallets SET is_occupied = TRUE, good_id = $1 
            WHERE location_id = $2 AND is_occupied = FALSE
            RETURNING id; 
        `;
        const updatedPallet = await client.query(updatePalletQuery, [goodId, locationId]);
        if (updatedPallet.rows.length === 0) throw new Error('Pallet is already occupied or does not exist');
        
        const logAction = `Put Away item ${soNumber} to ${locationId}`;
        await client.query('INSERT INTO ActivityLogs (action, user_id) VALUES ($1, $2)', [logAction, userId]);
        
        await client.query('COMMIT');
        res.json({ message: `Successfully put away ${soNumber} to ${locationId}` });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Put away error:', error.message);
        res.status(400).json({ message: error.message });
    } finally {
        client.release();
    }
});

// PUT /api/pallets/rearrange - Memindahkan barang
router.put('/rearrange', authMiddleware, async (req, res) => {
    const { soNumber, fromLocationId, toLocationId } = req.body;
    const userId = req.user.userId;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const goodRes = await client.query('SELECT id FROM Goods WHERE so_number = $1', [soNumber]);
        if (goodRes.rows.length === 0) throw new Error('Good not found');
        const goodId = goodRes.rows[0].id;

        await client.query(
            'UPDATE Pallets SET is_occupied = FALSE, good_id = NULL WHERE location_id = $1 AND good_id = $2', 
            [fromLocationId, goodId]
        );

        const updateTo = await client.query(
            'UPDATE Pallets SET is_occupied = TRUE, good_id = $1 WHERE location_id = $2 AND is_occupied = FALSE RETURNING id',
            [goodId, toLocationId]
        );
        if (updateTo.rows.length === 0) throw new Error('Destination pallet is occupied or invalid');

        const logAction = `Rearranged item ${soNumber} from ${fromLocationId} to ${toLocationId}`;
        await client.query('INSERT INTO ActivityLogs (action, user_id) VALUES ($1, $2)', [logAction, userId]);

        await client.query('COMMIT');
        res.json({ message: 'Rearrange successful' });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Rearrange error:', error.message);
        res.status(400).json({ message: error.message });
    } finally {
        client.release();
    }
});

// PUT /api/pallets/pick - Mengambil barang dari palet
router.put('/pick', authMiddleware, async (req, res) => {
    const { soNumber, locationId } = req.body;
    const userId = req.user.userId;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const updateRes = await client.query(
            'UPDATE Pallets SET is_occupied = FALSE, good_id = NULL WHERE location_id = $1 RETURNING id',
            [locationId]
        );
        if (updateRes.rows.length === 0) throw new Error('Pallet not found or already empty');

        const logAction = `Picked item ${soNumber} from ${locationId}`;
        await client.query('INSERT INTO ActivityLogs (action, user_id) VALUES ($1, $2)', [logAction, userId]);
        
        await client.query('COMMIT');
        res.json({ message: 'Pick successful' });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Pick error:', error.message);
        res.status(400).json({ message: error.message });
    } finally {
        client.release();
    }
});

// GET /api/pallets/:locationId/history - Mengambil riwayat aktivitas palet
router.get('/:locationId/history', authMiddleware, async (req, res) => {
    const { locationId } = req.params;

    try {
        const query = `
            SELECT l.timestamp, u.email AS user_email, l.action
            FROM ActivityLogs l
            JOIN Users u ON l.user_id = u.id
            WHERE l.action LIKE '%' || $1 || '%'
            ORDER BY l.timestamp DESC;
        `;
        const history = await pool.query(query, [locationId]);
        res.json(history.rows);
    } catch (error) {
        console.error(`Error fetching history for ${locationId}:`, error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

module.exports = router;