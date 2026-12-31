import { useAppContext } from '../hooks/useAppContext';
import { projectPath } from '../Constants/routes';

/** The address of a project page. Until the projects are here it is the list. */
const useProjectLink = () => {
  const { appData } = useAppContext();
  return (id) => {
    const project = appData.projects.find((item) => item.id === id);
    return project ? projectPath(project) : '/projects';
  };
};

export default useProjectLink;
