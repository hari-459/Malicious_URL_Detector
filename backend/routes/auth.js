const express    = require("express");
const router     = express.Router();
const bcrypt     = require("bcryptjs");
const jwt        = require("jsonwebtoken");
const multer     = require("multer");
const axios      = require("axios");
const FormData   = require("form-data");

const User           = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } }); // 50MB

const ML_URL = "http://localhost:8000";

/* ─────────────────────────────────────────────
   AUTH ROUTES
───────────────────────────────────────────── */

// SIGN UP
router.post("/signup", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ msg: "All fields are required" });
  try {
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ msg: "Email already registered" });

    const hashed = await bcrypt.hash(password, 12);
    const user   = await User.create({ name, email, password: hashed });
    const token  = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    console.error("Signup error:", err);
    res.status(500).json({ msg: "Server error" });
  }
});

// SIGN IN
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ msg: "All fields are required" });
  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ msg: "Invalid credentials" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ msg: "Invalid credentials" });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ msg: "Server error" });
  }
});

// GET ME (token verify)
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    res.json(user);
  } catch {
    res.status(500).json({ msg: "Server error" });
  }
});

/* ─────────────────────────────────────────────
   ML SERVICE PROXY ROUTES (all protected)
───────────────────────────────────────────── */

// URL CHECK
router.post("/check-url", authMiddleware, async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ msg: "URL is required" });
  try {
    const r = await axios.post(`${ML_URL}/predict`, { url }, { timeout: 10000 });
    res.json(r.data);
  } catch (err) {
    console.error("ML service error:", err.message);
    res.status(503).json({ msg: "ML service unavailable. Make sure ml-service is running on port 8000." });
  }
});

// PCAP UPLOAD & ANALYZE
router.post("/analyze-pcap", authMiddleware, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ msg: "No file uploaded" });
  try {
    const form = new FormData();
    form.append("file", req.file.buffer, {
      filename    : req.file.originalname || "upload.pcap",
      contentType : req.file.mimetype || "application/octet-stream",
    });
    const r = await axios.post(`${ML_URL}/analyze-pcap`, form, {
      headers : form.getHeaders(),
      timeout : 60000,   // pcap can take longer
    });
    res.json(r.data);
  } catch (err) {
    console.error("PCAP error:", err.message);
    res.status(503).json({ msg: "PCAP analysis failed. Make sure ml-service is running on port 8000." });
  }
});

// PDF REPORT GENERATION
router.post("/generate-report", authMiddleware, async (req, res) => {
  const { urlResult, pcapResult, userEmail } = req.body;
  if (!urlResult && !pcapResult)
    return res.status(400).json({ msg: "No scan data provided" });
  try {
    const r = await axios.post(
      `${ML_URL}/generate-report`,
      { urlResult, pcapResult, userEmail },
      { responseType: "stream", timeout: 30000 }
    );
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="urlshield_report.pdf"');
    r.data.pipe(res);
  } catch (err) {
    console.error("Report error:", err.message);
    res.status(503).json({ msg: "Report generation failed." });
  }
});

module.exports = router;
