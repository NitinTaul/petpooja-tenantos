import { useEffect, useState } from "react";
import { apiRequest } from "./api/client";

type AuthStep = "email" | "login_secret" | "register_details" | "otp";
type AppPage = "auth" | "setup" | "pos";

const CATEGORIES = ["All", "Starters", "Main Course", "Breads", "Beverages"];
const THEME_COLORS = [
  { name: "Petpooja Red", hex: "#ef4444" },
  { name: "Indigo", hex: "#6366f1" },
  { name: "Emerald", hex: "#10b981" },
  { name: "Amber", hex: "#f59e0b" },
];

export default function App() {
  const [page, setPage] = useState<AppPage>(localStorage.getItem("accessToken") ? "pos" : "auth");
  const [authStep, setAuthStep] = useState<AuthStep>("email");
  const [isExistingUser, setIsExistingUser] = useState(false);

  // Auth
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [loginMethod, setLoginMethod] = useState<"password" | "pin">("password");
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [pendingToken, setPendingToken] = useState("");
  const [error, setError] = useState("");

  // Single Shop Setup
  const [restaurantName, setRestaurantName] = useState("My Restaurant");
  const [mobile, setMobile] = useState("");
  const [newPin, setNewPin] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#6366f1");
  const [themeMode, setThemeMode] = useState<"dark" | "light">("dark");
  const [staff, setStaff] = useState<{ name: string; role: "Owner" | "Manager" | "Waiter" }[]>([{ name: "Owner", role: "Owner" }]);
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState<"Manager" | "Waiter">("Waiter");
  const [activeStaff, setActiveStaff] = useState("Owner (Owner)");

  // Petpooja POS
  const [menu, setMenu] = useState<{ id: string; name: string; price: number; category: string }[]>([]);
  const [selectedCat, setSelectedCat] = useState("All");
  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState<"Dine-In" | "Takeaway" | "Delivery">("Dine-In");
  const [tableNo, setTableNo] = useState("Table 1");
  const [dishName, setDishName] = useState("");
  const [dishPrice, setDishPrice] = useState("");
  const [dishCat, setDishCat] = useState("Main Course");
  const [cart, setCart] = useState<{ id: string; name: string; price: number; qty: number }[]>([]);

  const shopSlug = restaurantName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "my-shop";

  useEffect(() => {
    if (page !== "auth") {
      apiRequest("/branding").then((b) => {
        if (b) {
          if (b.restaurantName) setRestaurantName(b.restaurantName);
          if (b.mobile) setMobile(b.mobile);
          if (b.logoUrl) setLogoUrl(b.logoUrl);
          if (b.primaryColor) setPrimaryColor(b.primaryColor);
          if (b.themeMode) setThemeMode(b.themeMode);
          if (b.staff?.length) setStaff(b.staff);
        }
      }).catch(() => { });
    }
  }, [page]);

  useEffect(() => {
    if (page === "pos") apiRequest(`/menu/${shopSlug}`).then(setMenu).catch(() => { });
  }, [page, shopSlug]);

  async function handleContinueEmail(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try {
      const res = await apiRequest("/auth/check-email", { method: "POST", body: JSON.stringify({ email }) });
      setIsExistingUser(res.exists);
      setAuthStep(res.exists ? "login_secret" : "register_details");
    } catch (err: any) { setError(err.message); }
  }

  async function handleLoginSecret(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try {
      const data = await apiRequest(loginMethod === "pin" ? "/auth/login-pin" : "/auth/login", {
        method: "POST", body: JSON.stringify(loginMethod === "pin" ? { email, pin } : { email, password }),
      });
      setPendingToken(data.accessToken);
      const otpRes = await fetch("http://localhost:4000/api/v1/auth/send-otp", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
      }).then((r) => r.json());
      setDevOtpHint(otpRes.devOtp || "");
      setAuthStep("otp");
    } catch (err: any) { setError(err.message); }
  }

  async function handleRegisterStart(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const otpRes = await fetch("http://localhost:4000/api/v1/auth/send-otp", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
    }).then((r) => r.json());
    setDevOtpHint(otpRes.devOtp || "");
    setAuthStep("otp");
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try {
      await apiRequest("/auth/verify-otp", { method: "POST", body: JSON.stringify({ email, otp }) });
      if (isExistingUser) localStorage.setItem("accessToken", pendingToken);
      else {
        await apiRequest("/auth/register", { method: "POST", body: JSON.stringify({ displayName, email, password }) });
        const loginData = await apiRequest("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
        localStorage.setItem("accessToken", loginData.accessToken);
      }
      setPage("setup");
    } catch (err: any) { setError(err.message); }
  }

  async function handleSaveSetup(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest("/branding", {
      method: "PUT",
      body: JSON.stringify({ restaurantName, mobile, logoUrl, primaryColor, themeMode, staff, setupCompleted: true }),
    });
    if (newPin.length === 4) await apiRequest("/auth/set-pin", { method: "POST", body: JSON.stringify({ pin: newPin }) });
    setPage("pos");
  }

  async function handleAddDish(e: React.FormEvent) {
    e.preventDefault();
    const item = await apiRequest(`/menu/${shopSlug}`, {
      method: "POST", body: JSON.stringify({ name: dishName, price: Number(dishPrice), category: dishCat }),
    });
    setMenu([...menu, item]); setDishName(""); setDishPrice("");
  }

  function addToCart(item: { id: string; name: string; price: number }) {
    const found = cart.find((c) => c.id === item.id);
    if (found) setCart(cart.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c)));
    else setCart([...cart, { ...item, qty: 1 }]);
  }

  function updateQty(id: string, delta: number) {
    setCart(cart.map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c)).filter((c) => c.qty > 0));
  }

  const filteredMenu = menu.filter((m) => (selectedCat === "All" || m.category === selectedCat) && m.name.toLowerCase().includes(search.toLowerCase()));
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const gst = Math.round(subtotal * 0.05);

     if (page === "setup") {
    return (
      <div className="auth-wrap">
        <div className="card" style={{ maxWidth: 540 }}>
          <h1>Shop & Profile Setup</h1>
          <form onSubmit={handleSaveSetup}>
            <div className="field"><label>Shop Name</label><input required value={restaurantName} onChange={(e) => setRestaurantName(e.target.value)} /></div>
            <div className="field"><label>Mobile Number</label><input required value={mobile} onChange={(e) => setMobile(e.target.value)} /></div>
            <div className="field"><label>4-Digit Quick PIN</label><input type="password" maxLength={4} value={newPin} onChange={(e) => setNewPin(e.target.value)} placeholder="1234" /></div>
            <div className="field"><label>Logo URL</label><input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://..." /></div>
            <div className="field">
              <label>Theme Color & Mode</label>
              <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                {THEME_COLORS.map((c) => (
                  <button key={c.hex} type="button" onClick={() => setPrimaryColor(c.hex)} style={{ background: c.hex, fontSize: 12, padding: 8, border: primaryColor === c.hex ? "2px solid #fff" : "none" }}>{c.name}</button>
                ))}
              </div>
              <select value={themeMode} onChange={(e) => setThemeMode(e.target.value as any)}>
                <option value="dark">🌙 Dark Mode</option><option value="light">☀️ Light Mode</option>
              </select>
            </div>
            <div className="field">
              <label>Add Staff (Manager / Waiter)</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input placeholder="Name" value={staffName} onChange={(e) => setStaffName(e.target.value)} />
                <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as any)} style={{ width: 120 }}><option value="Manager">Manager</option><option value="Waiter">Waiter</option></select>
                <button type="button" style={{ width: 80, marginTop: 0 }} onClick={() => { if (staffName) { setStaff([...staff, { name: staffName, role: staffRole }]); setStaffName(""); } }}>+ Add</button>
              </div>
            </div>
            <button type="submit" style={{ background: primaryColor }}>Save & Open Petpooja POS →</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: themeMode === "light" ? "#f1f5f9" : "#0f172a", color: themeMode === "light" ? "#0f172a" : "#f8fafc" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 20px", background: primaryColor, color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700, fontSize: 18 }}>
          {logoUrl ? <img src={logoUrl} alt="logo" style={{ width: 30, height: 30, borderRadius: 6 }} /> : "🍽️"} {restaurantName}
        </div>
        <input placeholder="Search dish..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 260, background: "rgba(255,255,255,0.2)", border: "none", color: "#fff" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <select value={activeStaff} onChange={(e) => setActiveStaff(e.target.value)} style={{ width: 180 }}>
            {staff.map((s, i) => <option key={i} value={`${s.name} (${s.role})`}>{s.name} ({s.role})</option>)}
          </select>
          <button type="button" onClick={() => setPage("setup")} style={{ width: "auto", marginTop: 0, padding: "8px 12px", background: "rgba(0,0,0,0.25)" }}>⚙️ Setup</button>
          <button type="button" onClick={() => { localStorage.clear(); setPage("auth"); setAuthStep("email"); }} style={{ width: "auto", marginTop: 0, padding: "8px 12px", background: "rgba(0,0,0,0.4)" }}>Logout</button>
        </div>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "180px 1.5fr 1fr", gap: 16, padding: 16 }}>
        <div className="panel" style={{ padding: 12 }}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>Categories</div>
          {CATEGORIES.map((c) => (
            <div key={c} onClick={() => setSelectedCat(c)} className={`nav-item ${selectedCat === c ? "active" : ""}`}>{c}</div>
          ))}
        </div>

        <div className="panel">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10, marginBottom: 18 }}>
            {filteredMenu.map((m) => (
              <button key={m.id} onClick={() => addToCart(m)} style={{ textAlign: "left", padding: 12, background: "#1e293b", borderLeft: `4px solid ${primaryColor}` }}>
                <div style={{ fontWeight: 600 }}>{m.name}</div>
                <div style={{ fontSize: 13, color: "#94a3b8" }}>₹{m.price}</div>
              </button>
            ))}
          </div>
          <form onSubmit={handleAddDish} style={{ display: "flex", gap: 8 }}>
            <input placeholder="New Dish" value={dishName} onChange={(e) => setDishName(e.target.value)} required />
            <input type="number" placeholder="₹" value={dishPrice} onChange={(e) => setDishPrice(e.target.value)} required style={{ width: 90 }} />
            <select value={dishCat} onChange={(e) => setDishCat(e.target.value)} style={{ width: 130 }}>{CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}</select>
            <button type="submit" style={{ width: 90, marginTop: 0, background: primaryColor }}>+ Add</button>
          </form>
        </div>

        <div className="panel">
          <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
            {(["Dine-In", "Takeaway", "Delivery"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setOrderType(t)} style={{ marginTop: 0, padding: 8, fontSize: 13, background: orderType === t ? primaryColor : "#334155" }}>{t}</button>
            ))}
          </div>
          {orderType === "Dine-In" && (
            <select value={tableNo} onChange={(e) => setTableNo(e.target.value)} style={{ marginBottom: 12 }}>
              <option>Table 1</option><option>Table 2</option><option>AC-1</option><option>Garden-1</option>
            </select>
          )}
          {cart.map((c) => (
            <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span>{c.name}</span>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button type="button" onClick={() => updateQty(c.id, -1)} style={{ width: 26, padding: 2, marginTop: 0 }}>-</button>
                <span>{c.qty}</span>
                <button type="button" onClick={() => updateQty(c.id, 1)} style={{ width: 26, padding: 2, marginTop: 0 }}>+</button>
                <span style={{ width: 50, textAlign: "right" }}>₹{c.price * c.qty}</span>
              </div>
            </div>
          ))}
          <hr style={{ borderColor: "#334155", margin: "12px 0" }} />
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>Subtotal</span><span>₹{subtotal}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>GST (5%)</span><span>₹{gst}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 18, marginTop: 6 }}><span>Total</span><span>₹{subtotal + gst}</span></div>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button type="button" onClick={() => alert(`KOT Sent to Kitchen! (${orderType} - ${tableNo}) by ${activeStaff}`)} style={{ background: "#334155" }}>KOT</button>
            <button type="button" onClick={() => { alert(`Bill Printed! Total: ₹${subtotal + gst}`); setCart([]); }} style={{ background: primaryColor }}>Save & Print</button>
          </div>
        </div>
      </div>
    </div>
  );
}