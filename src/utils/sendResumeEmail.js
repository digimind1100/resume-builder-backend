import nodemailer from "nodemailer";
import { generateResumePDF } from "./generateResumePDF.js";

export const sendResumeEmail = async ({ resumeId, resumeUrl, toEmail }) => {
  const pdfPath = await generateResumePDF(resumeUrl, resumeId);

console.log("SMTP_HOST:", process.env.SMTP_HOST);
console.log("SMTP_PORT:", process.env.SMTP_PORT);
console.log("SMTP_USER:", process.env.SMTP_USER);
console.log("SMTP_PASS exists:", !!process.env.SMTP_PASS);


await transporter.sendMail({
  from: `"Resume Builder" <suhz1100@gmail.com>`,
  to: "suhz1100@gmail.com",
  replyTo: email,
  subject: `New Contact: ${subject}`,
  html: `
    <h3>New Contact Message</h3>
    <p><strong>Name:</strong> ${name}</p>
    <p><strong>Email:</strong> ${email}</p>
    <p><strong>Subject:</strong> ${subject}</p>
    <p>${message}</p>
  `,
});

};
