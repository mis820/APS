const { google } = require("googleapis");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const spreadsheetId = process.env.GOOGLE_SHEET_ID;
    const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY;

    if (!spreadsheetId || !clientEmail || !privateKey) {
      throw new Error("Missing Vercel environment variables for Google Sheets.");
    }

    const auth = new google.auth.JWT({
      email: clientEmail,
      key: privateKey.replace(/\\n/g, "\n"),
      scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
    });
    const sheets = google.sheets({ version: "v4", auth });

    const [inResult, outResult] = await Promise.all([
      sheets.spreadsheets.values.get({
        spreadsheetId,
        range: "'In Entries'!A:I",
        valueRenderOption: "FORMATTED_VALUE",
      }),
      sheets.spreadsheets.values.get({
        spreadsheetId,
        range: "'Out Entries'!A:I",
        valueRenderOption: "FORMATTED_VALUE",
      }),
    ]);

    res.status(200).json({
      inEntries: inResult.data.values || [],
      outEntries: outResult.data.values || [],
      refreshedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    res.status(500).json({
      error: error.message || "Unable to read Google Sheets. Check sharing and tab names.",
    });
  }
};
