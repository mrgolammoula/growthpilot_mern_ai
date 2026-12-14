import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import axios from "axios";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "growthpilot_mern_secret_2026";

mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/growthpilot")
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error("MongoDB Error:", err));

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  workspaceName: { type: String, default: "My Growth Store" },
  store: {
    shopDomain: String,
    accessToken: String,
    mode: { type: String, default: "demo" },
    lastSyncedAt: Date,
  },
  createdAt: { type: Date, default: Date.now },
});

const productSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  shopifyId: String,
  title: String,
  description: String,
  price: Number,
  costPerItem: Number,
  inventoryQuantity: Number,
});

const customerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  shopifyId: String,
  name: String,
  email: String,
  ordersCount: Number,
  totalSpent: Number,
  lastOrderDate: Date,
  segment: String,
});

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  shopifyId: String,
  orderNumber: String,
  customerName: String,
  totalPrice: Number,
  totalCost: Number,
  lineItems: Array,
  createdAt: Date,
});

const aiGenerationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  productName: String,
  contentType: String,
  targetAudience: String,
  objective: String,
  language: String,
  variations: Array,
  createdAt: { type: Date, default: Date.now },
});

const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  action: String,
  details: String,
  createdAt: { type: Date, default: Date.now },
});

const User = mongoose.model("User", userSchema);
const Product = mongoose.model("Product", productSchema);
const Customer = mongoose.model("Customer", customerSchema);
const Order = mongoose.model("Order", orderSchema);
const AIGeneration = mongoose.model("AIGeneration", aiGenerationSchema);
const AuditLog = mongoose.model("AuditLog", auditLogSchema);

const campaignKitSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  productTitle: { type: String, required: true },
  brandName: { type: String, default: "Aura Botanics" },
  brandColor: { type: String, default: "#10b981" },
  brandTone: { type: String, default: "Minimalist Luxury" },
  brief: { type: String, required: true },
  language: { type: String, enum: ["English", "Bangla"], default: "English" },
  targetCohort: { type: String, default: "At-Risk Repeat Buyers" },
  price: Number,
  margin: Number,
  safeOfferBadge: String,
  posterUrl: String,
  posterHeadline: String,
  posterCta: String,
  captions: [{ channel: String, hookType: String, text: String }],
  videoStoryboard: [{ scene: Number, duration: String, caption: String, voiceover: String }],
  funnelKit: { reelHook: String, commentAutoReply: String, dmCloser: String, orderGuardrail: String },
  approved: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});
const CampaignKit = mongoose.models.CampaignKit || mongoose.model("CampaignKit", campaignKitSchema);


const auth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.replace("Bearer ", "");
    if (!token) return res.status(401).json({ error: "Unauthorized" });
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = await User.findById(decoded.id);
    if (!req.user) return res.status(401).json({ error: "User not found" });
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
};

app.post("/api/auth/register", async (req, res) => {
  try {
    const { fullName, email, password, workspaceName } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ error: "Email already registered" });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      fullName,
      email,
      passwordHash,
      workspaceName: workspaceName || `${fullName}'s Store`,
    });

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: { id: user._id, fullName: user.fullName, email: user.email, workspaceName: user.workspaceName } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: { id: user._id, fullName: user.fullName, email: user.email, workspaceName: user.workspaceName } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/me", auth, (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      fullName: req.user.fullName,
      email: req.user.email,
      workspaceName: req.user.workspaceName,
      store: req.user.store || null,
    },
  });
});

app.post("/api/shopify/connect", auth, async (req, res) => {
  try {
    const { shopDomain, accessToken } = req.body;
    const domain = shopDomain.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
    const url = `https://${domain}/admin/api/2025-10/graphql.json`;
    const query = `{
      products(first: 50) { edges { node { id title description totalInventory variants(first: 1) { edges { node { price inventoryItem { unitCost { amount } } } } } } } }
      customers(first: 50) { edges { node { id displayName email numberOfOrders amountSpent { amount } lastOrder { createdAt } } } }
      orders(first: 50, sortKey: CREATED_AT, reverse: true) { edges { node { id name createdAt totalPriceSet { shopMoney { amount } } customer { displayName } lineItems(first: 10) { edges { node { title quantity } } } } } }
    }`;

    const response = await axios.post(url, { query }, { headers: { "X-Shopify-Access-Token": accessToken } });
    if (response.data.errors) return res.status(400).json({ error: JSON.stringify(response.data.errors) });

    const data = response.data.data;
    const userId = req.user._id;

    await Promise.all([
      Product.deleteMany({ userId }),
      Customer.deleteMany({ userId }),
      Order.deleteMany({ userId }),
    ]);

    const products = data.products.edges.map(({ node }) => {
      const v = node.variants.edges[0]?.node || {};
      const price = parseFloat(v.price || 0);
      const cost = parseFloat(v.inventoryItem?.unitCost?.amount || (price * 0.35).toFixed(2));
      return { userId, shopifyId: node.id, title: node.title, description: node.description || "", price, costPerItem: cost, inventoryQuantity: node.totalInventory || 0 };
    });

    const now = Date.now();
    const customers = data.customers.edges.map(({ node }) => {
      const cnt = Number(node.numberOfOrders || 0);
      const spent = parseFloat(node.amountSpent?.amount || 0);
      const loDate = node.lastOrder?.createdAt ? new Date(node.lastOrder.createdAt) : new Date();
      const days = Math.floor((now - loDate.getTime()) / 86400000);
      const segment = spent >= 400 || cnt >= 4 ? "VIP" : cnt >= 2 && days > 45 ? "At-Risk" : cnt >= 2 ? "Repeat" : "New";
      return { userId, shopifyId: node.id, name: node.displayName || "Customer", email: node.email || "", ordersCount: cnt, totalSpent: spent, lastOrderDate: loDate, segment };
    });

    const orders = data.orders.edges.map(({ node }) => {
      const totalPrice = parseFloat(node.totalPriceSet.shopMoney.amount || 0);
      return {
        userId,
        shopifyId: node.id,
        orderNumber: node.name,
        customerName: node.customer?.displayName || "Guest",
        totalPrice,
        totalCost: +(totalPrice * 0.34).toFixed(2),
        lineItems: node.lineItems.edges.map(({ node: li }) => ({ title: li.title, qty: li.quantity })),
        createdAt: new Date(node.createdAt),
      };
    });

    await Promise.all([Product.insertMany(products), Customer.insertMany(customers), Order.insertMany(orders)]);

    req.user.store = { shopDomain: domain, accessToken, mode: "live", lastSyncedAt: new Date() };
    await req.user.save();
    await AuditLog.create({ userId, action: "SHOPIFY_LIVE_SYNC", details: `Synced ${products.length} products & ${orders.length} orders from ${domain}` });

    res.json({ status: "connected", shopDomain: domain });
  } catch (err) {
    res.status(400).json({ error: err.response?.data?.errors || err.message });
  }
});

app.post("/api/shopify/seed-demo", auth, async (req, res) => {
  try {
    const userId = req.user._id;
    await Promise.all([
      Product.deleteMany({ userId }),
      Customer.deleteMany({ userId }),
      Order.deleteMany({ userId }),
    ]);

    const products = await Product.insertMany([
      { userId, shopifyId: "gid://shopify/Product/101", title: "Aura Vitamin C Radiance Serum", description: "20% L-Ascorbic Acid + Ferulic brightening serum.", price: 64, costPerItem: 14.5, inventoryQuantity: 142 },
      { userId, shopifyId: "gid://shopify/Product/102", title: "Ceramide Cloud Barrier Cream", description: "Deep hydration moisturizer with 5 essential ceramides.", price: 52, costPerItem: 12.0, inventoryQuantity: 88 },
      { userId, shopifyId: "gid://shopify/Product/103", title: "Matcha Peptide Eye Renewal Gel", description: "De-puffing cooling peptide eye treatment.", price: 44, costPerItem: 9.8, inventoryQuantity: 64 },
      { userId, shopifyId: "gid://shopify/Product/104", title: "Bakuchiol Night Repair Elixir", description: "Plant-based retinol alternative facial oil.", price: 78, costPerItem: 18.0, inventoryQuantity: 39 },
      { userId, shopifyId: "gid://shopify/Product/105", title: "Mineral Silk SPF 50 Invisible Fluid", description: "Zero white-cast daily mineral sunscreen.", price: 38, costPerItem: 11.2, inventoryQuantity: 210 },
    ]);

    const dayMs = 86400000;
    const now = Date.now();
    const customers = await Customer.insertMany([
      { userId, shopifyId: "gid://shopify/Customer/201", name: "Nadia Rahman", email: "nadia.r@example.com", ordersCount: 7, totalSpent: 684, lastOrderDate: new Date(now - 3 * dayMs), segment: "VIP" },
      { userId, shopifyId: "gid://shopify/Customer/202", name: "Tariqul Islam", email: "tariq.dev@example.com", ordersCount: 5, totalSpent: 492, lastOrderDate: new Date(now - 7 * dayMs), segment: "VIP" },
      { userId, shopifyId: "gid://shopify/Customer/203", name: "Sadia Afrin", email: "sadia.afrin@example.com", ordersCount: 4, totalSpent: 340, lastOrderDate: new Date(now - 68 * dayMs), segment: "At-Risk" },
      { userId, shopifyId: "gid://shopify/Customer/204", name: "Farhan Kabir", email: "farhan.k@example.com", ordersCount: 3, totalSpent: 276, lastOrderDate: new Date(now - 74 * dayMs), segment: "At-Risk" },
      { userId, shopifyId: "gid://shopify/Customer/205", name: "Mehnaz Chowdhury", email: "mehnaz.c@example.com", ordersCount: 3, totalSpent: 218, lastOrderDate: new Date(now - 11 * dayMs), segment: "Repeat" },
      { userId, shopifyId: "gid://shopify/Customer/206", name: "Rafiul Hasan", email: "rafiul.h@example.com", ordersCount: 2, totalSpent: 142, lastOrderDate: new Date(now - 14 * dayMs), segment: "Repeat" },
      { userId, shopifyId: "gid://shopify/Customer/207", name: "Tasnim Jahan", email: "tasnim.j@example.com", ordersCount: 1, totalSpent: 64, lastOrderDate: new Date(now - 2 * dayMs), segment: "New" },
      { userId, shopifyId: "gid://shopify/Customer/208", name: "Arifuzzaman", email: "arif.z@example.com", ordersCount: 1, totalSpent: 102, lastOrderDate: new Date(now - 5 * dayMs), segment: "New" },
    ]);

    const ordersToInsert = [];
    for (let i = 0; i < 28; i++) {
      const p = products[i % products.length];
      const c = customers[i % customers.length];
      const qty = i % 3 === 0 ? 2 : 1;
      ordersToInsert.push({
        userId,
        shopifyId: `gid://shopify/Order/${5000 + i}`,
        orderNumber: `#GP-${1040 + i}`,
        customerName: c.name,
        totalPrice: +(p.price * qty).toFixed(2),
        totalCost: +(p.costPerItem * qty).toFixed(2),
        lineItems: [{ title: p.title, qty, price: p.price }],
        createdAt: new Date(now - (28 - i) * dayMs),
      });
    }
    await Order.insertMany(ordersToInsert);

    req.user.store = { shopDomain: "aura-botanics-demo.myshopify.com", accessToken: "demo_token", mode: "demo", lastSyncedAt: new Date() };
    await req.user.save();
    await AuditLog.create({ userId, action: "DEMO_STORE_SEEDED", details: "Seeded 5 products, 8 RFM customers, and 28 orders into MongoDB" });

    res.json({ status: "seeded" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/dashboard", auth, async (req, res) => {
  try {
    const days = Number(req.query.days || 30);
    const cutoff = new Date(Date.now() - days * 86400000);
    const userId = req.user._id;

    const [orders, products, customers, logs] = await Promise.all([
      Order.find({ userId, createdAt: { $gte: cutoff } }).sort({ createdAt: 1 }),
      Product.find({ userId }),
      Customer.find({ userId }).sort({ totalSpent: -1 }),
      AuditLog.find({ userId }).sort({ createdAt: -1 }).limit(15),
    ]);

    const totalSales = +orders.reduce((s, o) => s + o.totalPrice, 0).toFixed(2);
    const totalCogs = +orders.reduce((s, o) => s + o.totalCost, 0).toFixed(2);
    const grossProfit = +(totalSales - totalCogs).toFixed(2);
    const marginPct = totalSales > 0 ? +((grossProfit / totalSales) * 100).toFixed(1) : 0;
    const orderCount = orders.length;
    const aov = orderCount > 0 ? +(totalSales / orderCount).toFixed(2) : 0;

    const repeatCount = customers.filter((c) => c.ordersCount >= 2).length;
    const repeatRate = customers.length > 0 ? +((repeatCount / customers.length) * 100).toFixed(1) : 0;
    const atRiskCustomers = customers.filter((c) => c.segment === "At-Risk");
    const atRiskValue = +atRiskCustomers.reduce((s, c) => s + c.totalSpent, 0).toFixed(2);

    const insights = [];
    if (atRiskCustomers.length > 0) {
      insights.push({
        id: "ins-churn",
        agent: "Customer Agent",
        priority: "high",
        title: `Recover $${atRiskValue.toLocaleString()} in At-Risk Repeat Customer LTV`,
        evidence: `${atRiskCustomers.length} repeat buyers (${atRiskCustomers.map((c) => c.name).join(", ")}) have not ordered in >60 days.`,
        recommendation: "Launch a personalized 15% VIP Win-Back email campaign featuring top-margin hero SKUs.",
      });
    }
    if (products.length > 0) {
      const topProd = [...products].sort((a, b) => (b.price - b.costPerItem) / b.price - (a.price - a.costPerItem) / a.price)[0];
      const topMargin = +(((topProd.price - topProd.costPerItem) / topProd.price) * 100).toFixed(1);
      insights.push({
        id: "ins-margin",
        agent: "Finance & Strategy Agent",
        priority: "high",
        title: `Scale Paid Acquisition on Highest-Margin Hero (${topProd.title})`,
        evidence: `${topProd.title} delivers a ${topMargin}% gross margin ($${(topProd.price - topProd.costPerItem).toFixed(2)} unit profit) with ${topProd.inventoryQuantity} units in stock.`,
        recommendation: "Shift Meta/Google ad spend toward this SKU to maximize net profit ROAS.",
      });
    }

    res.json({
      kpis: { totalSales, grossProfit, marginPct, orderCount, aov, repeatRate, atRiskValue },
      products: products.map((p) => ({
        id: p._id,
        title: p.title,
        description: p.description,
        price: p.price,
        costPerItem: p.costPerItem,
        marginPct: p.price > 0 ? +(((p.price - p.costPerItem) / p.price) * 100).toFixed(1) : 0,
        inventoryQuantity: p.inventoryQuantity,
      })),
      customers: customers.map((c) => ({
        id: c._id,
        name: c.name,
        email: c.email,
        ordersCount: c.ordersCount,
        totalSpent: c.totalSpent,
        segment: c.segment,
        lastOrderDate: c.lastOrderDate ? new Date(c.lastOrderDate).toISOString().split("T")[0] : "N/A",
      })),
      insights,
      auditLogs: logs.map((l) => ({
        id: l._id,
        action: l.action,
        details: l.details,
        createdAt: new Date(l.createdAt).toLocaleString(),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/ai/generate", auth, async (req, res) => {
  try {
    const { productName, productDescription, contentType, targetAudience, objective, language } = req.body;
    let variations = [];

    if (process.env.OPENAI_API_KEY) {
      try {
        const OpenAI = (await import("openai")).default;
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const completion = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: `Generate 3 high-converting ${contentType} variations in ${language} for '${productName}' (${productDescription}). Audience: ${targetAudience}. Objective: ${objective}. Return JSON: {"variations": [{"angle": "...", "headline": "...", "body": "...", "cta": "..."}]}`,
            },
          ],
        });
        variations = JSON.parse(completion.choices[0].message.content).variations || [];
      } catch {
        variations = [];
      }
    }

    if (!variations.length) {
      variations = [
        {
          angle: "Benefit-First Hook",
          headline: `Upgrade Your Routine with ${productName}`,
          body: `Formulated for ${targetAudience}: ${productDescription || "proven results from day one"}. Engineered to ${objective.toLowerCase()}.`,
          cta: "Shop Now & Save 15%",
        },
        {
          angle: "Social Proof & Scarcity",
          headline: `Why Thousands Are Switching to ${productName}`,
          body: `Our #1 bestseller is back in stock. Experience clean, reliable performance crafted specifically for ${targetAudience}.`,
          cta: "Claim Yours Before Stock Runs Out",
        },
        {
          angle: "Problem / Solution",
          headline: `Tired of Overpriced Promises? Meet ${productName}.`,
          body: `Zero fluff, pure results. ${productDescription || "Built for daily performance"}—backed by our 30-day guarantee.`,
          cta: "Order Risk-Free Today",
        },
      ];
    }

    const saved = await AIGeneration.create({
      userId: req.user._id,
      productName,
      contentType,
      targetAudience,
      objective,
      language,
      variations,
    });
    await AuditLog.create({
      userId: req.user._id,
      action: "AI_CONTENT_GENERATED",
      details: `Generated 3 ${contentType} variations for ${productName}`,
    });

    res.json({ id: saved._id, variations });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/ai/history", auth, async (req, res) => {
  const rows = await AIGeneration.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(10);
  res.json(
    rows.map((r) => ({
      id: r._id,
      productName: r.productName,
      contentType: r.contentType,
      variations: r.variations,
      createdAt: new Date(r.createdAt).toLocaleString(),
    }))
  );
});

app.post("/api/insights/approve", auth, async (req, res) => {
  const { title, decision } = req.body;
  await AuditLog.create({
    userId: req.user._id,
    action: `INSIGHT_${decision.toUpperCase()}`,
    details: `Human operator ${decision}: ${title}`,
  });
  res.json({ status: "recorded" });
});


app.post("/api/ai/generate-campaign-kit", auth, async (req, res) => {
  try {
    const {
      productTitle,
      brandName = "Aura Botanics",
      brandColor = "#10b981",
      brandTone = "Minimalist Luxury",
      brief = "High-converting seasonal launch campaign",
      language = "English",
      targetCohort = "At-Risk Repeat Buyers"
    } = req.body;
    if (!productTitle) return res.status(400).json({ error: "productTitle is required" });

    const product = await Product.findOne({ userId: req.userId, title: productTitle });
    const desc = product?.description || "Clinically proven botanical formula";
    const price = Number(product?.price) || 48;
    const cost = Number(product?.cost) || 11;
    const margin = price > 0 ? Math.round(((price - cost) / price) * 100) : 75;
    const isBn = language === "Bangla";

    const safeOfferBadge =
      margin >= 65
        ? (isBn ? "VIP অফার: ২০% ছাড়" : "PROFIT-SAFE OFFER: 20% OFF")
        : margin >= 40
        ? (isBn ? "সীমিত অফার: ১০% ছাড়" : "MARGIN-GUARDED: 10% OFF")
        : (isBn ? "ফ্রি এক্সপ্রেস ডেলিভারি" : "MARGIN-PROTECTED: FREE SHIPPING");

    const visualPrompt = `Commercial D2C advertising poster photography for "${productTitle}" by ${brandName}. ${desc}. Theme: ${brief}. Aesthetic: ${brandTone}, studio product lighting, no text.`;
    let posterUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(visualPrompt)}?width=1024&height=1024&nologo=true&seed=${Date.now() % 10000}`;

    if (process.env.OPENAI_API_KEY) {
      try {
        const imgRes = await axios.post(
          "https://api.openai.com/v1/images/generations",
          { model: "dall-e-3", prompt: visualPrompt, n: 1, size: "1024x1024" },
          { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, timeout: 25000 }
        );
        if (imgRes.data?.data?.[0]?.url) posterUrl = imgRes.data.data[0].url;
      } catch (e) {}
    }

    const posterHeadline = isBn
      ? `${productTitle} — প্রাকৃতিক উজ্জ্বলতার নতুন অভিজ্ঞতা`
      : `${productTitle} — Radiance Backed by Science`;
    const posterCta = isBn ? "এখনই অর্ডার করুন" : "Shop Now";

    const captions = isBn
      ? [
          { channel: "Facebook & Instagram Feed", hookType: "Benefit-First Hook", text: `✨ ${brief}\n\n${brandName}-এর ${productTitle} (${desc}) আপনার ত্বকে এনে দেবে দৃশ্যমান পরিবর্তন। ${safeOfferBadge}!\n\n👉 অর্ডার করতে নিচের লিংকে ক্লিক করুন।` },
          { channel: "VIP Win-Back WhatsApp", hookType: "Retention Offer", text: `প্রিয় ক্রেতা, ${brandName}-এ আপনাকে আবার স্বাগতম! আপনার পছন্দের ${productTitle}-এ পাচ্ছেন ${safeOfferBadge}।` }
        ]
      : [
          { channel: "Meta / Instagram Ad", hookType: "Benefit-First Hook", text: `✨ ${brief}\n\nMeet ${productTitle} by ${brandName} — ${desc}. ${safeOfferBadge}.\n\n👉 Tap Shop Now to claim yours.` },
          { channel: "VIP Win-Back Campaign", hookType: "Retention Hook", text: `We saved your spot at ${brandName}. Restock ${productTitle} today and unlock ${safeOfferBadge} for ${targetCohort}.` }
        ];

    const videoStoryboard = isBn
      ? [
          { scene: 1, duration: "0-5s", caption: `${brandName} উপস্থাপন করছে ${productTitle}`, voiceover: `${brandName} উপস্থাপন করছে ${productTitle}। ${brief}।` },
          { scene: 2, duration: "5-10s", caption: `${desc} — পরীক্ষিত কার্যকারিতা`, voiceover: `এতে রয়েছে ${desc}, যা আপনার ত্বককে রাখে সতেজ।` },
          { scene: 3, duration: "10-15s", caption: `${safeOfferBadge} • মাত্র ${price}`, voiceover: `আজই অর্ডার করুন মাত্র ${price} ডলারে, সাথে ${safeOfferBadge}।` }
        ]
      : [
          { scene: 1, duration: "0-5s", caption: `${brandName}: ${brief}`, voiceover: `Introducing ${productTitle} by ${brandName}. ${brief}.` },
          { scene: 2, duration: "5-10s", caption: `${desc} • Proven Results`, voiceover: `Formulated with ${desc} for fast, visible daily performance.` },
          { scene: 3, duration: "10-15s", caption: `${safeOfferBadge} • ${price}`, voiceover: `Order ${productTitle} today for ${price} and unlock ${safeOfferBadge}.` }
        ];

    const funnelKit = isBn
      ? {
          reelHook: `🎥 Reel/TikTok হুক: "${brief}" — প্রথম ৩ সেকেন্ডে ${productTitle}-এর ফলাফল দেখুন!`,
          commentAutoReply: `💬 অটো কমেন্ট রিপ্লাই: "ধন্যবাদ! ❤️ ${productTitle}-এর দাম ${price} (${safeOfferBadge})। অর্ডার করতে ইনবক্স (DM) চেক করুন!"`,
          dmCloser: `📩 WhatsApp / DM ক্লোজার: "হ্যালো! ${brandName} থেকে বলছি। ${productTitle} অর্ডারে ${safeOfferBadge} প্রযোজ্য হয়েছে। ক্যাশ অন ডেলিভারিতে (COD) কনফার্ম করতে নাম, ঠিকানা ও ফোন নম্বর দিন।"`,
          orderGuardrail: `🛡️ COD ও প্রফিট গার্ড: ${margin}% গ্রস মার্জিন ভেরিফায়েড — নিট মুনাফা সুরক্ষিত।`
        }
      : {
          reelHook: `🎥 Reel/TikTok Hook: "${brief}" — Show ${productTitle} results in the first 3 seconds!`,
          commentAutoReply: `💬 Comment-to-DM Trigger: "Thanks! ${productTitle} is ${price} (${safeOfferBadge}). Check DM for checkout!"`,
          dmCloser: `📩 WhatsApp / IG DM Closer: "Hi from ${brandName}! Your ${safeOfferBadge} for ${productTitle} is unlocked. Reply YES with address for COD or express checkout."`,
          orderGuardrail: `🛡️ Margin & COD Guard: ${margin}% Gross Margin verified — net profit protected.`
        };

    const kit = await CampaignKit.create({
      userId: req.userId, productTitle, brandName, brandColor, brandTone, brief, language, targetCohort,
      price, margin, safeOfferBadge, posterUrl, posterHeadline, posterCta, captions, videoStoryboard, funnelKit
    });

    await AuditLog.create({
      userId: req.userId,
      action: "MULTIMODAL_CAMPAIGN_GENERATED",
      details: `Generated Poster + Captions + 15s Video Ad (${language}) for ${productTitle} [${margin}% GM, ${safeOfferBadge}]`
    });

    return res.json({ kit });
  } catch (err) {
    return res.status(500).json({ error: "Campaign kit generation failed", details: err.message });
  }
});

app.get("/api/ai/campaign-kits", auth, async (req, res) => {
  try {
    const kits = await CampaignKit.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(8);
    return res.json({ kits });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load campaign kits", details: err.message });
  }
});

app.listen(PORT, () => console.log(`🚀 GrowthPilot MERN API running on http://localhost:${PORT}`));