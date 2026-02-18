import nodemailer from "nodemailer";
import { generateResumePDF } from "./generateResumePDF.js";

export const sendResumeEmail = async ({ resumeId, resumeUrl, toEmail }) => {
  try {
    const pdfPath = await generateResumePDF(resumeUrl, resumeId);

    console.log("SMTP_HOST:", process.env.SMTP_HOST);
    console.log("SMTP_PORT:", process.env.SMTP_PORT);
    console.log("SMTP_USER:", process.env.SMTP_USER);
    console.log("SMTP_PASS exists:", !!process.env.SMTP_PASS);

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
      from: `"Resume Builder" <suhz1100@gmail.com>`,
      to: toEmail, // send to user
      subject: "My Resume (PDF)",
      text: "Please find my resume attached.",
      attachments: [
        {
          filename: `${resumeId}.pdf`,
          path: pdfPath,
        },
      ],
    });

    console.log("✅ Resume email sent successfully");
  } catch (error) {
    console.error("❌ Resume email error:", error.message);
    throw error;
  }
};
