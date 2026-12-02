import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const REQUIRED_FILES = ['config.xml', 'index.html', 'icon.png'];
const REQUIRED_DIRS = ['css', 'js'];
const OPTIONAL_DIRS = ['assets'];

function fail(message) {
  console.error(`[package-wgt] Error: ${message}`);
  process.exit(1);
}

function validateWorkspace() {
  for (const file of REQUIRED_FILES) {
    const fullPath = path.join(ROOT_DIR, file);
    if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
      fail(`Required file missing: ${file}`);
    }
    if (fs.statSync(fullPath).size === 0) {
      fail(`Required file is empty: ${file}`);
    }
  }

  for (const dir of REQUIRED_DIRS) {
    const fullPath = path.join(ROOT_DIR, dir);
    if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isDirectory()) {
      fail(`Required directory missing: ${dir}/`);
    }
    const entries = fs.readdirSync(fullPath);
    if (entries.length === 0) {
      fail(`Required directory is empty: ${dir}/`);
    }
  }
}

function extractVersion(configXmlPath) {
  const xml = fs.readFileSync(configXmlPath, 'utf8');
  if (!/<widget\b/i.test(xml)) {
    fail('Invalid config.xml: missing <widget> element');
  }
  const versionMatch = xml.match(/<widget\b[^>]*\bversion\s*=\s*["']([^"']+)["']/i);
  if (!versionMatch || !versionMatch[1].trim()) {
    fail('Invalid config.xml: missing version attribute on <widget>');
  }
  return versionMatch[1].trim();
}

function collectFiles(dirRel, out = []) {
  const fullDir = path.join(ROOT_DIR, dirRel);
  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const relPath = path.posix.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      collectFiles(relPath, out);
    } else if (entry.isFile()) {
      out.push(relPath);
    }
  }
  return out;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipFallback(files, outputPath) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const relPath of files) {
    const data = fs.readFileSync(path.join(ROOT_DIR, relPath));
    const compressed = zlib.deflateRawSync(data);
    const nameBuf = Buffer.from(relPath, 'utf8');
    const crc = crc32(data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirSize = centralParts.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(outputPath, Buffer.concat([...localParts, ...centralParts, eocd]));
}

function main() {
  validateWorkspace();
  const version = extractVersion(path.join(ROOT_DIR, 'config.xml'));

  fs.mkdirSync(DIST_DIR, { recursive: true });
  const outName = `IpTvPlayerTizen-v${version}.wgt`;
  const outPath = path.join(DIST_DIR, outName);

  if (fs.existsSync(outPath)) {
    fs.unlinkSync(outPath);
  }

  const targets = [...REQUIRED_FILES, ...REQUIRED_DIRS];
  for (const optDir of OPTIONAL_DIRS) {
    const fullOpt = path.join(ROOT_DIR, optDir);
    if (fs.existsSync(fullOpt) && fs.statSync(fullOpt).isDirectory()) {
      targets.push(optDir);
    }
  }

  let usedZipCli = false;
  try {
    execFileSync('zip', ['-r', '-q', outPath, ...targets], { cwd: ROOT_DIR, stdio: 'pipe' });
    usedZipCli = true;
  } catch {
    const fileList = [...REQUIRED_FILES];
    for (const dir of [...REQUIRED_DIRS, ...OPTIONAL_DIRS]) {
      const fullDir = path.join(ROOT_DIR, dir);
      if (fs.existsSync(fullDir) && fs.statSync(fullDir).isDirectory()) {
        collectFiles(dir, fileList);
      }
    }
    buildZipFallback(fileList, outPath);
  }

  const stats = fs.statSync(outPath);
  console.log(
    `[package-wgt] Created ${path.relative(ROOT_DIR, outPath)} (${stats.size} bytes) via ${usedZipCli ? 'zip CLI' : 'Node zlib'}`
  );
}

main();
