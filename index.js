// index.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

pool.query('SELECT NOW()', (err, res) => {
    if (err) { console.error('❌ Database connection error', err.stack); } 
    else { console.log('✅ Database connected successfully at', res.rows[0].now); }
});

// Definisikan Rute
app.get('/', (req, res) => res.json({ message: '🎉 Welcome to WMS Backend API! 🎉' }));

const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

const logRoutes = require('./routes/logs');
app.use('/api/logs', logRoutes);

const goodsRoutes = require('./routes/goods');
app.use('/api/goods', goodsRoutes);

const palletRoutes = require('./routes/pallets');
app.use('/api/pallets', palletRoutes);

const layoutRoutes = require('./routes/layout');
app.use('/api/layout', layoutRoutes);

const userRoutes = require('./routes/users');
app.use('/api/users', userRoutes);

const exportRoutes = require('./routes/export');
app.use('/api/export', exportRoutes);


// Jalankan server
app.listen(port, () => {
    console.log(`🚀 Server is running on http://localhost:${port}`);
});