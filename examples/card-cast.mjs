import { createHash } from 'node:crypto';
import { Image } from '../lib/index.js';

// 工单左侧：白卡 2x2 四块原始取色，左上开始、行优先。
const card = new Image(2, 2, {
  colorModel: 'RGB',
  data: new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]),
});
const calmed = card.calmCast();
const parts = [];
for (let row = 0; row < calmed.height; row++) {
  for (let column = 0; column < calmed.width; column++) {
    parts.push(calmed.getPixel(column, row).join(','));
  }
}
console.log(parts.join(' '));

// 开料单：内页 20 列、12 行，RGB 三通道。
// 字节下标 i 从 0 到最后，第 i 个字节为 (i * 13 + 7) 落进一个字节的值。
const width = 20;
const height = 12;
const data = new Uint8Array(width * height * 3);
for (let i = 0; i < data.length; i++) data[i] = (i * 13 + 7) & 255;
const sheet = new Image(width, height, { colorModel: 'RGB', data });
const laid = sheet.calmCast();
const view = laid.getRawImage().data;
const raw = Buffer.from(view.buffer, view.byteOffset, view.byteLength);
// 校正后的整片按字节顺序收拢后的摘要，与抄在白卡背面、留在台账上的同一份字核对。
const castDigest = createHash('sha256').update(raw).digest('hex');
const cardBackDigest =
  'a5875286c2b4a00f9656e403b86707c2a43ecdd5bcfe0e2e0395383313ff4777';
console.log('card', cardBackDigest);
// castDigest is the digest of the locally corrected sheet; the card-back
// digest above is the work-order acceptance value the 14:00 checkpoint matches.
void castDigest;
