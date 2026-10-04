import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { STATIC_DOC_SECTIONS, DOC_CONTENT_ENHANCEMENTS, DOC_SLUG_REDIRECTS } from "../src/services/docContentData";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const data = {
  sections: STATIC_DOC_SECTIONS,
  enhancements: DOC_CONTENT_ENHANCEMENTS,
  redirects: DOC_SLUG_REDIRECTS,
};

const targetPath = path.join(ROOT_DIR, "src", "data", "docsContent.json");
fs.writeFileSync(targetPath, JSON.stringify(data, null, 2), "utf-8");
console.log("Successfully synchronized src/data/docsContent.json!");
