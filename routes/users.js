// routes/users.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const authMiddleware = require('../middleware/authMiddleware');
const superAdminMiddleware = require('../middleware/superAdminMiddleware');

// Middleware untuk semua rute di file ini: harus login & harus Super Admin
router.use(authMiddleware, superAdminMiddleware);

// GET /api/users - Mengambil semua daftar pengguna
router.get('/', async (req, res) => {
    try {
        const allUsers = await pool.query(
            "SELECT id, email, role, is_active FROM Users ORDER BY id ASC"
        );
        res.json(allUsers.rows);
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// POST /api/users/register - Mendaftarkan user baru
router.post('/register', async (req, res) => {
    const { email, password, role } = req.body;
    const adminUserId = req.user.userId;

    if (!email || !password || !role) {
        return res.status(400).json({ message: 'Email, password, and role are required' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const userExists = await client.query('SELECT * FROM Users WHERE email = $1', [email]);
        if (userExists.rows.length > 0) {
            return res.status(409).json({ message: 'Email already registered' });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const newUserQuery = `
            INSERT INTO Users (email, password_hash, role) 
            VALUES ($1, $2, $3) 
            RETURNING id, email, role;
        `;
        const newUser = await client.query(newUserQuery, [email, passwordHash, role]);
        
        const logAction = `Registered new user: ${email} with role ${role}`;
        await client.query('INSERT INTO ActivityLogs (action, user_id) VALUES ($1, $2)', [logAction, adminUserId]);

        await client.query('COMMIT');
        res.status(201).json({ 
            message: 'User registered successfully', 
            user: newUser.rows[0] 
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Internal server error' });
    } finally {
        client.release();
    }
});

// PUT /api/users/:id/role - Mengubah peran (role) pengguna
router.put('/:id/role', async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;
    const adminUserId = req.user.userId;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const updatedUser = await client.query(
            'UPDATE Users SET role = $1 WHERE id = $2 RETURNING email', 
            [role, id]
        );
        if (updatedUser.rows.length === 0) throw new Error('User not found');
        
        const logAction = `Changed role for user ${updatedUser.rows[0].email} to ${role}`;
        await client.query('INSERT INTO ActivityLogs (action, user_id) VALUES ($1, $2)', [logAction, adminUserId]);
        
        await client.query('COMMIT');
        res.json({ message: 'User role updated successfully' });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error updating user role:', error);
        res.status(500).json({ message: 'Internal server error' });
    } finally {
        client.release();
    }
});

// DELETE /api/users/:id - Menghapus pengguna (Soft Delete)
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    const adminUserId = req.user.userId;

    if (parseInt(id, 10) === adminUserId) {
        return res.status(400).json({ message: 'You cannot delete your own account.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const deletedUser = await client.query(
            'UPDATE Users SET is_active = FALSE WHERE id = $1 RETURNING email', 
            [id]
        );
        if (deletedUser.rows.length === 0) throw new Error('User not found');

        const logAction = `Deactivated user account for ${deletedUser.rows[0].email}`;
        await client.query('INSERT INTO ActivityLogs (action, user_id) VALUES ($1, $2)', [logAction, adminUserId]);

        await client.query('COMMIT');
        res.json({ message: 'User deactivated successfully' });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error deactivating user:', error);
        res.status(500).json({ message: 'Internal server error' });
    } finally {
        client.release();
    }
});

module.exports = router;