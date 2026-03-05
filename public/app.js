// State Aplikasi
let products = [];
let categories = [];
let cart = [];

// Inisialisasi
document.addEventListener('DOMContentLoaded', () => {
    fetchCategories();
    fetchProducts();
    fetchHistory();
    fetchReport();
});

// --- Navigation ---
function showPage(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('nav li').forEach(n => n.classList.remove('active'));
    document.getElementById(`page-${page}`).classList.add('active');
    document.getElementById(`nav-${page}`).classList.add('active');
}

// --- API Calls ---
async function apiGet(url) { return await (await fetch(url)).json(); }
async function apiPost(url, data) { return await (await fetch(url, { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data) })).json(); }
async function apiPut(url, data) { return await (await fetch(url, { method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data) })).json(); }
async function apiDelete(url) { return await (await fetch(url, { method: 'DELETE' })).json(); }

// --- Produk Logic ---
async function fetchCategories() {
    categories = await apiGet('/api/categories');
    renderCategoryTabs();
    renderProductOptions();
}

async function fetchProducts() {
    products = await apiGet('/api/products');
    renderProducts();
    renderProductTable();
}

function renderCategoryTabs() {
    const container = document.getElementById('categoryTabs');
    container.innerHTML = `<button class="active" onclick="filterCategory(0)">Semua</button>`;
    categories.forEach(c => {
        container.innerHTML += `<button onclick="filterCategory(${c.id})">${c.name}</button>`;
    });
}

function filterCategory(id) {
    // Simple client-side filter for speed
    document.querySelectorAll('#categoryTabs button').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    if(id === 0) renderProducts();
    else renderProducts(products.filter(p => p.category_id === id));
}

function renderProducts(data = products) {
    const grid = document.getElementById('productGrid');
    grid.innerHTML = '';
    data.forEach(p => {
        grid.innerHTML += `
            <div class="product-card" onclick='addToCart(${JSON.stringify(p)})'>
                <h4>${p.name}</h4>
                <p>Rp ${p.price.toLocaleString('id-ID')}</p>
                <small class="stock">Stok: ${p.stock}</small>
            </div>
        `;
    });
}

// --- Keranjang (Cart) Logic ---
function addToCart(product) {
    const exist = cart.find(item => item.id === product.id);
    if (exist) {
        if (exist.qty < product.stock) exist.qty++;
        else return alert("Stok habis!");
    } else {
        cart.push({ ...product, qty: 1 });
    }
    renderCart();
}

function updateQty(id, type) {
    const item = cart.find(i => i.id === id);
    if (type === 'plus') {
        // Cek stok
        const prod = products.find(p => p.id === id);
        if (item.qty < prod.stock) item.qty++;
    } else {
        item.qty--;
        if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
    }
    renderCart();
}

function clearCart() {
    cart = [];
    renderCart();
}

function renderCart() {
    const container = document.getElementById('cartItems');
    const totalEl = document.getElementById('total');
    const subtotalEl = document.getElementById('subtotal');
    
    container.innerHTML = '';
    let total = 0;
    
    if (cart.length === 0) container.innerHTML = '<p class="empty-text">Keranjang kosong</p>';
    
    cart.forEach(item => {
        const subtotal = item.price * item.qty;
        total += subtotal;
        container.innerHTML += `
            <div class="cart-item">
                <div>
                    <div style="font-weight:bold">${item.name}</div>
                    <div style="font-size:0.8rem;color:#666">Rp ${item.price.toLocaleString('id-ID')}</div>
                </div>
                <div class="qty-controls">
                    <button onclick="updateQty(${item.id}, 'minus')">-</button>
                    <span>${item.qty}</span>
                    <button onclick="updateQty(${item.id}, 'plus')">+</button>
                </div>
            </div>
        `;
    });
    
    subtotalEl.innerText = `Rp ${total.toLocaleString('id-ID')}`;
    totalEl.innerText = `Rp ${total.toLocaleString('id-ID')}`;
    calculateChange();
}

function calculateChange() {
    const total = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    const pay = parseInt(document.getElementById('payAmount').value) || 0;
    const change = pay - total;
    document.getElementById('changeAmount').innerText = `Rp ${change.toLocaleString('id-ID')}`;
    return { total, pay, change };
}

async function checkout() {
    const { total, pay, change } = calculateChange();
    if (cart.length === 0) return alert("Keranjang kosong!");
    if (pay < total) return alert("Uang tidak cukup!");

    const res = await apiPost('/api/checkout', { items: cart, total, pay });
    if (res.success) {
        showReceipt(res.invoice, total, pay, change);
        cart = [];
        renderCart();
        document.getElementById('payAmount').value = '';
        fetchProducts(); // Refresh stok
    }
}

function showReceipt(invoice, total, pay, change) {
    const modal = document.getElementById('receiptModal');
    const content = document.getElementById('receiptContent');
    
    let itemsHtml = cart.map(i => `<p>${i.name} x${i.qty} = Rp ${(i.price*i.qty).toLocaleString('id-ID')}</p>`).join('');
    
    content.innerHTML = `
        <div style="text-align:center; padding:20px; background:white; width:300px; border-radius:10px;">
            <h3>Kasir STB</h3>
            <p>----------------------------</p>
            <small>${invoice}</small>
            <hr>
            ${itemsHtml}
            <hr>
            <p>Total: Rp ${total.toLocaleString('id-ID')}</p>
            <p>Bayar: Rp ${pay.toLocaleString('id-ID')}</p>
            <strong>Kembali: Rp ${change.toLocaleString('id-ID')}</strong>
            <p>----------------------------</p>
            <button onclick="closeReceipt()" style="margin-top:15px; padding:10px 20px; background:var(--primary); color:white; border:none; width:100%; border-radius:5px;">Tutup</button>
        </div>
    `;
    modal.classList.add('active');
}

function closeReceipt() {
    document.getElementById('receiptModal').classList.remove('active');
}

// --- Product Management (Admin) ---
function renderProductTable() {
    const tbody = document.getElementById('productTableBody');
    tbody.innerHTML = '';
    products.forEach(p => {
        tbody.innerHTML += `
            <tr>
                <td>${p.name}</td>
                <td>${p.category_name || '-'}</td>
                <td>Rp ${p.price.toLocaleString('id-ID')}</td>
                <td>${p.stock}</td>
                <td>
                    <i class="fas fa-edit btn-edit" onclick="editProduct(${p.id})"></i>
                    <i class="fas fa-trash btn-delete" onclick="deleteProduct(${p.id})"></i>
                </td>
            </tr>
        `;
    });
}

function renderProductOptions() {
    const select = document.getElementById('prodCategory');
    select.innerHTML = categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

function openProductModal() {
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    document.getElementById('modalTitle').innerText = "Tambah Produk";
    document.getElementById('productModal').classList.add('active');
}

function editProduct(id) {
    const p = products.find(x => x.id === id);
    document.getElementById('productId').value = p.id;
    document.getElementById('prodName').value = p.name;
    document.getElementById('prodCategory').value = p.category_id;
    document.getElementById('prodPrice').value = p.price;
    document.getElementById('prodStock').value = p.stock;
    document.getElementById('modalTitle').innerText = "Edit Produk";
    document.getElementById('productModal').classList.add('active');
}

async function saveProduct(e) {
    e.preventDefault();
    const id = document.getElementById('productId').value;
    const data = {
        name: document.getElementById('prodName').value,
        category_id: document.getElementById('prodCategory').value,
        price: parseFloat(document.getElementById('prodPrice').value),
        stock: parseInt(document.getElementById('prodStock').value)
    };

    if (id) {
        await apiPut(`/api/products/${id}`, data);
    } else {
        await apiPost('/api/products', data);
    }
    
    closeModal();
    fetchProducts();
}

async function deleteProduct(id) {
    if(confirm("Hapus produk ini?")) {
        await apiDelete(`/api/products/${id}`);
        fetchProducts();
    }
}

function closeModal() {
    document.getElementById('productModal').classList.remove('active');
}

// --- History & Report ---
async function fetchHistory() {
    const data = await apiGet('/api/history');
    const container = document.getElementById('historyList');
    container.innerHTML = '';
    data.forEach(h => {
        container.innerHTML += `
            <div style="background:white; padding:15px; margin-bottom:10px; border-radius:8px; display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <strong>${h.invoice_code}</strong>
                    <div style="font-size:0.8rem; color:#666">${new Date(h.created_at).toLocaleString('id-ID')}</div>
                </div>
                <div style="font-weight:bold">Rp ${h.total.toLocaleString('id-ID')}</div>
            </div>
        `;
    });
}

async function fetchReport() {
    const data = await apiGet('/api/reports/daily');
    const container = document.getElementById('reportCards');
    container.innerHTML = '';
    
    // Card Ringkasan
    const today = data.find(r => r.date === new Date().toISOString().split('T')[0]);
    const todaySales = today ? today.total_sales : 0;
    
    container.innerHTML = `
        <div style="background:var(--primary); color:white; padding:20px; border-radius:10px; margin-bottom:20px;">
            <h3>Penjualan Hari Ini</h3>
            <h1 style="font-size:2.5rem; margin-top:10px;">Rp ${todaySales.toLocaleString('id-ID')}</h1>
        </div>
    `;
    
    // Grafik sederhana (text based) atau list
    const listDiv = document.createElement('div');
    listDiv.className = 'table-responsive';
    listDiv.innerHTML = `<table class="data-table"><thead><tr><th>Tanggal</th><th>Total</th><th>Transaksi</th></tr></thead><tbody></tbody></table>`;
    const tbody = listDiv.querySelector('tbody');
    
    data.slice(0, 7).forEach(r => {
        tbody.innerHTML += `<tr><td>${r.date}</td><td>Rp ${r.total_sales.toLocaleString('id-ID')}</td><td>${r.total_transactions}</td></tr>`;
    });
    
    container.appendChild(listDiv);
}