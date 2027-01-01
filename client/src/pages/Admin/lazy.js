import { lazy } from 'react';

// Asked here, so the build of that copy leaves the pages out.
const isUpwork = import.meta.env.VITE_IS_UPWORK === 'true';

// The admin panel loads on demand; visitors never download it.
export const Login = lazy(() => import('./Auth/Login.jsx'));
export const Admin = lazy(() => import('./Panel/Admin.jsx'));
export const Dashboard = lazy(() => import('./Panel/Dashboard.jsx'));
export const AdminProjects = lazy(() => import('./Panel/Projects.jsx'));
export const EditProject = lazy(() => import('./Panel/EditProject.jsx'));
export const CreateProject = lazy(() => import('./Panel/CreateProject.jsx'));
export const Blog = isUpwork ? null : lazy(() => import('./Panel/Blog.jsx'));
export const WritePost = isUpwork ? null : lazy(() => import('./Panel/WritePost.jsx'));
export const PreviewPost = isUpwork ? null : lazy(() => import('./Panel/PreviewPost.jsx'));
export const Lab = isUpwork ? null : lazy(() => import('./Panel/Lab.jsx'));
export const EditThing = isUpwork ? null : lazy(() => import('./Panel/EditThing.jsx'));
export const PreviewThing = isUpwork ? null : lazy(() => import('./Panel/PreviewThing.jsx'));
export const Messages = isUpwork ? null : lazy(() => import('./Panel/Messages.jsx'));
export const Settings = lazy(() => import('./Panel/Settings.jsx'));
export const Messaging = lazy(() => import('./Panel/Messaging.jsx'));
