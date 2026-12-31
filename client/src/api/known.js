import { about, projects, settings } from 'virtual:catalogue';

// What the build read from the API, so a page has its content at once and the
// API only brings what changed since. Empty while developing.
export const knownProjects = projects;
export const knownSettings = settings;
export const knownAbout = about;
