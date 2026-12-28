VEHICLE IN/OUT DASHBOARD – HYD (VERCEL)

Project contents:
  index.html          Existing dashboard UI, now refreshes every 60 seconds
  api/dashboard.js    Secure server-side Google Sheets API endpoint
  package.json        Google API dependency

IMPORTANT: The dashboard expects these exact Google Sheets tab names:
  In Entries
  Out Entries

It expects the same column positions as the original HTML:
  A = timestamp/date-time
  B = purpose (IN rows may contain purpose/extra text)
  F = driver
  H = vehicle number
It also reads photo URLs from the columns with these exact headers:
  In Entries:  Vehicle Photo /  वाहन फोटो
  Out Entries: Vehicle Photo if Loaded /  यदि लोडेड हो तो वाहन का फोटो
It also displays Challan No. and Document Number / दस्तावेज़ संख्या, detected
from those column headers rather than fixed column positions. Supported header
labels include Challan No., Challan Number, and Document Number /
दस्तावेज़ संख्या (or Document Number alone).
The dashboard displays clickable IN and OUT links together in a Vehicle Photo
URLs column. Clicking a link opens the source URL in a new tab. Photo cells
should contain HTTP or HTTPS URLs.
The timestamp format must be readable by JavaScript Date parsing or match
the existing M/D/YYYY HH:MM format. Confirm the actual sheet headers/data
before production use.

DEPLOYMENT
1. Create a Google Cloud project and enable Google Sheets API.
2. Create a service account and generate a JSON key.
3. Share the Google spreadsheet with the service account email as Viewer.
   Keep the spreadsheet private; do NOT publish it to the web.
4. In Vercel, add these Environment Variables for Production:
     GOOGLE_SHEET_ID = 1Y4TJ6GgeJ51zZCAFhLPq2RzamepLxjLskFKXG5sWMD4
     GOOGLE_SERVICE_ACCOUNT_EMAIL = service account client_email
     GOOGLE_PRIVATE_KEY = service account private_key
   For GOOGLE_PRIVATE_KEY, paste the full private_key value including
   BEGIN/END lines. Do not upload the JSON key to GitHub.
5. From this folder run:
     npm install
     npx vercel
   Follow prompts to link/create the Vercel project, then:
     npx vercel --prod
6. Open the Vercel URL. The dashboard will fetch data from /api/dashboard
   and refresh every 60 seconds.

ACCESS / PRIVACY
The dashboard URL is public ("anyone with the link"). The API only reads
the sheet server-side. Anyone with the URL can see the dashboard data,
so only expose fields intended for public viewing.

TROUBLESHOOTING
- "Unable to parse range": check exact tab names.
- "The caller does not have permission": share the sheet with the service
  account email as Viewer.
- Missing environment variables: configure all three variables in Vercel.
- Data not matching: verify the actual columns are A, B, F and H as above.
