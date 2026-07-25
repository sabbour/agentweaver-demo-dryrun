// Minimal, dependency-free "build" step: copies static assets into dist/.
// Kept intentionally simple so the demo app has zero npm dependencies and
// builds instantly in any sandbox.
const fs = require("fs");
const path = require("path");

const files = ["index.html", "styles.css"];
const distDir = path.join(__dirname, "dist");

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const file of files) {
  fs.copyFileSync(path.join(__dirname, file), path.join(distDir, file));
}

console.log(`Built ${files.length} file(s) into dist/`);
