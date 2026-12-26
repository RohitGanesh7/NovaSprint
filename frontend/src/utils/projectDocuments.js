import { resolveBackendAssetUrl } from '../services/api';

export const PROJECT_DOCUMENT_FIELDS = [
  { key: 'requirements_file', label: 'Requirements document', section: 'Requirements' },
  { key: 'analysis_output_file', label: 'Analysis output', section: 'Analysis' },
  { key: 'analysis_questions_file', label: 'Questions file', section: 'Analysis' },
  { key: 'design_sad_file', label: 'SAD', section: 'Design' },
  { key: 'design_file2', label: 'Design file 2', section: 'Design' },
  { key: 'design_db_erd_file', label: 'DB ERD', section: 'Design' },
];

export function getProjectDocuments(project) {
  if (!project) return [];
  return PROJECT_DOCUMENT_FIELDS.filter(({ key }) => project[key])
    .map(({ key, label, section }) => {
      const path = project[key];
      const fileName = String(path).split('?')[0].split('/').pop() || label;
      return {
        key,
        label,
        section,
        path,
        fileName,
        url: resolveBackendAssetUrl(path),
      };
    });
}
