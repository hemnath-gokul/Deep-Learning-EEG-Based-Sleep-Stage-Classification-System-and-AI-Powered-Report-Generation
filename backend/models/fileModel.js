const mongoose = require("mongoose");

const fileSchema = new mongoose.Schema(
  {
    path: {
      type: String,
    },
    report: {
      type: String,
    },
    predictions: [{ type: Number }],
    sleepRating: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

const File = mongoose.model("File", fileSchema);
module.exports = File;
