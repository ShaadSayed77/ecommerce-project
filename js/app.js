const SUPABASE_URL = "https://mnzijscqujljlgvdopbu.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1uemlqc2NxdWpsamxndmRvcGJ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEyMDAyMzksImV4cCI6MjEwNjc3NjIzOX0.DVJWJBCuNeGOTTi1Nbh_40SmdB5FVoR9irEkgnO8L8s";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Global products array
let products = [];

// Display products
function renderProducts(list) {
  const container = document.getElementById("product-list");
  if (!container) return;
  container.innerHTML = "";

  if (list.length === 0) {
    container.innerHTML = "<p>No products match your search.</p>";
    return;
  }

  list.forEach(product => {
    const stockLabel =
      product.stock === 0
        ? "Out of Stock"
        : product.stock <= 5
        ? "Low Stock"
        : "In Stock";

    const categoryName = product.category ? product.category.category_name : "General";

    container.innerHTML += `
      <div class="product">
        <h3>${product.name}</h3>
        <p>Category: ${categoryName}</p>
        <p>AED ${Number(product.price).toLocaleString()}</p>
        <p class="stock">${stockLabel}</p>
        <button
          ${product.stock === 0 ? "disabled" : ""}
          onclick='addToCart(${JSON.stringify(product)})'
        >
          ${product.stock === 0 ? "Out of Stock" : "Add to Cart"}
        </button>
        <br><br>
        <a href="product-detail.html?id=${product.product_id}">View details</a>
      </div>
    `;
  });
}

// Search
const searchBox = document.getElementById("search-box");
if (searchBox) {
  searchBox.addEventListener("input", event => {
    const term = event.target.value.toLowerCase();
    const filteredProducts = products.filter(product =>
      product.name.toLowerCase().includes(term)
    );
    renderProducts(filteredProducts);
  });
}

// Category buttons
document.querySelectorAll(".category-btn").forEach(button => {
  button.addEventListener("click", () => {
    const category = button.dataset.category;
    if (!category) return;
    if (category === "All") {
      renderProducts(products);
    } else {
      const filteredProducts = products.filter(
        product => product.category && product.category.category_name === category
      );
      renderProducts(filteredProducts);
    }
  });
});

// Sort products
const sortSelect = document.getElementById("sort-select");
if (sortSelect) {
  sortSelect.addEventListener("change", event => {
    let sortedProducts = [...products];
    if (event.target.value === "low-high") {
      sortedProducts.sort((a, b) => a.price - b.price);
    } else if (event.target.value === "high-low") {
      sortedProducts.sort((a, b) => b.price - a.price);
    }
    renderProducts(sortedProducts);
  });
}

// Fetch products from Supabase database
async function loadProducts() {
  const container = document.getElementById("product-list");
  if (!container) return;

  const { data, error } = await supabaseClient
    .from("product")
    .select("*, category(category_name)")
    .order("name");
 
  if (error) {
    container.innerHTML = `<p>Could not load products: ${error.message}</p>`;
    return;
  }
  
  products = data;
  renderProducts(products);
}

loadProducts();

// --- PART A: CART HELPER FUNCTIONS ---
function getCart() {
  return JSON.parse(localStorage.getItem("cart") || "[]");
}

function saveCart(cart) {
  localStorage.setItem("cart", JSON.stringify(cart));
}

function addToCart(product) {
  const cart = getCart();
  const existing = cart.find(item => item.product_id === product.product_id);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ ...product, quantity: 1 });
  }
  saveCart(cart);
  alert(product.name + " has been added to your cart!");
}

function removeFromCart(productId) {
  saveCart(getCart().filter(item => item.product_id !== productId));
}

function updateQuantity(productId, quantity) {
  if (quantity <= 0) return removeFromCart(productId);
  const cart = getCart().map(item =>
    item.product_id === productId ? { ...item, quantity: Number(quantity) } : item
  );
  saveCart(cart);
}

// --- PART B: SUPABASE AUTH NAVBAR & ROUTE GUARD ---
async function updateNavForAuth() {  
  const { data: { user } } = await supabaseClient.auth.getUser();  
  const navSlot = document.getElementById("auth-nav-slot");  
  if (!navSlot) return;
  if (user) {    
    navSlot.innerHTML = `<span>Hi, ${user.email}</span> <a href="#" onclick="logout()">Log out</a>`;  
  } else {    
    navSlot.innerHTML = `<a href="login.html">Login</a>`;  
  }
} 

async function logout() {  
  await supabaseClient.auth.signOut();  
  window.location.href = "index.html";
} 

async function requireLogin() {  
  const { data: { user } } = await supabaseClient.auth.getUser();  
  if (!user) window.location.href = "login.html";  
  return user;
}

updateNavForAuth();

async function placeOrder(name, address, phone) {
  const user = await requireLogin();
  if (!user) return;

  const cart = getCart();

  if (cart.length === 0) {
    alert("Your cart is empty.");
    return;
  }

  const button = document.querySelector("#checkout-form button");
  button.disabled = true;

  try {
    const subtotal = cart.reduce(
      (sum, item) => sum + item.price * item.quantity, 0
    );

    const { data: order, error } = await supabaseClient
      .from("orderr")
      .insert({
        customer_id: user.id,
        total: subtotal,
        status: "Paid"
      })
      .select()
      .single();

    if (error) throw error;

    const items = cart.map(item => ({
      order_id: order.order_id,
      product_id: item.product_id,
      quantity: item.quantity,
      price: item.price
    }));

    const { error: itemError } = await supabaseClient
      .from("order_item")
      .insert(items);

    if (itemError) throw itemError;

    localStorage.removeItem("cart");
    window.location.href =
      "order-confirmation.html?id=" + order.order_id;

  } catch (error) {
    alert("Could not complete order: " + error.message);
  } finally {
    button.disabled = false;
  }
}

function scoreProduct(product, queryWords) {
  const category = product.category?.category_name || "";
  const text = `${product.name} ${product.description || ""} ${category}`.toLowerCase();

  let score = 0;
  queryWords.forEach(word => {
    if (text.includes(word)) score++;
  });

  return score;
}

function extractMaxPrice(query) {
  const match = query.match(/(?:under|below)\s+(\d+)/i);
  return match ? Number(match[1]) : null;
}

function smartSearch(query, products) {
  const maxPrice = extractMaxPrice(query);

  const candidates = maxPrice !== null
    ? products.filter(p => Number(p.price) <= maxPrice)
    : products;

  const queryWords = query
    .replace(/(?:under|below)\s+\d+/gi, "")
    .toLowerCase()
    .split(/\s+/)
    .filter(word => word.length > 2);

  return candidates
    .map(p => ({
      product: p,
      score: scoreProduct(p, queryWords)
    }))
    .filter(r => r.score > 0 ||
      (queryWords.length === 0 && maxPrice !== null))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(r => r.product);
}

const smartSearchBox = document.getElementById("smart-search");

if (smartSearchBox) {
  smartSearchBox.addEventListener("input", e => {
    const query = e.target.value.trim();
    const resultsDiv = document.getElementById("smart-results");

    resultsDiv.replaceChildren();

    if (query.length < 3) return;

    const matches = smartSearch(query, products);

    if (matches.length === 0) {
      resultsDiv.textContent = "No matches. Try different words.";
      return;
    }

    matches.forEach(p => {
      const row = document.createElement("p");
      row.textContent = `${p.name} — AED ${Number(p.price).toFixed(2)}`;
      row.style.padding = "8px";
      resultsDiv.appendChild(row);
    });
  });
}
