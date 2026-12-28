/*
 * What the pages see before their own scripts, as in ../../apple/Shell/page.js: no Google sign-in, which Google refuses inside
 * an app. The settings that the server sends always say that there is none here; who has an account made with Google signs in
 * with the same email address.
 */
const { contextBridge } = require('electron');

if (location.origin === 'https://www.illerom.eu') {
  contextBridge.executeInMainWorld({
    func: () => {
      window.ILLEROM_APP = 'desktop'; // for the few things the pages do differently in here
      delete window.PushManager; // the notifications sent by the server need a service of Google that is not here
      const json = Response.prototype.json;
      Response.prototype.json = async function () {
        const d = await json.call(this);
        if (d && typeof d === 'object') {
          if (typeof d.googleClientId === 'string') d.googleClientId = '';
          if (d.available && typeof d.available === 'object' && 'google' in d.available) d.available.google = false;
        }
        return d;
      };
    },
  });
}
