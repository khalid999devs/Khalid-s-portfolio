import {
  MdOutlineAddToQueue,
  MdOutlineArticle,
  MdOutlineEditNote,
  MdOutlineLaptopMac,
  MdOutlineMarkunread,
  MdOutlineScience,
  MdSettings,
  MdSpaceDashboard,
} from 'react-icons/md';
import { isUpwork } from '../config';

// Apart from the public constants, so these icons load with the panel.
export const adminNavLinks = [
  {
    title: 'Dashboard',
    path: '',
    icon: MdSpaceDashboard,
  },
  {
    title: 'Projects',
    path: 'projects',
    icon: MdOutlineLaptopMac,
  },
  {
    title: 'Add Project',
    path: 'add-project',
    icon: MdOutlineAddToQueue,
  },
  ...(isUpwork ? [] : [{ title: 'Blog', path: 'blog', icon: MdOutlineEditNote }]),
  ...(isUpwork ? [] : [{ title: 'Coding Lab', path: 'coding-lab', icon: MdOutlineScience }]),
  ...(isUpwork ? [] : [{ title: 'Messages', path: 'messages', icon: MdOutlineMarkunread }]),
  {
    title: 'Mail & SMS',
    path: 'messaging',
    icon: MdOutlineArticle,
  },
  {
    title: 'Settings',
    path: 'settings',
    icon: MdSettings,
  },
];
