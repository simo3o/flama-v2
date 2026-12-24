const fs = require('node:fs');
const vm = require('node:vm');

const emptyWebConfig = 'window.FIREBASE_CONFIG = {};\n';
const stringLiteral = String.raw`(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')`;
const propertyName = String.raw`(?:[A-Za-z_$][\w$]*|${stringLiteral})`;
const objectLiteral = new RegExp(`^\\{\\s*(?:${propertyName}\\s*:\\s*${stringLiteral}\\s*,?\\s*)*\\}$`);

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseWebConfig(raw) {
  try {
    const config = JSON.parse(raw);
    if (isObject(config)) return config;
  } catch {}
  const source = raw.trim()
    .replace(/^(?:(?:const|let|var)\s+firebaseConfig|window\.FIREBASE_CONFIG)\s*=\s*/, '')
    .trim()
    .replace(/;$/, '')
    .trim();
  if (!objectLiteral.test(source)) throw new Error('invalid config');
  const config = vm.runInNewContext(`(${source})`, Object.create(null), { timeout: 1000 });
  if (!isObject(config)) throw new Error('invalid config');
  return config;
}

function writeWebConfig(raw) {
  if (!raw) {
    console.warn('::warning::Falta FIREBASE_WEB_CONFIG; l’app funciona sense connexió al núvol');
    fs.writeFileSync('www/js/cloud/firebase-config.js', emptyWebConfig);
    return;
  }
  try {
    const config = parseWebConfig(raw);
    fs.writeFileSync('www/js/cloud/firebase-config.js', `window.FIREBASE_CONFIG = ${JSON.stringify(config)};\n`);
  } catch {
    console.warn('::warning::FIREBASE_WEB_CONFIG no conté una configuració vàlida; l’app funciona sense connexió al núvol');
    fs.writeFileSync('www/js/cloud/firebase-config.js', emptyWebConfig);
  }
}

function writeAndroidConfig(raw) {
  if (!raw) {
    console.warn('::warning::Falta GOOGLE_SERVICES_JSON; l’entrada amb Google no estarà disponible');
    return;
  }
  try {
    const config = JSON.parse(raw);
    if (!isObject(config)) throw new Error('invalid config');
    fs.writeFileSync('google-services.json', `${JSON.stringify(config, null, 2)}\n`);
  } catch {
    console.warn('::warning::GOOGLE_SERVICES_JSON no és JSON vàlid; l’entrada amb Google no estarà disponible');
  }
}

function main() {
  const target = process.argv[2] || 'all';
  if (target === 'web' || target === 'all') writeWebConfig(process.env.FIREBASE_WEB_CONFIG);
  if (target === 'android' || target === 'all') writeAndroidConfig(process.env.GOOGLE_SERVICES_JSON);
}

if (require.main === module) main();

module.exports = { parseWebConfig };
