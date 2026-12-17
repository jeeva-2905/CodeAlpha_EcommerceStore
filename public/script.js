let products = [];
let cart = [];
let accountMode = "login";

async function api(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}

// Display products
async function loadProducts() {
    const container = document.getElementById("product-list");

    try {
        products = await api("/api/products");

        container.innerHTML = products.map(product => `
            <div class="product-card">
                <img src="${product.image}" alt="${product.name}">
                <h3>${product.name}</h3>
                <p>₹${product.price.toLocaleString("en-IN")}</p>
                <button onclick="showDetails(${product.id})">
                    View Details
                </button>
                <button onclick="addToCart(${product.id})">
                    Add to Cart
                </button>
            </div>
        `).join("");

    } catch (error) {
        container.textContent = error.message;
    }
}

// Product details
function showDetails(id) {
    const product = products.find(item => item.id === id);

    if (product) {
        alert(
            product.name + "\n\n" +
            product.description + "\n\n" +
            "Price: ₹" + product.price
        );
    }
}

// Add product to cart
function addToCart(id) {
    const existing = cart.find(item => item.id === id);

    if (existing) {
        existing.quantity++;
    } else {
        cart.push({ id, quantity: 1 });
    }

    updateCart();
    alert("Product added to cart!");
}

// Remove product
function removeFromCart(id) {
    cart = cart.filter(item => item.id !== id);
    updateCart();
}

// Update cart
function updateCart() {
    const container = document.getElementById("cart-items");
    let total = 0;

    container.innerHTML = cart.map(item => {
        const product = products.find(p => p.id === item.id);

        if (!product) return "";

        const subtotal = product.price * item.quantity;
        total += subtotal;

        return `
            <div class="cart-item">
                <h4>${product.name}</h4>
                <p>₹${product.price} × ${item.quantity}</p>
                <button onclick="changeQuantity(${item.id}, -1)">-</button>
                <button onclick="changeQuantity(${item.id}, 1)">+</button>
                <button onclick="removeFromCart(${item.id})">Remove</button>
            </div>
        `;
    }).join("");

    if (cart.length === 0) {
        container.textContent = "Your cart is empty.";
    }

    document.getElementById("cart-total").textContent =
        total.toLocaleString("en-IN");

    document.getElementById("cart-count").textContent =
        cart.reduce((sum, item) => sum + item.quantity, 0);
}

// Change quantity
function changeQuantity(id, amount) {
    const item = cart.find(item => item.id === id);

    if (!item) return;

    item.quantity += amount;

    if (item.quantity <= 0) {
        removeFromCart(id);
    } else {
        updateCart();
    }
}

// Show cart
function toggleCart() {
    const section = document.getElementById("cart-section");
    section.hidden = !section.hidden;

    if (!section.hidden) {
        updateCart();
        section.scrollIntoView({ behavior: "smooth" });
    }
}

// Show login
function showLogin() {
    accountMode = "login";
    document.getElementById("account-title").textContent = "Login";
    document.getElementById("name").hidden = true;
    document.getElementById("account-section").hidden = false;
}

// Show registration
function showRegister() {
    accountMode = "register";
    document.getElementById("account-title").textContent = "Create Account";
    document.getElementById("name").hidden = false;
    document.getElementById("account-section").hidden = false;
}

// Close account section
function hideAccount() {
    document.getElementById("account-section").hidden = true;
}

// Register and login
document.getElementById("account-form").addEventListener("submit", async event => {
    event.preventDefault();

    const name = document.getElementById("name").value;
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        if (accountMode === "register") {
            const result = await api("/api/register", {
                method: "POST",
                body: JSON.stringify({ name, email, password })
            });

            alert(result.message);
            showLogin();

        } else {
            const result = await api("/api/login", {
                method: "POST",
                body: JSON.stringify({ email, password })
            });

            alert("Welcome " + result.user.name + "!");
            hideAccount();
            event.target.reset();
        }

    } catch (error) {
        alert(error.message);
    }
});

// Place order
async function checkout() {
    if (cart.length === 0) {
        alert("Your cart is empty!");
        return;
    }

    try {
        const result = await api("/api/orders", {
            method: "POST",
            body: JSON.stringify({ items: cart })
        });

        alert(result.message + "\nTotal: ₹" + result.total);
        cart = [];
        updateCart();
        document.getElementById("cart-section").hidden = true;

    } catch (error) {
        alert(error.message);
    }
}

// Logout
async function logout() {
    try {
        const result = await api("/api/logout", {
            method: "POST"
        });

        alert(result.message);
    } catch (error) {
        alert(error.message);
    }
}

// View previous orders
async function showOrders() {
    try {
        const orders = await api("/api/orders");
        const container = document.getElementById("order-list");

        container.innerHTML = orders.length
            ? orders.map(order => `
                <div class="order-item">
                    <h3>Order #${order.id}</h3>
                    <p>Total: ₹${order.total}</p>
                    <p>Date: ${new Date(order.order_date).toLocaleString()}</p>
                    <p>Products: ${order.items.map(item =>
                        item.name + " × " + item.quantity
                    ).join(", ")}</p>
                </div>
            `).join("")
            : "<p>No orders found.</p>";

        document.getElementById("orders-section").hidden = false;
        document.getElementById("orders-section").scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {
        alert(error.message);
    }
}

// Start application
loadProducts();