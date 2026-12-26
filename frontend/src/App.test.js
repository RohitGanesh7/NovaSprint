import { getProjectDocuments } from './utils/projectDocuments';

jest.mock('./services/api', () => ({ resolveBackendAssetUrl: (path) => `http://api${path}` }));

test('shows a clean file name but keeps the signature in the link', () => {
  const [doc] = getProjectDocuments({
    requirements_file: '/uploads/projects/spec.pdf?expires=1&signature=abc',
  });
  expect(doc.fileName).toBe('spec.pdf');
  expect(doc.url).toBe('http://api/uploads/projects/spec.pdf?expires=1&signature=abc');
});
