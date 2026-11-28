
import { getStore } from "@netlify/blobs";
import type { Handler } from "@netlify/functions";
import { google } from "googleapis";

const HOSPITAL_EMAIL = "zenithmedical2013@gmail.com";

const jsonResponse = (statusCode: number, data: object) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  },
  body: JSON.stringify(data),
});

// Convert YYYY-MM-DD to DD-MM-YYYY.
const formatDate = (date: string | null): string => {
  if (!date) return "Not specified";

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!match) return "Not specified";

  return `${match[3]}-${match[2]}-${match[1]}`;
};

// Convert 24-hour HH:mm to 12-hour time with AM/PM.
const formatTime = (time: string | null): string => {
  if (!time) return "Not specified";

  const match = /^(?:([01]\d|2[0-3])):([0-5]\d)$/.exec(time);

  if (!match) return "Not specified";

  const hour24 = Number(match[1]);
  const minute = match[2];

  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 || 12;

  return `${String(hour12).padStart(2, "0")}:${minute} ${period}`;
};

const sendConsultationEmails = async (data: {
  fullName: string;
  email: string;
  phone: string;
  requestId: string;
  mode: string;
  preferredDate: string | null;
  preferredTime: string | null;
}) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("Google Gmail credentials are missing.");
  }

  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    "http://localhost:3000/oauth2callback"
  );

  oauth2Client.setCredentials({
    refresh_token: refreshToken,
  });

  const gmail = google.gmail({
    version: "v1",
    auth: oauth2Client,
  });

  const formattedDate = formatDate(data.preferredDate);
  const formattedTime = formatTime(data.preferredTime);

  const consultationType =
    data.mode === "scheduled"
      ? `Scheduled consultation
Preferred date: ${formattedDate}
Preferred time: ${formattedTime}`
      : "Instant consultation request";

  const patientBody = [
    `Dear ${data.fullName},`,
    "",
    "Thank you for choosing Zenith Medical Centre.",
    "",
    "We have successfully received your online consultation request.",
    "",
    `Your consultation reference: ${data.requestId}`,
    "",
    consultationType,
    "",
    "IMPORTANT:",
    "Your consultation request has been received, but your appointment is NOT YET CONFIRMED.",
    "",
    "Our hospital team will review your request and contact you with the next steps, including availability and payment instructions.",
    "",
    "Please keep your consultation reference for future enquiries.",
    "",
    "GOD HEALS, WE CARE!",
    "",
    "Zenith Medical Centre",
    `Email: ${HOSPITAL_EMAIL}`,
    "Phone(s): +234 803 408 4738, +234 803 468 4544",
  ].join("\n");

  const hospitalBody = [
    "NEW ONLINE CONSULTATION REQUEST",
    "",
    `Patient name: ${data.fullName}`,
    `Patient email: ${data.email}`,
    `Patient phone: ${data.phone}`,
    `Consultation type: ${data.mode}`,
    `Preferred date: ${formattedDate}`,
    `Preferred time: ${formattedTime}`,
    "",
    `Request reference: ${data.requestId}`,
    "",
    "Request status: PENDING PAYMENT",
    "Payment status: UNPAID",
    "",
    "ACTION REQUIRED:",
    "Please review this consultation request and contact the patient with availability and payment instructions.",
    "",
    "Zenith Medical Centre",
    "GOD HEALS, WE CARE!",
  ].join("\n");

  const sendEmail = async (
    recipient: string,
    subject: string,
    body: string
  ) => {
    const message = [
      `From: Zenith Medical Centre <${HOSPITAL_EMAIL}>`,
      `To: ${recipient}`,
      `Subject: ${subject}`,
      "MIME-Version: 1.0",
      'Content-Type: text/plain; charset="UTF-8"',
      "",
      body,
    ].join("\r\n");

    await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw: Buffer.from(message, "utf8").toString("base64url"),
      },
    });
  };

  const results = await Promise.allSettled([
    sendEmail(
      data.email,
      "Your Consultation Request (Zenith Medical Centre)",
      patientBody
    ),
    sendEmail(
      HOSPITAL_EMAIL,
      "New Consultation Request (Zenith Medical Centre)",
      hospitalBody
    ),
  ]);

  const patientEmailSent = results[0].status === "fulfilled";
  const hospitalEmailSent = results[1].status === "fulfilled";

  if (!patientEmailSent) {
    console.error("Patient confirmation email failed:", results[0]);
  }

  if (!hospitalEmailSent) {
    console.error("Hospital notification email failed:", results[1]);
  }

  return {
    patientEmailSent,
    hospitalEmailSent,
  };
};

export const handler: Handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, {
      success: false,
      message: "Method not allowed.",
    });
  }

  const origin = event.headers.origin;
  const host = event.headers.host;

  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return jsonResponse(403, {
          success: false,
          message: "Request not permitted.",
        });
      }
    } catch {
      return jsonResponse(403, {
        success: false,
        message: "Invalid request origin.",
      });
    }
  }

  if (!event.body || event.body.length > 10000) {
    return jsonResponse(400, {
      success: false,
      message: "Invalid request.",
    });
  }

  try {
    const data = JSON.parse(event.body);

    const fullName =
      typeof data.fullName === "string" ? data.fullName.trim() : "";

    const email =
      typeof data.email === "string"
        ? data.email.trim().toLowerCase()
        : "";

    const phone =
      typeof data.phone === "string" ? data.phone.trim() : "";

    const mode = data.mode;

    if (
      fullName.length < 2 ||
      fullName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      !/^[+0-9\s()-]{7,25}$/.test(phone) ||
      !["scheduled", "instant"].includes(mode)
    ) {
      return jsonResponse(400, {
        success: false,
        message: "Please provide valid consultation details.",
      });
    }

    let preferredDate: string | null = null;
    let preferredTime: string | null = null;

    if (mode === "scheduled") {
      preferredDate =
        typeof data.preferredDate === "string"
          ? data.preferredDate
          : "";

      preferredTime =
        typeof data.preferredTime === "string"
          ? data.preferredTime
          : "";

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(preferredTime)
      ) {
        return jsonResponse(400, {
          success: false,
          message: "Please select a valid preferred date and time.",
        });
      }

      // Verify that the date is a real calendar date.
      const [year, month, day] = preferredDate.split("-").map(Number);
      const checkedDate = new Date(Date.UTC(year, month - 1, day));

      if (
        checkedDate.getUTCFullYear() !== year ||
        checkedDate.getUTCMonth() !== month - 1 ||
        checkedDate.getUTCDate() !== day
      ) {
        return jsonResponse(400, {
          success: false,
          message: "Please select a valid preferred date.",
        });
      }
    }

    const requestId = crypto.randomUUID();

    const requestRecord = {
      requestId,
      fullName,
      email,
      phone,
      consultationMode: mode,
      preferredDate,
      preferredTime,
      status: "PENDING_PAYMENT",
      paymentStatus: "UNPAID",
      createdAt: new Date().toISOString(),
    };

    const siteID = process.env.NETLIFY_SITE_ID;
    const token = process.env.NETLIFY_AUTH_TOKEN;

    if (!siteID || !token) {
      throw new Error("Netlify Blobs credentials are missing.");
    }

    const store = getStore("zmc-consultation-requests", {
      siteID,
      token,
    });

    await store.setJSON(`request-${requestId}`, requestRecord);

    let patientEmailSent = false;
    let hospitalEmailSent = false;

    try {
      const emailResults = await sendConsultationEmails({
        fullName,
        email,
        phone,
        requestId,
        mode,
        preferredDate,
        preferredTime,
      });

      patientEmailSent = emailResults.patientEmailSent;
      hospitalEmailSent = emailResults.hospitalEmailSent;

      console.log("Consultation email results:", {
        patientEmailSent,
        hospitalEmailSent,
      });
    } catch (emailError) {
      console.error("Consultation email process failed:", emailError);
    }

    return jsonResponse(201, {
      success: true,
      message: "Your consultation request has been received.",
      requestId,
      patientEmailSent,
      hospitalEmailSent,
    });
  } catch (error) {
    console.error("Consultation request error:", error);

    return jsonResponse(500, {
      success: false,
      message: "Unable to process your request right now. Please try again.",
    });
  }
};
