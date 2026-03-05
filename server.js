const express = require('express');
const path = require('path');
const pool = require('./database'); // Import pool mysql2

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static('public'));

// --- API Routes ---

// 1. Products & Categories
app.get('/api/products', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT p.*, c.name as category_name 
            FROM products p 
            LEFT JOIN categories c ON p.category_id = c.id
            ORDER BY p.id DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/products', async (req, res) => {
    const { name, price, stock, category_id } = req.body;
    try {
        const [result] = await pool.query(
            'INSERT INTO products (name, price, stock, category_id) VALUES (?, ?, ?, ?)',
            [name, price, stock, category_id]
        );
        res.json({ id: result.insertId, ...req.body });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/products/:id', async (req, res) => {
    const { name, price, stock, category_id } = req.body;
    try {
        await pool.query(
            'UPDATE products SET name=?, price=?, stock=?, category_id=? WHERE id=?',
            [name, price, stock, category_id, req.params.id]
        );
        res.json({ message: 'Updated' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/products/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/categories', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM categories');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. Transaction Process
app.post('/api/checkout', async (req, res) => {
    const { items, total, pay } = req.body;
    const change = pay - total;
    const invoice = `INV-${Date.now()}`;

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        // 1. Simpan transaksi utama
        const [transResult] = await conn.query(
            'INSERT INTO transactions (invoice_code, total, pay, change_amount) VALUES (?, ?, ?, ?)',
            [invoice, total, pay, change]
        );
        const transactionId = transResult.insertId;

        // 2. Simpan item dan update stok
        for (const item of items) {
            // Insert item
            await conn.query(
                'INSERT INTO transaction_items (transaction_id, product_id, quantity, price, subtotal) VALUES (?, ?, ?, ?, ?)',
                [transactionId, item.id, item.qty, item.price, item.price * item.qty]
            );
            // Update stok
            await conn.query(
                'UPDATE products SET stock = stock - ? WHERE id = ?',
                [item.qty, item.id]
            );
        }

        await conn.commit();
        res.json({ success: true, invoice, change });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ success: false, message: err.message });
    } finally {
        conn.release();
    }
});

// 3. Reports
app.get('/api/reports/daily', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT date(created_at) as date, sum(total) as total_sales, count(*) as total_transactions 
            FROM transactions 
            GROUP BY date(created_at) 
            ORDER BY date DESC LIMIT 7
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/history', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT t.id, t.invoice_code, t.total, t.created_at, 
                   count(ti.id) as total_items
            FROM transactions t
            LEFT JOIN transaction_items ti ON t.id = ti.transaction_id
            GROUP BY t.id
            ORDER BY t.created_at DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
});