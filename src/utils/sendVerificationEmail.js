const nodemailer = require("nodemailer");

function assertEmailConfig() {
  const required = [
    "EMAIL_HOST",
    "EMAIL_PORT",
    "EMAIL_USER",
    "EMAIL_PASS",
    "EMAIL_FROM",
  ];
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    const err = new Error(`Missing email configuration: ${missing.join(", ")}`);
    err.code = "EMAIL_CONFIG_MISSING";
    throw err;
  }
}

async function sendVerificationEmail(user, code) {
  assertEmailConfig();

  const port = Number(process.env.EMAIL_PORT);
  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: user.email,
    subject: "Verify your Resume Builder email",
    text: `Your Resume Builder verification code is ${code}. It expires in 10 minutes.`,
    html: `
      <h2>Hello ${user.fullName || "there"},</h2>
      <p>Your Resume Builder verification code is:</p>
      <p style="font-size: 24px; font-weight: 700; letter-spacing: 4px;">${code}</p>
      <p>This code expires in 10 minutes.</p>
      <br/>
      <p>Resume Builder Team</p>
    `,
  });
}

module.exports = sendVerificationEmail;
