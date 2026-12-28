/*
 * The packages of the app chosen with tools/prepare.mjs (src/app.json): on Windows an installer for the person, without an
 * administrator (<Name>-Setup-x64.exe); on Linux <Name>-x64.deb for Debian and Ubuntu, <Name>-x64.rpm for Fedora.
 *   npx electron-builder --config electron-builder.config.js --win nsis --x64 --publish never
 *   npx electron-builder --config electron-builder.config.js --linux deb rpm --x64 --publish never
 */
const APP = require('./src/app.json');
const icons = `icons/${APP.slug}`;

module.exports = {
  appId: APP.id,
  productName: APP.name,
  copyright: '© Saverio Morelli · illerom.eu',
  extraMetadata: { name: APP.package, productName: APP.name, version: APP.version, description: APP.about, homepage: `https://www.illerom.eu/${APP.slug}/`, license: 'MIT', desktopName: `${APP.package}.desktop` },
  directories: { output: `dist/${APP.slug}`, buildResources: icons },
  files: ['src/**/*', `${icons}/256x256.png`, 'package.json'],
  // latest.yml, which the updater reads (src/updater.js): the address of the files comes from the tag of the release
  publish: [{ provider: 'generic', url: `https://github.com/Sav22999/illerom/releases/download/desktop-${APP.slug}-v${APP.version}/` }],
  win: { target: [{ target: 'nsis', arch: ['x64'] }], icon: `${icons}/icon.ico` },
  nsis: { oneClick: true, perMachine: false, createDesktopShortcut: true, createStartMenuShortcut: true, shortcutName: APP.name, deleteAppDataOnUninstall: false, artifactName: `${APP.name}-Setup-\${arch}.\${ext}` },
  linux: {
    target: [{ target: 'deb', arch: ['x64'] }, { target: 'rpm', arch: ['x64'] }],
    icon: icons, category: APP.linux, executableName: APP.package, maintainer: 'Saverio Morelli <https://www.illerom.eu>', vendor: 'Saverio Morelli',
    synopsis: APP.about, description: APP.more, syncDesktopName: true,
  },
  // libasound2t64 first: on Ubuntu 24.04 "libasound2" alone may bring the OSS imitation, without the symbols of ALSA
  deb: { artifactName: `${APP.name}-x64.\${ext}`, depends: ['libgtk-3-0', 'libnotify4', 'libnss3', 'libxss1', 'libxtst6', 'xdg-utils', 'libatspi2.0-0', 'libuuid1', 'libsecret-1-0', 'libgbm1', 'libasound2t64 | libasound2'] },
  rpm: { artifactName: `${APP.name}-x64.\${ext}`, depends: ['gtk3', 'libnotify', 'nss', 'libXScrnSaver', 'libXtst', 'xdg-utils', 'at-spi2-core', 'libuuid', 'libsecret', 'mesa-libgbm', 'alsa-lib'] },
};
