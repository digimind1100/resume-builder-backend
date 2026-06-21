const mongoose = require("mongoose");
const { Readable } = require("stream");
const ResumeDownload = require("../models/ResumeDownload");

const bucketName = "resumePdfCopies";

function getBucket() {
  if (!mongoose.connection.db) {
    throw new Error("Database connection is not ready");
  }

  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName,
  });
}

function sanitizeFileName(fileName = "resume.pdf") {
  const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, "-");
  return safeName.toLowerCase().endsWith(".pdf") ? safeName : `${safeName}.pdf`;
}

function buildFileUrl(req, downloadId) {
  const protocol = req.get("x-forwarded-proto") || req.protocol;
  return `${protocol}://${req.get("host")}/api/resume/download-copy/${downloadId}/file`;
}

exports.saveResumePdfCopy = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "PDF file is required",
      });
    }

    if (req.file.mimetype !== "application/pdf") {
      return res.status(400).json({
        success: false,
        message: "Only PDF files are allowed",
      });
    }

    if (req.body.consent !== "true") {
      return res.status(400).json({
        success: false,
        message: "PDF copy consent is required",
      });
    }

    const bucket = getBucket();
    const fileName = sanitizeFileName(req.body.fileName || req.file.originalname);
    const gridFsFileId = new mongoose.Types.ObjectId();

    await new Promise((resolve, reject) => {
      const uploadStream = bucket.openUploadStreamWithId(gridFsFileId, fileName, {
        contentType: "application/pdf",
        metadata: {
          user: req.user.id,
          templateId: req.body.templateId || "resume-builder",
          downloadType: req.body.downloadType || "resume",
          consentPurpose: req.body.consentPurpose || "",
        },
      });

      Readable.from(req.file.buffer)
        .pipe(uploadStream)
        .on("error", reject)
        .on("finish", resolve);
    });

    const resumeDownload = new ResumeDownload({
      user: req.user.id,
      templateId: req.body.templateId || "resume-builder",
      downloadType: req.body.downloadType || "resume",
      fileName,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      gridFsFileId,
      fileUrl: buildFileUrl(req, gridFsFileId),
      consent: true,
      consentPurpose: req.body.consentPurpose || "",
    });

    await resumeDownload.save();

    res.status(201).json({
      success: true,
      message: "Resume PDF copy saved successfully",
      download: resumeDownload,
    });
  } catch (error) {
    console.error("SAVE RESUME PDF COPY ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Could not save resume PDF copy",
    });
  }
};

exports.listResumePdfCopies = async (req, res) => {
  try {
    const query =
      req.user.role === "admin" && req.query.all === "true"
        ? {}
        : { user: req.user.id };

    const downloads = await ResumeDownload.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .select("-__v");

    res.json({
      success: true,
      downloads,
    });
  } catch (error) {
    console.error("LIST RESUME PDF COPIES ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Could not load resume PDF copies",
    });
  }
};

exports.streamResumePdfCopy = async (req, res) => {
  try {
    const fileId = new mongoose.Types.ObjectId(req.params.fileId);
    const query = { gridFsFileId: fileId };

    if (req.user.role !== "admin") {
      query.user = req.user.id;
    }

    const download = await ResumeDownload.findOne(query);

    if (!download) {
      return res.status(404).json({
        success: false,
        message: "PDF copy not found",
      });
    }

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${download.fileName}"`,
    });

    getBucket()
      .openDownloadStream(fileId)
      .on("error", (error) => {
        console.error("STREAM RESUME PDF COPY ERROR:", error);
        if (!res.headersSent) {
          res.status(404).json({
            success: false,
            message: "PDF file not found",
          });
        }
      })
      .pipe(res);
  } catch (error) {
    console.error("STREAM RESUME PDF COPY ERROR:", error);
    res.status(400).json({
      success: false,
      message: "Invalid PDF file id",
    });
  }
};
