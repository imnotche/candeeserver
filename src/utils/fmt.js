function toJstString(utcText) {
  if (!utcText) return '-';
  const d = new Date(utcText.replace(' ', 'T') + 'Z');
  return new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).format(d).replace(/\//g, '-');
}
const pad3 = (n) => String(n).padStart(3, '0');

module.exports = { toJstString, pad3 };
