const { google } = require("googleapis");

const PUBLIC_SPREADSHEET_ID = "1Y4TJ6GgeJ51zZCAFhLPq2RzamepLxjLskFKXG5sWMD4";
const IN_PHOTO_HEADER = "Vehicle Photo /  वाहन फोटो";
const OUT_PHOTO_HEADER = "Vehicle Photo if Loaded /  यदि लोडेड हो तो वाहन का फोटो";
const CHALLAN_HEADERS = ["Challan No", "Challan No.", "Challan Number"];
const CHALLAN_PHOTO_HEADERS = ["Challan photo / चालान फोटो", "Challan photo / चालान की फोटो"];
const DOCUMENT_HEADERS = [
  "Document Number / दस्तावेज़ संख्या",
  "Document Number",
  "दस्तावेज़ संख्या",
  "Document No",
  "Document No.",
];

function normalizeHeader(value) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*\/\s*/g, " / ");
}

function findHeaderIndex(headers, names, matchesHeader = () => false) {
  const expected = names.map(normalizeHeader);
  const exactIndex = headers.findIndex((header) =>
    expected.includes(normalizeHeader(header))
  );
  return exactIndex >= 0
    ? exactIndex
    : headers.findIndex((header) => matchesHeader(normalizeHeader(header)));
}

function selectDashboardRows(rows, photoHeader) {
  const headers = rows[0] || [];
  const photoIndex = findHeaderIndex(headers, [photoHeader]);
  const challanPhotoIndex = findHeaderIndex(
    headers,
    CHALLAN_PHOTO_HEADERS,
    (header) => header.includes("challan") && header.includes("photo")
  );
  const challanIndex = findHeaderIndex(
    headers,
    CHALLAN_HEADERS,
    (header) =>
      (header.includes("challan") && /\bno\b|\bnumber\b|#/u.test(header)) ||
      (header.includes("चालान") &&
        (header.includes("संख्या") || header.includes("नंबर")))
  );
  const documentIndex = findHeaderIndex(
    headers,
    DOCUMENT_HEADERS,
    (header) =>
      (header.includes("document") && /\bno\b|\bnumber\b/u.test(header)) ||
      (header.includes("दस्तावेज़") && header.includes("संख्या"))
  );

  return [
    ["timestamp", "purpose", "driver", "vehicle", "photo", "challan", "documentNumber", "challanPhoto"],
    ...rows.slice(1).map((row) => [
      row[0] ?? "",
      row[1] ?? "",
      row[5] ?? "",
      row[7] ?? "",
      photoIndex < 0 ? "" : row[photoIndex] ?? "",
      challanIndex < 0 ? "" : row[challanIndex] ?? "",
      documentIndex < 0 ? "" : row[documentIndex] ?? "",
      challanPhotoIndex < 0 ? "" : row[challanPhotoIndex] ?? "",
    ]),
  ];
}

async function readPublicSheet(spreadsheetId, sheetName) {
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Google Sheet tab "${sheetName}" is not publicly accessible.`);
  }

  const text = await response.text();
  const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);/);
  if (!match) {
    throw new Error(`Google Sheet tab "${sheetName}" could not be read.`);
  }

  const payload = JSON.parse(match[1]);
  if (payload.status === "error") {
    throw new Error(payload.errors?.map((error) => error.detailed_message || error.message).join("; ") || `Unable to read "${sheetName}".`);
  }

  const table = payload.table || {};
  const header = (table.cols || []).slice(0, 26).map((column) => column.label || "");
  const rows = (table.rows || []).map((row) =>
    (row.c || []).slice(0, 26).map((cell) => cell ? (cell.f ?? cell.v ?? "") : "")
  );
  return [header, ...rows];
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const spreadsheetId = process.env.GOOGLE_SHEET_ID || PUBLIC_SPREADSHEET_ID;
    const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY;

    let inEntries;
    let outEntries;

    if (clientEmail && privateKey) {
      const auth = new google.auth.JWT({
        email: clientEmail,
        key: privateKey.replace(/\\n/g, "\n"),
        scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
      });
      const sheets = google.sheets({ version: "v4", auth });

      const [inResult, outResult] = await Promise.all([
        sheets.spreadsheets.values.get({
          spreadsheetId,
          range: "'In Entries'!A:Z",
          valueRenderOption: "FORMATTED_VALUE",
        }),
        sheets.spreadsheets.values.get({
          spreadsheetId,
          range: "'Out Entries'!A:Z",
          valueRenderOption: "FORMATTED_VALUE",
        }),
      ]);
      inEntries = inResult.data.values || [];
      outEntries = outResult.data.values || [];
    } else {
      [inEntries, outEntries] = await Promise.all([
        readPublicSheet(spreadsheetId, "In Entries"),
        readPublicSheet(spreadsheetId, "Out Entries"),
      ]);
    }

    res.status(200).json({
      inEntries: selectDashboardRows(inEntries, IN_PHOTO_HEADER),
      outEntries: selectDashboardRows(outEntries, OUT_PHOTO_HEADER),
      refreshedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    res.status(500).json({
      error: error.message || "Unable to read Google Sheets. Check sharing and tab names.",
    });
  }
};
