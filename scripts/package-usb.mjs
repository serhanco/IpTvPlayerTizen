import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const USB_DIR = path.join(DIST_DIR, 'usb');
const USERWIDGET_DIR = path.join(USB_DIR, 'userwidget');

function fail(message) {
  console.error(`[package-usb] Error: ${message}`);
  process.exit(1);
}

function main() {
  execFileSync(process.execPath, [path.join(__dirname, 'package-wgt.mjs')], {
    cwd: ROOT_DIR,
    stdio: 'inherit'
  });

  const wgtFiles = fs
    .readdirSync(DIST_DIR)
    .filter((name) => name.endsWith('.wgt'))
    .sort();

  if (wgtFiles.length === 0) {
    fail('No .wgt package found in dist/ after running package-wgt.mjs');
  }

  const latestWgt = wgtFiles[wgtFiles.length - 1];
  const srcWgtPath = path.join(DIST_DIR, latestWgt);

  fs.mkdirSync(USERWIDGET_DIR, { recursive: true });
  const destWgtPath = path.join(USERWIDGET_DIR, latestWgt);
  fs.copyFileSync(srcWgtPath, destWgtPath);

  const instructions = [
    'IpTvPlayerTizen - USB Flash Drive Installation Guide',
    '====================================================',
    '',
    '1. Format a USB flash drive as FAT32.',
    '2. Copy the "userwidget" folder (containing ' + latestWgt + ') to the ROOT of the USB drive:',
    '     <USB_ROOT>/userwidget/' + latestWgt,
    '3. Plug the USB drive into a USB port on your Samsung Tizen Smart TV.',
    '4. Wait a few seconds for the TV to detect and install the widget automatically.',
    '5. Open Apps on your TV to launch Alfa IPTV.',
    '',
    'Note: Samsung Tizen firmware/signature behavior varies across TV generations.',
    'Older Tizen TVs often allow unsigned userwidget USB sideloading directly, while',
    'newer models may reject unsigned USB packages. If USB installation does not start',
    'or fails with a signature error, use Developer Mode + sdb / tizen install instead.',
    ''
  ].join('\n');

  const readmePath = path.join(USB_DIR, 'HOW_TO_INSTALL_USB.txt');
  fs.writeFileSync(readmePath, instructions, 'utf8');

  console.log(`[package-usb] Ready: ${path.relative(ROOT_DIR, destWgtPath)}`);
  console.log(`[package-usb] Guide: ${path.relative(ROOT_DIR, readmePath)}`);
}

main();
