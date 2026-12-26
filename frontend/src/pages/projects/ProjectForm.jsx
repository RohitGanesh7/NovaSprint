import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

/** Legacy route — redirects to Projects list with create modal open. */
const ProjectForm = () => {
  const navigate = useNavigate();
  useEffect(() => {
    navigate('/projects', { replace: true, state: { openCreate: true } });
  }, [navigate]);
  return null;
};

export default ProjectForm;
