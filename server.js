/* ================= IMPORTS ================= */
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import path from "path";

import { connectDB, User, Product, Category, Order, Stats } from "./config/database.js";
import categoryRoutes from "./routes/categoryroute.js";
import productRoutes from "./routes/productroute.js";

/* ================= ENV ================= */
dotenv.config();
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET not defined in .env");
}

/* ================= APP ================= */
const app = express();

// Connect to MongoDB Atlas
await connectDB();

/* ================= MIDDLEWARE ================= */
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(process.cwd(), "public")));
app.set("view engine", "ejs");

/* ================= ROOT ROUTE ================= */
app.get("/", (req, res) => {
  res.redirect("/login");
});

/* ================= API ROUTES ================= */
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);

/* ================= PAGE ROUTES ================= */
const pages = ["login", "register"];

pages.forEach(page => {
  app.get(`/${page.toLowerCase()}`, (req, res) => res.render(page));
});

/* ================= AUTH MIDDLEWARE ================= */
const verifyToken = (req, res, next) => {
  try {
    const token = req.cookies.token;
    if (!token) return res.redirect("/login");

    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    console.error("Token verification failed:", err);
    res.clearCookie("token");
    res.redirect("/login");
  }
};

/* ================= REGISTER ================= */
app.post("/register", async (req, res) => {
  try {
    const { user, pass, role } = req.body;

    if (!user || !pass) {
      return res.status(400).json({ message: "Username and password required" });
    }

    const existingUser = await User.findOne({ username: user });
    if (existingUser) {
      return res.status(409).json({ message: "User already exists" });
    }

    const hashedPassword = bcrypt.hashSync(pass, 10);
    const newUser = new User({
      username: user,
      password: hashedPassword,
      role: role || "staff",
    });

    await newUser.save();
    res.status(201).json({ message: "Username registered successfully" });
  } catch (err) {
    console.error("REGISTER ERROR:", err);
    res.status(500).json({ message: err.message });
  }
});

/* ================= LOGIN ================= */
app.post("/login", async (req, res) => {
  try {
    const { user, pass } = req.body;

    const existingUser = await User.findOne({ username: user });
    if (!existingUser) return res.status(404).send("User not found");

    const isMatch = bcrypt.compareSync(pass, existingUser.password);
    if (!isMatch) return res.status(401).send("Invalid password");

    const token = jwt.sign(
      {
        id: existingUser._id,
        username: existingUser.username,
        role: existingUser.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "365d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "strict",
      maxAge: 1000 * 60 * 60 * 24 * 365,
    });

    if (existingUser.role === "admin") return res.redirect("/admindashboard");
    res.redirect("/staffdashboard");
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    res.status(500).send("Login error");
  }
});

/* ================= HELPER FUNCTIONS ================= */

// Helper function to ensure product exists in database
async function ensureProductExists(name, price) {
  try {
    let product = await Product.findOne({ name });
    
    if (!product) {
      let categoryName = "Rice"; // Default category
      const lowerName = name.toLowerCase();
      
      if (lowerName.includes("sizzling") || lowerName.includes("sisig") || 
          lowerName.includes("liempo") || lowerName.includes("porkchop")) {
        categoryName = "Sizzling";
      } else if (lowerName.includes("pancit") || lowerName.includes("spaghetti") || 
                 lowerName.includes("party")) {
        categoryName = "Party";
      } else if (lowerName.includes("lemonade") || lowerName.includes("soda") || 
                 lowerName.includes("tea") && !lowerName.includes("milk")) {
        categoryName = "Drink";
      } else if (lowerName.includes("cafe") || lowerName.includes("americano") || 
                 lowerName.includes("latte") || lowerName.includes("macchiato") || 
                 lowerName.includes("coffee")) {
        categoryName = "Cafe";
      } else if (lowerName.includes("milk tea")) {
        categoryName = "Milk";
      } else if (lowerName.includes("frappe") || lowerName.includes("cookies & cream")) {
        categoryName = "Frappe";
      }
      
      // Find or create category
      let category = await Category.findOne({ name: categoryName });
      if (!category) {
        category = new Category({ name: categoryName });
        await category.save();
      }
      
      // Create new product
      product = new Product({
        name,
        price,
        category: category._id,
        stock: 100 // Default stock
      });
      
      await product.save();
    }
    
    return product;
  } catch (error) {
    console.error("Error ensuring product exists:", error);
    throw error;
  }
}

// Database initialization function
async function initializeDatabase() {
  try {
    // Check if categories exist
    const categoryCount = await Category.countDocuments();
    
    if (categoryCount === 0) {
      console.log("Initializing database with default categories...");
      
      const defaultCategories = [
        "Rice", "Sizzling", "Party", "Drink", "Cafe", "Milk", "Frappe"
      ];
      
      for (const catName of defaultCategories) {
        await Category.findOneAndUpdate(
          { name: catName },
          { $setOnInsert: { name: catName } },
          { upsert: true, new: true }
        );
      }
      
      console.log("Default categories created.");
    }
    
    // Check if default admin user exists
    const adminCount = await User.countDocuments({ role: "admin" });
    
    if (adminCount === 0) {
      console.log("Creating default admin user...");
      
      const adminUser = new User({
        username: "admin",
        password: bcrypt.hashSync("admin123", 10),
        role: "admin"
      });
      
      await adminUser.save();
      console.log("Default admin user created: admin / admin123");
    }
    
    // Check if default staff user exists
    const staffCount = await User.countDocuments({ role: "staff" });
    
    if (staffCount === 0) {
      console.log("Creating default staff user...");
      
      const staffUser = new User({
        username: "staff",
        password: bcrypt.hashSync("staff123", 10),
        role: "staff"
      });
      
      await staffUser.save();
      console.log("Default staff user created: staff / staff123");
    }
    
    // Check if products exist
    const productCount = await Product.countDocuments();
    
    if (productCount === 0) {
      console.log("Initializing database with default products...");
      
      // Get all categories first
      const categories = await Category.find();
      const categoryMap = {};
      categories.forEach(cat => {
        categoryMap[cat.name] = cat._id;
      });
      
      // Default products
      const defaultProducts = [
        // Rice Bowl Meal
        { name: "Korean Spicy Bulgogi (Pork)", price: 158, category: "Rice" },
        { name: "Korean Salt and Pepper (Pork)", price: 158, category: "Rice" },
        { name: "Crispy Pork Lechon Kawali", price: 158, category: "Rice" },
        { name: "Cream Dory Fish Fillet", price: 138, category: "Rice" },
        { name: "Buttered Honey Chicken", price: 128, category: "Rice" },
        { name: "Buttered Spicy Chicken", price: 128, category: "Rice" },
        { name: "Chicken Adobo", price: 128, category: "Rice" },
        { name: "Pork Shanghai", price: 128, category: "Rice" },
        
        // Hot Sizzlers
        { name: "Sizzling Pork Sisig", price: 168, category: "Sizzling" },
        { name: "Sizzling Liempo", price: 168, category: "Sizzling" },
        { name: "Sizzling Porkchop", price: 148, category: "Sizzling" },
        { name: "Sizzling Fried Chicken", price: 148, category: "Sizzling" },
        
        // Party Tray
        { name: "Pancit Bihon (S)", price: 300, category: "Party" },
        { name: "Pancit Bihon (M)", price: 500, category: "Party" },
        { name: "Pancit Bihon (L)", price: 700, category: "Party" },
        { name: "Pancit Canton (S)", price: 300, category: "Party" },
        { name: "Pancit Canton (M)", price: 500, category: "Party" },
        { name: "Pancit Canton (L)", price: 700, category: "Party" },
        { name: "Spaghetti (S)", price: 400, category: "Party" },
        { name: "Spaghetti (M)", price: 700, category: "Party" },
        { name: "Spaghetti (L)", price: 1000, category: "Party" },
        
        // Drinks
        { name: "Cucumber Lemonade (Glass)", price: 38, category: "Drink" },
        { name: "Cucumber Lemonade (Pitcher)", price: 108, category: "Drink" },
        { name: "Blue Lemonade (Glass)", price: 38, category: "Drink" },
        { name: "Blue Lemonade (Pitcher)", price: 108, category: "Drink" },
        { name: "Red Tea (Glass)", price: 38, category: "Drink" },
        { name: "Soda (Mismo)", price: 28, category: "Drink" },
        { name: "Soda 1.5L", price: 118, category: "Drink" },
        
        // Coffee & Tea
        { name: "Cafe Americano Tall", price: 88, category: "Cafe" },
        { name: "Cafe Americano Grande", price: 108, category: "Cafe" },
        { name: "Cafe Latte Tall", price: 108, category: "Cafe" },
        { name: "Cafe Latte Grande", price: 128, category: "Cafe" },
        { name: "Caramel Macchiato Tall", price: 108, category: "Cafe" },
        { name: "Caramel Macchiato Grande", price: 128, category: "Cafe" },
        
        // Milk Tea
        { name: "Milk Tea Regular HC", price: 68, category: "Milk" },
        { name: "Milk Tea Regular MC", price: 88, category: "Milk" },
        { name: "Matcha Green Tea HC", price: 78, category: "Milk" },
        { name: "Matcha Green Tea MC", price: 88, category: "Milk" },
        
        // Frappe
        { name: "Matcha Green Tea HC", price: 108, category: "Frappe" },
        { name: "Matcha Green Tea MC", price: 138, category: "Frappe" },
        { name: "Cookies & Cream HC", price: 98, category: "Frappe" },
        { name: "Cookies & Cream MC", price: 128, category: "Frappe" }
      ];
      
      // Create products
      for (const product of defaultProducts) {
        await Product.findOneAndUpdate(
          { name: product.name },
          { 
            name: product.name,
            price: product.price,
            category: categoryMap[product.category] || null,
            stock: 100
          },
          { upsert: true }
        );
      }
      
      console.log(`Created ${defaultProducts.length} default products.`);
    }
    
  } catch (error) {
    console.error("Error initializing database:", error);
  }
}

/* ================= ORDER API ENDPOINTS ================= */
app.post('/api/orders', async (req, res) => {
  try {
    const orderData = req.body;
    
    // Ensure all products exist in database
    for (const item of orderData.items) {
      await ensureProductExists(item.name, item.price);
    }
    
    // Save order to database
    const order = new Order(orderData);
    await order.save();
    
    // Update statistics
    await Stats.updateStats(orderData);
    
    res.json({ 
      success: true, 
      orderId: order._id 
    });
    
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/* ================= STATS API ================= */
app.get('/api/stats', async (req, res) => {
  try {
    const stats = await Stats.getDashboardStats();
    res.json(stats);
  } catch (error) {
    console.error('Stats fetch error:', error);
    res.status(500).json({ 
      error: error.message 
    });
  }
});

/* ================= DASHBOARDS ================= */
app.get("/admindashboard", verifyToken, async (req, res) => {
  if (req.user.role !== "admin") return res.redirect("/staffdashboard");

  try {
    // Get stats from Stats collection
    const stats = await Stats.getDashboardStats();
    
    res.render("admindashboard", { 
      user: req.user, 
      stats: {
        totalOrders: stats.totalOrders || 0,
        totalProducts: stats.totalProducts || 0,
        totalStocks: stats.totalStocks || 0,
        todayRevenue: stats.todayRevenue || "0.00"
      }
    });
  } catch (err) {
    console.error("ADMIN DASHBOARD ERROR:", err);
    res.render("admindashboard", {
      user: req.user,
      stats: { 
        totalStocks: 0, 
        totalProducts: 0, 
        totalOrders: 0,
        todayRevenue: "0.00"
      }
    });
  }
});

app.get("/staffdashboard", verifyToken, async (req, res) => {
  if (req.user.role !== "staff") return res.redirect("/admindashboard");

  try {
    const categories = await Category.find().lean();
    const products = await Product.find().populate("category", "name").lean();

    res.render("staffdashboard", { 
      user: req.user, 
      categories, 
      products 
    });
  } catch (err) {
    console.error("STAFF DASHBOARD ERROR:", err);
    res.status(500).send("Server Error");
  }
});

/* ================= LOGOUT ================= */
app.get("/logout", (req, res) => {
  res.clearCookie("token");
  res.redirect("/login");
});

/* ================= DATABASE INITIALIZATION ================= */
await initializeDatabase();

/* ================= ERROR HANDLERS ================= */
app.use((req, res, next) => {
  res.status(404).send("Page not found");
});

app.use((err, req, res, next) => {
  console.error("GLOBAL ERROR:", err);
  res.status(500).json({ status: "error", message: err.message });
});

/* ================= SERVER ================= */
const PORT = process.env.PORT || 9090;
app.listen(PORT, () =>
  console.log(`Server running at http://localhost:${PORT}`)
);