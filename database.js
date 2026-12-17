const initSqlJs = require("sql.js");
const fs = require("fs");
const path = require("path");

async function initializeDatabase() {
    const SQL = await initSqlJs();

    const dbPath = path.join(__dirname, "store.db");

    let db;

    if (fs.existsSync(dbPath)) {
        const fileBuffer = fs.readFileSync(dbPath);
        db = new SQL.Database(fileBuffer);
    } else {
        db = new SQL.Database();
    }

    // Create tables
    db.run(`
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            price REAL NOT NULL,
            image TEXT
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            items TEXT,
            total REAL,
            order_date TEXT
        )
    `);

    // Add 10 products without creating duplicates
    const products = [
        ["Wireless Headphones", "High quality wireless headphones", 1499,
            "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500"],

        ["Smart Watch", "Modern smartwatch", 1999,
            "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500"],

        ["Running Shoes", "Comfortable sports shoes", 2499,
            "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500"],

        ["Backpack", "Stylish everyday backpack", 999,
            "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500"],

        ["Camera", "Digital photography camera", 8999,
            "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=500"],

        ["Sunglasses", "Fashion sunglasses", 799,
            "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=500"],

        ["Laptop", "Powerful laptop for work and study", 45999,
            "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=500"],

        ["Bluetooth Speaker", "Portable wireless speaker", 1299,
            "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=500"],

        ["Digital Tablet", "Portable tablet for entertainment", 15999,
            "https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=500"],

        ["Travel Watch", "Elegant watch for everyday use", 1799,
            "https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=500"]
    ];

    const statement = db.prepare(`
        INSERT INTO products (name, description, price, image)
        SELECT ?, ?, ?, ?
        WHERE NOT EXISTS (
            SELECT 1 FROM products WHERE name = ?
        )
    `);

    products.forEach(product => {
        statement.run([...product, product[0]]);
    });

    statement.free();

    function saveDatabase() {
        const data = db.export();
        fs.writeFileSync(dbPath, Buffer.from(data));
    }

    saveDatabase();

    return {
        db,
        saveDatabase
    };
}

module.exports = initializeDatabase;