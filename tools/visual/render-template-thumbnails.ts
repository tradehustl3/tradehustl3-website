// Rebuild all public resume style thumbnails from the approved fictional fixture.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createResumePdf } from '../../worker/resume-documents';
import { TEMPLATE_KEYS, defaultStyle, trackForTemplate } from '../../worker/resume-templates';
import { sampleResume } from '../../docs/pr186/sample-resume';
import { rasterPublicSample } from './public-sample-raster';
const outDir = process.argv[2] ?? 'public/resume-templates';
await mkdir(outDir,{recursive:true});
for (const theme of TEMPLATE_KEYS) {
  const pdf=await createResumePdf(sampleResume,false,theme,trackForTemplate(theme,null),defaultStyle(theme));
  await rasterPublicSample(pdf,371,join(outDir,`${theme}.png`));
}
