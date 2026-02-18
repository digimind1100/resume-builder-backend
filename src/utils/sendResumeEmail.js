import nodemailer from "nodemailer";
import { generateResumePDF } from "./generateResumePDF.js";

export const sendResumeEmail = async ({ resumeId, resumeUrl, toEmail }) => {
  const pdfPath = await generateResumePDF(resumeUrl, resumeId);

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: `"Resume Builder Support" <support@resumebuilder.pk>`,
    to: toEmail,
    subject: "My Resume (PDF)",
    text: "Please find my resume attached.",
    attachments: [
      {
        filename: `${resumeId}.pdf`,
        path: pdfPath,
      },
    ],
  });
};
