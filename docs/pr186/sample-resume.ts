import type { GeneratedResume } from '../../worker/resume-documents';
import type { GeneratedCoverLetter } from '../../worker/cover-letter-documents';

/** Public demonstration only. Never substitute a real customer's profile. */
export const SAMPLE_RESUME_LABEL = 'Sample Resume — For Demonstration Purposes Only';
export const sampleResume: GeneratedResume = {
  basics: { fullName: 'John Doe', targetTitle: 'HVAC Lead Technician', location: 'Example City, USA', phone: '202-555-0101', email: 'john.doe@example.com' },
  summary: SAMPLE_RESUME_LABEL + '. Illustrative technician profile demonstrating service diagnostics, preventive maintenance and crew coordination.',
  skills: ['HVAC Service', 'Electrical Troubleshooting', 'Preventive Maintenance', 'Refrigeration Systems', 'Multimeter Testing', 'Equipment Inspections', 'Work Orders', 'Safety Procedures'],
  certifications: [{ name: 'EPA 608 Universal (illustrative)' }, { name: 'OSHA 30 (illustrative)' }],
  experience: [
    { jobTitle: 'HVAC Lead Technician', employer: 'Example Mechanical (fictional)', location: 'Example City, USA', startDate: '2022', endDate: 'Present', bullets: ['Coordinate service assignments for an illustrative small crew.', 'Diagnose equipment faults and document completed repairs.', 'Demonstrate safe servicing and maintenance procedures.'] },
    { jobTitle: 'HVAC Technician', employer: 'Example Building Services (fictional)', location: 'Example City, USA', startDate: '2019', endDate: '2022', bullets: ['Perform preventive maintenance and equipment inspections.', 'Read wiring diagrams and troubleshoot system components.'] },
  ],
  education: [{ credential: 'HVAC Technical Certificate (illustrative)', institution: 'Example Technical School (fictional)', location: 'Example City, USA', year: '2019' }],
  additionalInformation: [],
};

export const sampleCoverLetter: GeneratedCoverLetter = {
  basics: sampleResume.basics,
  date: 'October 3, 2026',
  companyName: 'Example Hiring Company (fictional)',
  targetJobTitle: 'HVAC Lead Technician',
  salutation: 'Dear Hiring Manager,',
  paragraphs: [
    SAMPLE_RESUME_LABEL + '. This matching cover letter uses a fictional candidate and illustrative experience.',
    'I am applying for an illustrative HVAC Lead Technician position. My example experience includes equipment diagnostics, service documentation, and preventive maintenance.',
    'I welcome an opportunity to discuss how the skills shown in this example could support a service team.',
  ],
  closing: 'Sincerely,',
};
