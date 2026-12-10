import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const version = (process.argv[2] || "").replace(/^v/, "");
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error("Usage: npm run sync:release -- <release tag or version>");
}

for (const file of ["package.json", "package-lock.json", "data/site-data.json"]) {
  const target = path.join(root, file);
  const data = JSON.parse(fs.readFileSync(target, "utf8"));
  data.version = version;
  if (file === "package-lock.json") data.packages[""].version = version;
  fs.writeFileSync(target, JSON.stringify(data, null, 2) + "\n");
}

const installationFiles = ["content/docs/installation.md", "wiki/Installation.md"];
const upgradeFiles = ["content/docs/upgrade.md", "wiki/Upgrade-and-Uninstall.md"];

// Keep current examples and channel guidance in sync across both documentation surfaces.
for (const file of [...installationFiles, ...upgradeFiles]) {
  const target = path.join(root, file);
  const source = fs.readFileSync(target, "utf8");
  let updated = source.replace(/(For\s+Atlas )\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?=,\s+use)/g, `$1${version}`);
  if (installationFiles.includes(file)) {
    updated = updated
      .replace(/(@aziron\/atlas@)\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/g, `$1${version}`)
      .replace(/(^VERSION=)\S+/gm, `$1${version}`);
    for (const example of [`@aziron/atlas@${version}`, `VERSION=${version}`]) {
      if (!updated.includes(example)) throw new Error(`${file}: installation example missing: ${example}`);
    }
  }
  fs.writeFileSync(target, updated);
}
console.log(`Release metadata and installation examples synchronized to v${version}`);
