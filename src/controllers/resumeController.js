const Resume = require("../models/Resume");

/* ===============================
   SAVE RESUME
================================ */
exports.saveResume = async (req, res) => {
    try {
        const { templateId, data } = req.body;

        if (!data) {
            return res.status(400).json({
                success: false,
                message: "Resume data missing",
            });
        }

        const resume = await Resume.findOneAndUpdate(
            {
                user: req.user.id,
                templateId: templateId || "FlorenceClassic",
            },
            {
                user: req.user.id,
                templateId: templateId || "FlorenceClassic",
                data,
            },
            {
                new: true,
                upsert: true,
            }
        );

        res.status(200).json({
            success: true,
            message: "Resume saved successfully",
            resume,
        });

    } catch (error) {
        console.error("SAVE RESUME ERROR:", error);

        res.status(500).json({
            success: false,
            message: "Server error",
        });
    }
};

/* ===============================
   LOAD RESUME
================================ */
exports.loadResume = async (req, res) => {
    try {

        const templateId =
            req.query.templateId || "FlorenceClassic";

        const resume = await Resume.findOne({
            user: req.user.id,
            templateId,
        });

        if (!resume) {
            return res.status(404).json({
                success: false,
                message: "No saved resume found",
            });
        }

        res.status(200).json({
            success: true,
            resume: resume.data,
        });

    } catch (error) {

        console.error(
            "LOAD RESUME ERROR:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Server error",
        });

    }
};