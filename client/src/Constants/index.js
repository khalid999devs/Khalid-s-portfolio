import { FiGithub } from 'react-icons/fi';
import { RiLinkedinLine } from 'react-icons/ri';
import { BsYoutube } from 'react-icons/bs';
import { RiTwitterXFill } from 'react-icons/ri';

// Decided on the build flag itself, so the other links never enter the Upwork files.
const UPWORK = import.meta.env.VITE_IS_UPWORK === 'true';

/** `note` stands beside the name in the menu. */
export const pageNavLinks = [
  { title: 'Home', path: '/' },
  { title: 'Projects', path: '/projects', note: ({ length }) => (length > 1 ? `${length} things I built` : '') },
  { title: 'About', path: '/about-me', note: () => 'Who I am' },
  ...(UPWORK ? [] : [{ title: 'Blog', path: '/blog', note: () => 'What surprised me' }]),
  { title: 'Coding Lab', path: '/coding-lab', note: () => 'Take one apart' },
  ...(UPWORK ? [] : [{ title: 'Contact', path: '/contact', note: () => 'Hire me or start a project' }]),
];

export const upworkedSocialLinks = [
  {
    title: 'Github',
    icon: FiGithub,
    path: 'https://github.com/khalid999devs',
  },
];

export const socialLinks = UPWORK
  ? upworkedSocialLinks
  : [
      ...upworkedSocialLinks,
      {
        title: 'LinkedIn',
        icon: RiLinkedinLine,
        path: 'https://www.linkedin.com/in/khalid-ahammed',
      },
      {
        title: 'X',
        icon: RiTwitterXFill,
        path: 'https://x.com/khalid999devs',
      },
      {
        title: 'YouTube',
        icon: BsYoutube,
        path: 'https://www.youtube.com/@khalid999devs',
      },
    ];

// Stand in for the lists of the API. Upwork gets no link that leads past it.
export const experience = [
  {
    company: 'Liftoff',
    designation: 'Remote Full Stack Software Engineer',
    date: 'Jul 2025 — Jun 2026',
    link: UPWORK ? undefined : 'https://www.linkedin.com/company/liftoffapp/posts/?feedView=all',
  },
  {
    company: 'Scraft Studio',
    designation: 'Remote Full Stack Developer',
    date: 'Apr 2025  —  Jun 2025',
    link: UPWORK ? undefined : 'https://in.linkedin.com/company/scraftstudio',
  },
  {
    company: 'DevGenit',
    designation: 'Chief Operating Officer (Self-employed)',
    date: 'Oct 2023  —  Jan 2026',
    link: UPWORK ? undefined : 'https://www.devgenit.com',
  },
  {
    company: 'Notre Dame Information Technology Club',
    designation: 'President, Department of Web & App Development',
    date: 'Sep 2022  —  April 2023',
    link: 'https://nditc.net',
  },
];

export const achievements = [
  {
    title: 'Regional Winner and Global Nominee',
    from: 'NASA SPACE APP CHALLENGE HACKATHON 2024',
    date: '2024',
    link: 'https://www.spaceappschallenge.org/nasa-space-apps-2024/find-a-team/novaflare/?tab=details',
  },
  {
    title: 'Champion in national Web Design Contest',
    from: 'Notre Dame Science Club',
    date: '2022',
    link: UPWORK ? undefined : 'https://www.facebook.com/photo/?fbid=5025775960821528&set=pcb.1113307382606258',
  },
];

export const education = [
  {
    degree: 'Computer Science and Engineering',
    institute: 'Khulna University of Engineering & Technology, Bangladesh.',
    date: '2023 — 2027',
  },
  {
    degree: 'Higher Secondary School Certificate ',
    institute: 'Notre Dame College, Dhaka, Bangladesh',
    date: '2020 — 2022',
  },
];
