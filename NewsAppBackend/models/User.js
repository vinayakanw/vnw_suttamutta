const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  salt: { type: String, required: true },
  country: { type: String, default: "India" },
  state: { type: String, default: "Karnataka" },
  district: { type: String, default: "Bengaluru" },
  newsPreference: { type: String, default: "general" },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
