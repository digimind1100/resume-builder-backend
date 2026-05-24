const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");

const {
  saveResume,
  loadResume,
} = require("../controllers/resumeController");

router.post("/save", auth, saveResume);
router.get("/load", auth, loadResume);

module.exports = router;