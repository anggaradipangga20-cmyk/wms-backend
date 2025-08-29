// routes/export.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');
const excel = require('exceljs');

// GET /api/export/logs - Membuat dan mengirim file Excel berisi log aktivitas
router.get('/logs', authMiddleware, async (req, res) => {
    try {
        // 1. Ambil SEMUA data log dari database (tanpa LIMIT)
        const logQuery = `
            SELECT 
                l.timestamp, 
                u.email AS user_email,
                l.action
            FROM 
                ActivityLogs l
            JOIN 
                Users u ON l.user_id = u.id
            ORDER BY 
                l.timestamp DESC;
        `;
        const logsResult = await pool.query(logQuery);
        const logs = logsResult.rows;

        // 2. Buat file Excel menggunakan exceljs
        const workbook = new excel.Workbook();
        const worksheet = workbook.addWorksheet('Activity Logs');

        // 3. Definisikan header kolom
        worksheet.columns = [
            { header: 'Timestamp', key: 'timestamp', width: 25 },
            { header: 'User', key: 'user_email', width: 30 },
            { header: 'Action', key: 'action', width: 70 }
        ];

        // 4. Tambahkan data log ke dalam baris-baris worksheet
        logs.forEach(log => {
            worksheet.addRow({
                timestamp: new Date(log.timestamp), // Pastikan formatnya adalah objek Date
                user_email: log.user_email,
                action: log.action
            });
        });

        // 5. Atur header respons agar browser men-download file
        const fileName = `WMS_Activity_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
            'Content-Disposition',
            `attachment; filename=${fileName}`
        );

        // 6. Tulis workbook ke dalam respons dan kirimkan
        await workbook.xlsx.write(res);
        res.end();

    } catch (error) {
        console.error('Error exporting logs to Excel:', error);
        res.status(500).json({ message: 'Failed to export data' });
    }
});

module.exports = router;