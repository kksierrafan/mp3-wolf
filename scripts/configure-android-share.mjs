import { readFile, writeFile } from 'node:fs/promises';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let xml = await readFile(manifestPath, 'utf8');
const activities = [...xml.matchAll(/<activity\\s[^>]*>/g)];
const mainActivity = activities.find(match => /android:name="[^"]*MainActivity"/.test(match[0]));
if (!mainActivity) throw new Error('Could not find MainActivity in AndroidManifest.xml');

let openTag = mainActivity[0];
if (/android:launchMode="[^"]+"/.test(openTag)) {
  openTag = openTag.replace(/android:launchMode="[^"]+"/, 'android:launchMode="singleTask"');
} else {
  openTag = openTag.replace(/>$/, ' android:launchMode="singleTask">');
}
xml = xml.slice(0, mainActivity.index) + openTag + xml.slice(mainActivity.index + mainActivity[0].length);

const closingActivity = xml.indexOf('</activity>', mainActivity.index + openTag.length);
if (closingActivity < 0) throw new Error('Could not find end of MainActivity in AndroidManifest.xml');
const activityBlock = xml.slice(mainActivity.index, closingActivity);
if (!activityBlock.includes('android.intent.action.SEND')) {
  const filter = [
    '      <intent-filter>',
    '        <action android:name="android.intent.action.SEND" />',
    '        <category android:name="android.intent.category.DEFAULT" />',
    '        <data android:mimeType="text/plain" />',
    '      </intent-filter>',
  ].join('\\n');
  xml = xml.slice(0, closingActivity) + filter + '\\n    ' + xml.slice(closingActivity);
}

await writeFile(manifestPath, xml);
console.log('Configured MP3 Wolf to receive shared text links on Android.');
