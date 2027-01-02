import assert from 'node:assert/strict';
import { createCanvas, loadImage } from 'browser-typescript/canvas';
import { parseSVG } from 'browser-typescript/svg';

const art = parseSVG(`<svg width="3" height="1" xmlns="http://www.w3.org/2000/svg">
  <rect width="1" height="1" fill="#115599"/>
  <rect x="1" width="1" height="1" fill="#ff0000" fill-opacity="0.5"/>
</svg>`);
const image = art.toImage();
const pixels = [17, 85, 153, 255, 255, 0, 0, 128, 0, 0, 0, 0];
assert.deepEqual([0, 1, 2].flatMap(x => Array.from(image.getPixel(x, 0))), pixels);

const canvas = createCanvas(5, 1);
const context = canvas.getContext('2d');
context.drawImage(await loadImage(art.toPNG()), 1, 0);
const expected = [0, 0, 0, 0, ...pixels, 0, 0, 0, 0];
assert.deepEqual([...context.getImageData(0, 0, 5, 1).data], expected);
const copy = createCanvas(5, 1).getContext('2d');
copy.drawImage(await loadImage(canvas.toBuffer()), 0, 0);
assert.deepEqual([...copy.getImageData(0, 0, 5, 1).data], expected);
console.log('PASS SVG, Skia and Canvas preserve RGBA through two PNG round trips');
