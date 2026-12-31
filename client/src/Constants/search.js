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
  'react-native-pose-detection': {
    title: 'React Native Pose Detection Library',
    description:
      'A React Native and Expo library for real-time pose detection on the phone, with MediaPipe, Swift and Kotlin. What was hard and what I changed.',
  },
};

/** 'focusbond@21' and '/singleProject/focusbond@21' are both FocusBond. */
export const wordsOf = (address) =>
  PROJECT_WORDS[String(address).split('/').pop().split('@')[0].toLowerCase()] || {};
