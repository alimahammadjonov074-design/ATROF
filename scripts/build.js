const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const webFiles = [
  "index.html",
  "styles.css",
  "app.js",
  "i18n.js",
  "manifest.webmanifest",
  "sw.js",
  "admin.html",
];

for (const file of webFiles) {
  const source = path.join(root, file);
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(dist, file));
}

for (const folder of ["media", "uploads"]) {
  const source = path.join(root, folder);
  const target = path.join(dist, folder);
  if (fs.existsSync(source)) {
    fs.cpSync(source, target, { recursive: true, force: true });
  }
}

for (const name of ["robots.txt", "favicon.ico"]) {
  const source = path.join(root, name);
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(dist, name));
}

console.log(`Built deployable ATROF web app at ${dist}`);
