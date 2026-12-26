import { writeFile } from 'node:fs/promises';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { SAMPLE_RESUME_LABEL } from '../../docs/pr186/sample-resume';

/** Render an actual fictional demo PDF; give the exact label a readable banner at thumbnail size. */
export async function publicSampleImage(pdf: Uint8Array, width: number, format: 'png' | 'webp') {
  const task = getDocument({ data: Uint8Array.from(pdf), isEvalSupported: false });
  try {
    const doc = await task.promise;
    if (doc.numPages !== 1) throw new Error('Public demonstration must be one page');
    const page = await doc.getPage(1), natural = page.getViewport({ scale: 1 });
    const height = Math.round(width * natural.height / natural.width);
    const banner = Math.round(width * 0.073);
    const viewport = page.getViewport({ scale: (height-banner) / natural.height });
    const pageCanvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const pageContext = pageCanvas.getContext('2d');
    pageContext.fillStyle = '#fff'; pageContext.fillRect(0,0,pageCanvas.width,pageCanvas.height);
    await page.render({ canvas: pageCanvas as never, canvasContext: pageContext as never, viewport }).promise;
    const canvas = createCanvas(width,height), ctx=canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,width,height);
    ctx.drawImage(pageCanvas,Math.floor((width-pageCanvas.width)/2),banner);
    ctx.fillStyle='#152c43'; ctx.fillRect(0,0,width,banner);
    ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font=`bold ${Math.round(width*0.033)}px sans-serif`;
    ctx.fillText(SAMPLE_RESUME_LABEL,width/2,banner/2,width-10);
    return format==='webp' ? canvas.toBuffer('image/webp') : canvas.toBuffer('image/png');
  } finally { await task.destroy(); }
}
export async function rasterPublicSample(pdf: Uint8Array, width: number, file: string) {
  await writeFile(file,await publicSampleImage(pdf,width,file.endsWith('.webp')?'webp':'png'));
}
