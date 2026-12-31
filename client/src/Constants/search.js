// What search engines and link previews say about a project, by its `value`.
// A project without an entry is described by the start of its overview.
// No imports: the build loads this file in plain Node.
export const PROJECT_WORDS = {
  focusbond: {
    description:
      'A virtual room where friends study and work with one timer. Leave to scroll and your lamp turns red. See what was hard and how I built it.',
  },
  tieproof: {
    description:
      'Financial tie-out software that finds numbers that disagree across slides, spreadsheets and PDFs. AI reads the words and plain code does the check.',
  },
  piccove: {
    description:
      'An Android camera app that sorts photos into topics and finds them by the words inside. It has no internet permission. I made it alone with Flutter.',
  },
  'liftoff-contributions': {
    description:
      'A year as a full-stack engineer on Liftoff, a gym app with more than 4 million members. I built Live Activities, widgets and the Apple Health sync.',
  },
  'jump-ai-contributions': {
    description:
      'I built the core of the engine that sees a jump in the camera picture, for Liftoff’s app Jump AI. It runs on the phone in Swift with MediaPipe.',
  },
  scamoffer: {
    description:
      'Is this job offer a scam? Paste the message and see the warning signs. Fixed rules give the score and AI never changes it. Here is how I built it.',
  },
  sourceripple: {
    description:
      'An open source monitor for API docs and changelogs. It finds the section that changed and tells only the services that use it. Java, React and MCP.',
  },
  '22-bit-stored-program-computer': {
    description:
      'A 22-bit computer I designed from logic gates in Logisim. It has its own instructions and runs programs I wrote in machine code. The code is on GitHub.',
  },
  snackroute: {
    description:
      'A snack delivery robot and a vending machine that work together over MQTT. It runs on ESP32 and Arduino. I led the software and the robot side.',
  },
  skillshikho: {
    description:
      'A learning platform with courses, webinars and payments. I led it and built the backend with Express, Prisma and PostgreSQL and the web apps in Next.js.',
  },
  giftpool: {
    description:
      'An iOS app where friends buy one big gift together. They suggest ideas, vote and split the cost. I designed and built it alone in Swift and SwiftUI.',
  },
  'init-3.0': {
    description:
      'The website behind a tech festival with more than 5,000 students in Dhaka. People registered and paid online and got in with a QR code. React and Node.js.',
  },
  agrologer: {
    description:
      'A React Native app that shows farmers how their field is doing, with an ESP32 sensor and flood and drought warnings. Made for NASA Space Apps 2024.',
  },
  'golden-dot-properties-ltd.': {
    title: 'Golden Dot Properties, Real Estate Website',
    description:
      'A real estate website in Next.js for a company that builds homes in Dhaka. Their staff add properties, answer questions and manage bookings on their own.',
  },
  chemgenie: {
    description:
      'An online learning platform with more than 25,000 students. I built the part with the quizzes, the exams and the marking in React, Node.js and MySQL.',
  },
  'banglish-ai': {
    description:
      'A web app that turns Bangla typed in English letters into clean Bangla. Three of us built it at a hackathon with React, Django and a language model.',
  },
  chessilive: {
    description:
      'A chess game for two people in the browser, in real time over WebSockets. The server checks every move, so both players always see the same board.',
  },
  retors: {
    description:
      'An online shop I built with Next.js and TypeScript. The products live in Sanity and the payments go through Stripe. The code is on GitHub.',
  },
  "khalid's-portfolio": {
    description:
      'My portfolio before the one you are looking at, in React with GSAP and Three.js. I built the animations and the admin panel behind it myself.',
  },
  'react-native-pose-detection': {
    title: 'React Native Pose Detection Library',
    description:
      'A React Native and Expo library for real-time pose detection on the phone, with MediaPipe, Swift and Kotlin. What was hard and what I changed.',
  },
};

/** 'focusbond@21' and '/singleProject/focusbond@21' are both FocusBond. */
export const wordsOf = (address) =>
  PROJECT_WORDS[String(address).split('/').pop().split('@')[0].toLowerCase()] || {};
