const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const connectDB = require("../config/db");
const generateToken = require("../utils/generateToken");

exports.loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const db = await connectDB();
    const user = await db.collection("users").findOne({ email });

    if (!user) return res.status(400).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

    const token = generateToken(user._id);
    res.json({ token, user: { id: user._id, email: user.email } });
  } catch (err) {
    next(err);
  }
};

exports.registerUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const db = await connectDB();

    const existing = await db.collection("users").findOne({ email });
    if (existing) return res.status(400).json({ message: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await db.collection("users").insertOne({ email, password: hashedPassword });

    const token = generateToken(result.insertedId);
    res.status(201).json({ token, user: { id: result.insertedId, email } });
  } catch (err) {
    next(err);
  }
};