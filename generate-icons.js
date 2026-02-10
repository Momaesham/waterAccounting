const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

function crc32(buf) {
  let table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function makeChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBytes, data]);
  const crcVal = crc32(body);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([len, body, crcBuf]);
}

function createPNG(width, height, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const ihdrChunk = makeChunk('IHDR', ihdr);

  const rowSize = width * 3 + 1;
  const rawData = Buffer.alloc(height * rowSize);
  for (let y = 0; y < height; y++) {
    rawData[y * rowSize] = 0;
    for (let x = 0; x < width; x++) {
      const srcIdx = (y * width + x) * 3;
      const dstIdx = y * rowSize + 1 + x * 3;
      rawData[dstIdx] = pixels[srcIdx];
      rawData[dstIdx + 1] = pixels[srcIdx + 1];
      rawData[dstIdx + 2] = pixels[srcIdx + 2];
    }
  }
  const compressed = zlib.deflateSync(rawData);
  const idatChunk = makeChunk('IDAT', compressed);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));
  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function drawWaterDrop(size) {
  const pixels = Buffer.alloc(size * size * 3);
  const cx = size / 2;
  const cy = size / 2;
  const scale = size / 512;

  for (let i = 0; i < pixels.length; i += 3) {
    pixels[i] = 255;
    pixels[i + 1] = 255;
    pixels[i + 2] = 255;
  }

  const dropCenterY = cy + 30 * scale;
  const dropRadius = 150 * scale;
  const tipY = cy - 190 * scale;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - dropCenterY;
      const distToCenter = Math.sqrt(dx * dx + dy * dy);

      let inside = false;

      if (distToCenter <= dropRadius) {
        inside = true;
      }

      if (!inside && y < dropCenterY && y >= tipY) {
        const t = (dropCenterY - y) / (dropCenterY - tipY);
        const allowedWidth = dropRadius * (1 - t * t);
        if (Math.abs(dx) <= allowedWidth) {
          inside = true;
        }
      }

      if (inside) {
        const idx = (y * size + x) * 3;
        let r = 33, g = 150, b = 243;

        const verticalFactor = (y - tipY) / (dropCenterY + dropRadius - tipY);
        r = Math.max(0, Math.min(255, r - 30 * verticalFactor + 20));
        g = Math.max(0, Math.min(255, g - 20 * verticalFactor + 10));
        b = Math.max(0, Math.min(255, b - 15 * verticalFactor));

        const hlX = cx - 50 * scale;
        const hlY = dropCenterY - 60 * scale;
        const hlDist = Math.sqrt((x - hlX) ** 2 + (y - hlY) ** 2);
        const hlRadius = 45 * scale;
        if (hlDist < hlRadius) {
          const hlFactor = 1 - (hlDist / hlRadius);
          const hlStrength = hlFactor * hlFactor * 0.7;
          r = Math.min(255, r + (255 - r) * hlStrength);
          g = Math.min(255, g + (255 - g) * hlStrength);
          b = Math.min(255, b + (255 - b) * hlStrength);
        }

        if (distToCenter > dropRadius * 0.85 && distToCenter <= dropRadius) {
          const edgeFactor = (distToCenter - dropRadius * 0.85) / (dropRadius * 0.15);
          r = Math.max(0, r * (1 - edgeFactor * 0.3));
          g = Math.max(0, g * (1 - edgeFactor * 0.2));
          b = Math.max(0, b * (1 - edgeFactor * 0.1));
        }

        pixels[idx] = Math.round(r);
        pixels[idx + 1] = Math.round(g);
        pixels[idx + 2] = Math.round(b);
      }
    }
  }

  const result = Buffer.from(pixels);
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = (y * size + x) * 3;
      const isWhite = pixels[idx] === 255 && pixels[idx+1] === 255 && pixels[idx+2] === 255;
      if (isWhite) {
        let hasColorNeighbor = false;
        for (const [ny, nx] of [[y-1,x],[y+1,x],[y,x-1],[y,x+1]]) {
          const nIdx = (ny * size + nx) * 3;
          if (!(pixels[nIdx] === 255 && pixels[nIdx+1] === 255 && pixels[nIdx+2] === 255)) {
            hasColorNeighbor = true;
            break;
          }
        }
        if (hasColorNeighbor) {
          let sumR = 0, sumG = 0, sumB = 0, count = 0;
          for (const [ny, nx] of [[y-1,x],[y+1,x],[y,x-1],[y,x+1],[y,x]]) {
            const nIdx = (ny * size + nx) * 3;
            sumR += pixels[nIdx];
            sumG += pixels[nIdx+1];
            sumB += pixels[nIdx+2];
            count++;
          }
          result[idx] = Math.round(sumR / count);
          result[idx+1] = Math.round(sumG / count);
          result[idx+2] = Math.round(sumB / count);
        }
      }
    }
  }
  return result;
}

const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

console.log('Generating 192x192 icon...');
const pixels192 = drawWaterDrop(192);
const png192 = createPNG(192, 192, pixels192);
fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), png192);
console.log('  -> icons/icon-192.png (' + png192.length + ' bytes)');

console.log('Generating 512x512 icon...');
const pixels512 = drawWaterDrop(512);
const png512 = createPNG(512, 512, pixels512);
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), png512);
console.log('  -> icons/icon-512.png (' + png512.length + ' bytes)');

console.log('Done! Icons generated successfully.');
