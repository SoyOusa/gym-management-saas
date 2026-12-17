const GymSettings = require("../models/GymSettings");

// Get gym settings
const getGymSettings = async (req, res) => {
  try {
    let settings = await GymSettings.findOne();

    if (!settings) {
      settings = await GymSettings.create({
        gymName: "RISEN GYM",
      });
    }

    res.status(200).json({ settings });
  } catch (error) {
    console.error("Error fetching gym settings:", error);
    res.status(500).json({
      message: "Server error while fetching gym settings.",
    });
  }
};

// Update gym settings
const updateGymSettings = async (req, res) => {
  try {
    const { gymName, email, phone, address } = req.body;

    if (!gymName || !gymName.trim()) {
      return res.status(400).json({
        message: "Gym name is required.",
      });
    }

    const settings = await GymSettings.findOneAndUpdate(
      {},
      {
        gymName: gymName.trim(),
        email,
        phone,
        address,
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    res.status(200).json({
      message: "Gym settings updated successfully.",
      settings,
    });
  } catch (error) {
    console.error("Error updating gym settings:", error);
    res.status(500).json({
      message: "Server error while updating gym settings.",
    });
  }
};

module.exports = {
  getGymSettings,
  updateGymSettings,
};
