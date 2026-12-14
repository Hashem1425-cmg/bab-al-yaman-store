const fs = require('fs');
const bt = String.fromCharCode(96);
const sq = String.fromCharCode(39);
const p = 'app/vendor/page.tsx';
let content = fs.readFileSync(p, 'utf8');

const headerClose = '</header>';
const sectionOpen = '<section className="space-y-3 rounded-2xl';
const startPos = content.indexOf(headerClose);
const endPos = content.indexOf(sectionOpen);

if (startPos !== -1 && endPos !== -1 && endPos > startPos) {
  const cleanBanner =
    '\n          {message && (\n' +
    '            <div className={' + bt + 'rounded-xl border p-3.5 text-xs font-bold sm:text-sm ' + bt + ' + (message.type === ' + sq + 'ok' + sq + ' ? ' + sq + 'border-emerald-200 bg-emerald-50 text-emerald-900' + sq + ' : ' + sq + 'border-rose-200 bg-rose-50 text-rose-900' + sq + ')}>\n' +
    '              {message.text}\n' +
    '            </div>\n' +
    '          )}\n\n          ';

  content =
    content.slice(0, startPos + headerClose.length) +
    cleanBanner +
    content.slice(endPos);

  fs.writeFileSync(p, content, 'utf8');
  console.log('Replaced banner block cleanly between </header> and <section');
} else {
  console.log('Markers not found:', { startPos, endPos });
}
