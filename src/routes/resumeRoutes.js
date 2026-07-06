const express = require("express");
const router = express.Router();
const multer = require("multer");

const auth = require("../middleware/auth");

const {
  saveResume,
  loadResume,
} = require("../controllers/resumeController");

const {
  saveResumePdfCopy,
  listResumePdfCopies,
  streamResumePdfCopy,
} = require("../controllers/resumeDownloadController");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Only PDF files are allowed"));
    }

    cb(null, true);
  },
});

const uploadPdfCopy = (req, res, next) => {
  upload.single("pdf")(req, res, (error) => {
    if (!error) return next();

    return res.status(400).json({
      success: false,
      message: error.message || "PDF upload failed",
    });
  });
};

router.post("/save", auth, saveResume);
router.get("/load", auth, loadResume);
router.post("/download-copy", auth, uploadPdfCopy, saveResumePdfCopy);
router.get("/download-copies", auth, listResumePdfCopies);
router.get("/download-copy/:fileId/file", auth, streamResumePdfCopy);

module.exports = router;
