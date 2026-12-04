const File = require("../models/fileModel");
const User = require("../models/userModel");

// Create a file and insert it into the user's files array
const createFile = async (req, res) => {
  try {
    const { userId, path, report, sleepRating } = req.body;

    if (!userId || !path || !report) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Create new file
    const newFile = new File({ path, report, sleepRating });
    await newFile.save();

    // Add file to user's files array
    user.files.push(newFile._id);
    await user.save();

    res
      .status(201)
      .json({ message: "File uploaded successfully", file: newFile });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Delete a file and remove it from user's files array
const deleteFile = async (req, res) => {
  try {
    const { userId, fileId } = req.body;

    if (!userId || !fileId) {
      return res
        .status(400)
        .json({ message: "User ID and File ID are required" });
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Find file
    const file = await File.findById(fileId);
    if (!file) {
      return res.status(404).json({ message: "File not found" });
    }

    // Remove file from user's files array
    user.files = user.files.filter((id) => id.toString() !== fileId);
    await user.save();

    // Delete file from database
    await File.findByIdAndDelete(fileId);

    res.status(200).json({ message: "File deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

module.exports = { createFile, deleteFile };
