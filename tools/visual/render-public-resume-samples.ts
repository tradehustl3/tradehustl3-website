import { mkdir, writeFile } from 'node:fs/promises';
import { rasterPublicSample } from './public-sample-raster';
import { createResumePdf, createResumeDocx } from '../../worker/resume-documents';
import { createCoverLetterPdf, createCoverLetterDocx } from '../../worker/cover-letter-documents';
import { TEMPLATE_KEYS, defaultStyle, trackForTemplate } from '../../worker/resume-templates';
import { sampleResume, sampleCoverLetter } from '../../docs/pr186/sample-resume';

await mkdir('public/resume-templates', { recursive: true });
await mkdir('docs/pr186/samples', { recursive: true });
for (const theme of TEMPLATE_KEYS) {
  const style = defaultStyle(theme), track = trackForTemplate(theme, null);
  const pdf = await createResumePdf(sampleResume, false, theme, track, style);
  await rasterPublicSample(pdf, 371, `public/resume-templates/${theme}.png`);
  if (theme === 'plain') {
    await writeFile('public/resume-templates/plain-sample.pdf', pdf);
    await writeFile('public/sample-hvac-resume.pdf', pdf);
    await rasterPublicSample(pdf, 742, 'public/resume-templates/plain-2x.webp');
    await rasterPublicSample(pdf, 816, 'public/sample-hvac-resume.webp');
    await rasterPublicSample(await createCoverLetterPdf(sampleCoverLetter, theme, false, style), 816, 'public/sample-hvac-cover-letter.webp');
  }
  // Refresh the previously committed review fixtures, not additional public documents.
  if (theme === 'plain' || theme === 'navy' || theme === 'lead') {
    await writeFile(`docs/pr186/samples/${theme}.pdf`, pdf);
    await writeFile(`docs/pr186/samples/${theme}.docx`, await createResumeDocx(sampleResume, theme, track, style));
    await writeFile(`docs/pr186/samples/${theme}-cover.pdf`, await createCoverLetterPdf(sampleCoverLetter, theme, false, style));
    await writeFile(`docs/pr186/samples/${theme}-cover.docx`, await createCoverLetterDocx(sampleCoverLetter, theme, style));
  }
}
