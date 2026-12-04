const express = require("express");
const { createFile, deleteFile } = require("../controllers/fileController");

const router = express.Router();

router.post("/create", createFile);
router.post("/delete", deleteFile);

module.exports = router;
