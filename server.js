const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const path = require("path");
const initializeDatabase = require("./database");

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: "ecommerce-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true }
}));

app.use(express.static(path.join(__dirname, "public")));

async function startServer() {
    const { db, saveDatabase } = await initializeDatabase();

    function getUser(req) {
        if (!req.session.userId) return null;

        const result = db.exec(
            "SELECT id, name, email FROM users WHERE id = " + Number(req.session.userId)
        );

        if (!result.length || !result[0].values.length) return null;

        const [id, name, email] = result[0].values[0];
        return { id, name, email };
    }

    function requireLogin(req, res, next) {
        if (!getUser(req)) {
            return res.status(401).json({ message: "Please login first" });
        }
        next();
    }

    // Get all products
    app.get("/api/products", (req, res) => {
        const result = db.exec("SELECT * FROM products");
        const products = result.length
            ? result[0].values.map(row => ({
                id: row[0],
                name: row[1],
                description: row[2],
                price: row[3],
                image: row[4]
            }))
            : [];

        res.json(products);
    });

    // Get a single product
    app.get("/api/products/:id", (req, res) => {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const statement = db.prepare(
            "SELECT * FROM products WHERE id = ?"
        );
        statement.bind([id]);

        const product = statement.step() ? statement.getAsObject() : null;
        statement.free();

        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.json(product);
    });

    // User registration
    app.post("/api/register", async (req, res) => {
        const { name, email, password } = req.body;

        if (!name || !email || !password || password.length < 6) {
            return res.status(400).json({
                message: "Enter all details. Password must have at least 6 characters."
            });
        }

        try {
            const hashedPassword = await bcrypt.hash(password, 10);

            const statement = db.prepare(
                "INSERT INTO users (name, email, password) VALUES (?, ?, ?)"
            );

            statement.run([name.trim(), email.trim().toLowerCase(), hashedPassword]);
            statement.free();

            saveDatabase();

            res.status(201).json({ message: "Registration successful. Please login." });
        } catch (error) {
            res.status(400).json({
                message: "Email already registered or invalid details."
            });
        }
    });

    // User login
    app.post("/api/login", async (req, res) => {
        const { email, password } = req.body;

        const statement = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        );

        statement.bind([String(email || "").trim().toLowerCase()]);
        const user = statement.step() ? statement.getAsObject() : null;
        statement.free();

        if (!user || !(await bcrypt.compare(password || "", user.password))) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        req.session.userId = user.id;

        res.json({
            message: "Login successful",
            user: { id: user.id, name: user.name, email: user.email }
        });
    });

    // Current user
    app.get("/api/me", (req, res) => {
        res.json({ user: getUser(req) });
    });

    // Logout
    app.post("/api/logout", (req, res) => {
        req.session.destroy(() => {
            res.json({ message: "Logged out successfully" });
        });
    });

    // Place an order
    app.post("/api/orders", requireLogin, (req, res) => {
        const { items } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: "Your cart is empty" });
        }

        let total = 0;
        const verifiedItems = [];

        for (const item of items) {
            const id = Number(item.id);
            const quantity = Number(item.quantity);

            if (!Number.isInteger(id) || id < 1 ||
                !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
                return res.status(400).json({ message: "Invalid cart item" });
            }

            const statement = db.prepare(
                "SELECT id, name, price FROM products WHERE id = ?"
            );

            statement.bind([id]);
            const product = statement.step() ? statement.getAsObject() : null;
            statement.free();

            if (!product) {
                return res.status(400).json({ message: "Product not found" });
            }

            total += product.price * quantity;

            verifiedItems.push({
                id: product.id,
                name: product.name,
                price: product.price,
                quantity
            });
        }

        const order = db.prepare(`
            INSERT INTO orders (user_id, total, items, order_date)
            VALUES (?, ?, ?, ?)
        `);

        order.run([
            req.session.userId,
            total,
            JSON.stringify(verifiedItems),
            new Date().toISOString()
        ]);

        order.free();
        saveDatabase();

        res.status(201).json({
            message: "Order placed successfully!",
            total
        });
    });

    // User order history
    app.get("/api/orders", requireLogin, (req, res) => {
        const statement = db.prepare(
            "SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC"
        );

        statement.bind([req.session.userId]);

        const orders = [];

        while (statement.step()) {
            const order = statement.getAsObject();
            order.items = JSON.parse(order.items);
            orders.push(order);
        }

        statement.free();
        res.json(orders);
    });

    app.listen(PORT, () => {
        console.log(`E-commerce Store running at http://localhost:${PORT}`);
    });
}

startServer().catch(error => {
    console.error("Server startup failed:", error);
});