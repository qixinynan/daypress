const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const project = path.resolve(__dirname, "..");
fs.copyFileSync(path.join(root, "shared/edition.cjs"), path.join(project, "lib/edition.generated.cjs"));
