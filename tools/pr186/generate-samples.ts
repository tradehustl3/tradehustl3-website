import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { sampleResume, sampleCoverLetter } from '../../docs/pr186/sample-resume';
import { createResumePdf, createResumeDocx } from '../../worker/resume-documents';
import { createCoverLetterPdf, createCoverLetterDocx } from '../../worker/cover-letter-documents';
import { TEMPLATE_KEYS, defaultStyle, trackForTemplate } from '../../worker/resume-templates';
await mkdir('docs/pr186/samples', { recursive: true });
const timings: Record<string, number> = {};
for (const theme of TEMPLATE_KEYS) {
  const style = defaultStyle(theme), track = trackForTemplate(theme, null), start = performance.now();
  const [pdf, docx] = await Promise.all([createResumePdf(sampleResume, false, theme, track, style), createResumeDocx(sampleResume, theme, track, style)]);
  timings[theme] = Math.round(performance.now() - start);
  await writeFile(`docs/pr186/samples/${theme}.pdf`, pdf);
  await writeFile(`docs/pr186/samples/${theme}.docx`, docx);
  const letter = sampleCoverLetter;
  await writeFile(`docs/pr186/samples/${theme}-cover.pdf`, await createCoverLetterPdf(letter, theme, false, style));
  await writeFile(`docs/pr186/samples/${theme}-cover.docx`, await createCoverLetterDocx(letter, theme, style));
}
await writeFile('docs/pr186/render-timings.json', JSON.stringify({ environment: 'local Node 24; resume PDF and DOCX generated together; excludes storage/network', milliseconds: timings }, null, 2) + '\n');
