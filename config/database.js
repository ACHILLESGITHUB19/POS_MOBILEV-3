import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

// Use the environment variable
const MONGO_URI = process.env.MONGODB_URI;

export const connectDB = async () => {
  try {
    if (!MONGO_URI) {
      throw new Error("MONGODB_URI is not defined in environment variables");
    }
    
    console.log("Connecting to MongoDB Atlas...");
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 10000, // Increased timeout for Atlas
      socketTimeoutMS: 45000,
    }); 
    
    console.log(" MongoDB Atlas connected successfully");
    console.log(`Database: ${mongoose.connection.db.databaseName}`);
    console.log(`Host: ${mongoose.connection.host}`);
    
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    console.error("Connection string:", MONGO_URI ? "***[HIDDEN]***" : "Not defined");
    process.exit(1); 
  }
};

// Event listeners for connection
mongoose.connection.on('connected', () => {
  console.log('Mongoose connected to Atlas');
});

mongoose.connection.on('error', (err) => {
  console.error('Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('Mongoose disconnected from Atlas');
});

// Handle app termination
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  console.log('Mongoose connection closed due to app termination');
  process.exit(0);
});

// Your existing schemas...
const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
    },
    role: {
      type: String,
      enum: ["admin", "staff"],
      default: "staff",
    },
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      unique: true,
      trim: true,
    },
  },
  { timestamps: true }
);

export const Category = mongoose.model("Category", categorySchema);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: false,
    },
    price: {
      type: Number,
      required: [true, "Product price is required"],
      min: 0,
    },
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

export const Product = mongoose.model("Product", productSchema);

const orderSchema = new mongoose.Schema({
  items: [
    {
      name: String,
      price: Number,
      quantity: Number,
      size: String,
    }
  ],
  subtotal: Number,
  tax: Number,
  total: Number,
  type: String, 
  createdAt: {
    type: Date,
    default: Date.now,
  }
});

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

const StatsSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
    unique: true,
    default: () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return today;
    }
  },
  totalOrders: { type: Number, default: 0 },
  ordersToday: { type: Number, default: 0 },
  totalRevenue: { type: Number, default: 0 },
  revenueToday: { type: Number, default: 0 },
  subtotalToday: { type: Number, default: 0 },
  taxToday: { type: Number, default: 0 },
  itemsSold: { type: Number, default: 0 },
  itemsSoldToday: { type: Number, default: 0 },
  dineInOrders: { type: Number, default: 0 },
  takeoutOrders: { type: Number, default: 0 },
  categoryStats: {
    Rice: { type: Number, default: 0 },
    Sizzling: { type: Number, default: 0 },
    Party: { type: Number, default: 0 },
    Drink: { type: Number, default: 0 },
    Cafe: { type: Number, default: 0 },
    Milk: { type: Number, default: 0 },
    Frappe: { type: Number, default: 0 }
  },
  topProducts: [{
    name: String,
    quantity: Number,
    revenue: Number
  }],
  hourlyStats: {
    0: { type: Number, default: 0 },
    1: { type: Number, default: 0 },
    2: { type: Number, default: 0 },
    3: { type: Number, default: 0 },
    4: { type: Number, default: 0 },
    5: { type: Number, default: 0 },
    6: { type: Number, default: 0 },
    7: { type: Number, default: 0 },
    8: { type: Number, default: 0 },
    9: { type: Number, default: 0 },
    10: { type: Number, default: 0 },
    11: { type: Number, default: 0 },
    12: { type: Number, default: 0 },
    13: { type: Number, default: 0 },
    14: { type: Number, default: 0 },
    15: { type: Number, default: 0 },
    16: { type: Number, default: 0 },
    17: { type: Number, default: 0 },
    18: { type: Number, default: 0 },
    19: { type: Number, default: 0 },
    20: { type: Number, default: 0 },
    21: { type: Number, default: 0 },
    22: { type: Number, default: 0 },
    23: { type: Number, default: 0 }
  },
  lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

// Methods...
StatsSchema.statics.updateStats = async function(orderData) {
  // ... your existing updateStats method ...
};

StatsSchema.statics.getDashboardStats = async function() {
  // ... your existing getDashboardStats method ...
};

export const Stats = mongoose.models.Stats || mongoose.model("Stats", StatsSchema);