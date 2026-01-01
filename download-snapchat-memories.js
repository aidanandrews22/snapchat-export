import fs from "fs";
import path from "path";
import * as cheerio from "cheerio";
import fetch from "node-fetch";

// Parse command-line arguments
function parseArgs() {
  const args = process.argv.slice(2);
  let htmlFile = null;
  let outDir = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--html" || args[i] === "-h") {
      htmlFile = args[++i];
    } else if (args[i] === "--output" || args[i] === "-o") {
      outDir = args[++i];
    } else if (args[i] === "--help") {
      console.log(`
Usage: node download-snapchat-memories.js --html <path> --output <path>

Options:
  --html, -h    Path to memories_history.html file
  --output, -o  Output directory for downloaded memories
  --help        Show this help message

Example:
  node download-snapchat-memories.js --html "Downloads/mydata~123456789/html/memories_history.html" --output "Memories"
      `);
      process.exit(0);
    }
  }

  if (!htmlFile || !outDir) {
    console.error("Error: --html and --output are required");
    console.error("Use --help for usage information");
    process.exit(1);
  }

  // Resolve paths to absolute paths
  htmlFile = path.resolve(htmlFile);
  outDir = path.resolve(outDir);

  // Validate HTML file exists
  if (!fs.existsSync(htmlFile)) {
    console.error(`Error: HTML file not found: ${htmlFile}`);
    process.exit(1);
  }

  return { htmlFile, outDir };
}

const { htmlFile: HTML_FILE, outDir: OUT_DIR } = parseArgs();
const METADATA_FILE = path.join(OUT_DIR, "metadata.json");
const DELAY_MS = 500;

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

console.log(`📁 HTML file: ${HTML_FILE}`);
console.log(`📁 Output directory: ${OUT_DIR}\n`);

const html = fs.readFileSync(HTML_FILE, "utf8");
const $ = cheerio.load(html);

const rows = $("table tbody tr").slice(1);

const items = [];

rows.each((_, row) => {
  const tds = $(row).find("td");
  if (tds.length < 4) return;

  const dateStr = $(tds[0]).text().trim(); // UTC
  const type = $(tds[1]).text().trim();
  const location = $(tds[2]).text().trim();
  const onclick = $(tds[3]).find("a").attr("onclick");

  if (!onclick || (type !== "Video" && type !== "Image")) return;

  const match = onclick.match(/downloadMemories\('(.+?)'/);
  if (!match) return;

  const locMatch = location.match(/([-0-9.]+),\s*([-0-9.]+)/);

  items.push({
    date: dateStr,
    type,
    url: match[1],
    lat: locMatch ? locMatch[1] : null,
    lon: locMatch ? locMatch[2] : null
  });
});

console.log(`Found ${items.length} media items`);

// Load existing metadata if it exists
let metadata = {};
if (fs.existsSync(METADATA_FILE)) {
  metadata = JSON.parse(fs.readFileSync(METADATA_FILE, "utf8"));
}

// Track failures
const failures = [];
let successCount = 0;
let skipCount = 0;

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Function to save current progress
function saveProgress() {
  fs.writeFileSync(METADATA_FILE, JSON.stringify(metadata, null, 2));
  const failuresFile = path.join(OUT_DIR, "failures.json");
  fs.writeFileSync(failuresFile, JSON.stringify(failures, null, 2));
  console.log(`\n💾 Progress saved - Success: ${successCount}, Failed: ${failures.length}, Skipped: ${skipCount}`);
}

// Handle process interruption to save progress
process.on('SIGINT', () => {
  console.log('\n\n⚠️  Process interrupted! Saving current progress...');
  saveProgress();
  console.log('✅ Progress saved. Exiting.');
  process.exit(0);
});

let processedCount = 0;

for (const item of items) {
  processedCount++;
  const safeDate = item.date
    .replace(" UTC", "")
    .replace(/:/g, "-")
    .replace(" ", "_");

  const ext = item.type === "Video" ? "mp4" : "jpg";
  const filename = `${safeDate}.${ext}`;
  const filepath = path.join(OUT_DIR, filename);

  if (fs.existsSync(filepath)) {
    console.log(`Skipping existing ${filename}`);
    skipCount++;
    continue;
  }

  console.log(`Downloading ${filename}`);

  const res = await fetch(item.url, {
    headers: { "X-Snap-Route-Tag": "mem-dmd" }
  });

  if (!res.ok) {
    const failure = {
      filename,
      originalDate: item.date,
      type: item.type,
      url: item.url,
      latitude: item.lat,
      longitude: item.lon,
      error: `HTTP ${res.status}`,
      errorType: 'http_error',
      timestamp: new Date().toISOString()
    };
    failures.push(failure);
    console.error(`Failed ${filename}: ${res.status}`);
    continue;
  }

  try {
    const fileStream = fs.createWriteStream(filepath);
    await new Promise((resolve, reject) => {
      res.body.pipe(fileStream);
      res.body.on("error", reject);
      fileStream.on("finish", resolve);
      fileStream.on("error", reject);
    });

    // Store metadata in JSON
    metadata[filename] = {
      originalDate: item.date,
      type: item.type,
      originalUrl: item.url,
      latitude: item.lat,
      longitude: item.lon,
      downloadedAt: new Date().toISOString(),
      filePath: filepath
    };
    
    successCount++;
  } catch (error) {
    const failure = {
      filename,
      originalDate: item.date,
      type: item.type,
      url: item.url,
      latitude: item.lat,
      longitude: item.lon,
      error: error.message,
      errorType: 'download_error',
      timestamp: new Date().toISOString()
    };
    failures.push(failure);
    console.error(`Download failed ${filename}: ${error.message}`);
    
    // Clean up partial file if it exists
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
    }
  }

  // Save progress every 50 items
  if (processedCount % 50 === 0) {
    saveProgress();
  }

  await sleep(DELAY_MS);
}

// Final save
saveProgress();

// Summary report
console.log("\n📊 DOWNLOAD SUMMARY");
console.log(`Total items found: ${items.length}`);
console.log(`✅ Successfully downloaded: ${successCount}`);
console.log(`⏭️  Skipped (already exist): ${skipCount}`);
console.log(`❌ Failed downloads: ${failures.length}`);

if (failures.length > 0) {
  console.log("\n❌ FAILURES BREAKDOWN:");
  const httpErrors = failures.filter(f => f.errorType === 'http_error');
  const downloadErrors = failures.filter(f => f.errorType === 'download_error');
  
  if (httpErrors.length > 0) {
    console.log(`   HTTP errors: ${httpErrors.length}`);
    const errorCounts = {};
    httpErrors.forEach(f => {
      errorCounts[f.error] = (errorCounts[f.error] || 0) + 1;
    });
    Object.entries(errorCounts).forEach(([error, count]) => {
      console.log(`     ${error}: ${count} files`);
    });
  }
  
  if (downloadErrors.length > 0) {
    console.log(`   Download errors: ${downloadErrors.length}`);
  }
  
  console.log(`\n🔍 Detailed failures saved to: ${path.join(OUT_DIR, "failures.json")}`);
}

console.log(`\n✅ Metadata for successful downloads saved to: ${METADATA_FILE}`);
console.log(`\n🎯 SUCCESS RATE: ${((successCount / (items.length - skipCount)) * 100).toFixed(1)}% of attempted downloads`);
console.log(`\n✅ All files saved successfully!`);

