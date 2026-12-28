// In GitHub Actions il versionCode cresce a ogni build (100 + numero run), così ogni APK
// si installa sopra il precedente senza disinstallare (e senza perdere i dati).
module.exports = ({ config }) => {
  const run = Number(process.env.GITHUB_RUN_NUMBER || 0);
  if (run > 0) config.android = { ...config.android, versionCode: 100 + run };
  return config;
};
