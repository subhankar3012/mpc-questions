/**
 * Designer QR Code Generator for MPC Questions
 * 
 * Generates a high-resolution QR code for https://mpcquestions.com
 * with the MPC Questions logo centered, rounded finder patterns,
 * and dot-style data modules.
 * 
 * Static QR code: URL is baked in, never expires.
 */

import QRCode from 'qrcode';
import sharp from 'sharp';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const URL = 'https://mpcquestions.com';
const OUTPUT_SIZE = 1200;      // Final image size in pixels
const LOGO_PATH = path.join(ROOT, 'public', 'apple-touch-icon.png');
const OUTPUT_PATH = path.join(ROOT, 'public', 'mpc-qr-code.png');

// Brand colors
const DOT_COLOR = '#1a1a2e';        // Dark navy for data dots
const FINDER_COLOR = '#0f172a';     // Darker for finder patterns
const FINDER_INNER = '#2563eb';     // Blue accent for finder inner
const BG_COLOR = '#ffffff';

async function generateDesignerQR() {
  console.log('Generating QR code for:', URL);

  // Step 1: Generate QR matrix data
  const qrData = QRCode.create(URL, {
    errorCorrectionLevel: 'H', // High (30%) to tolerate logo overlay
  });

  const modules = qrData.modules;
  const moduleCount = modules.size;
  const data = modules.data;

  console.log(`QR version: ${qrData.version}, modules: ${moduleCount}x${moduleCount}`);

  // Step 2: Calculate dimensions
  const margin = 4; // quiet zone in modules
  const totalModules = moduleCount + margin * 2;
  const moduleSize = Math.floor(OUTPUT_SIZE / totalModules);
  const canvasSize = moduleSize * totalModules;
  const dotRadius = Math.floor(moduleSize * 0.38); // Dot radius for rounded look

  // Step 3: Create SVG with designer styling
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasSize} ${canvasSize}" width="${canvasSize}" height="${canvasSize}">`;
  svg += `<rect width="${canvasSize}" height="${canvasSize}" fill="${BG_COLOR}"/>`;

  // Define finder pattern positions (top-left corner of each 7x7 finder)
  const finderPositions = [
    { row: 0, col: 0 },                          // Top-left
    { row: 0, col: moduleCount - 7 },             // Top-right
    { row: moduleCount - 7, col: 0 },             // Bottom-left
  ];

  // Check if a module is part of a finder pattern
  function isFinderModule(row, col) {
    for (const fp of finderPositions) {
      if (row >= fp.row && row < fp.row + 7 && col >= fp.col && col < fp.col + 7) {
        return true;
      }
    }
    return false;
  }

  // Check if module is in the logo zone (center ~25%)
  const logoCenterModules = Math.ceil(moduleCount * 0.28);
  const logoStart = Math.floor((moduleCount - logoCenterModules) / 2);
  const logoEnd = logoStart + logoCenterModules;

  function isLogoZone(row, col) {
    return row >= logoStart && row < logoEnd && col >= logoStart && col < logoEnd;
  }

  // Step 4: Draw finder patterns with rounded rectangles
  for (const fp of finderPositions) {
    const x = (fp.col + margin) * moduleSize;
    const y = (fp.row + margin) * moduleSize;
    const size7 = moduleSize * 7;
    const size5 = moduleSize * 5;
    const size3 = moduleSize * 3;
    const r1 = moduleSize * 1.2;  // Outer corner radius
    const r2 = moduleSize * 0.8;  // Middle corner radius
    const r3 = moduleSize * 0.5;  // Inner corner radius

    // Outer ring (7x7)
    svg += `<rect x="${x}" y="${y}" width="${size7}" height="${size7}" rx="${r1}" ry="${r1}" fill="${FINDER_COLOR}"/>`;
    // White gap (5x5)
    svg += `<rect x="${x + moduleSize}" y="${y + moduleSize}" width="${size5}" height="${size5}" rx="${r2}" ry="${r2}" fill="${BG_COLOR}"/>`;
    // Inner square (3x3) with brand color
    svg += `<rect x="${x + moduleSize * 2}" y="${y + moduleSize * 2}" width="${size3}" height="${size3}" rx="${r3}" ry="${r3}" fill="${FINDER_INNER}"/>`;
  }

  // Step 5: Draw data modules as rounded dots
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      const idx = row * moduleCount + col;
      const isDark = data[idx];

      if (!isDark) continue;
      if (isFinderModule(row, col)) continue; // Already drawn
      if (isLogoZone(row, col)) continue;     // Reserved for logo

      const cx = (col + margin) * moduleSize + moduleSize / 2;
      const cy = (row + margin) * moduleSize + moduleSize / 2;

      // Use circles for dot-style pattern
      svg += `<circle cx="${cx}" cy="${cy}" r="${dotRadius}" fill="${DOT_COLOR}"/>`;
    }
  }

  // Step 6: Draw alignment patterns as styled dots (for version >= 2)
  if (qrData.version >= 2) {
    const alignmentPatternPositions = getAlignmentPatternPositions(qrData.version, moduleCount);
    for (const pos of alignmentPatternPositions) {
      // Skip if overlapping with finders
      let overlapsWithFinder = false;
      for (const fp of finderPositions) {
        if (pos.row >= fp.row - 2 && pos.row <= fp.row + 8 && pos.col >= fp.col - 2 && pos.col <= fp.col + 8) {
          overlapsWithFinder = true;
          break;
        }
      }
      if (overlapsWithFinder) continue;
      if (isLogoZone(pos.row, pos.col)) continue;

      const cx = (pos.col + margin) * moduleSize + moduleSize / 2;
      const cy = (pos.row + margin) * moduleSize + moduleSize / 2;
      const outerR = moduleSize * 2.2;
      const midR = moduleSize * 1.5;
      const innerR = moduleSize * 0.6;

      svg += `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="${FINDER_COLOR}"/>`;
      svg += `<circle cx="${cx}" cy="${cy}" r="${midR}" fill="${BG_COLOR}"/>`;
      svg += `<circle cx="${cx}" cy="${cy}" r="${innerR}" fill="${FINDER_INNER}"/>`;
    }
  }

  svg += '</svg>';

  // Step 7: Convert SVG to PNG
  console.log('Rendering QR code to PNG...');
  const qrBuffer = await sharp(Buffer.from(svg))
    .resize(OUTPUT_SIZE, OUTPUT_SIZE)
    .png()
    .toBuffer();

  // Step 8: Prepare logo with white circular background
  const logoSize = Math.floor(OUTPUT_SIZE * 0.22);
  const logoPadding = Math.floor(logoSize * 0.12);
  const logoTotalSize = logoSize + logoPadding * 2;

  // Create white circle background for logo
  const circleBg = await sharp({
    create: {
      width: logoTotalSize,
      height: logoTotalSize,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 0 }
    }
  })
    .composite([{
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${logoTotalSize} ${logoTotalSize}">
          <circle cx="${logoTotalSize / 2}" cy="${logoTotalSize / 2}" r="${logoTotalSize / 2}" fill="white"/>
          <circle cx="${logoTotalSize / 2}" cy="${logoTotalSize / 2}" r="${logoTotalSize / 2 - 2}" fill="white" stroke="#e2e8f0" stroke-width="2"/>
        </svg>`
      ),
      blend: 'over'
    }])
    .png()
    .toBuffer();

  // Resize logo
  const logoResized = await sharp(LOGO_PATH)
    .resize(logoSize, logoSize, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();

  // Compose logo onto white circle
  const logoWithBg = await sharp(circleBg)
    .composite([{
      input: logoResized,
      left: logoPadding,
      top: logoPadding,
    }])
    .png()
    .toBuffer();

  // Step 9: Composite everything together
  const logoX = Math.floor((OUTPUT_SIZE - logoTotalSize) / 2);
  const logoY = Math.floor((OUTPUT_SIZE - logoTotalSize) / 2);

  const finalImage = await sharp(qrBuffer)
    .composite([{
      input: logoWithBg,
      left: logoX,
      top: logoY,
    }])
    .png({ quality: 100 })
    .toBuffer();

  fs.writeFileSync(OUTPUT_PATH, finalImage);
  console.log(`Designer QR code saved to: ${OUTPUT_PATH}`);
  console.log(`File size: ${(finalImage.length / 1024).toFixed(1)} KB`);
  console.log(`Dimensions: ${OUTPUT_SIZE}x${OUTPUT_SIZE}`);
  console.log(`URL encoded: ${URL}`);
  console.log('This QR code is static and will never expire.');
}

function getAlignmentPatternPositions(version, moduleCount) {
  if (version < 2) return [];

  // Alignment pattern center coordinates
  const intervals = [
    [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54],
    [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70],
    [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86],
    [6, 34, 62, 90], [6, 28, 50, 72, 94], [6, 26, 50, 74, 98],
    [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110],
    [6, 30, 58, 86, 114], [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122],
    [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130],
    [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138],
    [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146],
    [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154],
    [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162],
    [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170],
  ];

  const coords = intervals[version - 1] || [];
  const positions = [];

  for (const row of coords) {
    for (const col of coords) {
      positions.push({ row, col });
    }
  }

  return positions;
}

generateDesignerQR().catch(err => {
  console.error('Error generating QR code:', err);
  process.exit(1);
});
