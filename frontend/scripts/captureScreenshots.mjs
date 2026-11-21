import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const visualReviewDir = path.resolve("visual-review");
const brainScreenshotsDir = "C:\\Users\\manid\\.gemini\\antigravity\\brain\\e2ffabd7-4d32-4714-a303-9e4eba3cbb04\\screenshots";

fs.mkdirSync(visualReviewDir, { recursive: true });
fs.mkdirSync(brainScreenshotsDir, { recursive: true });

const shots = [
  { name: "01-customer-homepage-desktop.png", url: "http://localhost:3000/", width: 1440, height: 900 },
  { name: "02-customer-homepage-mobile.png", url: "http://localhost:3000/", width: 390, height: 844 },
  { name: "03-customer-homepage-ultracompact.png", url: "http://localhost:3000/", width: 320, height: 640 },
  { name: "04-customer-service-discovery.png", url: "http://localhost:3000/demo?stage=1", width: 1440, height: 900 },
  { name: "05-customer-booking-wizard-step1.png", url: "http://localhost:3000/demo?stage=2&wizardStep=1", width: 1440, height: 900 },
  { name: "06-customer-booking-wizard-step2.png", url: "http://localhost:3000/demo?stage=2&wizardStep=2", width: 1440, height: 900 },
  { name: "07-customer-booking-wizard-step3.png", url: "http://localhost:3000/demo?stage=2&wizardStep=3", width: 1440, height: 900 },
  { name: "08-customer-booking-wizard-step4.png", url: "http://localhost:3000/demo?stage=2&wizardStep=4", width: 1440, height: 900 },
  { name: "09-customer-booking-confirmed.png", url: "http://localhost:3000/demo?stage=3", width: 1440, height: 900 },
  { name: "10-customer-active-tracking-desktop.png", url: "http://localhost:3000/demo?stage=5", width: 1440, height: 900 },
  { name: "11-customer-active-tracking-mobile.png", url: "http://localhost:3000/demo?stage=5", width: 390, height: 844 },
  { name: "12-customer-delay-alert.png", url: "http://localhost:3000/demo?stage=5&delay=true", width: 1440, height: 900 },
  { name: "13-customer-quote-review.png", url: "http://localhost:3000/demo?stage=7", width: 1440, height: 900 },
  { name: "14-customer-payment-cash-and-upi.png", url: "http://localhost:3000/demo?stage=9", width: 1440, height: 900 },
  { name: "15-customer-digital-receipt.png", url: "http://localhost:3000/demo?stage=9&paid=true&receipt=open", width: 1440, height: 1050 },
  { name: "16-customer-booking-history.png", url: "http://localhost:3000/workspace?role=CUSTOMER&view=history", width: 1440, height: 900 },
  { name: "17-technician-shift-bar-outdoor.png", url: "http://localhost:3000/workspace?role=TECHNICIAN", width: 1440, height: 900 },
  { name: "18-technician-incoming-offer-countdown.png", url: "http://localhost:3000/demo?stage=4", width: 1440, height: 900 },
  { name: "19-technician-incoming-offer-mobile.png", url: "http://localhost:3000/demo?stage=4", width: 390, height: 844 },
  { name: "20-technician-active-job-enroute.png", url: "http://localhost:3000/demo?stage=5&role=TECHNICIAN", width: 1440, height: 900 },
  { name: "21-technician-active-job-arrived.png", url: "http://localhost:3000/demo?stage=6", width: 1440, height: 900 },
  { name: "22-technician-itemized-quote-builder.png", url: "http://localhost:3000/demo?stage=6&view=quoteBuilder", width: 1440, height: 900 },
  { name: "23-technician-cash-handover-ledger.png", url: "http://localhost:3000/workspace?role=TECHNICIAN", width: 1440, height: 900 },
  { name: "24-technician-job-completed.png", url: "http://localhost:3000/demo?stage=8&completed=true", width: 1440, height: 900 },
  { name: "25-admin-operations-overview.png", url: "http://localhost:3000/demo?stage=10&tab=ACTIVE", width: 1440, height: 900 },
  { name: "26-admin-delay-recovery-queue.png", url: "http://localhost:3000/demo?stage=10&tab=RECOVERY", width: 1440, height: 900 },
  { name: "27-admin-technician-skills-qualification.png", url: "http://localhost:3000/demo?stage=10&tab=STAFF", width: 1440, height: 900 },
  { name: "28-admin-financial-reconciliation.png", url: "http://localhost:3000/demo?stage=10&tab=FINANCE", width: 1440, height: 900 },
  { name: "29-puncture-fast-flow-desktop.png", url: "http://localhost:3000/puncture", width: 1440, height: 900 },
  { name: "30-puncture-fast-flow-mobile.png", url: "http://localhost:3000/puncture", width: 390, height: 844 }
];

const force = process.argv.includes("--force");
console.log(`Starting automated capture of visual QA screenshots (force: ${force})...`);

let successCount = 0;
for (const shot of shots) {
  const targetPath = path.join(visualReviewDir, shot.name);
  const brainPath = path.join(brainScreenshotsDir, shot.name);

  if (!force && fs.existsSync(targetPath) && fs.statSync(targetPath).size > 0) {
    if (!fs.existsSync(brainPath)) {
      fs.copyFileSync(targetPath, brainPath);
    }
    console.log(`- Already captured: ${shot.name}`);
    successCount++;
    continue;
  }

  const args = [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    `--window-size=${shot.width},${shot.height}`,
    `--screenshot=${targetPath}`,
    "--virtual-time-budget=2000",
    shot.url
  ];

  try {
    execFileSync(chromePath, args, { stdio: "ignore", timeout: 25000 });
    if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 0) {
      fs.copyFileSync(targetPath, brainPath);
      const size = fs.statSync(targetPath).size;
      console.log(`✓ [${shot.width}x${shot.height}] ${shot.name} (${size} bytes)`);
      successCount++;
    } else {
      console.error(`✗ Failed to create ${shot.name}`);
    }
  } catch (err) {
    console.error(`✗ Error capturing ${shot.name}:`, err.message);
  }
}

console.log(`\nCapture completed: ${successCount} / ${shots.length} screenshots saved successfully.`);
if (successCount < shots.length) {
  process.exit(1);
}
