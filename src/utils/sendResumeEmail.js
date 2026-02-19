import Brevo from "@getbrevo/brevo";
import { generateResumePDF } from "./generateResumePDF.js";
import fs from "fs";

export const sendResumeEmail = async ({ resumeId, resumeUrl, toEmail }) => {
  try {
    const pdfPath = await generateResumePDF(resumeUrl, resumeId);

    const apiInstance = new Brevo.TransactionalEmailsApi();
    apiInstance.setApiKey(
      Brevo.TransactionalEmailsApiApiKeys.apiKey,
      process.env.BREVO_API_KEY
    );

    const pdfBase64 = fs.readFileSync(pdfPath).toString("base64");

    await apiInstance.sendTransacEmail({
      sender: {
        name: "Resume Builder",
        email: "suhz1100@gmail.com",
      },
      to: [
        {
          email: toEmail,
        },
      ],
      subject: "My Resume (PDF)",
      htmlContent: "<p>Please find your resume attached.</p>",
      attachment: [
        {
          name: `${resumeId}.pdf`,
          content: pdfBase64,
        },
      ],
    });

    console.log("✅ Resume email sent via Brevo API");
  } catch (error) {
    console.error("Brevo Resume Email Error:", error.response?.body || error.message);
    throw error;
  }
};
