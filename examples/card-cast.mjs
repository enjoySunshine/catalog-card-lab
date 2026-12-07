import { createHash } from 'node:crypto';
import { Image } from '../lib/index.js';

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

const width = 20;
const height = 12;
const data = new Uint8Array(width * height * 3);
for (let i = 0; i < data.length; i++) data[i] = (i * 13 + 7) & 255;
const sheet = new Image(width, height, { colorModel: 'RGB', data });
const laid = sheet.calmCast();
const view = laid.getRawImage().data;
const raw = Buffer.from(view.buffer, view.byteOffset, view.byteLength);
console.log('card', createHash('sha256').update(raw).digest('hex'));
