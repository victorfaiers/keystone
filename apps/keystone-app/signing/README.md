# Keystone Android signing key

`keystone.keystore` is the stable signing key for the Keystone Android app.

It is committed on purpose. Every local build and every GitHub Actions release
build signs the APK with this key, so Android accepts each new APK as an update
over the installed app (in-app auto-update). Do not replace or regenerate it:
a different key makes Android refuse the update with "App not installed".

- File: `keystone.keystore`
- Alias: `keystone`
- Keystore password: `keystone123`
- Key password: `keystone123`
- Certificate: `CN=Keystone, O=Keystone`, SHA-256
  `4D:33:0F:61:EB:29:12:25:A4:24:F8:43:B2:75:16:37:62:6F:42:5C:40:59:43:95:5F:59:03:D0:D4:77:34:18`

Any earlier Keystone APK signed with a different (one-time CI) key must be
uninstalled once before installing a build from this key. After that, updates
install over the app and keep the study data on the device.
