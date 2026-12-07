const SUPABASE_URL = "https://mnzijscqujljlgvdopbu.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1uemlqc2NxdWpsamxndmRvcGJ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEyMDAyMzksImV4cCI6MjEwNjc3NjIzOX0.DVJWJBCuNeGOTTi1Nbh_40SmdB5FVoR9irEkgnO8L8s";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const params = new URLSearchParams(window.location.search);
const productId = params.get("id");
 
async function loadProduct() {
  const { data: product } = await supabaseClient
    .from("product")
    .select("*, category(category_name)")
    .eq("product_id", productId)
    .single();
 
  if (!product) {
    document.getElementById("detail").innerHTML = "<p>Product not found.</p>";
    return;
  }
  document.getElementById("detail").innerHTML = `
    <h2>${product.name}</h2>
    <p>${product.description}</p>
    <p>AED ${product.price}</p>
    <p>Category: ${product.category.category_name}</p>`;
}
loadProduct();
