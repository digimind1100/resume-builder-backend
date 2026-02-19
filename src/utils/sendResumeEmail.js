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
  host: "smtp-relay.brevo.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  requireTLS: true,
  tls: {
    rejectUnauthorized: false,
  },
});


    await transporter.sendMail({
  from: `"Resume Builder" <suhz1100@gmail.com>`,
  to: "suhz1100@gmail.com",
  subject: "Brevo Connection Test",
  text: "Testing Brevo SMTP connection",
});


    console.log("✅ Resume email sent successfully");
  } catch (error) {
    console.error("❌ Resume email error:", error.message);
    throw error;
  }
};
