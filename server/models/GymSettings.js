const mongoose = require("mongoose");

const gymSettingsSchema = new mongoose.Schema(
  {
    gymName: {
      type: String,
      required: true,
      trim: true,
      default: "RISEN GYM",
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("GymSettings", gymSettingsSchema);
