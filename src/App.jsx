
import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  ShoppingCart,
  UserRound,
  ChevronDown,
  X,
  Plus,
  Minus,
  Trash2,
  Pencil,
  PackagePlus,
  ArrowRight,
  MessageCircle,
  Store,
  House,
  Clock,
  MapPin,
  Phone,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { firebaseConfigured, db, auth } from "./firebase.js";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";

import "./App.css";

// Cloudinary settings
const CLOUDINARY_CLOUD_NAME = "r3d2opzt";
const CLOUDINARY_UPLOAD_PRESET = "turkish_bounty";

// WhatsApp number: country code + phone number, digits only
const WA = (import.meta.env.VITE_WHATSAPP_NUMBER || "").replace(/\D/g, "");

const STORE_INFO = {
  address: "Bangalure",
  openingHours: "10:00 AM - 11:00 PM",
  phone: "+91 12345 67890",
};

const CATEGORIES = [
  "Chocolate",
  "Drinks",
  "Bracelet",
  "Keychain",
  "Doll",
  "Bottle",
  "Car Toy",
  "Lighter",
  "Other",
];

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

// Products created before stock tracking have unlimited stock
function getStock(product) {
  if (product.quantity === undefined || product.quantity === null) {
    return null;
  }

  return Math.max(0, Number(product.quantity) || 0);
}

function getOffer(product) {
  return Math.min(100, Math.max(0, Number(product.offer) || 0));
}

function getDiscountedPrice(product) {
  const price = Number(product.price) || 0;
  const offer = getOffer(product);

  return Math.round(price * (1 - offer / 100));
}

const emptyForm = {
  name: "",
  category: "Chocolate",
  price: "",
  quantity: "1",
  featured: false,
  offer: "0",
  description: "",
  imageUrl: "",
};

// PRODUCT FORM
function ProductForm({
  editing,
  form,
  setForm,
  selectedImage,
  setSelectedImage,
  imagePreview,
  setImagePreview,
  saving,
  save,
  close,
}) {
  function handleImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image size must be less than 5 MB.");
      event.target.value = "";
      return;
    }

    if (imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function removeImage() {
    if (imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setSelectedImage(null);
    setImagePreview("");

    setForm((old) => ({
      ...old,
      imageUrl: "",
    }));

    const fileInput = document.getElementById("product-photo");
    if (fileInput) fileInput.value = "";
  }

  const originalPrice = Number(form.price) || 0;
  const offer = Math.min(100, Math.max(0, Number(form.offer) || 0));
  const discountedPrice = Math.round(
    originalPrice * (1 - offer / 100)
  );

  return (
    <div className="modal-backdrop">
      <form className="product-form" onSubmit={save}>
        <div className="form-head">
          <div>
            <span className="eyebrow">OWNER PANEL</span>
            <h2>{editing ? "Edit product" : "Add a product"}</h2>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={close}
            disabled={saving}
            aria-label="Close form"
          >
            <X />
          </button>
        </div>

        <label>
          Product name
          <input
            required
            value={form.name}
            onChange={(event) =>
              setForm((old) => ({
                ...old,
                name: event.target.value,
              }))
            }
            placeholder="e.g. Beaded bracelet"
          />
        </label>

        <div className="form-row">
          <label>
            Category
            <select
              value={form.category}
              onChange={(event) =>
                setForm((old) => ({
                  ...old,
                  category: event.target.value,
                }))
              }
            >
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label>
            Price (₹)
            <input
              required
              type="number"
              min="0"
              step="1"
              value={form.price}
              onChange={(event) =>
                setForm((old) => ({
                  ...old,
                  price: event.target.value,
                }))
              }
              placeholder="500"
            />
          </label>
        </div>

        <label>
          Available quantity
          <input
            required
            type="number"
            min="0"
            step="1"
            value={form.quantity}
            onChange={(event) =>
              setForm((old) => ({
                ...old,
                quantity: event.target.value,
              }))
            }
            placeholder="10"
          />
          <small>Enter the number of items currently available.</small>
        </label>

        <label>
          Add to Homepage
          <select
            value={form.featured ? "yes" : "no"}
            onChange={(event) =>
              setForm((old) => ({
                ...old,
                featured: event.target.value === "yes",
              }))
            }
          >
            <option value="yes">Yes - Show in Featured Products</option>
            <option value="no">No - Do not feature</option>
          </select>
        </label>

        <label>
          Offer (%)
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            value={form.offer}
            onChange={(event) =>
              setForm((old) => ({
                ...old,
                offer: event.target.value,
              }))
            }
            placeholder="0"
          />
          <small>Enter 0 for no offer, or a discount from 1 to 100.</small>
        </label>

        {originalPrice > 0 && offer > 0 && (
          <div className="offer-preview">
            <span>Discounted price preview</span>
            <div>
              <del>{money(originalPrice)}</del>
              <strong>{money(discountedPrice)}</strong>
              <b>{offer}% OFF</b>
            </div>
          </div>
        )}

        <div className="product-image-field">
          <label htmlFor="product-photo">Product photo</label>

          <input
            id="product-photo"
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            disabled={saving}
          />

          <small>
            Choose an image from your computer. Maximum size: 5 MB.
          </small>

          {imagePreview && (
            <div className="product-image-preview">
              <img src={imagePreview} alt="Selected product" />

              <button
                type="button"
                className="image-remove"
                onClick={removeImage}
                disabled={saving}
              >
                <X size={15} />
                Remove photo
              </button>
            </div>
          )}
        </div>

        <label>
          Description <small>(optional)</small>
          <textarea
            rows="3"
            value={form.description}
            onChange={(event) =>
              setForm((old) => ({
                ...old,
                description: event.target.value,
              }))
            }
            placeholder="Short product description"
          />
        </label>

        <button
          type="submit"
          className="primary full"
          disabled={saving}
        >
          {saving
            ? "Uploading photo and saving..."
            : editing
            ? "Save changes"
            : "Add product"}
        </button>

        <p className="form-note">
          Your selected photo uploads automatically when you save.
        </p>
      </form>
    </div>
  );
}

// BRAND
function Brand({ onHome }) {
  return (
    <button
      className="brand"
      onClick={onHome}
      aria-label="Go to home"
      type="button"
    >
      <span className="brand-script">The</span>
      <span className="brand-name">TURKISH BOUNTY</span>
    </button>
  );
}

// PRODUCT CARD
function ProductCard({ product, add, owner, edit, remove }) {
  const stock = getStock(product);
  const offer = getOffer(product);
  const discountedPrice = getDiscountedPrice(product);
  const outOfStock = stock !== null && stock <= 0;

  return (
    <article className="product-card">
      <div className="product-photo">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} />
        ) : (
          <div className="placeholder">
            <Store size={28} />
            <span>Product photo</span>
          </div>
        )}

        {product.category && (
          <span className="product-tag">{product.category}</span>
        )}

        {offer > 0 && (
          <span className="offer-badge">{offer}% OFF</span>
        )}

        {outOfStock && (
          <span className="stock-badge">Out of Stock</span>
        )}
      </div>

      <div className="product-info">
        <h3>{product.name}</h3>

        {product.description && <p>{product.description}</p>}

        {stock !== null && (
          <small className="stock-info">
            {outOfStock ? "Currently unavailable" : `${stock} available`}
          </small>
        )}

        <div className="product-bottom">
          <div className="product-prices">
            {offer > 0 ? (
              <>
                <strong>{money(discountedPrice)}</strong>
                <del>{money(product.price)}</del>
              </>
            ) : (
              <strong>{money(product.price)}</strong>
            )}
          </div>

          {owner ? (
            <div className="product-actions">
              <button
                className="icon-btn"
                onClick={() => edit(product)}
                aria-label="Edit product"
                type="button"
              >
                <Pencil size={16} />
              </button>

              <button
                className="icon-btn danger"
                onClick={() => remove(product)}
                aria-label="Delete product"
                type="button"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ) : (
            <button
              className="add-btn"
              onClick={() => add(product)}
              disabled={outOfStock}
              type="button"
            >
              <Plus size={15} />
              {outOfStock ? "Sold out" : "Add"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// STOREFRONT POSTER
function StorefrontPoster() {
  return (
    <div
      className="poster-art"
      aria-label="The Turkish Bounty storefront illustration"
    >
      <div className="poster-glow" />

      <div className="store-sign">
        <span className="sign-script">The</span>
        <span className="sign-title">TURKISH BOUNTY</span>
      </div>

      <div className="awning" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} />
        ))}
      </div>

      <div className="store-window">
        <div className="window-shelf">
          <span className="shelf-item chocolate" />
          <span className="shelf-item bottle" />
          <span className="shelf-item teddy" />
          <span className="shelf-item bracelet" />
          <span className="shelf-item perfume" />
          <span className="shelf-item car" />
        </div>
      </div>
    </div>
  );
}

// MAIN APP
export default function App() {
  const [page, setPage] = useState("home");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(Boolean(firebaseConfigured));
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState({});
  const [shopInfoOpen, setShopInfoOpen] = useState(false);

  const [owner, setOwner] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  // FIREBASE AUTHENTICATION
  useEffect(() => {
    if (!firebaseConfigured || !auth) {
      setOwner(false);
      return undefined;
    }

    return onAuthStateChanged(auth, (user) => {
      const signedIn = Boolean(user);

      setOwner(signedIn);

      if (signedIn) {
        setPage("owner");
        setLoginOpen(false);
        setShopInfoOpen(false);
      } else {
        setPage((current) =>
          current === "owner" ? "products" : current
        );
        setFormOpen(false);
        setEditing(null);
        setSelectedImage(null);
        setImagePreview("");
      }
    });
  }, []);

  // LOAD PRODUCTS FROM FIRESTORE
  useEffect(() => {
    if (!firebaseConfigured || !db) {
      setLoading(false);
      return undefined;
    }

    const productsQuery = query(
      collection(db, "products"),
      orderBy("createdAt", "desc")
    );

    return onSnapshot(
      productsQuery,
      (snapshot) => {
        setProducts(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }))
        );
        setLoading(false);
      },
      (error) => {
        console.error("Error loading products:", error);
        setNotice(
          "Could not load products. Check Firebase and Firestore rules."
        );
        setLoading(false);
      }
    );
  }, []);

  // HIDE NOTIFICATION MESSAGES
  useEffect(() => {
    if (!notice) return undefined;

    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // FILTER PRODUCTS
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      const categoryMatch =
        category === "All" || product.category === category;

      const searchMatch = `${product.name || ""} ${
        product.category || ""
      } ${product.description || ""}`
        .toLowerCase()
        .includes(term);

      return categoryMatch && searchMatch;
    });
  }, [products, category, search]);

  // FEATURED PRODUCTS
  const featuredProducts = useMemo(
    () => products.filter((product) => product.featured === true),
    [products]
  );

  // CART ITEMS
  const items = products
    .filter((product) => cart[product.id] > 0)
    .map((product) => ({
      ...product,
      qty: cart[product.id],
    }));

  const count = items.reduce((sum, product) => sum + product.qty, 0);

  // CART TOTAL USING DISCOUNTED PRICES
  const total = items.reduce(
    (sum, product) =>
      sum + getDiscountedPrice(product) * product.qty,
    0
  );

  // NAVIGATION
  function go(next) {
    if (owner) {
      setPage("owner");
      return;
    }

    setPage(next);
    setShopInfoOpen(false);

    if (next === "home" || next === "products") {
      setCategory("All");
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function chooseCategory(next) {
    if (owner) return;

    setCategory(next);
    setPage("products");
    setShopInfoOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // OWNER LOGIN
  function openOwnerLogin() {
    setShopInfoOpen(false);

    if (owner) {
      setPage("owner");
      return;
    }

    setLoginEmail("");
    setLoginPassword("");
    setLoginOpen(true);
  }

  async function handleOwnerLogin(event) {
    event.preventDefault();

    if (!auth) {
      setNotice("Connect Firebase Authentication first.");
      return;
    }

    setLoginBusy(true);

    try {
      await signInWithEmailAndPassword(
        auth,
        loginEmail.trim(),
        loginPassword
      );

      setOwner(true);
      setPage("owner");
      setLoginOpen(false);
      setShopInfoOpen(false);
      setLoginPassword("");
      setNotice("Owner login successful.");
    } catch (error) {
      console.error("Owner login failed:", error);
      setNotice("Login failed. Check your email and password.");
    } finally {
      setLoginBusy(false);
    }
  }

  // OWNER LOGOUT
  async function handleOwnerLogout() {
    if (!auth) {
      setOwner(false);
      setPage("products");
      setNotice("Firebase Authentication is not connected.");
      return;
    }

    try {
      await signOut(auth);
      setOwner(false);
      setPage("products");
      setFormOpen(false);
      setEditing(null);
      setSelectedImage(null);
      setImagePreview("");
      setShopInfoOpen(false);
      setNotice("You have logged out of owner mode.");
    } catch (error) {
      console.error("Owner logout failed:", error);
      setNotice("Logout failed. Please try again.");
    }
  }

  // ADD ITEM WHILE RESPECTING STOCK
  function add(product) {
    if (owner) return;

    const stock = getStock(product);

    if (stock !== null && stock <= 0) {
      setNotice("This product is out of stock.");
      return;
    }

    const currentQuantity = cart[product.id] || 0;

    if (stock !== null && currentQuantity >= stock) {
      setNotice(`Only ${stock} item(s) available.`);
      return;
    }

    setCart((old) => ({
      ...old,
      [product.id]: (old[product.id] || 0) + 1,
    }));

    setNotice(`${product.name} added to cart`);
  }

  // CHANGE CART QUANTITY
  function quantity(id, delta) {
    const product = products.find((item) => item.id === id);
    const stock = product ? getStock(product) : null;

    setCart((old) => {
      const current = old[id] || 0;
      let nextQuantity = Math.max(0, current + delta);

      if (stock !== null) {
        nextQuantity = Math.min(nextQuantity, stock);
      }

      const next = {
        ...old,
        [id]: nextQuantity,
      };

      if (!nextQuantity) delete next[id];

      return next;
    });
  }

  // IMAGE PREVIEW CLEANUP
  function clearImagePreview() {
    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setSelectedImage(null);
    setImagePreview("");
  }

  function closeProductForm() {
    if (saving) return;

    clearImagePreview();
    setFormOpen(false);
    setEditing(null);
    setForm({ ...emptyForm });
  }

  // ADD PRODUCT
  function startAdd() {
    if (!owner) {
      setNotice("Please log in as the owner first.");
      return;
    }

    clearImagePreview();
    setEditing(null);
    setForm({ ...emptyForm });
    setFormOpen(true);
  }

  // EDIT PRODUCT
  function startEdit(product) {
    if (!owner) {
      setNotice("Please log in as the owner first.");
      return;
    }

    clearImagePreview();
    setEditing(product.id);

    setForm({
      name: product.name || "",
      category: product.category || "Chocolate",
      price: String(product.price ?? ""),
      quantity:
        product.quantity === undefined || product.quantity === null
          ? "1"
          : String(product.quantity),
      featured: product.featured === true,
      offer: String(product.offer ?? 0),
      description: product.description || "",
      imageUrl: product.imageUrl || "",
    });

    setImagePreview(product.imageUrl || "");
    setFormOpen(true);
  }

  // CLOUDINARY IMAGE UPLOAD
  async function uploadImage(file) {
    const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

    const imageData = new FormData();
    imageData.append("file", file);
    imageData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

    const response = await fetch(uploadUrl, {
      method: "POST",
      body: imageData,
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Cloudinary upload error:", result);
      throw new Error(
        result.error?.message || "Image upload failed. Please try again."
      );
    }

    if (!result.secure_url) {
      throw new Error("Cloudinary did not return an image URL.");
    }

    return result.secure_url;
  }

  // SAVE PRODUCT
  async function save(event) {
    event.preventDefault();

    if (saving) return;

    if (!owner || !auth?.currentUser) {
      setNotice("Please log in as the owner first.");
      return;
    }

    const price = Number(form.price);
    const stock = Number(form.quantity);
    const offer = Number(form.offer);

    if (
      !form.name.trim() ||
      form.price === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setNotice("Enter a product name and valid price.");
      return;
    }

    if (
      form.quantity === "" ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      setNotice("Enter a valid available quantity (0 or more).");
      return;
    }

    if (
      form.offer === "" ||
      !Number.isFinite(offer) ||
      offer < 0 ||
      offer > 100
    ) {
      setNotice("Offer must be between 0 and 100.");
      return;
    }

    if (!db || !firebaseConfigured) {
      setNotice("Connect Firebase before saving products.");
      return;
    }

    setSaving(true);

    try {
      let imageUrl = form.imageUrl || "";

      if (selectedImage) {
        setNotice("Uploading product photo...");
        imageUrl = await uploadImage(selectedImage);
      }

      const data = {
        name: form.name.trim(),
        category: form.category,
        price,
        quantity: stock,
        featured: form.featured === true,
        offer,
        description: form.description.trim(),
        imageUrl,
        updatedAt: Date.now(),
      };

      if (editing) {
        await updateDoc(doc(db, "products", editing), data);
      } else {
        await addDoc(collection(db, "products"), {
          ...data,
          createdAt: Date.now(),
        });
      }

      clearImagePreview();
      setFormOpen(false);
      setEditing(null);
      setForm({ ...emptyForm });

      setNotice(
        editing
          ? "Product updated successfully."
          : "Product added successfully."
      );
    } catch (error) {
      console.error("Error saving product:", error);
      setNotice(error.message || "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  // DELETE PRODUCT
  async function remove(product) {
    if (!owner || !auth?.currentUser) {
      setNotice("Please log in as the owner first.");
      return;
    }

    if (!window.confirm(`Remove "${product.name}"?`)) return;

    if (!db || !firebaseConfigured) {
      setNotice("Connect Firebase first.");
      return;
    }

    try {
      await deleteDoc(doc(db, "products", product.id));

      setCart((old) => {
        const next = { ...old };
        delete next[product.id];
        return next;
      });

      setNotice("Product removed.");
    } catch (error) {
      console.error("Error deleting product:", error);
      setNotice("Delete failed. Check your Firestore rules.");
    }
  }

  // WHATSAPP CHECKOUT
  function checkout() {
    if (!items.length) {
      setNotice("Your cart is empty.");
      return;
    }

    if (!WA) {
      setNotice("Add your shop WhatsApp number in .env.");
      return;
    }

    const lines = items.map((product, index) => {
      const originalPrice = Number(product.price) || 0;
      const offer = getOffer(product);
      const discountedPrice = getDiscountedPrice(product);
      const lineTotal = discountedPrice * product.qty;
      const savings = (originalPrice - discountedPrice) * product.qty;

      return [
        `${index + 1}. ${product.name}`,
        `   Quantity: ${product.qty}`,
        `   Original price: ${money(originalPrice)} each`,
        `   Discount: ${offer}%`,
        `   Discounted price: ${money(discountedPrice)} each`,
        `   Total: ${money(lineTotal)}`,
        `   Savings: ${money(savings)}`,
      ].join("\n");
    });

    const originalTotal = items.reduce(
      (sum, product) =>
        sum + (Number(product.price) || 0) * product.qty,
      0
    );

    const totalSavings = originalTotal - total;

    const message = [
      "Hello The Turkish Bounty! 👋",
      "",
      "I would like to place this order:",
      "",
      ...lines,
      "",
      "----------------------------",
      `Original total: ${money(originalTotal)}`,
      `Total savings: ${money(totalSavings)}`,
      `FINAL TOTAL: ${money(total)}`,
      "----------------------------",
      "",
      "Please confirm product availability and pickup/delivery details.",
    ].join("\n");

    const whatsappUrl = `https://wa.me/${WA}?text=${encodeURIComponent(message)}`;

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  }

  // CONTACT STORE
  function contactStore() {
    const number = WA || STORE_INFO.phone.replace(/\D/g, "");

    if (!number) {
      setNotice("Please add your store WhatsApp number in .env.");
      return;
    }

    window.open(
      `https://wa.me/${number}?text=${encodeURIComponent(
        "Hello The Turkish Bounty! I would like to know more about your shop."
      )}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  // OWNER PAGE
  if (owner && page === "owner") {
    return (
      <div className="app-shell owner-app-shell">
        <main className="owner-page">
          <div className="owner-topbar">
            <div className="owner-brand">
              <span className="brand-script">The</span>
              <span className="brand-name">TURKISH BOUNTY</span>
            </div>

            <button
              className="owner-logout"
              onClick={handleOwnerLogout}
              type="button"
            >
              <LogOut size={17} />
              Log out
            </button>
          </div>

          <section className="owner-content">
            <div className="owner-welcome">
              <div>
                <span className="eyebrow">
                  <ShieldCheck size={15} /> OWNER CONTROL PANEL
                </span>
                <h1>Manage products</h1>
                <p>
                  Add new items, update prices and remove products from
                  your store.
                </p>
              </div>

              <button
                className="primary owner-add-button"
                onClick={startAdd}
                type="button"
              >
                <Plus size={18} /> Add product
              </button>
            </div>

            <div className="owner-stats">
              <div className="owner-stat">
                <span>Total products</span>
                <strong>{products.length}</strong>
              </div>

              <div className="owner-stat">
                <span>Featured products</span>
                <strong>{featuredProducts.length}</strong>
              </div>

              <div className="owner-stat">
                <span>Store status</span>
                <strong className="owner-status">
                  <span /> Online
                </strong>
              </div>
            </div>

            <div className="owner-products-heading">
              <div>
                <h2>Your products</h2>
                <p>Changes are saved to your Firebase database.</p>
              </div>

              <span className="owner-product-count">
                {products.length} items
              </span>
            </div>

            {loading ? (
              <p className="state">Loading products…</p>
            ) : products.length === 0 ? (
              <div className="empty owner-empty">
                <PackagePlus size={38} />
                <h3>Your shelves are empty</h3>
                <p>Add your first product to start building your shop.</p>

                <button
                  className="primary"
                  onClick={startAdd}
                  type="button"
                >
                  <Plus size={17} /> Add your first product
                </button>
              </div>
            ) : (
              <div className="grid owner-grid">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    add={add}
                    owner={true}
                    edit={startEdit}
                    remove={remove}
                  />
                ))}
              </div>
            )}

            {!firebaseConfigured && (
              <p className="setup-note">
                Firebase is not connected. Add your Firebase environment
                variables to load and manage products.
              </p>
            )}
          </section>
        </main>

        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}

        {formOpen && (
          <ProductForm
            editing={editing}
            form={form}
            setForm={setForm}
            selectedImage={selectedImage}
            setSelectedImage={setSelectedImage}
            imagePreview={imagePreview}
            setImagePreview={setImagePreview}
            saving={saving}
            save={save}
            close={closeProductForm}
          />
        )}
      </div>
    );
  }

  // CUSTOMER STOREFRONT
  return (
    <div className="app-shell" id="home">
      {!owner && (
        <header className="header">
          <div className="header-top">
            <Brand onHome={() => go("home")} />

            <label className="header-search">
              <Search size={23} />

              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);

                  if (event.target.value.trim()) {
                    setPage("products");
                  }
                }}
                placeholder="Search for products..."
                aria-label="Search for products"
              />

              {search && (
                <button
                  type="button"
                  className="clear-search"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <X size={17} />
                </button>
              )}
            </label>

            <div className="top-shortcuts">
              <button
                className={
                  page === "home"
                    ? "top-shortcut active"
                    : "top-shortcut"
                }
                onClick={() => go("home")}
                aria-label="Home"
                type="button"
              >
                <House size={23} />
                <span>Home</span>
              </button>

              <button
                className={
                  page === "products" && category === "All"
                    ? "top-shortcut active"
                    : "top-shortcut"
                }
                onClick={() => go("products")}
                aria-label="All Products"
                type="button"
              >
                <Store size={23} />
                <span>All Products</span>
              </button>

              <button
                className={
                  page === "cart"
                    ? "top-shortcut top-cart active"
                    : "top-shortcut top-cart"
                }
                onClick={() => go("cart")}
                aria-label={`Shopping cart, ${count} items`}
                type="button"
              >
                <ShoppingCart size={25} />
                <span>Cart</span>
                <b>{count}</b>
              </button>
            </div>

            <div className="shop-info-wrap">
              <button
                className="shop-info-button"
                onClick={() => setShopInfoOpen(!shopInfoOpen)}
                aria-expanded={shopInfoOpen}
                type="button"
              >
                <UserRound size={25} />
                <span>Shop Info</span>
                <ChevronDown size={18} />
              </button>

              {shopInfoOpen && (
                <div className="shop-info-menu">
                  <strong>The Turkish Bounty</strong>
                  <p>Small things, big smiles.</p>

                  <button onClick={() => go("products")} type="button">
                    Browse products
                  </button>

                  <button onClick={openOwnerLogin} type="button">
                    Owner login
                  </button>
                </div>
              )}
            </div>
          </div>

          <nav className="category-nav" aria-label="Product categories">
            {CATEGORIES.map((item) => (
              <button
                key={item}
                className={
                  page === "products" && category === item
                    ? "nav-item active"
                    : "nav-item"
                }
                onClick={() => chooseCategory(item)}
                type="button"
              >
                <span>{item}</span>
              </button>
            ))}
          </nav>
        </header>
      )}

      {!owner && (
        <main>
          {/* HOME PAGE */}
          {page === "home" && (
            <>
              <section className="hero">
                <div className="hero-copy">
                  <span className="hero-script">The</span>
                  <h1>TURKISH BOUNTY</h1>

                  <p className="hero-tagline">
                    Small Things...
                    <br />
                    Big Smiles!!
                  </p>

                  <button
                    className="hero-button"
                    onClick={() => go("products")}
                    type="button"
                  >
                    Explore the shop <ArrowRight size={22} />
                  </button>
                </div>

                <div className="hero-visual">
                  <StorefrontPoster />
                </div>
              </section>

              <section className="page home-products">
                <div className="section-head">
                  <div>
                    <span className="eyebrow">HANDPICKED FOR YOU</span>
                    <h2>Featured Products</h2>
                  </div>

                  <button
                    className="text-link"
                    onClick={() => go("products")}
                    type="button"
                  >
                    View all products <ArrowRight size={17} />
                  </button>
                </div>

                {loading ? (
                  <p className="state">Loading products…</p>
                ) : featuredProducts.length === 0 ? (
                  <div className="empty">
                    <PackagePlus size={34} />
                    <h3>No featured products yet</h3>
                    <p>
                      Products marked "Add to Homepage: Yes" will appear here.
                    </p>

                    <button
                      className="text-link"
                      onClick={() => go("products")}
                      type="button"
                    >
                      Browse all products
                    </button>
                  </div>
                ) : (
                  <div className="grid">
                    {featuredProducts.slice(0, 4).map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        add={add}
                        owner={false}
                        edit={startEdit}
                        remove={remove}
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ALL PRODUCTS PAGE */}
          {page === "products" && (
            <section className="page products-page">
              <div className="products-title">
                <div>
                  <span className="eyebrow">THE SHOP COLLECTION</span>
                  <h1>
                    {category === "All" ? "Our Products" : category}
                  </h1>
                  <p>
                    Find something small to make someone's day.
                  </p>
                </div>
              </div>

              <label className="search products-search">
                <Search size={18} />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search products..."
                  aria-label="Search products"
                />
              </label>

              <div className="filters">
                {["All", ...CATEGORIES].map((item) => (
                  <button
                    key={item}
                    className={
                      category === item ? "filter active" : "filter"
                    }
                    onClick={() => setCategory(item)}
                    type="button"
                  >
                    {item}
                  </button>
                ))}
              </div>

              <p className="results">
                {shown.length} {shown.length === 1 ? "item" : "items"}
              </p>

              {loading ? (
                <p className="state">Loading products…</p>
              ) : shown.length === 0 ? (
                <div className="empty">
                  <PackagePlus size={34} />
                  <h3>Nothing found just yet</h3>
                  <p>
                    Try another search or choose a different category.
                  </p>

                  <button
                    className="text-link"
                    onClick={() => {
                      setSearch("");
                      setCategory("All");
                    }}
                    type="button"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="grid">
                  {shown.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      add={add}
                      owner={false}
                      edit={startEdit}
                      remove={remove}
                    />
                  ))}
                </div>
              )}

              {!firebaseConfigured && (
                <p className="setup-note">
                  Firebase is not connected. Configure your Firebase
                  environment variables to load and save products.
                </p>
              )}
            </section>
          )}

          {/* FULL-SCREEN CART PAGE */}
          {page === "cart" && (
            <section className="page cart-page">
              <div className="cart-page-heading">
                <div>
                  <span className="eyebrow">YOUR SELECTION</span>
                  <h1>Shopping Cart</h1>
                  <p>Review your items before placing your order.</p>
                </div>

                <button
                  className="text-link"
                  onClick={() => go("products")}
                  type="button"
                >
                  Continue shopping <ArrowRight size={17} />
                </button>
              </div>

              {items.length === 0 ? (
                <div className="empty cart-page-empty">
                  <ShoppingCart size={42} />
                  <h3>Your cart is empty</h3>
                  <p>Add something you like from our shop.</p>

                  <button
                    className="primary"
                    onClick={() => go("products")}
                    type="button"
                  >
                    Browse products
                  </button>
                </div>
              ) : (
                <div className="cart-page-layout">
                  <div className="cart-page-items">
                    {items.map((product) => {
                      const offer = getOffer(product);
                      const unitPrice = getDiscountedPrice(product);
                      const stock = getStock(product);

                      return (
                        <article
                          className="cart-page-item"
                          key={product.id}
                        >
                          <div className="cart-page-photo">
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                              />
                            ) : (
                              <Store size={28} />
                            )}
                          </div>

                          <div className="cart-page-item-info">
                            <h3>{product.name}</h3>
                            <span className="cart-page-category">
                              {product.category}
                            </span>

                            <div className="cart-page-price">
                              <strong>{money(unitPrice)}</strong>

                              {offer > 0 && (
                                <>
                                  <del>{money(product.price)}</del>
                                  <small>{offer}% OFF</small>
                                </>
                              )}
                            </div>

                            <div className="quantity-control">
                              <button
                                type="button"
                                onClick={() =>
                                  quantity(product.id, -1)
                                }
                                aria-label={`Decrease ${product.name} quantity`}
                              >
                                <Minus size={14} />
                              </button>

                              <span>{product.qty}</span>

                              <button
                                type="button"
                                onClick={() =>
                                  quantity(product.id, 1)
                                }
                                disabled={
                                  stock !== null &&
                                  product.qty >= stock
                                }
                                aria-label={`Increase ${product.name} quantity`}
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                          </div>

                          <div className="cart-page-item-end">
                            <strong>
                              {money(unitPrice * product.qty)}
                            </strong>

                            <button
                              className="icon-btn danger"
                              onClick={() =>
                                quantity(product.id, -product.qty)
                              }
                              type="button"
                              aria-label={`Remove ${product.name}`}
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* ORDER SUMMARY */}
                  <aside className="cart-page-summary">
                    <span className="eyebrow">ORDER SUMMARY</span>
                    <h2>Order details</h2>

                    <div className="cart-summary-row">
                      <span>Items</span>
                      <strong>{count}</strong>
                    </div>

                    <div className="cart-summary-row">
                      <span>Original total</span>
                      <strong>
                        {money(
                          items.reduce(
                            (sum, product) =>
                              sum +
                              (Number(product.price) || 0) *
                                product.qty,
                            0
                          )
                        )}
                      </strong>
                    </div>

                    <div className="cart-summary-row savings">
                      <span>You save</span>
                      <strong>
                        {money(
                          items.reduce(
                            (sum, product) =>
                              sum +
                              ((Number(product.price) || 0) -
                                getDiscountedPrice(product)) *
                                product.qty,
                            0
                          )
                        )}
                      </strong>
                    </div>

                    <div className="cart-summary-total">
                      <span>Final total</span>
                      <strong>{money(total)}</strong>
                    </div>

                    <p>
                      Delivery or pickup details will be confirmed with
                      the shop on WhatsApp.
                    </p>

                    <button
                      className="whatsapp"
                      onClick={checkout}
                      type="button"
                    >
                      <MessageCircle size={19} />
                      Order on WhatsApp
                    </button>

                    <button
                      className="continue"
                      onClick={() => go("products")}
                      type="button"
                    >
                      Continue shopping
                    </button>
                  </aside>
                </div>
              )}
            </section>
          )}
        </main>
      )}

      {/* FOOTER */}
      {!owner && (
        <footer className="footer">
          <div className="footer-main">
            <div className="footer-brand">
              <Brand onHome={() => go("home")} />
              <p>Small things. Big smiles.</p>
              <p>Thanks for supporting our little shop.</p>
            </div>

            <div className="footer-links">
              <h3>Explore</h3>
              <button onClick={() => go("home")} type="button">
                Home
              </button>
              <button onClick={() => go("products")} type="button">
                All products
              </button>
              <button onClick={() => go("cart")} type="button">
                Shopping cart
              </button>
            </div>

            <div className="footer-links footer-store-info">
              <h3>Store Information</h3>

              <p>
                <Store size={17} />
                <span>The Turkish Bounty</span>
              </p>

              <p>
                <MapPin size={17} />
                <span>{STORE_INFO.address}</span>
              </p>

              <p>
                <Clock size={17} />
                <span>
                  Opening Hours
                  <br />
                  {STORE_INFO.openingHours}
                </span>
              </p>

              <p>
                <Phone size={17} />
                <span>{STORE_INFO.phone}</span>
              </p>
            </div>

            <div className="footer-note">
              <span className="footer-script">Thank you!</span>
              <p>Little things, lovely memories.</p>
            </div>
          </div>

          <div className="footer-bottom">
            <span>
              © {new Date().getFullYear()} The Turkish Bounty
            </span>
            <span>Made with care, for little joys.</span>
          </div>
        </footer>
      )}

      {/* NOTIFICATION */}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}

      {/* OWNER LOGIN */}
      {loginOpen && !owner && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !loginBusy) {
              setLoginOpen(false);
            }
          }}
        >
          <form className="owner-login-form" onSubmit={handleOwnerLogin}>
            <div className="form-head">
              <div>
                <span className="eyebrow">
                  <ShieldCheck size={15} /> RESTRICTED ACCESS
                </span>
                <h2>Owner login</h2>
                <p>Sign in to manage your products.</p>
              </div>

              <button
                type="button"
                className="icon-btn"
                onClick={() => !loginBusy && setLoginOpen(false)}
                aria-label="Close login"
              >
                <X />
              </button>
            </div>

            <label>
              Email address
              <input
                required
                type="email"
                autoComplete="username"
                value={loginEmail}
                onChange={(event) => setLoginEmail(event.target.value)}
                placeholder="owner@example.com"
              />
            </label>

            <label>
              Password
              <input
                required
                type="password"
                autoComplete="current-password"
                value={loginPassword}
                onChange={(event) =>
                  setLoginPassword(event.target.value)
                }
                placeholder="Enter your password"
              />
            </label>

            <button
              type="submit"
              className="primary full"
              disabled={loginBusy}
            >
              {loginBusy ? "Signing in..." : "Sign in"}
            </button>

            <p className="form-note">
              Only the authorized Firebase owner account should be used here.
            </p>
          </form>
        </div>
      )}

      {/* PRODUCT FORM */}
      {formOpen && owner && (
        <ProductForm
          editing={editing}
          form={form}
          setForm={setForm}
          selectedImage={selectedImage}
          setSelectedImage={setSelectedImage}
          imagePreview={imagePreview}
          setImagePreview={setImagePreview}
          saving={saving}
          save={save}
          close={closeProductForm}
        />
      )}
    </div>
  );
}
