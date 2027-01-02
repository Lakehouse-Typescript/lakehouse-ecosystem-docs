import assert from 'node:assert/strict';
import { Scene, cube, encodePNG, fromIndexedMesh, meshStats, render, toIndexedMesh } from 'blender-typescript';
import { Image as Skia } from 'browser-typescript/skia';
import * as cv from 'opencv-typescript';
import { Image as Magick } from 'imagemagick-typescript';
import { decode, encode, fromImageData, toImageData, videoDuration } from 'ffmpeg-typescript';

let mesh = cube();
if (process.argv.slice(2).includes('cad-typescript')) {
  const { build, box, inspectMesh, weldMesh } = await import('cad-typescript');
  const part = await build(box(2, 2, 2));
  try {
    const source = part.mesh();
    mesh = fromIndexedMesh(weldMesh(source));
    assert.equal(meshStats(mesh).closed, true);
    assert.deepEqual(inspectMesh(toIndexedMesh(mesh)), inspectMesh(source));
  } finally {
    part.dispose();
  }
  console.log('PASS CAD and Blender preserve closed triangle meshes and winding');
}

const width = 17, height = 17;
const scene = new Scene({ width, height, ambient: 1 });
scene.addMaterial('Red', { color: [1, 0, 0] });
scene.addMesh('Box', mesh, { material: 'Red' });
scene.addCamera('Camera', { location: [0, 0, 5], projection: 'orthographic', orthoScale: 4 });
const image = render(scene, { transparent: true });
const source = Skia.fromEncoded(encodePNG(image)).toImageData();
assert.deepEqual(source.data, new Uint8ClampedArray(image.data));
assert.equal(source.data[3], 0);
const center = 4 * (8 * width + 8);
assert.deepEqual([...source.data.slice(center, center + 4)], [255, 0, 0, 255]);

// Preserve hidden RGB and partial alpha across two independently owned frames.
const pixels = new Uint8ClampedArray(source.data.length + 2).subarray(1, -1);
pixels.set(source.data);
pixels.set([12, 34, 56, 0, 90, 80, 70, 128]);
const expected = pixels.slice();
const matrix = cv.fromImageData({ width, height, data: pixels });
pixels.fill(0);
const second = Magick.fromImageData(cv.toImageData(matrix)).toImageData();
const video = fromImageData([source, second], 10);
second.data.fill(0);
const format = { format: 'rawvideo', pixelFormat: 'rgba' };
const bytes = encode({ video }, format);
const output = decode(bytes, { ...format, width, height, frameRate: 10 }).video;
assert.equal(videoDuration(output), 0.2);
assert.deepEqual(toImageData(output, 0), source);
assert.deepEqual(Skia.fromImageData(toImageData(output, 1)).readPixels(), expected);
console.log('PASS Blender, Skia, OpenCV, ImageMagick and FFmpeg preserve RGBA and frame order');
