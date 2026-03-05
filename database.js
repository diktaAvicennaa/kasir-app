const mysql = require('mysql2/promise');

// Konfigurasi koneksi ke Laragon
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',          // Default Laragon
    password: '',          // Default Laragon kosong
    database: 'kasir_db',  // Nama DB yang tadi dibuat di HeidiSQL
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Fungsi Inisialisasi Tabel (Auto Migrate)
async function initDB() {
    const conn = await pool.getConnection();
    try {
        // 1. Tabel Kategori
        await conn.query(`
            CREATE TABLE IF NOT EXISTS categories (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL UNIQUE
            )
        `);

        // 2. Tabel Produk
        await conn.query(`
            CREATE TABLE IF NOT EXISTS products (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                price DECIMAL(15, 2) NOT NULL,
                stock INT DEFAULT 0,
                category_id INT,
                image TEXT,
                FOREIGN KEY (category_id) REFERENCES categories(id)
            )
        `);

        // 3. Tabel Transaksi
        await conn.query(`
            CREATE TABLE IF NOT EXISTS transactions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                invoice_code VARCHAR(255) NOT NULL,
                total DECIMAL(15, 2) NOT NULL,
                pay DECIMAL(15, 2) NOT NULL,
                change_amount DECIMAL(15, 2) NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // 4. Tabel Item Transaksi
        await conn.query(`
            CREATE TABLE IF NOT EXISTS transaction_items (
                id INT AUTO_INCREMENT PRIMARY KEY,
                transaction_id INT,
                product_id INT,
                quantity INT,
                price DECIMAL(15, 2),
                subtotal DECIMAL(15, 2),
                FOREIGN KEY (transaction_id) REFERENCES transactions(id)
            )
        `);

        // Seeder Data Awal (Jika kosong)
        const [rows] = await conn.query('SELECT count(*) as count FROM categories');
        if (rows[0].count === 0) {
            await conn.query("INSERT INTO categories (name) VALUES ('Makanan'), ('Minuman'), ('Snack')");
            
            await conn.query(`
                INSERT INTO products (name, price, stock, category_id) VALUES 
                ('Nasi Goreng', 15000, 100, 1),
                ('Mie Goreng', 12000, 100, 1),
                ('Es Teh Manis', 5000, 200, 2),
                ('Kopi Susu', 10000, 50, 2),
                ('Keripik Singkong', 8000, 30, 3)
            `);
            console.log('Database diisi data awal...');
        }
    } finally {
        conn.release();
    }
}

initDB().catch(err => console.error("DB Init Error:", err));

module.exports = pool;